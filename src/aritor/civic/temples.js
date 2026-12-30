// The seven Celestion temples (docs/aritor.md "Temples"), one for each of the Celestial Kings and Queens: a great window with the god in it,
// Eloyan's round window (he made them all), a painted or a bare vault, an altar and gifts of their own. Four are here, three in files beside this:
//   noble  Gado, the eternal light: white marble and gold, long and high            old     Tega, King of Strength: worn stone under a dome
//   market Vando, Queen of Foresight: pale and slate blue, cold small lamps          south   Ari, Queen of Life: small, limewashed, green, loved
//   kalon  Kalon, King of Destruction: black rock and fire      tomah  Tomah, Ari's guardian: a watch tower by the water      fraya  Fraya: open to the sky
// Priests wear yellow with black stripes; by night guards stand at the doors and nobody is within.
import {hip,awning,vine} from '../../assets/aritor-civic-kit.js';
import {sacredKit,sunSign,portal} from '../../assets/aritor-temple-kit.js';
import {PI,TAU,DAY,SOME,FEW,RITE,WATCH,SWEEP,TILE,FURN,god,six,light,rose,plain,door,S,pews} from './temple-parts.js';
import kalon from './temple-kalon.js';
import tomah from './temple-tomah.js';
import fraya from './temple-fraya.js';

