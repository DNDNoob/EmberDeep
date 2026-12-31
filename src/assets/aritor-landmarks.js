// Aritor's big buildings seen from outside, as builders name({seed,lod,...place fields}) -> BufferGeometry in the mesh format of
// docs/aritor.md: origin at the footprint's middle on the ground, front toward local -z, meters. lod 0 close, 1 mid, 2 skyline.
// LANDMARKS is the table places.js reads: {id:{build(o),steps(o),lods:3}}; steps is a generator returning the same geometry in
// slices (each a few ms), for building in idle time. The palace is in aritor-palace.js, shared pieces in aritor-masonry.js.
import {Kit} from './aritor-kit.js';
import {TAU} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';
import {palace,palaceSteps} from './aritor-palace.js';
import {sercie} from './aritor-sercie.js';
import {COL,marble,stone,gold,glass,paint,dark,drain,shell,deck,rectPath,circlePath,molding,entablature,column,balustrade,crenels,pediment,statue,niche,archPanel,dome,banner,lantern,pool,cypress,tree,weathered,ashlar} from './aritor-masonry.js';
import {leaves,blades,GREENS} from './aritor-wayside.js';
import {terrace} from './aritor-college.js';
import {ROOF} from '../aritor/college-roof.js';
import {quadTrees} from '../aritor/quad-trees.js';
import {gateWay,mouthWay} from './aritor-arena.js';
import {FLIGHT,MOUTHS,ROW,TEGA} from '../aritor/arena/shape.js';
export {palace};

const start=(o,mat=1)=>{const k=new Kit();k.mat(mat,{seed:((o.seed??1)*0.161)%1});return [k,o.lod|0,mulberry32((o.seed??1)*7919+11)]};
const maker=steps=>{const f=o=>drain(steps(o));f.steps=steps;return f};
// a wall running along local -z of length len, placed from (x0,z0) toward (x1,z1); its outside is on the right of travel reversed
const along=(k,x0,z0,x1,z1,y,fn)=>{const len=Math.hypot(x1-x0,z1-z0);k.push({x:x0,y,z:z0,yaw:Math.atan2(-(z1-z0),x1-x0)});fn(len);k.pop()};
// a slab of cloth stretched from a to b (a canopy or awning); stripes of two colors
function cloth(k,rows,color,wind=0.12){paint(k,color);k.id=6;k.sheet(rows,{wind});}
// a flag on a mast, streaming toward +x
function flag(k,x,y,z,h,w,color,trim,L){
  if(L>=2)return;gold(k);k.cyl(x,y,z,0.14,0.08,h,L?4:6);if(!L)k.sphere(x,y+h+0.15,z,0.22,0.22,0.22,{seg:8,rings:5});
  const n=L?3:8,row=(v)=>Array.from({length:n},(_,i)=>{const u=i/(n-1);return [x+u*w,y+h-v*w*0.55*(1-u*0.35)-u*w*0.14,z+Math.sin(u*7+x)*w*0.07*u]});
  for(const [a,b,c] of [[0,0.3,trim],[0.3,0.7,color],[0.7,1,trim]]){paint(k,c);k.id=6;k.sheet([row(a),row(b)],{wind:u=>u*0.55})}
}

/* ------------------------------------------------ the Barbitseum ------------------------------------------------ */
const GATES=[[-Math.PI/2,COL.red],[-Math.PI/2+TAU/5,COL.green],[-Math.PI/2+2*TAU/5,COL.purple],[-Math.PI/2+3*TAU/5,COL.cream],[-Math.PI/2+4*TAU/5,COL.black]];
const nearGate=(a,w)=>GATES.some(([g])=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<w);

// one tier of one bay of the outer arcade, facing -z, its face at z 0: pier faces, spandrels, the arch ring and its reveal
function bayArch(k,w,H,L,shade){
  const R=w*0.34,sp=H*0.78-R,n=L?4:10,X=w/2,D=1.5,curve=[];
  for(let i=0;i<=n;i++){const a=Math.PI*(1-i/n);curve.push([Math.cos(a)*R,sp+Math.sin(a)*R])}
  const q=(P,z=0)=>k.quad(...P.map(p=>[p[0],p[1],z]).reverse());
  stone(k,COL.stone);
  q([[-X,0],[-R,0],[-R,sp],[-X,sp]]);q([[R,0],[X,0],[X,sp],[R,sp]]);q([[-X,sp],[-R,sp],[-R,H],[-X,H]]);q([[R,sp],[X,sp],[X,H],[R,H]]);
  for(let i=0;i<n;i++){const a=curve[i],b=curve[i+1];q([a,b,[b[0],H],[a[0],H]])}
  // the reveal, then the shadowed gallery behind
  stone(k,COL.stone,shade);
  k.quad([-R,0,0],[-R,0,D],[-R,sp,D],[-R,sp,0]);k.quad([R,0,D],[R,0,0],[R,sp,0],[R,sp,D]);
  if(!L)for(let i=0;i<n;i++){const a=curve[i],b=curve[i+1];k.quad([a[0],a[1],0],[a[0],a[1],D],[b[0],b[1],D],[b[0],b[1],0])}
  if(L)return;
  // the raised ring of voussoirs, keystone and imposts
  marble(k,COL.warm);for(let i=0;i<n;i++){const a0=Math.PI*(1-i/n),a1=Math.PI*(1-(i+1)/n),P=(a,r)=>[Math.cos(a)*r,sp+Math.sin(a)*r,-0.14],o=R+0.38;
    k.quad(P(a1,R),P(a0,R),P(a0,o),P(a1,o));k.quad(P(a0,o),[P(a0,o)[0],P(a0,o)[1],0],[P(a1,o)[0],P(a1,o)[1],0],P(a1,o))}
  k.box(-0.24,sp+R-0.1,-0.3,0.24,sp+R+0.55,0,{faces:'nwet'});for(const s of [-1,1])k.box(s*R-0.3,sp-0.22,-0.24,s*R+0.3,sp,0.1,{faces:'nwetb'});
}

// what is in an arch of the arcade: below, grilles, plank doors, sellers' awnings and a lamp; above, a low stone rail, and cloths hung out by those who live for the games
function bayFill(k,w,H,t,i,R){
  const r=w*0.34,sp=H*0.78-r,q=(i*7+t*3)%8;
  if(t){marble(k,COL.warm);k.box(-r,0.92,0.18,r,1.06,0.46,{faces:'nt'});for(let x=-r+0.22;x<r;x+=0.44)k.box(x-0.08,0.06,0.24,x+0.08,0.92,0.4,{faces:'nwe'});
    if(q<3){k.mat(6,{color:[COL.red,COL.blue,COL.yellow,COL.green,COL.purple][(i+t)%5].map(c=>c*(0.8+R()*0.3)),y:0});const a=-r*0.8,b=r*0.8,n=5,z=j=>0.12-0.05*Math.sin(j*2.1);for(let j=0;j<n;j++){const x0=a+(b-a)*j/n,x1=a+(b-a)*(j+1)/n;k.quad([x1,-0.55-0.08*Math.sin(j+1),z(j+1)-0.27],[x0,-0.55-0.08*Math.sin(j),z(j)-0.27],[x0,1.1,z(j)],[x1,1.1,z(j+1)])}}
    if(q===5){k.mat(8,{color:[1,0.45,0.12],y:0.7,seed:0.5});k.sphere(0,sp+r-0.95,0.5,0.15,0.2,0.15,{seg:8,rings:6})}}
  else if(q<3){k.mat(15,{color:[0.05,0.047,0.045],y:0});for(let x=-r+0.2;x<r;x+=0.3){const y=sp+Math.sqrt(Math.max(0,r*r-x*x))-0.03;k.box(x-0.022,0,0.5,x+0.022,y,0.55,{faces:'nwe'})}for(const y of [0.5,1.9,sp])k.box(-r,y,0.47,r,y+0.07,0.5,{faces:'ntb'})}
  else if(q<5){k.mat(4,{color:[[0.13,0.085,0.05],[0.055,0.10,0.105],[0.16,0.045,0.03]][i%3],seed:R(),ao:0.9});archPanel(k,0,0,0.55,r*2,sp+r-0.02,10);k.mat(15,{color:[0.05,0.047,0.045]});for(const y of [0.7,2.3])k.box(-r+0.05,y,0.5,r-0.05,y+0.1,0.55,{faces:'ntb'})}
  else if(q<7){const c=[COL.red,COL.blue,COL.yellow][i%3],n=6;for(let j=0;j<n;j++){k.mat(6,{color:j&1?COL.cream:c,y:0});const x0=-r-0.1+(2*r+0.2)*j/n,x1=-r-0.1+(2*r+0.2)*(j+1)/n;k.quad([x1,2.35,-1.5],[x0,2.35,-1.5],[x0,2.95,0.1],[x1,2.95,0.1]);k.quad([x0,2.34,-1.5],[x1,2.34,-1.5],[x1,2.94,0.1],[x0,2.94,0.1]);k.quad([x1,2.1,-1.5],[x0,2.1,-1.5],[x0,2.35,-1.5],[x1,2.35,-1.5])}
    k.mat(4,{color:[0.17,0.11,0.06],seed:R()});for(const s of [-1,1])k.box(s*r-0.04,0,-1.5,s*r+0.04,2.35,-1.42,{faces:'nswe'});k.box(-r,0.78,-0.5,r,0.86,0.3,{faces:'nwetb'});for(const s of [-1,1])k.box(s*(r-0.15)-0.05,0,-0.42,s*(r-0.15)+0.05,0.78,-0.32,{faces:'nswe'});
    for(let j=0;j<7;j++){k.mat(j&1?3:15,{color:[[0.44,0.18,0.08],[0.62,0.36,0.10],[0.45,0.08,0.06],[0.20,0.26,0.12]][R()*4|0],seed:R()});const x=-r+0.3+j*(2*r-0.6)/6,h=0.14+R()*0.2;k.lathe([[0.001,0],[0.09,0],[0.12,h*0.5],[0.06,h],[0.001,h]],7,{x,y:0.86,z:-0.15+R()*0.25})}}
}

