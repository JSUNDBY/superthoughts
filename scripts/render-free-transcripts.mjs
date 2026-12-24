import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

// Refresh these HTML blocks after updating the cue files. Pass --check to verify without writing.
const approvedSessions = [
  'still-enough-to-listen',
  'after-a-tense-conversation',
  'the-empowerment-practice',
  'three-minute-reset',
  'before-you-say-yes',
  'before-you-pick-up-the-phone',
  'connecting-to-abundance',
  'still-enough-to-sleep',
  'for-someone-you-love-and-miss',
  'arriving-at-the-table',
  'before-surgery',
];
const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const context = { window: {} };
vm.runInNewContext(read('pilot-catalog.js'), context);
const { STCatalog: catalog, STAccess: access } = context.window;
const memberIds = new Set(access.members);
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const updates = approvedSessions.map(id => {
  const item = catalog.find(session => session.id === id);
  const page = id === 'still-enough-to-listen' ? 'still-enough.html' : `sessions/${id}/index.html`;
  const html = read(page);
  assert(item?.type === 'guided' && item.cues && !item.unlisted && !memberIds.has(id) && !html.includes('noindex'),
    `${id} must be a listed free guided session`);
  const cues = JSON.parse(read(`audio/${item.cues.split('/').at(-1)}`));
  assert(cues.length && cues.every(cue => typeof cue.text === 'string' && cue.text.trim()), `Missing cue text for ${id}`);

  const transcript = /<div id="transcript-lines"(?: data-prerendered)?>([\s\S]*?)<\/div>/g;
  assert.equal([...html.matchAll(transcript)].length, 1, `Expected one transcript in ${page}`);
  const paragraphs = cues.map(cue => `    <p>${escape(cue.text)}</p>`).join('\n');
  const next = html.replace(transcript, () => `<div id="transcript-lines" data-prerendered>\n${paragraphs}\n  </div>`);
  return { page, html, next };
});

for (const { page, html, next } of updates) {
  if (process.argv.includes('--check')) {
    assert.equal(html, next, `Regenerate the transcript in ${page}`);
  } else if (html !== next) {
    writeFileSync(new URL(page, root), next);
  }
}
