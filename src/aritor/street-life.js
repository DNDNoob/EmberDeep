// Where some of Aritor's street life belongs, worked out once from the finished plan (pure: no THREE, no DOM, the same for everybody):
//   layStreetLife(P,{free,ground,paved,roads,along},out)   a generator (a road or a place at a time) that fills out = noStreetLife() with
//   {
//     rides   closed ways for people on horseback, {id,n,kind:'guard'|'private',pts,s,m,len,gap (meters between parties),two (riders),abreast,bend(d),x0..z1}
//     rails   hitching rails by the barracks, the guardhouses, the gate, inns and taverns, {x,y,z,yaw,w,stalls:[{x,z,yaw}]}
//     asking  places where somebody sits, kneels or stands with a bowl, {x,y,z,yaw,seed,clip,bowl:[x,z]|null,where}
//     packs   where street children keep, {x,z,r,n,seed,where}
//   }
// free(x,z,r), ground, paved (0..255), roads and along(road,d,out) are life.js's own. herd.js rides the ways, life.js seats the askers and
// urchins.js runs with the packs.
import {TAU,clamp} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {inLanes} from './carriages.js';

const toW=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};

/* ---------- ways to ride ---------- */
// out along one side of a road and back along the other, each side as steady a line as the stalls, posts and lanes allow
function* wayAlong(r,from,to,{free,along,lanes,room}){
  const at=[0,0,0,0],STEP=5,n=Math.floor((to-from)/STEP);if(n<8)return null;
  const side=function*(s){const line=[];let was=null;
    for(let i=0;i<=n;i++){if((i&7)===7)yield;along(r,from+i*STEP,at);let best=null,cost=1e9;
      for(const o of lanes){const x=at[0]-at[3]*o*s,z=at[1]+at[2]*o*s;let ok=true;for(const e of room)if(!free(at[0]-at[3]*(o+e)*s,at[1]+at[2]*(o+e)*s,0.55)){ok=false;break}
        if(!ok)continue;const c=Math.abs(o-(was??lanes[0]))*(was===null?0.3:1)+Math.abs(o-lanes[0])*0.12;if(c<cost){cost=c;best=o}}
      if(best===null)return line.length>6?line:null;was=best;line.push([from+i*STEP,best])}
    return line};
  const A=yield*side(1),B=yield*side(-1);if(!A||!B)return null;const m=Math.min(A.length,B.length);if(m<8)return null;
  const smooth=L=>{for(let k=0;k<3;k++)for(let i=1;i<L.length-1;i++)L[i][1]=(L[i-1][1]+L[i][1]*2+L[i+1][1])/4;return L},a=smooth(A.slice(0,m)),b=smooth(B.slice(0,m)),pts=[];
  const put=(d,o)=>{along(r,d,at);pts.push(at[0]-at[3]*o,at[1]+at[2]*o)};
  for(const [d,o] of a)put(d,o);
  // round the end in a half circle, and home on the other side
  const turn=(d,o1,o2,dir)=>{for(let k=1;k<7;k++){const t=k/7*Math.PI,o=(o1+o2)/2+(o1-o2)/2*Math.cos(t);put(d+dir*Math.sin(t)*Math.abs(o1-o2)/2,o)}};
  turn(a[m-1][0],a[m-1][1],-b[m-1][1],1);for(let i=m-1;i>=0;i--)put(b[i][0],-b[i][1]);turn(b[0][0],-b[0][1],a[0][1],-1);return pts;
}
export function measured(way){
  const p=way.pts,m=way.m=p.length/2,s=way.s=[0];for(let i=1;i<=m;i++){const a=(i-1)*2,c=(i%m)*2;s.push(s[i-1]+Math.hypot(p[c]-p[a],p[c+1]-p[a+1]))}way.len=s[m];
  way.x0=way.z0=1e9;way.x1=way.z1=-1e9;for(let i=0;i<m;i++){way.x0=Math.min(way.x0,p[i*2]);way.x1=Math.max(way.x1,p[i*2]);way.z0=Math.min(way.z0,p[i*2+1]);way.z1=Math.max(way.z1,p[i*2+1])}
  // how sharply it turns: nobody trots round the end of the road
  const sharp=new Float32Array(m);for(let i=0;i<m;i++){const h=(i+m-1)%m,j=(i+1)%m,a=Math.atan2(p[i*2]-p[h*2],p[i*2+1]-p[h*2+1]),b=Math.atan2(p[j*2]-p[i*2],p[j*2+1]-p[i*2+1]);sharp[i]=Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))/Math.max(0.8,(s[i+1]-s[i]))}
  way.bend=d=>{d=((d%way.len)+way.len)%way.len;let lo=0,hi=m;while(hi-lo>1){const k=(lo+hi)>>1;if(s[k]<=d)lo=k;else hi=k}const q=Math.max(sharp[lo],sharp[(lo+1)%m],sharp[(lo+2)%m]);return clamp(1.05-q*1.6,0.42,1)};
  return way;
}

