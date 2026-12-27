// The race on screen: place, laps, the clock, the drift, a map of the course and the running order. frame() is markup that changes a few times a race;
// live() moves the rest of it in place every frame.
import {LAPS,DRIFT,stepOf} from './race.js';
import {TRACK} from './track.js';

const NTH=['','1st','2nd','3rd','4th','5th','6th','7th','8th'],esc=s=>String(s).slice(0,22).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export const clockText=t=>{if(!t)return '–';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1)};
const mapAt=(x,z)=>[((x+168)*0.42).toFixed(1),((z-108)*0.42).toFixed(1)];
let path='';const mapPath=()=>path||=(()=>{let d='';for(let i=0;i<TRACK.N;i+=8)d+=(i?'L':'M')+mapAt(TRACK.x[i],TRACK.z[i]).join(' ');return d+'Z'})();
/** rows: [{name,color,me,done}] in order. K: control names {hit, drift, view, back}. items: what is still on board, [{name,src,on}]. lost: no place, no map. */
export function raceHtml({place,lap,rows,K,shout='',note='',n,items=[],lost=false}){
  const [sx,sy]=mapAt(TRACK.x[0],TRACK.z[0]);
  return '<div class="carn-cream" data-k="cream" style="opacity:0"></div><div class="kart-top"><div><span>Lap</span><b>'+Math.min(LAPS,lap+1)+' / '+LAPS+'</b></div><div><span>Time</span><b data-k="time"></b></div><div><span>Best lap</span><b data-k="best"></b></div></div>'
    +(lost?'':'<div class="kart-place"><b>'+NTH[place]+'</b><span>of '+n+'</span></div>'
    +'<ol class="kart-order">'+rows.map(r=>'<li class="'+(r.me?'me':'')+'"><i style="background:'+r.color+'"></i>'+esc(r.name)+(r.done?' ✓':'')+'</li>').join('')+'</ol>'
    +'<svg class="kart-map" viewBox="0 0 142 126"><path d="'+mapPath()+'" class="o"/><path d="'+mapPath()+'"/><rect x="'+(sx-1.4)+'" y="'+(sy-5)+'" width="2.8" height="10"/><g data-k="dots"></g></svg>')
    +'<div class="kart-speed"><b data-k="speed"></b><span>km/h</span></div><div class="kart-drift" data-k="drift"><i data-k="charge"></i>'+DRIFT.steps.slice(0,2).map(s=>'<em style="left:'+(s/DRIFT.steps[2]*100).toFixed(1)+'%"></em>').join('')+'</div>'
    +(items.length?'<div class="kart-items">'+items.map((q,i)=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+q.on+'" aria-label="'+q.name+'">'+(q.src?'<img alt="" src="'+q.src+'">':'')+(q.on?'<span>'+q.name+'</span>':'')+'</button>').join('')+'<kbd>'+K.hit+'</kbd></div>':'')
    +(note?'<div class="kart-note">'+note+'</div>':'')+(shout?'<div class="carn-shout">'+shout+'</div>':'');
}
const TINT=['#8a96a8','#4ab4ff','#ff9a2c','#c86aff'];
export function raceLive(root,R,me,colors){
  const el=k=>root.querySelector('[data-k="'+k+'"]'),text=(k,v)=>{const e=el(k);if(e&&e.textContent!==v)e.textContent=v};
  text('time',clockText(me.done||R.t));text('best',clockText(me.best));text('speed',String(Math.max(0,Math.round(Math.abs(me.v)*4.2))));
  {const e=el('cream'),k=Math.max(0,me.blind)/3.2;if(e){e.style.opacity=Math.min(1,k*1.6).toFixed(2);e.style.transform='translateY('+((1-k)*24).toFixed(0)+'vh)'}}
  const c=el('charge'),d=el('drift');if(c){const k=stepOf(me.charge);d.style.opacity=me.drift||me.boost>0?1:0.25;c.style.width=(me.drift?Math.min(1,me.charge/DRIFT.steps[2])*100:me.boost>0?Math.min(1,me.boost/DRIFT.boost[2])*100:0).toFixed(1)+'%';c.style.background=me.drift?TINT[k]:'#ffe45a'}
  const g=el('dots');if(g){if(g.childElementCount!==R.karts.length){g.innerHTML=R.karts.map((q,i)=>'<circle r="'+(q===me?4.4:3)+'" fill="'+colors[i]+'"/>').join('')}R.karts.forEach((q,i)=>{const [x,y]=mapAt(q.x,q.z),n=g.children[i];n.setAttribute('cx',x);n.setAttribute('cy',y)})}
}
/** After the flag. rows: [{place,name,time,best,color,me}]. */
export const resultHtml=(rows,title,line,foot)=>'<div class="carn-card end kart-end"><b class="big">'+title+'</b><span>'+line+'</span><ol>'+rows.map(r=>'<li class="'+(r.me?'me':'')+'"><b>'+NTH[r.place]+'</b><i style="background:'+r.color+'"></i><span>'+esc(r.name)+'</span><em>'+(r.time?clockText(r.time):'still driving')+'</em></li>').join('')+'</ol><small>'+foot+'</small></div>';
