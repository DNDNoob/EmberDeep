// The public restrooms (docs/aritor.md "Public restrooms"), as the old cities had them: a bench of marble round the walls with a row of keyholes,
// no partitions, water running under it and past one's feet, a roof open to the sky, a basin to wash in. Three plans: `grand` (a portico, a
// court with a fountain, a hall each side), `street` (a lobby with a trough, two halls behind) and `small` (two halves under one lean roof,
// the trough outside between the doors). Men to the left as one comes in, women to the right. They have no doors to open and nobody
// undresses: people sit in their robes and talk. A site is one row of the list at the bottom.
import {latrineKit,seatsOf,scratchWidth,SEAT} from '../../assets/aritor-latrine-kit.js';
import {bathKit} from '../../assets/aritor-bath-kit.js';
import {kit} from '../../assets/aritor-civic-kit.js';
import {nimroot} from '../nimroot.js';
const PI=Math.PI,WHITE=[0.68,0.64,0.56];
// how likely: [sunset,dusk,night,eclipse,midday,afternoon]
const OFTEN=[1,0.7,0,0.5,1,1],SOME=[0.7,0.4,0,0.3,0.75,0.8],FEW=[0.4,0.2,0,0.15,0.5,0.5],ALWAYS=[1,1,1,1,1,1];
const FURN={...latrineKit('keybench','gutter','fresco','scrawl','lettered','laver','washtrough','sponges','spongejar','tipbowl','mop','herbs','oilamp','niche','grate','slim'),...bathKit('mosaic'),...kit('thing')};
const S=(act,x,z,yaw,who,chance,o)=>({act,x,z,yaw,chance,...(Array.isArray(who)?{who:who[0],as:{body:who[1],old:who[2]}}:{who}),...o});   // who: a kind, or [kind,body,old]
// (their bodies are given, so that nobody sits in the other hall)
const WOMEN=[['townswoman','weaver'],['townswoman','matron'],['noble','matron'],['elder','matron',true],['waterbearer','weaver'],['vendor','weaver']],MEN=[['townsman','merchant'],['townsman','carter'],['sailor','carter'],['elder','merchant',true],['porter','carter'],['carter','carter']];

// a hall: a bench along the walls named in `on` ('w' 's' 'e', from a to b along each), the gutter at its feet, painted walls above.
// people: how many sit there, picked so that they sit in twos and threes; f: women
function hall({x0,x1,z0,z1},{on,f,people,theme,seed,H,end}){
  const items=[],perches=[],runs=[],spots=[],seats=[];const out=SEAT.d/2+0.01,G=SEAT.d+0.20;
  for(const [side,a,b] of on){
    const w=b-a,m=(a+b)/2,yaw={w:-PI/2,e:PI/2,s:0}[side],pos=(d,t)=>side==='w'?[x0+d,t]:side==='e'?[x1-d,t]:[t,z1-d],[x,z]=pos(out,m);
    items.push({k:'keybench',x,z,yaw,w,end:end?.[side]});
    const cut=side==='s'?[Math.max(a,x0+G-0.09),Math.min(b,x1-G+0.09)]:[a,on.some(o=>o[0]==='s')?Math.min(b,z1-G+0.09):b],gm=(cut[0]+cut[1])/2,[px,pz]=pos(G,gm);
    items.push({k:'gutter',x:px,z:pz,yaw,w:cut[1]-cut[0]});
    runs.push(side==='s'?{x0:cut[0],x1:cut[1],z0:pz-0.09,z1:pz+0.09,y:0.018}:{x0:px-0.09,x1:px+0.09,z0:cut[0],z1:cut[1],y:0.018});
    // (the corners belong to the two side benches)
    for(const o of seatsOf(w)){const t=m+o,[sx,sz]=pos(out+0.02,t);seats.push({x:sx,z:sz,yaw,side,t})}
  }
  const who=f?WOMEN:MEN,take=seats.length>14?[2,3,seats.length>>1,(seats.length>>1)+1,seats.length-3,7]:[1,2,seats.length-2,seats.length>>1];
  take.slice(0,people).forEach((i,n)=>{const q=seats[i];spots.push(S(n%2?'sit':'gossip',q.x,q.z,q.yaw,who[(i+n*2+seed)%who.length],n<2?OFTEN:n<4?SOME:FEW))});
  for(const q of seats)perches.push({x:q.x,z:q.z,yaw:q.yaw,y:0,seat:SEAT.h});
  const fresco=(side,a,b,o)=>{if(b-a<0.3)return;const m=(a+b)/2,[x,z,yaw]=side==='w'?[x0+0.02,m,-PI/2]:side==='e'?[x1-0.02,m,PI/2]:side==='s'?[m,z1-0.02,0]:[m,z0+0.02,PI];items.push({k:'fresco',x,z,yaw,w:b-a,hh:H,t:theme,seed,...o})};
  return {items,perches,runs,spots,fresco,seats};
}
const scrawl=(side,at,t,y,text,o)=>({k:'scrawl',...(side==='w'?{x:at+0.035,z:t,yaw:-PI/2}:side==='e'?{x:at-0.035,z:t,yaw:PI/2}:side==='s'?{x:t,z:at-0.035,yaw:0}:{x:t,z:at+0.035,yaw:PI}),y,t:text,...o});
// what is written goes on a panel that has no picture: the nearest one of the wall behind it, in letters as large as fit
const written=items=>{
  for(const q of items.filter(i=>i.k==='scrawl')){
    const c=Math.round(Math.cos(q.yaw)),s=Math.round(Math.sin(q.yaw)),along=o=>(q.x-o.x)*c-(q.z-o.z)*s;
    const f=items.find(o=>o.k==='fresco'&&Math.abs(o.yaw-q.yaw)<0.01&&Math.abs((q.x-o.x)*s+(q.z-o.z)*c)<0.2&&Math.abs(along(o))<o.w/2);if(!f)continue;
    const n=Math.max(1,Math.round(f.w/1.5)),w=f.w/n,i=Math.min(n-1,Math.floor((along(f)+f.w/2)/w)),d=(i+0.5)*w-f.w/2-along(f),L=q.t.split('/');
    q.x+=d*c;q.z-=d*s;q.s=Math.min(0.105,(w-0.48)/Math.max(...L.map(l=>scratchWidth(l,1))));q.y=0.75+(f.hh-1.15)*0.56+(L.length-1)*q.s*0.8;(f.bare||=[]).push(i);if(f.t==='ocher')q.c=[0.10,0.03,0.02]}
  return items};
