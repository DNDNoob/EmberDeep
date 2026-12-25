// Sercie Tower's ground plan: the crag in the bay, the terrace on it, the bridge, the stairs cut down to the landing stage, and where one may
// walk. The one source for the plan (plan.js: heights, decks, solids, spots) and the models (assets/aritor-sercie.js). Pure.
// The tower's own frame: origin in the middle of the terrace, -z toward the city, y 0 the terrace (`h` meters over the lake), angles atan2(z,x).
import {SERCIE as S} from './map.js';
import {valueNoise2} from '../lib/rng.js';
import {TAU,clamp,lerp,smoothstep} from '../lib/math.js';

export const RISE=3;            // how much higher the terrace lies than the forecourt on the cliff
export const TERRACE=[[-18,-31],[18,-31],[26,-20],[26,22],[18,30],[-18,30],[-26,22],[-26,-20]];
export const YARD={z:-169,w:34,d:30};   // the forecourt at the bridge head
export const BRIDGE={z0:-154,z1:-30.4,w:7.4,a:9.5,arches:[-137.5,-113.9,-90.3,-66.7,-43.1],piers:[-125.7,-102.1,-78.5,-54.9],pier:4.6};
export const GATE={z:-28.6,a:2.7,x:5.6,d:2.2};   // the arch where the bridge comes in: half its opening, half its width, its depth
export const TOWER={z:4,hw:7.6};
export const HALLS=[{x0:-20.5,x1:-7,z0:-7,z1:17,eaves:11.5,ridge:23.5,bays:4},{x0:7,x1:17.5,z0:0,z1:19,eaves:8.2,ridge:17.4,bays:4}];
export const APSE={z:12.5,r:8.6},TURRET={x:-8.6,z:12.2,r:2.5};
export const PORTAL={z:-6.9,hw:4.7,a:3.15,floor:0.68,door:-4.75};
const STAIR_W=2.6,STAGE_Y=1.9;

// the crag's waterline, and the edge of its top: how far from the middle, by angle
export const foot=a=>47.5+2.6*Math.sin(2*a+.7)+1.8*Math.sin(3*a+2.1)+1.2*Math.sin(7*a+.4)+.8*Math.sin(13*a+1.9);
export const edge=a=>{const c=Math.cos(a),s=Math.sin(a);let best=99;for(let i=0;i<8;i++){const [ax,az]=TERRACE[i],[bx,bz]=TERRACE[(i+1)%8],nx=bz-az,nz=ax-bx,q=nx*c+nz*s;if(q>1e-6)best=Math.min(best,(nx*ax+nz*az)/q)}return best};

// the flights down to the water: [{x,z,yaw,w,d,y0,y1}], y over the terrace, going down along local +z. Landings between them
export function stairs(h){
  const out=[],n=7,arc=105*TAU/360,from=222*TAU/360,flat=2.6,drop=(h-STAGE_Y)/n,at=t=>{const a=from-arc*t,r=34.4+9.4*smoothstep(0,1,t);return [Math.cos(a)*r,Math.sin(a)*r]};
  // equal lengths along the curve
  const M=400,cum=[0];for(let i=1;i<=M;i++){const p=at((i-1)/M),q=at(i/M);cum.push(cum[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]))}
  const point=s=>{let i=1;while(i<M&&cum[i]<s)i++;return at((i-1+clamp((s-cum[i-1])/(cum[i]-cum[i-1]),0,1))/M)},run=(cum[M]-flat*n)/n;let s=0,y=0;
  const piece=(len,y0,y1,more)=>{const a=point(s),b=point(s+len),dx=b[0]-a[0],dz=b[1]-a[1];out.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,yaw:Math.atan2(dx,dz),w:STAIR_W,d:Math.hypot(dx,dz)+more,y0,y1,flat:y0===y1});s+=len};
  for(let i=0;i<n;i++){piece(flat,y,y,.9);piece(run,y,y-drop,0);y-=drop}
  const p=point(cum[M]),q=point(cum[M]-1),yaw=Math.atan2(p[0]-q[0],p[1]-q[1]),l=Math.hypot(...p);
  return {pieces:out,stage:{x:p[0]*(1+1/l)+Math.sin(yaw)*3.4,z:p[1]*(1+1/l)+Math.cos(yaw)*3.4,yaw,w:6.4,d:8.6,y:STAGE_Y-h},from,arc,at};
}
// how high the stairs run at an angle, with how much of a ledge the crag leaves there
export function ledge(st){
  const T=[];for(const p of st.pieces)for(const e of [-1,1]){const x=p.x+Math.sin(p.yaw)*p.d/2*e*.96,z=p.z+Math.cos(p.yaw)*p.d/2*e*.96;T.push([Math.atan2(z,x)+(z<0?TAU:0),e<0?p.y0:p.y1,Math.hypot(x,z)])}
  T.sort((a,b)=>b[0]-a[0]);const n=T.length-1;
  return a=>{a=((a%TAU)+TAU)%TAU;if(a>T[0][0]+.03||a<T[n][0]-.2)return null;if(a>=T[0][0])return [T[0][1],T[0][2]];if(a<=T[n][0])return [T[n][1],T[n][2]];
    let i=1;while(i<n&&T[i][0]>a)i++;const k=clamp((T[i-1][0]-a)/((T[i-1][0]-T[i][0])||1),0,1);return [lerp(T[i-1][1],T[i][1],k),lerp(T[i-1][2],T[i][2],k)]};
}

