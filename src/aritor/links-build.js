// The links between houses (links.js), built into the near chunk by houses.js. link(k,q): q's frame has x along the gap, z into it, y from q.y0
import {MAT} from '../assets/aritor-kit.js';
import {lotLook,FLOOR} from './material.js';
import {mulberry32} from '../lib/rng.js';
import {gateWidth} from './links.js';

const COPE=[.52,.45,.34],LEAF=[[.06,.13,.025],[.09,.16,.03],[.045,.10,.03]];
export function link(k,q){
  const [style,seed,district]=q.look,look=lotLook(style,seed,district),R=mulberry32((q.x*71.3+q.z*37.1)*100>>>0),hw=q.w/2,hd=q.d/2,h=q.y1-q.y0;
  const wall=(v=1)=>k.mat(look.wall.id,{color:look.wall.color.map(c=>c*v),seed}),stone=(v=1)=>k.mat(MAT.STONE,{color:COPE.map(c=>c*v),seed});
  k.push({x:q.x,y:q.y0,z:q.z,yaw:q.yaw});
  if(q.kind==='slit'){wall(.93);k.wall(hw,-hd,-hw,-hd,0,h);k.wall(-hw,hd,hw,hd,0,h);stone(.9);k.box(-hw,h,-hd-.04,hw,h+.1,hd+.04,{faces:'nst'})}
  else if(q.kind==='arch'){   // a buttress arch: one house leans on the other over the alley
    wall(.95);const open=q.w-.1,b=q.lo-q.y0;k.push({x:0,y:b,z:0});k.arch(open,2.75-b,q.d,.05,{top:h-b,voussoirs:true,seg:10,rise:open*.38,stone:{id:MAT.STONE,color:COPE}});k.pop();
    stone();k.box(-hw,h,-hd-.06,hw,h+.12,hd+.06,{faces:'nstb'});
    if(R()<.5)tuft(-hw*.4+R()*hw,h+.1,0,.5,.22,.3,26)}
  else if(q.kind==='pass'){   // rooms over a covered way
    const b=q.lo-q.y0,open=q.w-.3,Y=3;
    for(const s of [1,-1]){k.push({x:0,y:b,z:-s*(hd-.2)});wall();k.arch(open,2.7-b,.4,.15,{top:Y-b,voussoirs:true,seg:12,rise:open*.42,stone:{id:MAT.STONE,color:COPE}});k.pop()}
    const n=Math.max(1,Math.round(q.w/look.bay));wall();k.win({bay:q.w/n,floor:FLOOR,wall:FLOOR*4,kind:look.kind});
    for(const s of [1,-1]){k.wall(s*hw,-s*hd,-s*hw,-s*hd,Y,h,0,FLOOR)}k.win(null);
    // the ceiling: beams on brackets
    k.mat(MAT.TIMBER,{color:[.13,.085,.05],seed,ao:.7});k.quad([-hw,Y,-hd+.3],[hw,Y,-hd+.3],[hw,Y,hd-.3],[-hw,Y,hd-.3]);for(let z=-hd+.7;z<hd-.5;z+=.62)k.box(-hw,Y-.18,z-.07,hw,Y,z+.07,{faces:'nsb'});
    stone();for(const s of [-1,1])k.box(-hw,Y+.02,s*hd-.07,hw,Y+.2,s*hd+.07,{faces:'nstb'});
    k.mat(MAT.TILE,{color:look.roof.color,seed});k.gable(-hw,-hd,hw,hd,h,Math.min(1.3,q.d*.24),{over:.28,ridge:true,axis:'x',end:{id:look.wall.id,color:look.wall.color}});
    // a lamp hung under it for whoever comes through at night
    k.mat(MAT.FADDRAS,{y:.16,color:[1,.16,.07],seed});k.box(-.08,Y-.62,-.08,.08,Y-.42,.08);k.mat(MAT.PAINT,{color:[.035,.033,.032],seed});k.box(-.1,Y-.42,-.1,.1,Y-.38,.1);k.box(-.008,Y-.4,-.008,.008,Y,.008,{faces:'wens'})}
  else{   // a yard wall with an open gateway
    const g=gateWidth(q),b=q.lo-q.y0-.4,s=(q.w-g)/2;wall(.96);k.push({x:0,y:0,z:0});k.arch(g,2.15,q.d,Math.min(.3,s),{top:h,voussoirs:true,seg:10,stone:{id:MAT.STONE,color:COPE}});k.pop();
    const t=Math.min(.3,s);if(s>t)for(const e of [-1,1]){const a=e>0?g/2+t:-hw,c=e>0?hw:-g/2-t;wall(.96);k.wall(c,-hd,a,-hd,b,h);k.wall(a,hd,c,hd,b,h);stone(.7);k.box(a,b,-hd-.05,c,.45,hd+.05,{faces:'nst'})}
    k.mat(MAT.TILE,{color:look.roof.color,seed});k.quad([hw,h,-hd-.14],[-hw,h,-hd-.14],[-hw,h+.24,0],[hw,h+.24,0]);k.quad([-hw,h,hd+.14],[hw,h,hd+.14],[hw,h+.24,0],[-hw,h+.24,0]);
    if(R()<.75){const x=(R()-.5)*q.w*.7;for(let j=0;j<4;j++)tuft(x+(R()-.5)*.8,h+.15-j*.28,-hd-.1,.55-.08*j,.24,.16,34)}}
  k.pop();
  function tuft(x,y,z,rx,ry,rz,n){const col=LEAF[R()*3|0],from=k.ni;k.mat(MAT.LEAVES,{color:col,y:.02,seed:R()});
    for(let i=0;i<n;i++){const px=x+(R()*2-1)*rx,py=y+(R()*2-1)*ry,pz=z+(R()*2-1)*rz,s=.09+R()*.07,a=R()*6.3,u=[Math.cos(a)*s,Math.sin(a)*s*.6,Math.sin(a)*s*.4],v=[-Math.sin(a)*s*.7,Math.cos(a)*s*.7,.03];
      k.quad([px-u[0],py-u[1],pz-u[2]],[px-v[0],py-v[1],pz-v[2]],[px+u[0],py+u[1],pz+u[2]],[px+v[0],py+v[1],pz+v[2]])}
    k.fine.push(from,k.ni)}
}