/* ---------- the noble quarter: white marble, gilt ribs, a portico and two slim towers ---------- */
const WHITE=[0.70,0.67,0.61],CREAM=[0.62,0.57,0.47];
const noble={
  id:'temple-noble',hang:[[-5.3,4.6,-13.2,'temple.gado']],god:'gado',name:'Temple of Gado',size:[22.5,29.2],stone:[0.62,0.59,0.53],mat:2,
  blocks:[{x0:-5.6,x1:5.6,z0:-11,z1:13.8,h:11,roof:'gable',rise:3,tile:[11,[0.10,0.17,0.19]]},{x0:-10.8,x1:-5.6,z0:0.2,z1:13.8,h:4.7,roof:'flat'},{x0:5.6,x1:10.8,z0:0.2,z1:13.8,h:4.7,roof:'flat'}],
  rooms:[
    {id:'nave',x0:-5,x1:5,z0:-10.4,z1:13.2,h:7.6,vault:3.7,ribs:[-7.1,-3.9,-0.6,6.8,10],floor:'marble',see:'front',wall:CREAM,wmat:2,still:true},
    {id:'chapel of ari',x0:-10.2,x1:-5.6,z0:0.8,z1:6.6,h:4,dome:1.2,floor:'marble',see:'front',wall:[0.34,0.42,0.40],wmat:0},
    {id:'chapel of tomah',x0:5.6,x1:10.2,z0:0.8,z1:6.6,h:4,dome:1.2,floor:'marble',see:'front',wall:[0.30,0.27,0.42],wmat:0},
    {id:'sacristy',x0:-10.2,x1:-5.6,z0:7.2,z1:13.2,h:3.6,floor:'plank',see:'front',wall:CREAM},
    {id:'priests',x0:5.6,x1:10.2,z0:7.2,z1:13.2,h:3.6,floor:'plank',see:'front',wall:[0.56,0.46,0.30]}],
  doors:[door(0,-10.7,'x',2.8,4.4,{out:[0,-1],arch:true}),door(-5.3,3.6,'z',3.4,3.8,{arch:true}),door(5.3,3.6,'z',3.4,3.8,{arch:true}),door(-5.3,7.85,'z',1.1,2.3),door(5.3,7.85,'z',1.1,2.3)],
  windows:[god('gado','b',0,13.5,5.75,1.95,{glow:1.3}),...six('gado',(g,i)=>god(g,i<3?'l':'r',i<3?-5.3:5.3,[-8.8,-5.5,-2.25][i%3],4.0,2.1)),rose('b',0,13.5,2.9,7.75),rose('f',0,-10.7,2.9,8.0),
    light('gado','l',-10.5,3.7,2.7,1.0),light('gado','r',10.5,3.7,2.7,1.0),plain('l',-10.5,10.2,1.6,1.4),plain('r',10.5,10.2,1.6,1.4)],
  platforms:[{x:0,z:10.9,w:9.9,d:4.5,y:0.32,color:[0.55,0.50,0.42]}],
  furniture:{...FURN,...sacredKit('pew','highaltar','votives','lamp','god','font','posy','vestments','hanging','verse','rail','relief','kindred')},
  items:[{k:'highaltar',x:0,z:11.6,y:0.32,w:4.2,d:1.4,sun:0.85},...pews([-2.75,2.75],-6.6,5.6,1.75,3,{rich:true}),{k:'rug',x:0,z:-1.2,w:1.6,d:15,c:[0.26,0.03,0.035]},
    {k:'rail',x:-3.0,z:8.62,y:0,w:3.2},{k:'rail',x:3.0,z:8.62,y:0,w:3.2},{k:'lectern',x:-3.4,z:9.6,y:0.32,yaw:0.25},{k:'votives',x:3.7,z:12.0,y:0.32,yaw:0.4,w:1.6},{k:'votives',x:3.7,z:9.6,y:0.32,yaw:0.5},{k:'posy',x:-2.5,z:12.6,y:0.32},{k:'posy',x:2.5,z:12.6,y:0.32},
    {k:'font',x:0,z:-8.6},{k:'votives',x:-4.2,z:-9.7,yaw:PI,w:1.1},{k:'votives',x:4.2,z:-9.7,yaw:PI,w:1.1},
    {k:'god',g:'gado',x:-3.6,z:12.1,y:0.32,yaw:-0.45,s:0.72,ph:0.9},
    ...[-7.1,-0.6,6.8].map(z=>({k:'lamp',x:0,z,y:5.2,drop:6,s:1.5})),{k:'lamp',x:-7.9,z:3.7,y:3,drop:2,s:0.8},{k:'lamp',x:7.9,z:3.7,y:3,drop:2,s:0.8},
    {k:'verse',x:0,z:-10.34,yaw:PI,y:5.5,w:5},{k:'kindred',own:'gado',x:4.96,z:11.8,yaw:PI/2,y:1.45,w:2.5},{k:'hanging',x:-2.35,z:13.14,y:0.9,hh:5.2,w:1.2},{k:'hanging',x:2.35,z:13.14,y:0.9,hh:5.2,w:1.2},{k:'hanging',x:-4.2,z:13.14,y:1.3,hh:4.6,w:1,c:[0.62,0.55,0.42],c2:[0.6,0.4,0.05]},{k:'hanging',x:4.2,z:13.14,y:1.3,hh:4.6,w:1,c:[0.62,0.55,0.42],c2:[0.6,0.4,0.05]},
    {k:'god',g:'ari',x:-9.4,z:5.7,yaw:-PI/2-0.6,s:0.44},{k:'votives',x:-9.7,z:1.4,yaw:-PI/2-0.5,w:1.2},{k:'pew',x:-7.4,z:5.9,yaw:0,w:2,rich:true},{k:'relief',x:-7.4,z:6.56,y:1.8,w:2.8},{k:'posy',x:-8.3,z:6.2},{k:'posy',x:-9.9,z:4.6},
    {k:'god',g:'tomah',x:9.4,z:5.7,yaw:PI/2+0.6,s:0.44},{k:'votives',x:9.7,z:1.4,yaw:PI/2+0.5,w:1.2},{k:'pew',x:7.4,z:5.9,yaw:0,w:2,rich:true},{k:'relief',x:7.4,z:6.56,y:1.8,w:2.8},{k:'posy',x:8.3,z:6.2},
    {k:'vestments',x:-7.9,z:12.95,w:3},{k:'wardrobe',x:-9.85,z:8.2,yaw:-PI/2},{k:'chest',x:-8.4,z:7.6,yaw:PI},{k:'washstand',x:-9.8,z:11.6,yaw:-PI/2},{k:'thing',t:'mirror',x:-10.14,z:12.6,yaw:-PI/2,y:1.5},
    {k:'desk',x:8.6,z:9.4,yaw:PI/2},{k:'chair',x:7.8,z:9.4,yaw:-PI/2},{k:'bookcase',x:7.8,z:12.9},{k:'bookcase',x:9.9,z:12.1,yaw:PI/2,w:1.4},{k:'thing',t:'starchart',x:7.4,z:7.26,yaw:PI,y:2.1},{k:'thing',t:'scrolls',x:8.6,z:8.9,y:0.8}],
  spots:[S('pray',0,10.3,PI,'priest',RITE,{y:0.32}),S('read',-3.4,10.5,0.25,'priest',FEW,{y:0.32}),S('stand',2.0,-8.9,0.4,'priest',DAY),S('sit',7.8,9.4,-PI/2,'priest',FEW),
    S('pray',-1.5,7.4,PI,'noble',SOME),S('pray',1.3,7.5,PI,'noble',FEW),S('sit',-2.9,5.6,PI,'noble',SOME),S('sit',3.6,3.85,PI,'noble',DAY),S('sit',1.9,2.1,PI,'noble',SOME),S('sit',-2.0,-1.4,PI,'noble',FEW),S('sit',2.8,-3.15,PI,'elder',SOME),
    S('pray',-8.5,4.4,-PI/2-0.6,'noble',SOME),S('pray',8.4,4.3,PI/2+0.6,'elder',SOME),S('sweep',-1.0,-9.6,2,'servant',SWEEP),
    S('guard',-2.6,-12.6,0,'guard',WATCH,{out:true}),S('guard',2.6,-12.6,0,'guard',WATCH,{out:true})],
  lamps:[[0,5.2,-7.1,2.2],[0,5.2,-0.6,2.2],[0,5.2,6.8,2.4],[0,2.4,10.6,1.5,1],[-4.2,1.5,-9.4,0.6,1],[4.2,1.5,-9.4,0.6,1],[-7.9,3,3.7,2],[7.9,3,3.7,2],[-7.9,2.8,10,0.9],[7.9,2.8,10,0.9]],
  *exterior(X,lod){
    const {k}=X,st=(q=1,y=0)=>{k.mat(2,{color:WHITE.map(v=>v*q),seed:0.3,y})};
    X.stairs(0,-13.75,9.6,1.5,-0.5,0.1);
    // the portico: four tall columns, a pediment with the sun in it
    for(const x of [-4.3,-1.75,1.75,4.3]){st();if(lod)k.cyl(x,0.1,-12.7,0.42,0.36,5.2,8);else k.column({x,y:0.1,z:-12.7,h:5.3,r:0.42,order:'corinthian',seg:16,flutes:16})}
    st(0.95);k.box(-5.4,-0.6,-13.3,5.4,0.1,-11);st();k.box(-5.2,5.4,-13.25,5.2,5.75,-11);st(1,2);k.box(-5.1,5.75,-13.15,5.1,6.2,-11);st(1.05);k.box(-5.5,6.2,-13.5,5.5,6.4,-11);yield;
    k.tri([5.3,6.4,-13.1],[-5.3,6.4,-13.1],[0,7.75,-13.1]);k.mat(11,{color:[0.10,0.17,0.19],seed:0.5});k.quad([-5.7,6.38,-13.6],[-5.7,6.38,-10.9],[0,7.9,-10.9],[0,7.9,-13.6]);k.quad([0,7.9,-13.6],[0,7.9,-10.9],[5.7,6.38,-10.9],[5.7,6.38,-13.6]);
    sunSign(X,0,6.15,-13.25,0.42);yield;
    // two bell towers by the front, square, then eight-sided, then a gilt needle
    for(const s of [-1,1]){const x=s*7.55,z=-9.1;st(0.96);k.box(x-1.75,-0.8,z-1.75,x+1.75,11.4,z+1.75);st(1.15);for(const y of [3.8,7.6,11.3])k.box(x-1.95,y,z-1.95,x+1.95,y+0.28,z+1.95);
      if(!lod){k.mat(15,{color:[0.012,0.011,0.012]});for(const y of [1.2,5,8.7])k.box(x-0.3,y,z-1.78,x+0.3,y+1.7,z-1.7);st(1.2);for(const y of [1.2,5,8.7])X.arch(x,y+1.95,z-1.8,0.9,0.4)}
      st(1.05);const n=8;for(let i=0;i<n;i++){const a=(i+0.5)/n*TAU;k.cyl(x+Math.cos(a)*1.35,11.6,z+Math.sin(a)*1.35,0.17,0.15,3,lod?4:8,{caps:false})}k.cyl(x,14.6,z,1.7,1.6,0.4,lod?8:16);if(!lod){k.mat(5);k.lathe([[0.55,0],[0.5,0.1],[0.36,0.5],[0.25,0.75],[0.001,0.85]],14,{x,y:12.6,z})}
      k.mat(5);k.cyl(x,15,z,1.45,0.05,4.4,lod?6:12,{caps:false});sunSign(X,x,19,z,0.42);yield}
    // buttresses with gilt suns along the nave, turned urns on the wings
    for(const s of [-1,1])for(const z of [-7.15,-3.9,-0.6]){st(0.92);k.box(s*5.6,-0.8,z-0.35,s*6.5,6.6,z+0.35);k.box(s*5.6,6.6,z-0.3,s*6.05,9.4,z+0.3);st(1.15);k.box(s*5.6,6.5,z-0.45,s*6.65,6.72,z+0.45);if(!lod)k.lathe([[0.16,0],[0.28,0.3],[0.16,0.62],[0.2,0.7],[0.001,0.95]],10,{x:s*6.25,y:6.72,z})}
    yield;for(const s of [-1,1])X.dome(s*8,5.0,3.8,2.3,1.9,11,[0.10,0.20,0.20]);portal(X,0,-11,2.8,4.4,WHITE);sunSign(X,0,13.7,13.6,0.8);
  },
};