const door=(x,z,axis,w,h,o)=>({x,z,axis,w,h,t:0.5,arch:true,...o});
const slot=(x,z,axis,w,sill,head,o)=>({x,z,axis,w,sill,head,t:0.5,...o});
const base=(o)=>({see:'open',light:1,wmat:0,floor:'marble',...o});
// what is said in there (def.words, people/passers.js placeTalk): overheard by whoever is near, and a line of it known by each when talked to
const TALK={
  servant:{role:'the attendant here',work:'I mop, I fill the lamps, and I hear everything. A good clean floor makes people talk.',
    lines:['Mind the wet patch. That is not a figure of speech.','Everybody sits down the same way. I have seen judges do it.','The water runs day and night. So do I, some weeks.','A coin in the bowl keeps the lamps lit.','I know who is getting married before they do.','Wash your hands. I am not asking.','That is nimroot up there, not brass pipe. One seed in the cupboard, and it waters the whole house.','Once a month the nimroot gets a bucket of muddy water. It is the only mud I allow in here.']},
  bench:{lines:['I only came in for a moment. That was this morning.','You will not hear better news in the Public Square. You will hear it sooner, too.','Sit, sit. There is no bad seat, only a cold one.','My father and I had our longest talks right here.','The marble is warmest in the afternoon. I plan my day by it.','I always take the third seat. People know to leave it.','If you want to know what bread will cost, ask here. The bakers all come in at noon.','Two neighbors made peace on this bench last week. Nobody storms out of here in a hurry.','I heard that same story yesterday, two seats down. It had grown by the time it got to me.','Peaceful, the water. You could nearly forget where you are.','Taste the water sometime. Out of nimroot it comes a little sweeter.']},
  wait:{lines:['Take your time in there. No, really. I am only the next one.','It is always the busy hour when I come by.','They are not even sitting. They are talking.']},
};