// a gate: a pavilion standing out from the wall, one tall arch with bronze-bound doors, twin columns, pediment and its banner
function gatePavilion(k,color,L){
  const W=16,z=-1.9;
  stone(k,COL.stone);k.box(-W/2,0,z,-4.4,19.2,1,{faces:'nwe'});k.box(4.4,0,z,W/2,19.2,1,{faces:'nwe'});
  k.box(-4.4,11.4,z,4.4,19.2,1,{faces:'nb'});
  marble(k,COL.warm);if(!L){k.push({z:z+0.35});k.arch(8.8,11.4,0.7,0.9,{seg:14,top:11.4,stone:{id:2,color:COL.marble}});k.pop()}
  if(L){k.mat(4,{color:[0.05,0.035,0.022],ao:0.6});archPanel(k,0,0,z+0.9,8.8,11.3,4)}   // (close by one walks in: gateWay, aritor-arena.js)
  for(const s of [-1,1])for(const x of [5.3,7.2])column(k,s*x,0,z-0.75,12.4,0.55,L,{color:COL.marble});
  entablature(k,-W/2,z-1.5,W/2,1,12.4,1.7,L,{out:0.7,frieze:color,top:true});
  if(!L)for(const s of [-1,1])niche(k,s*6.2,14.8,z,2.2,3.8,L);
  entablature(k,-W/2,z,W/2,1,19.2,1.5,L,{out:0.8,dentils:false});
  pediment(k,-W/2-0.4,W/2+0.4,20.7,3.6,z-0.3,1.5,L,{color:COL.marble,roof:COL.tile});
  banner(k,0,19,z-0.35,4.6,6.6,0,color,COL.yellow,L);
  for(const s of [-1,1]){flag(k,s*(W/2-0.8),20.7,0,6,3.4,color,COL.yellow,L);lantern(k,s*8.6,0,z-1.6,3,L)}
}

// the Watch Tower from the sand to well above the rim, with its gallery, gadostone spotlight and flags
function watchTower(k,L){
  const seg=L?L>1?6:8:8,cyl=(r0,r1,y,h,caps=false)=>k.cyl(0,y,0,r0,r1,h,seg,{smooth:false,phase:Math.PI/8,caps});
  stone(k,COL.darkstone);cyl(7.4,6.8,0,3.4,'top');stone(k,COL.stone);cyl(5.4,4.4,3.4,26);
  if(L<2){for(const y of [11,20]){marble(k,COL.warm);cyl(5.6,5.6,y,0.6,true)}
    for(let i=0;i<4;i++){const a=i*TAU/4+Math.PI/4;k.push({yaw:a});glass(k,0.5);for(const y of [6,14,23]){const r=4.95-y*0.036;archPanel(k,0,y,-r,1,2.6,4)}k.pop()}}
  marble(k);k.lathe([[4.4,29.4],[6.6,31.2],[6.8,31.6],[6.8,32.2]],L>1?6:16,{smooth:false});deck(k,-4.6,-4.6,4.6,4.6,32.18);k.disc(0,32.2,0,6.8,L>1?6:16);
  if(L<2)balustrade(k,circlePath(0,0,6.4,8),32.2,L,{closed:true,h:1.1,every:99,balls:false,space:1});
  for(let i=0;i<(L>1?4:8);i++){const a=TAU*(i+0.5)/(L>1?4:8);column(k,Math.cos(a)*4.2,32.2,Math.sin(a)*4.2,5,0.35,L)}
  marble(k);cyl(5.2,5.2,37.2,0.8,true);k.mat(11,{color:COL.lead});cyl(5.4,0.5,38,4.4);
  // the gadostone spotlight, trained on the sand
  gold(k);k.cyl(0,32.2,0,0.5,0.35,2,6);k.push({y:35,yaw:0});k.tube([[0,0.1,1],[0,-0.6,-2.9]],f=>0.8+f*0.6,{seg:L?5:12,caps:false});glass(k,1.6);k.sphere(0,-0.55,-2.9,1.35,1.35,0.5,{seg:L?5:12,rings:L?3:7});k.pop();
  gold(k);k.lathe([[0.6,0],[0.2,1.4],[0.55,2],[0,3.4]],L?4:8,{y:42.2});
  if(L<2)for(let i=0;i<4;i++){const a=TAU*i/4;flag(k,Math.cos(a)*5.4,37.8,Math.sin(a)*5.4,6.2,4,i%2?COL.blue:COL.red,COL.yellow,L)}
  else for(const s of [-1,1]){paint(k,COL.blue);k.id=6;k.sheet([[[s*5.2,44,0],[s*8.6,43,0]],[[s*5.2,41.6,0],[s*8.6,42,0]]],{wind:0.3})}
}