/* ---------- the old city: a square of ancient stone under a dome ---------- */
const OLD=[0.36,0.33,0.26],WORN=[0.40,0.36,0.29];
const old={
  id:'temple-old',hang:[[4.6,3.95,-11,'temple.tega',{w:0.95}]],god:'tega',name:'Temple of Tega',size:[18.4,23],stone:OLD,
  blocks:[{x0:-7.9,x1:7.9,z0:-5.2,z1:10.7,h:7,roof:'flat',eye:{x:0,z:2.7,r:7.3}},{x0:-7.9,x1:7.9,z0:-11,z1:-5.2,h:4,roof:'flat'}],
  rooms:[
    {id:'hall',x0:-7,x1:7,z0:-4.3,z1:9.7,h:5.2,drum:0.8,dome:5.2,paint:'dome',eye:{r:1.15,pane:'eloyan'},tint:[0.58,0.72,0.98],floor:'flag',see:'front',wall:WORN,wmat:1,still:true},
    {id:'porch',x0:-2.4,x1:2.4,z0:-10.2,z1:-5.2,h:3.3,floor:'flag',see:'front',wall:OLD,wmat:1},
    {id:'chapel of tega',x0:-7,x1:-3.2,z0:-10.2,z1:-5.2,h:3.2,floor:'flag',see:'front',wall:OLD,wmat:1},
    {id:'priests',x0:3.2,x1:7,z0:-10.2,z1:-5.2,h:3,floor:'plank',see:'front',wall:[0.48,0.42,0.32]}],
  doors:[door(0,-10.6,'x',2.2,2.8,{out:[0,-1],t:0.8,arch:true}),door(0,-4.75,'x',2.4,3,{t:0.9,arch:true}),door(-2.8,-7.6,'z',1.5,2.5,{t:0.8,arch:true}),door(2.8,-7.6,'z',1.1,2.2,{t:0.8})],
  windows:[god('tega','b',0,10.2,4.2,0.95,{t:1,glow:1.35}),...six('tega',(g,i)=>i%3===2?god(g,'b',i<3?-3.9:3.9,10.2,2.9,1.7,{t:1}):god(g,i<3?'l':'r',i<3?-7.45:7.45,i%3?5.4:0,2.9,1.55,{t:0.9})),plain('l',-7.45,-7.7,1.3,1.2,{t:0.9}),plain('r',7.45,-7.7,1.3,1.2,{t:0.9})],
  skylights:[{x:0,z:2.7,y:11,r:1.15,pane:'eloyan'}],
  platforms:[{x:0,z:8.3,w:6,d:2.6,y:0.3,id:1,color:[0.34,0.31,0.25]}],
  furniture:{...FURN,...sacredKit('pew','stonealtar','cairn','votives','lamp','god','font','posy','vestments','verse','pillar','kindred')},
  items:[{k:'stonealtar',x:0,z:8.5,y:0.3,w:2.9,d:1.3},{k:'god',g:'tega',x:-2.3,z:8.9,y:0.3,yaw:-0.3,s:0.74,ph:0.7,m:[0.40,0.38,0.34]},{k:'cairn',x:3.4,z:8.95,s:1.25},{k:'cairn',x:4.3,z:9.2,s:0.8},{k:'cairn',x:-6.4,z:-2.6,s:1.1},{k:'cairn',x:6.4,z:2.7,s:0.95},{k:'cairn',x:-6.4,z:2.7,s:0.9},{k:'kindred',own:'tega',x:-4.9,z:-4.26,yaw:PI,y:1.35,w:2.6,m:[0.44,0.40,0.32]},
    ...[[-5.7,-3],[5.7,-3],[-5.7,8.4],[5.7,8.4]].map(([x,z])=>({k:'pillar',x,z,hh:5.2,r:0.42,order:'tuscan',m:[0.40,0.36,0.29],w:1.2,d:1.2})),
    ...pews([-2.9,2.9],0.2,5.0,1.6,2.8,{c:[0.12,0.07,0.035]}),{k:'font',x:0,z:-1.6},{k:'votives',x:-3.1,z:7.4,y:0,yaw:0.4,w:1.4},{k:'votives',x:3.1,z:7.4,y:0,yaw:-0.4,w:1.4},
    ...[[-3.6,-1.4],[3.6,-1.4],[-3.6,6.4],[3.6,6.4]].map(([x,z])=>({k:'lamp',x,z,y:3.4,drop:3.2,s:1})),
    {k:'bench',x:-2.1,z:-8.8,yaw:-PI/2,w:1.6},{k:'bench',x:2.1,z:-9.3,yaw:PI/2,w:1.4},{k:'verse',x:0,z:-5.26,yaw:0,y:3.0,w:3.2},{k:'torch',x:-2.28,z:-6.3,yaw:-PI/2},{k:'torch',x:2.28,z:-6.3,yaw:PI/2},
    {k:'god',g:'tega',x:-5.2,z:-9.4,yaw:PI,s:0.40,ph:0.6,m:[0.44,0.40,0.32]},{k:'cairn',x:-3.9,z:-9.5,s:0.8},{k:'votives',x:-6.6,z:-6.1,yaw:-PI/2,w:1.1},{k:'bench',x:-4.7,z:-5.6,yaw:0,w:1.7},{k:'posy',x:-6.3,z:-9.6},
    {k:'desk',x:5.4,z:-9.6,yaw:PI},{k:'chair',x:5.4,z:-8.7},{k:'bookcase',x:6.75,z:-6.2,yaw:PI/2,w:1.5},{k:'vestments',x:4.9,z:-5.45,w:2},{k:'thing',t:'starchart',x:3.26,z:-9.3,yaw:-PI/2,y:1.9}],
  spots:[S('pray',0,7.4,PI,'priest',RITE,{y:0.3}),S('stand',-1.6,-2.4,PI+0.5,'priest',DAY),S('sit',5.4,-8.7,PI,'priest',FEW),S('pray',-2.6,6.5,PI-0.2,'elder',DAY),S('pray',2.4,6.4,PI+0.2,'commoner',SOME),
    S('sit',-3.3,3.4,PI,'elder',SOME),S('sit',2.2,5.0,PI,'commoner',SOME),S('sit',3.6,1.8,PI,'scholar',FEW),S('sit',-2.2,0.2,PI,'pauper',SOME),S('pray',-5.2,-8.0,0,'commoner',FEW),S('sweep',4.6,-0.9,1,'servant',SWEEP),S('beg',-3.0,-12.2,0,'pauper',DAY,{out:true}),
    S('guard',-1.9,-11.7,0,'guard',WATCH,{out:true}),S('guard',1.9,-11.7,0,'guard',WATCH,{out:true})],
  lamps:[[-3.6,3.4,-1.4,1.5],[3.6,3.4,-1.4,1.5],[-3.6,3.4,6.4,1.5],[3.6,3.4,6.4,1.5],[0,2.0,7.4,1.2,1],[-2.0,2.1,-6.3,0.7,1],[2.0,2.1,-6.3,0.7,1],[-5.4,2.4,-6.8,0.8,1],[5.2,2.4,-7.6,0.9]],
  *exterior(X,lod){
    const {k}=X,st=(q=1,id=1)=>k.mat(id,{color:OLD.map(v=>v*q),seed:0.71});
    // the drum and the dome of old lead, its eye rimmed with bronze; worn steps climb the shoulders of it
    const n=lod?16:40,ring=(y,a,b)=>k.lathe([[a,0],[b,0]],n,{x:0,y,z:2.7});st(0.95);k.cyl(0,6.9,2.7,7.6,7.4,1.7,n,{caps:false});st(1.12);k.cyl(0,8.6,2.7,7.75,7.75,0.25,n,{caps:false});ring(8.6,7.4,7.75);ring(8.85,7.75,7.4);yield;
    k.mat(11,{color:[0.13,0.19,0.16],seed:0.6});k.push({x:0,y:8.8,z:2.7});k.pop();for(let i=0;i<3;i++){const r=7.5-i*0.42;k.cyl(0,8.8+i*0.42,2.7,r,r,0.42,n,{caps:false});ring(9.22+i*0.42,r,r-0.44)}k.push({x:0,y:10,z:2.7});k.lathe(Array.from({length:9},(_,i)=>{const a=i/8*Math.acos(1.3/6.6);return [6.6*Math.cos(a),3.5*Math.sin(a)]}),lod?16:40);k.pop();
    k.mat(5);k.push({x:0,y:13.35,z:2.7});k.lathe([[1.35,0],[1.5,0.05],[1.5,0.28],[1.2,0.28],[1.2,0.05]],lod?12:28);k.pop();yield;
    // buttresses like tree roots, four leaning stones older than the temple
    for(const s of [-1,1])for(const z of [-3.9,2.7,9.4]){st(0.85);const x=s*7.9;k.box(x,-0.8,z-0.7,x+s*1.1,2.6,z+0.7);k.box(x,2.6,z-0.55,x+s*0.7,4.8,z+0.55);k.box(x,4.8,z-0.4,x+s*0.35,6.4,z+0.4)}yield;
    for(const s of [-1,1]){k.push({x:s*6.2,z:-12.1,yaw:s*0.3});k.mat(12,{color:[0.25,0.235,0.2],seed:0.4});k.sphere(0,0.9,0,0.62,2.6,0.42,{seg:lod?6:12,rings:8,noise:(a,b,c)=>1+0.16*Math.sin(a*5+b*3+s)*Math.sin(c*4+b*5)});if(!lod){k.mat(18,{color:[0.8,0.72,0.55]});}k.pop()}
    // a low porch on two squat columns, a lintel cut with the sun
    X.stairs(0,-12.6,5.2,1.1,-0.45,0.08);for(const s of [-1,1]){st(1.05);k.cyl(s*1.75,0.05,-11.75,0.42,0.36,2.75,lod?8:16,{caps:false});k.box(s*1.75-0.5,2.75,-12.2,s*1.75+0.5,3.05,-11.2)}st(1.1);k.box(-2.7,3.05,-12.3,2.7,3.65,-11);st(0.9);k.box(-2.3,3.65,-12.2,2.3,4.1,-11);k.box(-1.6,4.1,-12.1,1.6,4.5,-11);sunSign(X,0,3.1,-12.4,0.42);
    portal(X,0,-11,2.2,2.8,OLD,1);if(lod)return;for(const s of [-1,1])X.lantern(s*2.9,2.5,-11.2);
    // moss and grass where the stones have opened
    const R=X.B.R;for(let i=0;i<46;i++){const a=R()*TAU,s=R()<0.5,x=s?(R()<0.5?-1:1)*(7.95+R()*0.25):(R()-0.5)*15,z=s?-10+R()*20:-11.05-R()*0.2;k.mat(10,{color:[0.05+R()*0.04,0.085+R()*0.05,0.02],seed:R()});k.sphere(x,R()*R()*3.6-0.1,z,0.28+R()*0.35,0.08+R()*0.13,0.16+0.1*Math.sin(a),{seg:7,rings:4})}
    for(let i=0;i<14;i++){const x=(R()-0.5)*14.6,z=R()<0.5?-10.9:10.6;k.mat(10,{color:[0.07,0.11,0.025],seed:R()});k.sphere(x,z<0?4.45:7.45,z,0.5+R()*0.5,0.14,0.2,{seg:7,rings:4})}yield;
  },
};