/* ---------- into the city's plan ---------- */
const co=Math.cos(S.yaw),si=Math.sin(S.yaw);
export const world=(x,z)=>[S.x+x*co+z*si,S.z-x*si+z*co];
export const yard={x:world(0,YARD.z)[0],z:world(0,YARD.z)[1],yaw:S.yaw,w:YARD.w,d:YARD.d};
export const REACH=420;         // how far off the crag is still the nearest shore to anything
// the shore distance the crag gives a point, before the coast's own is asked
export const shoreOf=(x,z)=>{const dx=x-S.x,dz=z-S.z;return foot(Math.atan2(dx*si+dz*co,dx*co-dz*si))-Math.hypot(dx,dz)};
// The height map only holds a low rock, inside the drawn one: what is walked on out here are decks
export const bedOf=(shore,h)=>shore>0?Math.min(1.5,.16*shore):Math.min(h,shore>-14?shore*.7:-9.8+(shore+14)*.03);

// decks, solids, spots, lanterns and statues, in the world. h: the terrace over the lake, head: the forecourt
export function sercieWalks(h,head){
  const decks=[],solids=[],spots=[],lanterns=[],statues=[],props=[];
  const deck=(x,z,yaw,w,d,y0,y1=y0)=>{const [X,Z]=world(x,z);decks.push({x:X,z:Z,yaw:S.yaw+yaw,w,d,y0:h+y0,y1:h+y1,rail:false,kind:'sercie'})};
  const box=(x0,z0,x1,z1,top,bot)=>{const [X,Z]=world((x0+x1)/2,(z0+z1)/2);solids.push({x:X,z:Z,yaw:S.yaw,w:Math.abs(x1-x0),d:Math.abs(z1-z0),top:h+top,...(bot===undefined?{}:{bot:h+bot})})};
  const line=(ax,az,bx,bz,t,top)=>{const [X,Z]=world((ax+bx)/2,(az+bz)/2);solids.push({x:X,z:Z,yaw:S.yaw+Math.atan2(bx-ax,bz-az),w:t,d:Math.hypot(bx-ax,bz-az)+t,top:h+top})};
  // the terrace: two boxes and a slab along each cut corner
  deck(0,1,0,52,42,0);deck(0,-.5,0,36,61,0);
  for(const [i,j] of [[1,2],[3,4],[5,6],[7,0]]){const [ax,az]=TERRACE[i],[bx,bz]=TERRACE[j],yaw=Math.atan2(bx-ax,bz-az),L=Math.hypot(bx-ax,bz-az),nx=(bz-az)/L,nz=(ax-bx)/L;deck((ax+bx)/2-nx*3.5,(az+bz)/2-nz*3.5,yaw,7,L,0)}
  const st=stairs(h),first=st.pieces[0];
  // the parapet, open to the bridge and to the stairs
  for(let i=0;i<8;i++){const [ax,az]=TERRACE[i],[bx,bz]=TERRACE[(i+1)%8];
    if(i===0){line(ax,az,-GATE.x,az,.5,1.2);line(GATE.x,az,bx,bz,.5,1.2);continue}
    const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,t=(first.x-ax)*ux+(first.z-az)*uz;
    if(i===7){line(ax,az,ax+ux*(t-1.5),az+uz*(t-1.5),.5,1.2);line(ax+ux*(t+1.5),az+uz*(t+1.5),bx,bz,.5,1.2);continue}
    line(ax,az,bx,bz,.5,1.2)}
  // the stairs: a deck a flight, the rock on one hand and a low wall on the other
  st.pieces.forEach((p,i)=>{deck(p.x,p.z,p.yaw,p.w,p.d,p.y0,p.y1);
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw),out=p.x*c-p.z*s>0?1:-1,wall=(o,t,len)=>{const X=p.x+o*c,Z=p.z-o*s,hd=len/2;line(X-s*hd,Z-c*hd,X+s*hd,Z+c*hd,t,p.y0+1.1)};
    wall(out*(p.w/2+.16),.34,p.d-(p.flat?.5:0));if(i)wall(-out*(p.w/2+.2),.5,p.d-.3)});
  // onto the first landing from the terrace
  {const l=Math.hypot(first.x,first.z);deck(first.x*(1-1.2/l),first.z*(1-1.2/l),first.yaw,3,2.8,0)}
  const g=st.stage;deck(g.x,g.z,g.yaw,g.w,g.d,g.y);
  const D=[0,BRIDGE.z0,BRIDGE.z1],len=D[2]-D[1],W=BRIDGE.w/2,yb=z=>(head-h)*(D[2]-z)/len;
  deck(0,(D[1]+D[2])/2,0,BRIDGE.w,len,head-h,0);
  // its parapets, in lengths, so that the top follows the slope
  for(const s of [-1,1])for(let i=0;i<12;i++){const a=D[1]+len*i/12,b=D[1]+len*(i+1)/12;line(s*(W-.2),a,s*(W-.2),b,.44,Math.max(yb(a),yb(b))+1.15)}
  // wing walls from the bridge head to either side, so that nobody walks round the end of it over the cliff
  for(const s of [-1,1]){line(s*(W+.3),D[1],s*(YARD.w/2),D[1]-1,.6,head-h+1.2);line(s*YARD.w/2,D[1]-1,s*YARD.w/2,D[1]-15,.6,head-h+1.2)
    box(s*(W-.1),D[1]-1.2,s*(W+2.1),D[1]+1,head-h+9);
    box(s*GATE.a,GATE.z-GATE.d/2,s*GATE.x,GATE.z+GATE.d/2,9.5)}
  // the buildings
  const T=TOWER,b=T.hw+1.5;box(-b,T.z-b,b,T.z+b,70);
  for(const H of HALLS)box(H.x0-.9,H.z0-.3,H.x1,H.z1+.3,H.eaves);
  box(-APSE.r+.6,APSE.z,APSE.r-.6,APSE.z+APSE.r,15);
  const P=PORTAL;for(const s of [-1,1])box(s*P.a,P.z,s*P.hw,-2,13);box(-P.a,P.door,P.a,-2,13);
  deck(0,P.z-.75,0,7.6,1.5,0,P.floor);deck(0,(P.z+P.door)/2,0,P.a*2,P.door-P.z,P.floor);
  // people: guards at both ends, sercies on the terrace and the bridge
  const DAY=[1,.7,.15,.8,1,1],spot=(act,x,z,yaw,y,who,own)=>{const [X,Z]=world(x,z);spots.push({act,x:X,y:h+y,z:Z,yaw:S.yaw+yaw,who,...(own&&{chance:DAY})})},PI=Math.PI;
  for(const s of [-1,1]){spot('guard',s*2.9,D[1]-1.6,0,head-h);spot('guard',s*1.9,GATE.z-2.2,0,0);spot('watch',s*2.4,P.z-2.6,0,0,'sercie',true)}
  spot('watch',-24.6,-6,PI/2,0,'sercie',true);spot('watch',13,-24,2.2,0,'sercie',true);spot('watch',14.2,-23.1,-.95,0,'sercie',true);spot('read',21.5,-12,PI/2,0,'sercie',true);
  spot('watch',2.8,-86,-PI/2,yb(-86),'sercie',true);spot('watch',6,28.4,PI,0,'sercie',true);spot('watch',-10,-22,2.7,0,'sercie',true);
  {const c=Math.cos(g.yaw),s=Math.sin(g.yaw);spot('load',g.x+s*1.5,g.z+c*1.5,g.yaw+PI,g.y,'sailor',true)}
  // light: the city's own lanterns along the bridge, by the gate, round the terrace and down the stairs
  const lamp=(x,z,yaw,y)=>{const [X,Z]=world(x,z);lanterns.push(X,h+y,Z,S.yaw+yaw)};
  for(const z of BRIDGE.piers)for(const s of [-1,1])lamp(s*(W-.62),z,s*PI/2,yb(z));
  for(const s of [-1,1]){lamp(s*6.6,-27.2,PI,0);lamp(s*(W+3),D[1]-2.4,0,head-h);lamp(s*6.2,-8.6,0,0);lamp(s*13,29.2,0,0)}
  lamp(-25.2,3,-PI/2,0);lamp(25.2,-8,PI/2,0);lamp(25.2,12,PI/2,0);
  st.pieces.forEach((p,i)=>{if(p.flat&&i%4===2){const l=Math.hypot(p.x,p.z);lamp(p.x*(1+.95/l),p.z*(1+.95/l),Math.atan2(p.x,p.z),p.y0)}});
  lamp(g.x+Math.cos(g.yaw)*(g.w/2-.5)*-1,g.z+Math.sin(g.yaw)*(g.w/2-.5),g.yaw,g.y);
  const stand=(x,z,yaw,y)=>{const [X,Z]=world(x,z);statues.push({x:X,y:h+y,z:Z,yaw:S.yaw+yaw})};
  for(const s of [-1,1]){stand(s*9.6,D[1]-4.2,0,head-h);stand(s*11.5,-26.6,0,0)}
  for(const q of [[-20,-20,.4],[20,24.5,2],[-16,26,3]]){const [X,Z]=world(q[0],q[1]);props.push({kind:'flock',x:X,y:h,z:Z,yaw:q[2]})}
  for(const [x,z,yaw] of [[-24.8,12,-PI/2],[24.8,2,PI/2],[-7,28.8,PI],[7,28.8,PI]]){const [X,Z]=world(x,z);props.push({kind:'bench',x:X,y:h,z:Z,yaw:S.yaw+yaw+PI})}
  return {decks,solids,spots,lanterns,statues,props,stage:(([X,Z])=>({x:X,z:Z,yaw:S.yaw+g.yaw}))(world(g.x-Math.cos(g.yaw)*0,g.z))};
}
