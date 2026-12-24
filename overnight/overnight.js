const snowCover = '/overnight/first-snow.jpg';
const tracks = [
  ['late-august', 'Late August', 'Two soft notes on electric piano', 10, 'hero-lake', true],
  ['first-snow', 'First Snow', 'Soft electric piano and sustained bowed piano', 8, 'first-snow', true],
  ['lamplight', 'Lamplight', 'Slow chords on electric piano', 8, 'afterglow'],
  ['night-ferry', 'Night Ferry', 'Low notes on a bowed piano', 8, 'deep-tonal-rest'],
  ['after-snow', 'After Snow', 'Soft, suspended chords', 8, 'drift-into-sleep']
].map(([id,title,note,hours,art,free=false])=>{
  const cover = id === 'first-snow' ? snowCover : null;
  const isLake = id === 'late-august';
  return {
    id,title,note,hours,free,
    landscape: cover || (isLake ? '/images/hero-lake.jpg' : '/images/session-covers/'+art+'.jpg'),
    tile: cover || (isLake ? '/images/hero-lake-960.jpg' : '/images/tiles/'+art+'.jpg'),
    artwork: cover || (isLake ? '/images/hero-lake-960.jpg' : '/images/art/'+art+'.jpg')
  };
});
const $ = s => document.querySelector(s);
const audio = $('#audio'), dialog = $('#locked'), seek = $('#scrub'), play = $('#play');
const service = 'https://members.superthoughts.com';
const favKey = 'st.overnight.favorite.v1';
const linkedTrack = tracks.find(track => track.free && location.hash === '#' + track.id);
let current = linkedTrack || tracks[0], minutes = 'all', member = false, favourite, pending, version=0;
let fadeTimer, checking, action = 0;
try { favourite = localStorage.getItem(favKey) } catch {}
const status = msg => $('#status').textContent = msg;
const allowed = track => track.free || member;
const source = () => service + '/audio/overnight-' + current.id + '-' + minutes;
const length = () => minutes === 'all' ? current.hours * 3600 : Number(minutes)*60;
const two = v => String(v).padStart(2,'0');
const clock = v => Math.floor(v/3600) + ':' + two(Math.floor(v/60)%60) + ':' + two(Math.floor(v%60));
const button = track => $('#row-' + track.id);
const icon = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const remember = () => {
  const liked = current.id === favourite;
  $('#save').setAttribute('aria-pressed',String(liked));
  $('#save').setAttribute('aria-label',liked ? 'Remove '+current.title+' from favorites' : 'Make '+current.title+' your favorite');
};
function render(){
  for(const track of tracks){
    const row=button(track), label=track.free ? 'Free' : member ? 'Included' : 'Members';
    const active=track.id===current.id;
    row.setAttribute('aria-pressed', String(active));
    row.setAttribute('aria-label',(allowed(track)?'Play ':'Members · ')+track.title+', '+track.hours+' hours'+(track.free?', free':''));
    row.querySelector('small').textContent=track.hours+' hr · '+label;
    row.querySelector('svg')?.remove();
    if (active || !allowed(track)) row.insertAdjacentHTML('beforeend',icon(active?'pulse':'lock'));
  }
  remember();
  $('#account').href=service+(member?'/':'/login');
  $('#account').textContent=member?'My account':'Member sign in';
}
function position(seconds = audio.currentTime || 0) {
  const end=length();
  seek.max=end;
  seek.value=seconds;
  seek.style.setProperty('--p',Math.min(100,seconds/end*100)+'%');
  $('#elapsed').textContent=clock(seconds);
  $('#length').textContent=clock(end);
  seek.setAttribute('aria-valuetext',clock(seconds)+' of '+clock(end));
}
function state(){
  const playing=!audio.paused && !audio.ended;
  play.innerHTML=icon(playing?'pauseIcon':'playIcon');
  play.setAttribute('aria-label',(playing?'Pause ':'Play ')+current.title);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}
