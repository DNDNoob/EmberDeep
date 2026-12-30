// The temple of Kalon, King of Destruction and Chaos, in the Smithing Quarter (docs/aritor.md "Temples"): black rock, leaning pylons, red stones
// with jagged tips breaking out of the roof; inside no pews and little day, a bowl of fire in the middle of the floor and benches along the walls.
import {sacredKit,sunSign,portal} from '../../assets/aritor-temple-kit.js';
import {PI,TAU,DAY,SOME,FEW,RITE,WATCH,SWEEP,FURN,god,six,light,rose,door,S} from './temple-parts.js';
const BLACK=[0.085,0.078,0.076],ASH=[0.15,0.135,0.125],RUST=[0.20,0.075,0.045],RED=[0.42,0.022,0.018];

export default {
  id:'temple-kalon',hang:[[2.5,4.4,-12.6,'temple.kalon']],god:'kalon',name:'Temple of Kalon',size:[21,27.4],stone:BLACK,
  blocks:[{x0:-5.8,x1:5.8,z0:-8.8,z1:12.8,h:10.4,roof:'flat'},{x0:-9.8,x1:-5.8,z0:-6.4,z1:12.8,h:4.1,roof:'flat'},{x0:5.8,x1:9.8,z0:-6.4,z1:12.8,h:4.1,roof:'flat'},{x0:-3.2,x1:3.2,z0:-12.6,z1:-8.8,h:5,roof:'flat'}],
  rooms:[
    {id:'hall',x0:-5,x1:5,z0:-8.2,z1:12.2,h:6.7,vault:3.2,bare:{mat:1,color:[0.10,0.085,0.08]},ribs:[-4.8,-0.6,3.6,7.8],pier:[0.09,0.08,0.078],verse:false,floor:'flag',see:'front',wall:ASH,wmat:1,still:true},
    {id:'gate',x0:-1.9,x1:1.9,z0:-12,z1:-8.8,h:4.1,floor:'flag',see:'front',wall:BLACK,wmat:1},
    {id:'chapel of ash',x0:-9.2,x1:-5.8,z0:-5.8,z1:2.6,h:3.5,floor:'flag',see:'front',wall:RUST,wmat:1},
    {id:'priests',x0:-9.2,x1:-5.8,z0:3.2,z1:12.2,h:3.4,floor:'plank',see:'front',wall:[0.34,0.20,0.14]},
    {id:'smiths’ gifts',x0:5.8,x1:9.2,z0:-5.8,z1:6,h:3.5,floor:'flag',see:'front',wall:RUST,wmat:1},
    {id:'store',x0:5.8,x1:9.2,z0:6.6,z1:12.2,h:3.2,floor:'flag',see:'front',wall:ASH,wmat:1}],
  doors:[door(0,-12.3,'x',2.6,3.7,{out:[0,-1]}),door(0,-8.5,'x',2.6,3.7),door(-5.4,-2.6,'z',2.6,3,{t:0.8}),door(5.4,-2.6,'z',2.6,3,{t:0.8}),door(5.4,2.4,'z',2.6,3,{t:0.8}),door(-5.4,5.6,'z',1.1,2.2,{t:0.8}),door(7.5,6.3,'x',1.2,2.2)],
  windows:[god('kalon','b',0,12.5,5.4,1.7,{glow:1.35}),...six('kalon',(g,i)=>god(g,i<3?'l':'r',i<3?-5.4:5.4,[-2.7,1.5,5.7][i%3],2.75,3.85,{t:0.8,glow:1.15})),light('kalon','l',-5.4,-6.8,2.0,4.55,{t:0.8}),light('kalon','r',5.4,-6.8,2.0,4.55,{t:0.8}),light('kalon','b',-3.2,12.5,3.0,2.9,{w:0.7}),light('kalon','b',3.2,12.5,3.0,2.9,{w:0.7}),
    rose('f',0,-8.5,2.2,7.0),light('kalon','l',-9.5,-1.6,1.9,1.1),light('kalon','r',9.5,0.2,1.9,1.1),light('kalon','l',-9.5,8,1.6,1.3)],
  platforms:[{x:0,z:10.4,w:9.9,d:3.6,y:0.32,color:[0.10,0.09,0.085]}],
  furniture:{...FURN,...sacredKit('firealtar','embers','votives','god','vestments','pillar','thanks','kindred')},
  items:[{k:'kindred',own:'kalon',x:3.0,z:-8.16,yaw:PI,y:1.5,w:2.1,m:[0.22,0.19,0.18],back:[0.14,0.02,0.015]},{k:'firealtar',x:0,z:2.2,w:3.0,d:3.0},{k:'god',g:'kalon',x:0,z:10.0,y:0.32,s:0.80,ph:0.9,m:[0.19,0.165,0.155]},
    {k:'embers',x:-3.2,z:10.6,y:0.32,yaw:-0.25,w:2.0},{k:'embers',x:3.2,z:10.6,y:0.32,yaw:0.25,w:2.0},{k:'brazier',x:-3.9,z:8.0},{k:'brazier',x:3.9,z:8.0},{k:'brazier',x:-3.9,z:-7.1},{k:'brazier',x:3.9,z:-7.1},
    ...[-5.8,1.5,5.4].map((z,i)=>({k:'bench',x:-4.7,z:i===2?4:z,yaw:-PI/2,w:i===0?1.7:2.2})),{k:'bench',x:4.7,z:-5.8,yaw:PI/2,w:1.7},{k:'bench',x:4.7,z:5.6,yaw:PI/2,w:2.6},
    {k:'votives',x:-8.75,z:-3.6,yaw:-PI/2,w:1.5},{k:'embers',x:-7.4,z:-5.35,yaw:PI,w:1.9},{k:'embers',x:-8.75,z:1.0,yaw:-PI/2,w:1.6},{k:'bench',x:-6.9,z:2.2,yaw:0,w:2},{k:'thanks',x:-7.6,z:2.56,yaw:0,y:0},
    {k:'rack',x:8.9,z:-3.8,yaw:PI/2,w:2.2},{k:'shields',x:9.14,z:3.0,yaw:PI/2,w:2.6},{k:'embers',x:7.6,z:-5.35,yaw:PI,w:1.7},{k:'chest',x:8.85,z:5.0,yaw:PI/2},{k:'thing',t:'basket',x:8.6,z:1.6},{k:'stand',x:8.7,z:-1.3},
    {k:'desk',x:-8.6,z:5.2,yaw:-PI/2},{k:'chair',x:-7.7,z:5.2,yaw:PI/2},{k:'vestments',x:-7.6,z:11.95,w:2.4},{k:'cot',x:-8.6,z:9.8,yaw:0},{k:'chest',x:-6.3,z:8.6,yaw:PI/2},{k:'bookcase',x:-7.6,z:3.5,yaw:PI,w:1.4},
    {k:'barrel',x:8.6,z:11.6},{k:'barrel',x:7.8,z:11.7},{k:'barrel',x:8.7,z:10.7},{k:'shelf',x:6.6,z:11.9,w:1.4},{k:'bucket',x:6.4,z:8.0},{k:'torch',x:-1.8,z:-10.4,yaw:-PI/2},{k:'torch',x:1.8,z:-10.4,yaw:PI/2}],
  spots:[S('stand',0,4.3,0,'priest',RITE),S('stand',-2.0,-0.1,PI-0.7,'priest',DAY),S('sit',-7.7,5.2,PI/2,'priest',FEW),S('stand',1.8,8.0,PI+0.2,'priest',SOME),
    S('pray',2.3,0.0,PI+0.7,'porter',DAY),S('pray',-2.5,3.6,PI+1.9,'commoner',SOME),S('pray',0.3,-0.6,PI,'vendor',DAY),S('sit',-4.7,1.1,-PI/2,'elder',SOME),S('sit',-4.7,-6.2,-PI/2,'guard',SOME),S('sit',4.7,5.0,PI/2,'porter',DAY),S('sit',4.7,6.2,PI/2,'commoner',FEW),
    S('pray',-7.6,-4.2,PI*0.95,'elder',SOME),S('pray',7.7,-2.0,-PI/2,'porter',SOME),S('talk',7.2,2.6,0.4,'vendor',DAY),S('talk',7.4,1.5,PI+0.4,'porter',DAY),S('sweep',-1.0,-6.6,1,'servant',SWEEP),
    S('guard',-2.5,-13.3,0,'guard',WATCH,{out:true}),S('guard',2.5,-13.3,0,'guard',WATCH,{out:true})],
  lamps:[[0,2.0,2.2,2.9,1],[-3.9,1.2,7.8,1.0,1],[3.9,1.2,7.8,1.0,1],[-3.9,1.2,-6.9,0.9,1],[3.9,1.2,-6.9,0.9,1],[0,1.5,10.2,0.9,1],[-7.5,1.4,-4.4,0.9,1],[7.5,1.4,-4.2,0.9,1],[-8.2,1.4,1,0.7,1],[-7.4,2.5,7,0.8],[0,2.2,-10.4,0.9,1]],
  yardlamps:[[-3.9,2.3,-13.0,1.1],[3.9,2.3,-13.0,1.1]],
  *exterior(X,lod){
    const {k,B}=X,st=(q=1,id=12)=>k.mat(id,{color:BLACK.map(v=>v*q),seed:0.62});
    X.stairs(0,-13.5,6,1.1,-0.5,0.06);
    // two pylons that lean together over the way in, riven by a seam of red
    for(const s of [-1,1]){const P=(x,y,z)=>[s*x,y,z],lo=[[3.1,-13.0],[6.9,-13.0],[6.9,-8.9],[3.1,-8.9]],hi=[[2.6,-12.2],[4.7,-12.2],[4.7,-9.2],[2.6,-9.2]],top=s<0?12.6:14.2;
      st(1.1,1);for(let i=0;i<4;i++){const a=lo[i],b=lo[(i+1)%4],c=hi[(i+1)%4],d=hi[i],q=[P(a[0],-0.8,a[1]),P(b[0],-0.8,b[1]),P(c[0],top-(i%2)*1.3,c[1]),P(d[0],top,d[1])];s>0?k.quad(q[0],q[1],q[2],q[3]):k.quad(q[1],q[0],q[3],q[2])}
      if(lod<2){B.m(14,[0.9,0.05,0.02]);const seam=[[4.9,0.2],[5.2,1.9],[4.5,3.4],[4.8,5.2],[4.0,7.0],[4.3,8.4]];B.glow([1,0.16,0.03]);k.tube(seam.map(([x,y])=>P(x,y,-13.0+0.8*(y+0.8)/(top+0.8)-0.02)),0.07,{seg:5})}
      yield}
    st(1.25,1);k.box(-3.4,4.9,-12.9,3.4,5.7,-12.0);if(!lod)sunSign(X,0,5.4,-12.6,0.45);
    // the wall walk's broken teeth
    if(lod<2){const R=B.R;for(const [x0,z0,x1,z1] of [[-5.8,-8.6,-5.8,12.8],[5.8,-8.6,5.8,12.8],[-5.8,12.8,5.8,12.8]]){const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/1.7);for(let i=0;i<n;i++){const t=(i+0.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,h=0.9+R()*1.6;st(0.9+R()*0.4,1);k.push({x,y:10.4,z,yaw:x0===x1?PI/2:0});k.box(-0.55,0,-0.32,0.55,h*0.5,0.32);k.tri([0.55,h*0.5,-0.32],[-0.55,h*0.5,-0.32],[(R()-0.5)*0.6,h,-0.1]);k.tri([-0.55,h*0.5,0.32],[0.55,h*0.5,0.32],[(R()-0.5)*0.6,h,0.1]);k.pop()}yield}}
    // what breaks out over the altar: smooth at the foot, jagged at the tips, red through and through, and a glow at its root by night
    const C=[[0,4.2,1.35,8.6,0,0],[-1.5,3.0,0.85,5.6,-0.22,-0.1],[1.6,3.4,0.95,6.4,0.24,-0.06],[0.8,6.0,0.8,5.2,0.12,0.26],[-1.0,5.9,0.7,4.6,-0.16,0.24],[0.4,2.0,0.6,3.9,0.05,-0.34],[-2.6,4.8,0.5,3.2,-0.42,0.08],[2.7,5.0,0.5,3.4,0.44,0.10]];
    for(const [i,[x,z4,r0,h0,lx,lz]] of C.entries()){if(lod>1&&i>4)break;const z=z4-3.6,r=r0*1.15,h=h0*1.35;const n=6,y=10.35,a0=i*0.7,at=(q,t)=>[x+lx*h*t+Math.cos(a0+q/n*TAU)*r*(t<0.5?1:0.86),y+h*t,z+lz*h*t+Math.sin(a0+q/n*TAU)*r*(t<0.5?1:0.86)],tip=[x+lx*h+r*0.2,y+h,z+lz*h];
      k.mat(15,{color:RED.map(v=>v*(0.8+0.09*(i%5))),seed:0.2+i*0.1});for(let q=0;q<n;q++){const u=0.62+0.10*(q%2);k.quad(at(q+1,0),at(q,0),at(q,u),at(q+1,0.62+0.10*((q+1)%2)));k.tri(at(q+1,0.62+0.10*((q+1)%2)),at(q,u),tip)}}
    yield;
    if(lod)return;B.glow([1,0.14,0.04]);for(let i=0;i<9;i++){const a=i/9*TAU;B.ball(Math.cos(a)*2.9,10.5,0.6+Math.sin(a)*2.5,0.22,0.14,0.22,6,4)}
    portal(X,0,-12.6,2.6,3.7,[0.16,0.14,0.135],1);
    // slag and split stones at the foot of the walls, iron cressets by the door
    for(let i=0;i<22;i++){const s=i&1?1:-1,z=-6+B.R()*18,r=0.2+B.R()*0.5;k.mat(12,{color:BLACK.map(v=>v*(0.8+B.R()*0.7)),seed:B.R()});const q=B.R()*9;k.sphere(s*(9.9+B.R()*0.4),r*0.2-0.1,z,r,r*0.7,r*0.9,{seg:7,rings:5,noise:(a,b,c)=>1+0.25*Math.sin(a*5+q)*Math.sin(c*4-q)})}
    for(const s of [-1,1]){B.iron();for(let i=0;i<3;i++){const a=i/3*TAU;B.rod([[s*3.9+Math.cos(a)*0.35,-0.1,-13.7+Math.sin(a)*0.35],[s*3.9+Math.cos(a)*0.14,1.5,-13.7+Math.sin(a)*0.14]],0.03,5)}B.turned(s*3.9,1.45,-13.7,[[0.1,0],[0.34,0.3],[0.30,0.3],[0.1,0.1]],10);B.glow([1,0.30,0.04]);for(let i=0;i<5;i++)B.ball(s*3.9+Math.cos(i*2.4)*0.12,1.85+0.1*(i%3),-13.7+Math.sin(i*2.4)*0.12,0.09,0.2,0.09,6,5)}yield;
  },
};
