import {binaural,lengths,matchingLength,recording} from '/listening/binaural.mjs';
import {createPracticeStore, createPlaybackTracker} from '/pilot-progress.mjs';
import {watchListeningStarts} from '/listening-insights.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icons={
  phones:'<path d="M3.5 14v-2a8.5 8.5 0 0 1 17 0v2"/><rect x="3.5" y="12.5" width="4.5" height="7" rx="1.6"/><rect x="16" y="12.5" width="4.5" height="7" rx="1.6"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  sound:'<path d="M3 10v4M7 7v10M11 3v18M15 6v12M19 9v6M23 11v2"/>',
  play:'<path d="M6 4.4c0-1.1 1.1-1.6 2-1.1l12 7.6c.8.5.8 1.7 0 2.2L8 20.7c-.9.5-2 0-2-1.1Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M6.5 4v16M17.5 4v16" stroke-width="4.7" stroke-linecap="round"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  search:'<circle cx="10.3" cy="10.3" r="7.3"/><path d="m16 16 5 5"/>',
  menu:'<path d="M2 8h20M2 16h20"/>',
  back:'<path d="M5 3v4.5h4.5M5.2 7.3a9 9 0 1 1-1.9 8"/>',
  forward:'<path d="M19 3v4.5h-4.5M18.8 7.3a9 9 0 1 0 1.9 8"/>'
};
window.icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+(['back','forward'].includes(name)?'<text x="12" y="16.2" font-size="9.7" text-anchor="middle" font-weight="500" fill="currentColor" stroke="none">15</text>':'')+'</svg>';
$$('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const {endings,letters}=window.LISTENING;
const tracks=[...window.TRACKS,...binaural], byId=new Map(tracks.map(t=>[t.id,t]));
const libraryTracks=[...tracks,{
  title:'First Snow', note:'Soft electric piano and sustained bowed piano without voices.',
  topic:'Overnight', tags:'sleep bedtime all night wordless instrumental',
  hours:8, seconds:8*3600, music:true, free:true,
  href:'/overnight/#first-snow', image:'/overnight/first-snow.jpg'
}];
const track=id=>byId.get(id);
const escapeText=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const duration=t=>Math.round(t.seconds/60)+' min';
const frequency=t=>t.band+' · '+t.hz+' Hz';
const category=t=>t.hz?'Binaural · '+frequency(t):t.music?'Original music':'Guided meditation';
const cover=t=>'/images/session-covers/'+t.art+'.jpg';
const thumbnail=t=>'/images/tiles/'+t.art+'.jpg';
const pressed=(key,id)=>$$('[data-'+key+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[key]===id)));
const stage=$('#world'), player=$('#player'), music=$('#music'), audio=$('#pilot-audio'), sheet=$('#sheet');
let storage=null;
try { storage=window.localStorage } catch {}
const playback=createPlaybackTracker(audio,createPracticeStore(storage));
let member=false;
const studio=makeStudio(stage,music,player);
const tones=['warmth','drift','afterglow'];
let tone=tones[0];
function selectTone(id){
  tone=id;pressed('tone',id);
  $('#beam').dataset.id=id;
  $('#beam').setAttribute('aria-label','Play '+track(id).title);
  $('#soundName').textContent=track(id).title+' · '+duration(track(id))+' · Free';
  studio.show('light','',tones.indexOf(tone));
}
function selectScene(id){
  const t=track(id);
  pressed('scene',id);
  $('#hero').dataset.cover=id;
  const mobile=$('#mobileForest'), morning=id==='before-you-pick-up-the-phone';
  mobile.type=morning?'image/webp':'image/jpeg';
  mobile.srcset=morning?'/listening/reading/morning.webp':cover(t);
  $('#forest').src=cover(t);
  $('#begin').dataset.id=id;
  $('#firstTitle').textContent=t.title+' · '+duration(t);
}
for(const btn of $$('[data-scene]')){
  btn.style.backgroundImage='url('+thumbnail(track(btn.dataset.scene))+')';
}
const collections={
  after:['Still replaying it?', 'The conversation ended hours ago. Your jaw is still holding on.', 'after-a-tense-conversation','let-them-think','soft-place-to-land'],
  before:['Before you answer.', 'When your first instinct is to say yes, give yourself a moment to hear what you want.', 'before-you-say-yes','the-pause-before-asking','your-own-way-forward'],
  love:['What you hold dear.', 'Someone you miss, the feeling of being loved, or an ordinary moment you wish would last.', 'for-someone-you-love-and-miss','letting-love-in','precious-life'],
  rest:['One last thought.', 'The room is dark. Your mind is already making plans for tomorrow.', 'still-enough-to-sleep','when-your-mind-wont-stop-at-bedtime','drift-into-sleep']
};
let minutes=lengths[0];
function chooseLength(value){
  minutes=value;
  pressed('minutes',String(minutes));
}
const lengthOptions=lengths.map(n=>'<button data-minutes="'+n+'">'+n+' min</button>').join('');
for(const group of $$('.length-options'))group.innerHTML=lengthOptions;
chooseLength(minutes);

