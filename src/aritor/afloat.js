// Standing on what floats: the farm islands, their landings, the harbor's ferry stage and the ferries themselves (isles.js, ferry.js), as
// P.float, which the walker asks before the land (walk.js). Everything rides the tide; islands heave a little and boats go their way, both by
// the city's clock. Pure.
//   P.float.set(t,tide)        this moment: once a frame, before anyone walks
//   P.float.at(x,z,foot)       the floor there, or null      .near(x,z,f)   every solid within a pace
//   P.float.boats[k]           where ferry k is (ferryAt), with .y its deck      .boatAt(x,z)  the boat under (x,z), or null
//   P.float.isleAt(x,z)        the island there, or null     .lift(I)   how high its frame rides now; .tilt(I) -> [slope east, slope south]
import {clamp,lerp} from '../lib/math.js';
import {CHUNK,WORLD,DAY_MINUTES} from './config.js';
import {isleOf,DECK,STAGE} from './isles.js';
import {FARM} from './quest-ground.js';
import {FERRY,DECK_SOLIDS,layoutFerry,ferryAt,toBoat,fromBoat,onDeck} from './ferry.js';
import {COVE,layoutCove} from './village-ferry.js';

export function floatQueries(P){
  if(!P.isles?.length)return;const F=layoutFerry(P),V=layoutCove(P),TAU=Math.PI*2;
  const bins=new Map(),key=(i,j)=>i*4096+j,C=CHUNK*2;
  for(const I of P.isles){const r=I.r*1.05+14;for(let i=Math.floor((I.x-r-WORLD.x0)/C);i<=Math.floor((I.x+r-WORLD.x0)/C);i++)for(let j=Math.floor((I.z-r-WORLD.z0)/C);j<=Math.floor((I.z+r-WORLD.z0)/C);j++){const k=key(i,j);(bins.get(k)||bins.set(k,[]).get(k)).push(I)}}
  let sec=0,tide=0,day=0;const boats=Array.from({length:FERRY.boats+(V?COVE.boats:0)},(_,k)=>ferryAt(P,k,0,{y:FERRY.deck})),tilt=[0,0];
  const isleAt=(x,z)=>{const l=bins.get(key(Math.floor((x-WORLD.x0)/C),Math.floor((z-WORLD.z0)/C)));let best=null,gap=1e9;if(l)for(const I of l){const dx=x-I.x,dz=z-I.z,r=I.r*1.05+14;if(dx*dx+dz*dz<r*r){if(!farm||I!==farm&&I!==farm.farm.host)return I;const q=Math.hypot(dx,dz)-I.r;if(q<gap){gap=q;best=I}}}return best};
  // the small farm: heaped baskets press it down at the side away from its bridge (I.farm.state.load, quest-places.js). The bridge hangs between
  // the two jetties; a new island floats beside it when one has been grown
  const farm=P.isles.find(I=>I.farm)||null,S0={load:0,young:0},FS=farm?.farm.state||S0,ends=[],islet={x:0,z:0,r:FARM.young.r,on:()=>FS.young>0.5};let bridge=null;
  if(farm){const H=farm.farm.host,tip=(I,a)=>{const e=isleOf(I).edge(((a%TAU)+TAU)%TAU)+5.7;return {I,x:I.x+Math.cos(a)*e,z:I.z+Math.sin(a)*e}};ends.push(tip(farm,farm.farm.a),tip(H,H.side));
    const [a,b]=ends,dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);bridge={x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw:Math.atan2(dx,dz),d,w:FARM.bridge.w,a,b};
    const y=TAU/4+farm.farm.a,q=isleOf(farm).edge(((y%TAU)+TAU)%TAU)+FARM.young.gap+FARM.young.r;islet.x=farm.x+Math.cos(y)*q;islet.z=farm.z+Math.sin(y)*q;islet.a=y;islet.from=q-FARM.young.r-FARM.young.gap-FARM.plank;islet.to=q-FARM.young.r+1.2}
  // the slow swell under an island: small ones feel it more
  const lift=I=>(I===farm?-FARM.sink*FS.load:0)+tide+0.035*Math.sin(sec*0.62+I.x)+0.02*Math.sin(sec*0.97+I.z),slope=I=>{const a=0.09/Math.max(24,I.r);tilt[0]=a*Math.sin(sec*0.51+I.z*0.7);tilt[1]=a*Math.sin(sec*0.43+I.x*0.7);if(I===farm){const k=FARM.lean*FS.load;tilt[0]+=k*Math.cos(I.farm.a);tilt[1]+=k*Math.sin(I.farm.a)}return tilt};
  const rides=(I,x,z,h)=>{const q=slope(I);return h+lift(I)+q[0]*(x-I.x)+q[1]*(z-I.z)};
  // the bridge, the plank to the new island and the new island itself, or null
  const between=(x,z)=>{if(!bridge)return null;{const dx=x-bridge.x,dz=z-bridge.z,c=Math.cos(bridge.yaw),s=Math.sin(bridge.yaw),u=dx*c-dz*s,v=dx*s+dz*c;if(Math.abs(u)<=bridge.w/2&&Math.abs(v)<=bridge.d/2+0.35){const [a,b]=ends,t=clamp(v/bridge.d+0.5,0,1);return lerp(rides(a.I,a.x,a.z,DECK),rides(b.I,b.x,b.z,DECK),t)-0.22*Math.sin(t*Math.PI)}}
    if(islet.on()){const dx=x-islet.x,dz=z-islet.z,d=Math.hypot(dx,dz);if(d<islet.r-0.9)return api.isletY();const c=Math.cos(islet.a),s=Math.sin(islet.a),u=(x-farm.x)*c+(z-farm.z)*s,v=(z-farm.z)*c-(x-farm.x)*s;if(Math.abs(v)<0.62&&u>islet.from&&u<islet.to){const t=(u-islet.from)/(islet.to-islet.from),p=[farm.x+c*islet.from,farm.z+s*islet.from];return lerp(rides(farm,p[0],p[1],(isleOf(farm).ground(p[0]-farm.x,p[1]-farm.z).h||DECK)+0.12),api.isletY()+0.08,t)}}
    return null};
  // the stages at the head of a pier, in its frame: a ramp down, then the float
  const ramp=STAGE.out-STAGE.d/2,stages=[F.stage,...V?.stages||[]].map(S=>{const c=Math.cos(S.yaw),s=Math.sin(S.yaw),at=(lx,lz,r)=>({x:S.x+lx*c+lz*s,z:S.z-lx*s+lz*c,r,top:9});return {S,c,s,posts:[at(-(STAGE.w/2-0.35),ramp+0.4,0.18),at(STAGE.w/2-0.35,ramp+0.4,0.18),at(2.3,ramp+0.5,0.22)]}});
  const stage=(x,z)=>{for(const {S,c,s} of stages){const dx=x-S.x,dz=z-S.z;if(dx*dx+dz*dz>400)continue;const lx=dx*c-dz*s,lz=dx*s+dz*c;if(lz<-0.4)return null;
    if(lz<ramp)return Math.abs(lx)<1.7?lerp(S.top,DECK+tide,clamp(lz/ramp,0,1)):null;return lz<=STAGE.out+STAGE.d/2&&Math.abs(lx)<=STAGE.w/2?DECK+tide:null}
    return null};
  // a boat: its deck, and the plank to the stage while it is down
  const boat=(b,x,z)=>{const dx=x-b.x,dz=z-b.z;if(dx*dx+dz*dz>144)return null;const [lx,lz]=toBoat(b,x,z);if(onDeck(lx,lz))return b.y;
    if(b.at>=0&&b.plank>0.35&&Math.abs(lz)<0.8&&lx*b.side>FERRY.w/2-0.7&&lx*b.side<FERRY.w/2+1.7)return lerp(b.y,DECK+tide,clamp((lx*b.side-FERRY.w/2)/1.1,0,1));return null};
  const boatAt=(x,z)=>{for(const b of boats)if(boat(b,x,z)!==null)return b;return null};
  const world=new WeakMap(),worldOf=(I,s)=>{let o=world.get(s);if(!o)world.set(s,o={...s,x:I.x+s.x,z:I.z+s.z,top:s.top+0.8});return o},moving=DECK_SOLIDS.map(s=>({...s,yaw:0,top:99}));
  const pile={x:0,z:0,r:0.44,top:0};   // the farm's baskets, wherever they stand now
  const rail={x:0,z:0,yaw:0,w:0.14,d:0,top:99};
  const api=P.float={boats,isleAt,lift,tilt:slope,boatAt,stage,boat,
    set(t,level=0){day=t;sec=t*DAY_MINUTES*60%86400;tide=level;for(const b of boats){ferryAt(P,b.k,t,b);b.y=tide+FERRY.deck+0.035*Math.sin(sec*0.8+b.k*2)}},
    farm:farm&&{isle:farm,bridge,ends,islet},isletY:()=>0.55+tide+0.045*Math.sin(sec*0.71+1),rides,between,
    get tide(){return tide},get sec(){return sec},get day(){return day},
    at(x,z){for(const b of boats){const y=boat(b,x,z);if(y!==null)return y}
      const y=stage(x,z);if(y!==null)return y;const I=isleAt(x,z);if(!I)return between(x,z);const h=isleOf(I).floor(x-I.x,z-I.z);if(h!==null&&!(I===farm&&islet.on()&&Math.abs((z-I.z)*Math.cos(islet.a)-(x-I.x)*Math.sin(islet.a))<0.62&&(x-I.x)*Math.cos(islet.a)+(z-I.z)*Math.sin(islet.a)>islet.from))return rides(I,x,z,h);return between(x,z)},
    near(x,z,f){
      for(const b of boats){const dx=x-b.x,dz=z-b.z;if(dx*dx+dz*dz>196)continue;for(const [i,s] of DECK_SOLIDS.entries()){const o=moving[i];[o.x,o.z]=fromBoat(b,s.lx,s.lz);o.yaw=b.yaw;f(o)}
        // the rail, open at the gate while the plank is down
        for(const s of [-1,1])for(const e of [-1,1]){const g=b.at>=0&&s===b.side&&b.plank>0.3?FERRY.gate*0.65:0,d=7-g;[rail.x,rail.z]=fromBoat(b,s*(FERRY.w/2-0.12),e*(g+d/2));rail.yaw=b.yaw;rail.d=d;f(rail)}}
      for(const {S,posts} of stages){const dx=x-S.x,dz=z-S.z;if(dx*dx+dz*dz<900)for(const p of posts)f(p)}
      const I=isleAt(x,z);if(I){const l=isleOf(I).solidsNear(x-I.x,z-I.z);if(l)for(const s of l)f(worldOf(I,s));if(I===farm)for(const b of P.quest?.island?.baskets||[]){const dx=b.x-x,dz=b.z-z;if(dx*dx+dz*dz<9){pile.x=b.x;pile.z=b.z;pile.top=b.y+0.62;f(pile)}}}},
  };
}