function* barbitseumSteps(o={}){
  const [k,L,rnd]=start(o),R=(o.r||90)-1.1,H=6.4,N=L>1?20:L?60:90,step=TAU/N;
  if(L<2){
    const chord=2*R*Math.sin(step/2);
    for(let i=0;i<N;i++){const a=-Math.PI/2+step*(i+0.5),gate=nearGate(a,0.092);
      k.push({x:Math.cos(a)*R*Math.cos(step/2),z:Math.sin(a)*R*Math.cos(step/2),yaw:-a-Math.PI/2});
      if(!gate){for(let t=0;t<3;t++){k.push({y:t*H});bayArch(k,chord,H,L,0.7);if(!L)bayFill(k,chord,H,t,i,rnd);k.pop()}
        // the attic: a small window between pilasters
        stone(k,COL.stone);k.wall(chord/2,0,-chord/2,0,19.2,22);if(!L){glass(k,0.25);archPanel(k,0,19.8,-0.05,1,1.5,4)}
        if(!L&&i%3===0)statue(k,0,7.2,0.8,0,0.95,L,{plinth:0.2})}
      k.pop();if(i%3===2)yield}
    // attached columns between the bays, in three orders
    for(let i=0;i<N;i++){const a=-Math.PI/2+step*i;if(nearGate(a,0.082))continue;const x=Math.cos(a)*(R+0.12),z=Math.sin(a)*(R+0.12);
      k.push({x,z,yaw:-a-Math.PI/2});
      for(let t=0;t<3;t++){if(!L){k.push({y:t*H});marble(k,COL.warm);k.box(-0.5,0,-0.45,0.5,0.8,0.1,{faces:'nwet'});k.lathe([[0.34,0.8],[0.33,2.8],[0.27,5.1]],8,{arc:[Math.PI,TAU],sides:false});k.lathe([[0.28,5.1],[0.34,5.3],[0.48,5.65]],8,{arc:[Math.PI,TAU],sides:false});k.box(-0.56,5.65,-0.55,0.56,5.95,0.1,{faces:'nwetb'});k.pop()}
          else{marble(k,COL.warm);k.box(-0.3,t*H,-0.35,0.3,t*H+5.9,0,{faces:'nwe'})}}
      marble(k,COL.warm);k.box(-0.35,19.2,-0.3,0.35,22,0,{faces:'nwe'});k.pop();if(i%8===7)yield}
  }else{
    stone(k,COL.stone);k.cyl(0,0,0,R,R,22,N,{smooth:false,caps:false});
    k.mat(1,{color:COL.darkstone,ao:0.45});for(let i=0;i<N;i++){const a=step*(i+0.5);k.push({yaw:-a-Math.PI/2});const z=-R*Math.cos(step/2)-0.08,x=R*step*0.3;for(const y of [1,7.4,13.8])k.quad([x,y,z],[-x,y,z],[-x,y+4.2,z],[x,y+4.2,z]);k.pop()}
  }
  if(!L)weathered(k,0,{foot:2.6,drips:[6,12.4,18.8,21.6],reach:2.6});
  // the shadowed gallery wall behind the arcade
  if(L<2){k.mat(1,{color:[0.20,0.165,0.12],ao:0.5});if(L)k.lathe([[R-1.55,0],[R-1.55,19.2]],N);else{k.lathe([[R-1.55,7.6],[R-1.55,19.2]],N);for(const [g] of GATES)k.lathe([[R-1.55,0],[R-1.55,7.6]],18,{arc:[g+0.06,g+TAU/5-0.06],sides:false})}}
  // the moldings that ring it, the wall's top and its inner face
  const ring=(r)=>circlePath(0,0,r,L>1?20:L?60:90,-Math.PI/2,-Math.PI/2+TAU);
  marble(k,COL.warm);for(const [y,h,out] of [[6,0.8,0.6],[12.4,0.8,0.6],[18.8,0.9,0.8],[21.6,0.8,0.9]]){molding(k,ring(R),y,h,out,L);yield}
  stone(k,COL.stone);k.disc(0,22.4,0,R+0.2,L>1?20:L?60:90,{inner:R-2.4});
  k.lathe([[R-2.4,22.4],[R-2.4,19]],L>1?20:L?60:90);
  if(!L){marble(k);for(let i=0;i<N/2;i++){const a=TAU*(i+0.25)/(N/2);k.lathe([[0.45,22.4],[0.5,22.9],[0.2,23.2],[0.38,23.7],[0,24.3]],6,{x:Math.cos(a)*(R-1),z:Math.sin(a)*(R-1)})}}
  // the stands sloping in to the fifteen foot wall round the sand
  const seg=L>1?20:L?48:128,n=L>1?3:L?8:26,pr=[[R-2.4,19]],r1=45,y1=4.6,dr=(R-2.4-r1)/n,dy=(19-y1)/n;
  for(let i=0;i<n;i++){const r=R-2.4-dr*i,y=19-dy*i;if(L<2)pr.push([r-dr,y],[r-dr,y-dy]);else pr.push([r-dr,y-dy])}
  if(L){stone(k,COL.warm);k.lathe(pr,seg,{smooth:false});stone(k,COL.stone);k.lathe([[r1,y1],[r1,0]],seg)}
  else{
    // close by the seats are open where the gates' flights come up among them, and the wall where fighters and beasts come out
    const cut=r=>2*Math.round((R-2.4-r)/ROW),c0=cut(FLIGHT.open),c1=cut(FLIGHT.to),d=2.7/58.5,m=1.5/r1;stone(k,COL.warm);
    k.lathe(pr.slice(0,c0+1),seg,{smooth:false});k.lathe(pr.slice(c1),seg,{smooth:false});yield;
    for(const [g] of GATES)k.lathe(pr.slice(c0,c1+1),28,{smooth:false,arc:[g+d,g+TAU/5-d],sides:false});
    for(const q of MOUTHS){stone(k,COL.stone);k.lathe([[r1,y1],[r1,0]],14,{arc:[q.a+m,q.a+TAU/10-m],sides:false});k.lathe([[r1,y1],[r1,3.3]],2,{arc:[q.a-m,q.a+m],sides:false});
      k.push({yaw:-q.a-Math.PI/2});mouthWay(k,q.school===TEGA);k.pop()}
    yield;for(const [i,[g,color]] of GATES.entries()){k.push({yaw:-g-Math.PI/2});gateWay(k,color,i);k.pop();yield}
  }
  if(L<2){marble(k);k.lathe([[r1+0.7,y1],[r1+0.7,y1+0.9],[r1,y1+0.9],[r1,y1]],seg,{smooth:false});
    // stairs up through the seats and the dark mouths into the sand
    for(let i=0;i<10;i++){const a=TAU*(i+0.5)/10-Math.PI/2;k.push({yaw:-a-Math.PI/2});if(L){dark(k);archPanel(k,0,0,-r1+0.1,3,3.6,4)}
      stone(k,COL.stone,0.85);k.quad([1,y1+0.95,-r1-0.7],[-1,y1+0.95,-r1-0.7],[-1,19.15,-(R-2.5)],[1,19.15,-(R-2.5)]);k.pop()}}
  paint(k,COL.sand);k.mat(15,{color:COL.sand});k.disc(0,0.08,0,r1,seg);
  yield;
  // the noble section on the east side: a marble box under a striped canopy
  const arc=(r,y,n2,a0=-0.55,a1=0.55)=>Array.from({length:n2},(_,i)=>{const a=a0+(a1-a0)*i/(n2-1);return [Math.cos(a)*r,y,Math.sin(a)*r]});
  const stripes=L>1?3:10;for(let i=0;i<stripes;i++){const a0=-0.55+1.1*i/stripes,a1=a0+1.1/stripes,m=L?2:3,color=i%2?COL.yellow:COL.blue;
    cloth(k,[arc(R-2.6,26.5,m,a0,a1),arc(71,23.6,m,a0,a1),arc(56,19.5,m,a0,a1)],color,0.1)}
  if(L<2){for(let i=0;i<=6;i++){const a=-0.55+1.1*i/6,c=Math.cos(a),s=Math.sin(a);gold(k);k.cyl(c*56,8,s*56,0.18,0.14,11.6,5,{caps:false});k.cyl(c*(R-2.6),19,s*(R-2.6),0.2,0.16,7.6,5,{caps:false})}
    marble(k);k.lathe([[55,7.6],[55,9.4],[53.6,9.6]],L?12:32,{arc:[-0.55,0.55],smooth:false,sides:false});balustrade(k,circlePath(0,0,55.2,L?8:20,-0.55,0.55),9.4,L,{h:1,every:12});
    if(!L)for(let i=0;i<5;i++){const a=-0.4+i*0.2;banner(k,Math.cos(a)*54.8,9.2,Math.sin(a)*54.8,2.4,3.8,-a+Math.PI/2,COL.blue,COL.yellow,L,{bar:false})}}
  yield;
  // banners of Kosh from the attic, and flags along the rim
  if(L<2)for(let i=0;i<N;i+=L?6:6){const a=-Math.PI/2+step*(i+3.5);if(nearGate(a,0.13))continue;banner(k,Math.cos(a)*(R+0.85),18.7,Math.sin(a)*(R+0.85),3.2,9+rnd()*0.6,-a-Math.PI/2,COL.blue,COL.yellow,L);
    flag(k,Math.cos(a)*(R-1),22.4,Math.sin(a)*(R-1),5.6,3.2,COL.blue,COL.yellow,L);yield}
  for(const [a,color] of GATES){
    k.push({x:Math.cos(a)*(R-0.6),z:Math.sin(a)*(R-0.6),yaw:-a-Math.PI/2});
    if(L<2)gatePavilion(k,color,L);
    else{stone(k,COL.stone);k.box(-8,0,-1.9,8,20.7,1,{faces:'nwet'});dark(k);k.quad([4.4,0,-2],[-4.4,0,-2],[-4.4,11,-2],[4.4,11,-2]);paint(k,color);k.id=6;k.quad([2.3,12,-2.1],[-2.3,12,-2.1],[-2.3,19,-2.1],[2.3,19,-2.1])}
    k.pop();yield}
  // the bench where one waits, beside the chief gate
  if(!L){marble(k,COL.warm);for(const x of [-13,13]){k.box(x-1.8,0.35,-R-1.1,x+1.8,0.52,-R-0.4);for(const s of [-1.4,1.4])k.box(x+s-0.2,0,-R-1,x+s+0.2,0.35,-R-0.5)}}
  watchTower(k,L);
  return yield* k.buildSteps();
}
export const barbitseum=maker(barbitseumSteps);

/* ------------------------------------------------ the library ------------------------------------------------ */
// one of the four corner towers, to 60 m
function libTower(k,x,z,L){
  const r=11,a=x-r,b=z-r,c=x+r,d=z+r;
  marble(k,COL.warm);shell(k,a,b,c,d,2.4,48,{fh:6.4,bay:5.5,kind:3});
  entablature(k,a,b,c,d,48,2,L,{out:1,frieze:COL.shade,dentils:false,top:false});
  marble(k,COL.warm);shell(k,a+1,b+1,c-1,d-1,50,56,{fh:6,bay:4,kind:2,doors:false});entablature(k,a+1,b+1,c-1,d-1,56,1.2,L,{out:0.8,dentils:false,frieze:COL.shade});
  k.mat(11,{color:COL.lead});k.lathe([[r*1.3,0],[r*0.75,3],[0.5,6.6],[0,7]],4,{x,y:57.2,z,arc:[Math.PI/4,TAU+Math.PI/4],smooth:false});
  gold(k);k.lathe([[0.7,0],[0.2,1],[0.6,1.6],[0,3.2]],L?4:8,{x,y:63.8,z});
  if(L<2)for(const [px,pz] of [[a+0.7,b+0.7],[c-0.7,b+0.7],[a+0.7,d-0.7],[c-0.7,d-0.7]])k.lathe([[0.7,0],[0.3,1],[0.6,1.6],[0,3]],L?4:8,{x:px,y:50,z:pz});
}
// the giant order between the windows of one long face: pilasters through floors 2 to 6
function pilasters(k,len,L){
  const n=Math.round(len/11);
  for(let i=0;i<=n;i++){const x=i*len/n;marble(k,COL.marble);k.box(x-0.7,8.8,-0.55,x+0.7,39.4,0,{faces:'nwe'});
    if(!L){k.box(x-0.95,8.8,-0.75,x+0.95,10,0,{faces:'nwet'});k.box(x-1,37.8,-0.8,x+1,39.4,0,{faces:'nwetb'});k.box(x-0.85,42,-0.4,x+0.85,45.6,0,{faces:'nwe'});
      if(i<n&&i%2===0){gold(k);k.sphere(x+len/n/2,43.8,-0.1,1,1,0.3,{seg:10,rings:6})}}}
}
function* librarySteps(o={}){
  const [k,L]=start(o,2),w=(o.w||220)/2,d=(o.d||160)/2,rise=o.rise??2.4,X=w-2,Z=d-8;
  // plinth, main block, and the taller ground floor's rustication
  stone(k,COL.stone);k.box(-w+1,-3,-Z-1,w-1,rise,d-1,{faces:'nswet'});
  if(L<2)molding(k,rectPath(-w+1,-Z-1,w-1,d-1),rise-0.5,0.5,0.4,L);
  marble(k);shell(k,-X,-Z,X,d-2,rise,48,{fh:(48-rise)/7,bay:5.5,kind:3});
  for(const [y,h,out] of [[8.4,0.9,0.7],[39.4,1.2,1],[45.8,2.2,1.6]]){marble(k,COL.warm);molding(k,rectPath(-X,-Z,X,d-2),y,h,out,L);yield}
  if(L<2){for(const [x0,z0,x1,z1] of [[-X+22,-Z,-42,-Z],[42,-Z,X-22,-Z],[X,-Z+22,X,d-22],[X-22,d-2,-X+22,d-2],[-X,d-22,-X,-Z+22]]){along(k,x0,z0,x1,z1,0,len=>pilasters(k,len,L));yield}}
  // flat roof, parapet, skylights over the reading rooms
  k.mat(11,{color:COL.lead2});deck(k,-X,-Z,X,d-2,48);
  if(L<2){for(const p of [[[-X+22,-Z+0.4],[X-22,-Z+0.4]],[[X-0.4,-Z+22],[X-0.4,d-22]],[[X-22,d-2.4],[-X+22,d-2.4]],[[-X+0.4,d-22],[-X+0.4,-Z+22]]]){balustrade(k,p,48,L,{h:1.3,every:11,space:0.9});yield}
    for(const sx of [-1,1])for(let i=0;i<4;i++){const x=sx*(52+i*13);k.mat(2,{color:COL.shade});k.box(x-4,48,-34,x+4,49.2,38,{faces:'nswe'});glass(k,0.3);k.gable(x-4,-34,x+4,38,49.2,2.2,{over:0,ridge:false})}}
  for(const sx of [-1,1])for(const sz of [-1,1]){libTower(k,sx*(w-11),sz*(d-11)+(sz<0?0:0),L);yield}
  // the pillared portico on the street
  const z=-d+2.6,h=31;
  for(let i=0;i<12;i++){column(k,-36+i*72/11,rise,z,h,1.55,L,{flutes:L?0:20,seg:16,color:COL.white});if(!L&&i%2)yield}
  marble(k,COL.shade);deck(k,-40,-d+0.4,40,-Z,rise+0.05);
  entablature(k,-40,-d+0.4,40,-Z,rise+h,4.6,L,{out:1.5});
  pediment(k,-41.4,41.4,rise+h+4.6,9.6,-d+0.4,-Z+2,L,{color:COL.marble});
  // three gilded doors with niches and banners between
  for(const x of [-18,0,18]){const s=x?0.8:1;marble(k,COL.warm);k.box(x-6*s,rise,-Z-0.6,x+6*s,rise+15*s,-Z,{faces:'nwet'});gold(k);archPanel(k,x,rise,-Z-0.66,8*s,13.4*s,L?4:12);dark(k,[0.09,0.055,0.02]);archPanel(k,x,rise,-Z-0.72,5*s,8*s,L?3:8)}
  if(L<2){for(const x of [-31,31])niche(k,x,rise+3,-Z-0.05,5,10,L);
    for(const x of [-29.5,-9.8,9.8,29.5])banner(k,x,rise+29,-Z-0.8,3.6,12,0,COL.blue,COL.yellow,L);
    for(const s of [-1,1]){statue(k,s*47,0,-d+1.6,0,2,L);lantern(k,s*39,rise,-d+1.2,3.4,L)}}
  yield;
  // the steps (the plan's deck: z -d-16..-d, up to the floor) with cheek blocks
  marble(k,COL.warm);if(L<2)k.stairs(90,rise/(L?4:12),16/(L?4:12),L?4:12,{z:-d-16});else k.quad([-45,0,-d-16],[45,0,-d-16],[45,rise,-d],[-45,rise,-d]);
  for(const s of [-1,1]){k.box(s*45,-1,-d-14,s*51,rise+0.8,-d+0.3,{faces:'nswet'});if(L<2){statue(k,s*48,rise+0.8,-d-10,0,1.4,L,{plinth:0.6,gilt:true});lantern(k,s*48,rise+0.8,-d-3,2.6,L)}}
  // the dome over the open atrium: drum, colonnade, gilded ribs, lantern to 70 m
  marble(k,COL.warm);k.cyl(0,48,0,36,36,2,L>1?12:L?24:64);
  marble(k);k.win({bay:5.4,floor:6.4,kind:2});k.lathe([[29,50],[29,56.4]],L>1?12:L?24:64);k.win(null);
  if(L<2)for(let i=0,n=L?16:32;i<n;i++){const a=TAU*(i+0.5)/n;column(k,Math.cos(a)*32.6,50,Math.sin(a)*32.6,6.4,0.7,L);if(i%6===5)yield}
  marble(k);k.lathe([[29,56.4],[33.8,56.4],[34.4,57.4],[34.4,58],[28,58.2]],L>1?12:L?24:64);
  yield;
  dome(k,0,58,0,28,9.5,L,{color:COL.lead2,ribs:24,lantern:L<2?6:0,seg:L?L>1?12:32:80});
  if(L>=2){marble(k);k.cyl(0,66,0,4,4,2.5,6,{caps:false});gold(k);k.lathe([[4,0],[0,4]],6,{y:68.5})}
  return yield* k.buildSteps();
}
export const library=maker(librarySteps);