/* ---------- a portico, a court, a hall to each side ---------- */
function grand({id,name,stone,trim,theme,floor,form,marks,seed,lines}){
  const H=3.7,B0=-5.0,L=hall({x0:-9,x1:-3.15,z0:-4.5,z1:6.2},{on:[['w',-3.3,5.58],['s',-9,-3.15],['e',-1.3,5.58]],f:true,people:4,theme,seed,H:2.72,end:{w:'l',e:'r'}}),R=hall({x0:3.15,x1:9,z0:-4.5,z1:6.2},{on:[['w',-1.3,5.58],['s',3.15,9],['e',-3.3,5.58]],f:false,people:4,theme,seed:seed+3,H:2.72,end:{w:'l',e:'r'}});
  // (the back bench runs wall to wall: its two corner seats have a neighbor's knees in them, so nobody is offered those)
  const clear=h=>q=>!(q.yaw===0&&(q.x<h[0]+0.75||q.x>h[1]-0.75));L.perches=L.perches.filter(clear([-9,-3.15]));R.perches=R.perches.filter(clear([3.15,9]));L.spots=L.spots.filter(clear([-9,-3.15]));R.spots=R.spots.filter(clear([3.15,9]));
  L.fresco('w',-4.5,5.98);L.fresco('s',-8.78,-3.37);L.fresco('e',-2.5,5.98);L.fresco('n',-9,-4.74);L.fresco('n',-4.48,-3.15);R.fresco('e',-4.5,5.98);R.fresco('s',3.37,8.78);R.fresco('w',-2.5,5.98);R.fresco('n',3.15,4.48);R.fresco('n',4.74,9);
  // nimroot: from the seed in the court up over the pictures, through both walls, and down in a corner of each hall to the channel under the bench
  const Y=3.12,T=[-1.9,Y,3.6],side=s=>[
    {from:'graft',use:'keybench',r:0.055,pts:[T,[s*3.25,Y,3.6],[s*3.25,Y,6.1],[s*3.25,0.48,6.1]]},{from:'graft',use:'keybench',pts:[[s*3.25,Y,6.0],[s*3.25,Y,6.1],[s*8.9,Y,6.1],[s*8.9,0.48,6.1]].slice(1)},
    {from:'graft',use:'sponges',r:0.045,runs:0.28,look:[0,0,1],pts:[[s*3.25,Y,3.6],[s*3.25,Y,-4.4],[s*4.61,Y,-4.4],[s*4.61,0.86,-4.4]]}];
  const nim={seed:{x:-1.9,z:3.5,yaw:0},runs:[{from:'seed',use:'graft',r:0.055,pts:[[-1.9,1.22,3.6],T]},...side(-1),...side(1),
    {from:'graft',use:'laver',r:0.034,to:'knot',leaves:0,pts:[[0.40,0,-0.52],[0.40,0.16,-0.52],[0.21,0.20,-0.62],[0.20,0.30,-0.85],[-0.02,0.38,-0.98],[-0.21,0.46,-0.84],[-0.25,0.60,-0.62]]}]};
  const open=[{x0:-7.35,x1:-4.8,z0:-0.7,z1:4.1},{x0:4.8,x1:7.35,z0:-0.7,z1:4.1},{x0:-1.55,x1:1.55,z0:-2.4,z1:0.9}];
  const posts=o=>[[o.x0,o.z0],[o.x1,o.z0],[o.x0,o.z1],[o.x1,o.z1]].map(([x,z])=>({k:'slim',x,z,hh:H,band:trim}));
  return nimroot({id,name,size:[19.2,13.5],stone,words:TALK,
    blocks:[{x0:-9.5,x1:9.5,z0:B0,z1:6.7,h:4.5,roof:'flat'}],
    rooms:[base({id:'court',x0:-2.65,x1:2.65,z0:-4.5,z1:3.7,h:H,wall:[0.60,0.53,0.40],pave:floor,open:[open[2]]}),base({id:'women',x0:-9,x1:-3.15,z0:-4.5,z1:6.2,h:H,wall:[0.62,0.56,0.44],pave:floor,open:[open[0]]}),
      base({id:'men',x0:3.15,x1:9,z0:-4.5,z1:6.2,h:H,wall:[0.62,0.56,0.44],pave:floor,open:[open[1]]}),{id:'mops',x0:-2.6,x1:2.6,z0:4.1,z1:6.2,h:2.8,floor:'flag',see:'none',wall:[0.42,0.34,0.23],wmat:0}],
    doors:[door(0,-4.75,'x',2.5,3.1,{out:[0,-1]}),door(-2.9,-3.4,'z',1.5,2.5),door(2.9,-3.4,'z',1.5,2.5),{x:1.75,z:3.9,axis:'x',w:0.95,h:2.1,t:0.5}],
    windows:[...[-7.4,-5.4,5.4,7.4].map(x=>slot(x,-4.75,'x',0.9,2.85,3.5,{out:[0,-1]})),...[-2.2,1.2,4.6].flatMap(z=>[slot(-9.25,z,'z',1.0,2.85,3.5,{out:[-1,0]}),slot(9.25,z,'z',1.0,2.85,3.5,{out:[1,0]})])],
    // the portico: its floor, its columns
    platforms:[{x:0,z:-5.95,w:8.2,d:1.9,y:0,bare:true}],
    walls:[-3.75,-1.65,1.65,3.75].map(x=>({x0:x-0.12,z0:-6.45,x1:x+0.12,z1:-6.45,h:3.9,t:0.24,bare:true})),
    furniture:FURN,runs:[...L.runs,...R.runs],basins:[{x:0,z:-0.75,r:0.78,y:0.85}],
    items:written([...L.items,...R.items,...open.flatMap(posts),
      {k:'laver',x:0,z:-0.75},{k:'mosaic',t:marks[0],x:0,z:-0.75,w:4.7,d:5.4,s:0.075},{k:'mosaic',t:marks[1],x:-6.075,z:1.7,w:3.0,d:6.8,s:0.09},{k:'mosaic',t:marks[1],x:6.075,z:1.7,w:3.0,d:6.8,s:0.09},
      {k:'niche',form,x:-0.55,z:3.68,yaw:0,s:0.30},{k:'lettered',t:'WOMEN',x:-2.63,z:-3.4,yaw:-PI/2,y:2.72},{k:'lettered',t:'MEN',x:2.63,z:-3.4,yaw:PI/2,y:2.72},
      {k:'fresco',x:-2.63,z:0.55,yaw:-PI/2,w:6.2,hh:2.72,t:theme,seed:seed+1},{k:'fresco',x:2.63,z:0.55,yaw:PI/2,w:6.2,hh:2.72,t:theme,seed:seed+2},
      {k:'herbs',x:-2.25,z:-1.8,s:1.2},{k:'herbs',x:2.25,z:-1.8,s:1.2},{k:'spongejar',x:2.3,z:1.4},{k:'tipbowl',x:1.95,z:-4.05},{k:'herbs',x:-8.55,z:-4.05,s:1.2},{k:'herbs',x:8.55,z:-4.05,s:1.2},
      {k:'sponges',x:-4.9,z:-4.1,yaw:PI},{k:'sponges',x:4.9,z:-4.1,yaw:PI},
      {k:'mop',x:2.0,z:5.9},{k:'spongejar',x:-2.2,z:5.8},{k:'spongejar',x:-1.75,z:5.85},{k:'stool',x:0.6,z:5.4,yaw:0.4},{k:'shelf',x:-0.8,z:5.95,w:1.6},{k:'bucket',x:1.4,z:5.85},
      ...[-2.6,1.7,5.3].flatMap(z=>[{k:'oilamp',x:-8.95,z,yaw:-PI/2,y:2.45},{k:'oilamp',x:8.95,z,yaw:PI/2,y:2.45}]),...[-1.6,3.2].flatMap(z=>[{k:'oilamp',x:-3.2,z,yaw:PI/2,y:2.45},{k:'oilamp',x:3.2,z,yaw:-PI/2,y:2.45}]),{k:'oilamp',x:-2.6,z:1.6,yaw:-PI/2,y:2.45},{k:'oilamp',x:2.6,z:1.6,yaw:PI/2,y:2.45},
      scrawl('w',-9,0.15,1.42,lines[0]),scrawl('w',-9,3.35,1.18,lines[1],{s:0.06}),scrawl('s',6.2,-6.1,1.30,lines[2]),scrawl('e',-3.15,2.0,1.36,lines[3],{s:0.065}),scrawl('e',9,0.4,1.34,lines[4]),scrawl('e',9,3.6,1.55,lines[5],{s:0.06}),scrawl('s',6.2,6.0,1.24,lines[6]),scrawl('w',3.15,2.2,1.40,lines[7],{s:0.065}),
      {k:'herbs',x:-5.2,z:-5.55,s:1.5,out:true},{k:'herbs',x:5.2,z:-5.55,s:1.5,out:true},{k:'bench',x:-7.3,z:-5.45,w:2.1,out:true},{k:'bench',x:7.3,z:-5.45,w:2.1,out:true},{k:'grate',x:9.0,z:-6.35,out:true}]),
    perches:[...L.perches,...R.perches],
    spots:[...L.spots,...R.spots,S('stand',-3.95,-3.75,-0.6,WOMEN[0],FEW,{say:'wait'}),S('lean',3.85,-2.55,-PI/2,MEN[0],SOME,{say:'wait'}),S('talk',-0.9,-2.5,-PI*0.75,WOMEN[1],FEW),
      S('sweep',1.35,-3.1,2.3,'servant',ALWAYS)],
    lamps:[[-8.6,2.55,-2.6,0.7],[-8.6,2.55,1.7,0.8],[-8.6,2.55,5.3,0.7],[8.6,2.55,-2.6,0.7],[8.6,2.55,1.7,0.8],[8.6,2.55,5.3,0.7],[-3.5,2.55,-1.6,0.6],[3.5,2.55,-1.6,0.6],[-3.5,2.55,3.2,0.6],[3.5,2.55,3.2,0.6],[-2.2,2.55,1.6,0.8],[2.2,2.55,1.6,0.8]],
    yardlamps:[[-3.0,2.9,-6.1,0.8],[3.0,2.9,-6.1,0.8]],
    *exterior(X,lod){
      const {k,B}=X;k.win(null);
      // the portico: a paved step, four columns, a painted gable with the emblem of the house in it
      X.stone(1.15);k.box(-4.3,-0.8,-6.98,4.3,0.13,-5.0);X.stone(1.25);k.box(-4.1,0.13,-6.86,4.1,0.15,-5.0);
      for(const x of [-3.75,-1.65,1.65,3.75]){k.mat(2,{color:WHITE.map(v=>v*0.96),seed:0.3});if(lod>1)k.cyl(x,0.15,-6.45,0.24,0.2,3.6,6);else k.column({x,y:0.15,z:-6.45,h:3.6,r:0.235,order:'ionic',seg:lod?9:18,flutes:lod?0:18});if(!lod){B.paint(trim,0.9);k.cyl(x,0.36,-6.45,0.243,0.238,1.05,18,{caps:false})}yield}
      k.mat(2,{color:WHITE.map(v=>v*0.94),seed:0.3});k.box(-4.2,3.75,-6.85,4.2,4.25,-5.0);k.box(-4.35,4.25,-7.0,4.35,4.40,-5.0);
      const roof=(e)=>k.quad(...(e>0?[[4.6,4.36,-7.12],[4.6,4.36,-4.2],[0,5.75,-4.2],[0,5.75,-7.12]].reverse():[[-4.6,4.36,-7.12],[-4.6,4.36,-4.2],[0,5.75,-4.2],[0,5.75,-7.12]]));k.mat(3,{color:[0.31,0.085,0.038],seed:0.5});roof(1);roof(-1);
      k.mat(0,{color:trim,seed:0.4});k.poly([[4.2,4.40,-6.72],[-4.2,4.40,-6.72],[0,5.62,-6.72]],[0,0,-1]);k.mat(2,{color:WHITE,seed:0.3});for(const s of [-1,1])k.tube([[s*4.5,4.42,-6.98],[0,5.76,-6.98]],0.10,{seg:4});k.poly([[4.35,4.4,-4.2],[-4.35,4.4,-4.2],[0,5.7,-4.2]],[0,0,1]);yield;
      yield*tiledRim(X,open,4.5+0.15,lod);yield;
      waterTower(X,8.2,5.6,4.65,lod);yield;
      if(lod>1)return;
      emblem(X,0,4.88,-6.76,0.36,lod);
      X.sign(0,4.0,-6.87,'restroom');X.hang(7.4,4.1,-5,'restroom');
      if(lod)return;
      for(const x of [-2.7,2.7])X.lantern(x,2.75,-6.0);
      // a painted band and shallow pilasters down the front
      for(const s of [-1,1])for(const x of [4.6,6.15,8.65,9.3]){k.mat(2,{color:WHITE.map(v=>v*0.92),seed:0.3});k.box(s*x-0.16,0,B0-0.09,s*x+0.16,4.1,B0);k.box(s*x-0.22,4.0,B0-0.13,s*x+0.22,4.2,B0);k.box(s*x-0.21,-0.1,B0-0.13,s*x+0.21,0.32,B0)}
      for(const s of [-1,1]){B.paint(trim,0.9);const [a,b]=s>0?[4.3,9.52]:[-9.52,-4.3];k.box(a,0.55,B0-0.03,b,1.35,B0,{faces:'n'});k.mat(2,{color:WHITE,seed:0.3});k.box(a,1.35,B0-0.05,b,1.42,B0)}yield;
      pipe(X,9.56,1.2,lod)}},nim);
}

