import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../cloudflare/index.js';

test('returning from a letter preserves revalidated pages and genuine misses stay 404', async () => {
  const paths = new Set(['/index.html', '/sessions/three-minute-reset/index.html', '/about.html']);
  const env = {ASSETS: {async fetch(url, req) {
    if (!paths.has(url.pathname)) return new Response('Missing', {status: 404});
    const status = req.headers.get('if-none-match') === '"same"' ? 304 : 200;
    return new Response(null, {status, headers: {etag:'"same"'}});
  }}};
  for (const path of ['/', '/sessions/three-minute-reset/', '/about', '/missing/']) {
    for (const cached of [true, false]) {
      const headers = cached ? {'If-None-Match':'"same"'} : {};
      const response = await site.fetch(new Request('https://superthoughts.com'+path, {headers}), env);
      assert.equal(response.status, path === '/missing/' ? 404 : cached ? 304 : 200);
    }
  }
});
