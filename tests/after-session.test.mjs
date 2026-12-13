import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const catalog = read('pilot-catalog.js');
const script = read('listening/after.js');
const listening = read('listening/listening.js');
const origin = 'https://superthoughts.com';
const data = {window: {}};
const temp = mkdtempSync(join(tmpdir(), 'listening-endings-'));
let tracks;
try {
  const output = join(temp, 'tracks.js');
  execFileSync(process.execPath, ['scripts/build-listening.cjs', output], {cwd: root});
  tracks = readFileSync(output, 'utf8');
} finally {
  rmSync(temp, {recursive: true, force: true});
}
vm.runInNewContext(listening + tracks, data);

class Element extends EventTarget {
  constructor(tag) {
    super();
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.classList = new Set();
    this.classList.contains = this.classList.has;
  }
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0]; }
  getBoundingClientRect() { return {bottom: 100}; }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...children) {
    for (const child of children) if (child instanceof Element) child.parentElement = this;
    this.children.push(...children);
  }
  after(node) {
    node.parentElement = this.parentElement;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this) + 1, 0, node);
  }
  remove() {
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
  }
}

function elements(element) {
  return [element, ...element.children.flatMap(child => child instanceof Element ? elements(child) : [])];
}

function player(url, {home = false, member = false, joined = false} = {}) {
  const location = new URL(url, origin);
  const html = new Element('html');
  const head = new Element('head');
  const body = new Element('body');
  html.append(head, body);
  if (home) body.classList.add('listening-home');
  const music = location.pathname === '/session.html';
  const container = new Element('main');
  const anchor = new Element('div');
  const audio = new Element('audio');
  container.id = music ? 'player-shell' : 'room';
  anchor.id = music ? 'resume-message' : 'player';
  audio.id = 'pilot-audio';
  body.append(container);
  container.append(anchor);
  anchor.append(audio);
  const context = vm.createContext({
    window: {}, location, URL, URLSearchParams, innerHeight: 800,
    localStorage: {getItem: name => name === 'st-email-joined' && joined ? 'yes' : null},
    fetch: async () => ({ok: true, json: async () => ({member: await member})}),
    document: {
      readyState: 'complete', body, head, baseURI: origin + '/',
      createElement: tag => new Element(tag),
      getElementById: id => elements(html).find(element => element.id === id),
    },
  });
  vm.runInContext(catalog, context);
  const id = music ? location.searchParams.get('session') :
    location.pathname.split('/')[2] || 'still-enough-to-listen';
  const current = context.window.STCatalog.find(item => item.id === id);
  if (current) audio.src = new URL(current.src, origin).href;

  const withAsset = head.children.some(node => node.src === '/listening/after.js');
  if (withAsset) {
    // Running the add-on twice mimics an accidental duplicate inclusion.
    vm.runInContext(script, context);
    vm.runInContext(script, context);
  }
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return {
    withAsset, flush, audio,
    end() {
      audio.ended = true;
      audio.dispatchEvent(new Event('ended'));
    },
    replay(event = 'play') {
      audio.ended = false;
      audio.dispatchEvent(new Event(event));
    },
    async loadRecommendations() {
      vm.runInContext(listening, context);
      vm.runInContext(tracks, context);
      const requests = head.children.filter(node => node.src && node.id !== 'after-session-script');
      assert.deepEqual(requests.map(node => node.src), ['/listening/listening.js', '/listening/tracks.js']);
      requests.forEach(node => node.dispatchEvent(new Event('load')));
      await flush();
    },
    panels: () => elements(body).filter(node => node.id === 'after-session'),
  };
}

test('all 18 standalone endings use the curated copy, order, and public destinations', async () => {
  const byId = new Map(data.window.TRACKS.map(track => [track.id, track]));
  const endings = Object.entries(data.window.LISTENING.endings);
  assert.equal(endings.length, 18);
  for (const [id, ending] of endings) {
    const page = player(byId.get(id).url);
    assert.ok(page.withAsset, id);
    page.end();
    page.end();
    await page.loadRecommendations();
    assert.equal(page.panels().length, 1, id);
    const [panel] = page.panels();
    assert.equal(panel.firstElementChild.textContent, ending.title, id);
    assert.equal(elements(panel).find(node => node.className === 'after-note').textContent, ending.note, id);
    const expected = ending.gentle ? [ending.next, ...ending.picks] : [...ending.picks, ending.next];
    const links = elements(panel).filter(node => node.className === 'after-track');
    assert.deepEqual(links.map(node => node.href), expected.map(id => byId.get(id).url));
    for (const link of links) {
      const {pathname} = new URL(link.href, origin);
      const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
      assert.ok(existsSync(new URL('.' + file, root)), file);
    }
    const forms = elements(panel).filter(node => node.tagName === 'form');
    assert.equal(forms.length, ending.gentle || ending.mornings ? 0 : 1, id);
    if (forms.length) {
      const [form] = forms;
      assert.equal(form.action, 'https://app.kit.com/forms/10275318/subscriptions');
      const consent = elements(form).find(node => node.name === 'newsletter_consent');
      assert.equal(consent.required, true);
      assert.equal(consent.checked, undefined);
    }
    assert.ok(elements(panel).some(node => node.href === '/#membership'), id);
    assert.equal(elements(panel).some(node => node.href === '/#three-mornings'), Boolean(ending.mornings), id);
    page.replay(byId.get(id).music ? 'play' : 'seeking');
    assert.equal(page.panels().length, 0, id);
  }
});

test('member recommendations omit membership and generic email prompts', async () => {
  const page = player('/sessions/after-a-tense-conversation/', {member: true});
  page.end();
  await page.loadRecommendations();
  const nodes = elements(page.panels()[0]);
  assert.ok(nodes.some(node => node.href === '/let-them-think.html'));
  assert.equal(nodes.some(node => node.href === '/#membership' || node.tagName === 'form'), false);
});

test('prior Kit subscribers see no duplicate email form', async () => {
  const page = player('/sessions/after-a-tense-conversation/', {joined: true});
  page.end();
  await page.loadRecommendations();
  assert.equal(elements(page.panels()[0]).some(node => node.tagName === 'form'), false);
});

test('a replay during the membership check discards the old ending', async () => {
  let finishAuth;
  const member = new Promise(resolve => { finishAuth = resolve; });
  const page = player('/sessions/three-minute-reset/', {member});
  page.end();
  await page.loadRecommendations();
  page.replay();
  finishAuth(false);
  await page.flush();
  assert.deepEqual(page.panels(), []);
  page.end();
  await page.flush();
  assert.equal(page.panels().length, 1);
});

test('the homepage and non-music session.html pages do not load the standalone add-on', () => {
  assert.equal(player('/sessions/three-minute-reset/', {home: true}).withAsset, false);
  assert.equal(player('/session.html?session=three-minute-reset').withAsset, false);
});

test('finishing a gated recording leaves its player alone', async () => {
  const page = player('/sessions/set-down-guilt/', {member: true});
  page.end();
  await page.flush();
  assert.deepEqual(page.panels(), []);
});
