// The temple of Fraya, who grants freedom, at the edge of the Slum Quarter near the slave quarters (docs/aritor.md "Temples"): half garden, half
// house. A court under the sky with olive trees, vines and doves, a loggia of three arches with no doors in them, and behind it a light hall
// painted like the sky. The cages stand open.
import {vine} from '../../assets/aritor-civic-kit.js';
import {sacredKit,sunSign,dove} from '../../assets/aritor-temple-kit.js';
import {PI,TAU,DAY,SOME,FEW,RITE,SWEEP,FURN,god,six,light,rose,door,S} from './temple-parts.js';
const SAND=[0.66,0.57,0.38],PALE=[0.74,0.68,0.54],SKY=[0.30,0.48,0.66];
export default {
  id:'temple-fraya',hang:[[6.1,4.6,0.2,'temple.fraya']],god:'fraya',name:'Temple of Fraya',size:[21.8,27.8],stone:SAND,mat:0,
  blocks:[{x0:-6.6,x1:6.6,z0:4.2,z1:13.2,h:8.7,roof:'gable',rise:2.0,tile:[3,[0.42,0.20,0.05]]},{x0:-6.6,x1:6.6,z0:0.2,z1:4.2,h:5.2,roof:'flat'},{x0:-10.4,x1:-6.6,z0:4.2,z1:12.2,h:4,roof:'flat'},{x0:6.6,x1:10.4,z0:4.2,z1:12.2,h:4,roof:'flat'}],
  rooms:[
    {id:'hall',x0:-6,x1:6,z0:4.9,z1:12.5,h:7.6,drum:0.4,dome:2.2,paint:'dome',tint:[0.92,1.0,1.10],floor:'marble',pave:[0.60,0.52,0.36],see:'front',wall:[0.68,0.60,0.42],wmat:0,still:true},
    {id:'loggia',x0:-6,x1:6,z0:0.8,z1:4.2,h:4.5,floor:'marble',pave:[0.60,0.52,0.36],see:'front',wall:[0.68,0.62,0.48],wmat:0},
    {id:'dovecote',x0:6.6,x1:9.8,z0:4.8,z1:11.6,h:3.4,floor:'flag',see:'front',wall:SKY},
    {id:'priests',x0:-9.8,x1:-6.6,z0:4.8,z1:11.6,h:3.3,floor:'plank',see:'front',wall:[0.62,0.50,0.26]}],
  doors:[...[-3.9,0,3.9].map(x=>door(x,0.5,'x',2.8,3.9,{out:[0,-1],arch:true})),...[-3.9,0,3.9].map(x=>door(x,4.55,'x',2.6,3.8,{t:0.7,arch:true})),door(6.25,8.2,'z',1.5,2.7,{t:0.7,arch:true}),door(-6.25,8.2,'z',1.05,2.2,{t:0.7})],
  windows:[god('fraya','b',0,12.85,4.9,1.05,{t:0.7,glow:1.3}),...six('fraya',(g,i)=>i%3?god(g,'b',(i<3?-1:1)*(i%3===1?3.35:5.05),12.85,i%3===1?3.3:2.7,i%3===1?1.75:2.05,{t:0.7}):god(g,i<3?'l':'r',i<3?-6.3:6.3,8.2,2.6,4.55,{t:0.6})),
    rose('f',0,4.55,1.9,5.5,{t:0.7}),light('fraya','r',10.1,6.4,1.9,1.1),light('fraya','r',10.1,9.6,1.9,1.1),light('fraya','l',-10.1,9.6,1.8,1.1)],
  platforms:[{x:0,z:11.2,w:8.4,d:2.6,y:0.2,color:[0.52,0.44,0.30]}],
  walls:[{x0:-10.4,z0:-13,x1:-2.6,z1:-13,h:1.15,t:0.5},{x0:2.6,z0:-13,x1:10.4,z1:-13,h:1.15,t:0.5},{x0:-10.4,z0:-13,x1:-10.4,z1:4.2,h:2.3,t:0.5},{x0:10.4,z0:-13,x1:10.4,z1:4.2,h:2.3,t:0.5}],
  furniture:{...FURN,...sacredKit('pew','wingaltar','cages','perch','votives','lamp','god','posy','vestments','verse','tub','font','marblebench','starbasin','pillar','kindred')},
  items:[{k:'wingaltar',x:0,z:10.7,y:0.2},{k:'god',g:'fraya',x:-2.1,z:11.75,y:0.2,yaw:-0.3,s:0.62,ph:0.7,m:[0.72,0.68,0.58]},{k:'votives',x:2.7,z:11.7,y:0.2,yaw:0.3,w:1.4},{k:'cages',x:4.9,z:11.8,yaw:0.45,w:1.6},{k:'cages',x:-5.0,z:11.8,yaw:-0.45,w:1.6},
    ...[7.0,8.5].flatMap(z=>[-3.3,3.3].map(x=>({k:'pew',x,z,yaw:PI,w:2.7,c:[0.34,0.22,0.09]}))),{k:'lamp',x:-3.2,z:8,y:4.0,drop:4,s:0.9},{k:'lamp',x:3.2,z:8,y:4.0,drop:4,s:0.9},{k:'posy',x:1.75,z:11.7,y:0.2},{k:'posy',x:-1.5,z:11.9,y:0.2},{k:'kindred',own:'fraya',x:-5.96,z:6.1,yaw:-PI/2,y:1.4,w:2.0,m:[0.72,0.68,0.58],back:[0.20,0.34,0.50]},{k:'verse',x:0,z:4.95,yaw:PI,y:4.7,w:4.0},
    {k:'bench',x:-5.5,z:2.5,yaw:-PI/2,w:1.8},{k:'bench',x:5.5,z:2.5,yaw:PI/2,w:1.8},{k:'lamp',x:-1.95,z:2.5,y:3.4,drop:1.1,s:0.7},{k:'lamp',x:1.95,z:2.5,y:3.4,drop:1.1,s:0.7},
    {k:'cages',x:9.3,z:8.0,yaw:PI/2,w:1.8},{k:'cages',x:7.8,z:11.15,yaw:0,w:1.8},{k:'perch',x:7.5,z:5.6},{k:'bench',x:9.4,z:5.6,yaw:PI/2,w:1.4},{k:'thing',t:'basket',x:9.2,z:10.6},
    {k:'desk',x:-9.2,z:6.0,yaw:-PI/2,w:1.3},{k:'chair',x:-8.3,z:6.0,yaw:PI/2},{k:'vestments',x:-8.2,z:11.4,w:2.2},{k:'cot',x:-9.2,z:8.6,yaw:0},{k:'chest',x:-7.1,z:6.4,yaw:PI/2},
    {k:'starbasin',x:0,z:-6.2,w:2.8,d:2.8,out:true,bare:true},{k:'perch',x:-3.6,z:-9.6,out:true},{k:'perch',x:4.2,z:-3.4,out:true},
    ...[[-3.4,-4.2,0.6],[3.4,-8.2,PI+0.6]].map(([x,z,yaw])=>({k:'marblebench',x,z,yaw,out:true})),{k:'marblebench',x:-9.6,z:-5.4,yaw:-PI/2,out:true},{k:'marblebench',x:9.6,z:-5.4,yaw:PI/2,out:true},
    ...[[-1.95,-0.35],[1.95,-0.35],[-2.0,-11.9],[2.0,-11.9]].map(([x,z],i)=>({k:'tub',x,z,out:true,s:0.85,c:i&1?[0.70,0.50,0.05]:[0.66,0.26,0.05]}))],
  spots:[S('pray',0,9.5,PI,'priest',RITE),S('stand',1.7,-3.6,PI+0.5,'priest',DAY,{out:true}),S('sit',-8.3,6.0,PI/2,'priest',FEW),
    S('sit',-3.3,8.5,PI,'commoner',SOME),S('sit',3.9,7.0,PI,'pauper',DAY),S('sit',2.6,8.5,PI,'elder',SOME),S('pray',-1.3,8.9,PI,'pauper',DAY),S('pray',1.2,8.6,PI,'commoner',DAY),S('pray',7.7,8.4,-PI/2,'townswoman',SOME),
    S('sit',-5.5,2.1,-PI/2,'elder',DAY),S('sit',-3.4,-4.2,0.6,'pauper',DAY,{out:true}),S('sit',3.4,-8.2,PI+0.6,'commoner',SOME,{out:true}),S('talk',-5.4,-7.6,PI/2,'pauper',DAY,{out:true}),S('talk',-4.3,-7.6,-PI/2,'commoner',DAY,{out:true}),S('stand',1.9,-7.4,0.9,'commoner',SOME,{out:true}),S('sweep',4.4,-1.6,2,'commoner',SWEEP,{out:true})],
  lamps:[[-3.2,4.0,8,2.0],[3.2,4.0,8,2.0],[0,1.9,10.0,1.0,1],[2.6,1.4,11.3,0.7,1],[-1.95,3.3,2.5,1.0],[1.95,3.3,2.5,1.0],[8,2.6,8,1.0],[-8,2.4,8,0.9]],
  yardlamps:[[-7.9,2.5,-2,0.8],[7.9,2.5,-2,0.8],[-7.9,2.5,-10,0.8],[7.9,2.5,-10,0.8]],
  *exterior(X,lod){
    const {k,B}=X,pl=(q=1,c=PALE)=>k.mat(0,{color:c.map(v=>v*q),seed:0.36});
    // a roof line of long curved feathers over the loggia
    if(lod<2)for(const s of [-1,1])for(let i=0;i<9;i++){const t=i/8;k.mat(2,{color:[0.74-0.10*t,0.70-0.12*t,0.60-0.16*t],seed:0.3});k.tube([[s*(1.3+t*0.7),5.3,0.45],[s*(1.7+t*2.9),6.7-t*0.7+0.9*(1-t),0.40],[s*(2.6+t*4.6),6.9-t*1.5+1.3*(1-t),0.38]],u=>0.30*(1-u*0.72),{seg:lod?4:7})}
    yield;
    // two rows of slim columns down the court with beams over them, and the vine that has taken them
    for(const s of [-1,1]){for(let i=0;i<5;i++){const z=-11.6+i*2.75;pl(1.05);lod>1?k.box(s*7.9-0.14,-0.2,z-0.14,s*7.9+0.14,2.9,z+0.14):k.cyl(s*7.9,-0.2,z,0.17,0.14,3.1,lod?6:10,{caps:false});if(!lod){k.box(s*7.9-0.24,2.7,z-0.24,s*7.9+0.24,2.9,z+0.24);k.box(s*7.9-0.24,-0.2,z-0.24,s*7.9+0.24,0.12,z+0.24)}}
      k.mat(4,{color:[0.20,0.12,0.055],seed:0.3});k.box(s*7.9-0.09,2.9,-12,s*7.9+0.09,3.08,0.1);k.box(s*10.3-0.09,2.9,-12,s*10.3+0.09,3.08,0.1);if(lod<2)for(let z=-11.6;z<0;z+=lod?1.4:0.7)k.box(Math.min(s*7.6,s*10.5),3.08,z-0.045,Math.max(s*7.6,s*10.5),3.18,z+0.045);yield}
    if(lod<2){const R=B.R;for(const s of [-1,1])for(let i=0;i<(lod?14:44);i++){const z=-11.8+R()*11.6,x=s*(7.7+R()*2.7);k.mat(10,{color:[0.055+R()*0.04,0.105+R()*0.05,0.025],seed:R()});k.sphere(x,3.22+R()*0.12-(R()<0.25?0.35:0),z,0.34+R()*0.34,0.15+R()*0.1,0.32+R()*0.3,{seg:7,rings:4});if(!lod&&i%2){B.paint([[0.70,0.48,0.05],[0.62,0.22,0.34]][i%4>1?1:0]);for(let q=0;q<4;q++)B.ball(x+(R()-0.5)*0.6,3.0+R()*0.3,z+(R()-0.5)*0.6,0.05,0.07,0.05,5,4)}}}yield;
    // the gate is two posts and nothing between them, a pair of wings over
    for(const s of [-1,1]){pl(1.1);k.box(s*2.35-0.34,-0.6,-13.4,s*2.35+0.34,2.6,-12.6);k.box(s*2.35-0.44,2.6,-13.5,s*2.35+0.44,2.8,-12.5)}if(lod<2){k.mat(5);k.tube([[-2.3,2.8,-13],[-1.5,3.9,-13],[0,4.35,-13],[1.5,3.9,-13],[2.3,2.8,-13]],0.06,{seg:6});sunSign(X,0,4.3,-13,0.42)}
    if(lod)return;yield;vine(X,-5.9,0.16,1.6,4.4,[0.70,0.46,0.05],90);yield;vine(X,5.9,0.16,1.6,4.6,[0.66,0.30,0.05],90);yield;
    const R=B.R;for(let i=0;i<9;i++){const a=i/9*TAU,r=1.9+R()*0.8;dove(B,Math.cos(a)*r,-0.02,-6.2+Math.sin(a)*r,R()*TAU,1.05)}for(let i=0;i<7;i++)dove(B,-5.4+i*1.8+R()*0.6,5.75,0.0+0.05*i,R()*TAU,1.05);yield;
  },
};
