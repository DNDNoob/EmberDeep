// The places the side quests happen at, all in one table, and the states a job may put them in. They are there for everybody at any time; a
// job only changes a state. Pure; quest-view.js draws what it says. quest-ground.js has the numbers the plan itself needs.
//   P.quest = questPlaces(P)   everything in world meters, yaw as everywhere (a front is local -z):
//     windows[7]   {god,temple,site,x,y,z,yaw (into the hall),stand:{x,y,z,yaw} (where one reads it),strip:{w,h},text}
//     roof         {hall,stairs:[foot, landing, head],scope,desk,seat,center,y}
//     blossoms     {x,y,z,yaw,beds:[2 of {x,y,z,yaw,w,d}],covers:[6 of {x,y,z,yaw,stand}],cloths,gaton:[...]}
//     faddras[11]  {x,y,z,yaw,seed,gathered}
//     island       {id,isle,x,z,center,baskets:[18 of {i,x,y,z,to,moved}],load(v),roots(v),young(v),pods,youngAt,bridge}
//   setters: inscribe(god,text|null)  cover(i,0..1|null)  gather(i,on)  ignite(0..1|null)  island.load(1 heaped and low .. 0 spread and level)
//     island.roots(0..1)  island.pods.set(n 0..6 planted)  island.young(0..1)   reset()      null hands a state back to the hour
//   version counts every change, so a view knows when to look again
import {TAU,clamp,smoothstep} from '../lib/math.js';
import {hash2} from '../lib/rng.js';
import {chunkAt} from './config.js';
import {CIVIC_DEFS} from './civic/index.js';
import {RISE} from './civic/layout.js';
import {HERBS,FARM,farmLayout} from './quest-ground.js';
import {SCOPE,DESK,STAIR,ROOF,RINGS,roofPoint} from './college-roof.js';

const at=(p,x,z)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [p.x+x*c+z*s,p.z-x*s+z*c]};
const face=(dx,dz)=>Math.atan2(-dx,-dz);

/* ---------- the seven windows ---------- */
// one for each god, each in the god's own temple (civic/temples.js): [god, the temple's site, the hymn's line about them, the same in the letters of the Koshid]
// (written out, as src/market-languages.js scrambles it: only the job engine and the market read that module; the test compares them)
export const SEVEN=[
  ['tega','old','Tega as his strength!','Tu her qa qaztovy!'],
  ['gado','noble','In shining brilliance as Gado!','Tu qaqaz qavywus vy her!'],
  ['vando','market','Vando as his foresight!','Vyba qa ku wustoqaz!'],
  ['kalon','kalon','The power to end as Kalon!','Wus qazqa ba ba to zaqba!'],
  ['ari','south','Ari as his power to give life!','Vy ku wus qaqaz zaq ba ba!'],
  ['tomah','tomah','Tomah-like, watching!','Wuswuswus, qazzaqher!'],
  ['fraya','fraya','Granting freedom as Freya!','Toqazto tuto vy tuqaz!'],
];

// other stands of faddras: [place, x, z] in that place's frame; the nearest open spot is taken, until there are the eleven a save knows
const STANDS=[['quad',-24,-14],['quad',25,16],['quad',22,-22],['palace',250,-40],['palace',-250,-40],['palace',36,216],['palace',-36,216],['square',-62,-34],['square',63,36],['market',-30,20]];


