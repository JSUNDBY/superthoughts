import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adChoice, selectedSession } from '../consent.js';
const host='https://superthoughts.com';
test('advertising choice is separate, unambiguous and subordinate to GPC',()=>{
 const read=(cookie,nav={})=>adChoice({cookie},nav);
 const consent='__Secure-st_meta_v1=yes';
 assert.equal(read('st_analytics_consent_v1=granted'),null);
 assert.equal(read(consent),'yes');
 assert.equal(read(consent,{globalPrivacyControl:true}),'no');
 assert.equal(read(consent+'; __Secure-st_meta_v1=no'),'no');
 assert.equal(read(consent+'suffix'),'no');
 assert.equal(adChoice({get cookie(){throw Error()}},{}),'no');
});
test('only three exact session routes are eligible, without user-provided labels',()=>{
 for(const [id,code] of [['still-enough-to-sleep','01'],['three-minute-reset','02'],['before-you-pick-up-the-phone','03']]) {
  assert.deepEqual(selectedSession(new URL(host+'/sessions/'+id+'/?name=private#secret')), {id,code});
 }
 for(const url of ['/','/sessions/three-minute-reset/other','/recovery/','/sessions/when-the-urge-arrives/', '/session.html?session=three-minute-reset', '/library.html','/login']) {
  assert.equal(selectedSession(new URL(host+url)),null);
 }
 assert.equal(selectedSession(new URL('https://members.superthoughts.com/sessions/three-minute-reset/')),null);
});
