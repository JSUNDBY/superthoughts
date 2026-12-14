const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const outputPath = process.argv[2];
assert(outputPath, 'Usage: node scripts/build-listening.cjs <output file>');

const readSource = filename => fs.readFileSync(path.join(root, filename), 'utf8');
const context = { window: {} };
vm.runInNewContext(readSource('pilot-catalog.js'), context, { filename: 'pilot-catalog.js' });
const { STCatalog: tracks, STAccess: access } = context.window;
const library = JSON.parse(readSource('library-moments.json'));
const topics = new Map([...library.moments, ...library.series].map(({ id, name }) => [id, name]));
const byId = new Map(tracks.map(track => [track.id, track]));
const members = new Set(access.members);
const held = new Set(access.gate ? [] : access.held);
const site = new URL('https://superthoughts.com/');
const memberOrigin = new URL(access.app).origin;

const featured = [
  'before-you-pick-up-the-phone', 'three-minute-reset', 'after-a-tense-conversation',
  'still-enough-to-listen', 'still-enough-to-sleep', 'warmth', 'before-you-say-yes',
  'for-someone-you-love-and-miss', 'morning-clarity-deep-start', 'let-them-think',
  'drift-into-sleep'
];
const rank = new Map(featured.map((id, index) => [id, index]));
const searchTerms = {
  'before-you-pick-up-the-phone': 'wake waking early phone today screen',
  'after-a-tense-conversation': 'fight argument hard difficult talk tension disagreement replay emotional recovery',
  'still-enough-to-sleep': 'bed bedtime insomnia drift unwind burnout recovery',
  'before-you-say-yes': 'boundaries people pleasing decision say no',
  'for-someone-you-love-and-miss': 'lost love grief miss missing lonely loss emotional recovery',
  'three-minute-reset': 'busy overwhelmed quick break calm sober sobriety cravings recovery',
  'open-space': 'sobriety recovery',
  'when-the-urge-arrives': 'sobriety cravings recovery',
  'emotional-renewal': 'emotional recovery',
  'still-enough-to-listen': 'burnout exhausted recovery',
  'let-the-day-close': 'burnout exhaustion recovery',
  'let-them-think': 'other people opinions judgment judgement'
};

const rootRelative = url => url.pathname + url.search + url.hash;

function entry(track, shelf) {
  const { id } = track;
  const music = track.type === 'sound';
  const free = !members.has(id) && track.access !== 'member';
  const page = new URL(music ? `/session.html?session=${id}` : shelf.href, site);
  assert.equal(page.origin, site.origin, `Unexpected page origin for ${id}`);

  const item = {
    id,
    title: music ? track.title.replace('First light', 'First Light').replace('Open space', 'Open Space') : shelf.title,
    note: music ? track.description : shelf.line,
    topic: music ? 'Music' : topics.get(shelf.moment),
    tags: [music ? 'music instrumental wordless without words sound only bath' : shelf.needs.join(' '), searchTerms[id]].filter(Boolean).join(' '),
    music,
    free,
    seconds: track.duration,
    url: rootRelative(page),
    art: id
  };
  assert(item.title && item.note && item.topic && item.seconds > 0, `Incomplete listening entry for ${id}`);

  if (free) {
    assert(track.src, `Missing source for ${id}`);
    const audio = new URL(track.src, site);
    assert(audio.protocol === 'https:' && audio.origin !== memberOrigin, `Unexpected free audio source for ${id}`);
    item.src = audio.origin === site.origin ? rootRelative(audio) : audio.href;

    if (track.cues) {
      // Hosted cue files have a matching copy in audio/, used to build the player transcript.
      const filename = path.posix.basename(new URL(track.cues, site).pathname);
      item.cues = JSON.parse(readSource(path.join('audio', filename)));
      assert(Array.isArray(item.cues) && item.cues.length, `Empty cues for ${id}`);
    }
  }
  return item;
}

const entries = [];
for (const shelf of library.sessions) {
  const id = shelf.key === 'still-enough' ? 'still-enough-to-listen' : shelf.key;
  if (held.has(id)) continue;
  const track = byId.get(id);
  assert(track, `Missing catalog entry for ${id}`);
  entries.push(entry(track, shelf));
}
for (const track of tracks) {
  if (track.type === 'sound' && !track.unlisted) entries.push(entry(track));
}
assert.equal(new Set(entries.map(track => track.id)).size, entries.length, 'Duplicate listening entries');
entries.sort((a, b) => (rank.get(a.id) ?? featured.length) - (rank.get(b.id) ?? featured.length));

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `window.TRACKS = ${JSON.stringify(entries)};\n`);
console.log(`listening: ${entries.length} entries, ${entries.filter(track => track.free).length} free`);