export function questPlaces(P){
  if(P.quest)return P.quest;
  const T={version:0,windows:[],faddras:[],roof:null,blossoms:null,island:null},touch=()=>{T.version++;return T};
  const ground=(x,z)=>{const d=P.deckAt?.(x,z)??null,h=P.heightAt(x,z);return d!==null&&d>h?d:h},where=id=>P.places.find(p=>p.id===id);
  /* windows */
  for(const [god,site,line,koshid] of SEVEN){
    const p=P.places.find(p=>p.id==='civic'&&p.site==='temple-'+site),d=p&&CIVIC_DEFS[p.site]?.windows?.filter(w=>w.pane===god).sort((a,b)=>b.head-b.sill-a.head+a.sill)[0];if(!d)continue;
    const [nx,nz]=d.out,t=(d.t??0.6)/2,F=p.y+RISE,[x,z]=at(p,d.x-nx*t,d.z-nz*t),yaw=p.yaw+face(-nx,-nz),[a,b]=at(p,d.x-nx*(t+2.1),d.z-nz*(t+2.1));
    T.windows.push({god,temple:p.site,site,x,y:F+(d.y||0)+d.sill,z,yaw,w:d.w,h:d.head-d.sill,stand:{x:a,y:F,z:b,yaw:yaw+Math.PI},strip:{w:Math.max(1.5,d.w+0.36),h:0.36},line,koshid,text:koshid});
  }
  T.inscribe=(god,text=null)=>{const w=T.windows.find(w=>w.god===god);if(!w)return false;w.text=text===null?w.koshid:String(text);touch();return true};
  /* the roof */
  {const p=P.places.find(p=>p.terrace);if(p){const S=STAIR,y=q=>({...q,yaw:p.yaw}),R=(x,z,h)=>roofPoint(p,x,z,h);
    T.roof={hall:p,y:p.y+ROOF.y,stairs:[y(R(S.a.x,S.a.z0-1.2,0)),y(R((S.mid.x0+S.mid.x1)/2,(S.mid.z0+S.mid.z1)/2,S.mid.y)),y(R((S.top.x0+S.top.x1)/2,(S.top.z0+S.top.z1)/2))],
      scope:{...R(SCOPE.x,SCOPE.z),yaw:p.yaw+SCOPE.yaw,stand:R(SCOPE.x+Math.sin(SCOPE.yaw)*1.25,SCOPE.z+Math.cos(SCOPE.yaw)*1.25)},desk:{...R(DESK.x,DESK.z),yaw:p.yaw+DESK.yaw},seat:R(...DESK.seat),center:R(RINGS.x,RINGS.z)}}}
  /* the garden */
  const stand=(x,z,seed)=>T.faddras.push({x,y:ground(x,z),z,yaw:hash2(seed,5)*TAU,seed,gathered:false});
  {const p=where('palace');if(p&&P.garden){const H=HERBS,[x,z]=at(p,H.x,H.z),o={x,z,yaw:p.yaw},y=ground(x,z),W=(u,v)=>{const [X,Z]=at(o,u,v);return {x:X,y:ground(X,Z),z:Z}};
    const B=T.blossoms={x,y,z,yaw:p.yaw,beds:H.beds.map(([u,v])=>({...W(u,v),yaw:p.yaw,...H.bed})),covers:[],cloths:{...W(...H.cloths),yaw:p.yaw+Math.PI},gaton:H.gaton.map(([u,v,r])=>({...W(u,v),r,yaw:p.yaw})),bench:{...W(...H.bench),yaw:p.yaw}};
    const L=H.bed.d/H.sections;for(const [i,[u,v]] of H.beds.entries())for(let j=0;j<H.sections;j++){const s=i?1:-1,q=v+(j+0.5)*L-H.bed.d/2;B.covers.push({i:B.covers.length,bed:i,...W(u,q),yaw:p.yaw,w:H.bed.w,d:L,stand:{...W(u-s*1.55,q),yaw:p.yaw+face(s,0)},want:null})}
    for(const [i,[u,v]] of H.faddras.entries()){const q=W(u,v);stand(q.x,q.z,i+1)}}}
  // (a spot that is grass, on no road or deck and against nothing solid)
  const good=(x,z)=>{if(P.deckAt(x,z)!==null||P.shoreAt(x,z)<3||P.coverAt(x,z)[0]>0.45)return false;const h=P.heightAt(x,z);if(Math.abs(P.heightAt(x+1,z)-h)>0.35||Math.abs(P.heightAt(x,z+1)-h)>0.35)return false;
    return !(P.solidsOf(chunkAt(x,z))||[]).some(s=>s.r!==undefined?Math.hypot(s.x-x,s.z-z)<s.r+0.9:Math.abs((x-s.x)*Math.cos(s.yaw)-(z-s.z)*Math.sin(s.yaw))<s.w/2+0.9&&Math.abs((x-s.x)*Math.sin(s.yaw)+(z-s.z)*Math.cos(s.yaw))<s.d/2+0.9)};
  for(const [i,[id,lx,lz]] of STANDS.entries()){const p=where(id);if(!p||T.faddras.length>=11)continue;const [x0,z0]=at(p,lx,lz);for(let n=0;n<160;n++){const q=Math.sqrt(n)*1.5,x=x0+Math.cos(n*2.4)*q,z=z0+Math.sin(n*2.4)*q;if(good(x,z)&&T.faddras.every(f=>Math.hypot(f.x-x,f.z-z)>5)){stand(x,z,i+11);break}}}
  T.cover=(i,v=null)=>{const c=T.blossoms?.covers[i];if(!c)return false;c.want=v===null?null:clamp(v,0,1);touch();return true};
  T.gather=(i,on=true)=>{const f=T.faddras[i];if(!f||f.gathered===!!on)return false;f.gathered=!!on;touch();return true};
  T.lit=null;T.ignite=(v=null)=>{T.lit=v===null?null:clamp(v,0,1);touch()};
  /* the farm */
  {const n=(P.isles||[]).findIndex(I=>I.farm),I=P.isles?.[n];if(I){const a=I.farm.a,L=farmLayout(a),S=I.farm.state;
    const young={x:I.x+Math.cos(L.young)*(I.r*0.9+FARM.young.gap+FARM.young.r),z:I.z+Math.sin(L.young)*(I.r*0.9+FARM.young.gap+FARM.young.r),a:L.young,r:FARM.young.r};
    const y=(x,z)=>P.float?.at(x,z)??0.8,live=(o,X,Z,h=0)=>Object.defineProperty(o,'y',{enumerable:true,get:()=>y(X,Z)+h});
    const D=T.island={id:n,isle:I,x:I.x,z:I.z,state:S,layout:L,baskets:[],youngAt:young,get center(){return {x:I.x,y:y(I.x,I.z),z:I.z}}};
    for(const [i,h] of L.heap.entries()){const t=L.spread[i],moved=()=>i>=Math.round(S.load*FARM.baskets),o={i,to:{x:I.x+t[0],z:I.z+t[1]}};
      Object.defineProperties(o,{moved:{enumerable:true,get:moved},x:{enumerable:true,get:()=>I.x+(moved()?t[0]:h[0])},z:{enumerable:true,get:()=>I.z+(moved()?t[1]:h[1])},y:{enumerable:true,get(){return y(o.x,o.z)+(moved()?0:h[2])}},lift:{get:()=>moved()?0:h[2]}});D.baskets.push(o)}
    const set=k=>v=>{const q=clamp(+v||0,0,1);if(S[k]===q)return;S[k]=q;touch()};D.load=set('load');D.roots=set('roots');D.young=set('young');
    D.pods=live({x:I.x+L.pods[0],z:I.z+L.pods[1],of:6,set(k){S.pods=clamp(Math.round(k),0,6);touch()}},I.x+L.pods[0],I.z+L.pods[1]);
    D.landing=()=>P.float.farm?.ends}}
  T.reset=()=>{for(const w of T.windows)w.text=w.koshid;for(const c of T.blossoms?.covers||[])c.want=null;for(const f of T.faddras)f.gathered=false;T.lit=null;if(T.island)Object.assign(T.island.state,{load:1,roots:0,young:0,pods:0});touch()};
  return P.quest=T;
}
// how far out a root of number i has grown when all of them together are at v
export const rootGrown=(v,i,n)=>smoothstep(0,1,clamp(v*1.6-0.6*((i*7)%n)/n,0,1));