function rowMeta(t,inCollection,requestedLength){
  const access=t.free?'Free':member?'Included':'Members';
  if(t.href)return t.hours+' hours · '+t.topic+' · '+access;
  if(t.hz){
    const prefix=requestedLength?Number(requestedLength)+' min':'Binaural';
    return (inCollection?'':icon('phones')+prefix+' · ')+frequency(t)+' · '+access;
  }
  return duration(t)+' · '+(t.music?'Music':'Guided')+' · '+access;
}
function row(t,inCollection=false,requestedLength=null){
  const image='<img class="result-photo" src="'+escapeText(t.image || thumbnail(t))+'" alt="" width="64" height="64" loading="lazy" decoding="async">';
  const text='<span>'+escapeText(t.title)+'<small>'+rowMeta(t,inCollection,requestedLength)+'</small></span>';
  if(t.href)return '<a class="result free" href="'+escapeText(t.href)+'">'+image+text+'<i>'+icon('arrow')+'</i></a>';
  const choice=t.hz&&requestedLength?' data-length="'+requestedLength+'"':'';
  return '<button'+choice+' class="result '+(t.free?'free':'member')+'" data-id="'+escapeText(t.id)+'">'+image+text+'<i>'+icon(t.free||member?'play':'lock')+'</i></button>';
}
$('#binauralList').innerHTML=binaural.map(t=>row(t,true)).join('');
function selectCollection(key){
  pressed('topic',key);
  const [title,line,...ids]=collections[key], t=track(ids[0]);
  $('#storyTitle').textContent=title;$('#storyLine').textContent=line;
  $('#picks').innerHTML=ids.map(id=>row(track(id))).join('');
  $('#curated').src=cover(t);
}
let filter='all', libraryScroll=0, lastResult=null, panelId='', lastFocus;
const titles={binauralGuide:'Binaural beats',recovery:'Recovery',detail:'Session info',mornings:'Three Mornings',letters:'Three Mornings',notes:'Email notes',menu:'Superthoughts',library:'Library',locked:'For members',about:'About',plans:'Membership',handoff:'Your choice'};
const search=$('#search'), topicPick=$('#topicPick');
for(const name of new Set(libraryTracks.map(t=>t.topic)))topicPick.add(new Option(name,name));
topicPick.addEventListener('change',renderLibrary);
function resetFilters(key='all'){
  filter=key;topicPick.value='';search.value='';libraryScroll=0;lastResult=null;
  renderLibrary();
}
function showDetail(t){
  $('#detailPhoto').src=cover(t);
  $('#detailMeta').textContent=category(t)+' · '+duration(t);
  $('#detailName').textContent=t.title;
  $('#detailCopy').textContent=t.note;
}

