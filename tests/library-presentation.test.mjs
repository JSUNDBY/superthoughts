import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = process.env.ST_TEST_PUBLIC_ROOT || root;
const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const { sessions } = JSON.parse(read(root, 'library-moments.json'));
const context = { window: {} };
vm.runInNewContext(read(root, 'pilot-catalog.js'), context);
const { STCatalog, STAccess } = context.window;
const members = new Set(STAccess.gate ? STAccess.members : []);
const held = new Set(STAccess.gate ? [] : STAccess.held);
const library = read(site, 'library.html');
const rows = [...library.matchAll(/<li (data-needs="[^"]*"[^>]*)><a class="th-row[^"]*" href="([^"]+)">([\s\S]*?)<\/a><\/li>/g)];
const guidedId = session => session.key === 'still-enough' ? 'still-enough-to-listen' : session.key;
const sessionByHref = new Map(sessions.map(session => [session.href, session]));
const idFromHref = href => {
  const session = sessionByHref.get(href);
  return session ? guidedId(session) : new URL(href, 'https://superthoughts.com').searchParams.get('session');
};

test('each library row displays the access level of its recording', () => {
  assert.ok(rows.length);
  for (const [, attrs, href, content] of rows) {
    const id = idFromHref(href);
    assert.ok(STCatalog.some(item => item.id === id), href);
    const isFree = !members.has(id);
    assert.equal(attrs.includes('data-free'), isFree, href);
    assert.ok(content.includes(' · ' + (isFree ? 'Free' : 'Member') + '</span>'), href);
    if (!sessionByHref.has(href)) assert.ok(!content.includes('class="starts"'), href);
  }
});

test('every public recording has a lazy square shelf image and its own full cover', () => {
  const expected = [...sessions.map(guidedId), ...STCatalog.filter(track => track.type === 'sound' && !track.unlisted).map(track => track.id)]
    .filter(id => !held.has(id));
  assert.deepEqual(rows.map(([, , href]) => idFromHref(href)).sort(), expected.sort());
  for (const [, , href, content] of rows) {
    const id = idFromHref(href);
    const thumbnail = `images/tiles/${id}.jpg`;
    const cover = `images/session-covers/${id}.jpg`;
    const image = content.match(/<img class="row-photo"[^>]*>/)?.[0];
    assert.ok(image?.includes(`src="/${thumbnail}"`), href);
    assert.ok(image.includes('loading="lazy"'), href);
    assert.ok(existsSync(join(site, thumbnail)), thumbnail);
    assert.ok(existsSync(join(site, `images/art/${id}.jpg`)), id);
    assert.ok(existsSync(join(site, cover)), cover);
    if (sessionByHref.has(href)) {
      const page = href.endsWith('/') ? href + 'index.html' : href;
      assert.ok(read(site, page).includes(`class="room-photo" src="/${cover}"`), href);
    }
  }
});
