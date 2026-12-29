// Aritor's plants as models: the painted leaf atlas and the geometry of trees, the froughter, tomalt vine, flowers and undergrowth.
// trees.js instances them over the city with its own shaders; plantModel/bedModel/vineModel show one on its own (the asset catalog).
import * as THREE from 'three';
import {TREE_KINDS} from '../aritor/plan.js';
import {flowerbed,tomaltWall,drift} from './aritor-gardens.js';
import {tropicalGeometry} from './tropical.js';
import {catalogMesh} from './aritor-kit.js';
import {mulberry32} from '../lib/rng.js';
import {TAU,clamp} from '../lib/math.js';

export const TALL_KINDS=['poplar','spire','oak','umbrella','froughter','skideram','trestocur'];
// white, pale blue, blue, violet, lilac, gold, deep blue: the Ari beds
export const BLOOMS=[[0.82,0.84,0.86],[0.42,0.6,0.95],[0.1,0.2,0.78],[0.26,0.07,0.55],[0.55,0.34,0.8],[0.85,0.55,0.05],[0.05,0.08,0.5],[0.85,0.7,0.3]];
/* ---------- the leaf atlas: 4 x 3 cells of clusters, painted once; green marks petals ---------- */
const CELL=256,ROWS=3;
export const AW=CELL*4,AH=CELL*ROWS;
// 0 broad leaves, 1 pine needles, 2 cypress sprigs, 3 olive leaves, 4 fern frond, 5 grass, 6 flower heads, 7 a whole clump (far),
// 8 a cluster of five-petal blossom, 9 a clump in bloom (far), 10 a flowering plant, 11 a plant with flower spikes
export function paintAtlas(){
  const data=new Uint8Array(AW*AH*4),R=mulberry32(91);
  for(let i=0;i<AW*AH;i++){data[i*4]=data[i*4+2]=150}
  // a pointed leaf from (x,y) along angle a: length l, half width w, brightness v
  const leaf=(cell,x,y,a,l,w,v,petal=0)=>{
    const ox=(cell%4)*CELL,oy=(cell/4|0)*CELL,c=Math.cos(a),s=Math.sin(a),x1=x+c*l,y1=y+s*l;
    for(let j=Math.max(2,Math.floor(Math.min(y,y1)-w));j<=Math.min(CELL-3,Math.ceil(Math.max(y,y1)+w));j++)for(let i=Math.max(2,Math.floor(Math.min(x,x1)-w));i<=Math.min(CELL-3,Math.ceil(Math.max(x,x1)+w));i++){
      const t=((i-x)*c+(j-y)*s)/l,q=-(i-x)*s+(j-y)*c;if(t<0||t>1)continue;const hw=w*Math.pow(Math.sin(Math.PI*Math.min(1,t*0.9+0.08)),0.75);if(Math.abs(q)>hw)continue;
      const k=((oy+j)*AW+ox+i)*4,rib=Math.abs(q)<0.9?1.18:q>0?1.0:0.86;data[k]=data[k+2]=clamp(v*rib*(0.85+0.3*t),0,255);data[k+1]=petal;data[k+3]=255;
    }
  };
  const disc=(rx,ry)=>{for(;;){const x=R()*2-1,y=R()*2-1;if(x*x+y*y<=1)return [128+x*rx,128+y*ry]}};
  for(let i=0;i<120;i++){const [x,y]=disc(96,96);leaf(0,x,y,Math.atan2(y-128,x-128)+(R()-0.5)*2,20+R()*15,5+R()*3.5,85+i*1.1+R()*40)}
  for(let t=0;t<34;t++){const [x,y]=disc(82,70),n=26;for(let i=0;i<n;i++){const a=-Math.PI/2+(i/n-0.5)*5.2+(R()-0.5)*0.3;leaf(1,x,y+14,a,28+R()*22,1.6,95+t*3+R()*45)}}
  for(let i=0;i<520;i++){const [x,y]=disc(92,112);leaf(2,x,y+10,-Math.PI/2+(R()-0.5)*0.9+(x-128)*0.004,16+R()*12,3,80+i*0.24+R()*35)}
  for(let i=0;i<330;i++){const [x,y]=disc(102,100);leaf(3,x,y,Math.atan2(y-128,x-128)+(R()-0.5)*2.4,14+R()*11,3.8+R()*2.4,110+i*0.35+R()*50)}
  // the frond runs up its cell: stem and paired pinnae shrinking to the tip
  for(let t=0;t<1;t+=0.016)leaf(4,128,250-t*240,-Math.PI/2,7,2.4,120);
  for(let i=0;i<22;i++){const t=i/22,y=232-t*218,l=(1-t*0.85)*104*Math.min(1,0.45+t*3);for(const s of [-1,1]){leaf(4,128,y,s>0?-0.42:Math.PI+0.42,l,l*0.11+2,135+R()*60+t*40)}}
  for(let i=0;i<190;i++){const x=128+(R()-0.5)*200,a=-Math.PI/2+(x-128)*0.006+(R()-0.5)*0.8;leaf(5,x,252,a,60+R()*R()*180,1.5+R()*1.6,90+R()*120)}
  for(let i=0;i<40;i++){const [x,y]=disc(100,70);const cx=x,cy=y-20;for(let p=0;p<6;p++)leaf(6,cx,cy,p*TAU/6+i,11,5,215+R()*40)}
  for(let i=0;i<900;i++){const [x,y]=disc(112,112);leaf(7,x,y,R()*TAU,13+R()*10,5,55+(1-(y/256))*120+R()*55)}
  // a five-petal flower with a darker eye
  const bloom=(cell,x,y,r,turn,squash=1)=>{for(let p=0;p<5;p++){const a=turn+p*TAU/5;leaf(cell,x,y,a,r*(1-(1-squash)*Math.abs(Math.sin(a))),r*0.46,200+R()*45,255)}
    for(let p=0;p<4;p++)leaf(cell,x,y,turn+p*TAU/4,r*0.24,r*0.14,120,110)};
  for(let i=0;i<26;i++){const [x,y]=disc(95,95);leaf(8,x,y,R()*TAU,30+R()*18,8+R()*4,90+R()*70)}
  for(let i=0;i<24;i++){const [x,y]=disc(90,90);bloom(8,x,y,20+R()*11,R()*TAU)}
  for(let i=0;i<620;i++){const [x,y]=disc(112,112);leaf(9,x,y,R()*TAU,13+R()*10,5,55+(1-(y/256))*120+R()*55)}
  for(let i=0;i<70;i++){const [x,y]=disc(108,108);bloom(9,x,y,9+R()*7,R()*TAU)}
  // plants seen from the side, rooted at the foot of the cell
  for(let i=0;i<46;i++){const x=128+(R()-0.5)*90;leaf(10,x,252,-Math.PI/2+(x-128)*0.012+(R()-0.5)*1.5,35+R()*70,6+R()*5,80+R()*110)}
  for(let i=0;i<13;i++){const x=128+(R()-0.5)*190,y=40+R()*120;const dx=x-128,dy=y-250;leaf(10,128+dx*0.2,250,Math.atan2(dy,dx*0.8),Math.hypot(dx*0.8,dy),2,110);bloom(10,x,y,19+R()*11,R()*TAU,0.8)}
  for(let i=0;i<34;i++){const x=128+(R()-0.5)*80;leaf(11,x,252,-Math.PI/2+(x-128)*0.016+(R()-0.5)*1.2,60+R()*75,3.5+R()*3,80+R()*110)}
  for(let i=0;i<7;i++){const x=48+i*27+(R()-0.5)*14,top=14+R()*80;leaf(11,x,250,-Math.PI/2,250-top,2.2,110);
    for(let j=0;j<22;j++){const y=top+j*5.5,w=4+j*0.8;leaf(11,x+(R()-0.5)*w,y,R()*TAU,7+j*0.25,4.5,175+R()*75,255)}}
  const t=new THREE.DataTexture(data,AW,AH);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
}