/* ---------- by the great market: slate-blue brick and white bands, a nave with aisles, a bell tower ---------- */
const BRICK=[0.17,0.235,0.32],OCHER=[0.62,0.64,0.64],PLAST=[0.42,0.48,0.56],SLATE=[0.055,0.085,0.15],SILVER=[0.80,0.88,0.98];
// all seven stand behind the altar and rise to hers in the middle, like the pipes of a flute
const PIPES=[[-3.62,2.15],[-2.68,2.6],[-1.62,3.05],[3.62,2.15],[2.68,2.6],[1.62,3.05]];
const market={
  id:'temple-market',hang:[[3.7,4.7,-11,'temple.vando']],god:'vando',name:'Temple of Vando',size:[22.4,27.6],stone:BRICK,
  blocks:[{x0:-5,x1:5,z0:-11,z1:12.2,h:9.6,roof:'gable',rise:2.6,tile:[11,SLATE]},{x0:-8.6,x1:-5,z0:-11,z1:12.2,h:4.7,roof:'flat'},{x0:5,x1:8.6,z0:-11,z1:12.2,h:4.7,roof:'flat'}],
  rooms:[
    {id:'nave',x0:-4.4,x1:4.4,z0:-10.4,z1:11.6,h:6.7,vault:3,ribs:[-7.2,-3.4,0.4,4.2,8],pier:[0.60,0.64,0.68],tint:[0.55,0.76,1.12],floor:'marble',pave:[0.40,0.46,0.54],see:'front',wall:PLAST,wmat:0,light:2.1},
    {id:'west aisle',x0:-8,x1:-5,z0:-10.4,z1:5.4,h:4.1,floor:'flag',see:'front',wall:[0.30,0.37,0.46]},
    {id:'east aisle',x0:5,x1:8,z0:-10.4,z1:5.4,h:4.1,floor:'flag',see:'front',wall:[0.30,0.37,0.46]},
    {id:'chapel of the song',x0:-8,x1:-5,z0:6,z1:11.6,h:3.8,floor:'flag',see:'front',wall:[0.13,0.19,0.34],light:2.1},
    {id:'priests',x0:5,x1:8,z0:6,z1:11.6,h:3.4,floor:'plank',see:'front',wall:[0.52,0.45,0.34]}],
  doors:[door(0,-10.7,'x',2.6,3.8,{out:[0,-1],arch:true}),...[-9.0,-5.3,-1.5,2.3].flatMap(z=>[-4.7,4.7].map(x=>door(x,z,'z',2.5,3.7,{arch:true}))),door(-6.5,5.7,'x',1.6,2.8,{arch:true}),door(4.7,9.9,'z',1.05,2.3)],
  windows:[god('vando','b',0,11.9,5.1,1.7,{glow:1.35}),...six('vando',(g,i)=>god(g,'b',PIPES[i][0],11.9,PIPES[i][1],2.2)),rose('b',0,11.9,2.2,7.0),rose('f',0,-10.7,2.2,7.0),
    ...[-7.1,-3.3,0.5].flatMap(z=>[light('vando','l',-8.3,z,2.4,1.2),light('vando','r',8.3,z,2.4,1.2)]),light('vando','l',-8.3,8.8,2.3,1.1),plain('r',8.3,8.8,1.5,1.4)],
  platforms:[{x:0,z:9.9,w:8.7,d:3.3,y:0.3,color:[0.46,0.50,0.56]}],
  furniture:{...FURN,...sacredKit('pew','starbasin','stars','votives','lamp','god','font','posy','vestments','hanging','verse','thanks','kindred')},
  items:[{k:'kindred',own:'vando',x:-7.96,z:1.0,yaw:-PI/2,y:1.45,w:2.2},{k:'starbasin',x:0,z:10.2,y:0.3,w:2.0,d:2.0},{k:'god',g:'vando',x:-3.65,z:8.95,y:0.3,yaw:-0.7,s:0.68,ph:0.8},...pews([-2.35,2.35],-5.4,5.6,1.55,2.5,{c:[0.10,0.12,0.16]}),{k:'font',x:0,z:-8.8},
    {k:'votives',x:-3.3,z:8.0,yaw:0.2,w:1.5},{k:'votives',x:3.3,z:8.0,yaw:-0.2,w:1.5},{k:'posy',x:3.0,z:11.1,y:0.3,c:[0.62,0.66,0.74]},{k:'posy',x:2.5,z:11.1,y:0.3,c:[0.24,0.34,0.70]},
    ...[-7.2,-1.5,4.2].map((z,i)=>({k:'stars',x:0,z,y:4.0,drop:5.2,w:4.6,d:4.6,n:16+i,fall:1.9})),{k:'stars',x:0,z:10.1,y:3.6,drop:5.6,w:2.4,d:2.0,n:9,fall:2.2},...[-5.2,1].flatMap(z=>[{k:'lamp',x:-6.5,z,y:2.9,drop:1.2,s:0.7},{k:'lamp',x:6.5,z,y:2.9,drop:1.2,s:0.7}]),{k:'verse',x:0,z:-10.34,yaw:PI,y:4.7,w:4.4},
    {k:'god',g:'kalon',x:-7.3,z:4.6,yaw:-0.4,s:0.40,ph:0.6},{k:'votives',x:-7.6,z:2.9,yaw:-PI/2,w:1.2},{k:'thanks',x:-7.94,z:-5.2,yaw:-PI/2,y:0},{k:'thanks',x:-7.94,z:-1.4,yaw:-PI/2,y:0},{k:'bench',x:-7.7,z:-9,yaw:-PI/2,w:1.8},{k:'votives',x:-7.6,z:-5.2,yaw:-PI/2,w:1.5},{k:'votives',x:-7.6,z:-1.4,yaw:-PI/2,w:1.4},
    {k:'god',g:'fraya',x:7.3,z:4.6,yaw:0.4,s:0.40,ph:0.6},{k:'votives',x:7.6,z:2.9,yaw:PI/2,w:1.2},{k:'votives',x:7.6,z:-5.2,yaw:PI/2,w:1.5},{k:'thanks',x:7.94,z:-1.4,yaw:PI/2,y:0},{k:'bench',x:7.7,z:-9,yaw:PI/2,w:1.8},{k:'thanks',x:7.94,z:-5.2,yaw:PI/2,y:0},{k:'thing',t:'basket',x:7.5,z:-1.9},{k:'thing',t:'basket',x:7.6,z:-0.9,s:0.8},
    {k:'starbasin',x:-6.5,z:10.2,w:1.4,d:1.4},{k:'stars',x:-6.5,z:9.6,y:2.3,drop:1.5,w:2.4,d:3.2,n:11,fall:1.1},{k:'votives',x:-7.6,z:7.0,yaw:-PI/2,w:1.1},{k:'bench',x:-5.4,z:8.4,yaw:PI/2,w:1.8},
    {k:'desk',x:6.6,z:11.0,yaw:0,w:1.4},{k:'chair',x:6.6,z:10.1,yaw:PI},{k:'vestments',x:6.5,z:6.25,yaw:PI,w:2.2},{k:'shelf',x:7.7,z:7.5,yaw:PI/2,w:1.2},{k:'chest',x:5.5,z:8.3,yaw:-PI/2}],
  spots:[S('pray',0,8.7,PI,'priest',RITE,{y:0.3}),S('stand',1.7,-8.0,0.5,'priest',DAY),S('talk',-5.9,-3.3,PI/2,'priest',DAY),S('talk',-6.9,-3.3,-PI/2,'commoner',DAY),S('sit',6.6,10.1,PI,'priest',FEW),
    S('pray',-1.4,7.4,PI,'commoner',DAY),S('pray',0.9,7.6,PI,'vendor',SOME),S('pray',-3.3,7.0,PI,'elder',DAY),S('pray',3.2,7.0,PI,'commoner',SOME),
    S('sit',-2.95,4.0,PI,'vendor',DAY),S('sit',1.75,4.0,PI,'commoner',SOME),S('sit',-1.75,2.35,PI,'commoner',SOME),S('sit',2.95,0.8,PI,'porter',DAY),S('sit',-2.35,-2.3,PI,'elder',SOME),S('sit',2.3,-5.4,PI,'commoner',SOME),
    S('pray',-6.7,-5.2,PI/2,'commoner',DAY),S('pray',6.7,-5.2,-PI/2,'vendor',SOME),S('pray',-6.7,3.6,PI-0.5,'guard',FEW),S('pray',6.6,3.7,PI+0.5,'commoner',SOME),S('pray',-6.5,9.2,PI,'commoner',SOME),S('sweep',6.4,-8.2,1,'servant',SWEEP),
    S('hawk',4.4,-12.6,0,'vendor',[0.8,0.2,0,0.4,1,0.9],{out:true}),S('beg',-4.6,-12.0,0,'pauper',DAY,{out:true}),S('guard',-2.2,-12.1,0,'guard',WATCH,{out:true}),S('guard',2.2,-12.1,0,'guard',WATCH,{out:true})],
  lamps:[[0,4.4,-7.2,1.8],[0,4.4,-1.5,1.8],[0,4.4,4.2,1.9],[0,2.2,8.7,1.4,1],[-6.5,2.8,-5.2,1.0],[6.5,2.8,-5.2,1.0],[-6.5,2.8,1,1.0],[6.5,2.8,1,1.0],[-6.8,1.9,8.4,0.9,1],[6.5,2.7,9,0.9]],
  *exterior(X,lod){
    const {k}=X,br=(q=1)=>k.mat(1,{color:BRICK.map(v=>v*q),seed:0.31}),oc=(q=1)=>k.mat(1,{color:OCHER.map(v=>v*q),seed:0.5});
    // bands of ocher stone round everything
    for(const y of [1.6,3.4]){oc();for(const s of [-1,1])k.box(s*8.6,y,-11.04,s*8.66,y+0.3,12.24);k.box(-8.64,y,-11.06,-2.2,y+0.3,-11);k.box(2.2,y,-11.06,8.64,y+0.3,-11)}oc();for(const y of [5.5,8.8]){for(const s of [-1,1])k.box(s*5,y,-11.07,s*5.06,y+0.3,12.27);for(const z of [-11.07,12.2])k.box(-5,y,z,5,y+0.3,z+0.07)}yield;
    // the stepped gable with little arches, and the door in its stripes
    for(let i=0;i<5;i++){br(1.02);const w=5.2-i*1.06;k.box(-w,9.6+i*0.62,-11.25,w,10.22+i*0.62,-10.7);oc(1.1);k.box(-w-0.1,10.16+i*0.62,-11.32,w+0.1,10.26+i*0.62,-10.65)}
    if(!lod){for(let i=0;i<9;i++){oc(1.1);X.arch(-4+i,6.55,-11.02,0.8,0.36)}}yield;portal(X,0,-11,2.6,3.8,OCHER,1);X.stairs(0,-12.0,5.6,1.3,-0.5,0.1);
    // the bell tower at the corner, striped, open at the top under a tile cap
    const x=9.65,z=-9.4,h=17;for(let y=-0.8,i=0;y<h;y+=1.3,i++){i%3===2?oc():br();k.box(x-1.35,y,z-1.35,x+1.35,Math.min(h,y+1.3),z+1.35)}yield;
    if(!lod){k.mat(15,{color:[0.012,0.01,0.01]});for(const y of [4,8,12]){k.box(x-0.25,y,z-1.38,x+0.25,y+1.4,z-1.3);k.box(x-1.38,y,z-0.25,x-1.3,y+1.4,z+0.25)}}
    oc(1.1);k.box(x-1.55,h,z-1.55,x+1.55,h+0.3,z+1.55);br();for(const a of [-1,1])for(const b of [-1,1])k.box(x+a*1.1-0.24,h+0.3,z+b*1.1-0.24,x+a*1.1+0.24,h+3,z+b*1.1+0.24);oc(1.1);k.box(x-1.5,h+3,z-1.5,x+1.5,h+3.3,z+1.5);if(!lod){k.mat(13,{color:[0.45,0.30,0.12]});k.lathe([[0.75,0],[0.7,0.12],[0.5,0.7],[0.36,1.1],[0.001,1.25]],16,{x,y:h+1.2,z})}
    hip(X,x-1.4,x+1.4,z-1.4,z+1.4,h+3.35,2.4,SLATE);sunSign(X,x,h+5.6,z,0.5);yield;
    // candle sellers' awning, garlands of drying flowers, tiled lean-to roofs over the aisles
    k.mat(11,{color:SLATE,seed:0.5});for(const s of [-1,1]){const a=[s*9,4.95,-11.2],b=[s*9,4.95,12.4],c=[s*5,6.7,12.4],d=[s*5,6.7,-11.2];s>0?k.quad(b,a,d,c):k.quad(a,b,c,d);br();const P=[[s*8.6,4.7,-11],[s*5,4.7,-11],[s*5,6.6,-11]];s>0?k.tri(P[0],P[1],P[2]):k.tri(P[1],P[0],P[2]);const Q=P.map(p=>[p[0],p[1],12.2]);s>0?k.tri(Q[1],Q[0],Q[2]):k.tri(Q[0],Q[1],Q[2]);k.mat(11,{color:SLATE,seed:0.5})}
    awning(X,5.4,-11.05,3,3.1,1.5,[0.10,0.20,0.46],[0.58,0.60,0.60]);if(!lod){X.B.wood([0.2,0.11,0.05]).at(5.4,0,-11.9,2.4,0.8,0.6);for(let i=0;i<14;i++){X.B.paint([0.72,0.64,0.46]).cyl(4.4+i*0.155,0.8,-11.95+(i&1)*0.18,0.03,0.03,0.2+0.1*(i%3),6)}for(const s of [-1.75,1.75])X.lantern(s,3.0,-11.25)}
    sunSign(X,0,12.6,-11,0.6);yield;
  },
};

