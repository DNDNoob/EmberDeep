// What stands on the country's yards: the great estates, the farms and the village by the cove (plan.js here says where). Each lays its
// houses as lots of the city's own kind, so that they are drawn, lit, entered and lived in as those are, and everything else as props,
// garden pieces, works (the larger buildings of assets/setil-buildings.js) and the solids and decks that go with them. Pure.
//
// Everything is laid in the site's own frame: x right, z back, the gate in the middle of the front at -z.
//   add = {lots,stores:[{lot,kind,trade}],props,solids,decks,places,garden,lanterns,lanes,yards,trees}   filled here
import {clamp,lerp,TAU} from '../../lib/math.js';
import {chunkAt} from '../config.js';
import {JETTY} from '../village-ferry.js';

const KIND={old:0,gate:1,harbor:2,shipyard:3,noble:4,college:5,arena:6,market:7,slum:8,smith:9,villa:10,south:11,common:12};
// the trees of the plan (TREE_KINDS there) and, after them, the two the country grows for itself (trees.js here)
export const T={broad:0,pine:1,cypress:2,olive:3,bush:4,poplar:5,spire:6,oak:7,umbrella:8,gobum:12,apple:13};
const world=(o,lx,lz)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+lx*c+lz*s,o.z-lx*s+lz*c]};
// local yaw that turns a front (local -z) toward (dx,dz)
const face=(dx,dz)=>Math.atan2(-dx,-dz);

// the handful of things every site does, in its own frame
function tools({o,add,rand,heightAt,y}){
  const at=(x,z)=>world(o,x,z),ground=(x,z)=>y===undefined?heightAt(...at(x,z)):y;
  const S={
    at,ground,ra:(a,b)=>a+(b-a)*rand(),
    lot(x,z,w,d,yaw,floors,style,district,flags=0){const [wx,wz]=at(x,z),c=chunkAt(wx,wz);if(c<0)return;add.lots.push([wx,wz,ground(x,z),w,d,o.yaw+yaw,floors,style,rand(),KIND[district],c,flags])},
    prop(kind,x,z,yaw=0,e={}){const [wx,wz]=at(x,z),p={kind,x:wx,y:ground(x,z),z:wz,yaw:o.yaw+yaw,seed:rand(),...e};add.props.push(p);return p},
    post(x,z,r,h){const [wx,wz]=at(x,z);add.solids.push({x:wx,z:wz,r,top:ground(x,z)+h})},
    box(x,z,w,d,h,yaw=0,bot){const [wx,wz]=at(x,z),g=ground(x,z);add.solids.push({x:wx,z:wz,yaw:o.yaw+yaw,w,d,top:g+h,...(bot?{bot:g+bot}:{})})},
    grow(x,z,s,kind){const [wx,wz]=at(x,z);add.trees.push(wx,ground(x,z),wz,s,T[kind],rand())},
    plant(kind,x,z,e={}){const [wx,wz]=at(x,z);add.garden.push({kind,x:wx,y:ground(x,z),z:wz,yaw:o.yaw+(e.yaw||0),seed:e.seed??(rand()*997|0),r:e.r||0,w:e.w||0,d:e.d||0})},
    yard(x,z,w,d,e={}){const [wx,wz]=at(x,z);add.yards.push({x:wx,z:wz,yaw:o.yaw+(e.yaw||0),w,d,...e})},
    lamp(x,z,yaw=0){const [wx,wz]=at(x,z);add.lanterns.push(wx,ground(x,z),wz,o.yaw+yaw)},
    // somebody standing there, looking toward (tx,tz)
    who(act,x,z,tx,tz,who){const [wx,wz]=at(x,z);add.props.push({kind:'spot',act,x:wx,y:ground(x,z),z:wz,yaw:o.yaw+face(tx-x,tz-z),seed:rand(),who,country:true})},
    // a run of fence or dry stone wall from a to b in pieces, leaving the gaps [from,to] (meters along)
    run(form,ax,az,bx,bz,gaps=[]){const L=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(-(bz-az),bx-ax),cuts=[[0,0],...gaps.map(g=>g.slice()).sort((a,b)=>a[0]-b[0]),[L,L]],h=form==='fence'?1.15:form==='wall'?1.05:2.1,d=form==='fence'?.16:.5;
      for(let i=1;i<cuts.length;i++){const a=cuts[i-1][1],b=cuts[i][0],l=b-a;if(l<.6)continue;const n=Math.ceil(l/4.4);
        for(let k=0;k<n;k++){const t=(a+(k+.5)*l/n)/L,x=ax+(bx-ax)*t,z=az+(bz-az)*t;S.prop('farm',x,z,yaw,{form,w:l/n});S.box(x,z,l/n+.1,d,h,yaw)}}},
    work(form,x,z,yaw,w,d,h,e={}){const [wx,wz]=at(x,z);add.places.push({id:'setil',form,x:wx,y:ground(x,z),z:wz,yaw:o.yaw+yaw,w,d,h,seed:rand()*997|0,...e})},
  };
  return S;
}
// a barn's walls, its great doorway (local -z) left open
function barnWalls(S,x,z,yaw,w,d,h){const c=Math.cos(yaw),s=Math.sin(yaw),q=(lx,lz)=>[x+lx*c+lz*s,z-lx*s+lz*c],t=.4,gap=3.6,side=(w-gap)/2;
  for(const [lx,lz,a,b] of [[-w/2+t/2,0,t,d],[w/2-t/2,0,t,d],[0,d/2-t/2,w,t],[-(gap+side)/2,-d/2+t/2,side,t],[(gap+side)/2,-d/2+t/2,side,t]]){const [u,v]=q(lx,lz);S.box(u,v,a,b,h,yaw)}}