/* ---------- a lobby on the street, two halls behind it ---------- */
function street({id,name,stone,trim,theme,floor,form,marks,seed,lines}){
  const H=3.3,Z0=-1.35,Z1=4.45,L=hall({x0:-5.6,x1:-0.25,z0:Z0,z1:Z1},{on:[['w',Z0+0.25,Z1-0.62],['s',-5.6,-0.25],['e',Z0+0.25,Z1-0.62]],f:true,people:3,theme,seed,H:2.5}),R=hall({x0:0.25,x1:5.6,z0:Z0,z1:Z1},{on:[['w',Z0+0.25,Z1-0.62],['s',0.25,5.6],['e',Z0+0.25,Z1-0.62]],f:false,people:3,theme,seed:seed+1,H:2.5});
  const clear=(a,b)=>q=>!(q.yaw===0&&(q.x<a+0.75||q.x>b-0.75));L.perches=L.perches.filter(clear(-5.6,-0.25));R.perches=R.perches.filter(clear(0.25,5.6));L.spots=L.spots.filter(clear(-5.6,-0.25));R.spots=R.spots.filter(clear(0.25,5.6));
  for(const [h,a,b] of [[L,-5.6,-0.25],[R,0.25,5.6]]){h.fresco('w',Z0,Z1-0.22);h.fresco('e',Z0,Z1-0.22);h.fresco('s',a+0.22,b-0.22)}
  const Y=2.95,side=s=>[{from:'graft',use:'keybench',pts:[[s*0.35,Y,-1.9],[s*0.35,Y,4.35],[s*0.35,0.48,4.35]]},{from:'graft',use:'keybench',pts:[[s*0.35,Y,4.35],[s*5.5,Y,4.35],[s*5.5,0.48,4.35]]}];
  const nim={seed:{x:1.15,z:-2.0,yaw:0},runs:[{from:'seed',use:'graft',r:0.055,pts:[[1.15,1.22,-1.9],[1.15,Y,-1.9]]},{from:'graft',use:'washtrough',r:0.055,pts:[[1.15,Y,-1.9],[-5.5,Y,-1.9],[-5.5,Y,-3.1],[-5.5,2.04,-3.1]]},...side(-1),...side(1),
    ...[-1.25,1.2].map(x=>({from:'graft',use:'sponges',r:0.042,runs:0.28,look:[0,0,1],pts:[[Math.sign(x)*0.35,Y,-1.25],[x,Y,-1.25],[x,0.86,-1.25]]}))]};
  const open=[{x0:-4.0,x1:-1.95,z0:0.1,z1:2.9},{x0:1.95,x1:4.0,z0:0.1,z1:2.9}],W=[0.62,0.55,0.42];
  return nimroot({id,name,size:[12.2,10],stone,words:TALK,
    blocks:[{x0:-6.1,x1:6.1,z0:-4.95,z1:4.95,h:4.0,roof:'flat'}],
    rooms:[base({id:'lobby',x0:-5.6,x1:3.3,z0:-4.45,z1:-1.8,h:H,wall:W,pave:floor}),base({id:'women',x0:-5.6,x1:-0.25,z0:Z0,z1:Z1,h:H,wall:W,pave:floor,open:[open[0]]}),base({id:'men',x0:0.25,x1:5.6,z0:Z0,z1:Z1,h:H,wall:W,pave:floor,open:[open[1]]}),{id:'mops',x0:3.75,x1:5.6,z0:-4.45,z1:-1.8,h:2.7,floor:'flag',see:'none',wall:[0.42,0.34,0.23],wmat:0}],
    doors:[door(0,-4.7,'x',2.0,2.7,{out:[0,-1]}),door(-2.93,-1.575,'x',1.5,2.4,{t:0.45}),door(2.45,-1.575,'x',1.3,2.4,{t:0.45}),{x:3.525,z:-3.6,axis:'z',w:0.9,h:2.05,t:0.45}],
    windows:[...[-4.5,-2.7,2.45].map(x=>slot(x,-4.7,'x',0.95,2.15,3.0,{out:[0,-1]})),...[0.2,2.8].flatMap(z=>[slot(-5.85,z,'z',1.0,2.62,3.2,{out:[-1,0]}),slot(5.85,z,'z',1.0,2.62,3.2,{out:[1,0]})])],
    furniture:FURN,runs:[...L.runs,...R.runs],basins:[{x:-5.25,z:-3.1,r:0.9,y:0.75}],
    items:written([...L.items,...R.items,{k:'washtrough',x:-5.3,z:-3.1,yaw:-PI/2,w:2.0,linen:true},{k:'mosaic',t:marks[0],x:-0.6,z:-3.1,w:7.4,d:2.3,s:0.08},{k:'mosaic',t:marks[1],x:-2.925,z:1.3,w:2.7,d:4.3,s:0.09},{k:'mosaic',t:marks[1],x:2.925,z:1.3,w:2.7,d:4.3,s:0.09},
      ...open.flatMap(o=>[[o.x0,o.z0],[o.x1,o.z0],[o.x0,o.z1],[o.x1,o.z1]].map(([x,z])=>({k:'slim',x,z,hh:H,r:0.11,band:trim}))),
      {k:'niche',form,x:-0.2,z:-1.82,yaw:0,s:0.30},{k:'lettered',t:'WOMEN',x:-2.93,z:-1.81,yaw:0,y:2.55,s:0.15},{k:'lettered',t:'MEN',x:2.45,z:-1.81,yaw:0,y:2.55,s:0.15},
      {k:'tipbowl',x:1.45,z:-4.15},{k:'spongejar',x:3.0,z:-4.15},{k:'herbs',x:-1.35,z:-4.1,s:1.2},{k:'herbs',x:-1.15,z:-2.1,s:1.1},{k:'sponges',x:-1.25,z:-1.1,yaw:PI},{k:'sponges',x:1.2,z:-1.1,yaw:PI},
      {k:'mop',x:5.2,z:-2.1},{k:'shelf',x:5.35,z:-3.4,yaw:PI/2,w:1.3},{k:'bucket',x:4.6,z:-2.05},{k:'stool',x:4.2,z:-2.2,yaw:0},
      ...[-0.6,3.4].flatMap(z=>[{k:'oilamp',x:-5.55,z:z+0.2,yaw:-PI/2,y:2.3},{k:'oilamp',x:5.55,z:z+0.2,yaw:PI/2,y:2.3}]),{k:'oilamp',x:-0.3,z:1.5,yaw:PI/2,y:2.3},{k:'oilamp',x:0.3,z:1.5,yaw:-PI/2,y:2.3},{k:'oilamp',x:-2.0,z:-3.1,y:2.35,drop:0.95},{k:'oilamp',x:1.7,z:-3.1,y:2.35,drop:0.95},
      scrawl('w',-5.6,1.5,1.30,lines[0],{s:0.065}),scrawl('s',Z1,-2.9,1.36,lines[1]),scrawl('e',-0.25,2.0,1.22,lines[2],{s:0.06}),scrawl('w',0.25,1.9,1.36,lines[3],{s:0.065}),scrawl('s',Z1,2.9,1.24,lines[4]),scrawl('e',5.6,1.4,1.4,lines[5],{s:0.06}),
      {k:'bench',x:-3.7,z:-5.35,w:2.0,out:true},{k:'herbs',x:-1.75,z:-5.35,s:1.4,out:true},{k:'herbs',x:1.75,z:-5.35,s:1.4,out:true},{k:'grate',x:5.4,z:-5.45,out:true,d:0.9}]),
    perches:[...L.perches,...R.perches],
    spots:[...L.spots,...R.spots,S('stand',-3.9,-2.6,-PI*0.8,WOMEN[0],SOME,{say:'wait'}),S('lean',2.9,-2.35,0.4,MEN[1],SOME,{say:'wait'}),S('sweep',0.75,-3.6,2.4,'servant',ALWAYS)],
    lamps:[[-5.2,2.4,-0.4,0.7],[-5.2,2.4,3.6,0.7],[5.2,2.4,-0.4,0.7],[5.2,2.4,3.6,0.7],[-0.6,2.4,1.5,0.8],[0.6,2.4,1.5,0.8],[-2.0,2.3,-3.1,1.0],[1.7,2.3,-3.1,1.0]],
    yardlamps:[[0,2.8,-5.3,0.9]],
    *exterior(X,lod){
      const {k,B}=X,F=-4.95;k.win(null);yield*tiledRim(X,open,4.15,lod);yield;waterTower(X,5.0,3.9,4.15,lod);yield;
      // a small roof of tiles on brackets over the door
      k.mat(3,{color:[0.31,0.085,0.038],seed:0.5});k.quad([1.75,3.12,F-0.95],[-1.75,3.12,F-0.95],[-1.75,3.62,F],[1.75,3.62,F]);B.wood([0.13,0.075,0.035]);k.box(-1.75,3.02,F-0.95,1.75,3.11,F-0.85);if(!lod)for(const x of [-1.5,1.5])B.rod([[x,2.45,F],[x,3.04,F-0.8]],0.05,6);
      if(lod>1)return;
      X.hang(2.7,3.95,F,'restroom',{w:0.95});X.sign(-3.6,3.52,F-0.03,'restroom');emblem(X,3.9,2.55,F-0.02,0.42,lod);if(lod)return;
      B.paint(trim,0.9);for(const [a,b] of [[-6.12,-1.28],[1.28,6.12]]){B.paint(trim,0.9);k.box(a,0.55,F-0.03,b,1.30,F,{faces:'n'});k.mat(2,{color:WHITE,seed:0.3});k.box(a,1.30,F-0.05,b,1.37,F)}
      X.lantern(-1.25,2.5,F-0.36);X.lantern(1.25,2.5,F-0.36);yield;pipe(X,6.16,0.9,lod)}},nim);
}

