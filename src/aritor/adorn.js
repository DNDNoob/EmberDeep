// What stands about the city once it is built: monuments and wiverwells on free, level ground, benches turned to them, people drawing water,
// and the tall trees. buildPlan calls adornPlan last, before solids are hashed. Pure: no THREE, no DOM.
// Adds P.props {kind:'adorn',form,...} (drawn from assets/aritor-monuments.js), bench and spot props, P.solids and P.trees.
import {CELL,CHUNK,CHUNKS,N,WORLD,chunkAt} from './config.js';
import {mulberry32,hash2,valueNoise2} from '../lib/rng.js';
import {TAU,clamp,lerp} from '../lib/math.js';

const GODS=['eloyan','gado','kalon','tega','vando','tomah','fraya'];
const GREAT=[...GODS,'giekin','warking','rider','obelisk','basodor','sercie','gladiator','bruskav'];
const SMALL=['shrine','bust','scholar','relief','shrine','fallen','sercie','bust','gladiator','obelisk','shrine','basodor','warking','bruskav','relief','giekin','rider','scholar'];
const WELLS=['village','roofed','trough','village','noble','stepped','roofed','village','trough'];
// radius and height (kept the same as FOOT in the models)
export const FOOT={giekin:[1.3,5],warking:[1.3,5.6],sercie:[1,4],gladiator:[1,4],scholar:[1,4],basodor:[2.6,3.6],bruskav:[2.2,3.6],rider:[2.2,4.6],fallen:[2.4,2.6],obelisk:[1.2,9],relief:[2.4,3],bust:[1.1,2.6],shrine:[0.7,2.2],
  village:[1.5,1.1],noble:[2,1.2],roofed:[1.6,3.2],trough:[1.4,2],stepped:[2.6,0.8]};
for(const g of [...GODS,'ari'])FOOT[g]=[1.5,6];   // (Ari stands in the temples only)
// the tall trees: crown radius and height at scale 1
export const TALL={poplar:[2,19],spire:[1.3,18],oak:[7.5,17],umbrella:[6,16],froughter:[6,10],skideram:[5,15],trestocur:[4.5,8]};