/* ------------------------------------------------ college and quad ------------------------------------------------ */
function* collegeSteps(o={}){
  const [k,L,rnd]=start(o),w=(o.w||80)/2,d=(o.d||20)/2,floors=o.floors||3,fh=3.4,H=floors*fh,z0=-d+1.2;
  stone(k,COL.darkstone);k.box(-w,-3,-d,w,0.5,d,{faces:'nswet'});
  stone(k,COL.stone);shell(k,-w+0.3,z0,w-0.3,d-0.3,0.5,H,{fh,bay:3.6,kind:2});
  marble(k,COL.warm);molding(k,rectPath(-w+0.3,z0,w-0.3,d-0.3),fh+0.2,0.4,0.25,L);molding(k,rectPath(-w+0.3,z0,w-0.3,d-0.3),H-0.6,0.6,0.55,L);
  k.mat(3,{color:o.seed%2?COL.tile2:COL.tile});const rh=Math.min(4.6,d*0.55);if(o.terrace)k.gable(-w+0.3,z0,ROOF.x0-0.5,d-0.3,H,rh,{over:0.65,ridge:!L,end:{id:1,color:COL.stone}});else k.hip(-w+0.3,z0,w-0.3,d-0.3,H,rh,{over:0.65,ridge:!L});
  yield;
  if(L<2){
    // buttress pilasters and chimneys
    const n=Math.round(w*2/10.8);for(let i=0;i<=n;i++){const x=-w+0.8+(w*2-1.6)*i/n;if(Math.abs(x)<8)continue;marble(k,COL.warm);k.box(x-0.45,0.5,z0-0.4,x+0.45,H-0.6,z0,{faces:'nwe'});k.box(x-0.4,0.5,d-0.3,x+0.4,H-0.6,d,{faces:'swe'})}
    for(const x of o.terrace?[-w*0.62,-w*0.3,11]:[-w*0.62,-w*0.3,w*0.3,w*0.62]){stone(k,COL.darkstone);k.box(x-0.6,H,1,x+0.6,H+5.4,2.2,{faces:'nswet'});k.box(x-0.75,H+5.4,0.85,x+0.75,H+5.7,2.35)}
  }
  yield;
  // the entrance bay: taller, with a doorway, columns and a pediment
  marble(k);k.win({bay:3.4,floor:fh,wall:H+1.2,kind:2});k.wall(6.5,-d+0.4,-6.5,-d+0.4,0.5,H+1.2);k.win(null);k.wall(6.5,0,6.5,-d+0.4,0.5,H+1.2);k.wall(-6.5,-d+0.4,-6.5,0,0.5,H+1.2);
  marble(k,COL.warm);molding(k,[[-6.5,-d+0.4],[6.5,-d+0.4]],H+0.6,0.6,0.5,L,false);
  pediment(k,-7,7,H+1.2,3.2,-d+0.2,1,L,{roof:COL.tile});
  k.box(-2.6,0.5,-d+0.1,2.6,4.6,-d+0.4,{faces:'nwet'});dark(k,[0.08,0.045,0.02]);archPanel(k,0,0.5,-d+0.04,3.2,3.8,L?4:10);
  for(const s of [-1,1]){column(k,s*3.4,0.5,-d+0.35,H-1.4,0.34,L,{color:COL.white});if(L<2){banner(k,s*5.1,H-0.4,-d+0.2,1.4,Math.min(5,H*0.45),0,o.seed%2?COL.blue:COL.red,COL.yellow,L);lantern(k,s*7.6,0,-d+0.3,2.6,L)}}
  if(!L){marble(k);k.stairs(6,0.17,0.3,3,{z:-d-0.9})}
  if(o.terrace){yield;terrace(k,L,H);yield}
  // a bell cote on the ridge of the longer halls
  if(w>35){const y=H+Math.min(4.6,d*0.55)-0.4;marble(k);k.box(-2,y,-1.6,2,y+2,1.6,{faces:'nswet'});for(const [x,z] of [[-1.5,-1.1],[1.5,-1.1],[-1.5,1.1],[1.5,1.1]])column(k,x,y+2,z,2.6,0.2,L);
    k.box(-2.1,y+4.6,-1.7,2.1,y+5,1.7);dome(k,0,y+5,0,1.8,1.8,L,{ribs:8,gilt:true,seg:L?8:20});gold(k);k.sphere(0,y+3.6,0,0.6,0.7,0.6,{seg:8,rings:5});k.cyl(0,y+6.7,0,0.12,0.02,1.4,5)}
  return yield* k.buildSteps();
}
export const college=maker(collegeSteps);

function* quadSteps(o={}){
  const [k,L,rnd]=start(o,2),w=(o.w||104)/2,d=(o.d||84)/2;
  k.mat(15,{color:COL.lawn});deck(k,-w,-d,w,d,0.1);
  marble(k,COL.shade);for(const [a,b,c,e] of [[-3,-d,3,-9],[-3,9,3,d],[-w,-3,-9,3],[9,-3,w,3],[-w,-d,w,-d+3.5],[-w,d-3.5,w,d],[-w,-d+3.5,-w+3.5,-3],[w-3.5,-d+3.5,w,-3],[-w,3,-w+3.5,d-3.5],[w-3.5,3,w,d-3.5]])deck(k,a,b,c,e,0.17);
  k.disc(0,0.18,0,10,L?16:40,{inner:5.4});
  if(L>=2)return yield* k.buildSteps();
  // the fountain
  marble(k,COL.warm);k.lathe([[5.4,0],[5.5,0.35],[5.8,0.45],[5.8,0.65],[5,0.65],[5,0.2]],L?10:32);
  k.mat(9,{color:[0.02,0.12,0.14]});k.disc(0,0.45,0,5,L?10:32);
  marble(k);k.lathe([[1,0.2],[0.55,0.9],[0.45,1.8],[1.9,2.3],[2,2.5],[1.5,2.45]],L?8:20);k.mat(9,{color:[0.02,0.12,0.14]});k.disc(0,2.42,0,1.55,L?8:20);
  statue(k,0,2.3,0,0,0.8,L,{plinth:0.4,gilt:true});
  yield;
  // (the city plants real trees at these spots and asks for none here)
  if(o.trees!==false)for(const t of quadTrees(o))tree(k,t.x,0,t.z,t.r,L,t.kind==='olive'?[0.08,0.12,0.025]:undefined);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(const [x,z] of [[sx*13,sz*13],[sx*22,sz*20]]){k.mat(10,{color:COL.leaf,y:0.03});k.sphere(x,0.3,z,1.4,0.8,1.4,{seg:8,rings:5,noise:(a,b,c)=>1+0.2*Math.sin(a*9)*Math.sin(c*7)});if(!L){k.mat(10,{color:COL.flower,y:0.03});for(let i=0;i<7;i++)k.sphere(x+rnd()*2-1,0.8+rnd()*0.25,z+rnd()*2-1,0.16,0.16,0.16,{seg:5,rings:3})}}
    // benches along the walks
    for(const [x,z,yaw] of [[sx*4,sz*22,sx*Math.PI/2],[sx*24,sz*4,sz>0?0:Math.PI]]){k.push({x,z,yaw});marble(k);k.box(-1.3,0.34,-0.3,1.3,0.48,0.3);k.box(-1.1,0,-0.25,-0.8,0.34,0.25);k.box(0.8,0,-0.25,1.1,0.34,0.25);if(!L)k.box(-1.3,0.48,0.2,1.3,0.95,0.32);k.pop()}
    lantern(k,sx*8,0,sz*8,2.4,L);
    yield}
  return yield* k.buildSteps();
}
export const quad=maker(quadSteps);