export const noStreetLife=()=>({rides:[],rails:[],asking:[],packs:[]});
export function* layStreetLife(P,ctx,out){
  const {free,ground,paved,roads,along}=ctx,R=mulberry32(0x57ab1e),ra=(a,b)=>a+(b-a)*R(),{rides,rails,asking,packs}=out;
  const dry=(x,z)=>P.shoreAt(x,z)>3,flat=(x,z,r=1)=>Math.max(...[[r,0],[-r,0],[0,r],[0,-r]].map(([a,b])=>Math.abs(ground(x+a,z+b)-ground(x,z))))<0.22*r;

  // the watch rides the great road outside the carriages' lanes, one behind the other, and the avenues side by side; other riders keep to the same ways
  // (and on the village cart's roads they keep to the edges, one behind the other)
  for(const [k,r] of roads.entries()){
    if(r.w<9&&!r.ring||r.id==='palace')continue;
    const parts=Math.max(1,Math.round(r.len/(r.ring?920:1300))),L=r.len/parts,half=Math.min(r.w,14)/2,lanes=[];
    if(r.ring)for(let o=4.9;o<=half-0.35;o+=0.25)lanes.push(o);else if(r.cart)for(let o=half-0.4;o>=4.6;o-=0.2)lanes.push(o);else for(let o=half-2.6;o>=1.5;o-=0.25)lanes.push(o);
    for(let i=0;i<parts;i++){const a=i*L+(r.ring?1:9),b=(i+1)*L-(r.ring?8:9);
      for(const kind of ['guard','private']){const pair=kind==='guard'&&!r.ring&&!r.cart,room=pair?[-0.95,0,0.95]:[0];
        let pts=yield*wayAlong(r,a,b,{free,along,lanes,room});const abreast=pair&&!!pts;if(!pts&&pair)pts=yield*wayAlong(r,a,b,{free,along,lanes,room:[0]});if(!pts)continue;
        rides.push(measured({ring:!!r.ring,id:kind[0]+k+'.'+i,n:rides.length,kind,pts,gap:kind==='guard'?620:760,two:kind==='guard'?2:1,abreast}))}}
  }

  /* ---------- hitching rails ---------- */
  const inWay=(x,z)=>inLanes(P,x,z,8.2,2.2);
  const rail=(o,w,reach)=>{   // along the front of a building, or at either side of it
    const n=Math.round(w/2.2);
    for(const [lx,lz,turn] of [[0.5,0,0],[-0.5,0,0],[0.5,1,Math.PI/2],[-0.5,1,-Math.PI/2],[0.25,0,0],[-0.25,0,0],[0,0,0]])for(let out=1.2;out<reach;out+=0.8)for(const slide of [0,1.5,-1.5,3,-3]){
      const [x,z]=turn?toW(o,Math.sign(lx)*(o.w/2+out),slide+o.d*0.1):toW(o,lx*(o.w-w*0.6)+slide,-o.d/2-out),yaw=o.yaw+turn*-1,q={x,z,yaw};
      // the horses stand on the street side, noses to the bar
      const stalls=Array.from({length:n},(_,i)=>{const [a,b]=toW(q,((i+0.5)/n-0.5)*w,-1.95);return {x:a,z:b,yaw:yaw+Math.PI}}),y=ground(x,z);
      if(rails.some(r=>Math.hypot(r.x-x,r.z-z)<9)||inWay(x,z)||!dry(x,z)||paved(...toW(q,0,-3.4))<90)continue;
      if(![-0.5,0,0.5].every(k=>{const [a,b]=toW(q,k*w,0);return free(a,b,0.3)&&Math.abs(ground(a,b)-y)<0.22}))continue;
      if(!stalls.every(s=>!inWay(s.x,s.z)&&[-1.1,0,1].every(k=>{const a=s.x-Math.sin(s.yaw)*k,b=s.z-Math.cos(s.yaw)*k;return free(a,b,0.5)&&Math.abs(ground(a,b)-y)<0.45})))continue;
      rails.push({x,z,y,yaw,w,stalls});return true}
    return false};
  for(const p of P.places){if(p.id==='townmark'||p.id==='civic'||p.id==='gate')yield;if(p.id==='townmark'&&(p.mark==='guardhouse'||p.mark==='stable'))rail(p,4.4,9);else if(p.id==='civic'&&(p.site==='barracks'||p.site==='inn'))rail(p,6.6,9);else if(p.id==='gate')rail({...p,w:20,d:16},4.4,16)}
  let inns=0;for(const s of P.stores||[])if(s.kind==='tavern'&&++inns%3===0){rail(s,4.4,5.5);yield}

  /* ---------- those who ask ---------- */
  const CLIPS=['beg','begsit','begwrap','crutch','begsit'];let turnOf=0;
  const ask=(x,z,yaw,where)=>{
    if(!free(x,z,0.45)||!free(x-Math.sin(yaw)*1.5,z-Math.cos(yaw)*1.5,0.5)||!dry(x,z)||!flat(x,z,0.5)||inWay(x,z)||asking.some(a=>Math.hypot(a.x-x,a.z-z)<5))return false;
    const clip=CLIPS[turnOf++%CLIPS.length],o={x,z,yaw},b=clip==='begsit'||clip==='begwrap'?toW(o,clip==='begwrap'?-0.42:0,-0.62):null;asking.push({x,z,y:ground(x,z),yaw,seed:R(),clip,bowl:b,where});return true};
  const beside=(p,where,n,lz=[1.3,2.2,3.2,4.5])=>{let got=0;for(const s of [1,-1])for(const u of [0.30,0.42,0.52,0.2])for(const o of lz){if(got>=n)return;const [x,z]=toW(p,s*u*p.w,-p.d/2-o);if(ask(x,z,p.yaw+s*0.35,where)){got++;break}}};
  for(const p of P.places){
    if(p.id==='civic'&&/^temple/.test(p.site))beside(p,'temple',3);
    else if(p.id==='tega')beside(p,'temple',2);
    else if(p.id==='gate'){for(const s of [-1,1])for(const [a,b] of [[13,6.4],[17,7.5],[22,6.5]])if(ask(p.x+a,p.z+s*b,s>0?0:Math.PI,'gate'))break}
    else if(p.id==='square')for(const [a,b] of [[-0.42,-0.45],[0.42,0.45]])for(const k of [1,0.93,0.86]){const [x,z]=toW(p,a*p.w*k,b*p.d*k);if(ask(x,z,Math.atan2(x-p.x,z-p.z),'square'))break}
  }
  for(const m of P.markets||[]){let got=0;for(const [a,b] of [[-0.46,-0.3],[0.46,0.3],[0.3,-0.46],[-0.3,0.46],[0.46,-0.2],[-0.46,0.15]])for(const k of [1,0.94,0.88]){if(got>1)break;const [x,z]=toW(m,a*m.w*k,b*m.d*k);if(ask(x,z,Math.atan2(x-m.x,z-m.z),'market')){got++;break}}}
  const quays=P.places.filter(p=>p.id==='quay'&&!p.pier&&p.w>30);quays.forEach((q,i)=>{if(i%3===0)for(const u of [0.2,-0.2,0.35,-0.35,0])for(const k of [0.28,0.36,0.15]){const [x,z]=toW(q,u*q.w,-k*q.d);if(ask(x,z,q.yaw+Math.PI,'harbor'))return}});

  yield;
  /* ---------- where the street children keep ---------- */
  const pack=(o,where,n)=>{for(let i=0;i<30;i++){const [x,z]=toW(o,ra(-0.36,0.36)*o.w,ra(-0.36,0.36)*o.d);if(free(x,z,0.8)&&dry(x,z)&&!inWay(x,z)){packs.push({x,z,r:clamp(Math.max(o.w,o.d)*0.7,14,30),n,seed:R(),where});return}}};
  for(const m of P.markets||[])pack({...m,yaw:m.yaw},'market',3+(R()*2|0));
  for(const p of P.places){if(p.id==='square')pack(p,'square',4);else if(p.id==='civic'&&p.site==='inn')pack({...p,x:toW(p,0,-p.d/2-5)[0],z:toW(p,0,-p.d/2-5)[1],d:8},'gate',3)}
  quays.forEach((q,i)=>{if(i%5===2)pack(q,'harbor',3)});
  return out;
}
