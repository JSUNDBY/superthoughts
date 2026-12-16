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

test('only approved sessions with affirmative consent can keep a Meta click ID', async () => {
 const { rememberClick } = await import('../consent.js');
 const fbclid = 'Iw' + 'a'.repeat(75);
 const allowed = '__Secure-st_meta_v1=yes';
 const path = '/sessions/three-minute-reset/';
 const test = (p, params, cookie = allowed, nav = {}) => {
  const doc = {cookie};
  rememberClick(doc, new URL(host + p + '?' + params), nav);
  return doc.cookie;
 };
 const query = 'fbclid=' + fbclid;
 assert.match(test(path, query + '&other=private'), /^_fbc=fb\.1\.\d{13}\.Iwa{75}; Max-Age=7776000;/);
 assert.equal(test(path, query,'') , '');
 assert.equal(test('/recovery/', query), allowed);
 assert.equal(test(path, query, allowed, {globalPrivacyControl:true}), allowed);
 assert.equal(test(path, query + '&' + query), allowed);
 assert.equal(test(path, 'fbclid=someone%40example.com'), allowed);
});

test('the dedicated measurement origin cannot serve other pages or start before consent', async () => {
 const { readFile } = await import('node:fs/promises');
 const source = await readFile(new URL('../cloudflare/measure/index.js',import.meta.url), 'utf8');
 const worker = (await import('data:text/javascript,' + encodeURIComponent(
   source.replace("import script from './pixel.browser.js';", "const script='stand-in';")
 ))).default;
 const base = 'https://measure.superthoughts.com';
 const grant = '__Secure-st_grant_v1='+'a'.repeat(32);
 const grantAndYes = grant + '; __Secure-st_meta_v1=yes';
 const visit = (path, cookie = grantAndYes, extra = {}) => worker.fetch(new Request(base+path,{headers:{cookie,...extra}}));
 for (const path of ['/measure/','/pixel.js']) {
   assert.equal(visit(path,'').status,404);
   assert.equal(visit(path,'__Secure-st_meta_v1=yes').status,404);
   assert.equal(visit(path,grantAndYes+'; '+grant).status,404);
   assert.equal(visit(path,grantAndYes,{'Sec-GPC':'1'}).status,404);
   assert.equal(visit(path,grantAndYes,{Referer: host+'/recovery/'}).status,404);
   assert.equal(visit(path+'?secret=yes').status,404);
   const r=visit(path);
   assert.equal(r.status,200);
   assert.equal(r.headers.get('referrer-policy'),'no-referrer');
   assert.match(r.headers.get('cache-control'),/no-store/);
   assert.match(r.headers.get('content-security-policy'),/frame-ancestors https:\/\/superthoughts\.com https:\/\/members\.superthoughts\.com;/);
 }
 assert.equal(visit('/').status,404);
 assert.equal(visit('/library.html').status,404);
});