/* ---------- two halves under one lean roof ---------- */
function small({id,name,stone,trim,theme,floor,marks,seed,lines}){
  const H=2.7,Z0=-2,Z1=2.8,X=3.8,L=hall({x0:-X,x1:-0.2,z0:Z0,z1:Z1},{on:[['w',Z0+0.9,Z1-0.62],['s',-X,-0.2]],f:true,people:2,theme,seed,H:2.2}),R=hall({x0:0.2,x1:X,z0:Z0,z1:Z1},{on:[['s',0.2,X],['e',Z0+0.9,Z1-0.62]],f:false,people:2,theme,seed:seed+1,H:2.2});
  L.perches=L.perches.filter(q=>!(q.yaw===0&&q.x<-X+0.75));R.perches=R.perches.filter(q=>!(q.yaw===0&&q.x>X-0.75));L.spots=L.spots.filter(q=>!(q.yaw===0&&q.x<-X+0.75));R.spots=R.spots.filter(q=>!(q.yaw===0&&q.x>X-0.75));
  L.fresco('w',Z0,Z1-0.22);L.fresco('s',-X+0.22,-0.42);L.fresco('e',Z0,Z1-0.22);R.fresco('e',Z0,Z1-0.22);R.fresco('s',0.42,X-0.22);R.fresco('w',Z0,Z1-0.22);
  const Y=2.42,T=[1.1,Y,-1.9];
  const nim={seed:{x:1.1,z:-1.8,yaw:PI},runs:[{from:'seed',use:'graft',r:0.055,pts:[[1.1,1.22,-1.9],T]},{from:'graft',use:'keybench',r:0.055,pts:[T,[0.3,Y,-1.9],[0.3,Y,2.7],[0.3,0.48,2.7]]},{from:'graft',use:'keybench',pts:[[0.3,Y,2.7],[3.7,Y,2.7],[3.7,0.48,2.7]]},
    {from:'graft',use:'keybench',r:0.055,pts:[[0.3,Y,-1.9],[-0.3,Y,-1.9],[-0.3,Y,2.7],[-0.3,0.48,2.7]]},{from:'graft',use:'keybench',pts:[[-0.3,Y,2.7],[-3.7,Y,2.7],[-3.7,0.48,2.7]]},
    {from:'graft',use:'washtrough',r:0.04,leaves:3,pts:[[1.1,1.7,-1.9],[1.1,1.7,-2.475],[0.95,1.7,-2.475]]}]};
  const open=[{x0:-2.75,x1:-1.15,z0:-0.55,z1:1.75},{x0:1.15,x1:2.75,z0:-0.55,z1:1.75}],W=[0.60,0.53,0.40];
  return nimroot({id,name,size:[8.5,6.5],stone,yard:true,words:TALK,
    blocks:[{x0:-4.2,x1:4.2,z0:-2.4,z1:3.2,h:3.3,roof:'flat'}],
    rooms:[base({id:'women',x0:-X,x1:-0.2,z0:Z0,z1:Z1,h:H,wall:W,pave:floor,open:[open[0]]}),base({id:'men',x0:0.2,x1:X,z0:Z0,z1:Z1,h:H,wall:W,pave:floor,open:[open[1]]})],
    doors:[door(-2.45,-2.2,'x',1.4,2.35,{out:[0,-1]}),door(2.45,-2.2,'x',1.4,2.35,{out:[0,-1]})],
    windows:[-0.6,1.6].flatMap(z=>[slot(-4.0,z,'z',0.9,2.28,2.65,{t:0.45,out:[-1,0]}),slot(4.0,z,'z',0.9,2.28,2.65,{t:0.45,out:[1,0]})]),
    furniture:FURN,runs:[...L.runs,...R.runs],basins:[{x:0,z:-2.75,r:0.9,y:0.75}],
    items:written([...L.items,...R.items,{k:'washtrough',x:0,z:-2.68,w:1.9,out:true,linen:true},{k:'mosaic',t:marks[1],x:-1.72,z:0.55,w:1.7,d:3.1,s:0.09},{k:'mosaic',t:marks[1],x:1.72,z:0.55,w:1.7,d:3.1,s:0.09},
      {k:'spongejar',x:-0.5,z:-1.55},{k:'spongejar',x:0.5,z:-1.55},{k:'herbs',x:-0.55,z:-0.9},{k:'herbs',x:0.55,z:-0.9},
      {k:'oilamp',x:-0.25,z:0.6,yaw:PI/2,y:2.05},{k:'oilamp',x:0.25,z:0.6,yaw:-PI/2,y:2.05},{k:'oilamp',x:-3.75,z:0.5,yaw:-PI/2,y:2.05},{k:'oilamp',x:3.75,z:0.5,yaw:PI/2,y:2.05},
      scrawl('w',-X,0.9,1.30,lines[0],{s:0.06}),scrawl('s',Z1,-1.7,1.24,lines[1],{s:0.06}),scrawl('e',X,0.9,1.36,lines[2],{s:0.06}),scrawl('s',Z1,1.7,1.30,lines[3],{s:0.06}),
      {k:'lettered',t:'WOMEN',x:-3.74,z:-2.42,yaw:0,y:1.92,s:0.125,out:true},{k:'lettered',t:'MEN',x:3.74,z:-2.42,yaw:0,y:1.92,s:0.125,out:true},
      {k:'tipbowl',x:1.3,z:-2.75,out:true},{k:'mop',x:3.75,z:-2.75,out:true},{k:'herbs',x:-1.35,z:-2.75,s:1.15,out:true},{k:'herbs',x:-3.7,z:-2.75,s:1.3,out:true}]),
    perches:[...L.perches,...R.perches],
    spots:[...L.spots,...R.spots,S('stand',4.35,-3.55,-0.5,MEN[2],SOME,{out:true,say:'wait'}),S('sweep',1.35,-3.55,0.5,'servant',ALWAYS,{out:true})],
    lamps:[[-0.55,2.15,0.6,0.9],[0.55,2.15,0.6,0.9],[-3.35,2.15,0.5,0.8],[3.35,2.15,0.5,0.8]],yardlamps:[[-2.45,2.0,-3.3,0.8],[2.45,2.0,-3.3,0.8]],
    *exterior(X,lod){
      const {k,B}=X,F=-2.4;k.win(null);yield*tiledRim(X,open,3.45,lod);yield;
      // the lean roof over the trough and the doors, on two posts of cypress
      k.mat(3,{color:[0.31,0.085,0.038],seed:0.5});k.quad([4.3,2.62,F-0.95],[-4.3,2.62,F-0.95],[-4.3,3.15,F],[4.3,3.15,F]);B.wood([0.13,0.075,0.035]);k.quad([-4.3,2.6,F-0.95],[4.3,2.6,F-0.95],[4.3,3.13,F],[-4.3,3.13,F]);k.box(-4.3,2.5,F-0.93,4.3,2.62,F-0.81);if(!lod){for(let x=-4.05;x<=4.06;x+=0.9)B.rod([[x,2.6,F-0.98],[x,3.1,F]],0.04,5);for(const x of [-4.05,-1.66,1.66,4.05])B.rod([[x,2.0,F],[x,2.52,F-0.8]],0.045,6)}
      if(lod>1)return;
      X.hang(2.9,3.72,F,'restroom',{w:0.74,gap:1.0});X.sign(0,2.32,F-0.28,'restroom');emblem(X,0,3.62,F-0.23,0.28,lod);if(lod)return;
      for(const [a,b] of [[-4.22,-3.28],[-1.62,1.62],[3.28,4.22]]){B.paint(trim,0.9);k.box(a,0.5,F-0.03,b,1.1,F,{faces:'n'})}
      for(const x of [-2.45,2.45])X.lantern(x,2.12,F-0.72);yield;pipe(X,4.26,0.3,lod)}},nim);
}