/* ---------- an estate: a great house on its court, wings, a garden behind, stables and an orchard to the sides ---------- */
export function layEstate({o,add,rand,heightAt}){
  const S=tools({o,add,rand,heightAt,y:o.y}),{ra}=S,style=[['villa',5],['noble',2],['villa',5],['common',1]][rand()*4|0],flip=rand()<.5?-1:1;
  o.style=style[0];o.flip=flip;
  const W=ra(24,30),D=ra(14,16.5),floors=rand()<.45?3:2;
  S.lot(0,4,W,D,0,floors,style[1],style[0]);
  const wing=ra(15,19),wx=W/2+6.4;for(const s of [-1,1])S.lot(s*wx,-13,wing,9,s<0?-Math.PI/2:Math.PI/2,Math.max(2,floors-1),style[1],style[0]);
  // the wall round it all, and the gate
  const X=62,F=-73,B=73;S.run('high',-X,F,X,F,[[X-4.6,X+4.6]]);S.run('high',-X,F,-X,B);S.run('high',X,F,X,B,[[96,100]]);S.run('high',-X,B,X,B,[[X-2,X+2]]);
  for(const s of [-1,1]){S.work('gatepier',s*5.4,F,0,1.6,1.6,4.4);S.box(s*5.4,F,1.6,1.6,4.4);S.lamp(s*7.6,F-1.6,0)}
  S.yard(0,-50,9,44,{pave:120,soft:7});S.yard(0,-22,34,24,{pave:150,soft:8});S.yard(0,2,W+26,30,{pave:110,soft:8});S.yard(0,38,112,64,{pave:0,grass:235,soft:10});
  for(let z=-64;z<=-38;z+=8.6)for(const s of [-1,1])S.grow(s*8.4,z,ra(.82,.95),'cypress');
  // the court: a well or a figure in a bed, benches, whoever waits there
  if(rand()<.55){S.prop('well',0,-22);S.post(0,-22,1.5,1.4)}else{S.plant('pool',0,-22,{w:7,d:7});S.box(0,-22,7,7,.55)}
  for(const s of [-1,1]){S.prop('bench',s*11,-27,s*Math.PI/2);S.plant('urn',s*(W*.22),-6.2);S.post(s*(W*.22),-6.2,.5,1.3);S.lamp(s*(W*.36),-5.4,0)}
  // the garden behind: beds in clipped hedges about a long pool, cypresses down the sides, a pavilion at the end
  S.plant('pool',0,40,{w:6,d:20});S.box(0,40,6,20,.55);
  for(const s of [-1,1])for(const z of [28,46]){const x=s*17,w=15,d=13;
    for(const [a,b,c,e] of [[0,-d/2,w,.8],[0,d/2,w,.8],[-w/2,0,.8,d],[w/2,0,.8,d]]){if(a*s<0){S.plant('hedge',x+a,z-d/4-.9,{w:.8,d:d/2-1.8,r:.9});S.plant('hedge',x+a,z+d/4+.9,{w:.8,d:d/2-1.8,r:.9});S.box(x+a,z-d/4-.9,.8,d/2-1.8,.9);S.box(x+a,z+d/4+.9,.8,d/2-1.8,.9);continue}S.plant('hedge',x+a,z+b,{w:c,d:e,r:.9});S.box(x+a,z+b,c,e,.9)}
    for(const t of [-1,1])S.plant('flowerbed',x+t*3.4,z,{w:4.6,d:8})}
  for(let z=22;z<=66;z+=7.4)for(const s of [-1,1])S.grow(s*30,z,ra(.8,.95),'cypress');
  S.plant('pavilion',0,62,{r:4.2});for(let i=0;i<6;i++){const a=(i+.5)*TAU/6;S.post(Math.cos(a)*3.8,62+Math.sin(a)*3.8,.35,4)}
  for(const s of [-1,1])S.prop('bench',s*5.4,40,s*Math.PI/2);
  // stables and their yard on one side, an orchard on the other
  const sx=flip*47;S.work('stable',sx,8,flip*Math.PI/2,22,8,4.2);S.box(sx,8,22,8,4.4,flip*Math.PI/2);S.yard(sx-flip*9,8,16,30,{pave:95,soft:8});
  S.prop('cart',sx-flip*9.5,-4,ra(0,TAU));S.post(sx-flip*9.5,-4,1.3,1.8);S.prop('farm',sx-flip*7,16,Math.PI/2,{form:'trough'});S.box(sx-flip*7,16,2.6,.9,.8,Math.PI/2);
  S.prop('farm',sx-flip*2,24,0,{form:'stack'});S.post(sx-flip*2,24,1.7,2.4);
  {const x0=sx-flip*12,x1=sx+flip*12;S.run('fence',x0,30,x1,30,[[10,14]]);S.run('fence',x0,30,x0,66);S.run('fence',x1,30,x1,66);S.run('fence',x0,66,x1,66)}
  for(let i=0;i<4;i++)for(let j=0;j<9;j++){if(rand()<.06)continue;S.grow(-flip*(38+i*6.4),2+j*7.4+ra(-.4,.4),ra(.85,1.1),style[0]==='noble'?'apple':'gobum')}
  S.lot(-flip*48,-40,ra(9,11),8.4,-flip*Math.PI/2,2,1,'south');S.yard(-flip*44,-40,14,16,{pave:80});
  for(let i=0;i<4;i++)S.grow(flip*(ra(30,56)),-ra(26,66),ra(.9,1.3),['broad','oak','umbrella','broad'][i]==='oak'?'broad':['broad','broad','pine','broad'][i]);
  // who is about
  S.who('sweep',ra(-6,6),-30,0,-22,'servant');S.who('draw',2.2,-20.4,0,-22,'servant');S.who('load',sx-flip*8,2,sx,8,'farmhand');S.who('watch',ra(-4,4),29,0,40,'noble');
  if(rand()<.6)S.who('read',8,52,0,62,'noble');if(rand()<.6)S.who('lean',-flip*40,-32,-flip*30,-20,'servant');S.who('browse',-flip*44,ra(10,40),-flip*50,30,'farmhand');
}