/* ------------------------------------------------ Tega School and the other schools ------------------------------------------------ */
// a range built into the school's wall: windows only on the yard side (local -z), a lean-to roof falling into the yard
function range(k,x0,x1,depth,h,roof,wall,L){
  k.mat(0,{color:wall});k.win({bay:2.8,floor:h/2,wall:h,kind:1});k.wall(x1,-depth,x0,-depth,0,h);k.win(null);
  k.wall(x0,-depth,x0,0,0,h);k.wall(x1,0,x1,-depth,0,h);k.wall(x0,0,x1,0,3,h+1.4);
  k.tri([x0,h,-depth],[x0,h,0],[x0,h+1.4,0]);k.tri([x1,h,0],[x1,h,-depth],[x1,h+1.4,0]);
  k.mat(3,{color:roof});k.quad([x0-0.2,h+1.4+0.04,0.06],[x1+0.2,h+1.4+0.04,0.06],[x1+0.2,h-0.14,-depth-0.6],[x0-0.2,h-0.14,-depth-0.6]);
  k.mat(4,{color:COL.timber});k.quad([x1+0.2,h-0.26,-depth-0.6],[x0-0.2,h-0.26,-depth-0.6],[x0-0.2,h-0.14,-depth-0.6],[x1+0.2,h-0.14,-depth-0.6]);
}
// the skideram tree of the schools' yards: a twisted trunk and wide flat crowns that show over the wall
export function skideramTree(k,tx,tz,L){
  k.mat(4,{color:COL.bark});k.tube([[tx,0,tz],[tx+0.5,1.6,tz+0.2],[tx-0.2,3.2,tz-0.3],[tx+0.3,4.9,tz]],f=>0.75-f*0.42,{seg:L?5:9});
  const lump=(a,b,c)=>1+0.15*Math.sin(a*8)*Math.sin(b*7)*Math.sin(c*9+1);
  for(const [dx,y,dz,r] of [[2.6,5.4,0.6,2.2],[-2.4,5,1,2],[0.4,6.6,-1.2,2.6],[-0.6,5.6,2.2,1.8],[1.2,4.8,-2.4,1.6]]){k.mat(4,{color:COL.bark});k.tube([[tx,3.2,tz],[tx+dx*0.5,y-0.6,tz+dz*0.5],[tx+dx,y,tz+dz]],f=>0.28-f*0.18,{seg:5,caps:false});
    k.mat(10,{color:[0.06,0.12,0.045],y:0.14});k.sphere(tx+dx,y+0.3,tz+dz,r,r*0.42,r,{seg:L?6:11,rings:L?4:7,noise:lump})}
}
function school_(k,L,rnd,{w,d,wall,roof,banners,mirror,fine}){
  const X=w/2,Z=d/2,T=0.7,H=3.05;
  // the ten foot wall with its coping and spikes turned inward
  stone(k,COL.stone);
  for(const [a,b,c,e] of [[-X,-Z,-2.6,-Z+T],[2.6,-Z,X,-Z+T],[-X,Z-T,X,Z],[-X,-Z+T,-X+T,Z-T],[X-T,-Z+T,X,Z-T]]){stone(k,COL.stone);k.box(a,-2,b,c,H,e,{faces:'nswe'});marble(k,COL.shade);k.box(a-0.08,H,b-0.08,c+0.08,H+0.22,e+0.08)}
  if(!L){dark(k,[0.03,0.028,0.025]);for(let x=-X+1;x<X-0.8;x+=0.8){if(Math.abs(x)<3.4)continue;k.tube([[x,H+0.2,-Z+0.5],[x,H+0.55,-Z+1]],f=>0.05*(1-f*0.9),{seg:4,caps:false})}}
  // the gate
  marble(k,COL.warm);for(const s of [-1,1]){k.box(s*2.6-0.55,0,-Z-0.15,s*2.6+0.55,4.2,-Z+T+0.15,{faces:'nswet'});if(L<2){k.box(s*2.6-0.68,4.2,-Z-0.28,s*2.6+0.68,4.45,-Z+T+0.28);lantern(k,s*2.6,4.45,-Z+0.35,0.25,L)}}
  k.box(-2.05,3.4,-Z,2.05,4,-Z+T);if(L<2){paint(k,banners);k.box(-1.2,4,-Z+0.1,1.2,4.9,-Z+0.5);gold(k);k.sphere(0,4.45,-Z+0.05,0.32,0.32,0.1,{seg:10,rings:6})}
  k.mat(4,{color:COL.timber,ao:0.8});k.box(-2.05,0,-Z+0.25,2.05,3.4,-Z+0.45,{faces:'ns'});
  if(!L){dark(k);for(const y of [0.5,1.7,2.9])k.box(-2,y,-Z+0.2,2,y+0.14,-Z+0.25,{faces:'ntb'});k.box(-0.05,0,-Z+0.2,0.05,3.4,-Z+0.25,{faces:'nwe'})}
  // the ranges built into the wall: a long hall at the back, barracks down one side, a shorter one opposite
  k.push({z:Z-0.02});range(k,-X+0.02,X-0.02,7.5,5.9,roof,wall,L);k.pop();
  k.push({x:-mirror*(X-0.03),z:-3.8,yaw:-mirror*Math.PI/2});range(k,-Z+4.2,Z-7.6+3.8,6.5,4.7,roof,wall,L);k.pop();
  k.push({x:mirror*(X-0.04),z:-4,yaw:mirror*Math.PI/2});range(k,-7,7,5.5,4.1,roof,wall,L);k.pop();
  // the training yard
  paint(k,COL.sand);k.mat(15,{color:COL.sand});deck(k,-X+T,-Z+T,X-T,Z-T,0.06);
  if(L>=2)return;
  for(const s of [-1,1])banner(k,s*6,3,-Z-0.12,1.5,2.4,0,banners,COL.yellow,L);
  for(const s of [-1,1])banner(k,s*9,5.4,Z-7.62,1.6,2.8,0,banners,COL.yellow,L);
  // the arispring well: wiver set in the stone keeps the water circling
  const wx=mirror*6,wz=-6;
  marble(k,COL.warm);k.lathe([[1.75,0],[1.8,0.75],[1.95,0.8],[1.95,1],[1.35,1],[1.35,0.3]],L?8:24,{x:wx,z:wz});
  k.mat(13,{color:COL.wiver});k.lathe([[1.36,0.98],[1.36,0.55]],L?8:24,{x:wx,z:wz});
  k.mat(9,{color:[0.02,0.13,0.17],y:1});k.push({x:wx,z:wz});k.disc(0,0.7,0,1.36,L?8:24);k.pop();
  if(!L){k.mat(4,{color:COL.timber});for(const s of [-1,1])k.box(wx+s*1.6-0.1,1,wz-0.1,wx+s*1.6+0.1,2.9,wz+0.1);k.tube([[wx-1.7,2.8,wz],[wx+1.7,2.8,wz]],0.09,{seg:6});k.mat(3,{color:roof});k.gable(wx-1.9,wz-0.9,wx+1.9,wz+0.9,2.95,0.7,{over:0.2})}
  skideramTree(k,-mirror*7,1.5,L);
  if(L||!fine)return;
  // posts to strike, straw dummies, a rack of wooden arms and benches
  for(let i=0;i<5;i++){const x=-6+i*3;k.mat(4,{color:COL.timber});k.cyl(x,0,-1.8+((i*7)%3)*0.5,0.18,0.15,1.8,7)}
  for(const [x,z] of [[mirror*11,1],[mirror*13,4.5]]){k.mat(4,{color:COL.timber});k.cyl(x,0,z,0.08,0.08,1.2,5,{caps:false});paint(k,COL.sand);k.mat(6,{color:[0.4,0.3,0.13]});k.sphere(x,1.4,z,0.35,0.5,0.3,{seg:8,rings:6});k.sphere(x,2.05,z,0.2,0.22,0.2,{seg:8,rings:5});k.mat(4,{color:COL.timber});k.tube([[x-0.65,1.55,z],[x+0.65,1.55,z]],0.06,{seg:5})}
  const rx=-mirror*3,rz=Z-9;k.mat(4,{color:COL.timber});for(const y of [0.5,1.3])k.box(rx-1.6,y,rz,rx+1.6,y+0.12,rz+0.12);for(const s of [-1.6,1.5])k.box(rx+s,0,rz,rx+s+0.1,1.5,rz+0.12);
  for(let i=0;i<8;i++){k.mat(4,{color:i%2?COL.timber:COL.bark});k.tube([[rx-1.3+i*0.37,0.05,rz-0.3],[rx-1.3+i*0.37,1.75+(i%3)*0.2,rz+0.02]],0.04,{seg:4})}
  for(const x of [-10,10]){marble(k,COL.shade);k.box(x-1.2,0.35,-Z+1.2,x+1.2,0.5,-Z+1.8);k.box(x-1,0,-Z+1.3,x-0.7,0.35,-Z+1.7);k.box(x+0.7,0,-Z+1.3,x+1,0.35,-Z+1.7)}
}
const schoolSteps=(fixed)=>function*(o={}){
  const [k,L,rnd]=start(o),s=o.seed??1,v=fixed?null:((Math.floor(s)%3)+3)%3;
  school_(k,L,rnd,{w:o.w||60,d:o.d||40,mirror:fixed||v===1?1:-1,fine:true,
    wall:fixed?COL.plaster:[[0.56,0.40,0.26],[0.66,0.60,0.50],[0.46,0.30,0.20]][v],roof:fixed?COL.tile:[COL.tile2,COL.lead,COL.tile][v],banners:fixed?COL.red:[COL.red,COL.purple,[0.52,0.42,0.24]][v]});
  return yield* k.buildSteps();
};
export const tega=maker(schoolSteps(true)),school=maker(schoolSteps(false));

