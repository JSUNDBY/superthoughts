import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const graph = path => JSON.parse(read(path).match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];

test('the online studio and its creator share a Minneapolis identity without publishing an office', () => {
  const home = graph('index.html');
  const about = graph('about.html');
  const org = home.find(n => n['@type'] === 'Organization');
  const person = about.find(n => n['@type'] === 'Person');
  assert.equal(org.founder['@id'], person['@id']);
  assert.equal(org.location.name, 'Minneapolis');
  assert.deepEqual(org.location, person.workLocation);
  assert.equal(org.location.containedInPlace.name, 'Minnesota');
  assert.doesNotMatch(JSON.stringify([home,about]), /streetAddress|openingHours|LocalBusiness|MedicalClinic|Super Thoughts/);
  assert.match(read('about.html'), /St\. Paul/);
  assert.match(read('index.html'), /href="\/about.html"/);
});

test('a first-time listener can find the free nine-minute meditation and read its exact transcript', () => {
  assert.match(read('guides/index.html'), /href="still-enough\.html"/);
  assert.match(read('library.html'), /href="still-enough\.html"/);
  const html = read('still-enough.html');
  assert.match(html, /<title>[^<]*9-Minute Mindfulness Meditation/);
  const transcript = html.match(/id="transcript-lines" data-prerendered>([\s\S]*?)<\/div>/)[1];
  const lines = Array.from(transcript.matchAll(/<p>(.*?)<\/p>/gs), m => m[1]);
  assert.deepEqual(lines, JSON.parse(read('audio/still-enough-to-listen-v5-cues.json')).map(c => c.text));
});

test('retired sleep offers stay out of all guide copy, links and structured answers', () => {
  for (const dir of readdirSync(new URL('../guides/',import.meta.url), {withFileTypes:true})) {
    if (dir.isDirectory()) assert.doesNotMatch(read('guides/'+dir.name+'/index.html'), /deep-sleep\.superthoughts\.com|Deep Sleep program/i, dir.name);
  }
  for (const slug of ['meditation-for-racing-thoughts','sunday-scaries','meditation-for-overthinking']) {
    const html = read('guides/'+slug+'/index.html');
    assert.match(html,/href="\/?sessions\/still-enough-to-sleep\/"/);
    assert.match(html,/href="\/overnight\//);
  }
});
