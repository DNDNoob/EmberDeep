// What the bard tells in the Public Square and what the fire shows of it, second by second. Pure: everything is a function of the time t since he
// came, so a party sees one telling. The words follow the prologue of the novel; nothing here is made up beyond how long a thing takes.
//   BEATS    [{t,line,clip,crowd,sfx}]          THROWS [{t,color}]        END, LEAVES, CAKE
//   stageAt(t,out) -> out: per BODIES entry {x,y,z,s,f,l,r,k,d,yaw,vx,vy,vz}, in the fire's own frame (y 0 its foot)
//     s: size; f: 0 a ball of smoke, 1 a figure; l,r: how far its arms are lifted (radians); k: how bright; d: 0 itself, 1 loose dust
//   fireAt(t,out) -> {h,w,mix,glow}  the flames: height, width, how much of blue and red is in them, light on people
//   bardAt(t) -> {a,r,clip,speed,held,on}  where he is round the fire
import {TAU,clamp,lerp,smoothstep} from '../../lib/math.js';

export const BODIES=['eloyan','gado','tega','vando','kalon','ari','tomah','first','second','third','song'];
export const BEATS=[
  {t:0,crowd:'point',sfx:'aritorFlash'},
  {t:3.5,line:'In the beginning, Agravosk lay barren: a vast expanse of formless dust.',crowd:'watch',clip:'talk'},
  {t:10.6,line:'But then, there was light.',clip:'throw',crowd:'cheer'},
  {t:15.5,line:'Eloyan took the formless dust and bound it, and forged of it the Celestial Kings and Queens.',clip:'talk',crowd:'watch'},
  {t:25,line:'Here is Gado, the eternal light, at the heart of them all.',clip:'throw',crowd:'point'},
  {t:33,line:'Round Gado they danced, each in its own place. And there was peace.',clip:'talk',crowd:'watch'},
  {t:42,line:'Until Kalon, King of Destruction and Chaos, left his place in the dance.',clip:'point',crowd:'watch'},
  {t:49.5,line:'He made war on Ari, Queen of Life and Peace, the best beloved daughter of Eloyan.',clip:'talk',crowd:'talk'},
  {t:58,line:'And Tomah, who never leaves Ari, gave a great shout, and called on Gado for help.',clip:'talk',crowd:'watch'},
  {t:66,line:'But Gado may only watch. So Gado sought out Tega, the King of Strength.',clip:'talk',crowd:'watch'},
  {t:73,line:'Tega took hold of Kalon, and held him still, and Kalon burned in his grasp!',clip:'throw',crowd:'cheer'},
  {t:81.5,line:'Tega cried out, and let go. But he had struck Kalon a deadly wound.',clip:'point',crowd:'shake',sfx:'aritorShout'},
  {t:90,line:'Then, from very far off, Vando sang: the Queen of Foresight.',clip:'strum',crowd:'watch'},
  {t:97,line:'A sweet, cold song of starlight, and only Gado could hear it. One would come to make Agravosk whole. But not for four thousand years.',clip:'strum',crowd:'watch'},
  {t:109,line:'Too late for Ari! So Tomah flew to stand in Kalon\'s way.',clip:'point',crowd:'talk'},
  {t:115.5,line:'Four thousand years of peace, said Tomah. Then Ari will come willingly, and give up her Heart of Life.',clip:'talk',crowd:'watch'},
  {t:125.5,line:'Kalon was wounded, and knew nothing of the song. He agreed, if he might stay near, and keep a watchful eye on Ari.',clip:'talk',crowd:'shake'},
  {t:136.5,line:'And so the Agravosk Tryst was born.',clip:'cheer',crowd:'point'},
  {t:143,line:'Kalon dances round Ari, and Tomah round them both, and all of them round Gado. And there is peace.',clip:'strum',crowd:'watch'},
  {t:154,clip:'clap',crowd:'cheer',sfx:'aritorClap'},
];
export const THROWS=[{t:10.4,kind:0},{t:25.6,kind:1},{t:73.4,kind:2},{t:81.3,kind:3},{t:136.4,kind:1}];   // what burst: 0 white, 1 every color, 2 blue and red, 3 red
export const LAST=136.5,CLAP=154.4,LEAVES=157,CAKE=157.6,END=168;
// the three-stringed instrument: a phrase each, by its number (sfx aritorThreeString)
export const MUSIC=[90.5,93.2,96,98.8,101.6,104.4,143.4,146.2,149].map((t,i)=>({t,n:i}));

