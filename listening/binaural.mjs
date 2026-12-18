// Keep length choices out of the flat catalog. A piece has one identity and four separately finished recordings.
export const lengths=[5,10,20,30];
export const binaural=[
  ['still-water','Still Water','Delta',3,'spacious-rest','Low bowed tones, with a slow pulse just beneath them.'],
  ['rain-through-pines','Rain Through Pines','Theta',5,'steady-calm','A few notes of piano, with soft rain filling the spaces between them.'],
  ['the-blue-hour','The Blue Hour','Theta',7,'drift-into-sleep','Soft, rounded chords that linger as the next one arrives.'],
  ['open-window','Open Window','Alpha',10,'breath-of-stillness','Felt piano with a trace of high harmonics hanging in the air.'],
  ['clear-morning','Clear Morning','Beta',16,'morning-calm-activation','Soft plucked notes for the first quiet stretch of work.'],
  ['light-on-water','Light on Water','Gamma',40,'warmth','Warm, sustained chords. An experiment with the fastest pulse in the collection.']
].map(([id,title,band,hz,art,note],i)=>({
  id,title,band,hz,art,note,topic:'Binaural',music:true,free:id==='still-water',
  seconds:lengths[0]*60,url:'/#binaural',light:[1,1,2,0,0,2][i],
  tags:'headphones stereo binaural beats wordless instrumental '+band+' '+hz+'hz'
}));

// Return a matching take when a search constrains the length, otherwise keep the listener’s choice.
export function matchingLength(time,short){
  if(!time)return short?lengths[0]:null;
  const limit=Number(time[2]);
  const matches=lengths.filter(n=>!short||n<=5).filter(n=>{
    if(!time[1])return n===limit;
    return /^(under|less)/.test(time[1])?n<limit:n<=limit;
  });
  return matches.at(-1)??0;
}

export function recording(piece,minutes,member){
  const t=binaural.find(item=>item.id===piece.id);
  if(!t||!lengths.includes(minutes))throw new RangeError('Unknown binaural session');
  if(!t.free&&!member)return null;
  const name=t.id+'-'+minutes;
  const src=t.free?'https://audio.superthoughts.com/free/binaural/'+name+'-v1.mp3'
                  :'https://members.superthoughts.com/audio/binaural-'+name;
  return {...t,seconds:minutes*60,src};
}