export function adornPlan(P,rng=mulberry32(5151),{kinds,heightAt=P.heightAt,shoreAt=P.shoreAt}={}){
  const R=rng,ra=(a,b)=>a+(b-a)*R(),X0=WORLD.x0,Z0=WORLD.z0;
  /* ---------- what is already there, hashed in 16 m cells ---------- */
  // (packed flat, a chain a cell: there are over a hundred thousand of them. Eight numbers a thing: x,z, half width or radius, half depth
  // (-1 for a disc), cos, sin, tag)
  const H=16,TAGS=[undefined,'lot','spot','prop','stream','tree','road','tall'],heads=new Int32Array(1<<20).fill(-1),key=(i,j)=>(i+512&1023)<<10|j+512&1023;
  let T=new Float64Array(1<<20),things=0,chain=new Int32Array(1<<20),links=0;
  const file=(x,z,hw,hd,c,s,tag,r)=>{
    if(things*8+8>T.length){const t=T;T=new Float64Array(t.length*2);T.set(t)}
    const o=things++*8;T[o]=x;T[o+1]=z;T[o+2]=hw;T[o+3]=hd;T[o+4]=c;T[o+5]=s;T[o+6]=TAGS.indexOf(tag);
    for(let i=Math.floor((x-r)/H),i1=Math.floor((x+r)/H),j0=Math.floor((z-r)/H),j1=Math.floor((z+r)/H);i<=i1;i++)for(let j=j0;j<=j1;j++){
      if(links*2+2>chain.length){const t=chain;chain=new Int32Array(t.length*2);chain.set(t)}
      const k=key(i,j);chain[links*2]=o;chain[links*2+1]=heads[k];heads[k]=links++}
  };
  const box=(x,z,w,d,yaw,tag)=>file(x,z,w/2,d/2,Math.cos(yaw||0),Math.sin(yaw||0),tag,Math.hypot(w/2,d/2));
  const disc=(x,z,r,tag)=>file(x,z,r,-1,1,0,tag,r);
  // is a disc of radius r clear of everything? door: how far a lot keeps off; skip: a tag that does not count
  const clear=(x,z,r,door=0,skip)=>{
    const not=skip?TAGS.indexOf(skip):-1;
    for(let i=Math.floor((x-r-door)/H);i<=Math.floor((x+r+door)/H);i++)for(let j=Math.floor((z-r-door)/H);j<=Math.floor((z+r+door)/H);j++)for(let n=heads[key(i,j)];n>=0;n=chain[n*2+1]){
      const o=chain[n*2],tag=T[o+6];if(tag===not)continue;const q=r+(tag===1?door:0),dx=x-T[o],dz=z-T[o+1];
      if(T[o+3]<0){if(dx*dx+dz*dz<(T[o+2]+q)**2)return false}
      else{const a=Math.abs(dx*T[o+4]-dz*T[o+5])-T[o+2],b=Math.abs(dx*T[o+5]+dz*T[o+4])-T[o+3];if(a<q&&b<q&&Math.hypot(Math.max(a,0),Math.max(b,0))<q)return false}}
    return true;
  };
  const L=P.lots;for(let i=0;i<L.length;i+=12)box(L[i],L[i+1],L[i+3],L[i+4],L[i+5],'lot');
  for(const o of P.solids)o.r!==undefined?disc(o.x,o.z,o.r):box(o.x,o.z,o.w,o.d,o.yaw);
  for(const list of P.props)for(const p of list){if(p.kind==='laundry')continue;disc(p.x,p.z,p.kind==='spot'?0.6:p.kind==='stall'||p.kind==='cart'||p.kind==='gateway'?2.4:0.9,p.kind==='spot'?'spot':'prop')}
  for(const p of P.places){
    if(p.id==='quad'||p.id==='square'||p.id==='market'||p.id==='well'||p.id==='fountain'||p.id==='belltower'||p.id==='mosaic'){if(p.id==='mosaic')disc(p.x,p.z,p.r+1);else if(p.id!=='quad'&&p.id!=='square'&&p.id!=='market')disc(p.x,p.z,3.2);continue}
    if(p.id==='barbitseum'){disc(p.x,p.z,p.r+6);continue}
    if(p.id==='door'||p.id==='dial'){disc(p.x,p.z,30);continue}
    if(p.r!==undefined&&!p.w)disc(p.x,p.z,p.r+1);else if(p.w)box(p.x,p.z,p.w+2,(p.d||4)+2,p.yaw);else disc(p.x,p.z,8);
  }
  for(const d of P.decks)box(d.x,d.z,d.w+3,d.d+5,d.yaw);
  for(const g of P.garden||[])if(g.kind!=='statue'&&g.kind!=='lantern')g.w?box(g.x,g.z,g.w+0.6,g.d+0.6,g.yaw):disc(g.x,g.z,g.kind==='pavilion'?5:1.4);
  for(const s of P.stores||[]){const c=Math.cos(s.yaw),sn=Math.sin(s.yaw),o=-s.d/2-2;disc(s.x+o*sn,s.z+o*c,3)}
  const S=P.stream||[];for(let i=0;i<S.length;i+=4)disc(S[i],S[i+2],S[i+3]/2+3.5,'stream');
  for(let i=0;i<P.lanterns.length;i+=4)disc(P.lanterns[i],P.lanterns[i+2],0.5);
  for(let i=0;i<P.trees.length;i+=6)disc(P.trees[i],P.trees[i+2],P.trees[i+4]===4?0.5:0.7,'tree');
  for(const r of P.roads){const p=r.pts;for(let i=2;i<p.length;i+=2){const ax=p[i-2],az=p[i-1],dx=p[i]-ax,dz=p[i+1]-az,l=Math.hypot(dx,dz),hw=r.hw[i/2];box(ax+dx/2,az+dz/2,hw*2,l+1,Math.atan2(dx,dz),'road')}}
  const path=P.path||[];for(let i=2;i<path.length;i+=2){const ax=path[i-2],az=path[i-1],dx=path[i]-ax,dz=path[i+1]-az;box(ax+dx/2,az+dz/2,4,Math.hypot(dx,dz)+2,Math.atan2(dx,dz))}
  if(P.den)disc(P.den.x,P.den.z,14);

  /* ---------- the ground ---------- */
  const cell=(x,z)=>{const i=Math.floor((x-X0)/CELL),j=Math.floor((z-Z0)/CELL);return i<0||j<0||i>=N||j>=N?-1:j*N+i};
  // lowest, highest under a disc (null in water)
  const lie=(x,z,r)=>{let lo=1e9,hi=-1e9;for(let k=0;k<9;k++){const a=TAU*k/8,q=k<8?r:0,px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q;if(shoreAt(px,pz)<6)return null;const h=heightAt(px,pz);lo=Math.min(lo,h);hi=Math.max(hi,h)}return lo<1.3?null:[lo,hi]};
  // the view of the dome from the door: how high a thing may reach there
  const door=P.places.find(p=>p.id==='door'),pal=P.places.find(p=>p.id==='palace');
  const sx=pal.x-door.x,sz=pal.z-door.z,sL=Math.hypot(sx,sz),eye=heightAt(door.x,door.z)+1.45;
  const over=(x,z,r)=>{const a=((x-door.x)*sx+(z-door.z)*sz)/sL,lat=Math.abs((x-door.x)*sz-(z-door.z)*sx)/sL;return a<-10||a>sL-250||lat-r>13+Math.max(0,a)*(200/sL+0.003)?Infinity:eye+(pal.y+5-eye)*Math.max(0,a)/sL};

  const put=(kind,x,y,z,yaw,extra)=>{const c=chunkAt(x,z);if(c<0)return null;const p={kind,x,y,z,yaw,seed:R(),...extra};P.props[c].push(p);return p};
  const made=[];P.adorned=made;
  const near=(x,z,r,f)=>made.some(m=>f(m)&&(m.x-x)**2+(m.z-z)**2<r*r);
  const isWell=m=>WELLS.includes(m.form);
  // set one down at (x,z), turned to look toward (tx,tz), if the ground will take it
  const set=(form,x,z,tx,tz,o={})=>{
    const [r,h]=FOOT[form],well=WELLS.includes(form);
    if(!clear(x,z,r+(o.gap??0.5),o.door??1.8))return false;
    const g=lie(x,z,r+0.3);if(!g||g[1]-g[0]>(well?0.4:0.8))return false;
    if(over(x,z,r)<g[1]+h)return false;
    if(o.apart&&near(x,z,o.apart,m=>isWell(m)===well))return false;
    const yaw=Math.atan2(x-tx,z-tz),y=g[1]-0.02,p=put('adorn',x,y,z,yaw,{form});if(!p)return false;
    made.push(p);P.solids.push({x,z,r,top:y+h});disc(x,z,r+0.4);
    // benches that look at it, and whoever has come for water
    const at=(a,q)=>[x-Math.sin(yaw+a)*q,z-Math.cos(yaw+a)*q];
    let seats=o.benches??(well?(R()<0.5?1:0):1+(R()<0.35?1:0));
    for(const a of [0.55,-0.55,Math.PI/2,-Math.PI/2,0]){if(!seats)break;const [bx,bz]=at(a,r+2.6);if(!clear(bx,bz,1.1,1.2,'spot')||!lie(bx,bz,0.9)||Math.abs(heightAt(bx,bz)-y)>0.5)continue;
      put('bench',bx,heightAt(bx,bz),bz,Math.atan2(bx-x,bz-z));disc(bx,bz,1.1,'prop');seats--}
    if(well){let folk=1+(R()<0.4?1:0);for(const a of [-0.3,2.0,-2.2,3.14]){if(!folk)break;const [px,pz]=at(a,form==='trough'?1.35:r+0.55),q=form==='trough'?[px,pz]:at(a,r+0.55);
      if(form==='trough'&&a!==-0.3)continue;if(!clear(q[0],q[1],0.3,0.4,'prop')&&form!=='trough'&&!clear(q[0],q[1],0.05,0.4))continue;const py=heightAt(q[0],q[1]);
      put('spot',q[0],py,q[1],Math.atan2(q[0]-x,q[1]-z),{act:'draw'});disc(q[0],q[1],0.6,'spot');folk--}}
    return true;
  };
  // try rings round a point
  const around=(form,cx,cz,r0,r1,o={},tries=60)=>{for(let i=0;i<tries;i++){const a=i*2.39996+(o.turn||0),q=lerp(r0,r1,i/tries),x=cx+Math.cos(a)*q,z=cz+Math.sin(a)*q;if(set(form,x,z,o.tx??cx,o.tz??cz,o))return true}return false};

  /* ---------- the figures the plan already stands about are made new ones ---------- */
  {let n=0;for(const list of P.props)for(const p of list){
      if(p.kind==='figure'){p.kind='adorn';p.form=['warking','sercie','giekin','gladiator','scholar'][n++%5];made.push(p)}
      else if(p.kind==='well'){p.kind='adorn';p.form=WELLS[n++%WELLS.length];const g=lie(p.x,p.z,2.2);if(g)p.y=g[1]-0.02;made.push(p)}}
    const G=P.garden||[];let k=0;
    for(let i=G.length-1;i>=0;i--){const g=G[i];if(g.kind!=='statue'&&g.kind!=='wiverwell')continue;
      const form=g.kind==='wiverwell'?(k%2?'noble':'stepped'):[...GODS,'warking','giekin'][k%9];k++;
      const p=put('adorn',g.x,g.y,g.z,g.yaw,{form});if(p)made.push(p)}}   // (places.js leaves these two kinds to the adorn props)

  /* ---------- the great ones, where people gather ---------- */
  const place=id=>P.places.filter(p=>p.id===id);
  const anchors=[];
  for(const p of place('square'))anchors.push([p.x,p.z,16,p.w*0.48],[p.x,p.z,18,p.w*0.48],[p.x,p.z,22,p.w*0.5]);
  for(const p of place('barbitseum'))for(const t of [0,2.1,4.2])anchors.push([p.x,p.z,p.r+12,p.r+60,t]);
  for(const id of ['tega','oboras','library','mosaic','gate','quad'])for(const p of place(id))anchors.push([p.x,p.z,(p.r||Math.min(p.w,p.d)/2)+4,(p.r||Math.max(p.w,p.d)/2)+45]);
  for(const p of place('market'))anchors.push([p.x,p.z,Math.min(p.w,p.d)/2-4,Math.max(p.w,p.d)]);
  {let n=0;for(const [x,z,a,b,t] of anchors){const form=GREAT[n%GREAT.length];if(around(form,x,z,a,b,{turn:t||n,apart:14},120))n++}}
  // the palace axis
  {const c=Math.cos(pal.yaw),s=Math.sin(pal.yaw);let n=0;for(const lz of [-330,-375,-420,-470])for(const side of [-1,1]){const at=(lx,z)=>[pal.x+lx*c+z*s,pal.z-lx*s+z*c],[x,z]=at(side*30,lz),[tx,tz]=at(0,lz);
    around(GREAT[(n++*3+1)%GREAT.length],x,z,0,16,{tx,tz,apart:20},24)}}
  // bridgeheads and the small squares
  for(const [i,p] of place('bridge').entries()){if(i%3)continue;const c=Math.cos(p.yaw),s=Math.sin(p.yaw),l=p.d/2+6,w=p.w/2+3,side=i&1?1:-1;around(['obelisk','shrine','bust'][i/3%3|0],p.x+s*l+c*w*side,p.z+c*l-s*w*side,0,9,{tx:p.x+s*l,tz:p.z+c*l,apart:25},20)}
  const small=P.places.filter(p=>p.id==='belltower'||p.id==='fountain');
  small.forEach((p,i)=>around(i%2?SMALL[i%SMALL.length]:WELLS[i%WELLS.length],p.x,p.z,4,p.w/2+6,{apart:20},30));
  place('townmark').forEach((p,i)=>i%3===0&&around(SMALL[(i+5)%SMALL.length],p.x,p.z,5,30,{apart:30},40));

  /* ---------- the rest: beside the great roads, and in the open corners of the quarters ---------- */
  const count=w=>made.reduce((n,m)=>n+(isWell(m)===w?1:0),0);
  {let n=0;for(const r of P.roads){const p=r.pts;let since=ra(40,120);
    for(let i=2;i<p.length&&count(false)<34;i+=2){const ax=p[i-2],az=p[i-1],dx=p[i]-ax,dz=p[i+1]-az,l=Math.hypot(dx,dz)||1;if((since+=l)<150)continue;
      const side=R()<0.5?-1:1,hw=r.hw[i/2],form=SMALL[n%SMALL.length],q=hw+FOOT[form][0]+ra(1,4),x=ax-dz/l*q*side,z=az+dx/l*q*side;if(set(form,x,z,ax,az,{apart:110})){since=0;n++}}}}
  // open ground among the houses: paved corners first
  const scan=(want,list,well,apart,paved)=>{let n=count(well);
    for(let t=0;t<60000&&n<want;t++){const i=R()*P.lots.length/12|0,x=P.lots[i*12]+ra(-28,28),z=P.lots[i*12+1]+ra(-28,28),k=cell(x,z);
      if(k<0||(paved?P.cover[4*k]<90:P.cover[4*k+1]<150))continue;const form=list[n%list.length],lx=P.lots[i*12],lz=P.lots[i*12+1];
      if(set(form,x,z,lx,lz,{apart,door:well?1.5:2}))n++}};
  scan(42,SMALL,false,110,true);scan(46,SMALL,false,90,false);
  scan(40,WELLS,true,150,true);scan(46,WELLS,true,70,true);scan(46,WELLS,true,40,false);

  if(kinds)plantTall(P,R,{kinds,clear,disc,lie,over,cell,pal,heightAt});
}