function norm(text){return text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function renderLibrary(){
  const query=norm(search.value);
  const q=query.replace(/\b(\d+)\s*hz\b/g,'$1hz').replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|forty five)\b/g,n=>({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,'forty five':45})[n]);
  const time=q.match(/\b(under |less than |within |up to )?(\d+)(?:\s*(mins?|minutes?|h|hrs?|hours?))?\b/);
  const timeInMinutes=time ? Number(time[2]) * (time[3]?.startsWith('h') ? 60 : 1) : null;
  const tokens=q.replace(time?.[0]||'','').split(' ').filter(w=>w&&!/^(i|have|want|need|for|a|to|me|let|the|in|im|some|can|my|ive|free|an|please|something|with|and|after|before|only|just|of|at|most|or|under|than|listen|help|is|feel|take|time|got)$/.test(w));
  const requestedLength=matchingLength(time && [time[0],time[1],timeInMinutes],filter==='short');
  const ranked=[];
  for(const t of libraryTracks){
    if(topicPick.value&&t.topic!==topicPick.value)continue;
    if(query==='emotional recovery'&&!t.tags.includes(query))continue;
    const mins=Math.round(t.seconds/60);
    if((filter==='free'||/\bfree\b/.test(q))&&!t.free||filter==='short'&&t.seconds>300||filter==='music'&&!t.music)continue;
    const title=norm(t.title);
    const exact=query&&title.includes(query);
    if(t.hz){
      if(requestedLength===0)continue;
    }else if(!exact&&time&&(time[1]?(/^(under|less)/.test(time[1])?t.seconds>=60*timeInMinutes:t.seconds>60*timeInMinutes):mins!==timeInMinutes))continue;
    const hay=norm([t.title,t.note,t.topic,t.tags,t.music?'music':'guided'].join(' ')).split(' ');
    const score=tokens.filter(term=>hay.some(w=>w===term||term.length>=3&&w.startsWith(term))).length;
    if(!exact&&tokens.length&&score===0)continue;
    ranked.push({t,score:score+(exact?10:0)+(title===query?10:0)});
  }
  ranked.sort((a,b)=>b.score-a.score);
  $('#resultCount').textContent=ranked.length?ranked.length+(ranked.length===1?' recording':' recordings'):'No matches. Try “sleep” or “music”.';
  $('#results').innerHTML=ranked.map(r=>row(r.t,false,requestedLength)).join('')||'<button class="underline" data-action="reset">Show all recordings</button>';
  pressed('sort',filter);
}
search.addEventListener('input',renderLibrary);
function panel(id,back=false){
  if(!sheet.open&&!player.open)lastFocus=document.activeElement;
  if(id!=='locked'&&(!sheet.open||!['plans','handoff'].includes(id)))fromRecovery=false;
  if(!['locked','plans','handoff'].includes(id))fromBinaural=false;
  if(id==='plans'&&!(sheet.open&&panelId==='handoff')){
    planOrigin=sheet.open?panelId:'';
    const detail=$('#personalPlan');
    detail.hidden=planOrigin!=='locked';
    detail.textContent=detail.hidden?'':'Includes “'+$('#lockedTitle').textContent+'”.';
  }
  if(id==='locked'||id==='plans'){
    const backLabel=fromBinaural?'Back to Binaural':fromRecovery?'Back to Recovery':
      id==='plans'&&planOrigin==='letters'?'Back to the letter':
      player.open?'Back to the selections':'Back to the library';
    $('#'+id+' [data-action=return]').textContent=backLabel;
  }
  if(id==='mornings'){
    $('#morningForm').reset();
    const heard=player.open?letters.findIndex(l=>l.track===current?.id):-1;
    $('#morningIntro').textContent=heard===0?'I’ll send you this recording to keep for another morning. Tomorrow and the next day, you’ll get a different one.':
      heard>0?'I’ll send three recordings, starting with “Before You Check Anything.” The one you just heard is on day '+(heard+1)+'.':seriesIntro;
  }
  if(panelId==='library'&&sheet.open&&id!=='library'){
    libraryScroll=sheet.scrollTop;lastResult=document.activeElement.closest('#results :is(button,a)');
  }
  panelId=id;
  sheet.dataset.view=id;
  if(id==='detail')showDetail(current);
  $('#sheetTitle').textContent=titles[id];
  $$('.sheets section').forEach(s=>s.hidden=s.id!==id);
  if(id==='recovery'&&!back){
    for(const group of $$('#recovery [data-picks]')){
      group.innerHTML=group.dataset.picks.split(' ').map(id=>row(track(id))).join('');
    }
  }
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=back?libraryScroll:0;
  const focus=back&&id==='library'&&lastResult?.isConnected?lastResult:$('#sheet [data-action=close]');
  focus.focus({preventScroll:true});
}
function library(key='all'){
  resetFilters(key);
  panel('library');
}
sheet.addEventListener('click',e=>{if(e.target===sheet&&e.clientX<sheet.getBoundingClientRect().left)sheet.close()});
const seriesIntro=$('#morningIntro').textContent;
let letterIndex=0, planOrigin='', fromRecovery=false, fromBinaural=false;
function showLetter(index){
  const letter=letters[index];
  if(!letter)return;
  letterIndex=index;
  const t=track(letter.track), play=$('#letterListen'), invite=$('#letterInvite'), next=$('#nextLetter');
  $('#emailStatus').textContent=t?['First morning','Second morning','Third morning'][index]+' · '+duration(t):'A letter from Josh';
  $('#letterImage').src=cover(t||track('after-a-tense-conversation'));
  $('#subject').textContent=letter.subject;
  $('#letterText').innerHTML=letter.paragraphs.map(p=>'<p>'+escapeText(p)+'</p>').join('');
  play.hidden=!t;
  if(t){
    play.dataset.id=t.id;
    play.innerHTML='<span class="disc">'+icon('play')+'</span><span>'+escapeText(t.title)+'<small>'+clock(t.seconds)+' · Listen free</small></span>';
  }else delete play.dataset.id;
  $('#letterClosing').textContent=letter.closing;
  invite.hidden=member||!letter.invite;
  invite.textContent=letter.invite||'';
  next.hidden=index===letters.length-1;
  next.textContent=index===letters.length-2?'Read the letter':'Next morning';
  next.dataset.letter=String(index+1);
  $$('.days button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  const fromTabs=sheet.open&&panelId==='letters'&&document.activeElement.closest('.days');
  const focused=document.activeElement;
  panel('letters');
  (fromTabs?focused:$('#subject')).focus({preventScroll:true});
}
$('#morningForm').addEventListener('submit',event=>{
  if(event.currentTarget.elements.website.value)event.preventDefault();
});
sheet.addEventListener('close',()=>$('#morningForm').reset());
function similar(t){
  for(const [, ,free,...paid] of Object.values(collections))if(paid.includes(t.id))return track(free);
  return tracks.find(x=>x.free&&x.music===t.music&&x.topic===t.topic)||track('three-minute-reset');
}
function fillLocked(t){
  // After a session, suggest the next free piece instead of repeating what just ended.
  const free=player.open&&current?track(endings[current.id].next):similar(t);
  $('#locked').dataset.track=t.id;
  $('#lockedMeta').textContent=t.hz?category(t)+' · 5–30 min':category(t)+' · '+duration(t);
  $('#lockedTitle').textContent=t.title;
  $('#lockedDescription').textContent=t.note;
  $('#lockedArt').src=cover(t);
  $('#returnBeat').hidden=true;
  $('#returnBeat p').textContent='';
  $('#listenLive').href=t.hz?window.STAccess.app+'/login':t.url;
  $('#listenLive').textContent=t.hz?'Sign in, then return to this tab':'Already a member? Open this session';
  $('#similar').dataset.id=free.id;
  $('#similar').innerHTML='<span class="disc">'+icon('play')+'</span><span>'+escapeText(free.title)+'<small>'+(free.hz?minutes+' min · Stereo headphones':duration(free))+'</small></span>';
}
function locked(t){
  fromRecovery=sheet.open&&panelId==='recovery';
  fromBinaural=!!t.hz&&!sheet.open&&!player.open;
  fillLocked(t);
  if(!sheet.open&&!player.open&&!fromBinaural)resetFilters();
  panel('locked');
}
// Midnight in Minneapolis after the last day of the current annual offer.
const cutoff=Date.parse('2027-02-01T06:00:00Z');
function pricing(){
  const seasonal=Date.now()<cutoff;
  $$('[data-seasonal]').forEach(el=>el.hidden=!seasonal);
  $$('[data-equivalent]').forEach(el=>el.textContent=seasonal?'$5.75':'$8.25');
  $$('[data-price]').forEach(el=>el.textContent=seasonal?'$69':'$99');
  return seasonal;
}
function choosePlan(plan){
  const seasonal=pricing(), annual=plan==='year', path=annual?(seasonal?'founding':'annual'):'monthly';
  $('#planTitle').textContent=annual?'Annual membership':'Monthly membership';
  $('#planSummary').textContent=annual?(seasonal?'$69 billed yearly. Join by January 31, 2027 and keep this rate as long as you stay.':'$99 billed yearly.'):'$12.99 billed monthly.';
  $('#renewal').textContent='Renews automatically. Cancel anytime. You can request a full refund within 14 days of your first payment.';
  $('#proceed').href='https://members.superthoughts.com/checkout/'+path;
  $('#proceed').dataset.choice=plan;
  panel('handoff');
}
function refreshPrice(){
  pricing();
  if(sheet.open&&panelId==='handoff')choosePlan($('#proceed').dataset.choice);
}
window.addEventListener('pageshow',refreshPrice);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPrice()});
if(cutoff>Date.now()&&cutoff-Date.now()<2147483000)setTimeout(refreshPrice,cutoff-Date.now()+100);
const seek=$('#position'), toggle=$('#toggle'), words=$('#words'), lyrics=$('#lyrics');
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
function updateTime(){
  if(!current)return;
  const t=audio.currentTime||0,d=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:current.seconds;
  seek.max=d;seek.value=t;seek.style.setProperty('--pos',100*t/d+'%');
  $('#elapsed').textContent=clock(t);$('#length').textContent=clock(Math.round(d));
  seek.setAttribute('aria-valuetext',clock(t)+' of '+clock(d));
  if(!lyrics.hidden){
    const cue=current.cues.find(c=>c.start<=t&&c.end>t);
    const copy=cue?.text||'';
    if(lyrics.textContent!==copy)lyrics.textContent=copy;
  }
}
let current=null, attempt=0, returnTo=null;
function loadRecording(t,autoplay){
  ++attempt;
  audio.pause();
  current=t;
  playback.select(t.hz?t.id+'-'+minutes:t.id,t.seconds,{restart:true});
  if(t.hz&&!t.free)audio.crossOrigin='use-credentials';
  else audio.removeAttribute('crossorigin');
  audio.src=t.src;
  $('#error').hidden=true;
  if(autoplay)startAudio();
  else audio.load();
  playState();
}
function changeLength(value){
  if(value===minutes||!lengths.includes(value))return;
  chooseLength(value);
  if(!current?.hz||!player.open)return;
  // Each mix has its own ending. Cue the new take from the start, without autoplay.
  loadRecording(recording(current,minutes,member),false);
  $('#error').textContent=minutes+' minutes selected. Press play to begin.';
  $('#error').hidden=false;
}
watchListeningStarts(audio, () => current?.free&&!audio.dataset.privateListening ? current : null);
function showEnding(){
  const ending=endings[current.id];
  if(!ending||!player.open)return;
  $('#endingTitle').textContent=ending.title;
  $('#endingNote').textContent=ending.note;
  $('#replayName').textContent=current.title;
  const fromEmail=returnTo?.id==='letters';
  $('#moreMornings').hidden=!ending.mornings||fromEmail;
  $('#backToLetter').hidden=!fromEmail;
  const free=row(track(ending.next)), picks=ending.picks.map(id=>row(track(id))).join('');
  $('#recommendations').innerHTML=ending.gentle?free+picks:picks+free;
  $('#recommendations .free').id='next';
  $('#finish').classList.toggle('gentle',!!ending.gentle);
  $('#finish').hidden=false;
  player.setAttribute('aria-labelledby','endingTitle');
  player.scrollTop=0;
  $('#endingTitle').focus({preventScroll:true});
}
function playState(){
  if(!current||!$('#finish').hidden)return;
  toggle.setAttribute('aria-label',audio.paused?'Play':'Pause');
  toggle.innerHTML=icon(audio.paused?'play':'pause');
  updateTime();
}
function startAudio(){
  $('#error').hidden=true;const token=++attempt;
  audio.play().catch(e=>{
    if(token!==attempt||!player.open||e.name==='AbortError'||audio.error)return;
    $('#error').textContent='Playback couldn’t start. Check your connection and press play to try again.';
    $('#error').hidden=false;playState();
  });
}
function playTrack(t,autoplay=true){
  if(t.hz){
    const version=recording(t,minutes,member);
    if(!version)return locked(t);
    t=version;
  }else if(!t.free){
    // Premium audio stays on the authenticated player, including after a fresh sign-in.
    if(member)location.assign(t.url);
    else locked(t);
    return;
  }
  if(sheet.open){
    if(!player.open||panelId==='letters'||panelId==='recovery'){
      returnTo={id:panelId,fromBinaural,fromRecovery:panelId==='locked'&&fromRecovery,scroll:sheet.scrollTop,focus:document.activeElement,lockedId:$('#locked').dataset.track};
    }
    sheet.close();
  }else if(!player.open){lastFocus=document.activeElement;returnTo=null}
  // Keep Recovery and headphone listening out of session measurement.
  if(t.hz||returnTo?.id==='recovery'||returnTo?.fromRecovery)audio.dataset.privateListening='true';
  else delete audio.dataset.privateListening;
  $('#finish').hidden=true;
  player.setAttribute('aria-labelledby','now');
  // The standalone player has its own consent and measurement lifecycle.
  $('#sessionPage').hidden=!!audio.dataset.privateListening;
  $('#sessionPage').href=t.url;
  $('#beatMeta').hidden=$('#playerLengths').hidden=!t.hz;
  if(t.hz)$('#beatMeta span').textContent='Stereo headphones · '+frequency(t);
  loadRecording(t,autoplay);
  $('#now').textContent=t.title;
  words.hidden=!t.cues?.length;words.textContent='Show words';words.setAttribute('aria-pressed','false');
  lyrics.hidden=true;lyrics.textContent='';
  $('#player .p-motion').hidden=!t.music;
  if(!player.open){player.prepend(stage);player.showModal()}
  player.scrollTop=0;
  if(t.music)studio.show('light','',t.light??Math.max(0,tones.indexOf(t.id)));
  else studio.show('photo',cover(t));
  playState();toggle.focus({preventScroll:true});
  if('mediaSession' in navigator&&window.MediaMetadata){
    navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:'Superthoughts',artwork:[{src:new URL('/images/art/'+t.art+'.jpg',location.href).href,sizes:'768x768',type:'image/jpeg'}]});
  }
}
function leave(restore=true){
  if(!player.open)return;
  ++attempt;audio.pause();playback.flush();player.close();music.prepend(stage);
  current=null;$('#finish').hidden=true;audio.removeAttribute('src');audio.load();
  if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
  selectTone(tone);
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  if(restore&&returnTo){
    if(returnTo.id==='locked'&&returnTo.lockedId!==$('#locked').dataset.track){
      // An ending may have opened a different member detail while the original sheet was hidden.
      fillLocked(track(returnTo.lockedId));
    }
    fromRecovery=returnTo.fromRecovery;fromBinaural=returnTo.fromBinaural;
    panel(returnTo.id,true);sheet.scrollTop=returnTo.scroll;
    if(returnTo.focus?.isConnected)returnTo.focus.focus({preventScroll:true});
  }
  returnTo=null;
}
player.addEventListener('cancel',e=>{e.preventDefault();leave()});
seek.oninput=()=>{if(audio.readyState>=1){audio.currentTime=+seek.value;updateTime()}};
for(const name of ['timeupdate','loadedmetadata','durationchange','seeked'])audio.addEventListener(name,updateTime);
for(const name of ['play','pause','playing'])audio.addEventListener(name,playState);
audio.addEventListener('ended',()=>{
  if(!current||!audio.ended)return;
  if(current.hz){playState();toggle.setAttribute('aria-label','Play again');return}
  showEnding();
});
audio.addEventListener('error',async()=>{
  if(!current||!player.open)return;
  const message=$('#error'), token=attempt;
  message.textContent='Audio unavailable. Press play to retry.';
  message.hidden=false;
  playState();
  if(!current.hz||current.free)return;
  // A membership may have expired since this tab first opened. Only the server decides access.
  try{
    const response=await fetch(window.STAccess.app+'/api/me',{credentials:'include',cache:'no-store'});
    if(!response.ok)return;
    const state=await response.json();
    if(token!==attempt||state.member)return;
    const link=document.createElement('a');
    link.href=window.STAccess.app+(state.authenticated?'/join':'/login');
    link.textContent=state.authenticated?'View membership':'Sign in';
    link.target='_blank';link.rel='noopener noreferrer';
    message.replaceChildren(link,', then return here and press play.');
  }catch{} // Keep the retry message for connection errors.
});
function pauseOrPlay(){if(audio.paused){if(audio.error)audio.load();startAudio()}else audio.pause()}
document.addEventListener('keydown',e=>{
  if(player.open&&!sheet.open&&$('#finish').hidden&&e.code==='Space'&&!e.target.closest('button,input')){e.preventDefault();pauseOrPlay()}
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  const {id,scene,topic,tone:choice,jump,panel:section,plan,sort,action}=el.dataset;
  if(el.dataset.minutes)return changeLength(+el.dataset.minutes);
  if(id){
    if(el.dataset.length)chooseLength(+el.dataset.length);
    return playTrack(track(id));
  }
  if(member&&(jump==='membership'||section==='plans'||action==='fromEnd'||plan))return location.assign(window.STAccess.app+'/');
  if(scene)return selectScene(scene);
  if(topic)return selectCollection(topic);
  if(choice)return selectTone(choice);
  if(jump){
    if(sheet.open)sheet.close();
    if(player.open)leave(false);
    const dest=$('#'+jump);dest.focus({preventScroll:true});
    dest.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;
  }
  if(el.dataset.letter!==undefined)return showLetter(Number(el.dataset.letter));
  if(section)return panel(section);
  if(plan)return choosePlan(plan);
  if(sort){filter=sort;renderLibrary();return}
  switch(action){
    case 'library':library();break;
    case 'allFree':library('free');break;
    case 'allMusic':library('music');break;
    case 'return':
      if(fromBinaural&&!player.open)sheet.close();
      else if(fromRecovery&&!player.open)panel('recovery');
      else if(panelId==='plans'&&planOrigin==='letters')showLetter(letterIndex);
      else if(player.open)sheet.close();
      else if($('#results').children.length)panel('library',true);
      else library();
      break;
    case 'replay':playTrack(current);break;
    case 'motion':studio.toggle();break;
    case 'close':sheet.close();break;
    case 'exit':leave();break;
    case 'toggle':pauseOrPlay();break;
    case 'words':lyrics.hidden=!lyrics.hidden;words.textContent=lyrics.hidden?'Show words':'Hide words';words.setAttribute('aria-pressed',!lyrics.hidden);updateTime();break;
    case 'reset':resetFilters();search.focus();break;
    case 'forward':case 'back':if(audio.readyState>=1)audio.currentTime=Math.max(0,Math.min(+seek.max,audio.currentTime+(action==='back'?-15:15)));break;
    case 'fromEnd':panel('plans');break;
  }
});
selectCollection('after');selectTone('warmth');pricing();

