// The beasts of Aritor's streets (src/assets/aritor-beasts.js) set their hooves down: measured on the skin itself, moved over the ground at the
// pace its stride says. A planted hoof keeps its place (2 cm a step), lands level with the ground (1.5 cm) and never goes under it; the joints
// bend the right way; a rider's seat stays with the horse. Usage: node tools/aritor_beast_test.mjs
import * as THREE from 'three';
import {lifeParts,poseParts,partMatrices} from '../src/assets/aritor-life.js';
import {GAITS,LEGS,FRAMES,boneOf,saddleAt,SEAT,hoofAt,COATS} from '../src/assets/aritor-beasts.js';
let n=0,bad=0;const ok=(v,why)=>{n++;if(!v){bad++;console.error('FAIL '+why)}};
const N=96,v=new THREE.Vector3(),w=new THREE.Vector3();
for(const kind of ['bruskav','horse'])for(const lod of [0,1]){
  const parts=lifeParts(kind,{seed:1,lod}),names=parts.map(q=>q.name),g=parts[0].geometry,R=g.attributes.aRig,P=g.attributes.position;
  ok(parts.soft&&R.count===P.count,`${kind} ${lod}: a skin over bones`);
  {let sum=0;for(let i=0;i<R.count;i++){const a=R.getX(i),b=R.getZ(i),k=R.getW(i);if(!(a<parts.length&&b<parts.length&&k>=0&&k<=1&&Number.isFinite(P.getX(i)+P.getY(i)+P.getZ(i))))sum++}ok(!sum,`${kind} ${lod}: every vertex has its bones`)}
  const tris=g.index.count/3;ok(lod?tris<4200:tris<34000,`${kind} ${lod}: ${tris} triangles`);
  // the sole: the lowest vertices that belong to each hoof alone
  const soles=LEGS.map(([s,end])=>{const b=names.indexOf(boneOf(s,end,3)),L=[];for(let i=0;i<R.count;i++)if(R.getX(i)===b&&R.getW(i)>0.99&&P.getY(i)<0.02)L.push(i);return L});
  ok(soles.every(L=>L.length>=3),`${kind} ${lod}: four soles`);
  for(const [gait,q] of Object.entries(GAITS[kind])){
    const M=[],at=[];let under=0,knees=0;
    for(let k=0;k<N;k++){const t=k/N,pose=poseParts(parts,t,{speed:1,state:gait});partMatrices(parts,pose,M);
      soles.forEach((L,l)=>{const m=M[names.indexOf(boneOf(LEGS[l][0],LEGS[l][1],3))];let y=1e9,z=1e9,flat=-1e9;for(const i of L){v.fromBufferAttribute(P,i).applyMatrix4(m);y=Math.min(y,v.y);flat=Math.max(flat,v.y);z=Math.min(z,v.z)}
        (at[l]||=[]).push([y,z-t*q.stride,flat]);under=Math.min(under,y)});
      // hocks point back, knees fold back
      for(const [s,end] of LEGS){const i=names.indexOf(boneOf(s,end,2)),j=names.indexOf(boneOf(s,end,1)),h=names.indexOf(boneOf(s,end,3)),A=parts[i].pivot,B=parts[j].pivot,C=parts[h].pivot;
        v.fromArray(B).applyMatrix4(M[j]);w.fromArray(A).applyMatrix4(M[i]);const y0=v.y,z0=v.z,y1=w.y,z1=w.z;w.fromArray(C).applyMatrix4(M[h]);const x=(y1-y0)*(w.z-z1)-(z1-z0)*(w.y-y1);if(end==='fore'?x>0.004:x<-0.004)knees++}}
    ok(under>-0.015,`${kind} ${lod} ${gait}: a hoof ${(-under*100).toFixed(1)} cm under the ground`);ok(!knees,`${kind} ${lod} ${gait}: ${knees} joints bent the wrong way`);
    LEGS.forEach(([s,end],l)=>{const D=q.duty,from=q.at[end+s];let z0=null,slip=0,gap=0,down=0;
      for(let k=0;k<=N;k++){const u=k/N;if(u>D*0.97)break;const i=Math.round((u+from)*N),wrap=Math.floor(i/N),[y,z]=at[l][i%N],zz=z-wrap*q.stride;if(z0===null)z0=zz;slip=Math.max(slip,Math.abs(zz-z0));gap=Math.max(gap,Math.abs(y));down++}
      ok(slip<0.02,`${kind} ${lod} ${gait} ${end}${s}: slides ${(slip*100).toFixed(1)} cm`);ok(gap<0.015,`${kind} ${lod} ${gait} ${end}${s}: ${(gap*100).toFixed(1)} cm off the ground`);
      const mid=at[l][Math.round((D+(1-D)/2+from)*N)%N][0];ok(mid>0.03,`${kind} ${lod} ${gait} ${end}${s}: swings ${(mid*100).toFixed(1)} cm clear`)})}
  for(const state of ['idle','graze','toss',...(kind==='horse'?['tied']:[])])for(const t of [0,1.7,9.3,31]){const M=partMatrices(parts,poseParts(parts,t,{speed:0,state}));
    const low=Math.min(...soles.map((L,l)=>Math.min(...L.map(i=>v.fromBufferAttribute(P,i).applyMatrix4(M[names.indexOf(boneOf(LEGS[l][0],LEGS[l][1],3))]).y))));ok(low>-0.012&&low<0.012,`${kind} ${lod} ${state}: stands ${(low*100).toFixed(1)} cm`)}
  if(kind==='horse')for(const gait of ['walk','trot','canter'])for(let k=0;k<12;k++){const M=partMatrices(parts,poseParts(parts,k/12,{speed:1,state:gait})),s=saddleAt(gait,k/12);v.fromArray(SEAT).applyMatrix4(M[0]);ok(Math.abs(v.y-SEAT[1]-s[0])<0.004&&Math.abs(-(v.z-SEAT[2])-s[1])<0.03,`the seat at the ${gait}`)}
  // grazing, a horse's lips reach the grass
  if(kind==='horse'){const M=partMatrices(parts,poseParts(parts,3,{state:'graze'}));v.set(0,1.42,-1.5).applyMatrix4(M[names.indexOf('head')]);ok(v.y<0.20&&v.y>-0.02,`grazing, the lips are at ${v.y.toFixed(2)} m`)}
}
ok(COATS.length>=5,'coats to choose from');ok(hoofAt(GAITS.horse.walk,0)[1]===0,'a hoof lands');
console.log(bad?`aritor beasts: ${bad} of ${n} FAILED`:`aritor beasts: ${n} checks passed`);process.exit(bad?1:0);
