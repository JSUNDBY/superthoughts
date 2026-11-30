// HTTP Range for audio and video (2026-11-29). Workers static assets answer a Range request with the whole
// file (200), and iPhone Safari will not play media served that way. This streams only the asked-for bytes.
// Runs first for /audio/* and /images/art/* (assets.run_worker_first in wrangler.jsonc).
const FOLDERS = /^\/(audio|images\/art)\//;
const MEDIA = /^\/(audio|images\/art)\/[^/]+\.(mp3|m4a|mp4)$/i;

// The assets binding streams files without a Content-Length, so sizes come from media-sizes.json,
// which scripts/build-public.py writes on every build from the same files it publishes.
let sizes;
async function sizeOf(env, url, res) {
  const cl = Number(res.headers.get('Content-Length'));
  if (cl) return cl;
  if (!sizes) {
    const m = await env.ASSETS.fetch(new URL('/media-sizes.json', url.origin));
    sizes = m.ok ? await m.json() : {};
  }
  return sizes[url.pathname] ?? 0;
}

function byteSlice(start, end) {
  let pos = 0;
  return new TransformStream({
    transform(chunk, ctl) {
      const s = pos, e = pos + chunk.byteLength;
      pos = e;
      if (e > start && s <= end) ctl.enqueue(chunk.subarray(Math.max(0, start - s), Math.min(chunk.byteLength, end + 1 - s)));
      if (e > end) ctl.terminate(); // stop reading the rest of the file
    },
  });
}

// Returns a Response, or null to let the site's normal routing (and its 404 page) handle the request.
export async function serveMedia(request, env, ctx) {
  const url = new URL(request.url);
  if (!FOLDERS.test(url.pathname)) return null;
  if (!MEDIA.test(url.pathname) || (request.method !== 'GET' && request.method !== 'HEAD')) {
    const r = await env.ASSETS.fetch(request); // art JPGs, cue JSON: straight through
    return r.status === 404 ? null : r;
  }
  const range = request.headers.get('Range');
  if (!range) {
    const r = await env.ASSETS.fetch(request);
    if (r.status === 404) return null;
    const out = new Response(r.body, r);
    if (r.ok) out.headers.set('Accept-Ranges', 'bytes');
    return out;
  }
  const full = await env.ASSETS.fetch(new Request(url, { method: 'GET' }));
  if (full.status === 404) return null;
  if (!full.ok) return full;
  const size = await sizeOf(env, url, full);
  const ifRange = request.headers.get('If-Range');
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  // Unknown size, a stale If-Range, a multi-range or a garbled header: send the whole file (RFC 9110 allows it).
  if (!size || !m || (!m[1] && !m[2]) || (ifRange && ifRange !== full.headers.get('ETag'))) {
    const out = new Response(request.method === 'HEAD' ? null : full.body, full);
    if (request.method === 'HEAD') full.body?.cancel();
    out.headers.set('Accept-Ranges', 'bytes');
    return out;
  }
  let start, end;
  if (!m[1]) { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  const headers = new Headers(full.headers);
  headers.set('Accept-Ranges', 'bytes');
  if (start >= size || start > end) {
    full.body?.cancel();
    headers.set('Content-Range', `bytes */${size}`);
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  const len = end - start + 1;
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(len));
  if (request.method === 'HEAD') { full.body?.cancel(); return new Response(null, { status: 206, headers }); }
  const { readable, writable } = new FixedLengthStream(len);
  ctx.waitUntil(full.body.pipeThrough(byteSlice(start, end)).pipeTo(writable).catch(() => {}));
  return new Response(readable, { status: 206, headers });
}