/* ------------------------------------------------ Oboras's building ------------------------------------------------ */
function* obosSteps(o={}){
  const [k,L,rnd]=start(o,0),w=(o.w||22)/2,d=(o.d||14)/2,fh=3.4,H=(o.floors||4)*fh,x1=w-2.4;
  stone(k,COL.darkstone);k.box(-w,-2,-d,w,0.35,d,{faces:'nswet'});
  k.mat(0,{color:[0.60,0.42,0.27]});shell(k,-w,-d,x1,d,0.35,H,{fh,bay:3.2,kind:1});
  k.mat(1,{color:COL.stone});molding(k,rectPath(-w,-d,x1,d),fh,0.3,0.14,L);molding(k,rectPath(-w,-d,x1,d),H-0.35,0.35,0.25,L);
  k.flatRoof(-w,-d,x1,d,H,{parapet:1,coping:{id:1,color:COL.warm}});
  yield;
  // the outside stair up the side wall, a flight a floor, turning on landings
  const n=L?L>1?1:4:17,sw=1.15;
  for(let f=0;f<(o.floors||4);f++){const x=f%2?x1+sw*1.5+0.05:x1+sw*0.5+0.02,up=f%2?-1:1,y=f*fh,run=d*2-3;
    k.mat(4,{color:COL.timber});
    if(L<2){for(let i=0;i<n;i++){const z=up*(-run/2+run*(i+0.5)/n),top=y+fh*(i+1)/n;k.box(x-sw/2,top-0.08,z-run/n/2,x+sw/2,top,z+run/n/2,{faces:L?'nswet':'nswetb'})}
      k.tube([[x+(f%2?0.55:-0.0),y+0.9,up*-run/2],[x+(f%2?0.55:0),y+fh+0.9,up*run/2]],0.06,{seg:4});
      k.tube([[x-sw/2,y-0.15,up*-run/2],[x-sw/2,y+fh-0.15,up*run/2]],0.09,{seg:4})}
    else k.quad([x-sw/2,y,up*-run/2],[x+sw/2,y,up*-run/2],[x+sw/2,y+fh,up*run/2],[x-sw/2,y+fh,up*run/2]);
    k.box(x1,y+fh-0.14,up*(run/2),w,y+fh,up*d)}
  if(L<2){k.mat(4,{color:COL.timber});for(const z of [-d+0.1,0,d-0.1])k.box(w-0.14,0,z-0.07,w,H,z+0.07)}
  if(L>=2)return yield* k.buildSteps();
  // the door, an awning, and a balcony with washing
  dark(k,[0.09,0.05,0.025]);archPanel(k,-2,0.35,-d-0.06,1.5,2.6,L?4:8);
  cloth(k,[[[-4,3.1,-d-0.05],[0,3.1,-d-0.05]],[[-4,2.6,-d-1.2],[0,2.6,-d-1.2]]],COL.red,0.08);
  if(!L){for(const [x,y] of [[-7.6,fh*2],[2,fh*3]]){k.mat(4,{color:COL.timber});k.box(x-1.5,y-0.12,-d-0.9,x+1.5,y,-d);k.rail([[x-1.5,-d],[x-1.5,-d-0.85],[x+1.5,-d-0.85],[x+1.5,-d]],{style:'iron',y,h:1,spacing:0.25})}
    for(const [i,c] of [COL.cream,COL.blue,COL.red,COL.cream].entries()){const x=-9+i*0.75,y=fh*2+1.5;cloth(k,[[[x,y,-d-0.95],[x+0.6,y,-d-0.95]],[[x,y-0.9,-d-0.98],[x+0.6,y-0.9,-d-0.98]]],c,0.2)}
    dark(k);k.tube([[-9.2,fh*2+1.52,-d-0.95],[-6,fh*2+1.52,-d-0.95]],0.015,{seg:3})}
  // on the roof: a chair, pots of green things, two balls and a line of washing
  const y=H+0.02;k.push({x:-4,y,z:-d+1.7,yaw:0.35});k.mat(4,{color:COL.timber});for(const [x,z] of [[-0.25,-0.25],[0.25,-0.25],[-0.25,0.25],[0.25,0.25]])k.box(x-0.035,0,z-0.035,x+0.035,0.45,z+0.035);
  k.box(-0.3,0.45,-0.3,0.3,0.52,0.3);for(const x of [-0.25,0.25])k.box(x-0.035,0.5,0.23,x+0.035,1.15,0.3);k.box(-0.3,0.85,0.23,0.3,1.1,0.29);k.pop();
  for(let i=0;i<9;i++){const x=-w+1+i*0.9+(i>4?9:0),z=i%3===0?d-1:-d+0.9,r=0.2+rnd()*0.14;k.mat(3,{color:COL.tile});k.cyl(x,y,z,r*0.7,r,r*1.6,L?5:10);k.mat(10,{color:COL.leaf,y:0.08});k.sphere(x,y+r*2.3,z,r*1.2,r*1.1,r*1.2,{seg:7,rings:5,noise:(a,b,c)=>1+0.3*Math.sin(a*9)*Math.sin(b*9)*Math.sin(c*9)})}
  paint(k,COL.red);k.sphere(-3,y+0.14,-d+2.4,0.14,0.14,0.14,{seg:8,rings:6});paint(k,COL.blue);k.sphere(-2.4,y+0.11,-d+1.6,0.11,0.11,0.11,{seg:8,rings:6});
  stone(k,COL.stone);k.box(1,y,0.5,4.5,y+2.6,d-0.5,{faces:'nswet'});dark(k);archPanel(k,2.7,y,0.45,1,2,6);
  k.mat(4,{color:COL.timber});for(const x of [-w+1.2,-2])k.box(x,y,2,x+0.1,y+2,2.1);k.tube([[-w+1.25,y+1.95,2.05],[-1.95,y+1.95,2.05]],0.012,{seg:3});
  for(const [i,c] of [COL.cream,COL.yellow,COL.cream].entries()){const x=-w+2+i*2.4;cloth(k,[[[x,y+1.93,2.05],[x+1.6,y+1.93,2.05]],[[x,y+0.7,2.1],[x+1.6,y+0.7,2.1]]],c,0.2)}
  return yield* k.buildSteps();
}
export const oboras=maker(obosSteps);

/* ------------------------------------------------ bell towers ------------------------------------------------ */
// three kinds by seed: a tiled pyramid, a lead dome, a gilded octagonal spire
function* belltowerSteps(o={}){
  const [k,L]=start(o),v=((Math.floor(o.seed??0)%3)+3)%3,body=[COL.stone,COL.warm,[0.52,0.33,0.21]][v],R=3;
  stone(k,COL.darkstone);k.box(-R,-2,-R,R,3.2,R,{faces:'nswet'});if(L<2)molding(k,rectPath(-R,-R,R,R),2.8,0.4,0.25,L);
  k.mat(v===2?0:1,{color:body});k.box(-2.6,3.2,-2.6,2.6,21,2.6,{faces:'nswe'});
  marble(k,COL.warm);for(const y of [9.5,15.5])molding(k,rectPath(-2.6,-2.6,2.6,2.6),y,0.35,0.22,L);molding(k,rectPath(-2.6,-2.6,2.6,2.6),20.6,0.8,0.55,L);deck(k,-2.6,-2.6,2.6,2.6,21.4);
  for(let f=0;f<4;f++){k.push({yaw:f*Math.PI/2});
    if(L<2){marble(k,COL.warm);for(const x of [-2.45,2.45])k.box(x-0.22,3.2,-2.72,x+0.22,20.6,-2.6,{faces:'nwe'});
      glass(k,0.45);for(const y of [5.5,11.5,17.2])archPanel(k,0,y,-2.63,0.55,1.9,4);
      if(!f){dark(k,[0.09,0.05,0.025]);archPanel(k,0,0,-R-0.05,1.5,2.7,L?4:8)}}
    // the open belfry
    k.mat(v===2?0:1,{color:body});for(const x of [-2.35,1.45])k.box(x,21.4,-2.35,x+0.9,25.6,-1.45,{faces:f%2?'ne':'nswe'});
    if(!L){marble(k,COL.warm);k.push({y:21.4,z:-2.08});k.arch(2.9,4.2,0.55,0.55,{seg:10,top:5,stone:{id:2,color:COL.marble}});k.pop();balustrade(k,[[-1.45,-2.15],[1.45,-2.15]],21.4,L,{h:0.9,every:99,balls:false,space:0.6})}
    else{k.box(-1.45,25.2,-2.35,1.45,26.4,-1.8,{faces:'nb'})}
    k.pop()}
  marble(k,COL.warm);k.box(-2.4,26,-2.4,2.4,26.4,2.4,{faces:'nsweb'});molding(k,rectPath(-2.4,-2.4,2.4,2.4),25.9,0.8,0.55,L);deck(k,-2.4,-2.4,2.4,2.4,26.7);
  yield;
  // the bell, bronze bound with gadinium
  k.mat(4,{color:COL.timber});k.box(-2,24.9,-0.14,2,25.2,0.14);
  k.mat(5,{color:[0.45,0.27,0.09]});k.lathe([[1.05,0],[0.98,0.18],[0.72,0.5],[0.6,1.3],[0.42,1.75],[0,1.9]],L?L>1?5:8:20,{y:22.9});
  if(!L){gold(k);k.lathe([[1.06,0.05],[1.09,0.12],[1.0,0.2]],20,{y:22.9});k.sphere(0,22.95,0,0.2,0.2,0.2,{seg:8,rings:5});k.mat(5,{color:[0.45,0.27,0.09]});k.lathe([[0.95,0],[0.6,0.45]],14,{y:22.9})}
  if(L<2)for(const [x,z] of [[-2.2,-2.2],[2.2,-2.2],[-2.2,2.2],[2.2,2.2]]){marble(k);k.lathe([[0.3,0],[0.14,0.5],[0.26,0.8],[0,1.5]],L?4:7,{x,y:26.7,z})}
  if(v===0){k.mat(3,{color:COL.tile});k.hip(-2.3,-2.3,2.3,2.3,26.7,3.2,{over:0.15,ridge:!L});gold(k);k.lathe([[0.3,0],[0.1,0.6],[0.3,0.9],[0,1.7]],L?4:8,{y:29.6})}
  else if(v===1){marble(k);k.cyl(0,26.7,0,2,2,0.8,L?L>1?6:8:16,{smooth:false});dome(k,0,27.5,0,2,2.2,L,{ribs:8,seg:L?L>1?6:12:24});gold(k);k.lathe([[0.3,0],[0.1,0.5],[0.25,0.8],[0,1.5]],L?4:8,{y:29.6})}
  else{marble(k);k.cyl(0,26.7,0,2,2,0.9,8,{smooth:false});k.mat(11,{color:COL.lead});k.cyl(0,27.6,0,2.2,0.12,3.4,8,{smooth:false,caps:false});gold(k);k.sphere(0,31.2,0,0.3,0.3,0.3,{seg:L?5:10,rings:L?3:6})}
  return yield* k.buildSteps();
}
export const belltower=maker(belltowerSteps);

