import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html');
const js = read('listening/home.js');

test('members can open recordings or music without a recurring greeting', () => {
  const signedIn = js.slice(js.indexOf('async function checkMembership'));
  assert.doesNotMatch(signedIn, /Welcome back/i);
  assert.ok(signedIn.includes('aria-label="Member account"'));
  assert.ok(signedIn.includes('data-action="library">All recordings'));
  assert.ok(signedIn.includes('data-action="allMusic">Music only'));
  assert.ok(html.includes('Free to listen. <span>No account needed.</span>'));
});

test('collections and search stay distinct and the offline paths remain reachable', () => {
  assert.ok(html.includes('data-jump="collection">Explore collections'));
  assert.ok(html.includes('data-action="library">Open the library'));
  assert.equal(html.match(/id="topicPick"/g)?.length, 1);
  for (const href of ['/recovery/', '/library.html', 'explore.html#practice']) {
    assert.ok(html.includes('href="' + href + '"'), href);
  }
  const library = html.match(/<section id="library">([\s\S]*?)<\/section>/)[1];
  assert.match(library, /href="\/library.html"[^>]*>Offline listening[\s\S]*id="results"/);
  assert.ok(html.includes('aria-label="Session info"'));
  assert.ok(html.includes('id="sessionPage"'));
  assert.ok(js.includes("$('#sessionPage').href=t.url"));
  assert.doesNotMatch(html + js, /st-review|previewHint|reviewLink|Example listener|paidMessage|private preview/i);
});

test('recovery panel uses the published selections and keeps its plays private', () => {
  const published = [...read('recovery/index.html').matchAll(/data-track="([^"]+)"/g)].map(m => m[1]);
  const picks = [...html.matchAll(/data-picks="([^"]+)"/g)].flatMap(m => m[1].split(' '));
  assert.equal(picks.length, 9);
  assert.deepEqual(picks, published);
  assert.ok(js.includes("$('#sessionPage').hidden=!!audio.dataset.privateListening"));
  assert.match(js, /watchListeningStarts.*!audio\.dataset\.privateListening/);
});