/* ---------- the plants themselves ---------- */
const BARK=[0.13,0.085,0.055],PINEBARK=[0.15,0.09,0.06],OLIVEBARK=[0.16,0.14,0.11];
export function mesh(build){
  const P=[],N=[],U=[],C=[],A=[],I=[];
  const v=(p,n,u,col,leaf,wind)=>{P.push(...p);N.push(...n);U.push(...u);C.push(...col);A.push(leaf,wind);return P.length/3-1};
  const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
  // a tapered limb through points; sides around
  const limb=(pts,r0,r1,sides,col,wind=0)=>{
    const base=P.length/3;let len=0;
    pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],t=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
      const s=unit(Math.abs(t[1])>0.95?[t[1],-t[0],0]:[t[2],0,-t[0]]),u=[t[1]*s[2]-t[2]*s[1],t[2]*s[0]-t[0]*s[2],t[0]*s[1]-t[1]*s[0]];
      if(i)len+=Math.hypot(p[0]-a[0],p[1]-a[1],p[2]-a[2]);const r=r0+(r1-r0)*i/(pts.length-1)+(i===0?r0*0.45:0);
      for(let j=0;j<=sides;j++){const q=TAU*j/sides,n=[0,1,2].map(k=>s[k]*Math.cos(q)+u[k]*Math.sin(q));v([p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r],n,[j/sides,len*0.5],col,0,wind*i/pts.length)}});
    for(let i=0;i<pts.length-1;i++)for(let j=0;j<sides;j++){const q=base+i*(sides+1)+j,w=q+sides+1;I.push(q,q+1,w,w,q+1,w+1)}
  };
  // a leaf card centered at p, facing f, half width s and half height t, atlas cell; n is the normal it is lit by
  const card=(p,f,s,t,cell,n,col,wind,roll=0,kind=1)=>{
    const F=unit(f);let r=unit(Math.abs(F[1])>0.95?[1,0,0]:[F[2],0,-F[0]]),u=[F[1]*r[2]-F[2]*r[1],F[2]*r[0]-F[0]*r[2],F[0]*r[1]-F[1]*r[0]];
    const c=Math.cos(roll),sn=Math.sin(roll);[r,u]=[[0,1,2].map(k=>r[k]*c+u[k]*sn),[0,1,2].map(k=>u[k]*c-r[k]*sn)];
    const cx=(cell%4)*0.25,cy=(cell/4|0)/ROWS,q=[[-1,-1],[1,-1],[1,1],[-1,1]],base=P.length/3;
    for(const [a,b] of q)v([0,1,2].map(k=>p[k]+r[k]*a*s+u[k]*b*t),n,[cx+(a*0.5+0.5)*0.25,cy+(0.5-b*0.5)/ROWS],col,kind,wind);
    I.push(base,base+1,base+2,base,base+2,base+3);
  };
  // a strip bending along pts with the given widths, for fronds
  const strip=(pts,wide,cell,col,wind)=>{
    const cx=(cell%4)*0.25,cy=(cell/4|0)/ROWS,base=P.length/3;
    pts.forEach((p,i)=>{const t=i/(pts.length-1),b=pts[Math.min(pts.length-1,i+1)],a=pts[Math.max(0,i-1)],d=unit([b[0]-a[0],0,b[2]-a[2]]),s=[-d[2],0,d[0]];
      for(const k of [-1,1])v([p[0]+s[0]*wide*k,p[1],p[2]+s[2]*wide*k],unit([d[0]*0.4,1,d[2]*0.4]),[cx+(k*0.5+0.5)*0.25,cy+(1-t)/ROWS],col,1,wind*t)});
    for(let i=0;i<pts.length-1;i++){const q=base+i*2;I.push(q,q+1,q+3,q,q+3,q+2)}
  };
  build({limb,card,strip,v,P,I});
  const g=new THREE.BufferGeometry(),a=(k,x,s)=>g.setAttribute(k,new THREE.Float32BufferAttribute(x,s));
  a('position',P,3);a('normal',N,3);a('uv',U,2);a('color',C,3);a('aux',A,2);g.setIndex(I);return g;
}
// clumps of cards filling an ellipsoid; the light normal points out of the whole crown, so it shades as one round mass.
// `dense` trades card size for card count, so leaves close by stay small
let dense=1;
export const setDense=v=>{dense=v};
export function crown(card,R,o){
  const {c,r,n:base,size:wide,cell,col,wind=1,core=0.25,up=0.35,aim=null,kind=1}=o;
  const n=Math.round(base*dense),size=wide/Math.sqrt(dense);
  for(let i=0;i<n;i++){
    let x,y,z,q;do{x=R()*2-1;y=R()*2-1;z=R()*2-1;q=x*x+y*y+z*z}while(q>1||q<core);
    const p=[c[0]+x*r[0],c[1]+y*r[1],c[2]+z*r[2]],nl=Math.hypot(x,y+up,z)||1,f=aim?aim(x,y,z):[x+(R()-0.5)*1.6,y*0.6+(R()-0.2)*1.2,z+(R()-0.5)*1.6],s=size*(0.75+R()*0.5),k=0.62+0.38*(y*0.5+0.5)+(R()-0.5)*0.2;
    card(p,f,s,s,cell,[x/nl,(y+up)/nl,z/nl],col.map(v=>v*k),wind,(R()-0.5)*(aim?0.3:2.4),kind);
  }
}
export const GREEN={broad:[0.055,0.118,0.032],broad2:[0.072,0.124,0.03],pine:[0.035,0.085,0.028],cypress:[0.022,0.060,0.026],olive:[0.082,0.132,0.058],bush:[0.060,0.120,0.028],fern:[0.075,0.17,0.028]};
// the tall trees (adorn.js plants them): lod 0 full, 1 light, 2 a few dozen triangles that keep the shape from across the city
function tallTree(kind,lod,R){
  const ra=(a,b)=>a+(b-a)*R(),sides=lod?3:8,pick=(a,b,c)=>lod===0?a:lod===1?b:c;
  return mesh(({limb,card})=>{
    const leaves=(c,r,n,size,cell,col,o={})=>crown(card,R,{c,r,n:Math.max(1,Math.round(n)),size,cell,col,...o});
    if(kind==='poplar'||kind==='spire'){
      const pop=kind==='poplar',H=pop?19:18,W=pop?2:1.3,col=pop?[0.075,0.135,0.032]:GREEN.cypress,cell=pop?0:2;
      limb(lod===2?[[0,-0.4,0],[0,H*0.3,0]]:[[0,-0.4,0],[0.05,H*0.3,0],[0,H*0.65,0.05],[0,H*0.92,0]],pop?0.34:0.26,0.05,lod===2?3:sides,pop?OLIVEBARK:BARK,0.12);
      const n=pick(pop?330:300,60,9),low=pop?2.6:0.7;
      for(let i=0;i<n;i++){const t=(i+R())/n,y=low+t*(H-low),rr=W*(0.3+0.75*Math.sin(Math.PI*Math.min(1,t*0.84+0.1)))*(t>0.82?(1-t)*4.6+0.18:1),a=i*2.4+ra(-0.4,0.4),x=Math.cos(a),z=Math.sin(a),s=pick(pop?0.56:0.5,1.15,pop?2.1:1.7),shade=0.68+t*0.55+ra(-0.14,0.14);
        card([x*rr*(lod===2?0.2:0.62),y,z*rr*(lod===2?0.2:0.62)],[x,0.2,z],Math.min(s*0.85,rr+0.25),s*1.35,cell,[x*0.9,0.45,z*0.9],col.map(v=>v*shade),0.2+t*0.45,ra(-0.2,0.2));
        if(lod===0&&i%2===0)card([x*rr*0.25,y+0.2,z*rr*0.25],[-z,0.15,x],0.6,1,cell,[x*0.5,0.8,z*0.5],col.map(v=>v*0.62),0.25)}
    }else if(kind==='oak'){   // a broad old shade tree: a great trunk, heavy limbs out and up, the crown in masses
      const bark=[0.078,0.064,0.048];
      if(lod===0)for(let i=0;i<9;i++){const a=i*TAU/9+ra(-0.2,0.2),c=Math.cos(a),q=Math.sin(a);limb([[c*0.78,-0.2,q*0.78],[c*0.6,1.2,q*0.6],[c*ra(0.45,0.55),3,q*ra(0.45,0.55)],[c*0.3,4.6,q*0.3]],ra(0.12,0.2),0.06,4,bark.map(v=>v*ra(0.7,1.3)))}
      limb([[0,-0.5,0],[0.1,1.6,-0.05],[-0.08,3.2,0.08],[0,4.6,0]],0.72,0.48,lod===2?4:sides+2,bark,0.02);
      if(lod===0)for(let i=0;i<6;i++){const a=i*TAU/6+ra(-0.3,0.3),c=Math.cos(a),q=Math.sin(a);limb([[c*0.4,0.9,q*0.4],[c*1.05,0.15,q*1.05],[c*ra(1.6,2.3),-0.3,q*ra(1.6,2.3)]],0.28,0.05,5,bark)}
      const n=pick(6,6,4);
      for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.35,0.35),c=Math.cos(a),q=Math.sin(a),L=ra(4.2,6),y=ra(7,10.5),e=[c*L,y,q*L];
        if(lod<2)limb([[0,ra(3.2,4.4),0],[c*L*0.35,y*0.66,q*L*0.35],[c*L*0.7,y*0.86,q*L*0.7],e],0.38,0.07,lod?3:7,bark,0.15);
        if(lod===0)for(const d of [-1,1])limb([[c*L*0.45,y*0.72,q*L*0.45],[c*L*0.7-q*d*1.6,y+0.4,q*L*0.7+c*d*1.6],[c*L*0.75-q*d*2.8,y+1.4,q*L*0.75+c*d*2.8]],0.14,0.03,4,bark,0.3);
        leaves([c*(L+0.3),y+0.9,q*(L+0.3)],[2.9,2.1,2.9],pick(78,11,2),pick(0.72,1.65,3),0,i%2?GREEN.broad:GREEN.broad2)}
      leaves([0,12.6,0],[5,3.7,5],pick(170,24,5),pick(0.76,1.8,3.6),0,GREEN.broad2.map(v=>v*1.05));
      if(lod<2)for(let i=0;i<pick(5,3,0);i++){const a=ra(0,TAU);leaves([Math.cos(a)*3,ra(7,8.5),Math.sin(a)*3],[1.8,1,1.8],pick(30,6,0),pick(0.6,1.3,0),0,GREEN.broad)}
    }else if(kind==='umbrella'){   // the hill pine: a tall bare leaning stem under a flat wide head
      const bx=ra(-1.4,1.4),bz=ra(-1.4,1.4),top=13.4;
      limb([[0,-0.4,0],[bx*0.2,4.5,bz*0.2],[bx*0.7,9,bz*0.7],[bx,top-1,bz]],0.5,0.18,lod===2?4:sides,PINEBARK,0.08);
      const n=pick(8,6,4);for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.3,0.3),q=ra(2.8,4.4),e=[bx+Math.cos(a)*q,top+ra(-0.4,0.7),bz+Math.sin(a)*q];
        if(lod<2)limb([[bx*0.8,ra(9.2,11.4),bz*0.8],[(bx+e[0])/2,e[1]-1.1,(bz+e[2])/2],e],0.19,0.05,lod?3:6,PINEBARK,0.2);
        leaves(e,[2.4,1.05,2.4],pick(46,7,2),pick(0.76,1.6,2.7),1,GREEN.pine,{up:0.9})}
      leaves([bx,top+1.2,bz],[4.2,1.5,4.2],pick(90,14,3),pick(0.84,1.9,3.3),1,GREEN.pine.map(v=>v*1.15),{up:1});
    }else if(kind==='froughter'){   // Ari's own, grown to a street tree: forking low, white and blue bloom among the leaves
      const bark=[0.16,0.11,0.075];limb([[0,-0.4,0],[0.2,0.9,-0.1],[-0.1,1.9,0.12],[0,2.6,0]],0.55,0.3,lod===2?4:sides,bark,0.02);
      const n=pick(5,5,3);for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.3,0.3),c=Math.cos(a),q=Math.sin(a),L=ra(3,4.2),y=ra(5,6.8);
        if(lod<2)limb([[0,2.1,0],[c*L*0.3,3.4,q*L*0.3],[c*L*0.75,y-0.7,q*L*0.75],[c*L,y+0.6,q*L]],0.25,0.05,lod?3:6,bark,0.2);
        leaves([c*L,y+1,q*L],[1.9,1.35,1.9],pick(36,6,2),pick(0.55,1.25,2.1),0,[0.075,0.14,0.04]);leaves([c*L,y+1,q*L],[2.05,1.45,2.05],pick(30,5,1),pick(0.4,0.95,1.8),8,[0.05,0.11,0.035],{core:0.45,kind:3})}
      leaves([0,8.6,0],[2.8,2,2.8],pick(70,11,3),pick(0.6,1.35,2.6),9,[0.07,0.13,0.04],{kind:3});
    }else if(kind==='skideram'){   // skideram: a straight reddish stem, boughs in flat shelves that narrow upward
      const bark=[0.13,0.075,0.052];limb([[0,-0.4,0],[0,5,0],[0.1,10,0],[0,14.4,0]],0.44,0.07,lod===2?4:sides,bark,0.1);
      const tiers=pick(6,5,4);for(let i=0;i<tiers;i++){const t=i/tiers,y=4+t*10.2,rr=4.8*(1-t*0.72),m=pick(5,4,2),turn=i*1.3;
        for(let j=0;j<m;j++){const a=j*TAU/m+turn+ra(-0.2,0.2),e=[Math.cos(a)*rr*0.68,y+ra(-0.2,0.35),Math.sin(a)*rr*0.68];
          if(lod<2)limb([[0,y-0.2,0],[e[0]*0.6,y+0.15,e[2]*0.6],e],0.12*(1-t*0.5),0.02,lod?3:5,bark,0.3);
          leaves(e,[rr*0.46,0.34,rr*0.46],pick(16,3,1),pick(0.3+rr*0.11,rr*0.34+0.4,rr*0.75),3,[0.06,0.13,0.075],{up:1.1})}}
      leaves([0,14.6,0],[0.9,1,0.9],pick(22,5,2),pick(0.5,0.9,1.4),3,[0.07,0.15,0.08]);
    }else{   // trestocur: a knot of roots standing out of the bank, and a low wide head of leaves over it
      const bark=[0.17,0.12,0.08],m=pick(9,6,4);
      for(let i=0;i<m;i++){const a=i*TAU/m+ra(-0.3,0.3),c=Math.cos(a),q=Math.sin(a),L=ra(1.4,3.2);
        limb([[c*L,-0.5,q*L],[c*L*0.8+ra(-0.4,0.4),ra(0.7,1.4),q*L*0.8+ra(-0.4,0.4)],[c*0.3,ra(2,3),q*0.3],[-c*ra(0.3,1.2),ra(3.4,4.6),-q*ra(0.3,1.2)]],ra(0.16,0.27),0.07,lod===2?3:lod?3:6,bark,0.04)}
      const n=pick(6,5,3);for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.3,0.3),q=ra(1.8,2.9);leaves([Math.cos(a)*q,ra(4.6,5.8),Math.sin(a)*q],[2,1.25,2],pick(48,8,2),pick(0.55,1.3,2.3),0,[0.05,0.115,0.05])}
      leaves([0,6.2,0],[2.8,1.6,2.8],pick(70,10,3),pick(0.6,1.4,2.6),0,[0.065,0.13,0.055]);
    }
  });
}
// lod 0 full, 1 light
export function treeGeometry(kind,variant,lod){
  const R=mulberry32(701+variant*97+TREE_KINDS.indexOf(kind)*13),ra=(a,b)=>a+(b-a)*R(),sides=lod?3:7;
  if(TALL_KINDS.includes(kind))return tallTree(kind,lod,R);
  return mesh(({limb,card})=>{
    if(kind==='broad'){
      const col=variant?GREEN.broad2:GREEN.broad,th=variant?4.4:3.2,lean=[ra(-0.5,0.5),ra(-0.5,0.5)];
      limb([[0,-0.3,0],[lean[0]*0.3,th*0.5,lean[1]*0.3],[lean[0],th,lean[1]],[lean[0]*1.3,th+2.2,lean[1]*1.3]],variant?0.24:0.34,0.08,sides,BARK,0.2);
      const n=variant?4:5;
      for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.5,0.5),reach=ra(1.6,2.7),y=th+ra(1.0,3.0),end=[lean[0]+Math.cos(a)*reach,y,lean[1]+Math.sin(a)*reach];
        if(!lod)limb([[lean[0]*0.8,th*ra(0.72,1),lean[1]*0.8],[lean[0]+Math.cos(a)*reach*0.5,y-0.8,lean[1]+Math.sin(a)*reach*0.5],end],0.14,0.04,5,BARK,0.4);
        crown(card,R,{c:end,r:[1.7,1.35,1.7],n:lod?4:36,size:lod?1.15:0.58,cell:0,col})}
      crown(card,R,{c:[lean[0],th+3.4,lean[1]],r:[2.6,2.0,2.6],n:lod?9:85,size:lod?1.35:0.62,cell:0,col});
    }else if(kind==='pine'){
      if(!variant){   // the umbrella pine
        const bx=ra(-1,1),bz=ra(-1,1);limb([[0,-0.3,0],[bx*0.25,3,bz*0.25],[bx*0.8,6,bz*0.8],[bx,8.2,bz]],0.3,0.12,sides,PINEBARK,0.15);
        for(let i=0;i<5;i++){const a=i*TAU/5+ra(-0.4,0.4),e=[bx+Math.cos(a)*ra(1.8,2.9),ra(8.6,9.6),bz+Math.sin(a)*ra(1.8,2.9)];
          if(!lod)limb([[bx*0.85,ra(6.2,7.6),bz*0.85],[(bx+e[0])/2,e[1]-0.9,(bz+e[2])/2],e],0.12,0.04,5,PINEBARK,0.3);
          crown(card,R,{c:e,r:[1.8,0.75,1.8],n:lod?4:26,size:lod?1.1:0.62,cell:1,col:GREEN.pine,up:0.8})}
        crown(card,R,{c:[bx,9.7,bz],r:[2.6,0.9,2.6],n:lod?6:40,size:lod?1.3:0.68,cell:1,col:GREEN.pine,up:0.9});
      }else{   // a ragged hill pine, tiers of boughs
        limb([[0,-0.3,0],[0.15,4,0.1],[0,8,0],[0,11,0]],0.26,0.04,sides,PINEBARK,0.25);
        const tiers=lod?4:8;for(let i=0;i<tiers;i++){const t=i/tiers,y=3.2+t*7.6,rr=2.9*(1-t*0.78),m=lod?3:5;
          for(let j=0;j<m;j++){const a=j*TAU/m+i*2.4+ra(-0.3,0.3),e=[Math.cos(a)*rr*0.7,y+ra(-0.3,0.2),Math.sin(a)*rr*0.7];
            if(!lod&&i<5)limb([[0,y+0.3,0],e],0.06,0.02,4,PINEBARK,0.3);
            crown(card,R,{c:e,r:[rr*0.45,0.4,rr*0.45],n:lod?1:7,size:lod?rr*0.62:0.3+rr*0.14,cell:1,col:GREEN.pine,up:0.9})}}
        crown(card,R,{c:[0,11.2,0],r:[0.3,0.6,0.3],n:lod?2:8,size:0.5,cell:1,col:GREEN.pine});
      }
    }else if(kind==='cypress'){
      limb([[0,-0.3,0],[0,2,0],[0,5,0]],0.17,0.06,sides,BARK,0.1);
      const n=lod?14:130;for(let i=0;i<n;i++){const t=(i+R())/n,y=0.6+t*9.2,rr=(0.25+Math.sin(Math.PI*Math.min(1,t*0.86+0.12))*0.82)*(t>0.85?(1-t)*5+0.25:1),a=i*2.4+ra(-0.3,0.3),x=Math.cos(a),z=Math.sin(a),s=lod?0.85:0.4;
        card([x*rr*0.6,y,z*rr*0.6],[x,0.25,z],s*0.8,s*1.6,2,[x*0.9,0.45,z*0.9],GREEN.cypress.map(v=>v*(0.7+t*0.5+ra(-0.1,0.1))),0.25+t*0.5,ra(-0.15,0.15));
        if(!lod&&i%3===0)card([x*rr*0.25,y,z*rr*0.25],[-z,0.1,x],0.45,0.8,2,[x*0.5,0.8,z*0.5],GREEN.cypress.map(v=>v*0.7),0.3)}
    }else if(kind==='olive'){
      const k=ra(-0.4,0.4);limb([[0,-0.3,0],[k,0.6,k*0.5],[-k*0.6,1.3,0.2],[0.1,2.1,0]],0.36,0.14,sides,OLIVEBARK,0.1);
      for(let i=0;i<4;i++){const a=i*TAU/4+ra(-0.5,0.5),e=[Math.cos(a)*ra(1,1.8),ra(2.6,3.7),Math.sin(a)*ra(1,1.8)];
        if(!lod)limb([[-k*0.3,1.3,0.1],[e[0]*0.5,e[1]-0.7,e[2]*0.5],e],0.13,0.03,5,OLIVEBARK,0.3);
        crown(card,R,{c:e,r:[1.25,0.9,1.25],n:lod?3:24,size:lod?0.95:0.48,cell:3,col:GREEN.olive})}
      crown(card,R,{c:[0,3.6,0],r:[1.8,1.1,1.8],n:lod?5:34,size:lod?1.0:0.5,cell:3,col:GREEN.olive});
    }else{   // bush
      crown(card,R,{c:[0,0.55,0],r:[0.85,0.65,0.85],n:lod?5:34,size:lod?0.62:0.33,cell:variant?3:0,col:variant?GREEN.olive:GREEN.bush,core:0.1,up:0.7,wind:0.5});
      if(!lod&&variant===0&&R()<1)crown(card,R,{c:[0,0.75,0],r:[0.9,0.6,0.9],n:5,size:0.2,cell:6,col:[0.6,0.5,0.4],core:0.55,wind:0.5});
    }
  });
}
// the froughter: a short gnarled trunk, limbs spreading low and turning up, an airy crown, sprays low enough to pluck from,
// bloom in clusters and fallen petals beneath. Crown about 4.4 m out and 5.2 m up at scale 1
export function froughterGeometry(variant,lod){
  const R=mulberry32(911+variant*131),ra=(a,b)=>a+(b-a)*R(),sides=lod?4:9,n=4+variant,turn=R()*TAU,bark=[0.16,0.11,0.075];
  return mesh(({limb,card})=>{
    limb([[0,-0.3,0],[0.14,0.3,-0.09],[-0.1,0.68,0.11],[0.07,1.0,-0.02],[0,1.3,0]],0.4,0.24,sides,bark,0.02);
    if(!lod)for(let i=0;i<5;i++){const a=turn+i*TAU/5+ra(-0.4,0.4),c=Math.cos(a),s=Math.sin(a);limb([[c*0.2,0.45,s*0.2],[c*0.55,0.08,s*0.55],[c*ra(0.9,1.3),-0.12,s*ra(0.9,1.3)]],0.14,0.03,5,bark)}
    const clumps=[];
    for(let i=0;i<n;i++){const a=turn+TAU*i/n+ra(-0.3,0.3),c=Math.cos(a),s=Math.sin(a),L=ra(2.6,3.6),y=ra(1.7,2.4),k=ra(-0.55,0.55),
        B=[[0,0.95,0],[c*L*0.28-s*k*0.4,ra(1.5,1.75),s*L*0.28+c*k*0.4],[c*L*0.55+s*k*0.5,y-0.1,s*L*0.55-c*k*0.5],[c*L*0.82-s*k*0.3,y+0.15,s*L*0.82+c*k*0.3],[c*L,y+0.85,s*L]];
      limb(B,0.21,0.05,lod?3:7,bark,0.2);
      if(!lod){for(const [j,d] of [[1,1],[2,-1],[3,1]]){const b=B[j],e=[b[0]-s*d*ra(0.6,1.2)+c*0.3,b[1]+ra(0.7,1.4),b[2]+c*d*ra(0.6,1.2)+s*0.3];limb([b,[(b[0]+e[0])/2+ra(-0.2,0.2),(b[1]+e[1])/2,(b[2]+e[2])/2+ra(-0.2,0.2)],e],0.08,0.015,4,bark,0.4)}}
      clumps.push([c*(L+0.1),y+1.15+ra(0,0.3),s*(L+0.1),ra(1.15,1.4)]);
      const m=turn+TAU*(i+0.5)/n;clumps.push([Math.cos(m)*ra(1.5,2.3),ra(3.0,3.8),Math.sin(m)*ra(1.5,2.3),ra(1.2,1.5)]);
    }
    clumps.push([0,ra(4.1,4.5),0,1.5],[ra(-0.8,0.8),3.3,ra(-0.8,0.8),1.4]);
    const petal=[0.05,0.11,0.035];
    for(const [x,y,z,r] of clumps){
      crown(card,R,{c:[x,y,z],r:[r,r*0.68,r],n:lod?7:30,size:lod?0.85:0.34,cell:0,col:R()<0.5?[0.06,0.125,0.035]:[0.085,0.15,0.04],core:0.1,wind:0.7});
      crown(card,R,{c:[x,y,z],r:[r*1.08,r*0.76,r*1.08],n:lod?6:28,size:lod?0.6:0.24,cell:8,col:petal,core:0.45,wind:0.7,kind:3});
    }
    for(let i=0;i<6;i++){const a=turn+i*TAU/6+ra(-0.3,0.3),q=ra(2.2,3.5),e=[Math.cos(a)*q,ra(1.6,2.05),Math.sin(a)*q];
      if(!lod)limb([[e[0]*0.6,e[1]+0.75,e[2]*0.6],[e[0]*0.85,e[1]+0.4,e[2]*0.85],e],0.045,0.008,4,bark,0.6);
      crown(card,R,{c:e,r:[0.46,0.3,0.46],n:lod?3:11,size:lod?0.36:0.15,cell:0,col:[0.09,0.16,0.04],core:0,wind:0.9});
      crown(card,R,{c:e,r:[0.48,0.32,0.48],n:lod?2:9,size:lod?0.34:0.15,cell:8,col:petal,core:0.2,wind:0.9,kind:3})}
    if(!lod)for(let i=0;i<70;i++){const a=R()*TAU,q=0.5+Math.sqrt(R())*3.9,s=ra(0.08,0.2);card([Math.cos(a)*q,0.035+R()*0.012,Math.sin(a)*q],[0,1,0],s,s,8,[0,1,0],petal,0,R()*6,3)}
  });
}
// tomalt vine on a wall that faces -z: 2.2 m wide, 3.6 m high at scale 1. Woody stems, then leaves in layers standing off them
export function vineGeometry(variant,lod){
  const R=mulberry32(57+variant*19),ra=(a,b)=>a+(b-a)*R(),bark=[0.14,0.095,0.06];
  return mesh(({limb,card})=>{
    const stems=[];
    for(let i=0;i<3;i++){const p=[[-0.7+i*0.7+ra(-0.2,0.2),-0.1,-0.03]];for(let j=1;j<=6;j++)p.push([clamp(p[j-1][0]+ra(-0.42,0.42),-1.05,1.05),j*ra(0.52,0.58),-ra(0.02,0.07)]);stems.push(p);
      limb(p,0.075,0.012,lod?3:6,bark);
      if(!lod)for(const j of [2,4]){const b=p[j],d=R()<0.5?-1:1;limb([b,[b[0]+d*0.3,b[1]+0.22,-0.06],[b[0]+d*ra(0.5,0.8),b[1]+ra(0.3,0.6),-0.05]],0.03,0.006,4,bark)}}
    const n=lod?46:330;
    for(let i=0;i<n;i++){const p=stems[i%3][1+(R()*6|0)],depth=R(),x=clamp(p[0]+ra(-0.45,0.45),-1.15,1.15),y=Math.max(0.1,p[1]+ra(-0.35,0.35)),s=lod?0.3:ra(0.11,0.18),k=0.55+depth*0.7;
      card([x,y,-0.05-depth*depth*0.26],[ra(-0.5,0.5),ra(-0.15,0.7),-1],s,s,0,[0,0.55,-0.85],[0.05,0.12,0.033].map(v=>v*k*ra(0.85,1.2)),0.12,ra(-3,3))}
  });
}
// a flowering plant about 0.45 m high at scale 1: spike=false daisies and cushions, true tall spikes
export function flowerGeometry(spike,lod){
  const R=mulberry32(spike?77:78),ra=(a,b)=>a+(b-a)*R(),up=[0,0.85,0.5],green=[0.06,0.12,0.03];
  return mesh(({card})=>{
    const n=lod?2:4,h=spike?0.34:0.22;
    for(let i=0;i<n;i++){const a=i*Math.PI/n+ra(-0.2,0.2),o=lod?0:0.09,c=Math.cos(a*2),sn=Math.sin(a*2);
      card([c*o,h*0.92,sn*o],[Math.cos(a),0.12,Math.sin(a)],lod?0.24:0.18,h,spike?11:10,up,green,0.5,ra(-0.12,0.12),2)}
    if(!lod){for(let i=0;i<3;i++){const a=i*TAU/3+ra(-0.3,0.3);card([Math.cos(a)*0.12,0.07,Math.sin(a)*0.12],[Math.cos(a)*0.3,1,Math.sin(a)*0.3],0.13,0.13,0,[0,1,0],green,0.2,R()*6)}
      if(!spike)for(let i=0;i<4;i++)card([ra(-0.16,0.16),ra(0.24,0.4),ra(-0.16,0.16)],[ra(-0.5,0.5),1,ra(-0.5,0.5)],0.085,0.085,8,[0,1,0],green,0.5,R()*6,2)}
  });
}
// undergrowth: 0 fern, 1 sapling, 2 grass, 3 flowers
export function smallGeometry(kind){
  const R=mulberry32(31+kind*7),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb,card,strip})=>{
    if(kind===0)for(let i=0;i<9;i++){const a=i*TAU/9+ra(-0.3,0.3),x=Math.cos(a),z=Math.sin(a),l=ra(0.6,1.05),h=ra(0.35,0.75);
      strip([[0,0,0],[x*l*0.3,h*0.8,z*l*0.3],[x*l*0.68,h,z*l*0.68],[x*l,h*0.55,z*l]],l*0.22,4,GREEN.fern.map(v=>v*ra(0.7,1.25)),0.5)}
    else if(kind===1){limb([[0,-0.1,0],[0.08,1.2,0.03],[0,2.6,0]],0.05,0.015,4,BARK,0.6);for(let i=0;i<4;i++)crown(card,R,{c:[ra(-0.3,0.3),1.4+i*0.45,ra(-0.3,0.3)],r:[0.5,0.35,0.5],n:6,size:0.27,cell:0,col:GREEN.broad2,core:0.05})}
    // grass: many small tufts over most of a meter
    else if(kind===2)for(let i=0;i<11;i++){const x=ra(-0.5,0.5),z=ra(-0.5,0.5),a=R()*TAU,h=ra(0.07,0.13);card([x,h*0.85,z],[Math.cos(a),0.25,Math.sin(a)],h*1.35,h,5,[0,1,0],[0.085,0.14,0.034].map(v=>v*ra(0.8,1.2)),0.45,ra(-0.2,0.2))}
    else{for(let i=0;i<3;i++){const x=ra(-0.4,0.4),z=ra(-0.4,0.4);card([x,0.1,z],[ra(-1,1),0,ra(-1,1)],0.14,0.12,5,[0,1,0],[0.085,0.14,0.034],0.4)}
      for(let i=0;i<6;i++){const col=[[0.75,0.72,0.66],[0.8,0.55,0.06],[0.22,0.3,0.75],[0.3,0.12,0.6]][i%4?0:(R()*4|0)];card([ra(-0.4,0.4),ra(0.12,0.22),ra(-0.4,0.4)],[0,1,0.3],0.045,0.045,6,[0,1,0],col,0.4,R()*6)}}
  });
}
// the island's plants (tropical.js) in the format of the trees' shader: aux.x 0 bark, 1 a card of the atlas, -1 a modeled leaf, -2 a petal;
// aux.y how far the wind bends it. Their leaf cards are laid on the broad leaves' cell. moss: green on whatever faces up (rocks)
export function islandPlant(kind,{seed=1,lod=0,moss=false}={}){
  const src=tropicalGeometry(kind,{seed,lod}),A=src.attributes.aux,U=src.attributes.uv,C=src.attributes.color,N=src.attributes.normal,cards=src.userData.cards,n=A.count,aux=new Float32Array(n*2),uv=new Float32Array(n*2);
  for(let i=0;i<n;i++){const w=A.getW(i),card=cards&&w>0.5&&w<1.5;aux[i*2]=w<0.5||w>2.5?0:card?1:w>1.5?-2:-1;aux[i*2+1]=A.getX(i);
    uv[i*2]=card?(U.getX(i)*4%1)*0.25:U.getX(i);uv[i*2+1]=card?U.getY(i)/ROWS:U.getY(i);
    if(moss){const k=clamp(N.getY(i)*2.2-0.5,0,1);C.setXYZ(i,C.getX(i)*(1-k)+0.05*k,C.getY(i)*(1-k)+0.11*k,C.getZ(i)*(1-k)+0.02*k)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',src.attributes.position);g.setAttribute('normal',N);g.setAttribute('color',C);
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aux',new THREE.BufferAttribute(aux,2));g.setIndex(src.index);return g;
}
// shrubs and bushes, 0.4 to 2.5 m at scale 1, one mesh each
export const SHRUBS=['box','hedge','rose','oleander','lavender','lilac','juniper','laurel','berry','broom','pampas'];
// plate: for a picture of one on its own (the journal): heads stand on stems that reach them, and berries are a size to be seen.
// The city's own are planted without it.
export function shrubGeometry(kind,{plate=false}={}){
  const R=mulberry32(1201+SHRUBS.indexOf(kind)*31),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb,card})=>{
    const leaves=(c,r,n,size,cell,col,o={})=>crown(card,R,{c,r,n,size,cell,col,core:0.12,wind:0.3,...o});
    const stems=(n,h,w)=>{for(let i=0;i<n;i++){const a=i*TAU/n+ra(-0.4,0.4),x=Math.cos(a)*w,z=Math.sin(a)*w;limb([[x*0.15,-0.1,z*0.15],[x*0.5,h*0.55,z*0.5],[x,h,z]],0.035,0.008,3,BARK,0.3)}};
    // heads of flowers over the outside of a dome
    const flowers=(c,r,n,size,col)=>{for(let i=0;i<n;i++){const a=R()*TAU,e=ra(-0.15,1.35),x=Math.cos(a)*Math.cos(e),y=Math.sin(e),z=Math.sin(a)*Math.cos(e),p=[c[0]+x*r[0],c[1]+y*r[1],c[2]+z*r[2]];card(p,[x,y+0.3,z],size,size,6,[x,y+0.6,z],col.map(v=>v*ra(0.75,1.2)),0.35,R()*6)}};
    if(kind==='box'){leaves([0,0.45,0],[0.5,0.45,0.5],70,0.17,0,[0.05,0.11,0.03],{core:0.45,wind:0.1,up:0.5})}
    else if(kind==='hedge'){for(let i=-1;i<=1;i++)leaves([i*0.45,0.5,0],[0.34,0.52,0.34],46,0.18,0,[0.045,0.1,0.028],{core:0.3,wind:0.1})}
    else if(kind==='rose'){stems(6,0.8,0.45);leaves([0,0.65,0],[0.65,0.5,0.65],50,0.22,0,GREEN.broad);flowers([0,0.68,0],[0.66,0.52,0.66],22,0.11,R()<0.5?[0.75,0.04,0.05]:[0.8,0.2,0.3])}
    else if(kind==='oleander'){stems(7,1.8,0.6);for(let i=0;i<6;i++){const a=i*TAU/6,c=[Math.cos(a)*0.55,ra(1.1,1.8),Math.sin(a)*0.55];leaves(c,[0.45,0.5,0.45],18,0.3,3,[0.06,0.13,0.055]);flowers(c,[0.42,0.45,0.42],6,0.12,[0.85,0.28,0.4])}leaves([0,0.8,0],[0.7,0.7,0.7],30,0.3,3,[0.05,0.11,0.045])}
    else if(kind==='lavender'){leaves([0,0.2,0],[0.5,0.22,0.5],26,0.17,3,[0.1,0.15,0.1]);for(let i=0;i<34;i++){const a=R()*TAU,q=Math.sqrt(R())*0.55,x=Math.cos(a)*q,z=Math.sin(a)*q,h=0.62-q*0.35+ra(-0.06,0.08);card([x,h-0.18,z],[Math.cos(a),0.1,Math.sin(a)],0.05,0.2,5,[0,1,0],[0.09,0.14,0.08],0.5);if(plate)limb([[x*0.5,0.12,z*0.5],[x*0.95,h*0.6,z*0.95],[x*1.12,h+0.02,z*1.12]],0.011,0.008,3,[0.09,0.14,0.08],0.4);card([x*1.12,h+0.06,z*1.12],[Math.cos(a*3),0.1,Math.sin(a*3)],0.045,0.11,6,[x,1,z],[0.34,0.13,0.62],0.5)}}
    else if(kind==='lilac'){stems(6,1.9,0.65);leaves([0,1.45,0],[0.95,0.85,0.95],85,0.3,0,[0.07,0.135,0.04]);leaves([0,0.6,0],[0.7,0.45,0.7],26,0.28,0,[0.05,0.1,0.03]);flowers([0,1.5,0],[0.98,0.9,0.98],30,0.17,R()<0.5?[0.45,0.2,0.65]:[0.82,0.8,0.78])}
    else if(kind==='juniper'){limb([[0,-0.1,0],[0,0.9,0]],0.06,0.02,4,BARK,0.1);for(let i=0;i<80;i++){const t=(i+R())/80,y=0.15+t*1.5,rr=0.55*(1-t*0.8)*ra(0.7,1.3),a=i*2.4,x=Math.cos(a),z=Math.sin(a);card([x*rr*0.8,y,z*rr*0.8],[x+ra(-0.6,0.6),0.3,z+ra(-0.6,0.6)],0.13,0.24,2,[x*0.9,0.5,z*0.9],[0.04,0.09,0.06].map(v=>v*(0.8+t*0.6)),0.15+t*0.2,ra(-0.2,0.2))}}
    else if(kind==='laurel'){stems(5,1.3,0.4);leaves([0,1.05,0],[0.85,1.05,0.85],120,0.27,0,[0.04,0.095,0.03],{core:0.3});leaves([0.45,0.6,0.25],[0.55,0.6,0.55],30,0.25,0,[0.055,0.11,0.032])}
    else if(kind==='berry'){stems(6,1,0.55);leaves([0,0.8,0],[0.8,0.6,0.8],64,0.24,3,[0.085,0.14,0.05]);flowers([0,0.8,0],[0.78,0.6,0.78],plate?34:26,plate?0.08:0.055,[0.8,0.07,0.02])}
    else if(kind==='broom'){for(let i=0;i<46;i++){const a=R()*TAU,q=ra(0.15,0.75),x=Math.cos(a)*q,z=Math.sin(a)*q,h=ra(0.6,1.3);card([x*0.6,h*0.55,z*0.6],[Math.cos(a),0.2,Math.sin(a)],0.13,h*0.55,5,[x,1,z],[0.08,0.14,0.035],0.5,ra(-0.2,0.2));const k=plate?0.6:1;if(plate&&i%2)limb([[x*0.3,0,z*0.3],[x*0.6,h,z*0.6]],0.012,0.008,3,[0.08,0.14,0.035],0.4);if(i%2)card([x*k,h,z*k],[x,0.5,z],0.1,0.1,6,[x,1,z],[0.85,0.6,0.03],0.5,R()*6)}}
    else{for(let i=0;i<30;i++){const a=R()*TAU,x=ra(-0.3,0.3),z=ra(-0.3,0.3),h=ra(0.45,0.75);card([x,h*0.85,z],[Math.cos(a),0.2,Math.sin(a)],ra(0.18,0.3),h,5,[0,0.7,0.4],[0.14,0.17,0.06].map(v=>v*ra(0.8,1.25)),0.65,ra(-0.2,0.2))}
      for(let i=0;i<9;i++){const x=ra(-0.4,0.4),z=ra(-0.4,0.4),h=ra(1.4,1.9);limb([[x*0.3,0.2,z*0.3],[x,h,z]],0.008,0.004,3,[0.2,0.18,0.09],0.6);card([x,h+0.14,z],[R()-0.5,0.1,R()-0.5],0.07,0.22,5,[0,1,0],[0.62,0.55,0.4],0.75,3.14)}}
  });
}
// lake reeds about 1.6 m, with their brown heads
export function reedGeometry(){
  const R=mulberry32(203),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb,card})=>{
    for(let i=0;i<9;i++){const a=R()*TAU,x=ra(-0.35,0.35),z=ra(-0.35,0.35),h=ra(0.5,0.85);card([x,h*0.9,z],[Math.cos(a),0.15,Math.sin(a)],ra(0.16,0.26),h,5,[0,0.6,0.5],[0.11,0.17,0.045].map(v=>v*ra(0.75,1.25)),0.7,ra(-0.12,0.12))}
    for(let i=0;i<5;i++){const x=ra(-0.3,0.3),z=ra(-0.3,0.3),h=ra(1.2,1.75),lx=ra(-0.15,0.15),lz=ra(-0.15,0.15);limb([[x,0,z],[x+lx*0.4,h*0.6,z+lz*0.4],[x+lx,h,z+lz]],0.008,0.005,3,[0.13,0.15,0.05],0.7);
      limb([[x+lx,h-0.02,z+lz],[x+lx*1.06,h+0.09,z+lz*1.06],[x+lx*1.12,h+0.2,z+lz*1.12]],0.022,0.02,5,[0.12,0.055,0.022],0.75)}
  });
}
// surface roots spreading from a trunk's foot (trunk radius about 0.3 at scale 1)
export function rootGeometry(){
  const R=mulberry32(77),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb})=>{for(let i=0;i<6;i++){const a=i*TAU/6+ra(-0.3,0.3),c=Math.cos(a),s=Math.sin(a),l=ra(0.9,1.9),b=ra(-0.35,0.35);
    limb([[c*0.15,0.22,s*0.15],[c*0.45-s*b*0.2,0.07,s*0.45+c*b*0.2],[c*l*0.7+s*b*0.25,0.025,s*l*0.7-c*b*0.25],[c*l,-0.03,s*l]],0.09,0.012,5,[0.15,0.1,0.065])}});
}
export const farGeometry=()=>{
  const g=new THREE.BufferGeometry(),P=[],U=[],I=[];
  // position.z: a card's turn, or 10 for the flat one that keeps the clump whole from above
  for(const a of [0,Math.PI/2,10]){const b=P.length/3;for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){P.push(x,y,a);U.push(x*0.5+0.5,1-y)}I.push(b,b+1,b+2,b,b+2,b+3)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g;
};

