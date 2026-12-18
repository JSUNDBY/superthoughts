import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {binaural, lengths, matchingLength, recording} from '../listening/binaural.mjs';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
test('all six pieces have distinct covers and four duration options',()=>{
  assert.deepEqual(lengths,[5,10,20,30]);
  assert.deepEqual(binaural.map(t=>t.id),['still-water','rain-through-pines','the-blue-hour','open-window','clear-morning','light-on-water']);
  assert.deepEqual(binaural.map(t=>t.hz),[3,5,7,10,16,40]);
  assert.equal(new Set(binaural.map(t=>t.art)).size,6);
  for(const t of binaural){
    for(const folder of ['art','session-covers','tiles'])assert.ok(existsSync(new URL('images/'+folder+'/'+t.art+'.jpg',root)));
    assert.equal(t.topic,'Binaural');
    assert.equal(t.music,true);
    assert.throws(()=>recording(t,45,true));
  }
});
test('only Still Water has public audio, including for members',()=>{
  assert.deepEqual(binaural.filter(t=>t.free).map(t=>t.id),['still-water']);
  for(const t of binaural){
    assert.equal(t.src,undefined);
    for(const n of lengths){
      const member=recording(t,n,true);
      assert.equal(member.seconds,n*60);
      assert.equal(member.id,t.id);
      if(t.free){
        assert.equal(member.src,'https://audio.superthoughts.com/free/binaural/still-water-'+n+'-v1.mp3');
        assert.deepEqual(recording(t,n,false),member);
      }else{
        assert.equal(recording(t,n,false),null);
        assert.equal(member.src,'https://members.superthoughts.com/audio/binaural-'+t.id+'-'+n);
      }
    }
  }
});
test('binaural is available from navigation, library, shared player and release shell',()=>{
  const html=read('index.html'),js=read('listening/home.js');
  assert.ok(html.includes('id="binaural"'));
  assert.ok(html.includes('Stereo headphones'));
  assert.ok(html.includes('id="binauralGuide"'));
  assert.ok(html.match(/data-jump="binaural"/g).length>=3);
  assert.equal(html.match(/<audio\b/g).length,1);
  assert.ok(read('library.html').includes('/#binaural'));
  for(const f of ['pilot-sw.js','scripts/build-public.py'])assert.ok(read(f).includes('listening/binaural.mjs'));
  assert.ok(js.includes("audio.crossOrigin='use-credentials'"));
  assert.ok(js.includes("audio.removeAttribute('crossorigin')"));
  assert.doesNotMatch(html+js+read('listening/binaural.mjs'),/Private auditions|Download this audio|Binaural-Private/);
});

test('short searches select a matching take even after a longer listening session',()=>{
  assert.equal(matchingLength(null,false),null);
  assert.equal(matchingLength(null,true),5);
  assert.equal(matchingLength(['under 10 minutes','under ','10'],false),5);
  assert.equal(matchingLength(['up to 10','up to ','10'],false),10);
  assert.equal(matchingLength(['within 25','within ','25'],false),20);
  assert.equal(matchingLength(['under 5','under ','5'],false),0);
  assert.equal(matchingLength(['10 min',undefined,'10'],true),0);
  assert.equal(matchingLength(['15 min',undefined,'15'],false),0);
});
