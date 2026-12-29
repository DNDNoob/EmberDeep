// Pieces shared by Aritor's big buildings (aritor-palace.js, aritor-landmarks.js): walls with windows, columns, entablatures,
// balustrades, domes, statues, banners, pools and trees, all emitted into a Kit. L is the level of detail: 0 close, 1 mid, 2 skyline.
import {TAU} from '../lib/math.js';
import {PALETTE} from '../aritor/config.js';

const tint=(c,f)=>c.map(v=>Math.min(1,v*f));
export const COL={
  marble:PALETTE.marble[0],warm:PALETTE.marble[1],white:PALETTE.marble[2],shade:tint(PALETTE.marble[1],0.72),
  stone:tint(PALETTE.stone[2],1.15),darkstone:PALETTE.stone[1],plaster:PALETTE.plaster[2],
  gold:PALETTE.gadinium,wiver:PALETTE.wiver,lead:PALETTE.lead[0],lead2:PALETTE.lead[1],tile:PALETTE.roof[0],tile2:PALETTE.roof[2],
  timber:PALETTE.timber[0],faddras:PALETTE.faddras,sand:[0.55,0.42,0.24],dark:[0.035,0.03,0.028],glass:[0.035,0.07,0.085],
  red:PALETTE.kosh[0],blue:PALETTE.kosh[1],yellow:PALETTE.kosh[2],green:[0.03,0.20,0.07],purple:[0.17,0.03,0.24],cream:[0.62,0.55,0.40],black:[0.025,0.022,0.028],
  leaf:[0.045,0.11,0.03],cypress:[0.025,0.075,0.035],bark:[0.12,0.075,0.04],lawn:[0.07,0.15,0.035],flower:[0.45,0.08,0.12],
};
// y: 0 plain, 0..1 fluted (a flute's width), 2 a carved frieze, 3 inlaid floors and coffered ceilings (see marble() in material.js)
export const marble=(k,c=COL.marble,ao=1,y=0)=>k.mat(2,{color:c,ao,y});
export const bronze=(k,ao=1)=>k.mat(13,{color:[0.30,0.17,0.07],y:-1,ao});
export const stone=(k,c=COL.stone,ao=1)=>k.mat(1,{color:c,ao});
export const gold=k=>k.mat(5,{color:COL.gold});
export const paint=(k,c,ao=1)=>k.mat(15,{color:c,ao});
export const dark=(k,c=COL.dark)=>k.mat(15,{color:c,ao:0.55});
// windows that light up: dark glass whose parameter is how strongly it glows at night
export const glass=(k,glow=0.35)=>k.mat(7,{color:COL.glass,y:glow});

// run a build generator to its end
export const drain=g=>{let r;while(!(r=g.next()).done);return r.value};

// four walls with windows. o: {fh floor height, bay, kind, doors (ground floor doors and barred windows), faces 'nswe'}
export function shell(k,x0,z0,x1,z1,y0,y1,o={}){
  const {fh=3.4,bay=3,kind=0,doors=true,faces='nswe'}=o,H=y1-y0,up=doors?0:fh;
  k.win({bay,floor:fh,wall:H+up,kind});
  if(faces.includes('n'))k.wall(x1,z0,x0,z0,y0,y1,0,up);if(faces.includes('s'))k.wall(x0,z1,x1,z1,y0,y1,0,up);
  if(faces.includes('e'))k.wall(x1,z1,x1,z0,y0,y1,0,up);if(faces.includes('w'))k.wall(x0,z0,x0,z1,y0,y1,0,up);
  k.win(null);return k;
}
// a flat top
export const deck=(k,x0,z0,x1,z1,y)=>k.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],{uv:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]});
export const rectPath=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
export const circlePath=(cx,cz,r,n,a0=0,a1=TAU)=>{const full=a1-a0>TAU-1e-4,p=[];for(let i=0;i<(full?n:n+1);i++){const a=a0+(a1-a0)*i/n;p.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r])}return p};

