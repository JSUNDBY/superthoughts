import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');

test('Overnight is discoverable from Music, the menu and the library', () => {
  const html = read('index.html');
  const music = html.match(/<section id="music"[\s\S]*?<\/section>/)?.[0];
  const menu = html.match(/<section id="menu"[\s\S]*?<\/section>/)?.[0];
  const library = html.match(/<section id="library"[\s\S]*?<\/section>/)?.[0];
  for (const area of [music, menu, library]) {
    assert.ok(area, 'navigation area exists');
    assert.match(area, /<a\b[^>]*href="\/overnight\/"[^>]*>Overnight listening<\/a>/);
  }

  assert.ok(read('library.html').includes('href="/overnight/"'));
  assert.ok(read('sitemap.xml').includes('<loc>https://superthoughts.com/overnight/</loc>'));
});

test('Overnight release contains only the public listening experience', () => {
  const html=read('overnight/index.html');
  const script=read('overnight/overnight.js');
  assert.doesNotMatch(html+script,/noindex|private-review|Try member view|Private preview|switchView|workers[.]dev/);
  assert.ok(html.includes('rel="canonical" href="https://superthoughts.com/overnight/"'));
  assert.ok(script.includes("const service = 'https://members.superthoughts.com'"));
  assert.ok(script.includes("audio.crossOrigin='use-credentials'"));
  assert.ok(read('scripts/build-public.py').includes("['overnight/index.html','overnight/overnight.css','overnight/overnight.js']"));
  assert.equal((html.match(/data-min=/g)||[]).length,5);
});