/* ---------- a farm: the house, a barn one can walk into, stacks, a pen, a kitchen garden ---------- */
export function layFarm({o,add,rand,heightAt}){
  const S=tools({o,add,rand,heightAt,y:o.y}),{ra}=S,f=rand()<.5?-1:1,look=[['south',5],['south',0],['common',1],['villa',5],['south',1]][rand()*5|0];
  o.f=f;const w=ra(9.4,12.6),d=ra(7.8,9.2);S.lot(-f*13,-5,w,d,ra(-.06,.06),2,look[1],look[0]);
  const bw=ra(9.6,11.4),bd=ra(14,18),yaw=f*Math.PI/2,bx=f*18,bz=5;S.work('barn',bx,bz,yaw,bw,bd,4.4);barnWalls(S,bx,bz,yaw,bw,bd,7);
  S.yard(f*2,-6,30,34,{pave:100,soft:9});S.yard(0,-24,7,12,{pave:100,soft:5});
  if(rand()<.62){S.work('shed',f*23,-15,f*Math.PI/2,6.4,4.6,2.8);S.box(f*23,-15,6.4,4.6,3,f*Math.PI/2)}
  for(let i=0,n=1+rand()*3|0;i<n;i++){const x=f*(12+i*5.2),z=21+ra(-1,1);S.prop('farm',x,z,ra(0,TAU),{form:'stack'});S.post(x,z,1.7,2.4)}
  const wx=-f*2.5,wz=-15;S.prop('well',wx,wz);S.post(wx,wz,1.5,1.4);S.prop('farm',wx-f*3.4,wz-.4,0,{form:'trough'});S.box(wx-f*3.4,wz-.4,2.6,.9,.8);
  S.prop('cart',f*6,-2+ra(-2,2),ra(-.6,.6));S.post(f*6,-2,1.2,1.8);
  for(let i=0;i<3;i++)S.prop(rand()<.5?'barrel':'crate',f*(12.4+i*.1),-3.6+i*1.15-1.5,ra(0,TAU));
  S.prop('bench',-f*13+w*.2,-5-d/2-.7,Math.PI);S.lamp(-f*13-w*.36,-5-d/2-1.1,0);
  // the pen behind the house
  const px=-f*16,pz=17,pw=20,pd=15,x0=px-pw/2,x1=px+pw/2;S.run('fence',x0,pz-pd/2,x1,pz-pd/2,[[8,11]]);S.run('fence',x0,pz+pd/2,x1,pz+pd/2);S.run('fence',x0,pz-pd/2,x0,pz+pd/2);S.run('fence',x1,pz-pd/2,x1,pz+pd/2);
  S.yard(px,pz,pw,pd,{pave:60,grass:120,soft:4});
  // rows of greens by the house, an old tree for shade
  for(let i=0;i<4;i++)S.prop('farm',-f*(23.5+i*1.5),-15,0,{form:'greens',w:7});
  S.run('wall',-32,-28,32,-28,[[28.6,35.4]]);S.run('wall',-f*32,-28,-f*32,8);
  S.grow(-f*4+ra(-1,1),6,ra(1,1.25),rand()<.5?'broad':'umbrella');for(let i=0;i<3;i++)S.grow(f*ra(-30,30),ra(25,28),ra(.7,1.1),rand()<.6?'broad':'olive');
  S.who('draw',wx+f*1.9,wz-.5,wx,wz,rand()<.5?'farmhand':'waterbearer');S.who('load',f*9,3,bx,bz,'farmhand');if(rand()<.6)S.who('sweep',-f*8,-12,-f*13,-6,'townswoman');
  if(rand()<.7)S.who('lean',px+f*4,pz-pd/2-.8,px,pz,'farmhand');if(rand()<.5)S.who('browse',-f*22,-12,-f*25,-15,'farmhand');
}