/* ---------- the bodies' ways ---------- */
// A key: [t, {…}]. p: a place; o: [round whom, how far, turns a second, phase, tilt]; the rest as above. What a key leaves out stays as it was.
const G=[0,4.5,0];
const way={
  gado:[[0,{p:[0,3,0],s:0.2,k:0.3,d:1}],[17,{}],[24,{p:G,s:0.35,k:1,d:0}],[27,{s:0.98,k:1.5}],[60,{}],[62,{s:1.12,k:2.1}],[65,{s:0.94,k:1.2}],[69,{s:1.1,k:2}],[73,{s:0.86,k:0.8}],[97,{}],[101,{s:1.02,k:1.8}],[109,{s:0.88,k:1}],[137,{}],[141,{s:0.9,k:1.5}],[CLAP-0.2,{}],[CLAP+2.2,{k:0,d:1}]],
  eloyan:[[0,{p:[0,3.1,0],s:1.9,f:1,l:0.4,r:0.4,k:0.25,d:1}],[14,{}],[17.5,{d:0,k:1.35,l:1.2,r:1.2}],[21,{l:2.3,r:2.3}],[25,{l:1.4,r:1.4}],[29,{k:0,d:1,s:2.6}]],
  tega:[[0,{p:[1,3,0],s:0.2,f:0,l:0.3,r:0.3,k:0.3,d:1}],[18,{}],[23,{o:[null,1.7,0.09,2.2,0.25],d:0,k:1}],[29,{o:['gado',3.5,0.035,2.4,0.1],s:0.5}],[42,{k:0.9}],[50,{k:0.45}],[66,{}],[69.5,{o:['kalon',0,0,0,0,[-0.1,0.95,-0.5]],s:0.7,k:1.3,yaw:0}],[72.5,{f:1,s:2.35,l:0.9,r:0.9}],[74,{l:0.62,r:0.62}],[80.8,{}],[82,{l:2.6,r:2.5,k:1.7}],[86,{o:[null,4.4,0,3.5,0,[0,4.6,0]],f:0.6,l:0.2,r:0.2,k:0.7}],[90,{f:0,s:0.48,k:0.45}],[137,{}],[142,{o:['gado',3.6,0.035,2.4,0.1],k:0.9}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  kalon:[[0,{p:[-1,3,0],s:0.2,f:0,l:0.4,r:0.4,k:0.3,d:1}],[18,{}],[23,{o:[null,1.7,0.09,0.4,0.25],d:0,k:1}],[29,{o:['gado',4.5,0.028,3.6,0.05],s:0.42}],[42,{k:1.2}],[46,{p:[-2.7,3.0,0.7],s:0.75,k:1.5,yaw:0.5}],[49,{f:1,s:1.7,l:1.1,r:0.9}],[53,{l:2.5,r:1.7}],[58,{l:1.6,r:1.3}],[66,{p:[-2.2,3.0,0.7]}],[72.5,{s:1.4}],[74,{l:0.5,r:0.5,k:1.8}],[80.8,{k:2.1}],[82,{l:2.7,r:2.7,k:2.4}],[85,{f:0.35,s:1.1,l:1,r:1,k:1.2}],[88,{f:0,s:0.62,p:[-2.4,2.9,0.7],k:1.3}],[109,{p:[-1.0,2.9,0.7],s:0.72}],[112,{f:1,s:1.65,l:1.3,r:1.1,k:1.4,p:[-1.35,3,0.7]}],[118,{l:0.5,r:0.5}],[128,{l:0.4,r:2.7}],[135,{l:0.4,r:0.5}],[137.5,{f:0,s:0.45}],[140,{o:['ari',1.0,0.16,0.4,0.2],s:0.36,k:1.4}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  ari:[[0,{p:[1,3,1],s:0.2,f:0,l:0.4,r:0.4,k:0.3,d:1}],[18,{}],[23,{o:[null,1.7,0.09,4.0,0.25],d:0,k:1}],[29,{o:['gado',2.4,0.06,0.2,0.12],s:0.42}],[47,{k:1.1}],[50.5,{p:[2.35,2.9,0.6],s:0.7,yaw:-0.35}],[53,{f:1,s:1.6,l:0.7,r:0.7,k:1.35}],[58,{l:1.5,r:0.5}],[74,{l:0.6,r:0.6}],[88,{l:1.7,r:0.7}],[112,{k:1.1}],[118,{l:0.5,r:0.5,k:1.3}],[121,{l:1.25,r:1.25,k:2.0}],[126,{l:0.4,r:0.4,k:1.2}],[136.5,{}],[139,{f:0,s:0.5}],[143,{o:['gado',3.1,0.035,0.35,0.1],s:0.46,k:1.3}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  tomah:[[0,{p:[0,3,1],s:0.15,f:0,l:0.4,r:0.4,k:0.3,d:1}],[18,{}],[23,{o:[null,1.7,0.09,4.9,0.25],d:0,k:1}],[29,{o:['ari',0.75,0.2,0,0.4],s:0.26}],[50,{o:['ari',1.15,0.34,0,0.3],s:0.3,k:1.4}],[58,{}],[59.5,{p:[1.3,3.5,1.1],yaw:0.2}],[61,{f:1,s:1.15,l:2.7,r:2.7,k:1.8}],[65,{l:0.8,r:0.8,k:1.4}],[70,{f:0,s:0.3}],[73,{o:['ari',1.15,0.3,0,0.3]}],[109,{}],[112,{p:[0.35,2.75,0.9],s:0.45,k:1.6}],[114,{f:1,s:1.2,l:1.55,r:0.4,yaw:-0.5}],[118,{l:0.5,r:1.4}],[128,{l:2.7,r:0.4}],[135,{l:0.5}],[137.5,{f:0,s:0.3}],[140,{o:['ari',1.75,-0.11,1.5,0.35],s:0.27,k:1.5}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  vando:[[0,{p:[2,3,-1],s:0.2,f:0,l:0.3,r:0.3,k:0.3,d:1}],[18,{}],[23,{o:[null,1.7,0.09,5.6,0.25],d:0,k:1}],[30,{o:['gado',5.6,0.012,5.45,0.05],s:0.4,k:1.1}],[49,{k:0.5}],[88,{}],[91,{p:[-4.7,4.1,-1.3],s:0.6,k:2,yaw:0.3}],[93.5,{f:1,s:1.5,l:1.2,r:0.5}],[98,{l:1.7,r:1.3}],[103,{l:1.2,r:1.8}],[108,{l:0.4,r:0.4}],[111,{f:0,s:0.42,k:0.7}],[138,{o:['gado',5.4,0.012,5.45,0.05],k:1}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  first:[[0,{p:[0,3,0],s:0.12,k:0.3,d:1}],[19,{}],[24,{o:[null,1.7,0.09,1.3,0.25],d:0,k:1}],[30,{o:['gado',1.55,0.1,1,0.2],s:0.22}],[49,{k:0.4}],[138,{k:1}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  second:[[0,{p:[0,3,0],s:0.12,k:0.3,d:1}],[19,{}],[24,{o:[null,1.7,0.09,3.1,0.25],d:0,k:1}],[30,{o:['gado',3.0,0.045,4.4,0.15],s:0.27}],[49,{k:0.4}],[138,{k:1}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  third:[[0,{p:[0,3,0],s:0.12,k:0.3,d:1}],[19,{}],[24,{o:[null,1.7,0.09,2.6,0.25],d:0,k:1}],[30,{o:['gado',4.0,0.03,1.7,0.1],s:0.3}],[49,{k:0.4}],[138,{k:1}],[CLAP-0.2,{}],[CLAP+2,{k:0,d:1}]],
  // Vando's song on its way to Gado, five times over
  song:[[0,{o:['vando',0,0,0,0,[0,0.9,0]],s:0.3,k:0,d:0}],...[92.5,95.6,98.7,101.8,104.9].flatMap(t=>[[t,{o:['vando',0,0,0,0,[0.3,0.9,0]],k:0}],[t+0.5,{k:1.4}],[t+2.3,{o:['gado',0,0,0,0,[0,0,0]],k:1.1}],[t+2.7,{k:0}],[t+2.8,{o:['vando',0,0,0,0,[0,0.9,0]]}]])],
};
const FIELDS=['s','f','l','r','k','d','yaw'];
// each key made whole, once
const TRACKS=Object.fromEntries(BODIES.map(id=>{let was={p:[0,3,0],s:0.2,f:0,l:0.3,r:0.3,k:0,d:0,yaw:0};return [id,way[id].map(([t,q])=>{const n={...was,...q};if(q.p)n.o=null;if(q.o)n.p=null;was=n;return [t,n]})]}));
function placeOf(q,t,out){
  if(q.p){out[0]=q.p[0];out[1]=q.p[1];out[2]=q.p[2];return out}
  const [who,r,turns,ph,tilt,off]=q.o,a=ph+turns*TAU*t,c=who?where(who,t,[0,0,0]):[0,off?0:3.2,0];
  out[0]=c[0]+Math.cos(a)*r+(off?.[0]||0);out[1]=c[1]+Math.sin(a+0.8)*r*tilt+(off?.[1]||0);out[2]=c[2]+Math.sin(a)*r*0.82+(off?.[2]||0);return out;
}
const seek=(K,t)=>{let i=0;while(i<K.length-1&&K[i+1][0]<=t)i++;return i};
const P=[0,0,0],Q=[0,0,0];
function where(id,t,out){const K=TRACKS[id],i=seek(K,t),a=K[i],b=K[i+1];placeOf(a[1],t,out);if(!b||a[1].p===b[1].p&&a[1].o===b[1].o)return out;const e=smoothstep(a[0],b[0],t),q=placeOf(b[1],t,[0,0,0]);for(let j=0;j<3;j++)out[j]=lerp(out[j],q[j],e);return out}
export function stageAt(t,out=[]){
  for(const [n,id] of BODIES.entries()){
    const K=TRACKS[id],i=seek(K,t),a=K[i][1],b=(K[i+1]||K[i])[1],e=K[i+1]?smoothstep(K[i][0],K[i+1][0],t):0,o=out[n]||(out[n]={});
    for(const k of FIELDS)o[k]=lerp(a[k],b[k],e);
    where(id,t,P);where(id,t-0.12,Q);o.x=P[0];o.y=P[1];o.z=P[2];o.vx=(P[0]-Q[0])/0.12;o.vy=(P[1]-Q[1])/0.12;o.vz=(P[2]-Q[2])/0.12;
    // held and wounded, they do not keep still
    const held=id==='kalon'||id==='tega'?smoothstep(73,74.5,t)*(1-smoothstep(81,83,t)):0;if(held){const w=id==='kalon'?1:0.4;o.x+=Math.sin(t*11)*0.1*held*w;o.y+=Math.sin(t*13.7)*0.07*held*w;o.l+=Math.sin(t*9)*0.5*held*w;o.r+=Math.cos(t*10.3)*0.5*held*w}
    if(id==='vando')o.y+=o.f*Math.sin(t*1.6)*0.06;
  }
  return out;
}
export function fireAt(t,out={}){
  let h=t<0?0.8:1.15,glow=1,mix=0;for(const q of THROWS){const a=t-q.t;if(a>0){h+=1.5*Math.exp(-a*1.1)*Math.min(1,a*6);glow+=2.6*Math.exp(-a*1.6)}}
  if(t>0&&t<1.5)glow+=2*Math.exp(-t*3);
  mix=smoothstep(73,74.5,t)*(1-smoothstep(84,88,t));h+=mix*0.5*(1+0.4*Math.sin(t*7));
  const down=smoothstep(CLAP,CLAP+2.4,t);out.h=lerp(h,0.14,down);out.w=lerp(0.55,0.42,down);out.mix=mix;out.glow=lerp(glow*(0.92+0.08*Math.sin(t*9.1)*Math.sin(t*5.3)),0.22,down);return out;
}
/* ---------- the man himself ---------- */
// [t, angle]: he keeps to one side to speak, and goes all the way round while Tomah calls
const ROUND=[[0,0],[34,0],[41,0.95],[58,0.95],[71,0.95+TAU*0.86],[109,0.95+TAU*0.86],[115,TAU],[136,TAU],[142,TAU+0.3],[150,TAU]];
export const NEAR=1.75;
export const beatAt=t=>{let i=-1;while(i<BEATS.length-1&&BEATS[i+1].t<=t)i++;return i};
export function bardAt(t){
  let i=0;while(i<ROUND.length-1&&ROUND[i+1][0]<=t)i++;const a=ROUND[i],b=ROUND[i+1]||a,l=b[0]-a[0]||1,w=(b[1]-a[1])/l,b_=BEATS[beatAt(t)],since=b_?t-b_.t:0;
  let clip=b_?.clip||'stand';if(clip==='throw'&&since>1.5||clip==='point'&&since>3.2||clip==='cheer'&&since>2.6)clip='talk';if(clip==='clap'&&since>1.6)clip='stand';
  return {a:a[1]+w*(t-a[0]),r:NEAR,clip:w?'walk':clip,speed:Math.abs(w)*NEAR,dir:Math.sign(w),since,on:t>=0&&t<LEAVES};
}
