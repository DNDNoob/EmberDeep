// The Vando Council's chamber in the heart of the palace, and the public way to it (docs/aritor.md "The council"; Andrew's text: a large round
// room under a dome of tinted glass with a warm glow, nine seats in a half circle along the back, chairs for attendants at the sides, the
// speaker in the middle, papers thrown large on a mirror by the gadosplay). In from the bronze doors: the great hall, its marble cut with the
// Origin Point; the crossing, whose other two ways are shut and guarded; a passage with benches; the chamber.
// at:'palace' puts it inside the palace (layout.js): z here is 7.5 more than in the palace's own frame, and it has no outside of its own.
import {kit} from '../../assets/aritor-civic-kit.js';
import {sacredKit,skin} from '../../assets/aritor-temple-kit.js';
import {HEART} from '../palace-front.js';
const PI=Math.PI,TAU=PI*2,Z=7.5,SESSION=[0.35,0,0,0.3,1,1],DAY=[0.8,0.3,0,0.6,1,1],ALWAYS=[1,1,1,1,1,1];
const MARBLE=[0.62,0.56,0.46],ROSE=[0.50,0.36,0.27],R=14,CZ=10+Z;
const door=(x,z,axis,w,h,o)=>({x,z:z+Z,axis,w,h,t:0.6,...o});
const S=(act,x,z,yaw,who,chance,o)=>({act,x,z:z+Z,yaw,who,chance,...o});
// the nine: priests on the speaker's left, scholars before him, sercies on his right
const COLORS={priest:[[0.62,0.36,0.03],[0.02,0.016,0.012]],scholar:[[0.02,0.13,0.06],[0.45,0.34,0.05]],sercie:[[0.02,0.035,0.16],[0.55,0.56,0.58]]};
const NINE=['priest','priest','priest','scholar','scholar','scholar','sercie','sercie','sercie'].map((who,i)=>{const a=(12+i*19.5)*PI/180,r=11;return {who,a,x:Math.cos(a)*r,z:10+Math.sin(a)*r,yaw:PI/2-a}});
// attendants: two short rows at either side, looking in
const SIDES=[-1,1].flatMap(s=>[[-20,11.8],[-31,11.8],[-42,11.8],[-22,9.9],[-35,9.9]].map(([d,r])=>{const a=d*PI/180,x=s*Math.cos(a)*r;return {x,z:10+Math.sin(a)*r,yaw:s>0?PI/2-a:-(PI/2-a)}}));
const B2=(B,q=1)=>B.m(2,MARBLE.map(v=>v*q));
const FURN={
  // the raised half ring the nine sit on, two low steps
  dais:{size:[1,1,0],*draw(B){for(const [r0,y0,y1] of [[8.95,0,0.15],[9.3,0.15,0.3]]){const a0=-0.05,a1=PI+0.05,at=u=>a0+(a1-a0)*u;
      B2(B,1.1);skin(B.k,48,1,(u,v)=>{const a=at(u);return {p:[Math.cos(a)*r0,y0+(y1-y0)*v,Math.sin(a)*r0],n:[-Math.cos(a),0,-Math.sin(a)],uv:[a*r0,y0+v*(y1-y0)]}});
      B.m(2,[0.33,0.20,0.15]);skin(B.k,48,1,(u,v)=>{const a=at(u),r=r0+(y1>0.2?R-0.02-r0:0.36)*v;return {p:[Math.cos(a)*r,y1,Math.sin(a)*r],n:[0,1,0],uv:[Math.cos(a)*r,Math.sin(a)*r]}});
      B2(B);for(const a of [a0,a1]){const c=Math.cos(a),s=Math.sin(a),k=a===a0?1:-1;const P=[[c*r0,y0,s*r0],[c*R,y0,s*R],[c*R,y1,s*R],[c*r0,y1,s*r0]];k>0?B.k.quad(P[1],P[0],P[3],P[2]):B.k.quad(...P)}
      B.gold();B.k.tube(Array.from({length:41},(_,i)=>{const a=at(i/40);return [Math.cos(a)*(r0-0.005),y1-0.02,Math.sin(a)*(r0-0.005)]}),0.016,{seg:4,caps:false})}yield}},
  // rings of dark and rosy marble and gadinium let into the floor about the speaker's place
  inlay:{size:[1,1,0],draw(B){for(const [r0,r1,c,g] of [[1.75,2.1,[0.30,0.17,0.12]],[4.3,4.75,[0.13,0.10,0.09]],[7.9,8.5,[0.30,0.17,0.12]],[2.1,2.16,0,1],[4.24,4.3,0,1],[7.84,7.9,0,1]]){g?B.gold():B.m(2,c);B.k.disc(0,0.006+(g?0.001:0),0,r1,64,{inner:r0})}
    B.gold();for(let i=0;i<9;i++){const a=(12+i*19.5)*PI/180,c=Math.cos(a),s=Math.sin(a);B.k.quad([c*2.2-s*0.05,0.008,s*2.2+c*0.05],[c*4.2-s*0.02,0.008,s*4.2+c*0.02],[c*4.2+s*0.02,0.008,s*4.2-c*0.02],[c*2.2+s*0.05,0.008,s*2.2-c*0.05])}}},
  // two shut leaves of bronze under a gilt sun
  gate:{size:[4.4,0.4,6],draw(B,it){const w=it.L,h=it.hh??5.4;B.m(2,MARBLE.map(v=>v*1.1));for(const s of [-1,1])B.at(s*(w/2+0.12),0,0.02,0.5,h+0.3,0.3);B.at(0,h+0.3,0.02,w+0.9,0.45,0.36);B.at(0,h+0.75,0.02,w+1.3,0.16,0.44);
    for(const s of [-1,1]){B.m(5,[0.30,0.17,0.075]).at(s*w/4,0.02,0,w/2-0.03,h,0.12);for(let j=0;j<4;j++){B.m(5,[0.42,0.25,0.11]).at(s*w/4,0.25+j*(h-0.3)/4,-0.07,w/2-0.5,(h-0.3)/4-0.24,0.06);B.gold().ball(s*w/4,0.25+(j+0.42)*(h-0.3)/4,-0.11,0.19,0.19,0.05,12,6)}B.gold().ring(s*0.3,1.25,-0.13,0.12,0.018,16)}
    B.gold().ball(0,h+0.52,-0.2,0.17,0.17,0.05,12,6)}},
  // a leaf of the inner doors, open against the wall
  leaf:{size:[1.4,0.2,0],draw(B,it){const w=it.L,h=it.hh??4.2;B.wood([0.13,0.07,0.03]).at(0,0.02,0,w,h,0.08);for(let j=0;j<3;j++){B.wood([0.20,0.11,0.05]).at(0,0.3+j*h/3.2,-0.05,w-0.34,h/3.2-0.2,0.03);B.gold().ball(0,0.3+(j+0.42)*h/3.2,-0.075,0.09,0.09,0.02,10,5)}}},
};
export default {
  id:'council',name:'Vando Council',at:'palace',size:[34,67],stone:[0.6,0.56,0.5],
  blocks:[{x0:HEART.x0,x1:HEART.x1,z0:HEART.z0+Z,z1:HEART.z1+Z,h:20,roof:'flat'}],
  rooms:[
    {id:'great hall',x0:-7,x1:7,z0:-39.4+Z,z1:-20+Z,h:12.4,floor:'marble',pave:MARBLE,see:'front',wall:MARBLE,wmat:2,coffer:true},
    {id:'crossing',x0:-16,x1:16,z0:-19.4+Z,z1:-12+Z,h:7.4,floor:'marble',pave:MARBLE,see:'none',wall:MARBLE,wmat:2,coffer:true},
    {id:'passage',x0:-3,x1:3,z0:-11.4+Z,z1:-4.6+Z,h:5.6,floor:'marble',pave:MARBLE,see:'none',wall:MARBLE,wmat:2,coffer:true},
    {id:'scribes',x0:3.6,x1:12,z0:-11.4+Z,z1:-5.6+Z,h:3.6,floor:'plank',see:'none',wall:[0.52,0.43,0.28]},
    {id:'waiting room',x0:-12,x1:-3.6,z0:-11.4+Z,z1:-5.6+Z,h:3.6,floor:'plank',see:'none',wall:[0.40,0.28,0.24]},
    {id:'chamber',x0:-R,x1:R,z0:-4+Z,z1:24+Z,h:8.2,round:true,drum:0.9,dome:5.6,paint:'tinted',glow:0.85,domeRibs:24,columns:20,floor:'marble',pave:[0.60,0.50,0.38],see:'none',wall:[0.56,0.46,0.34],still:true}],
  doors:[door(0,-39.75,'x',6.6,7.6,{t:0.7,out:[0,-1]}),door(0,-19.7,'x',4.2,6.4,{arch:true}),door(0,-11.7,'x',3.2,4.7,{arch:true}),door(0,-4.3,'x',2.8,4.4,{arch:true}),door(3.3,-8.4,'z',1.2,2.4),door(-3.3,-8.4,'z',1.2,2.4)],
  windows:[],
  skylights:[{x:0,z:CZ,y:12.2,r:11.5,pane:'tinted'}],
  platforms:NINE.flatMap(q=>[[9.1,0.5,0.15],[11.6,4.7,0.3]].map(([r,d,y])=>({x:Math.cos(q.a)*r,z:CZ+Math.sin(q.a)*r,yaw:PI/2-q.a,w:r*0.36,d,y,bare:true}))),
  furniture:{...kit('thing','rug','bookcase','scrollrack','lectern','chandelier','armillary'),...sacredKit('throne','gadosplay','greatmirror','relief','verse','lamp','hanging','posy','god','pillar','marblebench','councilchair'),...FURN},
  items:[
    // the great hall
    {k:'relief',x:-6.96,z:-29.7+Z,yaw:-PI/2,y:3.2,w:6.6,c:[0.66,0.54,0.36]},{k:'relief',x:6.96,z:-29.7+Z,yaw:PI/2,y:3.2,w:6.6,c:[0.66,0.54,0.36]},...[-35.6,-23.7].flatMap(z=>[-1,1].map(s=>({k:'hanging',x:s*6.94,z:z+Z,yaw:s*PI/2,y:2.2,hh:7.4,w:2,c:[0.04,0.08,0.34],c2:[0.6,0.42,0.06]}))),{k:'verse',x:0,z:-20.04+Z,y:9.3,w:8},{k:'rug',x:0,z:-29.6+Z,w:3,d:17.6,c:[0.07,0.15,0.55]},
    ...[-37.6,-33.6,-25.8,-21.6].flatMap(z=>[-6.35,6.35].map(x=>({k:'pillar',x,z:z+Z,hh:12.3,r:0.46,w:1.3,d:1.3}))),{k:'lamp',x:0,z:-34.5+Z,y:7.2,drop:5.2,s:2.4},{k:'lamp',x:0,z:-25+Z,y:7.2,drop:5.2,s:2.4},
    {k:'bench',x:-6.6,z:-29.7+Z,yaw:-PI/2,w:3},{k:'bench',x:6.6,z:-29.7+Z,yaw:PI/2,w:3},{k:'posy',x:-6.4,z:-31.7+Z,s:2},{k:'posy',x:6.4,z:-31.7+Z,s:2},{k:'posy',x:-6.4,z:-27.7+Z,s:2},{k:'posy',x:6.4,z:-27.7+Z,s:2},
    // the crossing
    {k:'gate',x:-15.75,z:-15.7+Z,yaw:-PI/2},{k:'gate',x:15.75,z:-15.7+Z,yaw:PI/2},{k:'lamp',x:0,z:-15.7+Z,y:4.6,drop:2.8,s:1.8},{k:'lamp',x:-10,z:-15.7+Z,y:4.6,drop:2.8,s:1.4},{k:'lamp',x:10,z:-15.7+Z,y:4.6,drop:2.8,s:1.4},
    {k:'god',g:'vando',x:-6.5,z:-13.1+Z,s:0.62,ph:0.9},{k:'god',g:'gado',x:6.5,z:-13.1+Z,s:0.62,ph:0.9},{k:'rug',x:0,z:-15.7+Z,w:3,d:6.4,c:[0.07,0.15,0.55]},...[-11,11].map(x=>({k:'hanging',x,z:-12.04+Z,y:1.4,hh:4.8,w:1.7,c:[0.03,0.055,0.26],c2:[0.6,0.42,0.06]})),...[-11,-6.5,6.5,11].map(x=>({k:'hanging',x,z:-19.36+Z,yaw:PI,y:1.4,hh:4.8,w:1.7,c:[0.03,0.055,0.26],c2:[0.6,0.42,0.06]})),
    // the passage: a bench of marble outside the doors
    {k:'marblebench',x:-2.65,z:-6.2+Z,yaw:-PI/2,w:2},{k:'marblebench',x:2.65,z:-6.2+Z,yaw:PI/2,w:2},{k:'rug',x:0,z:-8+Z,w:1.8,d:6.2,c:[0.07,0.15,0.55]},{k:'lamp',x:0,z:-8+Z,y:3.9,drop:1.7,s:1.1},
    {k:'leaf',x:-2.2,z:-4.72+Z,yaw:0},{k:'leaf',x:2.2,z:-4.72+Z,yaw:0},{k:'hanging',x:-2.94,z:-10.2+Z,yaw:-PI/2,y:0.9,hh:3.6,w:1,c:[0.02,0.13,0.06],c2:[0.45,0.34,0.05]},{k:'hanging',x:2.94,z:-10.2+Z,yaw:PI/2,y:0.9,hh:3.6,w:1,c:[0.02,0.035,0.16],c2:[0.55,0.56,0.58]},
    // the scribes, and the room where one waits
    {k:'desk',x:6.2,z:-9.6+Z,yaw:PI},{k:'chair',x:6.2,z:-8.7+Z},{k:'desk',x:9.2,z:-9.6+Z,yaw:PI},{k:'chair',x:9.2,z:-8.7+Z},{k:'scrollrack',x:6,z:-5.9+Z},{k:'scrollrack',x:8.1,z:-5.9+Z},{k:'bookcase',x:11.7,z:-7.4+Z,yaw:PI/2},{k:'thing',t:'scrolls',x:9.2,z:-9.6+Z,y:0.8},{k:'armillary',x:11.1,z:-10.6+Z},
    {k:'bench',x:-11.7,z:-8.5+Z,yaw:-PI/2,w:3},{k:'bench',x:-7.8,z:-5.85+Z,yaw:0,w:3},{k:'table',x:-7.8,z:-8.7+Z,w:1.8},{k:'rug',x:-7.8,z:-8.6+Z,w:4,d:2.8},{k:'posy',x:-7.4,z:-8.7+Z,y:0.83,s:1},{k:'thing',t:'jug',x:-8.2,z:-8.7+Z,y:0.83},{k:'thing',t:'starchart',x:-7.8,z:-11.34+Z,yaw:PI,y:2},{k:'posy',x:-11.4,z:-10.9+Z,s:2},
    // the chamber
    {k:'dais',x:0,z:CZ},{k:'inlay',x:0,z:CZ},...NINE.map(q=>({k:'throne',x:q.x,z:q.z+Z,yaw:q.yaw,y:0.3,c:COLORS[q.who][0],c2:COLORS[q.who][1]})),...SIDES.map(q=>({k:'councilchair',x:q.x,z:q.z+Z,yaw:q.yaw})),
    {k:'gadosplay',x:-2.9,z:12.2+Z,yaw:0},{k:'greatmirror',x:0,z:23.5+Z,y:3.3,w:4.5},
    ...[[-8.5,3.4],[8.5,3.4],[-6.6,17.5],[6.6,17.5]].map(([x,z])=>({k:'lamp',x,z:z+Z,y:5.6,drop:5.6,s:1.5}))],
  spots:[
    ...NINE.map((q,i)=>S('sit',q.x,q.z,q.yaw,q.who,SESSION,{y:0.3,as:[4,6].includes(i)?{body:'gown'}:undefined})),
    S('talk',0,9.4,PI,'scholar',SESSION),S('stand',-3.9,12.4,-PI/2,'scholar',SESSION),
    ...[[0,'servant'],[2,'scholar'],[6,'priest'],[8,'sercie']].map(([i,who])=>S('sit',SIDES[i].x,SIDES[i].z,SIDES[i].yaw,who,SESSION)),
    S('royal',-2.4,-2.8,PI,'royal',ALWAYS),S('royal',2.4,-2.8,PI,'royal',ALWAYS),S('royal',-14.7,-13.4,-PI/2,'royal',ALWAYS),S('royal',-14.7,-18,-PI/2,'royal',ALWAYS),S('royal',14.7,-13.4,PI/2,'royal',ALWAYS),S('royal',14.7,-18,PI/2,'royal',ALWAYS),
    S('royal',-5.2,-37.9,-PI/2,'royal',ALWAYS),S('royal',5.2,-37.9,PI/2,'royal',ALWAYS),S('royal',-5.4,-43.6,0,'royal',ALWAYS),S('royal',5.4,-43.6,0,'royal',ALWAYS),
    S('sit',6.2,-8.7,PI,'scholar',DAY),S('sit',9.2,-8.7,PI,'servant',DAY),S('sit',-7.4,-5.85,0,'noble',DAY),S('sit',-11.7,-8.0,-PI/2,'elder',[0.3,0,0,0.2,0.7,0.6]),S('talk',-2.4,-31.5,-PI/2,'noble',DAY),S('talk',-3.4,-31.5,PI/2,'sercie',DAY),S('stand',3.2,-26.5,-PI/2,'scholar',DAY)],
  lamps:[[0,7.0,-34.5+Z,5.5],[0,7.0,-25+Z,5.5],[0,4.5,-15.7+Z,2.6],[-10,4.5,-15.7+Z,1.7],[10,4.5,-15.7+Z,1.7],[0,3.8,-8+Z,1.2],[8,2.7,-8.5+Z,1.1],[-7.8,2.7,-8.5+Z,1.1],[-8.5,5.5,3.4+Z,2.3],[8.5,5.5,3.4+Z,2.3],[-6.6,5.5,17.5+Z,2.3],[6.6,5.5,17.5+Z,2.3]],
  // the bronze leaves of the palace's own doors, which swing for whoever comes near (stream.js)
  gate:{half:3.3,h:11,z:-40.35+Z,near:15},
};
