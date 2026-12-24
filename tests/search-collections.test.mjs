import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {binaural, lengths} from '../listening/binaural.mjs';

const read = file => readFileSync(new URL('../'+file, import.meta.url), 'utf8');
const base = 'https://superthoughts.com';
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const night = [
  ['Late August', 10, true],
  ['First Snow', 8, true],
  ['Lamplight', 8, false],
  ['Night Ferry', 8, false],
  ['After Snow', 8, false]
].map(([title,hours,free])=>({title,hours,free}));
for (const [slug,tracks,video] of [
  ['binaural',binaural,'9PDdU60HN6k'],
  ['overnight',night,'5cySxVRGoFs']
]) test(slug+' has an indexable, accurate collection and paths to listen',()=>{
  const path='/'+slug+'/', url=base+path, html=read(slug+'/index.html');
  assert.ok(html.includes('rel="canonical" href="'+url+'"'));
  assert.ok(html.includes('property="og:url" content="'+url+'"'));
  assert.doesNotMatch(html,/noindex|<iframe|autoplay/i);
  for(const file of ['index.html','library.html','guides/sleep-meditation-with-music/index.html'])
    assert.ok(read(file).includes('href="'+path+'"'),file);
  assert.equal(read('sitemap.xml').split('<loc>'+url+'</loc>').length,2);
  assert.ok(html.includes('href="https://www.youtube.com/watch?v='+video+'"'));
  assert.ok(html.includes('href="'+(slug==='binaural'?'/overnight/':'/binaural/')+'"'));
  const page=schema(html);
  assert.equal(page['@type'],'CollectionPage');
  assert.equal(page.url,url);
  const items=page.mainEntity.itemListElement;
  assert.equal(items.length,tracks.length);
  const visible=html.split('<body>')[1].replace(/<[^>]*>/g,' ');
  for (const [i,t] of tracks.entries()){
    assert.ok(visible.includes(t.title),t.title);
    const {item,position}=items[i];
    assert.equal(position,i+1);
    assert.equal(item.name,t.title);
    assert.equal(item.isAccessibleForFree,t.free);
    assert.equal(item.contentUrl,undefined);
    if(t.hours) {
      assert.equal(item.duration,'PT'+t.hours+'H');
      assert.ok(visible.includes(t.title+' · '+t.hours+' hours · '+(t.free?'Free':'Members')));
    }else{
      assert.ok(visible.includes(t.band+' · '+t.hz+' Hz'));
      assert.ok(visible.includes(t.note));
    }
  }
  if(slug==='binaural') {
    assert.ok(html.includes('href="/#binaural"'));
    assert.ok(html.includes(lengths.slice(0,-1).join(', ')+' or '+lengths.at(-1)+' minutes'));
    const player=read('index.html').match(/<section id="binaural"[\s\S]*?<\/section>/)[0];
    assert.ok(player.includes('href="/binaural/"'));
  }else{
    const firstSnow=items.find(({item})=>item.name==='First Snow').item;
    assert.equal(firstSnow.url,base+'/overnight/first-snow/');
    assert.match(firstSnow.description,/electric piano and sustained bowed piano, without voices/);
    assert.ok(html.includes('href="/overnight/first-snow/"'));
  }
});
test('the library describes its content without loading the player',()=>{
  const html=read('library.html');
  assert.equal(schema(html).url,base+'/library.html');
  assert.ok(html.includes('href="/#binaural"'));
  assert.ok(html.includes('href="/overnight/#first-snow">First Snow</a>'));
  assert.doesNotMatch(html,/noindex/);
});