// a projecting molding that steps out by `out` and is h tall; closed paths face away from their inside
export function molding(k,path,y,h,out,L,closed=true){
  if(L>=2)return k;
  k.cornice(path,L?[[0,0],[out,h*0.6],[out,h],[0,h]]:[[0,0],[out*0.3,h*0.12],[out*0.3,h*0.3],[out*0.55,h*0.45],[out*0.9,h*0.62],[out,h*0.66],[out,h*0.9],[out*0.92,h],[0,h]],{closed,y,caps:!closed});
  return k;
}
// architrave, painted or gilded frieze and cornice with dentils, around a rectangle whose faces are flush with it
export function entablature(k,x0,z0,x1,z1,y,h,L,o={}){
  const {out=h*0.45,color=COL.marble,frieze=COL.gold,dentils=true,top=true}=o,P=rectPath(x0,z0,x1,z1);
  marble(k,color);k.box(x0,y,z0,x1,y+h*0.34,z1,{faces:'nswe'});
  if(frieze===COL.gold)marble(k,color,1,2);else paint(k,frieze);
  k.box(x0+0.04,y+h*0.34,z0+0.04,x1-0.04,y+h*0.62,z1-0.04,{faces:'nswe'});
  marble(k,color);
  if(L<2)molding(k,P,y+h*0.62,h*0.38,out,L);
  else k.box(x0-out*0.6,y+h*0.62,z0-out*0.6,x1+out*0.6,y+h,z1+out*0.6,{faces:'nswe'});
  if(L===0&&dentils){const s=h*0.15,step=s*2.6;marble(k,color,0.85);
    for(const [a,b,c,d] of [[x0,z0,1,0],[x0,z1,1,0],[x0,z0,0,1],[x1,z0,0,1]]){const len=c?x1-x0:z1-z0,n=Math.floor(len/step),face=c?(b===z0?-1:1):(a===x0?-1:1);
      for(let i=0;i<n;i++){const t=(i+0.5)*len/n;if(c)k.box(a+t-s/2,y+h*0.62-s*0.2,b+(face<0?-s:0),a+t+s/2,y+h*0.62+s*0.75,b+(face<0?0:s),{faces:face<0?'nweb':'sweb'});
        else k.box(a+(face<0?-s:0),y+h*0.62-s*0.2,b+t-s/2,a+(face<0?0:s),y+h*0.62+s*0.75,b+t+s/2,{faces:face<0?'wnsb':'ensb'})}}}
  if(top)deck(k,x0,z0,x1,z1,y+h);
  return k;
}
// a column from y to y+h: Attic base, a shaft that swells and draws in (its flutes are cut by the shader, so they hold at any distance),
// a capital of two rows of curled leaves with a scroll at each corner. o: {flutes, etched (gadinium bands and a winding inlay), color, seg}
export function column(k,x,y,z,h,r,L,o={}){
  const {etched=false,color=COL.white,seg=r>0.95?18:r>0.6?12:10}=o,flutes=o.flutes??(r>0.6?20:0),fl=flutes?TAU*r/flutes:0;marble(k,color,1,fl);
  if(L>=2){k.cyl(x,y,z,r*1.05,r*0.9,h,4,{caps:false,phase:Math.PI/4});return k}
  if(L===1){k.cyl(x,y+r*0.5,z,r,r*0.86,h-r*2.1,8,{caps:false,smooth:true});marble(k,color);k.box(x-r*1.3,y,z-r*1.3,x+r*1.3,y+r*0.5,z+r*1.3,{faces:'nswet'});
    k.cyl(x,y+h-r*1.6,z,r*0.88,r*1.35,r*1.3,6,{caps:false});k.box(x-r*1.4,y+h-r*0.35,z-r*1.4,x+r*1.4,y+h,z+r*1.4,{faces:'nsweb'});return k}
  const hb=r*0.95,hc=r*2.05,hs=h-hb-hc,big=r>0.95||o.big;
  marble(k,color);k.box(x-r*1.40,y,z-r*1.40,x+r*1.40,y+hb*0.36,z+r*1.40,{faces:'nswet'});
  k.lathe(big?[[r*1.34,hb*0.36],[r*1.40,hb*0.45],[r*1.34,hb*0.55],[r*1.19,hb*0.58],[r*1.13,hb*0.68],[r*1.18,hb*0.76],[r*1.23,hb*0.84],[r*1.17,hb*0.92],[r*1.03,hb*0.94],[r,hb]]:[[r*1.3,hb*0.4],[r*1.34,hb*0.55],[r*1.1,hb*0.72],[r*1.2,hb*0.85],[r,hb]],seg,{x,y,z});
  marble(k,color,1,fl);k.lathe((big?[0,0.18,0.36,0.55,0.75,0.92,1]:[0,0.35,0.68,1]).map(t=>[r*(1+0.022*Math.sin(Math.min(1,t*1.5)*Math.PI)-0.15*Math.pow(t,1.9)),hb+hs*t]),seg,{x,y,z});
  marble(k,color);k.lathe([[r*0.85,h-hc],[r*0.97,h-hc+0.04*r],[r*0.97,h-hc+0.13*r],[r*0.85,h-hc+0.18*r]],seg,{x,y,z});
  marble(k,color,0.6);k.lathe([[r*0.85,h-hc+0.18*r],[r*0.90,h-hc*0.55],[r*1.06,h-hc*0.30],[r*1.34,h-hc*0.15]],Math.min(seg,12),{x,y,z});
  marble(k,color,0.92);
  // leaves: up along the bell, then over and down at the tip, with a rib so that each catches the light on two sides
  for(let row=0;row<2;row++)for(let i=0;i<8;i++){const a=TAU*(i+row*0.5)/8,c=Math.cos(a),s=Math.sin(a),yb=y+h-hc+r*0.18+row*hc*0.24,w=r*0.33,H=hc*(0.36+row*0.06);
    const P=(rr,dy,dw)=>[x+c*rr-s*dw,yb+dy,z+s*rr+c*dw],q=1+row*0.07;
    const a0=P(r*0.90,0,-w),a1=P(r*0.90,0,w),am=P(r*0.98,0,0),b0=P(r*1.02*q,H*0.72,-w*0.95),b1=P(r*1.02*q,H*0.72,w*0.95),bm=P(r*1.16*q,H*0.76,0),t0=P(r*1.30*q,H*0.98,-w*0.5),t1=P(r*1.30*q,H*0.98,w*0.5),e=P(r*1.44*q,H*0.78,0);
    k.quad(am,a0,b0,bm);k.quad(a1,am,bm,b1);k.quad(bm,b0,t0,t1);k.tri(b1,bm,t1);k.tri(t1,t0,e);k.tri(t0,t1,e)}
  // the scrolls under the corners, and a flower at the middle of each side
  if(big)for(let i=0;i<4;i++){const a=TAU*(i+0.5)/4,c=Math.cos(a),s=Math.sin(a);k.push({x:x+c*r*1.62,y:y+h-hc*0.29,z:z+s*r*1.62,yaw:-a});k.sphere(0,0,0,r*0.30,r*0.30,r*0.17,{seg:8,rings:5});k.pop();
      k.tube([[x+c*r*1.0,y+h-hc*0.52,z+s*r*1.0],[x+c*r*1.18,y+h-hc*0.30,z+s*r*1.18],[x+c*r*1.55,y+h-hc*0.17,z+s*r*1.55]],r*0.11,{seg:4,caps:false})}
  marble(k,color);k.box(x-r*1.46,y+h-hc*0.15,z-r*1.46,x+r*1.46,y+h-hc*0.05,z+r*1.46,{faces:'nsweb'});k.box(x-r*1.56,y+h-hc*0.05,z-r*1.56,x+r*1.56,y+h,z+r*1.56,{faces:'nswetb'});
  if(big){gold(k);for(const [dx,dz] of [[0,-1],[0,1],[1,0],[-1,0]])k.sphere(x+dx*r*1.48,y+h-hc*0.10,z+dz*r*1.48,r*(dx?0.08:0.2),r*0.2,r*(dz?0.08:0.2),{seg:6,rings:4})}
  if(etched){gold(k);
    for(const f of [0.07,0.30,0.72,0.94]){const yy=hb+hs*f,q=r*(1.02-0.15*Math.pow(f,1.9));k.lathe([[q,yy-0.11*r],[q*1.075,yy],[q,yy+0.11*r]],seg,{x,y,z})}
    for(const dir of [1,-1]){const p=[];for(let i=0;i<=22;i++){const f=0.32+0.38*i/22,a=dir*i/22*TAU*1.5+(dir<0?Math.PI:0),q=r*(1.03-0.15*Math.pow(f,1.9));p.push([x+Math.cos(a)*q,y+hb+hs*f,z+Math.sin(a)*q])}k.tube(p,r*0.055,{seg:4,caps:false})}}
  return k;
}
// n columns evenly from (x0,z0) to (x1,z1)
export function columnRow(k,x0,z0,x1,z1,n,y,h,r,L,o){for(let i=0;i<n;i++){const t=n>1?i/(n-1):0.5;column(k,x0+(x1-x0)*t,y,z0+(z1-z0)*t,h,r,L,o)}return k}

