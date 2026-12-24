import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const catalog = { window: {} };
vm.runInNewContext(read('pilot-catalog.js'), catalog);
const { STAccess: access, STCatalog: sessions } = catalog.window;
const memberIds = new Set(access.members);
const sessionPages = readdirSync(new URL('../sessions/', import.meta.url), { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => ({ id: entry.name, html: read(`sessions/${entry.name}/index.html`) }));
const decode = html => html.replace(/&(?:amp|lt|gt);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>' })[entity]);

test('all ten listed free guided pages have exact, readable transcripts and distinct browser titles in initial HTML', () => {
  const eligible = sessionPages.filter(({ id, html }) => {
    const item = sessions.find(session => session.id === id);
    return item?.type === 'guided' && !item.unlisted && !memberIds.has(id) && !html.includes('noindex');
  });
  assert.equal(eligible.length, 10);
  assert.deepEqual(sessionPages.filter(({ html }) => html.includes('data-prerendered')).map(page => page.id),
    eligible.map(page => page.id));

  const titles = new Set();
  for (const { id, html } of eligible) {
    const item = sessions.find(session => session.id === id);
    const cues = JSON.parse(read(`audio/${item.cues.split('/').at(-1)}`));
    const transcript = html.match(/<details id="transcript"><summary>Read the words<\/summary><div id="transcript-lines" data-prerendered>([\s\S]+?)<\/div><\/details>/)?.[1];
    assert.ok(transcript, id);
    const lines = [...transcript.matchAll(/<p>(.*?)<\/p>/gs)].map(([, text]) => decode(text));
    assert.deepEqual(lines, cues.map(cue => cue.text), id);

    const title = decode(html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.ok(title.includes(item.title), id);
    const duration = Math.round(item.duration / 60);
    assert.match(title, duration === 3 ? /\bThree Minute\b/i : new RegExp(`\\b${duration}-Minute\\b`, 'i'), id);
    assert.doesNotMatch(title, /[—;]/, id);
    titles.add(title);
    assert.equal(decode(html.match(/<h1 id="title">([^<]+)<\/h1>/)[1]), item.title, id);
  }
  assert.equal(titles.size, eligible.length);
});

test('Still Enough to Sleep describes the music-only portion of the recording', () => {
  const html = read('sessions/still-enough-to-sleep/index.html');
  assert.match(html.match(/<p class="tail-note">([^<]+)/)?.[1] ?? '', /14 minutes of guidance.{1,60}31 minutes of music/);
});

function loadPlayer({ prerendered, fetch }) {
  class Element extends EventTarget {
    dataset = {};
    classList = { add() {}, remove() {} };
    children = [];
    setAttribute() {}
    hasAttribute(name) { return name === 'data-prerendered' && prerendered; }
    replaceChildren(...children) { this.children = children; }
  }

  const elements = new Map();
  const querySelector = id => {
    if (id === '#session-art' || id === '#sleep-timer-dialog') return null;
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const id = 'still-enough-to-sleep';
  const title = 'Still Enough to Sleep · 45-Minute Guided Sleep Meditation';
  const transcript = querySelector('#transcript-lines');
  transcript.textContent = prerendered ? 'Welcome.' : 'Loading the words…';
  const caption = querySelector('#caption');
  caption.querySelector = () => querySelector('#caption span');
  querySelector('#room').dataset.design = 'stillsleep';
  const audio = querySelector('#pilot-audio');
  audio.currentTime = 18;
  const document = { title, querySelector, createElement: () => new Element(), addEventListener() {} };

  vm.runInNewContext(read('diffusion-session.js').replace(/^import .+\n/gm, ''), {
    document, window: catalog.window, navigator: {}, fetch,
    sessions: { stillsleep: { id, title: 'Still Enough to Sleep', duration: 2700 } },
    clock: String, watchListeningStarts() {}, createPracticeStore() {},
    createPlaybackTracker: () => ({ select: () => 0 }),
    matchMedia: () => ({}), addEventListener() {}, clearTimeout() {},
    setTimeout: task => task(),
  });
  return { document, title, transcript, querySelector };
}

test('the player preserves the initial title and transcript when the caption request fails', async () => {
  const { document, title, transcript } = loadPlayer({
    prerendered: true,
    fetch: async () => ({ ok: false }),
  });
  await new Promise(setImmediate);
  assert.equal(document.title, title);
  assert.equal(transcript.textContent, 'Welcome.');
});

test('timed captions load normally when a transcript is already in the HTML', async () => {
  const { transcript, querySelector } = loadPlayer({
    prerendered: true,
    fetch: async () => ({ ok: true, json: async () => [{ start: 18, end: 21, text: 'Welcome.' }] }),
  });
  await new Promise(setImmediate);
  querySelector('#captions').dispatchEvent(new Event('click'));
  assert.equal(querySelector('#caption span').textContent, 'Welcome.');
  assert.equal(transcript.textContent, 'Welcome.');
  assert.equal(transcript.children.length, 0);
});

test('pages without a transcript in the HTML still render one from fetched cues', async () => {
  const { transcript } = loadPlayer({
    prerendered: false,
    fetch: async () => ({ ok: true, json: async () => [{ start: 18, end: 21, text: 'Welcome.' }] }),
  });
  await new Promise(setImmediate);
  assert.equal(transcript.children.length, 1);
  assert.equal(transcript.children[0].textContent, 'Welcome.');
});