/* ---------- what the three have outside ---------- */
// tiles sloping in to each opening of the roof, with a rim of stone
function*tiledRim(X,open,y,lod){
  const {k}=X,w=0.62,rise=0.34;for(const o of open){const A=[[o.x0,o.z0],[o.x1,o.z0],[o.x1,o.z1],[o.x0,o.z1]],C=[[o.x0-w,o.z0-w],[o.x1+w,o.z0-w],[o.x1+w,o.z1+w],[o.x0-w,o.z1+w]];
    for(let i=0;i<4;i++){const j=(i+1)&3;k.mat(3,{color:[0.31,0.085,0.038],seed:0.5});k.quad([A[i][0],y+0.06,A[i][1]],[A[j][0],y+0.06,A[j][1]],[C[j][0],y+rise,C[j][1]],[C[i][0],y+rise,C[i][1]].slice());k.quad([C[i][0],y+rise,C[i][1]],[C[j][0],y+rise,C[j][1]],[A[j][0],y+0.06,A[j][1]],[A[i][0],y+0.06,A[i][1]]);
      X.stone(1.1);k.quad([C[j][0],y-0.05,C[j][1]],[C[i][0],y-0.05,C[i][1]],[C[i][0],y+rise,C[i][1]],[C[j][0],y+rise,C[j][1]]);k.quad([C[i][0],y-0.05,C[i][1]],[C[j][0],y-0.05,C[j][1]],[C[j][0],y+rise,C[j][1]],[C[i][0],y+rise,C[i][1]])}
    if(!lod){X.stone(1.25);k.tube([...A,A[0],A[1]].slice(0,5).map(([x,z])=>[x,y+0.07,z]),0.05,{seg:5})}yield}
}
// the cistern on the roof that keeps the water running, with a little tiled cap
function waterTower(X,x,z,y,lod){
  const {k,B}=X;X.stone(1.0);k.box(x-0.75,y,z-0.7,x+0.75,y+1.25,z+0.7);X.stone(1.2);k.box(x-0.85,y+1.25,z-0.8,x+0.85,y+1.4,z+0.8);k.mat(3,{color:[0.31,0.085,0.038],seed:0.5});
  const p=[x,y+1.95,z],c=[[x-0.95,z-0.9],[x+0.95,z-0.9],[x+0.95,z+0.9],[x-0.95,z+0.9]];for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)&3];k.tri([b[0],y+1.38,b[1]],[a[0],y+1.38,a[1]],p)}
  if(!lod){B.m(9,[0.05,0.16,0.17]).box(x-0.42,y+0.35,z-0.712,x+0.42,y+0.75,z-0.70,'n');X.stone(1.25);k.box(x-0.5,y+0.24,z-0.78,x+0.5,y+0.35,z-0.7)}
}
// the lead pipe down the side, with its collars, into the ground
function pipe(X,x,z,lod){const {k,B}=X;if(lod)return;B.m(11,[0.16,0.17,0.18]);k.tube([[x,3.3,z],[x+0.09,3.1,z],[x+0.09,0.3,z],[x+0.09,-0.3,z]],0.065,{seg:8});X.stone(1.1);for(const y of [0.7,1.9,2.9])k.box(x-0.03,y,z-0.12,x+0.17,y+0.09,z+0.12)}
// the sign everybody knows: a white round of stone, three waves, and a sponge on its stick across them
function emblem(X,x,y,z,r,lod){
  const {k,B}=X;k.mat(2,{color:WHITE,seed:0.3});k.push({x,y,z,yaw:0});const ring=(q,d)=>Array.from({length:22},(_,i)=>{const a=i/22*PI*2;return [Math.cos(a)*q,Math.sin(a)*q,d]});k.poly(ring(r,-0.03),[0,0,-1]);B.m(5,[0.50,0.34,0.12]);k.tube([...ring(r,-0.03),ring(r,-0.03)[0]],r*0.07,{seg:5,caps:false});
  if(!lod){for(let j=0;j<3;j++){B.paint([[0.04,0.20,0.25],[0.05,0.27,0.29],[0.03,0.13,0.22]][j],0.9);const b=-r*(0.12+j*0.22),w=Math.sqrt(1-(b/r)**2)*r*0.86;k.tube(Array.from({length:19},(_,i)=>[-w+i/18*2*w,b+Math.sin(i*1.05+j)*r*0.055,-0.035]),r*0.045,{seg:4})}
    B.wood([0.30,0.18,0.08]);k.tube([[-r*0.42,-r*0.5,-0.05],[r*0.32,r*0.42,-0.05]],r*0.045,{seg:5});B.cloth([0.55,0.37,0.10]);B.ball(r*0.36,r*0.46,-0.055,r*0.17,r*0.19,r*0.10,9,6).ball(r*0.27,r*0.52,-0.05,r*0.11,r*0.11,r*0.08,7,5)}k.pop();
}

