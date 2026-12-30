// The playhouse: eight-sided, open to the sky over the pit, a tiled roof round the upper rows. In at the front between the tiers, down to the
// pit, and before one a stage as high as one's chest with a painted lake at evening behind it. Two doors lead off it to the wardrobe, the
// dressing room, the ropes and the painters' shop. By day the players rehearse in their own clothes; from sunset they play to a full house.
import {kit} from '../../assets/aritor-civic-kit.js';
import {stageKit,playMask} from '../../assets/aritor-stage-kit.js';
const PI=Math.PI,ZC=-4.2,T=Math.tan(PI/8),A0=6,DEEP=0.92,ROWS=6,rise=i=>0.30+0.45*i,WALL=11.9,U=1.0;   // U: the stage
const STONE=[0.44,0.36,0.25],PLASTER=[0.60,0.47,0.28],BEAM=[0.11,0.062,0.03],ROOF=[0.29,0.085,0.038];
// a point `a` out from the pit's middle toward the side that looks along f, s along that side
const at=(f,a,s)=>[Math.sin(f)*a+Math.cos(f)*s,ZC-Math.cos(f)*a+Math.sin(f)*s];
// the tiers' pieces: [side, row, from, to] along the side
const SIDES=[0,PI/4,-PI/4,PI/2,-PI/2],GAP=1.35,END=2.4;
const TIERS=[];for(let i=0;i<ROWS;i++){const w=T*(A0+(i+1)*DEEP);for(const f of SIDES){if(!f)TIERS.push([f,i,-w,-GAP],[f,i,GAP,w]);else if(Math.abs(f)>1.5)TIERS.push(f>0?[f,i,-w,END]:[f,i,-END,w]);else TIERS.push([f,i,-w,w])}}
const platforms=TIERS.map(([f,i,a,b])=>{const [x,z]=at(f,A0+(i+0.5)*DEEP,(a+b)/2);return {x,z,w:b-a,d:DEEP,yaw:-f,y:rise(i),bare:true}});
platforms.push({x:0,z:3.4,w:12.4,d:6,y:U,bare:true});
// everybody's place on the tiers, 0.62 m apart: whoever sits has their feet on the row below
const PLACES=[];for(const [f,i,a,b] of TIERS){const inner=T*(A0+i*DEEP)-0.35,lo=Math.max(a+0.35,-inner),hi=Math.min(b-0.35,inner),n=Math.floor((hi-lo)/0.72);for(let j=0;j<=n;j++){const s=n?lo+(hi-lo)*j/n:(lo+hi)/2,[x,z]=at(f,A0+i*DEEP+0.24,s);PLACES.push({x,z,yaw:PI-f,y:i?rise(i-1):-0.15,i,q:((PLACES.length*0.618)%1)})}}
// [sunset,dusk,night,eclipse,midday,afternoon]
const HOUSE=[0.95,1,0,0.5,0.05,0.2],PLAY=[1,1,0,0.6,0,0],TRY=[0,0,0,0.2,1,1],BACK=[1,1,0.1,0.5,0.7,0.8],WHO=['townswoman','townsman','carter','elder','noble','sailor','townswoman','scholar','townsman','servant'];
const S=(act,x,z,yaw,who,chance,o)=>({act,x,z,yaw,who,chance,...o}),up=o=>({...o,out:true,y:U+0.15+(o.y||0)}),on=(act,x,z,yaw,who,chance,o)=>up(S(act,x,z,yaw,who,chance,o));
const seated=PLACES.filter(p=>p.q<0.16).slice(0,24);
const wall=(f,a,b,o)=>{const [x0,z0]=at(f,WALL,a),[x1,z1]=at(f,WALL,b);return {x0,z0,x1,z1,h:6,t:0.5,bare:true,...o}};
const POST=[];for(const f of SIDES)for(const s of f===0?[-1,1]:f>0?[1]:[-1]){const a=A0+3*DEEP+0.2,[x,z]=at(f,a,s*(Math.abs(f)>1.5?END-0.2:T*a));POST.push([x,z])}
const door=(x,z,axis,w,h,o)=>({x,z,axis,w,h,t:0.6,y:U,...o}),room=(id,x0,x1,z0,z1,o)=>({id,x0,x1,z0,z1,y:U,h:3.2,floor:'plank',see:'none',wall:[0.46,0.36,0.22],...o});
export default {
  id:'playhouse',hang:[[3.1,4.3,-16.35,'playhouse']],name:'Playhouse',size:[33,34.4],stone:STONE,yard:true,tall:9,
  // what stands behind the ring of walls is not drawn for whoever is inside it (indoors.js)
  screen:{h:6,gap:[-1.7,1.7,ZC-WALL],poly:[[-T*WALL,ZC-WALL],[T*WALL,ZC-WALL],[WALL,ZC-T*WALL],[WALL,6.4],[-WALL,6.4],[-WALL,ZC-T*WALL]]},
  blocks:[{x0:-12.4,x1:12.4,z0:6.4,z1:16.4,h:6.6,roof:'gable',rise:2.9,tile:[3,ROOF]}],
  rooms:[room('wings',-5.6,5.6,7,11),room('wardrobe',-11.8,-6.2,7,15.8,{wall:[0.40,0.24,0.16]}),room('dressing room',6.2,11.8,7,15.8,{wall:[0.30,0.36,0.30]}),room('painters',-5.6,5.6,11.6,15.8,{wall:[0.50,0.44,0.32]})],
  doors:[door(-4.75,6.7,'x',1.3,2.4,{out:[0,-1]}),door(4.75,6.7,'x',1.3,2.4,{out:[0,-1]}),door(-5.9,9.4,'z',1.2,2.3),door(5.9,9.4,'z',1.2,2.3),door(0,11.3,'x',1.6,2.4)],
  windows:[...[-9,9].map(x=>({x,z:16.1,axis:'x',w:1.3,sill:1.0,head:2.5,y:U,t:0.6,out:[0,1]})),...[-2.8,2.8].map(x=>({x,z:16.1,axis:'x',w:1.8,sill:0.9,head:2.7,y:U,t:0.6,out:[0,1]})),{x:-12.1,z:11.4,axis:'z',w:1.2,sill:1.0,head:2.5,y:U,t:0.6,out:[-1,0]},{x:12.1,z:11.4,axis:'z',w:1.2,sill:1.0,head:2.5,y:U,t:0.6,out:[1,0]}],
  steps:[{x:-5.2,z:-0.4,w:1.3,d:1.6,y0:-0.15,y1:U},{x:5.2,z:-0.4,w:1.3,d:1.6,y0:-0.15,y1:U}],
  platforms,perches:PLACES.filter(p=>!seated.includes(p)).map(({x,z,yaw,y})=>({x,z,yaw,y,seat:0.45})),
  walls:[wall(0,-T*WALL,-1.7),wall(0,1.7,T*WALL),wall(PI/4,-T*WALL,T*WALL),wall(-PI/4,-T*WALL,T*WALL),wall(PI/2,-T*WALL,10.4),wall(-PI/2,-10.4,T*WALL),
    ...POST.map(([x,z])=>({x0:x-0.11,x1:x+0.11,z0:z,z1:z,t:0.24,h:6,bare:true})),...[-5.9,5.9].map(x=>({x0:x-0.11,x1:x+0.11,z0:0.75,z1:0.75,t:0.24,h:6,bare:true}))],
  yardlamps:[[-4,2.0,0.9,0.7],[4,2.0,0.9,0.7],[-2.6,4.6,3.0,1.1],[2.6,4.6,3.0,1.1],...POST.map(([x,z])=>[x*0.97,4.5,(z-ZC)*0.97+ZC,0.75]),[-1.8,3.0,-17,0.8],[1.8,3.0,-17,0.8]],
  furniture:{...kit('thing','crates','wardrobe','rug'),...stageKit('backcloth','waves','stageboat','flat','cloud','curtain','footlights','stagelamp','costumes','masks','facepaint','propstable','easel','stack','thunder','ropes')},
  items:[
    ...[{k:'backcloth',x:0,z:6.2,w:7.8,hh:4.3},{k:'waves',x:0.2,z:4.6,w:7.2,hh:0.5,o:0.4},{k:'waves',x:-0.4,z:3.3,w:6.0,hh:0.38,c:[0.06,0.27,0.33]},{k:'stageboat',x:-1.1,z:3.95,solid:false},{k:'flat',t:'column',x:-5.1,z:4.0},{k:'flat',t:'tree',x:5.0,z:4.2},
      {k:'curtain',x:-5.5,z:1.35,w:1.1,s:-1,solid:false},{k:'curtain',x:5.5,z:1.35,w:1.1,s:1,solid:false},{k:'cloud',x:-2.9,z:5.2,y:3.7,drop:1.6},{k:'cloud',x:1.9,z:4.4,y:4.1,drop:1.2,w:1.3},{k:'cloud',x:3.6,z:5.5,y:3.3,drop:2.0},{k:'footlights',x:0,z:0.62,w:9},{k:'stagelamp',x:-2.6,z:3.0,y:3.9,drop:1.4},{k:'stagelamp',x:2.6,z:3.0,y:3.9,drop:1.4},{k:'stool',x:3.9,z:1.6,yaw:0.5}].map(up),
    ...POST.map(([x,z])=>({k:'stagelamp',x:x*0.97,z:(z-ZC)*0.97+ZC,y:4.65,drop:0.9,out:true})),
    // the ropes and noises
    {k:'ropes',x:-1.6,z:7.05,yaw:PI,w:3},{k:'thunder',x:2.0,z:7.6,yaw:PI},{k:'propstable',x:-2.9,z:10.3,w:2.6},{k:'stack',x:3.6,z:10.5,w:2.4},{k:'thing',t:'ropecoil',x:0.6,z:7.4,y:0},{k:'thing',t:'bucket',x:1.7,z:10.7,y:0},
    // the wardrobe
    {k:'costumes',x:-9,z:9.0,w:3},{k:'costumes',x:-9,z:11.4,w:3,o:3},{k:'costumes',x:-9,z:13.8,w:3,o:6},{k:'masks',x:-11.77,z:14,yaw:-PI/2,w:2.8},{k:'shelf',x:-6.5,z:13,yaw:PI/2,w:2},{k:'table',x:-9.2,z:15.3,w:1.8,d:0.8},{k:'chest',x:-11.3,z:7.7,yaw:-PI/2},{k:'stool',x:-7.6,z:15.2,yaw:PI/2},{k:'thing',t:'shears',x:-9.6,z:15.2,y:0.8},{k:'thing',t:'yarn',x:-8.8,z:15.4,y:0.8},
    // faces are painted here
    {k:'facepaint',x:11.45,z:8.6,yaw:PI/2},{k:'facepaint',x:11.45,z:13.6,yaw:PI/2},{k:'facepaint',x:8.0,z:15.45},{k:'stool',x:10.75,z:8.6,yaw:-PI/2},{k:'stool',x:10.75,z:13.6,yaw:-PI/2},{k:'stool',x:8.0,z:14.75,yaw:PI},{k:'bench',x:6.6,z:12.4,yaw:-PI/2,w:2.4},{k:'masks',x:6.23,z:12.4,yaw:-PI/2,w:2.4},{k:'rug',x:9,z:11,w:2.6,d:3.6,c:[0.24,0.04,0.05]},{k:'costumes',x:8.2,z:7.45,yaw:PI,w:2,o:2},
    // the painters
    {k:'easel',x:-2.6,z:13.4,yaw:0.25},{k:'stack',x:-4.4,z:12.2,yaw:PI,w:2},{k:'table',x:2.6,z:14.9,w:2.2},{k:'crates',x:4.7,z:12.2,yaw:PI,w:1.5},{k:'flat',t:'tree',x:4.6,z:15.2,yaw:0.2},{k:'thing',t:'scrolls',x:2.1,z:14.9,y:0.8},{k:'thing',t:'saw',x:3.1,z:14.8,y:0.8},{k:'thing',t:'broom',x:5.5,z:13.8,yaw:PI/2,y:0}],
  spots:[...seated.map((p,j)=>S('sit',p.x,p.z,p.yaw,WHO[j%10],HOUSE.map(v=>v*(0.72+0.28*p.q/0.16)),{out:true,y:p.y+0.15})),
    // the play: a queen and a lord by the sea, a captain, a priest who knows better; music at the side
    on('talk',-0.4,2.0,-0.9,'noble',PLAY,{as:{role:'noble',body:'gown'}}),on('talk',-1.8,2.2,-2.3,'noble',PLAY,{as:{role:'noble',body:'robe'}}),on('stand',2.2,1.9,1.0,'sercie',PLAY),on('talk',3.0,2.5,0.5,'priest',PLAY),on('perform',4.3,1.2,0.5,'bard',PLAY),
    // the rehearsal
    on('read',-1.0,1.9,0.2,'townsman',TRY,{as:{body:'merchant'}}),on('talk',0.6,2.1,0.6,'townswoman',TRY),on('talk',2.1,1.7,1.2,'townsman',TRY),on('stand',-3.2,2.2,-0.8,'townswoman',TRY),S('read',0.4,-3.0,PI,'elder',TRY,{out:true}),on('sweep',4.2,2.4,0,'servant',[0,0,0.3,0.1,0.8,0.4]),
    S('stand',-1.5,8.4,PI,'porter',BACK),S('stand',-10.9,10.2,-0.6,'servant',BACK),S('sit',-7.6,15.2,PI/2,'townswoman',BACK),S('sit',10.75,8.6,-PI/2,'townsman',PLAY.map((v,i)=>v||BACK[i]*0.4)),S('sit',8.0,14.75,PI,'townswoman',BACK),S('talk',8.6,11.6,1.2,'noble',PLAY),S('stand',-2.4,12.5,PI+0.25,'keeper',TRY),
    S('keep',2.6,-15.2,0.9,'keeper',[1,0.7,0,0.4,0.5,0.8],{out:true}),S('talk',-3.4,-17.0,-1.2,'townswoman',[0.8,0.3,0,0.2,0.2,0.4],{out:true}),S('talk',-4.4,-16.9,1.4,'townsman',[0.8,0.3,0,0.2,0.2,0.4],{out:true})].map(q=>q.x===2.6&&q.z===-15.2?{...q,x:0.9,z:-13.4,yaw:0.3}:q),
  lamps:[[-1.5,3.9,9,1.3],[3,3.9,9,0.9],[-9,3.9,10.2,1.3],[-9,3.9,13.4,1.0],[11.0,2.2,8.6,0.9,1],[11.0,2.2,13.6,0.9,1],[8.0,2.2,15.0,0.8,1],[8.6,3.9,11,0.9],[-1,3.9,13.6,1.3],[3.4,3.9,13.6,0.9]],
  *exterior(X,lod){
    const {k,B}=X,far=lod>1,V=(f,a,s,y)=>{const [x,z]=at(f,a,s);return [x,y,z]},ALL=[0,PI/4,-PI/4,PI/2,-PI/2];
    const span=(f,a)=>Math.abs(f)>1.5?(f>0?[-T*a,10.4]:[-10.4,T*a]):[-T*a,T*a];
    // a wall face of the eight sides between two heights, a out from the middle, looking out or in
    const panel=(f,a,s0,s1,y0,y1,out=true)=>out?k.quad(V(f,a,s1,y0),V(f,a,s0,y0),V(f,a,s0,y1),V(f,a,s1,y1)):k.quad(V(f,a,s0,y0),V(f,a,s1,y0),V(f,a,s1,y1),V(f,a,s0,y1));
    const WO=WALL+0.25,WI=WALL-0.25,cuts=f=>{const [a,b]=span(f,WO);return f?[[a,b]]:[[a,-1.7],[1.7,b]]};
    for(const f of ALL){for(const [a,b] of cuts(f)){X.stone(1);panel(f,WO,a,b,-0.8,2.3);k.mat(0,{color:PLASTER,seed:0.5});panel(f,WO,a,b,2.3,6.2);if(!far){k.mat(0,{color:PLASTER.map(v=>v*0.8),seed:0.5});panel(f,WI,a,b,0,6.2,false)}}
      if(!f){k.mat(0,{color:PLASTER,seed:0.5});panel(f,WO,-1.7,1.7,3.7,6.2);if(!far){panel(f,WI,-1.7,1.7,3.7,6.2,false);k.mat(4,{color:BEAM});k.box(-1.7,3.45,ZC-WO,1.7,3.7,ZC-WI)}}}
    yield;
    // the ring of roof: up from the outer eaves to a ridge, down again over the seats
    const [e0,r0,e1]=[[WO+0.5,6.0],[10.5,7.9],[8.35,6.3]],end=f=>{const q=a=>Math.abs(f)>1.5?(f>0?[-T*a,a>11?10.4:a>10?9.2:5.0]:[a>11?-10.4:a>10?-9.2:-5.0,T*a]):[-T*a,T*a];return q};
    k.mat(3,{color:ROOF,seed:0.5});for(const f of ALL){const q=end(f),[a0,a1]=q(e0[0]),[b0,b1]=q(r0[0]),[c0,c1]=q(e1[0]);
      const o=[V(f,e0[0],a1,e0[1]),V(f,e0[0],a0,e0[1]),V(f,r0[0],b0,r0[1]),V(f,r0[0],b1,r0[1])],i=[V(f,e1[0],c0,e1[1]),V(f,e1[0],c1,e1[1]),V(f,r0[0],b1,r0[1]),V(f,r0[0],b0,r0[1])];k.quad(...o);k.quad(...i);
      if(!far){k.mat(4,{color:[0.17,0.10,0.05],ao:0.6});k.quad(o[1],o[0],o[3],o[2]);k.quad(i[1],i[0],i[3],i[2]);k.mat(3,{color:ROOF,seed:0.5});k.mat(3,{color:ROOF.map(v=>v*0.7),seed:0.4});k.tube([V(f,r0[0],b0,r0[1]+0.05),V(f,r0[0],b1,r0[1]+0.05)],0.13,{seg:5});k.mat(3,{color:ROOF,seed:0.5})}}
    yield;
    // the stage and its roof on two painted posts
    k.mat(4,{color:[0.25,0.15,0.075],y:1,seed:0.3});if(lod)k.box(-6.2,0,0.4,6.2,U+0.15,6.4);else{for(let i=0;i<20;i++){const z=0.4+i*0.3;k.mat(4,{color:[0.24,0.145,0.07].map(v=>v*(0.8+B.R()*0.4)),y:0,seed:B.R()});k.box(-6.2,U,z,6.2,U+0.15,z+0.292)}
      for(let i=0;i<16;i++){const x=-6.2+i*0.775;B.wood(OAKY(i),0.7).box(x+0.01,0,0.46,x+0.765,U,0.5,'n')}B.cloth([0.28,0.035,0.03],0.85);for(let i=0;i<31;i++){const x=-6.2+i*0.4;k.quad([x+0.4,U+0.02,0.385],[x,U+0.02,0.385],[x+0.03,U-0.28,0.37],[x+0.37,U-0.28,0.37]);k.tri([x+0.37,U-0.28,0.37],[x+0.03,U-0.28,0.37],[x+0.2,U-0.43,0.37])}B.gold().box(-6.22,U-0.02,0.36,6.22,U+0.03,0.40);for(const s of [-1,1]){B.wood(BEAM).box(s*6.2-0.02,0,0.46,s*6.2+0.02,U,6.4,'we')}}
    yield;
    k.mat(3,{color:ROOF,seed:0.45});const ry=8.3,ey=6.0;k.quad([-6.7,ey,6.5],[-6.7,ey,0.2],[0,ry,0.2],[0,ry,9]);k.quad([6.7,ey,0.2],[6.7,ey,6.5],[0,ry,9],[0,ry,0.2]);
    if(!far){k.mat(6,{color:[0.05,0.075,0.17],ao:0.7});k.quad([-6.7,ey-0.05,0.2],[-6.7,ey-0.05,6.5],[0,ry-0.06,6.5],[0,ry-0.06,0.2]);k.quad([6.7,ey-0.05,6.5],[6.7,ey-0.05,0.2],[0,ry-0.06,0.2],[0,ry-0.06,6.5])}
    k.mat(0,{color:[0.50,0.13,0.07],seed:0.4});k.tri([6.5,ey,0.42],[-6.5,ey,0.42],[0,ry-0.12,0.42]);k.mat(4,{color:BEAM});k.box(-6.6,ey-0.28,0.3,6.6,ey+0.06,0.7);yield;
    if(!far){for(const s of [-1,1]){const x=s*5.9;B.wood([0.13,0.07,0.03]).at(x,0,0.75,0.42,1.4,0.42);B.paint([0.36,0.05,0.035]);k.cyl(x,1.4,0.75,0.17,0.14,4.1,lod?7:14,{caps:false});B.gold().cyl(x,1.4,0.75,0.21,0.19,0.12,12).cyl(x,5.35,0.75,0.17,0.24,0.3,12);if(!lod)k.tube(Array.from({length:40},(_,i)=>[x+Math.cos(i*0.5)*0.168,1.55+i*0.095,0.75+Math.sin(i*0.5)*0.168]),0.02,{seg:4,caps:false})}
      if(!lod){playMask(B,-0.62,6.95,0.33,0.42,'sun');playMask(B,0.68,6.85,0.33,0.36,'moon');yield;
        // the painted heaven under the stage's roof: gilt suns and a red one
        for(let i=0;i<26;i++){const s=i&1?-1:1,x=s*(0.6+B.R()*5.6),z=0.7+B.R()*5.4,y=ry-0.10-(ry-ey)*Math.abs(x)/6.7;B.gold().ball(x,y,z,0.07+B.R()*0.05,0.03,0.07+B.R()*0.05,7,4)}}}
    yield;
    // tiers: a riser and a worn plank or stone to sit on
    let n=0;for(const [f,i,a,b] of TIERS){const a0=A0+i*DEEP,a1=a0+DEEP,in0=T*a0,o0=T*a1,cl=(s,w)=>s===a||s===b?Math.max(-w,Math.min(w,s)):s,y=rise(i)+0.15,yl=i?rise(i-1)+0.15:-0.1,A=cl(a,in0),Bx=cl(b,in0),C=cl(a,o0),D=cl(b,o0);
      const q=0.86+0.22*((i*5+TIERS.length*0+n*3)%7)/7;k.mat(1,{color:STONE.map(v=>v*q),seed:0.2+n*0.013});k.quad(V(f,a0,A,yl),V(f,a0,Bx,yl),V(f,a0,Bx,y),V(f,a0,A,y));k.mat(lod?1:4,{color:lod?STONE:[0.27,0.17,0.09].map(v=>v*q),seed:(n*0.17)%1});k.quad(V(f,a0-0.05,A,y),V(f,a0-0.05,Bx,y),V(f,a0+0.42,cl(b,T*(a0+0.42)),y),V(f,a0+0.42,cl(a,T*(a0+0.42)),y).slice());
      k.mat(1,{color:STONE.map(v=>v*q*0.9),seed:0.4});k.quad(V(f,a0+0.42,cl(a,T*(a0+0.42)),y-0.005),V(f,a0+0.42,cl(b,T*(a0+0.42)),y-0.005),V(f,a1,D,y-0.005),V(f,a1,C,y-0.005));
      if(!lod){k.mat(4,{color:[0.22,0.13,0.065]});k.quad(V(f,a0-0.05,A,y-0.07),V(f,a0-0.05,Bx,y-0.07),V(f,a0-0.05,Bx,y),V(f,a0-0.05,A,y))}
      // where a tier ends, by the way in and by the stage
      if(!far)for(const [s,open] of [[a,!f&&a>0||f<-1.5],[b,!f&&b<0||f>1.5]])if(open){k.mat(1,{color:STONE.map(v=>v*0.95),seed:0.3});const P=[V(f,a0,s,-0.1),V(f,a1,s,-0.1),V(f,a1,s,y),V(f,a0,s,y)];s===a?k.quad(P[1],P[0],P[3],P[2]):k.quad(...P)}
      if(++n%7===0)yield}
    if(far)return;
    // posts of the gallery, a rail behind the last row, the pit's flags
    for(const [x,z] of POST){B.wood(BEAM);k.cyl(x,0.1,z,0.14,0.12,6.25,lod?6:10,{caps:false});if(!lod){B.gold().cyl(x,5.6,z,0.13,0.2,0.18,10);for(const s of [-1,1]){const r=Math.atan2(z-ZC,x)+s*PI/2;B.wood(BEAM).rod([[x,5.2,z],[x+Math.cos(r)*0.7,6.1,z+Math.sin(r)*0.7]],0.055,5)}}}
    yield;
    if(!lod){const R=B.R;for(let j=-7;j<7;j++)for(let i=-8;i<8;i++){const x=i*0.86+(j&1)*0.4,z=ZC+j*0.8+0.4;if(Math.abs(x)+0.4>6||z>0.1||Math.abs(x)+Math.max(0,ZC-z)*1>8.0||z-0.4<ZC-6)continue;k.mat(1,{color:[0.33,0.28,0.20].map(v=>v*(0.8+R()*0.35)),seed:R()});k.box(x,-0.2,z-0.39,x+0.84,0.03+R()*0.012,z+0.39,{faces:'t'})}yield;
      for(let j=0;j<9;j++)for(let i=-2;i<2;i++){k.mat(1,{color:[0.33,0.28,0.20].map(v=>v*(0.8+R()*0.35)),seed:R()});k.box(i*0.66,-0.2,-16.6+j*0.72,i*0.66+0.645,0.03+R()*0.012,-15.9+j*0.72,{faces:'t'})}yield;
      // timbers on the plaster, a painted roundel in every other field
      for(const f of ALL){for(const [a,b] of f?[span(f,WO)]:[[-T*WO,T*WO]]){const bar=(s0,s1,y0,y1)=>{k.mat(4,{color:BEAM,seed:0.3});const L=Math.abs(s1-s0),[x,z]=at(f,WO+0.03,(s0+s1)/2);k.push({x,z,yaw:-f});k.box(-L/2,y0,-0.06,L/2,y1,0.05);k.pop()};
        bar(a,b,2.22,2.42);bar(a,b,5.95,6.18);if(f)bar(a,b,4.1,4.24);const m=Math.round((b-a)/1.65);for(let i=0;i<=m;i++){const s=a+(b-a)*i/m;if(!f&&Math.abs(s)<1.6)continue;bar(s-0.08,s+0.08,2.4,6.0);
          if(i<m&&i%2===(f?0:1)&&(f||Math.abs(s+0.8)>2.2)){const [x,z]=at(f,WO+0.03,s+(b-a)/m/2);k.push({x,y:5.08,z,yaw:-f});B.paint([[0.30,0.06,0.04],[0.05,0.15,0.18],[0.45,0.27,0.06]][i%3],0.85).ball(0,0,0,0.44,0.44,0.05,18,6);playMask(B,0,0,-0.05,0.24,i%4?'moon':'sun');k.pop()}}yield}}}
    // the way in: a timber porch with a gilt gable, bills posted beside it, lanterns
    const pz=ZC-WO;B.wood(BEAM);for(const s of [-1,1]){k.box(s*1.95-0.2,-0.6,pz-0.72,s*1.95+0.2,4.1,pz-0.32)}k.box(-2.5,4.1,pz-0.8,2.5,4.42,pz);k.mat(3,{color:ROOF,seed:0.4});k.quad([-2.8,4.35,pz+0.05],[-2.8,4.35,pz-0.85],[0,5.9,pz-0.85],[0,5.9,pz+0.05]);k.quad([2.8,4.35,pz-0.85],[2.8,4.35,pz+0.05],[0,5.9,pz+0.05],[0,5.9,pz-0.85]);B.paint([0.34,0.05,0.035],0.85);k.tri([2.5,4.42,pz-0.7],[-2.5,4.42,pz-0.7],[0,5.75,pz-0.7]);
    if(lod)return;
    playMask(B,-0.42,4.86,pz-0.76,0.27,'sun');playMask(B,0.46,4.80,pz-0.76,0.25,'moon');X.lantern(-1.95,3.0,pz-0.95);X.lantern(1.95,3.0,pz-0.95);yield;
    for(const s of [-1,1]){B.wood([0.20,0.11,0.05]).box(s*3.4-0.7,0.9,pz-0.09,s*3.4+0.7,2.15,pz-0.02);for(let i=0;i<3;i++){const x=s*3.4-0.43+i*0.43;B.paint([[0.62,0.53,0.36],[0.50,0.20,0.10],[0.30,0.36,0.33]][i],0.85).box(x-0.17,1.05+(i&1)*0.08,pz-0.105,x+0.17,1.95,pz-0.09);playMask(B,x,1.62,pz-0.125,0.08,i&1?'moon':'sun')}}
    // flags over the ridge
    for(const f of [PI/4,-PI/4,PI/2,-PI/2]){const [x,z]=at(f,10.5,0);B.wood(BEAM).rod([[x,7.8,z],[x,10.4,z]],0.05,6);B.gold().ball(x,10.45,z,0.1,0.1,0.1,8,6);const c=f>0?[0.34,0.04,0.03]:[0.04,0.10,0.20];k.mat(6,{color:c,y:0.8});k.sheet(Array.from({length:3},(_,j)=>Array.from({length:8},(_,i)=>[x+i*0.2,10.3-j*0.35*(1-i*0.07),z+Math.sin(i*0.9)*0.10])))}
    yield;
  },
};
const OAKY=i=>[0.17,0.10,0.05].map(v=>v*(0.75+0.45*((i*7)%5)/5));