/* ------------------------------------------------ the West Wall ------------------------------------------------ */
function* gateSteps(o={}){
  const [k,L,R]=start(o),w=(o.w||30)/2,d=(o.d||10)/2,h=o.h||16,T=10.5,arch=9,top=11;
  for(const s of [-1,1]){
    const xa=s<0?-w:w-9,xb=xa+9;
    stone(k,COL.darkstone);k.box(xa-0.3,-3,-d-0.3,xb+0.3,2.4,d+0.3,{faces:L?'nswet':'t'});
    if(L){stone(k,COL.stone);k.box(xa,2.4,-d,xb,h,d,{faces:'nswe'})}
    else{const f=k.count;for(const [cx,cz,yaw,hw,hd] of [[(xa+xb)/2,0,0,4.5,d],[(xa+xb)/2,0,Math.PI,4.5,d],[(xa+xb)/2,0,Math.PI/2,d,4.5],[(xa+xb)/2,0,-Math.PI/2,d,4.5]]){k.push({x:cx,z:cz,yaw});ashlar(k,R,-hw-0.3,hw+0.3,-3,2.4,-hd-0.45,{color:COL.darkstone,lean:0.028,proud:0.6,nx:6,ny:4});ashlar(k,R,-hw,hw,2.4,h-0.9,-hd,{proud:0.4,nx:6,ny:9});
        // big corner stones, long and short by turns
        for(let y=2.45,i=0;y<h-1.4;y+=0.62,i++)for(const e of [-1,1]){const l=(i&1)===(e>0?1:0)?1.15:0.62;k.mat(1,{color:COL.warm.map(c=>c*(0.86+R()*0.2)),seed:R()});k.box(e<0?-hw-0.05:hw-l,y,-hd-0.06,e<0?-hw+l:hw+0.05,y+0.58,-hd+0.1,{faces:'wnet'})}k.pop()}
      weathered(k,f,{foot:3,drips:[h-0.9,9.5],reach:3,n0:s*7});
      for(const z of [-1,1]){k.push({z:z*(d+0.02),x:(xa+xb)/2,yaw:z<0?0:Math.PI});for(let i=0;i<40;i++){const q=Math.sqrt(R());leaves(k,R,(s*z<0?1:-1)*3.2+(R()*2-1)*1.7*(1-q*0.6),0.2+q*7.5,-0.12-(q<0.3?0.4:0),0.5,0.4,0.08,17,0.2,GREENS[R()*3|0],true)}for(let i=0;i<8;i++)blades(k,R,(R()*2-1)*4.6,-0.05,-0.6,7,0.4,GREENS[R()*3|0]);k.pop()}yield}
    marble(k,COL.shade);molding(k,rectPath(xa,-d,xb,d),9.5,0.45,0.25,L);molding(k,rectPath(xa,-d,xb,d),h-0.9,0.9,0.7,L);
    stone(k,COL.stone);deck(k,xa-0.7,-d-0.7,xb+0.7,d+0.7,h);
    crenels(k,rectPath(xa-0.45,-d-0.45,xb+0.45,d+0.45),h,L,{closed:true,h:1.2});
    k.mat(3,{color:COL.tile});k.hip(xa+1,-d+1,xb-1,d-1,h+0.02,4.5,{over:0.4,ridge:!L});gold(k);k.lathe([[0.3,0],[0.1,0.8],[0.3,1.2],[0,2]],L?4:8,{x:(xa+xb)/2,y:h+3.8});
    if(L<2)for(const z of [-d-0.04,d+0.04]){k.push({x:(xa+xb)/2,z,yaw:z<0?0:Math.PI});glass(k,0.4);for(const [x,y] of [[-2,5],[2,5],[0,11.8]])archPanel(k,x,y,0,0.5,1.8,4);k.pop()}
    yield}
  // the curtain between them with the great arch and its doors: shut, or thrown back against the sides of the passage (closed:false)
  const ix=w-9,open=o.closed===false;
  if(open&&L<2)for(const s of [-1,1]){const q=d-1.5-1.3;stone(k,COL.stone);k.box(s*(arch/2),-1,-q,s*ix,13.4,q,{faces:'ew'});k.mat(4,{color:COL.timber,ao:0.8});k.box(s*(arch/2-0.02),0.06,-q+0.02,s*(arch/2-0.26),top-0.12,q-0.02);
    if(!L){gold(k);for(const y of [0.8,3,5.2,7.4,9.6])k.box(s*(arch/2-0.26),y,-q+0.1,s*(arch/2-0.31),y+0.3,q-0.1);dark(k);for(const y of [0.95,3.15,5.35,7.55,9.75])for(let z=-q+0.4;z<q;z+=0.62)k.sphere(s*(arch/2-0.32),y,z,0.08,0.1,0.1,{seg:6,rings:4})}
    if(s>0){k.mat(4,{color:COL.timber,ao:0.6});k.box(-arch/2-0.1,top,-q-0.05,arch/2+0.1,top+0.2,q+0.05,{faces:'b'})}}
  for(const s of [-1,1]){k.push({z:s*(d-1.5),yaw:s<0?0:Math.PI});
    stone(k,COL.stone);if(L<2)k.arch(arch,top,2.6,ix-arch/2,{seg:L?8:20,top:13.4,stone:{id:2,color:COL.warm},voussoirs:!L});else{k.box(-ix,0,-1.3,ix,13.4,1.3,{faces:'n'});dark(k);archPanel(k,0,0,-1.36,arch,top,3)}
    if(!open){k.mat(4,{color:COL.timber,ao:0.75});archPanel(k,0,0,0.3,arch,top-0.02,L?4:16)}
    if(!L&&!open){gold(k);for(const y of [0.8,3,5.2,7.4])k.box(-arch/2+0.1,y,0.14,arch/2-0.1,y+0.3,0.3,{faces:'ntb'});k.box(-0.1,0,0.12,0.1,top-0.2,0.3,{faces:'nwe'});
      dark(k);for(const y of [0.95,3.15,5.35,7.55])for(let x=-arch/2+0.6;x<arch/2;x+=0.9)k.sphere(x,y,0.12,0.1,0.1,0.08,{seg:6,rings:4})}
    if(L<2){for(const sx of [-1,1]){banner(k,sx*5.35,13,-1.55,1.5,6.5,0,COL.blue,COL.yellow,L);lantern(k,sx*5.4,0,-2.6,3.2,L)}
      gold(k);k.sphere(0,12.3,-1.4,0.85,0.85,0.25,{seg:L?6:14,rings:L?4:8})}
    k.pop()}
  stone(k,COL.stone);k.box(-ix,11.4,-d+1.5,ix,13.4,d-1.5,{faces:'t'});
  marble(k,COL.shade);for(const z of [-d+1.5,d-1.5])molding(k,z<0?[[-ix,z],[ix,z]]:[[ix,z],[-ix,z]],13,0.5,0.4,L,false);
  crenels(k,[[-ix,-d+1.9],[ix,-d+1.9]],13.4,L);crenels(k,[[-ix,d-1.9],[ix,d-1.9]],13.4,L);
  return yield* k.buildSteps();
}
export const gate=maker(gateSteps);

