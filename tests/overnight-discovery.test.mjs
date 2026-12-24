import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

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
  const build = read('scripts/build-public.py');
  for (const file of ['overnight/index.html', 'overnight/overnight.css', 'overnight/overnight.js']) {
    assert.ok(build.includes(`'${file}'`));
  }
  assert.equal((html.match(/data-min=/g)||[]).length,5);
});

async function openPlayer({ hash = '', favourite = '', member = false } = {}) {
  const nodes = new Map();
  const node = () => ({
    setAttribute(name, value) { this[name] = value; },
    querySelector(selector) { return selector === 'small' ? this.meta : null; },
    meta: {}, style: { setProperty() {} }, insertAdjacentHTML() {}, addEventListener() {},
    append(row) { nodes.set('#' + row.id, row); },
    showModal() { this.open = true; }
  });
  const get = selector => {
    if (!nodes.has(selector)) nodes.set(selector, node());
    return nodes.get(selector);
  };
  const durations = ['30', '60', '120', '240', 'all'];
  const audio = Object.assign(get('#audio'), {
    paused: true,
    plays: 0,
    pause() { this.paused = true; },
    play() { this.paused = false; this.plays++; }
  });
  runInNewContext(read('overnight/overnight.js'), {
    document: {
      querySelector: get,
      querySelectorAll: () => durations.map(min => ({ ...node(), dataset: { min } })),
      createElement: node,
      addEventListener() {}
    },
    window: { addEventListener() {} }, navigator: {}, location: { hash },
    localStorage: { getItem: () => favourite },
    fetch: async () => ({ ok: true, json: async () => ({ member }) })
  });
  await new Promise(setImmediate);
  return { get, audio, durations };
}

test('the First Snow link cues the free piece without replacing the saved favorite or starting playback', async () => {
  const { get, audio, durations } = await openPlayer({ hash: '#first-snow', favourite: 'late-august' });
  assert.equal(get('#title').textContent, 'First Snow');
  assert.equal(get('#length').textContent, '8:00:00');
  assert.equal(get('#photo').src, '/overnight/first-snow.jpg');
  assert.equal(get('#save')['aria-pressed'], 'false');
  assert.equal(get('#row-first-snow').meta.textContent, '8 hr · Free');
  assert.equal(audio.src, 'https://members.superthoughts.com/audio/overnight-first-snow-all');
  assert.equal(audio.plays, 0);
  for (const min of durations) {
    get('#lengths').onclick({ target: { closest: () => ({ dataset: { min } }) } });
    assert.equal(audio.src, 'https://members.superthoughts.com/audio/overnight-first-snow-' + min);
    assert.equal(audio.plays, 0);
  }
  get('#play').onclick();
  assert.equal(audio.plays, 1);
});

test('Late August remains the default and the three members’ pieces stay gated', async () => {
  const { get, audio } = await openPlayer();
  assert.equal(get('#title').textContent, 'Late August');
  assert.equal(get('#row-late-august').meta.textContent, '10 hr · Free');
  for (const id of ['lamplight', 'night-ferry', 'after-snow']) {
    const row = get('#row-' + id);
    assert.equal(row.meta.textContent, '8 hr · Members');
    row.onclick();
    assert.equal(get('#locked').open, true);
    assert.equal(audio.plays, 0);
  }
  const { get: restored } = await openPlayer({ favourite: 'first-snow' });
  assert.equal(restored('#title').textContent, 'First Snow');
  const { get: signedIn } = await openPlayer({ favourite: 'after-snow', member: true });
  assert.equal(signedIn('#title').textContent, 'After Snow');
});