/* ---------- the south quarter: small, mended, always warm ---------- */
const LIME=[0.68,0.63,0.52];
const south={
  id:'temple-south',hang:[[2.7,4.1,-8,'temple.ari',{w:0.95}]],god:'ari',name:'Temple of Ari',size:[19,20.6],stone:LIME,mat:0,
  blocks:[{x0:-4.2,x1:4.2,z0:-8,z1:7.9,h:5.4,roof:'gable',rise:2.7},{x0:4.2,x1:8.3,z0:-1.4,z1:7.9,h:3.5,roof:'flat'},{x0:-8.3,x1:-4.2,z0:0.8,z1:7.9,h:3.5,roof:'flat'}],
  rooms:[
    {id:'nave',x0:-3.6,x1:3.6,z0:-7.4,z1:7.3,h:4.4,vault:2.1,ribs:[-4.9,-2.2,0.6,4.3],pier:[0.50,0.45,0.35],tint:[0.78,1.0,0.80],verse:false,floor:'plank',see:'front',wall:[0.66,0.60,0.48],wmat:0,still:true},
    {id:'garden room',x0:4.2,x1:7.7,z0:-0.8,z1:2.9,h:2.9,floor:'flag',see:'front',wall:[0.42,0.52,0.40]},
    {id:'priests',x0:4.2,x1:7.7,z0:3.5,z1:7.3,h:2.8,floor:'plank',see:'front',wall:[0.60,0.50,0.34]},
    {id:'table room',x0:-7.7,x1:-4.2,z0:1.4,z1:7.3,h:2.9,floor:'flag',see:'front',wall:[0.62,0.53,0.38]}],
  doors:[door(0,-7.7,'x',1.7,2.7,{out:[0,-1],arch:true}),door(3.9,1.1,'z',1.9,2.6,{arch:true}),door(3.9,5.9,'z',1,2.1),door(-3.9,3.2,'z',1.3,2.3,{arch:true}),door(-6,1.1,'x',1.1,2.2,{out:[0,-1]})],
  windows:[god('ari','b',0,7.6,3.45,0.98,{glow:1.35}),...six('ari',(g,i)=>i%3===2?god(g,'b',i<3?-2.6:2.6,7.6,2.2,1.5):god(g,i<3?'l':'r',i<3?-3.9:3.9,i%3?-3.55:-6.15,2.35,1.3)),light('ari','l',-3.9,-0.8,2.6,1.15),rose('b',0,7.6,1.5,4.5),plain('r',8,1.2,1.3,1.1),plain('r',8,5.4,1.1,1.2),plain('l',-8,3,1.2,1.1),plain('l',-8,5.7,1.2,1.1)],
  platforms:[{x:0,z:6.1,w:5.6,d:2.3,y:0.16,id:4,color:[0.22,0.13,0.06]}],
  furniture:{...FURN,...sacredKit('pew','greenaltar','tub','starbasin','votives','lamp','god','posy','vestments','hanging','thanks','soup','kindred')},
  items:[{k:'greenaltar',x:0,z:6.2,y:0.16,w:2.2,d:1,m:[0.58,0.52,0.40]},{k:'god',g:'ari',x:-1.75,z:6.4,y:0.16,yaw:-0.3,s:0.52,ph:0.6,m:[0.62,0.56,0.45]},...pews([-1.95,1.95],-4.4,3.0,1.48,2.2,{c:[0.24,0.14,0.065]}),{k:'tub',x:2.5,z:6.5,y:0.16,s:0.8},{k:'tub',x:3.1,z:0.0,s:0.72},{k:'tub',x:-3.1,z:-7.0,s:0.72},{k:'posy',x:1.75,z:6.9,y:0.16},{k:'posy',x:-3.3,z:5.0},
    {k:'votives',x:2.7,z:5.0,yaw:-0.4,w:1.0},{k:'lectern',x:-1.75,z:4.65,yaw:0.4},{k:'thanks',x:-3.54,z:5.6,yaw:-PI/2,y:0},{k:'thanks',x:3.54,z:-1.6,yaw:PI/2,y:0},{k:'kindred',own:'ari',x:2.3,z:-7.36,yaw:PI,y:1.4,w:2.1,m:[0.62,0.56,0.45]},{k:'rug',x:0,z:-0.8,w:0.9,d:7,c:[0.14,0.09,0.20]},
    {k:'lamp',x:0,z:-4.9,y:3.2,drop:3.1,s:0.85},{k:'lamp',x:0,z:0.6,y:3.2,drop:3.1,s:0.85},{k:'lamp',x:0,z:4.3,y:3.2,drop:3.1,s:0.85},{k:'bucket',x:3.1,z:-7.0},{k:'thing',t:'broom',x:2.6,z:-7.2,y:0},
    {k:'starbasin',x:6.9,z:1.3,w:1.0,d:1.0,bare:true},{k:'tub',x:7.2,z:2.45,s:0.75,c:[0.60,0.10,0.16]},{k:'tub',x:7.2,z:-0.3,s:0.8},{k:'votives',x:5.3,z:2.6,yaw:0,w:1.0},{k:'thanks',x:6.2,z:-0.74,yaw:PI,y:0},{k:'bench',x:5.6,z:-0.5,yaw:PI,w:1.6},{k:'posy',x:6.4,z:2.6},
    {k:'cot',x:7.1,z:6.1,yaw:PI},{k:'desk',x:5.3,z:3.95,yaw:PI,w:1.3},{k:'stool',x:5.3,z:4.8},{k:'vestments',x:5.6,z:7.1,w:1.3},
    {k:'soup',x:-6.4,z:4.4,yaw:PI/2,w:2.6},{k:'bench',x:-7.25,z:4.4,yaw:-PI/2,w:2.4},{k:'bench',x:-5.5,z:4.7,yaw:PI/2,w:1.8},{k:'hearth',x:-6,z:6.85,w:1.7},{k:'shelf',x:-7.4,z:1.9,yaw:-PI/2,w:0.9},{k:'barrel',x:-4.7,z:6.8}],
  spots:[S('pray',0,5.2,PI,'priest',RITE,{y:0.16}),S('stand',-4.9,6.0,PI/2,'priest',DAY),S('sit',5.3,4.8,PI,'priest',FEW),S('pray',-1.0,4.3,PI,'pauper',DAY),S('pray',1.2,4.3,PI,'elder',SOME),
    S('sit',-1.5,3.0,PI,'commoner',DAY),S('sit',2.3,1.52,PI,'elder',DAY),S('sit',-2.3,0.04,PI,'pauper',SOME),S('sit',1.4,-1.44,PI,'commoner',SOME),S('sit',-1.4,-2.92,PI,'porter',SOME),S('pray',5.7,1.4,-PI/2,'commoner',DAY),
    S('sit',-7.25,3.7,-PI/2,'pauper',DAY),S('sit',-7.25,5.0,-PI/2,'pauper',DAY),S('sit',-5.5,4.7,PI/2,'elder',SOME),S('sweep',0.9,-6.4,2,'commoner',[0.6,0.8,0,0.2,0.4,0.6]),S('talk',-1.6,-9.2,-PI/2,'commoner',DAY,{out:true}),S('talk',-0.6,-9.2,PI/2,'elder',DAY,{out:true}),S('guard',1.5,-8.8,0,'guard',[0.2,1,1,0.3,0,0],{out:true})],
  lamps:[[0,3.2,-4.9,1.3],[0,3.2,0.6,1.3],[0,3.2,4.3,1.4],[1.6,1.6,4.7,0.8,1],[5.9,1.7,1.9,0.9,1],[5.8,2.3,5.2,0.8],[-6,0.7,6.5,1.4,1],[-6.2,2.3,3.2,0.7]],
  *exterior(X,lod){
    const {k,B}=X,lime=(q=1)=>k.mat(0,{color:LIME.map(v=>v*q),seed:0.23});
    hip(X,4.2,8.3,-1.4,7.9,3.95,1.1,TILE,0.35);hip(X,-8.3,-4.2,0.8,7.9,3.95,1.1,TILE,0.35);
    // a bell in the gable, a painted sun over the door, blue round it
    lime(1.05);for(const s of [-1,1])k.box(s*0.75-0.22,7.7,-8.2,s*0.75+0.22,9.6,-7.7);k.box(-0.97,9.6,-8.25,0.97,9.95,-7.65);k.mat(3,{color:TILE,seed:0.5});k.quad([1.2,9.95,-8.4],[-1.2,9.95,-8.4],[-1.2,10.5,-7.95],[1.2,10.5,-7.95]);k.quad([-1.2,9.95,-7.5],[1.2,9.95,-7.5],[1.2,10.5,-7.95],[-1.2,10.5,-7.95]);
    if(lod<2){k.mat(13,{color:[0.40,0.27,0.11]});k.lathe([[0.42,0],[0.38,0.08],[0.28,0.4],[0.2,0.62],[0.001,0.7]],lod?8:14,{x:0,y:8.5,z:-7.95})}sunSign(X,0,10.1,-7.95,0.36);yield;
    if(lod>1)return;k.mat(15,{color:[0.05,0.13,0.28]});
    // the blue door: two leaves folded back, or from afar just the color of it
    if(!lod)for(const s of [-1,1]){k.box(s*0.93-0.035,0.05,-8.98,s*0.93+0.035,2.3,-8.12);k.mat(13,{color:[0.12,0.11,0.10]});for(const y of [0.5,1.75])k.box(s*0.93-0.045,y,-8.95,s*0.93+0.045,y+0.07,-8.14);k.mat(15,{color:[0.05,0.13,0.28]})}
    else k.poly([[1.35,0,-8.02],[-1.35,0,-8.02],...Array.from({length:13},(_,i)=>{const a=PI-i/12*PI;return [Math.cos(a)*1.35,1.9+Math.sin(a)*1.3,-8.02]})],[0,0,-1]);portal(X,0,-8.02,1.7,2.7,[0.62,0.56,0.44],1);sunSign(X,0,3.0,-8.1,0.42);
    // a mended buttress or two, timber braces, benches, pots and climbing roses
    for(const s of [-1,1])for(const z of [-7.6,-4.85,-2.15]){lime(0.9);k.box(s*4.2,-0.8,z-0.3,s*4.95,2.6,z+0.3);k.quad(...(s>0?[[4.95,2.6,z+0.3],[4.95,2.6,z-0.3],[4.2,3.8,z-0.3],[4.2,3.8,z+0.3]]:[[-4.95,2.6,z-0.3],[-4.95,2.6,z+0.3],[-4.2,3.8,z+0.3],[-4.2,3.8,z-0.3]]))}yield;
    if(lod)return;vine(X,-3.0,-8.05,1.8,4.6,[0.55,0.05,0.10],90);yield;vine(X,3.1,-8.05,1.6,3.8,[0.60,0.35,0.05],70);yield;vine(X,6.4,-1.45,2.4,2.8,[0.50,0.12,0.40],60);
    for(const [x,z] of [[-2.3,-8.6],[2.3,-8.6],[-4.8,0.4],[5.4,-1.9]]){B.m(15,[0.32,0.12,0.06]).turned(x,-0.15,z,[[0.16,0],[0.26,0.34],[0.24,0.38],[0.2,0.34]],12);for(let i=0;i<9;i++){B.m(10,[0.05,0.10,0.025]).ball(x+(B.R()-0.5)*0.4,0.35+B.R()*0.25,z+(B.R()-0.5)*0.4,0.13,0.1,0.13,6,4);B.paint([[0.6,0.06,0.08],[0.65,0.42,0.05],[0.6,0.5,0.55]][i%3]).ball(x+(B.R()-0.5)*0.45,0.5+B.R()*0.2,z+(B.R()-0.5)*0.45,0.05,0.045,0.05,6,4)}}
    X.lantern(-1.3,2.5,-8.3);yield;
  },
};
export default [old,market,noble,south,kalon,tomah,fraya];