function* walltowerSteps(o={}){
  const [k,L,R]=start(o),r=o.r||6.5,h=o.h||14,seg=L?L>1?8:12:28;
  const lifts=(a,b)=>{const n=L?1:Math.max(2,Math.round((b[1]-a[1])/1.3));return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])};
  stone(k,COL.darkstone);k.lathe(lifts([r*1.09,-4],[r,3]),seg);if(!L){marble(k,COL.shade);k.lathe([[r,2.92],[r*1.025,2.98],[r*1.025,3.14],[r*0.99,3.2]],seg)}
  stone(k,COL.stone);k.lathe(lifts([r,3],[r*0.92,h-1.4]),seg);
  if(!L){const f=y=>y<3?r*(1.09-0.09*(y+4)/7):r*(1-0.08*(y-3)/(h-4.4));for(let i=0;i<150;i++){const a=R()*TAU,y=0.2+R()*(h-2.4),w=0.3+R()*0.4;k.push({yaw:a});k.mat(1,{color:COL.stone.map(c=>c*(0.7+R()*0.55)),seed:R()});k.box(-w,y,-f(y)-0.04,w,y+0.26+R()*0.12,-f(y)+0.12,{faces:'wnet'});k.pop()}
    weathered(k,0,{foot:3,drips:[h-1.4],reach:4,n0:R()*9});for(let i=0;i<24;i++){const a=i*TAU/24;k.push({yaw:a});marble(k,COL.shade);k.box(-0.17,h-1.95,-r*0.92-0.42,0.17,h-1.3,-r*0.92+0.1,{faces:'nweb'});k.pop()}
    for(let i=0;i<9;i++){k.push({yaw:R()*TAU});const y=2+R()*(h-5);leaves(k,R,0,y,-f(y)-0.08,0.4,0.3,0.08,24,0.13,GREENS[R()*3|0],true);k.pop()}for(let i=0;i<20;i++){k.push({yaw:R()*TAU});blades(k,R,0,-0.05,-r*1.06,7,0.45,GREENS[R()*3|0]);k.pop()}
    yield}
  marble(k,COL.shade);k.lathe([[r*0.92,h-1.4],[r*1.06,h-0.5],[r*1.06,h]],seg,{smooth:false});stone(k);k.disc(0,h,0,r*1.06,seg);
  crenels(k,circlePath(0,0,r*0.98,L?8:16),h,L,{closed:true,w:1.3,gap:1.1,h:1.1});
  if(L<2){glass(k,0.3);for(let i=0;i<6;i++){k.push({yaw:i*TAU/6+0.3});const y=i%2?5:8.6,q=-(r*(1-0.08*(y-3)/(h-4.4)));if(!L){marble(k,COL.warm);for(const s of [-1,1])k.box(s*0.22-(s<0?0.22:0),y-0.05,q-0.12,s*0.22+(s>0?0.22:0),y+1.7,q+0.2,{faces:'nwetb'});k.box(-0.5,y+1.65,q-0.14,0.5,y+1.95,q+0.2,{faces:'nwetb'});k.box(-0.46,y-0.26,q-0.2,0.46,y-0.05,q+0.2,{faces:'nwetb'});glass(k,0.3)}archPanel(k,0,y,q-0.06,0.44,1.6,4);k.pop()}}
  if(Math.floor(o.seed??0)%2){
    k.mat(4,{color:COL.timber});for(let i=0;i<8;i++){const a=TAU*(i+0.5)/8;k.cyl(Math.cos(a)*r*0.72,h,Math.sin(a)*r*0.72,0.16,0.16,2.6,L?4:6,{caps:false})}
    k.mat(3,{color:COL.tile});k.lathe([[r*0.98,0],[0,4.8]],seg,{y:h+2.4});if(!L){k.mat(4,{color:COL.timber});k.disc(0,h+2.42,0,r*0.98,seg,{down:true})}
    gold(k);k.lathe([[0.3,0],[0.1,0.8],[0.3,1.1],[0,2]],L?4:8,{y:h+7})}
  else flag(k,0,h,0,6,3.4,COL.blue,COL.yellow,L);
  return yield* k.buildSteps();
}
export const walltower=maker(walltowerSteps);

// a stretch of the wall, along local x: the walk is level at the higher end (place y1), the foot goes down into the ground
function* wallSteps(o={}){
  const [k,L,R]=start(o),len=(o.len||o.w||25)/2,d=(o.d||4)/2,h=(o.h||9)+Math.max(0,(o.y1??0)-(o.y??0)),v=R();
  if(L){stone(k,COL.darkstone);k.box(-len,-4,-d-0.25,len,1.6,d+0.25,{faces:'nst'});k.box(-len,-4,-d-0.25,len,1.6,d+0.25,{faces:'we'});
    stone(k,COL.stone);k.box(-len,1.6,-d,len,h-1.4,d,{faces:'nswe'})}
  else{ // both faces laid stone by stone on a battered foot
    for(const s of [-1,1]){k.push({yaw:s<0?0:Math.PI});const f=k.count;ashlar(k,R,-len,len,-1,1.7,-d-0.62,{color:COL.darkstone,lean:0.17,proud:0.9,nx:14,ny:3});marble(k,COL.shade);k.box(-len,1.66,-d-0.26,len,1.84,-d+0.05,{faces:'nt'});
      ashlar(k,R,-len,len,1.8,h-1.4,-d,{proud:0.42,nx:14,ny:7});weathered(k,f,{foot:2.6,drips:[h-1.4],reach:3.2,n0:v*20+s});k.pop()}
    stone(k,COL.darkstone);k.box(-len,-4,-d-0.55,len,-0.9,d+0.55,{faces:'ns'});stone(k,COL.stone);k.box(-len,-4,-d-0.2,len,h-1.4,d+0.2,{faces:'we'})}
  marble(k,COL.shade);k.box(-len,h-1.4,-d-0.3,len,h-1,d+0.3);stone(k);k.box(-len,h-1,-d-0.15,len,h-0.9,d+0.15,{faces:'nswet'});
  crenels(k,[[len,-d+0.25],[-len,-d+0.25]],h-0.9,L,{h:0.9});
  stone(k);if(L<2)k.box(-len,h-0.9,d-0.3,len,h,d,{faces:'nswet'});else k.box(-len,h-0.9,-d,len,h,d,{faces:'nst'});
  if(!L){yield;
    const f=k.count;
    for(let x=-len+4;x<len-2;x+=8){ // buttresses in two steps, a slit between them with its dressed frame, corbels under the walk, spouts
      for(const [y0,y1,o] of [[-1,h*0.45,1.05],[h*0.45,h-2.6,0.6]]){k.mat(1,{color:COL.stone.map(c=>c*(1+R()*0.12)),seed:R()});const n=3;for(let j=0;j<n;j++){const a=y0+(y1-y0)*j/n,b=y0+(y1-y0)*(j+1)/n,p=-d-o,q=-d+0.05;k.quad([x+0.62,a,p],[x-0.62,a,p],[x-0.62,b,p],[x+0.62,b,p]);k.quad([x-0.62,a,p],[x-0.62,a,q],[x-0.62,b,q],[x-0.62,b,p]);k.quad([x+0.62,a,q],[x+0.62,a,p],[x+0.62,b,p],[x+0.62,b,q])}
        marble(k,COL.warm);const e=0.7,p=-d-o-0.07;k.quad([x+e,y1,p],[x-e,y1,p],[x-e,y1+0.6,-d-0.02],[x+e,y1+0.6,-d-0.02]);k.quad([x+e,y1-0.14,p],[x-e,y1-0.14,p],[x-e,y1,p],[x+e,y1,p]);k.tri([x-e,y1,p],[x-e,y1,-d],[x-e,y1+0.6,-d]);k.tri([x+e,y1,-d],[x+e,y1,p],[x+e,y1+0.6,-d])}}
    weathered(k,f,{foot:2.6,drips:[h-2.4],reach:3,n0:v*20});
    for(let x=-len+0.6;x<len;x+=1.2){marble(k,COL.shade);k.box(x-0.15,h-1.85,-d-0.27,x+0.15,h-1.4,-d,{faces:'nweb'})}
    for(let x=-len+8;x<len-2;x+=8){marble(k,COL.warm);for(const s of [-1,1])k.box(x+s*0.13-(s<0?0.24:0),h-4.3,-d-0.1,x+s*0.13+(s>0?0.24:0),h-2.7,-d+0.05,{faces:'nwetb'});k.box(x-0.45,h-2.7,-d-0.12,x+0.45,h-2.4,-d+0.05,{faces:'nwetb'});k.box(x-0.4,h-4.5,-d-0.16,x+0.4,h-4.3,-d+0.05,{faces:'nwetb'});dark(k);k.box(x-0.13,h-4.3,-d-0.03,x+0.13,h-2.7,-d,{faces:'n'});
      stone(k,COL.shade);k.box(x+3.1,h-1.25,-d-0.75,x+3.34,h-1.05,-d,{faces:'nwetb'})}
    // squares where the scaffold's beams went in; caper and ivy out of the joints; grass at the foot
    dark(k);for(let x=-len+1.5;x<len;x+=2.6)for(const y of [3.6,6.1])if(y<h-2.6)k.quad([x+0.09,y,-d-0.012],[x-0.09,y,-d-0.012],[x-0.09,y+0.17,-d-0.012],[x+0.09,y+0.17,-d-0.012]);
    for(const s of [-1,1]){k.push({yaw:s<0?0:Math.PI});for(let i=0;i<7;i++){const x=(R()*2-1)*(len-1);leaves(k,R,x,2+R()*(h-4),-d-0.1,0.35,0.28,0.08,22,0.12,GREENS[R()*3|0],true)}
      if(R()<0.55){const x=(R()*2-1)*(len-3),w=1.4+R()*1.6,t=3+R()*(h-5);for(let i=0;i<34;i++){const q=Math.sqrt(R());leaves(k,R,x+(R()*2-1)*w*(1-q*0.55),0.3+q*t,-d-0.12-(q<0.3?0.35:0),0.5,0.4,0.08,17,0.19,GREENS[R()*3|0],true)}}
      for(let i=0;i<16;i++)blades(k,R,(R()*2-1)*len,-0.05,-d-0.75,7,0.45,GREENS[R()*3|0]);k.pop()}}
  return yield* k.buildSteps();
}
export const wall=maker(wallSteps);

const entry=f=>({build:f,steps:f.steps,lods:3});
export const LANDMARKS={
  palace:{build:palace,steps:palaceSteps,lods:3},barbitseum:entry(barbitseum),library:entry(library),college:entry(college),quad:entry(quad),
  tega:entry(tega),school:entry(school),oboras:entry(oboras),belltower:entry(belltower),gate:entry(gate),walltower:entry(walltower),wall:entry(wall),
  sercie:entry(sercie),
};