/* ---------- one plant on its own ---------- */
const VS=`in vec2 aux;in vec3 color;out vec3 vC,vN,vP;out vec2 vT;out float vK;
void main(){vec4 q=vec4(position,1.0);vec3 n=normal;
#ifdef USE_INSTANCING
  q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
#endif
  vC=color;vT=uv;vK=aux.x;vN=mat3(modelMatrix)*n;vP=(modelMatrix*q).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0);}`;
const FS=`uniform sampler2D uLeaf;uniform vec3 uPetal;in vec3 vC,vN,vP;in vec2 vT;in float vK;out vec4 o;
void main(){vec3 al=vC;
  if(vK>0.5){vec4 t=texture(uLeaf,vT);if(t.a<0.4)discard;
    if(vK>1.5){vec3 petal=uPetal,green=vC;if(vK>2.5){petal=mix(vec3(0.84,0.86,0.86),vec3(0.34,0.52,0.92),step(0.5,fract(vP.x*1.3+vP.z*0.7+vP.y*0.9)));green=vec3(0.055,0.12,0.03);}al=mix(green,petal,t.g);}
    al*=0.45+t.r;}
  float l=0.55+0.9*max(dot(normalize(vN),normalize(vec3(0.4,0.8,-0.45))),0.0);o=vec4(pow(al*l,vec3(0.4545)),1.0);}`;