/* ---------- the village: houses about a green and along the cove, jetties, nets, a few stalls ---------- */
const overlap=(a,b,m=.6)=>{const dx=b.x-a.x,dz=b.z-a.z,k=Math.abs(Math.cos(a.yaw-b.yaw)),q=Math.abs(Math.sin(a.yaw-b.yaw)),ax=[Math.cos(a.yaw),-Math.sin(a.yaw)],az=[Math.sin(a.yaw),Math.cos(a.yaw)],bx=[Math.cos(b.yaw),-Math.sin(b.yaw)],bz=[Math.sin(b.yaw),Math.cos(b.yaw)];
  return !(Math.abs(dx*ax[0]+dz*ax[1])>=a.w/2+(b.w*k+b.d*q)/2+m||Math.abs(dx*az[0]+dz*az[1])>=a.d/2+(b.w*q+b.d*k)/2+m||Math.abs(dx*bx[0]+dz*bx[1])>=b.w/2+(a.w*k+a.d*q)/2+m||Math.abs(dx*bz[0]+dz*bz[1])>=b.d/2+(a.w*q+a.d*k)/2+m)};
// from the green down to the water
export const VILLAGE_SHOPS=['general','baker','fish','rope'];
export function layVillage({o,add,rand,heightAt,shoreAt,offRoad}){
  const S=tools({o,add,rand,heightAt}),{ra}=S,G=o;G.r0=24;
  // the way along the water, a stone's throw from it, and one behind
  const front=[];for(let x=-190;x<=205;x+=18){let z=-60;while(z<230&&shoreAt(...S.at(x,z))>27)z+=2;if(z<230)front.push([x,z])}
  for(let n=0;n<3;n++)for(let i=1;i<front.length-1;i++)front[i][1]=(front[i-1][1]+2*front[i][1]+front[i+1][1])/4;
  const back=front.map(([x,z])=>[x*.9,z-66-6*Math.sin(x/50)]).filter(([x])=>x>-165&&x<150);
  const mid=front.reduce((b,p)=>Math.abs(p[0])<Math.abs(b[0])?p:b);o.front=front.map(p=>S.at(...p));
  const streets=[{pts:front,hw:2.6},{pts:back,hw:2.1},{pts:[[15,-35],[4,-12],[0,10],[mid[0],mid[1]]],hw:2.6},{pts:[front[2],back[1]||back[0]],hw:1.6},{pts:[front.at(-3),back.at(-1)],hw:1.6}];
  for(const s of streets)add.lanes.push({id:'village',street:true,w:s.hw*2,kind:0,pts:s.pts.flatMap((p,i)=>{if(!i)return [S.at(...p)];const q=s.pts[i-1],n=Math.max(1,Math.round(Math.hypot(p[0]-q[0],p[1]-q[1])/9));return Array.from({length:n},(_,k)=>S.at(lerp(q[0],p[0],(k+1)/n),lerp(q[1],p[1],(k+1)/n)))})});
  const near=(x,z)=>{let b=1e9;for(const s of streets)for(let i=1;i<s.pts.length;i++){const [ax,az]=s.pts[i-1],[bx,bz]=s.pts[i],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);b=Math.min(b,Math.hypot(x-ax-dx*t,z-az-dz*t)-s.hw)}return b};
  let lane=[0,0];const first=add.lots.length,boxes=[],ok=b=>{if(boxes.some(q=>overlap(q,b))||Math.hypot(b.x,b.z)<G.r0+b.d/2)return false;const c=Math.cos(b.yaw),s=Math.sin(b.yaw);let lo=1e9,hi=-1e9;
    for(const [a,e] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[0,1],[-1,0],[1,0],[0,0],[-.5,0],[.5,0]]){const x=b.x+a*b.w/2*c+e*b.d/2*s,z=b.z-a*b.w/2*s+e*b.d/2*c;const h=S.ground(x,z);lo=Math.min(lo,h);hi=Math.max(hi,h);if(near(x,z)<.5||offRoad(...S.at(x,z))<.8||shoreAt(...S.at(x,z))<13)return false}return hi-lo<1.25};
  const house=(x,z,yaw,w,d,floors,style,district,flags)=>{const b={x,z,yaw,w,d};if(!ok(b))return false;boxes.push(b);S.lot(x,z,w,d,yaw,floors,style,district,flags);return true};
  // the tavern looks over the green, the headman's house across from it
  house(-G.r0-10,-4,-Math.PI/2,14.5,10.5,2,1,'harbor')&&(o.tavern=S.at(-G.r0-10,-4));house(G.r0+9,2,Math.PI/2,12,10,2,5,'villa');
  let n=boxes.length;const looks=[['harbor',0],['harbor',0],['south',5],['harbor',5],['south',0],['common',1],['harbor',1]];
  const row=(s,sides,most)=>{const pts=s.pts;for(const side of sides){let run=ra(2,8),done=0;
    for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],L=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/L,tz=(bz-az)/L;
      while(run<L&&done<most){const w=ra(7.4,10.6),d=ra(7.4,9.4),back=s.hw+ra(1.2,3.4)+d/2,x=ax+tx*(run+w/2)-tz*side*back,z=az+tz*(run+w/2)+tx*side*back,q=looks[rand()*looks.length|0];
        if(house(x,z,face(tz*side,-tx*side)+ra(-.05,.05),w,d,2,q[1],q[0])){done++;run+=w+(rand()<.3?ra(5,12):ra(1.4,3.4))}else run+=3}
      run-=L}}};
  // (the front's own side away from the water)
  row(streets[0],[-1],15);row(streets[1],[1,-1],8);{const from=boxes.length;row(streets[2],[1,-1],2);lane=[from,boxes.length]}
  {const rd=[[20,-55],[52,-150],[70,-230]];streets.push({pts:rd,hw:3.4});row(streets.at(-1),[1,-1],4)}
  o.houses=boxes.length;
  /* the green: a well, a shrine, benches, three stalls, an old tree */
  S.yard(0,0,60,56,{pave:70,grass:190,soft:14});
  S.prop('well',5,3);S.post(5,3,1.5,1.4);S.prop('adorn',-9,-13,Math.PI,{form:'shrine'});S.post(-9,-13,1,3);S.grow(9,-13,1.15,'umbrella');S.grow(-14,11,1,'broad');
  for(const [x,z,yaw] of [[-3,9,0],[10,8,Math.PI],[-15,2,Math.PI/2]])S.prop('bench',x,z,yaw);
  for(const [x,z,yaw] of [[-6,18,0],[1,-19,Math.PI],[13,17,0]]){S.prop('stall',x,z,yaw);S.post(x,z,1.3,2.4);S.who('browse',x+Math.sin(yaw)*0-.6,z-2*Math.cos(yaw),x,z)}
  for(let i=0;i<4;i++)S.prop('chat',ra(-14,14),ra(-14,14));
  /* the water's edge: jetties with boats, boats drawn up, nets drying, racks of fish */
  let piers=0;for(const x of [-60,-8,44,98]){const i=front.findIndex(p=>p[0]>=x);if(i<1)continue;const [px,pz]=front[i];let z=pz;while(shoreAt(...S.at(px,z))>1&&z<pz+90)z+=1;
    let reach=0;while(reach<40&&shoreAt(...S.at(px,z+reach+6))<-1)reach+=2;if(reach<16)continue;const d=Math.min(reach,30)+12,cz=z+d/2-12,[wx,wz]=S.at(px,cz),q={x:wx,z:wz,yaw:o.yaw,w:3.6,d};piers++;
    add.places.push({id:'quay',y:1.9,...q,pier:true,small:true});add.decks.push({...q,y0:1.9,y1:1.9,kind:'quay'});
    for(let k=0;k<2;k++)S.prop(rand()<.5?'crate':'barrel',px+(k?1:-1)*1.2,z-3-k*2,ra(0,TAU),{y:1.9});
    S.who('mend',px-.8,z+4,px-3,z+6,'sailor');add.props.at(-1).y=1.9;S.lamp(px+2.8,z-12.5,Math.PI/2)}
  o.piers=piers;
  for(let i=1;i<front.length-1;i++){const [x,z]=front[i];if(shoreAt(...S.at(x,z+14))<6)continue;const r=rand();
    if(r<.4){S.prop('boat',x+ra(-4,4),z+16,ra(-.3,.3),{slip:true});S.post(x,z+16,1.6,1.6)}
    else if(r<.7){S.prop('farm',x,z+11,ra(-.2,.2),{form:'nets',w:6});S.box(x,z+11,6,.4,1.8)}
    else{S.prop('farm',x,z+10.5,ra(-.2,.2),{form:'rack',w:4});S.box(x,z+10.5,4,.8,1.8)}
    if(rand()<.4)S.who(rand()<.6?'mend':'load',x+ra(-3,3),z+8,x,z+14,'sailor')}
  // behind the houses: a plot of greens in a low wall, a fruit tree or two; and old trees wherever there is room for one
  const blocked=(x,z,m)=>boxes.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.w/2+m&&Math.abs(dx*s+dz*c)<b.d/2+m})||near(x,z)<m||offRoad(...S.at(x,z))<m||shoreAt(...S.at(x,z))<30||Math.hypot(x,z)<G.r0+2;
  const plots=[];
  for(const b of boxes.slice(2)){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),q=(lx,lz)=>[b.x+lx*c+lz*s,b.z-lx*s+lz*c],D=9,far=b.d/2+.8+D/2,W=Math.min(b.w,9.6),[px,pz]=q(0,far);
    if(rand()<.66&&![[-W/2,-D/2],[W/2,-D/2],[-W/2,D/2],[W/2,D/2],[0,0]].some(([u,v])=>blocked(...q(u,far+v),.5))&&!plots.some(p=>Math.hypot(p[0]-px,p[1]-pz)<11)){plots.push([px,pz]);
      const form=rand()<.6?'wall':'fence';S.run(form,...q(-W/2,b.d/2+.7),...q(-W/2,far+D/2));S.run(form,...q(W/2,b.d/2+.7),...q(W/2,far+D/2));S.run(form,...q(-W/2,far+D/2),...q(W/2,far+D/2),[[W/2-.7,W/2+.7]]);S.yard(px,pz,W,D,{pave:60,soft:4,yaw:b.yaw});
      for(let i=0,n=Math.floor((W-2.4)/1.35);i<n;i++){const [u,v]=q(-W/2+1.5+i*1.35,far+.2);S.prop('farm',u,v,b.yaw,{form:'greens',w:6})}
      const [tx,tz]=q(W/2-1.3,b.d/2+2);S.grow(tx,tz,ra(.75,.95),rand()<.5?'gobum':'apple');if(rand()<.3){const [u,v]=q(-W/2+1,far-1);S.who('browse',u,v,px,pz,'farmhand')}}}
  for(let n=0,k=0;n<900&&k<46;n++){const x=ra(-190,190),z=ra(-120,150);if(blocked(x,z,2.6)||plots.some(p=>Math.hypot(p[0]-x,p[1]-z)<8.5))continue;k++;S.grow(x,z,ra(.8,1.25),['broad','broad','umbrella','olive','cypress','broad','apple'][rand()*7|0])}
  // lamps along the front and about the green, and who is out
  for(let i=1;i<front.length;i+=3)S.lamp(front[i][0],front[i][1]+3.6,0);for(let i=0;i<4;i++){const a=(i+.5)*TAU/4;S.lamp(Math.cos(a)*21,Math.sin(a)*19,-a-Math.PI/2)}
  S.who('draw',6.6,4.6,5,3,'waterbearer');S.who('sweep',-20,3,-30,-2,'keeper');S.who('drink',-20,-6,-18,-8);S.who('drink',-18.6,-8.2,-20,-6);S.who('perform',-18,-10.6,-10,0,'bard');
  S.who('pray',-8.4,-10.6,-9,-13);S.who('watch',14,6,0,20);S.who('lean',22,-7,10,0);S.who('watch',mid[0]+3,mid[1]+4,mid[0],mid[1]+40,'townsman');S.who('load',30,mid[1]-1,34,mid[1],'porter');
  /* the houses that are open to whoever comes by: the tavern on the green and, down the lane from the green to the water, a shop in each. They are
     the houses that stood there anyway, chosen after all else, so that nothing about them moves (plan.js makes them stores like the city's) */
  const lot=i=>add.lots[first+i],open=(i,kind,trade)=>add.stores.push({lot:lot(i),kind,trade});
  if(o.tavern)open(boxes.findIndex(b=>b.x===-G.r0-10&&b.z===-4),'tavern','wine');
  Array.from({length:lane[1]-lane[0]},(_,i)=>lane[0]+i).sort((a,b)=>Math.hypot(boxes[a].x,boxes[a].z)-Math.hypot(boxes[b].x,boxes[b].z)).slice(0,VILLAGE_SHOPS.length).forEach((i,n)=>{
    // a shallow house is built out behind, where there is room, for a workroom at the back
    const b=boxes[i],more=9-b.d;if(more>.4){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),x=b.x+s*more/2,z=b.z+c*more/2,big={...b,x,z,d:9},L=lot(i),[wx,wz]=S.at(x,z),R=Math.hypot(b.w,9)/2+1.4;
      const near=(px,pz)=>Math.hypot(px-wx,pz-wz)<R&&Math.abs((px-wx)*Math.cos(L[5])-(pz-wz)*Math.sin(L[5]))<b.w/2+1.4&&(px-wx)*Math.sin(L[5])+(pz-wz)*Math.cos(L[5])>0;
      let free=!boxes.some((q,k)=>k!==i&&overlap(q,big));for(let k=0;k<add.trees.length;k+=6)if(near(add.trees[k],add.trees[k+2]))free=false;for(const q of add.solids)if(near(q.x,q.z))free=false;
      if(free){Object.assign(b,big);L[0]=wx;L[1]=wz;L[4]=9;L[10]=chunkAt(wx,wz)}}
    open(i,'shop',VILLAGE_SHOPS[n])});
  /* the ferry's jetty, out where the cove is deep enough for one (village-ferry.js), and the path to it from the end of the way along the water: laid
     last, like the shops, so that nothing that stood here moves */
  const J=JETTY,[jx,jz]=S.at(J.x,(J.z0+J.z1)/2),jetty={x:jx,z:jz,yaw:o.yaw,w:J.w,d:J.z1-J.z0},end=front.at(-1);
  add.places.push({id:'quay',y:J.top,...jetty,pier:true,small:true,ferry:true});add.decks.push({...jetty,y0:J.top,y1:J.top,kind:'quay'});
  add.lanes.push({id:'village',street:true,w:3.2,kind:0,pts:[S.at(...end),S.at((end[0]+J.x)/2,(end[1]+J.z0)/2+1.5),S.at(J.x,J.z0+1)]});
  for(const [z,s] of [[J.z0+4,1],[J.z0+34,-1],[J.z0+62,1]])S.lamp(J.x+s*(J.w/2+0.5),z,s*Math.PI/2);
}
