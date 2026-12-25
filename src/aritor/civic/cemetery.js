// The burial ground: a walled green on the city's rim. A gate and an avenue of cypresses, the graves old and new, the families' tombs of stone,
// a chapel with the room where the dead lie until all their kin can come, and the keeper's hut. Lamps burn on the graves by night.
// The names are the city's own (people/book.js), and nobody's from a story.
import {kit,cone} from '../../assets/aritor-civic-kit.js';
import {sacredKit,sunSign} from '../../assets/aritor-temple-kit.js';
import {graveKit,cypress} from '../../assets/aritor-grave-kit.js';
import {FIRST_A,FIRST_B,SURNAMES,BANNED_NAMES} from '../people/book.js';
import {mulberry32} from '../../lib/rng.js';
const PI=Math.PI,R=mulberry32(4177),pick=l=>l[R()*l.length|0],banned=new Set(BANNED_NAMES),LIME=[0.55,0.49,0.37],WARM=[0.60,0.52,0.39];
const family=()=>pick(SURNAMES),name=(last=family())=>{for(;;){const f=pick(FIRST_A)+pick(FIRST_B);if(!banned.has(f.toLowerCase()))return f+' '+last}};
const door=(x,z,axis,w,h,o)=>({x,z,axis,w,h,t:0.6,...o});
const pane=(side,x,z,h,sill,o)=>({pane:o?.cool?'plain2':'plain',x,z,axis:side==='l'||side==='r'?'z':'x',w:h*0.42,sill,head:sill+h,t:0.6,out:{l:[-1,0],r:[1,0],b:[0,1],f:[0,-1]}[side],...o});
const S=(act,x,z,yaw,who,chance,o)=>({act,x,z,yaw,who,chance,...o}),black=body=>({dull:1,...(body?{body}:{})});

/* ---------- the graves: rows by age, each row a little crooked ---------- */
const graves=[],row=(x0,x1,z,step,make)=>{for(let x=x0;x<=x1+0.01;x+=step)graves.push({out:true,z:z+(R()-0.5)*0.22,yaw:(R()-0.5)*0.10,x:x+(R()-0.5)*0.2,...make()})};
const stone=(...f)=>()=>({k:'headstone',form:pick(f),name:name()}),worn=()=>R()<0.75?{k:'headstone',form:'worn',yaw:(R()-0.5)*0.3}:{k:'ledger',c:[0.27,0.255,0.21]};
// the oldest, far back on the left: sunk, leaning, their names gone
for(const z of [-0.5,2.8,6.1,9.2])row(-22.6,-9,z,2.05+(z>6?0.25:0),worn);
// the middle years
row(-14.6,-6.2,-18,1.65,stone('round','gable','tall'));row(-14.6,-6.2,-14.8,1.65,stone('round','sun','gable'));row(-22.4,-6.2,-10.6,1.75,()=>R()<0.2?{k:'ledger',name:name()}:stone('round','tall','sun')());row(-22.4,-6.2,-7.2,1.8,()=>R()<0.16?{k:'chesttomb',name:name()}:stone('gable','round','round')());
// this year's, on the right, and the plain boards of the poor by the wall
row(5.8,15.4,-18,1.6,stone('sun','round','gable'));row(5.8,15.4,-14.7,1.6,stone('sun','tall','gable'));row(5.8,13.6,-11.2,1.55,()=>({k:'marker',name:name()}));row(5.8,11.6,-7.8,1.55,()=>({k:'marker',name:name(),fresh:R()<0.5}));
row(6.6,15.4,0.2,1.8,stone('round','sun','tall'));row(6.6,15.4,3.6,1.8,stone('gable','round','sun'));
const tomb=(x,z,yaw,o)=>({k:'familytomb',x,z,yaw,out:true,name:family().toUpperCase(),...o});
const TREES=[[-3.6,-17.5],[3.6,-17.5],[-3.6,-12.6],[3.6,-12.6],[-3.6,-7.7],[3.6,-7.7],[-3.6,-1.6],[3.6,-1.6],[-8.4,12.6],[-8.6,17],[17.6,10.2],[-15.4,18.6]].map(([x,z],i)=>({k:'cypress',x,z,out:true,hh:6.2+((i*0.37)%1)*2.2}));

