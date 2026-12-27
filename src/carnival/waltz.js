// The band organ's tune, played one beat at a time by whoever has an organ: the midway (src/carnival.js) and the one you can win for your lobby
// (src/menu-room.js). Three beats a bar.
// an original waltz for the band organ, a bar at a time: melody (semitones over C5, null rests) and the bass and chord under it
export const WALTZ=[[[4,7,12],0,'M'],[[11,9,7],0,'M'],[[9,5,9],5,'M'],[[7,null,null],0,'M'],[[2,5,11],7,'M'],[[9,7,5],7,'M'],[[4,7,4],0,'M'],[[2,null,7],7,'M'],
  [[4,7,12],0,'M'],[[14,12,11],0,'M'],[[9,12,17],5,'M'],[[16,14,12],5,'m'],[[11,14,7],7,'M'],[[9,11,14],7,'M'],[[12,7,4],0,'M'],[[0,null,null],0,'M']];
const SOUR={4:3,9:8,11:10,16:15};   // the same tune once nobody is happy: thirds, sixths and sevenths let down a half step
export const BEAT=0.36,SOUR_BEAT=0.44;
/** Sound beat number `beat` at volume v. */
export function playBeat(snd,beat,v,sour=false){
  const bar=WALTZ[Math.floor(beat/3)%WALTZ.length],i=beat%3,hz=n=>523.25*Math.pow(2,n/12),low=n=>sour?SOUR[n]??n:n;
  if(bar[0][i]!==null)snd('carnOrgan',{f:hz(low(bar[0][i])),v:v*0.9,d:bar[0][i+1]===null?0.62:0.32});
  if(i===0)snd('carnOrgan',{f:hz(bar[1]-24),v:v*0.9,d:0.3});else for(const n of bar[2]==='M'&&!sour?[0,4,7]:[0,3,7])snd('carnOrgan',{f:hz(((bar[1]+n)%12)-12),v:v*0.34,d:0.15});
}
