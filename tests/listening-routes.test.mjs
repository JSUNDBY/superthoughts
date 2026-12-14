import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../cloudflare/index.js';

test('returning from a letter preserves revalidated pages and genuine misses stay 404', async () => {
  const paths = new Set(['/index.html', '/recovery/index.html', '/sessions/three-minute-reset/index.html', '/about.html']);
  const env = {ASSETS: {async fetch(url, req) {
    if (!paths.has(url.pathname)) return new Response('Missing', {status: 404});
    const status = req.headers.get('if-none-match') === '"same"' ? 304 : 200;
    return new Response(null, {status, headers: {etag:'"same"'}});
  }}};
  const recovery = await site.fetch(new Request('https://superthoughts.com/recovery'), env);
  assert.equal(recovery.status, 301);
  assert.equal(recovery.headers.get('location'), 'https://superthoughts.com/recovery/');
  for (const path of ['/', '/recovery/', '/sessions/three-minute-reset/', '/about', '/missing/']) {
    for (const cached of [true, false]) {
      const headers = cached ? {'If-None-Match':'"same"'} : {};
      const response = await site.fetch(new Request('https://superthoughts.com'+path, {headers}), env);
      assert.equal(response.status, path === '/missing/' ? 404 : cached ? 304 : 200);
    }
  }
});

test('music links serve track-specific cards and preserve the shared player fallback', async () => {
  const env = {ASSETS:{async fetch(url, req) {
    if (url.pathname === '/session.html') return new Response('player');
    if (url.pathname !== '/music-cards/warmth.html') return new Response('unknown', {status:404});
    if (req.headers.get('if-none-match') === '"same"') return new Response(null, {status:304});
    return new Response('Warmth');
  }}};
  for (const path of ['/session.html', '/session']) {
    const play = (id, headers) => site.fetch(new Request('https://superthoughts.com'+path+'?session='+encodeURIComponent(id), {headers}), env);
    assert.equal(await (await play('warmth')).text(), 'Warmth');
    assert.equal((await play('warmth', {'if-none-match':'"same"'})).status, 304);
    for (const id of ['', '../index', 'unknown']) assert.equal(await (await play(id)).text(), 'player');
  }
});