/* ---------- the seven ---------- */
const SCRAWLS=[
  ['VARO SAT HERE/AND THOUGHT','SECOND SEAT/IS WARMEST','PEACE TO ALL/WHO SIT HERE','BRING YOUR/OWN SPONGE','I CAME FOR/THE GOSSIP','NO DEBATES/BEFORE NOON','HERE I HAD MY/BEST IDEA. FORGOT IT','TIP THE MOP'],
  ['UP THE BLUES!','THE REDS SIT/OVER THERE','MY FEET HURT/FROM CHEERING','FIGHT WAS FIXED/SO WAS THE ROOF','BEST SEATS/IN THE ARENA','HURRY UP/ROUND TWO','I SAW THE CHAMPION/HUMMING HERE','WASH THOSE/HANDS, HERO'],
  ['BREAD UP AGAIN','OLD PIM/OWES ME A HAT','PLEASE DO NOT/SELL FISH HERE','BUY LOW/SIT LOW','HALF PRICE/ADVICE','THREE MELONS/ONE COIN. ASK ME'],
  ['STEAM NEXT DOOR/STREAM IN HERE','CLEAN AT LAST','LOST: ONE/LEFT SANDAL','FOUND: ONE/LEFT SANDAL','SIT UP STRAIGHT','I ONLY CAME/TO GET DRY'],
  ['I SIT/THEREFORE I THINK','PROOF LEFT AS/EXERCISE','THIS WALL HAS/A SPELING EROR','QUIET PLEASE/EXAM AT TEN','FOOTNOTE:/WASH HANDS','SEE ALSO:/OTHER WALL'],
  ['SHIP LEAVES/WHEN I DO','THIS ONE DOES/NOT ROCK','DRY LAND/AT LAST','GONE FISHING/BACK SOON'],
  ['LONG ROAD/GOOD SEAT','WELCOME TO/ARITOR. SIT','ALMOST/MISSED IT','THE CARTER WAS/HERE. TWICE'],
];
const SAND=[0.52,0.42,0.27],ROSE=[0.50,0.33,0.22],GRAY=[0.42,0.39,0.35],PALE=[0.60,0.54,0.43],RED=[0.30,0.05,0.03],BLUE=[0.05,0.13,0.18],GREEN=[0.07,0.15,0.09];
export default [
  grand({id:'latrine-square',name:'Square Restrooms',stone:PALE,trim:RED,theme:'red',floor:[0.58,0.52,0.42],form:'scholar',marks:['sea','meander'],seed:1,lines:SCRAWLS[0]}),
  grand({id:'latrine-arena',name:'Barbitseum Restrooms',stone:SAND,trim:BLUE,theme:'blue',floor:[0.52,0.46,0.37],form:'gladiator',marks:['sun','dolphins'],seed:4,lines:SCRAWLS[1]}),
  street({id:'latrine-market',name:'Market Restrooms',stone:ROSE,trim:GREEN,theme:'green',floor:[0.55,0.48,0.37],form:'sercie',marks:['meander','stars'],seed:2,lines:SCRAWLS[2]}),
  street({id:'latrine-baths',name:'Bathhouse Restrooms',stone:SAND,trim:BLUE,theme:'blue',floor:[0.54,0.50,0.41],form:'gladiator',marks:['sea','dolphins'],seed:5,lines:SCRAWLS[3]}),
  street({id:'latrine-college',name:'College Restrooms',stone:PALE,trim:RED,theme:'ocher',floor:[0.57,0.52,0.43],form:'scholar',marks:['meander','meander'],seed:7,lines:SCRAWLS[4]}),
  small({id:'latrine-harbor',name:'Harbor Restrooms',stone:GRAY,trim:BLUE,theme:'blue',floor:[0.46,0.44,0.40],marks:['sea','dolphins'],seed:3,lines:SCRAWLS[5]}),
  small({id:'latrine-gate',name:'West Gate Restrooms',stone:SAND,trim:RED,theme:'red',floor:[0.52,0.46,0.36],marks:['sea','meander'],seed:6,lines:SCRAWLS[6]}),
];