export default {
  id:'cemetery',name:'Cemetery',size:[51,43],stone:LIME,mat:1,yard:true,
  blocks:[
    {x0:-4.6,x1:4.6,z0:6,z1:21,h:5.0,roof:'gable',rise:3,tile:[3,[0.26,0.09,0.045]]},{x0:4.6,x1:8,z0:12.4,z1:21,h:3.1,roof:'flat'},
    {x0:-24.2,x1:-17,z0:-20,z1:-14,h:2.9,roof:'gable',rise:1.7,tile:[3,[0.27,0.10,0.05]]},
    {x0:-24,x1:-18,z0:11.4,z1:19.9,h:3.0,roof:'gable',rise:1.1,tile:[1,[0.23,0.215,0.17]]}],
  rooms:[
    {id:'chapel',x0:-4,x1:4,z0:6.6,z1:14,h:4.2,vault:2.4,ribs:[9,11.5],verse:false,bare:{mat:0,color:[0.58,0.52,0.40]},floor:'flag',see:'front',wall:WARM},
    {id:'resting room',x0:-4,x1:4,z0:14.6,z1:20.4,h:3.4,floor:'flag',see:'none',wall:[0.42,0.40,0.36]},
    {id:'store',x0:5.0,x1:7.4,z0:13,z1:20.3,h:2.6,floor:'flag',see:'none',light:2.5,wall:[0.36,0.31,0.23]},
    {id:'keeper',x0:-23.6,x1:-17.6,z0:-19.4,z1:-14.6,h:2.5,floor:'plank',see:'front',wall:[0.52,0.43,0.29]},
    {id:'old tomb',x0:-23.4,x1:-18.6,z0:17.4,z1:19.4,h:2.5,floor:'flag',see:'all',wall:[0.27,0.25,0.20],wmat:1},
    {id:'old tomb within',x0:-23.4,x1:-18.6,z0:12,z1:16.8,h:2.5,floor:'flag',see:'none',light:2.5,wall:[0.22,0.20,0.16],wmat:1}],
  doors:[door(0,6.3,'x',1.8,3,{out:[0,-1],arch:true}),door(2.9,14.3,'x',1.1,2.3),door(4.5,19.3,'z',0.9,2.0,{t:1.0}),door(-17.3,-17,'z',1.2,2.2,{out:[1,0]}),door(-21.4,19.65,'x',1.1,2.0,{t:0.5,out:[0,1]}),door(-19.3,17.1,'x',0.95,2.0)],
  windows:[...[8,10.3,12.6].flatMap(z=>[pane('l',-4.3,z,2.6,1.4),pane('r',4.3,z,2.6,1.4,{cool:true})].filter(w=>w.x<0||z<12)),{pane:'eloyan',x:0,z:6.3,axis:'x',w:1.7,sill:3.7,head:5.4,t:0.6,out:[0,-1]},
    {x:-17.3,z:-15.6,axis:'z',w:0.8,sill:1.1,head:2,t:0.6,out:[1,0]},{x:-20.5,z:-19.7,axis:'x',w:0.9,sill:1.1,head:2,t:0.6,out:[0,-1]}],
  // the two ways down
  holes:[{x0:5.2,x1:6.8,z0:13.7,z1:17.2},{x0:-23.2,x1:-21.7,z0:12,z1:15.5}],
  walls:[{x0:-25,z0:-21,x1:-2.4,z1:-21,h:2.5},{x0:2.4,z0:-21,x1:25,z1:-21,h:2.5},{x0:-25,z0:-21,x1:-25,z1:21.2,h:2.5},{x0:25,z0:-21,x1:25,z1:21.2,h:2.5},{x0:-25,z0:21.2,x1:25,z1:21.2,h:2.5}],
  furniture:{...kit('thing','bookcase','bed','washstand','rug','bookcase','crates'),...sacredKit('pew','highaltar','votives','lamp','posy','marblebench','vestments','hanging'),
    ...graveKit('headstone','ledger','marker','chesttomb','brokencolumn','obelisk','familytomb','opengrave','gravelamp','candlebed','cypress','way','gravel','bier','keepjars','boards'),
    // the low curb round a floor that is not there
    partwall:{size:[3.9,0.3,2.5],draw:(B,it)=>B.m(1,[0.22,0.20,0.16]).at(0,0,0,it.L,2.5,it.D)},
    curb:{size:[1,0.2,0.62],draw:(B,it)=>B.m(1,[0.20,0.18,0.14]).at(0,0,0,it.L,0.6,it.D)}},
  items:[
    // the avenue and the cross path
    {k:'gravel',x:0,z:-7.6,w:4.2,d:26,out:true},{k:'gravel',x:-13.8,z:-3.8,w:20,d:2.0,out:true},{k:'gravel',x:12.3,z:-3.9,w:20,d:2.2,out:true},{k:'way',x:0,z:-7.6,w:2.6,d:25.6,out:true},
    {k:'candlebed',x:-2.9,z:3.6,out:true},{k:'marblebench',x:3.4,z:-4.4,yaw:PI/2,w:1.8,out:true},{k:'marblebench',x:-3.4,z:-10.2,yaw:-PI/2,w:1.8,out:true},{k:'marblebench',x:-3.4,z:-15,yaw:-PI/2,w:1.8,out:true},{k:'marblebench',x:17.6,z:-5.9,yaw:PI,w:1.8,out:true},
    ...TREES,...graves,
    tomb(22.4,-15.8,PI/2,{c:[0.40,0.37,0.31],m:1,tile:true}),tomb(22.4,-10.7,PI/2),tomb(22.4,-0.1,PI/2,{c:[0.36,0.28,0.17],m:1}),tomb(22.4,5,PI/2,{c:[0.50,0.46,0.39],tile:true}),
    tomb(12.2,18.6,0,{c:[0.42,0.39,0.33],m:1}),tomb(17.2,18.8,0,{c:[0.60,0.56,0.50]}),tomb(22.2,17.6,0.0,{c:[0.35,0.31,0.24],m:1,tile:true}),
    {k:'obelisk',x:18.6,z:-15.6,yaw:PI/2,out:true,name:name()},{k:'brokencolumn',x:18.5,z:-10.7,yaw:PI/2,out:true,name:name()},{k:'obelisk',x:14.8,z:9.4,out:true,name:name(),c:[0.62,0.59,0.53]},{k:'brokencolumn',x:11,z:9.6,out:true,name:name()},{k:'chesttomb',x:19.2,z:3,out:true,name:name()},{k:'chesttomb',x:19.0,z:11.4,out:true,name:name(),c:[0.60,0.56,0.50]},
    {k:'opengrave',x:14,z:-7.6,out:true},{k:'crates',x:-16.2,z:-15.2,yaw:-PI/2,out:true},{k:'barrel',x:-16.5,z:-18.6,out:true},{k:'thing',t:'broom',x:-16.8,z:-18.0,yaw:-PI/2,out:true},
    // the chapel
    {k:'highaltar',x:-0.4,z:12.9,w:2.2,d:1.0,sun:0.5},{k:'pew',x:-2.3,z:8.4,yaw:PI,w:2.2},{k:'pew',x:2.3,z:8.4,yaw:PI,w:2.2},{k:'pew',x:-2.3,z:10.2,yaw:PI,w:2.2},{k:'pew',x:2.3,z:10.2,yaw:PI,w:2.2},{k:'rug',x:0,z:9.6,w:1.3,d:5.2,c:[0.10,0.05,0.14]},
    {k:'votives',x:-3.5,z:12.2,yaw:-PI/2},{k:'posy',x:-2.0,z:13.2},{k:'posy',x:1.2,z:13.2},{k:'lamp',x:0,z:9.4,y:3.6,drop:2.6,s:0.9},{k:'candles',x:-3.4,z:13.5},
    // the dead who wait for their kin, a candle at every head
    {k:'bier',x:-3.2,z:17.0},{k:'bier',x:-1.5,z:17.0},{k:'bier',x:0.2,z:17.0,empty:true},{k:'candles',x:-3.2,z:20.1},{k:'candles',x:-1.4,z:20.1},{k:'keepjars',x:1.6,z:20.1,w:1.7},{k:'hanging',x:-1.5,z:20.36,w:3.4,y:0},{k:'chair',x:-2.4,z:15.2,yaw:PI},{k:'chair',x:2.4,z:16.4,yaw:PI/2},{k:'lamp',x:-1,z:17.4,y:2.7,drop:0.7,s:0.7},{k:'thing',t:'basin',x:3.6,z:15.4,y:0},
    // the store: spades, boards, and what the boards stand before
    {k:'boards',x:5.72,z:17.95,w:1.44,yaw:PI},{k:'thing',t:'bucket',x:7.2,z:20.0},{k:'thing',t:'ropecoil',x:5.4,z:20.0},{k:'thing',t:'broom',x:6.6,z:20.1},{k:'lamp',x:6.2,z:19.0,y:2.5,drop:0.5,s:0.5},{k:'curb',x:5.1,z:15.4,w:3.6,yaw:PI/2},{k:'curb',x:6.9,z:15.45,w:3.5,yaw:PI/2},{k:'curb',x:6,z:13.6,w:1.8},
    // the keeper's
    {k:'bed',x:-22.9,z:-15.8,yaw:0},{k:'hearth',x:-20.4,z:-15.05,w:1.8},{k:'table',x:-21,z:-18.4,w:1.6},{k:'stool',x:-21.2,z:-17.5,yaw:0},{k:'stool',x:-19.7,z:-18.4,yaw:PI/2},{k:'chest',x:-18.3,z:-19,yaw:PI,w:0.9},{k:'thing',t:'coat',x:-23.5,z:-18.4,y:1.6,yaw:-PI/2},
    // the old tomb: two stone chests, one behind the other's wall
    {k:'chesttomb',x:-19.4,z:14.4,c:[0.24,0.22,0.17]},{k:'candles',x:-18.9,z:16.2},{k:'partwall',x:-21.45,z:13.95,w:3.9,yaw:PI/2},{k:'curb',x:-22.45,z:11.98,w:1.6}],
  spots:[
    S('sweep',1.2,-11,0.6,'keeper',[0.4,0.2,0,0,0.7,0.9]),S('stand',12.4,-8.8,2.4,'porter',[0,0,0,0,0.7,0.5],{out:true,as:black()}),
    ...[[S,'pray',-9.6,-9.2,PI,'townswoman'],[S,'stand',-10.5,-9.3,PI,'townsman'],[S,'pray',9.0,-16.5,PI,'elder'],[S,'pray',10.6,-13.0,PI,'townswoman'],[S,'stand',19.6,-0.1,-PI/2,'noble'],[S,'stand',19.5,0.9,-PI/2,'noble'],[S,'pray',7.2,-9.6,PI,'pauper'],[S,'pray',-1.6,2.8,PI,'townswoman'],[S,'stand',12.2,15.4,PI,'townsman']]
      .map(([f,a,x,z,y,w],i)=>f(a,x,z,y,w,[0.8,0.5,i===7?0.5:0.12,0.3,0.6,0.8],{out:true,as:black()})),
    S('sit',-3.4,-10.6,-PI/2,'elder',[0.7,0.3,0,0,0.6,0.8],{out:true,as:black()}),S('talk',0.9,-4.6,PI/2,'townsman',[0.5,0.2,0,0,0.4,0.6],{out:true}),S('talk',-0.3,-4.6,-PI/2,'townswoman',[0.5,0.2,0,0,0.4,0.6],{out:true}),
    S('stand',1.3,12.3,0,'priest',[1,0.8,0,1,0.8,0.8]),S('sit',-2.6,8.4,PI,'townswoman',[0.7,0.5,0,1,0.5,0.6],{as:black()}),S('sit',2.6,10.2,PI,'townsman',[0.7,0.4,0,1,0.4,0.6],{as:black()}),S('pray',-2.4,12.2,-PI/2,'elder',[0.6,0.6,0.2,1,0.3,0.4]),
    S('sit',-2.4,15.2,PI,'townswoman',[0.8,1,0.9,0.7,0.6,0.7],{as:black()}),S('stand',1.4,17.6,PI/2,'priest',[0.4,0.6,0.3,0.3,0.4,0.4]),
    S('sit',-21.2,-17.5,0,'keeper',[0.4,1,0.2,1,0.2,0]),S('lie',-22.9,-15.8,0,'keeper',[0,0,0.9,0,0,0])].map(q=>q.x===1.2&&q.act==='sweep'?{...q,out:true}:q),
  yardlamps:[[-2.4,2.7,-22,1.2],[2.4,2.7,-22,1.2],[-1.5,2.7,5.5,1.3],[1.5,2.7,5.5,1.3],[-2.9,1.3,3.6,1.1],[20.4,1.6,-10.7,0.7],[20.4,1.6,2.4,0.7],[-9.5,1.0,-9.5,0.6],[-9,1.0,2,0.6],[9,1.0,-13,0.6]],
  lamps:[[6.2,1.7,19,0.9],[-18.9,1.2,16.0,0.7,1],[0,3.6,9.4,1.5,1],[-2.4,1.4,13,0.7,1],[-2.3,1.2,19.9,1.2,1],[-1,2.7,17.4,0.8,1],[-20.4,0.7,-15.3,1.1,1],[-21,1.1,-18.4,0.5,1]],
  *exterior(X,lod){
    const {k,B,stone}=X;
    // the gate: two piers, an arch, the sun over it; leaves of iron stand open
    stone(1.05);for(const s of [-1,1]){k.box(s*2.4-0.6,-0.8,-21.6,s*2.4+0.6,3.6,-20.4);stone(1.2);k.box(s*2.4-0.72,3.6,-21.72,s*2.4+0.72,3.85,-20.28);cone(X,s*2.4,-21,0.55,3.85,0.7,LIME.map(v=>v*0.8));stone(1.05)}
    if(lod<2){X.arch(0,4.4,-21,3.9,0.9);sunSign(X,0,4.42,-21.05,0.42);
      if(!lod)for(const s of [-1,1]){k.push({x:s*1.78,z:-20.4,yaw:-s*1.45});X.bars(s>0?-1.7:0,s>0?0:1.7,0.1,2.5,0,0.15);k.pop();X.lantern(s*2.4,2.6,-21.72)}}
    // the chapel: buttresses, and an open bellcote on the ridge
    for(const z of [6.9,11.5,16,20.2]){X.buttress?.(-4.6,z,0,3.6,0.7)}
    stone(1.1);for(const s of [-1,1])k.box(s*0.62-0.2,7.4,6.0,s*0.62+0.2,9.4,6.6);k.box(-0.95,9.4,5.9,0.95,9.62,6.7);cone(X,0,6.3,0.85,9.62,0.75,[0.26,0.09,0.045]);if(!lod){B.m(5,[0.30,0.20,0.09]).turned(0,8.35,6.3,[[0.3,0],[0.27,0.1],[0.19,0.4],[0.1,0.55],[0.001,0.58]],14);B.wood([0.11,0.062,0.03]).box(-0.62,8.9,6.24,0.62,9.0,6.36)}
    if(!lod){X.chimney(-20.4,-14.4,5.4);X.lantern(-1.5,2.8,5.8);X.lantern(1.5,2.8,5.8);sunSign(X,0,6.6,5.96,0.5);return}
    X.chimney(-20.4,-14.4,5.4);yield;
    // from afar: spires, stones and tombs as plain shapes
    const Q=mulberry32(5);for(const it of TREES){k.push({x:it.x,z:it.z});yield*cypress(k,Q,it.hh,1);k.pop()}
    const T=b=>{k.push({x:b.x,z:b.z,yaw:b.yaw||0});k.mat(b.m??2,{color:b.c||[0.62,0.59,0.53]});k.box(-1.75,-0.3,-1.6,1.75,3.0,1.9);k.mat(b.tile?3:11,{color:b.tile?[0.28,0.08,0.04]:[0.13,0.17,0.16]});k.gable?.(-1.98,-2,1.98,2.1,3.0,0.95);k.pop()};
    for(const it of this.items)if(it.k==='familytomb')T(it);yield;
    if(lod<2)for(const it of graves){const w=it.k==='ledger'||it.k==='chesttomb';k.mat(it.k==='marker'?4:1,{color:it.k==='marker'?[0.24,0.17,0.1]:[0.36,0.335,0.28]});k.push({x:it.x,z:it.z,yaw:it.yaw});w?k.box(-0.5,-0.1,-1,0.5,it.k==='ledger'?0.24:0.88,1):k.box(-0.33,-0.1,-0.07,0.33,0.85,0.07);k.pop()}
  },
};
