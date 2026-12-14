import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const site = 'https://superthoughts.com';

test('listening catalog pairs every recording with its own photo and emits only free playback data', t => {
  const scratch = mkdtempSync(join(tmpdir(), 'st-listening-build-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const output = join(scratch, 'listening', 'tracks.js');
  execFileSync(process.execPath, [join(root, 'scripts/build-listening.cjs'), output], { cwd: scratch });

  const context = { window: {} };
  vm.runInNewContext(readFileSync(join(root, 'pilot-catalog.js'), 'utf8'), context);
  vm.runInNewContext(readFileSync(output, 'utf8'), context);
  const { TRACKS: tracks, STCatalog: source, STAccess: access } = context.window;
  const byId = new Map(source.map(track => [track.id, track]));
  const members = new Set(access.members);
  assert(tracks.some(track => track.free));
  assert(tracks.some(track => !track.free));

  for (const track of tracks) {
    const original = byId.get(track.id);
    assert(original, track.id);
    assert.match(track.url, /^\/(?!\/)/);
    assert.equal(track.free, !members.has(track.id) && original.access !== 'member', track.id);
    if (track.music) assert.equal(track.url, `/session.html?session=${track.id}`);
    assert.equal(track.art, track.id);
    for (const directory of ['session-covers', 'art']) {
      const photo = join('images', directory, `${track.art}.jpg`);
      assert.ok(existsSync(join(root, photo)), photo);
    }
    if (!track.free) {
      for (const field of ['src', 'cues']) assert.equal(Object.hasOwn(track, field), false, track.id);
      continue;
    }
    const audio = new URL(original.src, site);
    assert.equal(track.src, audio.origin === site ? audio.pathname + audio.search + audio.hash : audio.href);
    if (original.cues) assert(Array.isArray(track.cues) && track.cues.length, track.id);
  }
});

test('Three Mornings uses separate, explicit consent and retains a no-email path', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const forms = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(m => m[0]);
  assert.equal(forms.length, 2);
  const morning = forms.find(f => f.includes('id="morningForm"'));
  const notes = forms.find(f => f !== morning);
  assert.ok(morning.includes('https://app.kit.com/forms/10326005/subscriptions'));
  assert.ok(notes.includes('https://app.kit.com/forms/10010941/subscriptions'));
  for (const form of forms) {
    assert.match(form, /method="post"/);
    const email = form.match(/<input [^>]*type="email"[^>]*>/)[0];
    assert.match(email, /name="email_address"/);
    assert.match(email, /required/);
    const consent = form.match(/<input type="checkbox"[^>]*>/)[0];
    assert.match(consent, /required/);
    assert.doesNotMatch(consent, /checked/);
    assert.match(form, /name="website" tabindex="-1"/);
  }
  assert.match(html, /data-letter="0">Read and listen here instead/);
  const js = readFileSync(join(root, 'listening/home.js'), 'utf8');
  assert.doesNotMatch(js, /previewEnd|reviewLink|No email sent|#after\//i);
  assert.match(js, /2027-02-01T06:00:00Z/);
  assert.match(js, /https:\/\/members\.superthoughts\.com\/checkout\//);
});

test('home presents the three attributed listener quotes before membership', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const quotes = html.match(/<section[^>]*id="listenerQuotes"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(quotes);
  assert.ok(quotes.index < html.indexOf('<section id="membership"'));
  assert.match(quotes[0], /aria-labelledby="listenerQuotesTitle"/);
  assert.match(quotes[1], /<h2 id="listenerQuotesTitle">From listeners<\/h2>/);
  const reviews = [...quotes[1].matchAll(/<blockquote><p>“([^”]*)”<\/p><\/blockquote>\s*<figcaption>([^<]*)<\/figcaption>/g)];
  assert.deepEqual(reviews.map(([, quote, name]) => [quote, name]), [
    ['The music perfect, gorgeous pacing, a very nice voice.', 'Amrita'],
    ['Been a while since I have felt so calm in a meditation.', 'Francesca'],
    ['My new favorite night meditation.', 'Denice'],
  ]);
});

test('membership handoff describes email sign-in, the selected plan and the price in US dollars', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const handoff = html.match(/<section id="handoff">([\s\S]*?)<\/section>/);
  assert.ok(handoff);
  assert.match(handoff[1], /Sign in with your email to continue with the plan you chose\./);
  assert.match(handoff[1], /total in US dollars before you pay\./);
  assert.doesNotMatch(handoff[1], /choose a plan again/);
});

test('Kit confirmation pages distinguish the series without marking a newsletter signup', () => {
  for (const page of ['email-confirmed.html', 'email-check-inbox.html']) {
    const html = readFileSync(join(root, page), 'utf8');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    for (const series of [false, true]) {
      const nodes = {}, stored = {};
      const context = {
        URLSearchParams, location: {search: series ? '?series=three-mornings' : ''},
        document: {querySelector: key => nodes[key] ??= {}},
        localStorage: {setItem: (key, value) => stored[key] = value}
      };
      scripts.forEach(script => vm.runInNewContext(script, context));
      if (series) {
        assert.equal(nodes['.action'].href, '/#letter/1');
        assert.match(nodes['.lede'].textContent, /Three Mornings/);
        assert.equal(stored['st-email-joined'], undefined);
      } else {
        assert.equal(stored['st-email-joined'], 'yes');
        assert.equal(nodes['.action'], undefined);
      }
    }
  }
});

test('Recovery links to real recordings with a free first choice and accurate access in each collection', t => {
  const dest = process.env.ST_TEST_PUBLIC_ROOT || root;
  const read = file => readFileSync(join(dest, file), 'utf8');
  const html = read('recovery/index.html');
  assert.doesNotMatch(html, /<form|<script|<audio|\.mp3|members\.superthoughts\.com/i);
  assert.ok(read('recovery/recovery.css').includes('@font-face'));
  assert.ok(read('sitemap.xml').includes('<loc>https://superthoughts.com/recovery/</loc>'));
  for (const source of ['library.html', 'index.html']) assert.ok(read(source).includes('href="/recovery/"'));
  const scratch = mkdtempSync(join(tmpdir(), 'st-recovery-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const output = join(scratch, 'tracks.js');
  execFileSync(process.execPath, [join(root, 'scripts/build-listening.cjs'), output]);
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(output, 'utf8'), ctx);
  const tracks = new Map(ctx.window.TRACKS.map(item => [item.id, item]));
  const seen = new Set();
  for (const id of ['sobriety', 'burnout', 'emotional-recovery']) {
    assert.ok(html.includes('href="#' + id + '"'));
    const group = html.split('<section id="' + id + '"')[1].split('</section>')[0];
    const links = [...group.matchAll(/<a data-track="([^"]+)" href="([^"]+)">([\s\S]*?)<\/a>/g)];
    assert.equal(links.length, 3);
    assert.equal(tracks.get(links[0][1]).free, true);
    assert.ok(group.includes('/images/session-covers/' + links[0][1] + '.jpg'));
    for (const [, key, href, text] of links) {
      const item = tracks.get(key);
      assert.ok(item && !seen.has(key));
      assert.ok(item.tags.includes('recovery') && item.tags.includes(id.replace('-', ' ')));
      seen.add(key);
      assert.equal(item.url, href);
      assert.ok(text.includes(item.title));
      assert.ok(text.includes(Math.round(item.seconds / 60) + ' min · ' + (item.music ? 'Music' : 'Guided') + ' · ' + (item.free ? 'Free' : 'Members')));
      const url = new URL(href, site);
      assert.ok(existsSync(join(dest, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '')));
    }
  }
});
