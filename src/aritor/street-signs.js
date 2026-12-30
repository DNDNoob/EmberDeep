// Where Aritor's hanging signs go (docs/aritor.md "Signs"): out from the walls, square to the street, so that whoever walks down it has their faces
// before them. Pure; called once everything else stands (town.js). It draws nothing from the plan's random stream and moves nothing.
//   hangStores(P,stores,{LOT})   gives each shop and tavern `hang` {x,w}: how far along its front the sign's arm is (local x), and the board's width
//   streetSigns(P,{heightAt,LOT,FLAG,KIND_NAMES,put})   boards at the corners of the streets that have a name, and of the lanes of each quarter, handed to
//                                 put({kind:'sign',form:'hung',key,x,y,z,yaw,seed,w}): (x,z) on the wall, y its arm, reaching toward -z turned by yaw
import {storePlan} from './stores.js';
import {chunkAt,CHUNK} from './config.js';
import {PLACE_SIGNS,hangKey,signRect} from './signs.js';
import {ELBOW} from './map.js';
import {juts} from './links.js';

export const HANG={shop:1.06,tavern:1.22,street:0.92,quarter:0.82,least:0.58,gap:0.2,hook:0.13,clear:2.45};   // m; clear: headroom under a board
export const boardTall=(key,w)=>w/signRect(key).aspect;
const FLOOR=3.3,frac=v=>v-Math.floor(v);

// what stands about a point: houses (as the lots have them), lantern posts, trees
function around(P,LOT){
  const L=P.lots,near=(x,z)=>{const out=new Set();for(const a of [-1,0,1])for(const b of [-1,0,1]){const c=chunkAt(x+a*24,z+b*24);if(c>=0)out.add(c)}return out};
  const each=(x,z,f)=>{for(const c of near(x,z)){const [from,n]=P.lotsOf[c]||[0,0];for(let i=from;i<from+n;i++)if(f(i*LOT))return true}return false};
  // inside a house (grown by m), other than lot `not`
  const built=(x,z,m=0,not=-1)=>each(x,z,o=>{if(o===not)return false;const dx=x-L[o],dz=z-L[o+1],c=Math.cos(L[o+5]),n=Math.sin(L[o+5]);return Math.abs(dx*c-dz*n)<L[o+3]/2+m&&Math.abs(dx*n+dz*c)<L[o+4]/2+m});
  const G=16,posts=new Map(),key=(x,z)=>Math.floor(x/G)*65536+Math.floor(z/G),file=(x,z,r)=>{const k=key(x,z);(posts.get(k)||posts.set(k,[]).get(k)).push(x,z,r)};
  for(let i=0;i<P.lanterns.length;i+=4)file(P.lanterns[i],P.lanterns[i+2],0.45);
  const T=P.trees,step=P.TREE||6;for(let i=0;i<T.length;i+=step)file(T[i],T[i+2],0.9);
  const post=(x,z,m=0)=>{for(const a of [-1,0,1])for(const b of [-1,0,1]){const q=posts.get(key(x+a*G,z+b*G));if(q)for(let i=0;i<q.length;i+=3)if(Math.hypot(q[i]-x,q[i+1]-z)<q[i+2]+m)return true}return false};
  return {built,post,each};
}
const place=(o,lx,lz)=>{const c=Math.cos(o.yaw),n=Math.sin(o.yaw);return [o.x+lx*c+lz*n,o.z-lx*n+lz*c]};

export function hangStores(P,stores,{LOT}){
  const {built,post}=around(P,LOT);
  for(const s of stores){
    const {hw,hd,doorX}=storePlan(s),not=(s.lot??-1)*LOT,want=s.kind==='tavern'?HANG.tavern:HANG.shop,near=doorX>0?-1:1;let best=null;
    // at the end of the front away from the door, else the other end, else somewhere between
    for(const [k,x] of [near*(hw-0.2),-near*(hw-0.2),near*(hw-1),-near*(hw-1),near*hw*0.4,0].entries()){
      // how far it is across, to the next wall
      let free=9;for(let d=0.3;d<9;d+=0.3){const [px,pz]=place(s,x,-hd-d);if(built(px,pz,0.05,not)){free=d;break}}
      const w=Math.min(want,(free-0.9)*0.42);if(w<HANG.least)continue;
      let bad=k*0.1+(want-w)*2;const [mx,mz]=place(s,x,-hd-HANG.gap-w/2);if(post(mx,mz,w/2+0.1))bad+=1;
      // seen from both ways: nothing built close beside it
      for(const q of [-1,1])for(const d of [0.6,2,4]){const [px,pz]=place(s,x+q*d,-hd-HANG.gap-w*0.7);if(built(px,pz,0,not))bad+=d<1?3:0.6}
      if(!best||bad<best.bad)best={bad,x,w}}
    s.hang=best?{x:+best.x.toFixed(3),w:+best.w.toFixed(3)}:{x:near*(hw-0.2),w:HANG.least};
  }
}