// a stone balustrade along a path: base, turned balusters, rail, pedestals with balls at the corners and every `every` meters
export function balustrade(k,path,y,L,o={}){
  const {h=1.1,closed=false,color=COL.marble,every=8,space=0.75,balls=true,fine=false}=o;if(L>=2)return k;
  const n=closed?path.length:path.length-1;marble(k,color);
  for(let i=0;i<n;i++){const a=path[i],b=path[(i+1)%path.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<0.3)continue;
    k.push({x:a[0],y,z:a[1],yaw:Math.atan2(-dz,dx)});
    k.box(0,h-0.18,-0.17,len,h,0.17);
    if(L===1){k.box(0,0,-0.07,len,h-0.18,0.07,{faces:'ns'});k.pop();continue}
    k.box(0,0,-0.15,len,0.16,0.15,{faces:'nst'});
    const m=Math.max(1,Math.round(len/every));
    for(let j=0;j<=m;j++){const x=len*j/m;if(j===m&&(closed||i<n-1))continue;k.box(x-0.24,0,-0.24,x+0.24,h+0.12,0.24);if(balls)k.lathe(fine?[[0.09,h+0.12],[0.15,h+0.17],[0.215,h+0.25],[0.24,h+0.35],[0.21,h+0.46],[0.13,h+0.54],[0,h+0.58]]:[[0.09,h+0.12],[0.24,h+0.3],[0.2,h+0.48],[0,h+0.58]],fine?14:6,{x})}
    for(let j=0;j<m;j++){const s=len/m,c=Math.max(1,Math.round((s-0.5)/space));for(let q=0;q<c;q++){const x=j*s+0.25+(s-0.5)*(q+0.5)/c;
      k.lathe(fine?[[0.085,0.16],[0.085,0.2],[0.06,0.24],[0.125,0.42],[0.11,0.52],[0.05,h-0.3],[0.08,h-0.22],[0.08,h-0.18]]:[[0.07,0.16],[0.13,0.42],[0.06,h-0.18]],fine?8:5,{x})}}
    k.pop();
  }
  return k;
}
// merlons along a path
export function crenels(k,path,y,L,o={}){
  const {closed=false,w=1.1,gap=0.9,h=0.9,t=0.5}=o;if(L>=2)return k;
  const n=closed?path.length:path.length-1;
  for(let i=0;i<n;i++){const a=path[i],b=path[(i+1)%path.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),step=(w+gap)*(L?2:1),m=Math.max(1,Math.round(len/step));
    k.push({x:a[0],y,z:a[1],yaw:Math.atan2(-dz,dx)});
    for(let j=0;j<m;j++){const x=len*(j+0.5)/m;k.box(x-w*(L?0.9:0.5),0,-t/2,x+w*(L?0.9:0.5),h,t/2,{faces:'nswet'});if(!L)k.box(x-w*0.56,h,-t*0.62,x+w*0.56,h+0.14,t*0.62)}
    k.pop()}
  return k;
}
// a triangular gable over a portico, facing -z, with a gilded relief in the tympanum
export function pediment(k,x0,x1,y,h,z0,z1,L,o={}){
  const {color=COL.marble,roof=COL.lead}=o,cx=(x0+x1)/2;
  marble(k,color);k.tri([x1,y,z0+0.5],[x0,y,z0+0.5],[cx,y+h,z0+0.5]);k.tri([x0,y,z1],[x1,y,z1],[cx,y+h,z1]);
  k.mat(11,{color:roof});k.quad([x0,y,z1],[cx,y+h,z1],[cx,y+h,z0],[x0,y,z0]);k.quad([x1,y,z0],[cx,y+h,z0],[cx,y+h,z1],[x1,y,z1]);
  marble(k,color);
  if(L<2){const t=Math.min(1,h*0.13);for(const [a,b] of [[[x0,y],[cx,y+h]],[[cx,y+h],[x1,y]]]){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*t,ny=dx/l*t;
      const P=[[a[0],a[1]],[b[0],b[1]],[b[0]+nx,b[1]+ny],[a[0]+nx,a[1]+ny]];
      k.quad(...[P[1],P[0],P[3],P[2]].map(p=>[p[0],p[1],z0]));k.quad([a[0]+nx,a[1]+ny,z0],[a[0]+nx,a[1]+ny,z0+0.6],[b[0]+nx,b[1]+ny,z0+0.6],[b[0]+nx,b[1]+ny,z0]);
      k.quad([a[0],a[1],z0+0.6],[a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z0+0.6])}}
  if(L===0){const w=(x1-x0)/2;
    gold(k);k.sphere(cx,y+h*0.42,z0+0.55,h*0.17,h*0.17,0.35,{seg:14,rings:8});
    for(let i=0;i<14;i++){const a=TAU*i/14,r0=h*0.21,r1=h*(i%2?0.29:0.34);k.tri([cx+Math.cos(a-0.1)*r0,y+h*0.42+Math.sin(a-0.1)*r0,z0+0.45],[cx+Math.cos(a)*r1,y+h*0.42+Math.sin(a)*r1,z0+0.45],[cx+Math.cos(a+0.1)*r0,y+h*0.42+Math.sin(a+0.1)*r0,z0+0.45])}
    for(const s of [-1,1])for(let i=1;i<=4;i++){const x=cx+s*(h*0.35+i*w*0.13),top=y+h*(1-Math.abs(x-cx)/w)-h*0.1;if(top-y>0.8)statue(k,x,y+0.05,z0+0.35,Math.PI*0,(top-y)/3.1,L,{color:COL.shade,plinth:0})}
    // acroteria
    gold(k);for(const [x,yy] of [[x0+0.6,y],[cx,y+h],[x1-0.6,y]])k.lathe([[0.5,0],[0.22,0.5],[0.55,1.1],[0.3,1.6],[0,2.4]],7,{x,y:yy,z:z0+0.6})}
  return k;
}
// a robed figure on a plinth, facing -z (yaw turns it); s 1 is about 3 m on a 1.2 m plinth
export function statue(k,x,y,z,yaw,s,L,o={}){
  const {color=COL.white,plinth=1.2,gilt=false}=o;if(L>=2)return k;
  k.push({x,y,z,yaw,scale:s});
  if(plinth){marble(k,COL.warm);k.box(-0.75,0,-0.75,0.75,0.2,0.75);k.box(-0.55,0.2,-0.55,0.55,plinth-0.15,0.55,{faces:'nswe'});k.box(-0.68,plinth-0.15,-0.68,0.68,plinth,0.68)}
  if(gilt)gold(k);else marble(k,color);const b=plinth||0;
  if(L===1){k.cyl(0,b,0,0.45,0.18,2.9,5,{caps:false});k.pop();return k}
  k.lathe([[0.5,0],[0.44,0.5],[0.3,1.25],[0.34,1.7],[0.44,2.1],[0.28,2.35],[0.11,2.45]],8,{y:b});
  k.sphere(0,b+2.68,0,0.22,0.27,0.23,{seg:8,rings:6});
  k.tube([[-0.38,b+2.12,0],[-0.56,b+1.7,-0.1],[-0.5,b+1.72,-0.5]],0.1,{seg:4});k.tube([[0.38,b+2.12,0],[0.6,b+2.3,-0.2],[0.66,b+2.7,-0.3]],0.1,{seg:4});
  gold(k);k.tube([[0.68,b+0.05,-0.32],[0.66,b+3.4,-0.3]],0.045,{seg:4});k.lathe([[0.02,0],[0.14,0.14],[0,0.42]],5,{x:0.66,y:b+3.38,z:-0.3});
  k.pop();return k;
}
// an arched panel standing just proud of a wall that faces -z at (x,z): a niche, a blind arch or a doorway
export function archPanel(k,x,y,z,w,h,n=8){
  const R=w/2,sp=y+h-R,P=[[x-R,y,z],[x+R,y,z]];for(let i=0;i<=n;i++){const a=Math.PI*i/n;P.push([x+Math.cos(a)*R,sp+Math.sin(a)*R,z])}
  return k.poly(P,[0,0,-1]);
}
// a niche with a frame, a hood and (close up) a figure in it, on a wall facing -z
export function niche(k,x,y,z,w,h,L,figure=true){
  if(L>=2)return k;
  dark(k,COL.shade);archPanel(k,x,y,z-0.05,w,h,L?4:8);
  if(L)return k;
  marble(k);for(const s of [-1,1])k.box(x+s*w/2-0.14,y,z-0.22,x+s*w/2+0.14,y+h-w/2,z);
  const R=w/2,p=[];for(let i=0;i<=10;i++){const a=Math.PI*(1-i/10);p.push([x+Math.cos(a)*R,y+h-R+Math.sin(a)*R,z-0.1])}k.tube(p,0.14,{seg:5});
  k.box(x-w/2-0.3,y-0.25,z-0.45,x+w/2+0.3,y,z);
  if(figure)statue(k,x,y,z-0.3,0,(h-0.4)/3.6,L,{plinth:0.25});
  return k;
}
// an onion-free hemisphere with gilded ribs, a base ring, and an optional lantern. o: {id,color,ribs,gilt,lantern (height), seg}
export function dome(k,x,y,z,r,h,L,o={}){
  const {id=11,color=COL.lead,ribs=16,gilt=true,lantern=0,seg=L===0?64:L===1?24:10,y2=0}=o,rings=L===0?14:L===1?6:2,pr=[];
  for(let i=0;i<=rings;i++){const a=i/rings*Math.PI/2*(lantern?0.93:1);pr.push([Math.cos(a)*r,Math.sin(a)*h])}
  if(!lantern)pr[rings]=[0,h];
  k.mat(id,{color,y:y2});k.lathe(pr,seg,{x,y,z});
  const top=y+pr[rings][1],tr=pr[rings][0];
  if(gilt&&ribs&&L<2){gold(k);const nr=L?ribs/2:ribs;
    for(let i=0;i<nr;i++){const a=TAU*(i+0.5)/nr,c=Math.cos(a),s=Math.sin(a);k.tube(pr.map(p=>[x+c*(p[0]+0.1),y+p[1]+0.05,z+s*(p[0]+0.1)]),f=>Math.max(0.1,r*0.016*(1-0.6*f)),{seg:L?3:5,caps:false})}
    k.lathe([[r*1.015,-0.1],[r*1.04,h*0.02],[r*0.99,h*0.055]],seg,{x,y,z})}
  if(lantern){const lr=Math.max(tr,r*0.16),lh=lantern;
    marble(k);k.cyl(x,top-0.2,z,lr*1.15,lr*1.15,lh*0.12+0.2,L?8:16);
    glass(k,0.5);k.cyl(x,top+lh*0.12,z,lr*0.72,lr*0.72,lh*0.3,L?8:12,{caps:false});
    if(L<2)for(let i=0;i<8;i++){const a=TAU*i/8;column(k,x+Math.cos(a)*lr,top+lh*0.12,z+Math.sin(a)*lr,lh*0.3,lr*0.1,1)}
    gold(k);k.lathe([[lr*1.2,0],[lr*1.2,lh*0.05],[lr*0.9,lh*0.14],[lr*0.55,lh*0.24],[lr*0.14,lh*0.3],[lr*0.1,lh*0.42],[lr*0.22,lh*0.47],[0,lh*0.58]],L===0?16:6,{x,y:top+lh*0.42,z})}
  return k;
}
// a pole with a cloth banner hanging from a crossbar, facing -z; `field` color with a `trim` border and a diamond
export function banner(k,x,y,z,w,h,yaw,field,trim,L,o={}){
  const {bar=true}=o;k.push({x,y,z,yaw});
  if(bar&&L<2){gold(k);k.tube([[-w*0.62,0,0],[w*0.62,0,0]],0.07,{seg:5})}
  const rows=L===0?7:L===1?3:2,cols=L===0?6:2;
  const sheet=(u0,u1,v0,v1,dz,color)=>{paint(k,color);k.id=6;const R=[];for(let i=0;i<rows;i++){const v=v0+(v1-v0)*i/(rows-1),r=[];for(let j=0;j<cols;j++){const u=u0+(u1-u0)*j/(cols-1),tail=v>0.999?Math.abs(u-0.5)*h*0.16:0;r.push([(u-0.5)*w,-v*h-tail,dz-0.12*v+Math.sin(u*9)*0.05*v])}R.push(r)}
    k.sheet(R,{wind:(u,v)=>(v0+(v1-v0)*v)*0.3})};
  sheet(0,1,0,1,0,trim);
  if(L<2){sheet(0.13,0.87,0.05,0.9,-0.10,field);const d=(u,v)=>[(u-0.5)*w,-v*h,-0.12*v-0.19];
    if(L===0){paint(k,trim);k.id=6;k.y=0.12;k.sheet([[d(0.5,0.26),d(0.72,0.4)],[d(0.28,0.4),d(0.5,0.54)]])}}
  k.pop();return k;
}
// a faddras cube lantern on a post
export function lantern(k,x,y,z,h,L){
  if(L>=2)return k;
  k.mat(4,{color:COL.timber});k.cyl(x,y,z,0.09,0.07,h,5,{caps:false});
  k.mat(8,{color:COL.faddras,y:0.46});k.box(x-0.23,y+h,z-0.23,x+0.23,y+h+0.46,z+0.23);
  if(!L){gold(k);k.box(x-0.28,y+h+0.46,z-0.28,x+0.28,y+h+0.55,z+0.28);k.box(x-0.26,y+h-0.08,z-0.26,x+0.26,y+h,z+0.26)}
  return k;
}
// a still pool in a marble rim, sunk nowhere: rim top at y+0.45
export function pool(k,x0,z0,x1,z1,y,L){
  marble(k,COL.warm);for(const [a,b,c,d] of [[x0,z0,x1,z0+0.6],[x0,z1-0.6,x1,z1],[x0,z0+0.6,x0+0.6,z1-0.6],[x1-0.6,z0+0.6,x1,z1-0.6]])k.box(a,y,b,c,y+0.45,d,{faces:'nswet'});
  k.mat(9,{color:[0.02,0.12,0.14]});deck(k,x0+0.6,z0+0.6,x1-0.6,z1-0.6,y+0.3);return k;
}
export function cypress(k,x,y,z,h,L){
  if(L>=2)return k;
  k.mat(10,{color:COL.cypress,y:0.05});const r=h*0.14;
  k.lathe([[0,h*0.06],[r*0.8,h*0.14],[r,h*0.35],[r*0.72,h*0.66],[r*0.3,h*0.9],[0,h]],L?5:8,{x,y,z});
  if(!L){k.mat(4,{color:COL.bark});k.cyl(x,y,z,0.18,0.15,h*0.1,5,{caps:false})}
  return k;
}
// a round leafy tree
export function tree(k,x,y,z,r,L,color=COL.leaf){
  k.mat(4,{color:COL.bark});k.cyl(x,y,z,r*0.14,r*0.09,r*1.1,L?4:7,{caps:false});
  k.mat(10,{color,y:0.12});const n=(a,b,c)=>1+0.22*Math.sin(a*7+x)*Math.sin(b*6+z)*Math.sin(c*8);
  k.sphere(x,y+r*1.7,z,r,r*0.8,r,{seg:L?6:12,rings:L?4:8,noise:n});
  if(!L)for(let i=0;i<3;i++){const a=i*2.1+x;k.sphere(x+Math.cos(a)*r*0.6,y+r*(1.45+0.3*i),z+Math.sin(a)*r*0.6,r*0.55,r*0.45,r*0.55,{seg:9,rings:6,noise:n})}
  return k;
}

