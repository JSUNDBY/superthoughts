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