export function streetSigns(P,{heightAt,LOT,FLAG,KIND_NAMES,put}){
  const {built,post}=around(P,LOT),L=P.lots,done=new Map(),G=64;
  const cell=(x,z)=>Math.floor(x/G)*4096+Math.floor(z/G),close=(x,z,r,key)=>{const n=Math.ceil(r/G);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(const q of done.get(cell(x+a*G,z+b*G))||[])if((key?q.key===key:true)&&Math.hypot(q.x-x,q.z-z)<r)return true;return false};
  // the named streets as short pieces, filed by where they are
  const seg=new Map(),lay=(key,pts,hw)=>{for(let i=1;i<pts.length;i++){const [a,b]=[pts[i-1],pts[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/8));for(let k=0;k<n;k++){const x=a[0]+(b[0]-a[0])*(k+0.5)/n,z=a[1]+(b[1]-a[1])*(k+0.5)/n,c=cell(x,z);(seg.get(c)||seg.set(c,[]).get(c)).push({key,x,z,tx:(b[0]-a[0])/l,tz:(b[1]-a[1])/l,hw:typeof hw==='number'?hw:hw[i]})}}};
  for(const r of P.roads){const key=r.id==='ring'?'ring':'road.'+r.id;if(!PLACE_SIGNS[key])continue;const pts=[];for(let i=0;i<r.pts.length;i+=2)pts.push([r.pts[i],r.pts[i+1]]);lay(key,pts,r.hw)}
  lay('road.elbow',ELBOW.pts,ELBOW.w/2);P.signEnds=new Map();
  const streetAt=(x,z)=>{let best=null,d=1e9;for(const a of [-1,0,1])for(const b of [-1,0,1])for(const q of seg.get(cell(x+a*G,z+b*G))||[]){const e=Math.hypot(q.x-x,q.z-z)-q.hw;if(e<d){d=e;best=q}}return best&&d<(best.key==='road.elbow'?5:7)?best:null};
  // each house at a corner of its row: the end of its front with nothing built beside it
  for(let pass=0;pass<2;pass++)for(let o=0;o<L.length;o+=LOT){
    const flags=L[o+11],style=L[o+7],floors=L[o+6];if(flags&(FLAG.store|FLAG.stair)||floors<2||style===2||style===5)continue;
    const at={x:L[o],z:L[o+1],yaw:L[o+5]},w=L[o+3],d=L[o+4];if(w<4.5||juts(style,floors,L[o+8],L[o+9]))continue;
    const front=place(at,0,-d/2-1.5),road=streetAt(...front);if(!pass!==!!road)continue;
    // it must look onto that street, not stand end-on to it
    const fx=-Math.sin(at.yaw),fz=-Math.cos(at.yaw);if(road&&Math.abs(fx*road.tx+fz*road.tz)>0.5)continue;
    const key=road?road.key:'d.'+KIND_NAMES[L[o+9]];if(!PLACE_SIGNS[key]||!hangKey(key))continue;
    for(const q of frac(L[o+8]*17.3)<0.5?[-1,1]:[1,-1]){
      const lx=q*(w/2-0.09),[bx,bz]=place(at,q*(w/2+1.3),-d/2+0.8);if(built(bx,bz,0.3,o))continue;
      const [x,z]=place(at,lx,-d/2),size=road?HANG.street:HANG.quarter,[mx,mz]=place(at,lx,-d/2-HANG.gap-size/2);
      if(road?close(x,z,key==='road.elbow'?38:62,key)||close(x,z,16):close(x,z,105,key)||close(x,z,34))continue;
      if(post(mx,mz,size/2+0.25)||built(mx,mz,size/2,o))continue;
      let free=9;for(let e=0.5;e<9;e+=0.4){const [px,pz]=place(at,lx,-d/2-e);if(built(px,pz,0.05,o)){free=e;break}}if(free<2.4)continue;
      const k=hangKey(key),wide=Math.min(size,(free-0.9)*0.42),low=Math.max(heightAt(mx,mz),heightAt(...place(at,lx,-d/2-0.2))),y=low+HANG.clear+0.5+HANG.hook+boardTall(k,wide);
      if(y>L[o+2]+floors*FLOOR-0.7||y<L[o+2]+2.6)continue;
      put({kind:'sign',form:'hung',key:k,x,y,z,yaw:at.yaw,seed:frac(L[o+8]*31.7),w:+wide.toFixed(2)});
      P.signEnds.set(o/LOT,q);   // (the house keeps its door's hood and its lowest balcony off that end: houses.js)
      const c=cell(x,z);(done.get(c)||done.set(c,[]).get(c)).push({key,x,z});break}
  }
}
