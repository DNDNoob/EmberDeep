// The temple of Tomah, Ari's guardian, who watches Kalon and keeps the promise between them, by the harbor (docs/aritor.md "Temples"): a broad
// hall of gray stone and whitewash where two halves of a crowd face each other over the floor, and a watch tower over the altar with a small
// violet moon on top, one side of it dark.
import {sacredKit,sunSign,portal} from '../../assets/aritor-temple-kit.js';
import {PI,TAU,DAY,SOME,FEW,RITE,WATCH,SWEEP,FURN,god,six,light,rose,door,S} from './temple-parts.js';
const GRAY=[0.36,0.345,0.41],WHITE=[0.66,0.65,0.67],DUSK=[0.40,0.36,0.50],SLATE=[0.10,0.085,0.155],MOON=[0.52,0.36,0.78];
const face=(x,s)=>[-2.85,-1.35,1.0,2.5].map(z=>({k:'pew',x,z,yaw:s*PI/2,w:1.4,c:[0.12,0.09,0.10]}));
export default {
  id:'temple-tomah',hang:[[3.6,4.5,-5.6,'temple.tomah']],god:'tomah',name:'Temple of Tomah',size:[21.4,25.6],stone:GRAY,
  blocks:[{x0:-10,x1:10,z0:-5.6,z1:5.6,h:7.2,roof:'gable',rise:2.6,tile:[11,SLATE]},{x0:-4,x1:4,z0:5.6,z1:12.6,h:15.5,roof:'flat'},{x0:-9.4,x1:-4,z0:5.6,z1:11.4,h:4.2,roof:'flat'},{x0:4,x1:9.4,z0:5.6,z1:11.4,h:4.2,roof:'flat'}],
  rooms:[
    {id:'hall',x0:-9.2,x1:9.2,z0:-4.9,z1:4.9,h:6.4,floor:'marble',pave:[0.42,0.40,0.47],see:'front',wall:[0.50,0.48,0.54],wmat:0,light:2.2},
    {id:'under the tower',x0:-3.3,x1:3.3,z0:5.6,z1:11.9,h:6.6,drum:0.7,dome:3.2,paint:'dome',tint:[0.66,0.52,1.02],floor:'marble',pave:[0.34,0.30,0.42],see:'front',wall:DUSK,wmat:1,light:2.2},
    {id:'room of promises',x0:4,x1:8.8,z0:6.2,z1:10.8,h:3.5,floor:'flag',see:'front',wall:[0.30,0.25,0.42]},
    {id:'priests',x0:-8.8,x1:-4,z0:6.2,z1:10.8,h:3.4,floor:'plank',see:'front',wall:[0.52,0.48,0.50]}],
  doors:[door(0,-5.25,'x',2.6,3.6,{out:[0,-1],arch:true,t:0.7}),door(0,5.25,'x',5.2,5.6,{t:0.7,arch:true}),door(6.4,5.55,'x',1.6,2.7,{t:1.3,arch:true}),door(-6.4,5.55,'x',1.05,2.2,{t:1.3})],
  windows:[god('tomah','b',0,12.25,5.7,1.15,{t:0.7,glow:1.3}),...six('tomah',(g,i)=>god(g,i<3?'l':'r',i<3?-9.6:9.6,[-3.3,0,3.3][i%3],3.6,1.6,{t:0.8})),rose('f',0,-5.25,2.0,4.25,{t:0.7}),
    light('tomah','l',-3.65,8.8,1.9,4.6,{t:0.7}),light('tomah','r',3.65,8.8,1.9,4.6,{t:0.7}),...[-7.4,-4.4,4.4,7.4].map(x=>light('tomah','f',x,-5.25,3.6,1.5,{t:0.7})),
    light('tomah','r',9.1,8.5,1.8,1.1),light('tomah','l',-9.1,8.5,1.8,1.1)],
  platforms:[{x:0,z:8.9,w:6.5,d:5.6,y:0.3,color:[0.30,0.27,0.38]}],
  furniture:{...FURN,...sacredKit('pew','oathaltar','ribbons','moonstand','votives','lamp','god','font','posy','vestments','verse','hanging','pillar','kindred')},
  items:[{k:'kindred',own:'tomah',x:8.5,z:4.86,yaw:0,y:1.45,w:1.5,m:[0.52,0.50,0.60],back:[0.08,0.04,0.17]},{k:'kindred',own:'tomah',x:-8.5,z:4.86,yaw:0,y:1.45,w:1.5,m:[0.52,0.50,0.60],back:[0.08,0.04,0.17],from:3},{k:'oathaltar',x:0,z:7.9,y:0.3},{k:'god',g:'tomah',x:0,z:10.4,y:0.3,s:0.68,ph:0.7,m:[0.52,0.50,0.60]},{k:'votives',x:-2.5,z:10.9,y:0.3,yaw:-0.4,w:1.3},{k:'votives',x:2.5,z:10.9,y:0.3,yaw:0.4,w:1.3},
    ...[-7.6,-5.7,-3.8].flatMap(x=>face(x,1)),...[7.6,5.7,3.8].flatMap(x=>face(x,-1)),
    {k:'moonstand',x:-2.5,z:4.1},{k:'moonstand',x:2.5,z:4.1},{k:'font',x:1.9,z:-3.9},{k:'rug',x:0,z:0,w:1.7,d:8.6,c:[0.13,0.05,0.24]},
    ...[[-6.6,-0.4],[-2.2,-2.2],[2.2,-2.2],[6.6,-0.4],[0,1.8]].map(([x,z])=>({k:'lamp',x,z,y:3.7,drop:2.7,s:0.95,c:[0.55,0.36,1]})),{k:'lamp',x:0,z:7.9,y:4.4,drop:4,s:0.9,c:[0.55,0.36,1]},
    {k:'verse',x:0,z:4.84,yaw:0,y:5.8,w:4.2},...[[-3.4,4.84,0],[3.4,4.84,0]].map(([x,z,yaw])=>({k:'hanging',x,z,yaw,y:1.2,hh:4.2,w:1.1,c:[0.20,0.08,0.36],c2:[0.60,0.58,0.66]})),
    {k:'ribbons',x:4.9,z:10.4,yaw:0,w:1.5},{k:'ribbons',x:8.4,z:7.4,yaw:PI/2,w:2.0},{k:'ribbons',x:7.4,z:10.4,yaw:0,w:2.2},{k:'bench',x:4.3,z:8.6,yaw:-PI/2,w:1.8},{k:'moonstand',x:6.4,z:9.0},{k:'posy',x:4.4,z:7.2,c:[0.40,0.20,0.60]},
    {k:'desk',x:-8.2,z:8.6,yaw:-PI/2},{k:'chair',x:-7.3,z:8.6,yaw:PI/2},{k:'vestments',x:-5.8,z:10.6,w:2.4},{k:'bookcase',x:-8.0,z:10.5,w:1.3},{k:'chest',x:-4.45,z:7.2,yaw:PI/2},{k:'thing',t:'starchart',x:-4.06,z:9.3,yaw:PI/2,y:1.7}],
  spots:[S('pray',0,6.9,PI,'priest',RITE,{y:0.3}),S('stand',1.3,-1.6,0.3,'priest',DAY),S('sit',-7.3,8.6,PI/2,'priest',FEW),
    S('sit',-3.8,-1.35,PI/2,'sailor',DAY),S('sit',-3.8,1.4,PI/2,'commoner',SOME),S('sit',-5.7,2.55,PI/2,'elder',SOME),S('sit',-5.7,-2.85,PI/2,'porter',FEW),S('sit',3.8,-1.35,-PI/2,'sailor',DAY),S('sit',3.8,1.0,-PI/2,'commoner',SOME),S('sit',5.7,2.55,-PI/2,'elder',SOME),S('sit',7.6,-1.35,-PI/2,'vendor',FEW),
    S('pray',-1.0,3.6,PI,'commoner',DAY),S('pray',0.9,3.7,PI,'sailor',SOME),S('talk',7.0,7.5,PI/2+0.2,'townswoman',SOME),S('talk',5.9,7.5,-PI/2-0.2,'townsman',SOME),S('sweep',-0.6,-4.0,2,'servant',SWEEP),
    S('guard',-2.2,-6.5,0,'guard',WATCH,{out:true}),S('guard',2.2,-6.5,0,'guard',WATCH,{out:true})],
  lamps:[[-6.6,3.7,-0.4,1.7],[6.6,3.7,-0.4,1.7],[-2.2,3.7,-2.2,1.5],[2.2,3.7,-2.2,1.5],[0,3.7,1.8,1.5],[0,4.4,7.9,1.7],[-2.5,1.5,4.0,0.8],[2.5,1.5,4.0,0.8],[-2.3,1.3,10.6,0.6,1],[2.3,1.3,10.6,0.6,1],[6.4,1.6,8.8,1.0],[-6.4,2.5,8.4,0.8]],
  *exterior(X,lod){
    const {k,B}=X,st=(q=1,c=GRAY)=>k.mat(1,{color:c.map(v=>v*q),seed:0.44});
    X.stairs(0,-6.65,6.2,1.4,-0.5,0.1);if(!lod)portal(X,0,-5.6,2.6,3.6,WHITE,1);
    // whitewashed bands, and flat buttresses along the hall
    for(const y of [1.0,5.9]){st(1,WHITE);k.box(-10.07,y,-5.67,-1.9,y+0.32,-5.58);k.box(1.9,y,-5.67,10.07,y+0.32,-5.58);for(const s of [-1,1])k.box(s*10,y,-5.6,s*10.07,y+0.32,5.6)}
    if(!lod)for(const x of [-9.55,-5.9,-2.9,2.9,5.9,9.55]){st(1.1);k.box(x-0.3,-0.8,-5.95,x+0.3,5.2,-5.6);st(1.2,WHITE);k.box(x-0.36,5.2,-6.0,x+0.36,5.4,-5.6)}yield;
    // the tower: corner piers, slits, then an open gallery with somebody's lamp in it, a slate cap and the moon
    const T=15.65,cz=9.1;st(1.12);for(const a of [-1,1])for(const b of [-1,1])k.box(a>0?3.42:-4.3,b>0?-0.8:7.3,b>0?12.05:5.35,a>0?4.3:-3.42,T,b>0?12.9:6.2);   // (clear of the rooms within)
    st(1,WHITE);for(const y of [7.6,11.2,15.2]){for(const z of [5.3,12.6])k.box(-4.36,y,z,4.36,y+0.36,z+0.36);for(const s of [-1,1])k.box(s>0?4:-4.36,y,5.6,s>0?4.36:-4,y+0.36,12.6)}
    if(!lod){k.mat(15,{color:[0.012,0.01,0.02]});for(const y of [8.8,12.4])for(const [x,z,w,d] of [[0,cz-3.52,0.35,0.06],[-4.02,cz,0.06,0.35],[4.02,cz,0.06,0.35],[0,cz+3.52,0.35,0.06]])k.box(x-w,y,z-d,x+w,y+1.6,z+d);st(1.3,WHITE);for(const y of [8.8,12.4])X.arch(0,y+1.85,cz-3.58,1.0,0.5)}yield;
    st(1.1);for(let i=0;i<10;i++){const [x,z]=[[-3.4,-2.9],[-1.15,-2.9],[1.15,-2.9],[3.4,-2.9],[-3.4,0],[3.4,0],[-3.4,2.9],[-1.15,2.9],[1.15,2.9],[3.4,2.9]][i];lod>1?k.box(x-0.24,T,cz+z-0.24,x+0.24,T+3,cz+z+0.24):k.cyl(x,T,cz+z,0.26,0.22,3,lod?6:10,{caps:false})}
    st(1,WHITE);k.box(-4.2,T+3,cz-3.7,4.2,T+3.4,cz+3.7);k.box(-3.9,T-0.1,cz-3.4,3.9,T+0.02,cz+3.4);if(lod<2){B.m(8,[0.55,0.36,1],-1,0.9).ball(0,T+1.5,cz,0.5,0.6,0.5,12,8);B.iron().cyl(0,T,cz,0.12,0.12,1,8);st(1,WHITE);for(const [x0,z0,x1,z1] of [[-3.7,-3.2,3.7,-3.2],[-3.7,3.2,3.7,3.2],[-3.7,-3.2,-3.7,3.2],[3.7,-3.2,3.7,3.2]])k.box(x0-0.07,T+0.85,cz+z0-0.07,x1+0.07,T+0.98,cz+z1+0.07)}yield;
    const y=T+3.4,n=lod?12:28,r0=4.0;k.mat(11,{color:SLATE,seed:0.6});k.push({x:0,y,z:cz});k.lathe([[r0,0],[r0*0.72,1.0],[r0*0.36,2.1],[0.34,3.2],[0.30,3.5]],n);k.pop();
    // half of it lit, half of it dark, and the ring of its path
    const my=y+4.9,R=1.35;k.mat(15,{color:MOON,seed:0.3});k.sphere(0,my,cz,R,R,R,{seg:lod?12:26,rings:lod?8:16});k.mat(15,{color:[0.10,0.07,0.16],seed:0.3});k.push({x:0,y:my,z:cz,yaw:0.5});k.sphere(0.12,0,0.06,R*0.985,R*0.97,R*0.985,{seg:lod?12:26,rings:lod?8:16});k.pop();
    if(lod<2){k.mat(5,{color:[0.80,0.80,0.94]});k.push({y:my,z:cz});k.tube(Array.from({length:41},(_,i)=>{const a=i/40*TAU;return [Math.cos(a)*2.1,Math.sin(a)*0.55,Math.sin(a)*2.0]}),0.06,{seg:5,caps:false});k.pop()}yield;
    if(lod)return;sunSign(X,0,9.5,-5.4,0.5);for(const s of [-1,1])X.lantern(s*1.95,3.1,-5.85);
    // net floats and a mooring stone by the steps: the harbor's people come straight from their boats
    for(const s of [-1,1]){st(1.2,WHITE);k.cyl(s*4.6,-0.4,-6.9,0.28,0.22,1.1,12);k.sphere(s*4.6,0.76,-6.9,0.26,0.2,0.26,{seg:12,rings:6});B.cloth([0.50,0.42,0.28]).ring(s*4.6,0.42,-6.9,0.29,0.045,16,true).ring(s*4.6,0.32,-6.9,0.30,0.045,16,true)}yield;
  },
};