let atlas=null;
const leafMat=(petal=[1,1,1])=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VS,fragmentShader:FS,side:THREE.DoubleSide,uniforms:{uLeaf:{value:atlas||=paintAtlas()},uPetal:{value:new THREE.Vector3(...petal)}}});
const full=make=>{dense=1.45;const g=make();dense=1;return g};
// any geometry in the trees' shader format, on its own
export const shaderModel=g=>new THREE.Group().add(new THREE.Mesh(g,leafMat()));
// a panel of tomalt vine off its wall, and a little clump of one kind of bed flower (color: index into BLOOMS)
export const vinePanel=({variant=0,lod=0}={})=>shaderModel(full(()=>vineGeometry(variant,lod?1:0)));
export function flowerClump({spike=false,colors=[0],seed=1}={}){
  const G=new THREE.Group(),r=mulberry32(seed*97+3),geo=full(()=>flowerGeometry(spike,0)),o=new THREE.Object3D(),n=spike?5:7;
  for(const [c,color] of colors.entries()){const m=new THREE.InstancedMesh(geo,leafMat(BLOOMS[color]),n);
    for(let i=0;i<n;i++){const a=i*2.39996+c*1.7,q=0.34*Math.sqrt((i+c/colors.length)/n);o.position.set(Math.cos(a)*q,0,Math.sin(a)*q);o.rotation.y=r()*TAU;o.scale.setScalar(0.75+r()*0.45);o.updateMatrix();m.setMatrixAt(i,o.matrix)}
    G.add(m)}
  return G;
}
// kind 'froughter', or one of the plan's tree kinds
export function plantModel(kind,{seed=1,lod=0}={}){
  const g=full(()=>kind==='froughter'?froughterGeometry(seed%2,lod?1:0):treeGeometry(kind,kind==='broad'?seed%2:0,lod?1:0));
  return new THREE.Group().add(new THREE.Mesh(g,leafMat()));
}
export function bedModel({seed=1,lod=0,w=4,d=2}={}){
  const G=new THREE.Group().add(catalogMesh(flowerbed({seed,lod,w,d}))),r=mulberry32(seed*31+5),nx=Math.round((w-0.3)/0.36),nz=Math.round((d-0.3)/0.36),by=new Map(),o=new THREE.Object3D();
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-w/2+0.15+(i+0.2+r()*0.6)*(w-0.3)/nx,z=-d/2+0.15+(j+0.2+r()*0.6)*(d-0.3)/nz,f=drift(x,z,seed),k=(f.spike?8:0)+f.color;
    o.position.set(x,0.13,z);o.rotation.y=r()*TAU;o.scale.setScalar(f.size*(0.8+r()*0.45));o.updateMatrix();(by.get(k)||by.set(k,[]).get(k)).push(o.matrix.clone())}
  for(const [k,list] of by){const m=new THREE.InstancedMesh(full(()=>flowerGeometry(k>=8,lod?1:0)),leafMat(BLOOMS[k%8]),list.length);list.forEach((q,i)=>m.setMatrixAt(i,q));G.add(m)}
  return G;
}
export function vineModel({seed=2,lod=0,w=8}={}){
  const G=new THREE.Group().add(catalogMesh(tomaltWall({seed,lod,w}))),n=Math.max(1,Math.round(w/1.8)),mat=leafMat();
  const panels=[0,1].map(v=>full(()=>vineGeometry(v,lod?1:0)));
  for(const s of [-1,1])for(let i=0;i<n;i++){const m=new THREE.Mesh(panels[i%2],mat);m.position.set(-w/2+(i+0.5)*w/n,0,s*0.23);m.rotation.y=s<0?0:Math.PI;G.add(m)}
  return G;
}