// what weather does to the masonry added since vertex `from`: damp and moss at the foot, runs of dirt under each ledge (drips: their heights),
// patches of old and new stone. y0 is the ground. Only as fine as the vertices are: pair it with ashlar()
export function weathered(k,from,{y0=0,foot=2.2,drips=[],reach=2.4,n0=0}={}){
  const P=k.A[0],C=k.A[3];for(let i=from;i<k.count;i++){const x=P[i*3],y=P[i*3+1]-y0,z=P[i*3+2],u=x*0.83+z*0.57+n0,n=0.5+0.28*Math.sin(u*0.31+y*0.23)+0.22*Math.sin(u*0.97-y*0.41+1.7),r=0.5+0.5*Math.sin(u*2.3+Math.sin(u*0.7)*2);
    let a=Math.max(0,1-(y+(n-0.5)*foot)/foot)*0.55;for(const d of drips)if(y<d+0.05)a=Math.max(a,r*r*Math.max(0,1-(d-y)/reach)*0.52);a=Math.min(0.75,Math.max(0,a));
    const v=0.83+0.32*n;for(let c=0;c<3;c++)C[i*3+c]=C[i*3+c]*v*(1-a)+[0.07,0.072,0.045][c]*a}
  return k;
}
// a face of squared stone looking -z between x0..x1 and y0..y1, its foot at zf and leaning back `lean` a meter: lifts fine enough to stain,
// some stones proud of it and some renewed. R: dice
export function ashlar(k,R,x0,x1,y0,y1,z,{color=COL.stone,lean=0,proud=0.4,nx=6,ny=6}={}){
  const seed=k.seed;stone(k,color);const f=y=>z+(y-y0)*lean;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=x0+(x1-x0)*i/nx,b=x0+(x1-x0)*(i+1)/nx,c=y0+(y1-y0)*j/ny,d=y0+(y1-y0)*(j+1)/ny;k.quad([b,c,f(c)],[a,c,f(c)],[a,d,f(d)],[b,d,f(d)],{uv:[[-b,c],[-a,c],[-a,d],[-b,d]]})}
  for(let i=0,n=(x1-x0)*(y1-y0)*proud|0;i<n;i++){const l=0.28+R()*0.5,h=0.24+R()*0.14,x=x0+l+R()*Math.max(0.01,x1-x0-2*l),y=y0+R()*(y1-y0-h);k.mat(1,{color:tint(color,0.72+R()*0.55),seed:R()});k.box(x-l,y,f(y)-0.03-R()*0.04,x+l,y+h,f(y)+0.08,{faces:'wnet'})}
  k.mat(1,{color,seed});return k;
}