function openSection(){
  const hash=location.hash, letter=hash.match(/^#letter\/([1-4])$/);
  if(hash==='#practice')return location.replace('/explore.html#practice');
  if(hash==='#collections')return location.replace('#collection');
  if(!letter&&!['#three-mornings','#newsletter','#library','#find'].includes(hash))return;
  if(sheet.open)sheet.close();
  if(player.open)leave(false);
  history.replaceState(null,'',location.pathname+location.search);
  if(letter)showLetter(Number(letter[1])-1);
  else if(hash==='#three-mornings')panel('mornings');
  else if(hash==='#newsletter')panel('notes');
  else library();
}
window.addEventListener('hashchange',openSection);
openSection();

async function checkMembership(){
  if(member||!await window.STAccess?.isMember?.()||member)return;
  member=true;
  document.body.classList.add('as-member');
  $('.reassure').innerHTML='<a href="https://members.superthoughts.com/" aria-label="Member account">'+icon('sound')+'Member</a>';
  $$('[data-jump="membership"]').forEach(button=>button.textContent='My account');
  $$('a[href="https://members.superthoughts.com/login"]').forEach(link=>{
    link.href=window.STAccess.app+'/';link.textContent='My account';
  });
  $('#menu [data-jump="membership"]').hidden=true;
  $('[data-action="fromEnd"]').hidden=true;
  $('#letterInvite').hidden=true;
  $('#membership .invite').innerHTML='<h2>Your library</h2><a class="underline" href="https://members.superthoughts.com/">My account</a>';
  $('#membership .offer').innerHTML=`
    <button data-action="library">All recordings <span>${libraryTracks.length}</span></button>
    <button data-action="allMusic">Music only <span>${libraryTracks.filter(t=>t.music).length}</span></button>`;
  for(const button of $$('.result.member')){
    const trackInfo=track(button.dataset.id);
    button.querySelector('i').innerHTML=icon('play');
    button.querySelector('small').innerHTML=rowMeta(trackInfo,!!button.closest('#binauralList'),button.dataset.length);
  }
  if(sheet.open&&['locked','plans','handoff'].includes(panelId)){
    const selected=panelId==='locked'&&track($('#locked').dataset.track);
    if(fromBinaural)sheet.close();
    else if(selected?.hz)panel('library',true);
    else library();
    // A sign-in opens in another tab. On return, cue the original selection without starting audio.
    if(selected?.hz)playTrack(selected,false);
  }
}
// Some browsers open sign-in in another window without firing visibilitychange.
$('#listenLive').addEventListener('click',()=>{
  if(track($('#locked').dataset.track)?.hz)$('#returnBeat').hidden=false;
});
$('#returnBeat button').addEventListener('click',async()=>{
  const status=$('#returnBeat p');
  status.textContent='Checking membership…';
  await checkMembership();
  if(!member)status.textContent='We couldn’t confirm your membership. Sign in with the email you used to join.';
});
window.addEventListener('focus',()=>{
  if(sheet.open&&panelId==='locked'&&!$('#returnBeat').hidden)checkMembership();
});
window.addEventListener('pageshow',checkMembership);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkMembership()});
