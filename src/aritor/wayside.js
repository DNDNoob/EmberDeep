// The ruins of the older road at the place of arrival, the flags of the woods path, and the edges of the stream: where each piece stands.
// P.wayside [{x,z,r,parts:[{kind,x,y,z,yaw,seed,..}]}], drawn by src/assets/aritor-wayside.js (places.js makes each cluster one mesh).
// Pure, with dice of its own, and last: nothing the plan has laid moves for it but a boulder or two.
import {mulberry32,valueNoise2} from '../lib/rng.js';
import {TAU,clamp,smoothstep} from '../lib/math.js';

export function waysidePlan(P,{heightAt,shoreAt,paveAt,over,occupied,villa}){
  const R=mulberry32(((P.seed||7)*7919+31)>>>0),out=P.wayside=[],door=P.places.find(p=>p.id==='door'),pal=P.places.find(p=>p.id==='palace');if(!door||!pal)return out;
  const sL=Math.hypot(pal.x-door.x,pal.z-door.z),sx=(pal.x-door.x)/sL,sz=(pal.z-door.z)/sL,T=P.trees,near=[];
  for(let i=0;i<T.length;i+=6)if(Math.hypot(T[i]-door.x,T[i+2]-door.z)<360)near.push([T[i],T[i+2]]);
  const loose=P.props.filter(L=>L.some(p=>(p.kind==='rock'||p.kind==='bench')&&Math.abs(p.x-door.x)<500&&Math.abs(p.z-door.z)<500));   // boulders and seats a piece may take the place of
  // a: meters from the door toward the palace, b: to the left of that line (east), y down to the lowest ground under it
  const at=(a,b)=>[door.x+sx*a+sz*b,door.z+sz*a-sx*b],low=(x,z,r)=>Math.min(heightAt(x,z),heightAt(x+r,z),heightAt(x-r,z),heightAt(x,z+r),heightAt(x,z-r));
  const cells=new Map(),put=(p,S=30)=>{const k=Math.round(p.x/S)+','+Math.round(p.z/S);let c=cells.get(k);if(!c){c={x:p.x,z:p.z,r:S*0.75,parts:[]};cells.set(k,c);out.push(c)}c.parts.push(p)};
  const piece=(kind,a,b,o={},r=1,h=1)=>{let x,z,ok=false;for(let i=0;i<14&&!ok;i++){[x,z]=at(a+(i%2?1:-1)*(i>>1)*1.3,b+Math.sign(b)*(i%3)*0.7);ok=!occupied(x,z)&&near.every(t=>Math.hypot(t[0]-x,t[1]-z)>r+1)&&over(x,z,r)>heightAt(x,z)+h}
    if(!ok)return null;const y=low(x,z,r*0.7)-(o.sink??0);for(const L of loose)for(let i=L.length;i--;)if((L[i].kind==='rock'||L[i].kind==='bench')&&Math.hypot(L[i].x-x,L[i].z-z)<r+(L[i].r??0.8))L.splice(i,1);
    put({kind,x,y,z,yaw:o.yaw??R()*TAU,seed:R(),...o});if(o.solid!==0)P.solids.push({x,z,r:o.solid??r,top:y+h});return [x,z]};

  /* ---------- the shore ---------- */
  // two rows of columns led inland from the water once
  const ROW=[[-7,5.3,1],[9,2.1],[21,4.6,1],[33,0.95],[45,4.9,1],[58,3.0],[72,1.4],[88,4.4,1],[106,2.4]];
  for(const side of [-1,1])for(const [i,[a,h0,top0]] of ROW.entries()){
    const flip=side<0?h0:[1.2,4.9,0,2.6,4.7,0.9,4.4,1.8,3.2][i],top=side<0?top0:[0,1,0,0,1,0,1,0,0][i],b=side*(15.8+a*0.06),yaw=Math.atan2(sx,sz)+(R()-0.5)*0.12;
    if(side>0&&i===2){piece('lintel',a,b+1.5,{yaw:yaw+Math.PI/2,h:4.7,solid:0},2.4,6);const q=out.flatMap(c=>c.parts).find(p=>p.kind==='lintel');if(q)for(const s of [-1,1])P.solids.push({x:q.x+Math.cos(q.yaw)*s*1.7,z:q.z-Math.sin(q.yaw)*s*1.7,r:0.85,top:q.y+5.4});continue}
    if(flip<0.1)continue;piece('column',a,b,{yaw,h:flip,top:!!top,tx:(R()-0.5)*0.07,tz:(R()-0.5)*0.09,ivy:R()<0.6?R()*TAU:0,sink:0.15},0.95,flip);
    if(!top){let l=1.6;for(let n=1+(R()*2.6|0);n--;){piece('drum',a+(R()-0.5)*2,b+side*l+(R()-0.5),{r:0.6,l:1+R()*0.7,up:0.35+R()*0.3,sink:0},0.8,0.8);l+=1.7}if(R()<0.6)piece('capital',a+2.2,b+side*0.6,{sink:0.12},0.9,0.8)}}
  // the head of the colossus, on its cheek at the water's edge, down the shore where the newcomer looks; its hand, open, by the wood
  {const x=door.x-19,z=door.z-3.5,y=heightAt(x,z);for(const L of loose)for(let i=L.length;i--;)if(L[i].kind==='rock'&&Math.hypot(L[i].x-x,L[i].z-z)<6.5)L.splice(i,1);
    put({kind:'head',x,y:y+1.5,z,yaw:-1.55,tx:0.2,tz:0.3,s:20,seed:0.31});P.solids.push({x,z,r:2,top:y+3.6});
    put({kind:'stones',world:true,x,y,z,seed:0.7,wet:0.1,list:Array.from({length:11},()=>{const a=R()*TAU,d=2.3+R()*1.8,r=0.16+R()*R()*0.6,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;return [u,heightAt(u,v)+r*0.1,v,r]})})}
  piece('hand',38,-20.5,{yaw:Math.atan2(sx,sz)+0.5,tx:-0.25,tz:Math.PI+0.2,s:15,sink:-0.5,solid:0.9},1.6,2.6);
  piece('wreck',-6,-39,{yaw:0.9,sink:0.12,solid:0.7},2,1.2);
  for(const [a,b,l] of [[-7,-9,3.8],[-5,11,3],[-9,24,4.6],[2,-26,2.6],[-9,-33,3.2]])piece('driftwood',a,b,{l,r:0.11+R()*0.09,solid:0},0.9,0.4);

  /* ---------- the woods path ---------- */
  const path=P.path||[],pts=[[door.x,door.z+1.6]];for(let i=0;i<path.length;i+=2)pts.push([path[i],path[i+1]]);
  let s=0,carry=0.4,stones=[],mid=null,edge=[];
  const flush=()=>{if(mid&&stones.length)put({kind:'flags',world:true,x:mid[0],y:0,z:mid[1],seed:R(),green:s>16,stones},24);if(mid&&edge.length)put({kind:'stones',world:true,x:mid[0],y:0,z:mid[1],seed:R(),list:edge},24);stones=[];edge=[];mid=null};
  const line=[];for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],l=Math.hypot(bx-ax,bz-az);for(;carry<l;carry+=0.7){const t=carry/l;line.push([ax+(bx-ax)*t,az+(bz-az)*t])}carry-=l}
  // (the corners walked round, not turned on)
  const soft=line.map((_,i)=>{let x=0,z=0,n=0;for(let j=Math.max(0,i-7);j<=Math.min(line.length-1,i+7);j++){x+=line[j][0];z+=line[j][1];n++}return i<8?line[i]:[x/n,z/n]});
  for(let i=1;i<soft.length-1;i++){s+=0.7;const [x,z]=soft[i],dx=soft[i+1][0]-soft[i-1][0],dz=soft[i+1][1]-soft[i-1][1],yaw=Math.atan2(dx,dz),c=Math.cos(yaw),q=Math.sin(yaw);
    if(paveAt(x,z)>0.5)continue;mid??=[x,z];
    // whole near the door, then in patches where the earth has not taken it
    const keep=0.92-0.42*smoothstep(24,120,s)+(valueNoise2(s*0.11,3.3,9)-0.5)*0.75;
    for(let j=-1;j<=1;j++){if(R()>keep-(j?0.10:0))continue;const o=j*0.76+(i&1?0.16:-0.16)+(R()-0.5)*0.12,u=x+c*o,v=z-q*o;stones.push([u,heightAt(u,v)-0.02-R()*0.022,v,0.70+R()*0.12,0.65+R()*0.09,yaw+(R()-0.5)*0.22,(heightAt(u+0.5,v)-heightAt(u-0.5,v)),(heightAt(u,v+0.5)-heightAt(u,v-0.5))].map(v=>Math.round(v*1e3)/1e3))}
    // mossed stones along its edges, among the trees
    if(s>30)for(const e of [-1,1])if(R()<0.24){const o=e*(1.75+R()*0.7),r=0.10+R()*R()*0.30,u=x+c*o,v=z-q*o;edge.push([u,heightAt(u,v)+r*0.12,v,r])}
    if(i%34===0)flush()}
  flush();
  const byPath=(m,side,off)=>{const i=clamp(Math.round(m/0.7),1,soft.length-2),[x,z]=soft[i],dx=soft[i+1][0]-soft[i-1][0],dz=soft[i+1][1]-soft[i-1][1],l=Math.hypot(dx,dz);return [x+dz/l*off*side,z-dx/l*off*side,Math.atan2(dx,dz)]};
  const beside=(kind,m,side,off,o,r,h)=>{const [x,z,yaw]=byPath(m,side,off),y=low(x,z,r);if(over(x,z,r)<y+h||occupied(x,z))return;for(const L of loose)for(let i=L.length;i--;)if((L[i].kind==='rock'||L[i].kind==='bench')&&Math.hypot(L[i].x-x,L[i].z-z)<r+1)L.splice(i,1);put({kind,x,y,z,yaw:yaw+(o.turn??0),seed:R(),side:-side,...o});P.solids.push({x,z,r,top:y+h})};
  for(const e of [-1,1]){beside('pier',e<0?100:101,e,2.9,{h:e<0?1.15:0.95},0.75,1.5)}
  for(const [m,e,n] of [[44,1,0],[150,-1,1],[226,1,2]])beside('milestone',m,e,2.5,{n,turn:e>0?-Math.PI/2+0.5:Math.PI/2-0.5},0.32,1);
  for(const [m,e] of [[62,-1],[63,1],[131,1],[186,-1]])beside('drum',m,e,4.2+R()*2,{r:0.58,l:1.3+R()*0.5,up:0.3},0.8,0.75);

  /* ---------- the stream ---------- */
  const S=P.stream,n=S?S.length/4:0,bank=[[],[]];
  for(let i=1;i<n-1;i++){const x=S[i*4],y=S[i*4+1],z=S[i*4+2],dx=S[i*4+4]-S[i*4-4],dz=S[i*4+6]-S[i*4-2],l=Math.hypot(dx,dz)||1;
    for(const e of [0,1]){const q=e?-1:1,nx=dz/l*q,nz=-dx/l*q;let d=1.5;while(d<S[i*4+3]/2+4&&heightAt(x+nx*d,z+nz*d)<y+0.03)d+=0.2;const u=x+nx*d,v=z+nz*d,g=[u+nx*2.2,v+nz*2.2],town=Math.max(paveAt(u+nx*7,v+nz*7),paveAt(u+nx*11,v+nz*11))>0.4;
      bank[e].push({x:u,y,z:v,nx,nz,town,wet:d<S[i*4+3]/2+3.9,steep:heightAt(...g)-y})}}
  const bridges=P.decks.filter(d=>d.kind==='bridge'),underDeck=b=>bridges.some(d=>Math.hypot(d.x-b.x,d.z-b.z)<d.d/2+2&&Math.abs((b.x-d.x)*Math.cos(d.yaw)-(b.z-d.z)*Math.sin(d.yaw))<d.w/2+1.2);
  for(const e of [0,1]){const B=bank[e];let run=[],step=0;const end=()=>{if(run.length>1){if(e)run.reverse();const m=run[run.length>>1];put({kind:'edge',world:true,x:m[0],y:0,z:m[2],seed:R(),water:m[1],run:run.map(p=>p.map(v=>Math.round(v*100)/100))},46)}run=[]};
    for(let i=0;i<B.length;i++){const b=B[i],cut=underDeck(b);step++;
      if(b.town&&b.wet&&!cut&&valueNoise2(i*0.16,e*7+2.5,4)>0.24){run.push([b.x,b.y,b.z]);
        if(step>26&&b.steep<1.5&&R()<0.3){step=0;const yaw=Math.atan2(b.nx,b.nz);put({kind:'steps',x:b.x+b.nx*0.2,y:b.y,z:b.z+b.nz*0.2,yaw,seed:R()},46);end();continue}
        if(run.length>6){const last=run.at(-1);end();run=[last]}}
      else{end();
        // elsewhere the stream has made its own edge
        if(b.wet&&!cut&&R()<0.75){const list=[];for(let j=2+(R()*5|0);j--;){const r=0.12+R()*R()*0.6,o=(R()-0.35)*1.7,t=(R()-0.5)*5.4,u=b.x+b.nx*o-b.nz*t,v=b.z+b.nz*o+b.nx*t;list.push([u,Math.max(heightAt(u,v),b.y-0.3)+r*0.1,v,r])}put({kind:'stones',world:true,x:b.x,y:0,z:b.z,seed:R(),wet:0.05,list},46)}}}
    end()}
  /* ---------- the lake before the villas ---------- */
  const L=P.lots,seen=new Set(),g2=(x,z)=>{const e=5,a=shoreAt(x+e,z)-shoreAt(x-e,z),b=shoreAt(x,z+e)-shoreAt(x,z-e),l=Math.hypot(a,b)||1;return [a/l,b/l]},trees=new Set(),key=(i,j)=>i*8192+j;for(let i=0;i<T.length;i+=6)if(shoreAt(T[i],T[i+2])<40)trees.add(key(Math.round(T[i]/2),Math.round(T[i+2]/2)));
  const tree=(x,z)=>{for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)if(trees.has(key(Math.round(x/2+u),Math.round(z/2+v))))return true;return false};
  const level=(x,z,q)=>{for(let i=0;i<4;i++){const [a,b]=g2(x,z),d=shoreAt(x,z)-q;x-=a*d;z-=b*d}return [x,z]};
  const WID=5.8,LOTN=12;let since=9;
  for(let i=0;i<L.length;i+=LOTN){const x=L[i],z=L[i+1],s0=shoreAt(x,z);if(s0<24||s0>62||Math.hypot(x-door.x,z-door.z)<420)continue;
    if(!villa(x,z))continue;let [u,v]=level(x,z,21);
    // along the shore both ways from before the house, a bay at a time
    for(const e of [1,-1]){let a=u,b=v;for(let n=0;n<4;n++){const k=Math.round(a/4)+','+Math.round(b/4);let used=false;for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++)if(seen.has((Math.round(a/4)+p)+','+(Math.round(b/4)+q)))used=true;const [gx,gz]=g2(a,b),h=heightAt(a,b);
        if(used){if(n)break}
        else{if(Math.abs(shoreAt(a,b)-21)>2.5||h<1.6||h>2.7||occupied(a,b)||paveAt(a,b)>0.35||tree(a,b)||Math.abs(heightAt(a+gz*2.6,b-gx*2.6)-heightAt(a-gz*2.6,b+gx*2.6))>0.3)break;
          seen.add(k);since++;const yaw=Math.atan2(gx,gz),steps=since>4&&R()<0.5,y=h-0.02;if(steps)since=0;
          put({kind:'gardenwall',x:a,y,z:b,yaw,seed:R(),w:WID,steps},46);
          const c=Math.cos(yaw),t=Math.sin(yaw),solid=(lx,w)=>P.solids.push({x:a+lx*c,z:b-lx*t,yaw,w,d:0.6,top:y+1.1});if(steps){solid(-(WID/2+1.35)/2,WID/2-1.35);solid((WID/2+1.35)/2,WID/2-1.35)}else solid(0,WID);
          const clear=(x,z)=>!tree(x,z)&&!occupied(x,z);
          if(steps&&R()<0.42){const [px,pz]=level(a,b,5),[jx,jz]=g2(px,pz),l=17,y1=1.05,w=2.1,ya=Math.atan2(jx,jz);if(shoreAt(px-jx*16,pz-jz*16)<-6){put({kind:'jetty',x:px,y:y1,z:pz,yaw:ya,l,w,seed:R()},46);P.decks.push({x:px-jx*l/2,z:pz-jz*l/2,yaw:ya,w,d:l,y0:y1,y1,rail:false,kind:'jetty'})}}
          else if(R()<0.2){const [px,pz]=level(a,b,12+R()*3),q=heightAt(px,pz);if(clear(px,pz)){put({kind:'awning',x:px,y:q-0.02,z:pz,yaw:yaw+(R()-0.5)*0.5,seed:R()},46);P.solids.push({x:px,z:pz,r:0.75,top:q+0.5})}}
          else if(R()<0.13){const [px,pz]=level(a,b,8+R()*3),q=heightAt(px,pz);if(clear(px,pz)){put({kind:'skiff',x:px,y:q-0.03,z:pz,yaw:yaw+Math.PI/2+(R()-0.5)*1.2,seed:R()},46);P.solids.push({x:px,z:pz,r:0.9,top:q+0.6})}}}
        const [px,pz]=g2(a,b);[a,b]=level(a+pz*WID*e,b-px*WID*e,21)}}}
  for(const c of out){let x=0,z=0;for(const p of c.parts){x+=p.x;z+=p.z}c.x=x/c.parts.length;c.z=z/c.parts.length;c.r=c.parts.reduce((m,p)=>Math.max(m,Math.hypot(p.x-c.x,p.z-c.z)+8),0)}
  return out;
}