/* ---------- the tall trees: avenues, old giants in the squares, groves on the slopes and under the walls ---------- */
function plantTall(P,R,{kinds,clear,disc,lie,over,cell,pal,heightAt}){
  const ra=(a,b)=>a+(b-a)*R(),add=[];
  const inCourt=(x,z)=>{const c=Math.cos(pal.yaw),s=Math.sin(pal.yaw),dx=x-pal.x,dz=z-pal.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<230&&lz<200&&lz>-330};
  const tree=(name,x,z,s,o={})=>{
    const [cr,h]=TALL[name],crown=cr*s,trunk=(name==='oak'?0.8:name==='trestocur'?1.4:0.45)*s;
    // the trunk stands clear; the crown may lean over a roof but not through a house
    if(!clear(x,z,trunk+0.4,Math.max(1.5,crown*0.55),o.skip))return false;
    const g=lie(x,z,trunk+0.2);if(!g||g[1]-g[0]>2||inCourt(x,z))return false;   // (nor on the brink of a terrace, half buried)
    if(over(x,z,crown+4)<g[0]+h*s)return false;
    add.push(x,g[0]-0.05,z,s,kinds.indexOf(name),R());disc(x,z,o.space??crown*0.55,'tall');P.solids.push({x,z,r:trunk*0.6,top:g[0]+h*s*0.5});return true};
  const age=()=>R()<0.2?ra(0.55,0.75):R()<0.85?ra(0.8,1.1):ra(1.15,1.4);
  // a single old giant where people meet
  for(const p of P.places)if(p.id==='square'||p.id==='market'||p.id==='belltower'||p.id==='quad'||p.id==='fountain'){
    let n=p.id==='square'?4:1;for(let i=0;i<80&&n;i++){const a=i*2.4,q=(p.w||40)*(0.2+0.45*i/80),x=p.x+Math.cos(a)*q,z=p.z+Math.sin(a)*q;if(tree(i%3===2?'froughter':'oak',x,z,ra(1.1,1.45)))n--}}
  // avenues beside the great roads
  for(const [i,r] of P.roads.entries()){const p=r.pts,name=['poplar','umbrella','spire','oak','poplar','froughter'][i%6];let since=0;
    for(let k=2;k<p.length;k+=2){const ax=p[k-2],az=p[k-1],dx=p[k]-ax,dz=p[k+1]-az,l=Math.hypot(dx,dz)||1;
      for(let t=14-since;t<l;t+=14)for(const side of [-1,1]){const hw=r.hw[k/2]+2.2,x=ax+dx*t/l-dz/l*hw*side,z=az+dz*t/l+dx/l*hw*side;
        if(valueNoise2(x/240,z/240,71)>0.42)tree(name,x,z,ra(0.7,1),{space:2})}
      since=(since+l)%14}}
  // along the walls, inside and out
  for(const p of P.places)if(p.id==='wall')for(let i=0;i<5;i++){const c=Math.cos(p.yaw),s=Math.sin(p.yaw),u=ra(-0.5,0.5)*p.len,v=(R()<0.5?-1:1)*ra(8,34),x=p.x+u*c+v*s,z=p.z-u*s+v*c;tree(['poplar','oak','poplar','umbrella','spire'][R()*5|0],x,z,age())}
  // by the water: tangled trestocurs and poplars
  const S=P.stream||[];for(let i=4;i<S.length;i+=4)if(R()<0.22){const dx=S[i]-S[i-4],dz=S[i+2]-S[i-2],l=Math.hypot(dx,dz)||1,q=(R()<0.5?-1:1)*(S[i+3]/2+ra(5,14));tree(R()<0.45?'trestocur':R()<0.5?'poplar':'oak',S[i]-dz/l*q,S[i+2]+dx/l*q,age(),{skip:'stream'})}
  // yards and gardens among the houses
  const L=P.lots;
  for(let i=0;i<L.length;i+=12){const h=hash2(i,919);if(h>0.16)continue;const x=L[i]+ra(-1,1)*(L[i+3]/2+9),z=L[i+1]+ra(-1,1)*(L[i+4]/2+9),k=cell(x,z);if(k<0||P.cover[4*k]>110)continue;
    const n=valueNoise2(x/160,z/160,29);tree(n<0.3?'poplar':n<0.45?'spire':n<0.6?'oak':n<0.7?'froughter':n<0.82?'umbrella':'skideram',x,z,age()*0.85)}
  // groves: clumps of one kind on the slopes, the hills and the edges of the woods
  for(let t=0,n=0;t<26000&&n<520;t++){
    const x=ra(-2600,2900),z=ra(-2800,3400),k=cell(x,z);if(k<0||P.shore[k]<30||P.cover[4*k]>40||P.cover[4*k+1]<150&&P.cover[4*k+2]<150)continue;
    const slope=Math.hypot(heightAt(x+12,z)-heightAt(x-12,z),heightAt(x,z+12)-heightAt(x,z-12))/24,y=heightAt(x,z);
    if(slope<0.05&&y<28&&R()<0.75)continue;
    const name=y>30&&R()<0.6?'umbrella':['oak','poplar','spire','oak','skideram','umbrella','froughter'][R()*7|0];let got=0;
    for(let i=0,m=3+(R()*7|0);i<m;i++)if(tree(name,x+ra(-16,16),z+ra(-16,16),age()))got++;
    if(got)n++}
  const T=new Float32Array(P.trees.length+add.length);T.set(P.trees);T.set(add,P.trees.length);P.trees=T;
}