function select(track){
  version++;
  audio.pause();
  current=track;
  audio.crossOrigin='use-credentials';
  audio.preload='none';
  audio.src=source();
  $('#title').textContent=track.title;
  $('#texture').textContent=track.note;
  $('#photo').src=track.landscape;
  $('#timerInfo').textContent=minutes==='all'?track.hours+' hours':minutes==='30'?'30 minutes':minutes==='60'?'1 hour':(Number(minutes)/60)+' hours';
  for(const b of document.querySelectorAll('[data-min]'))b.setAttribute('aria-pressed',String(minutes===b.dataset.min));
  status('The music fades to silence at the end.');
  render();position(0);state();
}
function setMedia(){
  if('mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata=new MediaMetadata({
      title:current.title, artist:'Superthoughts', album:'Overnight',
      artwork:[{src:new URL(current.artwork,location.href).href,type:'image/jpeg'}]
    });
  }
}
function start(){
  if(!allowed(current))return lock(current);
  const when=version;
  if(audio.error)audio.load();
  if(audio.ended)audio.currentTime=0;
  const attempt=audio.play();
  setMedia();
  attempt?.catch(e=>{
    if(version!==when||e.name==='AbortError'||audio.error)return;
    status('Tap play to try again.');
    state();
  });
}
function lock(track){
  pending=track;
  $('#lock-title').textContent=track.title;
  $('#lock-copy').textContent='Members can listen to all five pieces. Late August and First Snow are free for the whole night.';
  if(!dialog.open)dialog.showModal();
}
async function access(){
  try {
    const r=await fetch(service+'/api/me',{credentials:'include',cache:'no-store'});
    if(!r.ok)throw Error();
    const info=await r.json();
    return info.member===true;
  }catch{return null}
}
async function refresh(initial=false) {
  if(checking)return checking;
  const sequence=action;
  checking=access().then(yes=>{
    if(yes===null){
      if(dialog.open)$('#lock-copy').textContent='Couldn’t check membership. Check your connection and try again.';
      return;
    }
    member=yes;
    if(!allowed(current)){
      select(tracks[0]);
      status('Sign in again to hear the members’ pieces.');
    }else if(member && pending && dialog.open){
      dialog.close();select(pending);status('Ready. Tap play to begin.');
    }else if(initial && !linkedTrack && !action && sequence===action){
      const saved=tracks.find(t=>t.id===favourite && allowed(t));
      if(saved && current!==saved)select(saved);
    }
    render();
  }).finally(()=>{checking=null});
  return checking;
}
function chosen(t){
  action++;
  if(!allowed(t)){lock(t);refresh();return}
  if(t===current && !audio.paused){audio.pause();return}
  if(t!==current)select(t);
  start();
}
for(const t of tracks){
  const row=document.createElement('button');
  row.id='row-'+t.id;
  row.className='item';
  row.innerHTML='<img alt="" src="'+t.tile+'"><span>'+t.title+'<small></small></span>';
  row.onclick=()=>chosen(t);
  $('#collection').append(row);
}
play.onclick=()=>chosen(current);
$('#save').onclick=()=>{
  action++;
  favourite=current.id===favourite ? null : current.id;
  remember();
  try{
    if(favourite)localStorage.setItem(favKey,favourite);
    else localStorage.removeItem(favKey);
    status(favourite?'This piece will be ready next time on this device.':'Favorite removed.');
  }catch{status('Your browser can’t keep favorites on this device.')}
};
$('#lengths').onclick=e=>{
  const next=e.target.closest('[data-min]')?.dataset.min;
  if(!next || next===minutes)return;
  action++;
  minutes=next;
  const wasPlaying=!audio.paused;
  select(current);
  if(wasPlaying)status('New length selected. Tap play to start from the beginning.');
};
function jump(to){
  action++;
  const value=Math.max(0,Math.min(length(),to));
  if(audio.readyState)audio.currentTime=value;
  else {
    const when=version;
    audio.addEventListener('loadedmetadata',()=>{if(version===when)audio.currentTime=value},{once:true});
    if(audio.preload==='none'){audio.preload='metadata';audio.load()}
  }
  position(value);
}
seek.oninput=()=>jump(+seek.value);
for(const e of ['timeupdate','durationchange','seeked'])audio.addEventListener(e,()=>position());
audio.addEventListener('play',state);
audio.addEventListener('pause',()=>{state();clearTimeout(fadeTimer)});
audio.addEventListener('ended',()=>{state();position(length());status('Play again whenever you like.')});
audio.addEventListener('waiting',()=>{if(!audio.paused)status('Loading music…')});
audio.addEventListener('playing',()=>{status('Screen dims in 45 seconds. Tap to return.');state();arm()});
audio.addEventListener('error',async()=>{
  const when=version;
  if(!current.free)await refresh();
  if(when!==version)return;
  state();
  status('Couldn’t load the music. Check your connection and tap play.');
});
if('mediaSession' in navigator){
  const controls={play:start,pause:()=>audio.pause(),seekto:e=>jump(e.seekTime),
    seekbackward:e=>jump(audio.currentTime-(e.seekOffset||15)),seekforward:e=>jump(audio.currentTime+(e.seekOffset||15))};
  for(const [name,fn] of Object.entries(controls))try{navigator.mediaSession.setActionHandler(name,fn)}catch{}
}
const shade=$('#shade');
function dim(){
  clearTimeout(fadeTimer);
  if(dialog.open || !shade.hidden)return;
  shade.hidden=false;
  for(const node of document.querySelectorAll('header,main,footer'))node.inert=true;
  shade.focus({preventScroll:true});
}
function wake(){
  shade.hidden=true;
  for(const node of document.querySelectorAll('header,main,footer'))node.inert=false;
  $('#dim').focus({preventScroll:true});
  arm();
}
function arm(){
  clearTimeout(fadeTimer);
  if(!audio.paused && shade.hidden && !dialog.open)fadeTimer=setTimeout(dim,45000);
}
for(const e of ['pointerdown','keydown','scroll'])document.addEventListener(e,arm,{passive:true});
$('#dim').onclick=dim;
shade.onclick=wake;
document.addEventListener('keydown',e=>{if(e.key==='Escape' && !shade.hidden)wake()});
dialog.onclose=()=>{pending=null;arm()};
$('.free').onclick=()=>{
  dialog.close();
  if(current!==tracks[0] || audio.paused)chosen(tracks[0]);
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden && (audio.paused || dialog.open))refresh()});
window.addEventListener('focus',()=>{if(dialog.open)refresh()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
select(current);
refresh(true);
