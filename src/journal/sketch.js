// Turns a studio render of a model (color, normals and depth pixels, studio.js) into an ink-and-wash sketch: a few loose washes of its
// own colors with paper left for the lights, hatching where it is in shade, and pen lines traced where its shapes turn. CPU only, in
// steps (a generator), so it never holds a frame.
import {sheet,INK} from './ink.js';

const lum=(r,g,b)=>0.299*r+0.587*g+0.114*b;

// the few colors the figure is painted in
export function* colorGroups(px,mask,k=4){
  const sample=[];for(let i=0;i<mask.length;i+=17)if(mask[i])sample.push([px[i*4],px[i*4+1],px[i*4+2]]);
  if(!sample.length)return [];
  sample.sort((a,b)=>lum(...a)-lum(...b));
  const C=Array.from({length:k},(_,i)=>sample[Math.floor((i+0.5)/k*sample.length)].slice());
  const near=p=>{let best=0,d=1e12;for(let j=0;j<C.length;j++){
    // color counts for more than brightness, so a robe's lit and shaded sides stay one wash
    const dl=lum(...p)-lum(...C[j]),dr=(p[0]-p[2])-(C[j][0]-C[j][2]),dg=(p[1]-(p[0]+p[2])/2)-(C[j][1]-(C[j][0]+C[j][2])/2),e=dl*dl*0.25+dr*dr+dg*dg*2;
    if(e<d){d=e;best=j}}return best};
  for(let it=0;it<8;it++){
    const sum=C.map(()=>[0,0,0,0]);
    for(const p of sample){const s=sum[near(p)];s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];s[3]++}
    sum.forEach((s,j)=>{if(s[3])C[j]=[s[0]/s[3],s[1]/s[3],s[2]/s[3]]});
    if(it%2)yield;
  }
  return C;
}
// a model's color as a pigment: warmed, a little dulled, never black and never neon
export function pigment([r,g,b]){
  const l=lum(r,g,b),lift=Math.max(0,95-l)*0.65;
  return [r,g,b].map((v,i)=>Math.round(Math.max(30,Math.min(225,(v*0.82+l*0.18)+lift+[10,0,-10][i]))));
}

// a townsperson's own color, so the portrait can be told for the one in the street: no warming (it turns blue dye gray), little lift
function own([r,g,b]){
  const l=lum(r,g,b),lift=Math.max(0,70-l)*0.4;
  return [r,g,b].map(v=>Math.round(Math.max(24,Math.min(235,l+(v-l)*1.3+lift))));
}

// thin an edge map along its gradient and follow what is left into chains of points
export function chains(mag,dirx,diry,w,h,lo,hi,min=7){
  const thin=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,m=mag[i];if(m<lo)continue;
    const ax=Math.abs(dirx[i]),ay=Math.abs(diry[i]);
    let a,b;
    if(ax>ay*2.4){a=i-1;b=i+1}else if(ay>ax*2.4){a=i-w;b=i+w}else if(dirx[i]*diry[i]>0){a=i-w-1;b=i+w+1}else{a=i-w+1;b=i+w-1}
    if(m>=mag[a]&&m>mag[b])thin[i]=m;
  }
  const used=new Uint8Array(w*h),out=[],N=[1,w,-1,-w,w+1,w-1,-w+1,-w-1];
  const follow=from=>{
    const line=[];let i=from;
    for(;;){
      let next=-1,best=0;
      for(const d of N){const j=i+d;if(j>0&&j<w*h&&!used[j]&&thin[j]>best){best=thin[j];next=j}}
      if(next<0)break;
      // the neighbors passed over are spoken for, so one edge is drawn once
      for(const d of N){const j=i+d;if(j>=0&&j<w*h)used[j]=1}
      used[next]=1;line.push(next);i=next;
    }
    return line;
  };
  for(let s=0;s<w*h;s++){
    if(used[s]||thin[s]<hi)continue;
    used[s]=1;
    const a=follow(s),b=follow(s),all=[...a.reverse(),s,...b];
    if(all.length<min)continue;
    const pts=[];for(let k=0;k<all.length;k+=4)pts.push([all[k]%w,Math.floor(all[k]/w)]);
    const last=all[all.length-1];pts.push([last%w,Math.floor(last/w)]);
    let strength=0;for(const i of all)strength+=thin[i];
    out.push({pts,len:all.length,strength:strength/all.length});
  }
  return out;
}

// shot: {w,h,color,normal,depth} with rows top to bottom; color is sRGB RGBA with alpha as coverage
// Faces are treated apart (shot.skin marks the skin, `skin` is its color): a clean light wash of that color, no hatching and no dark
// washes, and only the eyes, brows and mouth put down in ink.
// Plants and animals (plant: true or false, for the Nature chapter; null otherwise) are painted as a naturalist would: every
// blossom keeps its own color and the pen goes lightly, so that leaves do not clot into a blot of ink.
export function* inkSketch(shot,{seed=1,fade='foot',skin=null,plant=null,foot=null,dim=1,ownSkin=false}={}){
  const {w,h,color,normal,depth}=shot,n=w*h,A=sheet(w,h,w,seed),g=A.g;
  const mask=new Uint8Array(n),tone=new Float32Array(n),z=new Float32Array(n);
  let count=0;
  for(let i=0;i<n;i++){
    if(color[i*4+3]<110)continue;
    mask[i]=1;count++;tone[i]=lum(color[i*4],color[i*4+1],color[i*4+2])/255;
    z[i]=depth?depth[i*4]/255+depth[i*4+1]/65025+depth[i*4+2]/16581375:0;
  }
  if(count<200)return null;
  const flesh=new Uint8Array(n);
  if(shot.skin&&skin!=null)for(let i=0;i<n;i++)flesh[i]=mask[i]&&shot.skin[i*4]>140?1:0;
  // the middle of the skin's own light, so its shading is about that and not about the clothes
  const lit=[];for(let i=0;i<n;i+=7)if(flesh[i])lit.push(lum(color[i*4],color[i*4+1],color[i*4+2]));
  lit.sort((a,b)=>a-b);
  const mid=lit[lit.length>>1]||128,hue=skin!=null?(ownSkin?c=>c:pigment)([skin>>16&255,skin>>8&255,skin&255]):null;
  // skin, and everything within `r` of it
  const nearSkin=(i,r)=>flesh[i]||flesh[i-r]||flesh[i+r]||flesh[i-r*w]||flesh[i+r*w];
  const inSkin=(i,r)=>flesh[i]&&flesh[i-r]&&flesh[i+r]&&flesh[i-r*w]&&flesh[i+r*w];
  // levels: whatever the model's own darkness, the drawing gets lights and shades
  const hist=new Uint32Array(256);for(let i=0;i<n;i++)if(mask[i])hist[Math.min(255,tone[i]*255|0)]++;
  const pct=q=>{let s=0;for(let i=0;i<256;i++){s+=hist[i];if(s>=count*q)return i/255}return 1};
  const lo=pct(0.03),hi=Math.max(lo+0.15,pct(0.965));
  for(let i=0;i<n;i++)if(mask[i])tone[i]=Math.max(0,Math.min(1,(tone[i]-lo)/(hi-lo)));
  yield;
  // washes: each color group on its own, shifted a little off the drawing the way a loose brush goes
  const groups=yield* colorGroups(color,mask,ownSkin?6:4),pig=groups.map(ownSkin?own:pigment);
  const which=new Int8Array(n).fill(-1);
  for(let i=0;i<n;i++){
    if(i%(w*50)===0)yield;
    if(!mask[i])continue;
    let best=0,d=1e12;const p=[color[i*4],color[i*4+1],color[i*4+2]],l=lum(...p);
    for(let j=0;j<groups.length;j++){const C=groups[j],dl=l-lum(...C),dr=(p[0]-p[2])-(C[0]-C[2]),dg=(p[1]-(p[0]+p[2])/2)-(C[1]-(C[0]+C[2])/2),e=dl*dl*0.25+dr*dr+dg*dg*2;if(e<d){d=e;best=j}}
    which[i]=best;
  }
  yield;
  const wash=document.createElement('canvas');wash.width=w;wash.height=h;
  const wg=wash.getContext('2d'),im=wg.createImageData(w,h),d=im.data;
  const lattice=Array.from({length:4096},()=>A.r());
  const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),tx=x-ix,ty=y-iy,at=(a,b)=>lattice[((b&63)<<6)|(a&63)],a=at(ix,iy)+(at(ix+1,iy)-at(ix,iy))*tx,b=at(ix,iy+1)+(at(ix+1,iy+1)-at(ix,iy+1))*tx;return a+(b-a)*ty};
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const sx=Math.round(x+(noise(x/38,y/38)-0.5)*17),sy=Math.round(y+(noise(x/38+9,y/38+3)-0.5)*17);
      if(sx<0||sy<0||sx>=w||sy>=h)continue;
      if(flesh[y*w+x]){
        const j=(y*w+x)*4,l=lum(color[j],color[j+1],color[j+2]),o=j;
        // (their own skin: a dark skin takes more paint, or the paper pales it)
        const deeper=ownSkin?Math.max(0,210-lum(...hue))/255*0.75:0;
        const a=Math.min(0.94,Math.max(0.3,Math.min(0.66,0.47-(l-mid)/mid*0.42))+deeper)*(0.94+noise(x/60+5,y/60+11)*0.12);
        d[o]=hue[0];d[o+1]=hue[1];d[o+2]=hue[2];d[o+3]=a*255;continue;
      }
      let i=sy*w+sx;if(flesh[i])i=y*w+x;
      if(plant){
        // foliage and bloom: the color under the brush, a little loose, deeper in the shade and at the edge of the wash
        // (a bloom is painted where it is: brushed loosely, a small head would take its color from the leaf beside it)
        const here=y*w+x,bloom=mask[here]&&Math.max(color[here*4],color[here*4+2])>color[here*4+1]*1.12;
        const j=bloom?here:mask[i]?i:mask[here]?here:-1;if(j<0)continue;
        const r0=color[j*4],g0=color[j*4+1],b0=color[j*4+2],mean=lum(r0,g0,b0),t=tone[j],deep=0.78+t*0.42,lift=Math.max(0,120-mean)*0.55,o=here*4;
        // dim: a dark evergreen stays dark, so it is told from the lighter leaves
        const by=bloom?Math.min(1,deep):deep*dim;
        d[o]=Math.min(245,(mean+(r0-mean)*1.45+lift)*by+6);d[o+1]=Math.min(245,(mean+(g0-mean)*1.25+lift)*by);d[o+2]=Math.min(245,(mean+(b0-mean)*1.45+lift)*by-6);
        d[o+3]=255*Math.min(0.97,(0.66+(1-t)*0.3)*(0.8+noise(x/45+5,y/45+11)*0.4)*(0.9+noise(x/3.1,y/3.1)*0.2));
        continue;
      }
      const c=which[i];if(c<0)continue;
      const t=tone[i],p=pig[c],thin=fade==='bust'?0.28+Math.max(0,Math.max(...p)-Math.min(...p)-50)/260:0,edge=which[i+3]!==c||which[i-3]!==c||which[i+3*w]!==c||which[i-3*w]!==c;
      const bloom=noise(x/70+5,y/70+11),grain=noise(x/3.1,y/3.1);
      // paper for the lights, the full pigment in the shade, a tide line at the edge
      let a=t>0.8?Math.max(thin,(thin||0.22)-(t-0.8)*2):0.34+(0.8-t)*0.62;
      if(ownSkin)a=Math.max(a,0.55);
      a*=0.7+bloom*0.6;a*=0.82+grain*0.36;if(edge)a=Math.min(0.92,a*1.3+0.05);
      const o=(y*w+x)*4,shade=t<0.35?0.7+t*0.85:1;
      d[o]=p[0]*shade;d[o+1]=p[1]*shade;d[o+2]=p[2]*shade;d[o+3]=Math.max(0,Math.min(255,a*255));
    }
    if(y%110===109)yield;
  }
  wg.putImageData(im,0,0);
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(wash,0,0);g.restore();
  yield;
  // hatching in the shade, slanting one way, crossed in the darkest places
  const all=[[0,0],[w,0],[w,h],[0,h]],at=(x,y)=>x<0||y<0||x>=w||y>=h?-1:(y|0)*w+(x|0);
  const layer=sheet(w,h,w,seed+1),shadeAt=cut=>(x,y)=>{const i=at(x,y);return i<0||!mask[i]||nearSkin(i,4)?0:(cut-tone[i])*3.2};
  layer.hatch(all,{angle:-0.95,gap:w/62,len:w/13,w:w/400,a:plant?0.3:0.72,dens:shadeAt(plant?0.3:0.5),clip:false});
  yield;
  layer.hatch(all,{angle:0.55,gap:w/70,len:w/18,w:w/430,a:plant?0.28:0.62,dens:shadeAt(plant?0.1:0.2),clip:false});
  const cut=document.createElement('canvas');cut.width=w;cut.height=h;
  const cg=cut.getContext('2d'),mi=cg.createImageData(w,h);for(let i=0;i<n;i++)mi.data[i*4+3]=mask[i]*255;cg.putImageData(mi,0,0);
  layer.g.setTransform(1,0,0,1,0,0);layer.g.globalCompositeOperation='destination-in';layer.g.drawImage(cut,0,0);
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(layer.canvas,0,0);g.restore();
  yield;
  if(lit.length){
    // eyes and brows (dark things set in skin) and the lips and nostrils (skin much darker than the skin around it), in ink
    const R=Math.round(w/44),sum=new Float64Array((w+1)*(h+1)),num=new Float64Array((w+1)*(h+1));
    for(let y=0;y<h;y++){let a=0,b=0;for(let x=0;x<w;x++){const i=y*w+x;if(flesh[i]){a+=lum(color[i*4],color[i*4+1],color[i*4+2]);b++}const k=(y+1)*(w+1)+x+1;sum[k]=sum[k-w-1]+a;num[k]=num[k-w-1]+b}}
    const box=(t,x0,y0,x1,y1)=>t[y1*(w+1)+x1]-t[y0*(w+1)+x1]-t[y1*(w+1)+x0]+t[y0*(w+1)+x0];
    yield;
    const face=document.createElement('canvas');face.width=w;face.height=h;
    const fg=face.getContext('2d'),fm=fg.createImageData(w,h),f=fm.data,[ir,ig,ib]=INK.split(',').map(Number);
    for(let y=R;y<h-R;y++){
      for(let x=R;x<w-R;x++){
        const i=y*w+x;if(!mask[i])continue;
        const near=box(num,x-R,y-R,x+R+1,y+R+1);if(!near)continue;
        const l=lum(color[i*4],color[i*4+1],color[i*4+2]),around=box(sum,x-R,y-R,x+R+1,y+R+1)/near,share=near/((2*R+1)*(2*R+1));
        let a=0;
        if(flesh[i]){if(inSkin(i,3))a=Math.min(0.8,((around-l)/around-0.13)*4.5)}
        else if(share>0.45&&l<around*0.62)a=0.92;
        if(a<=0)continue;
        const o=i*4;f[o]=ir;f[o+1]=ig;f[o+2]=ib;f[o+3]=a*255;
      }
      if(y%90===89)yield;
    }
    fg.putImageData(fm,0,0);
    g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(face,0,0);g.restore();
    yield;
  }
  // lines: the outline, then where the surface turns or one part passes before another, then its own markings
  const mag=new Float32Array(n),dx=new Float32Array(n),dy=new Float32Array(n),rim=new Float32Array(n);
  const sobel=(f,x,y)=>{const i=y*w+x,gx=f(i-w+1)+2*f(i+1)+f(i+w+1)-f(i-w-1)-2*f(i-1)-f(i+w-1),gy=f(i+w-1)+2*f(i+w)+f(i+w+1)-f(i-w-1)-2*f(i-w)-f(i-w+1);return [gx,gy]};
  for(let y=1;y<h-1;y++){
    for(let x=1;x<w-1;x++){
      const i=y*w+x;
      const m=sobel(j=>mask[j],x,y);rim[i]=Math.hypot(m[0],m[1])/4;
      if(rim[i]>0.3){mag[i]=1+rim[i];dx[i]=m[0];dy[i]=m[1];continue}
      if(!mask[i]||inSkin(i,3))continue;
      let best=0,bx=0,by=0;
      const take=(v,gx,gy)=>{if(v>best){best=v;bx=gx;by=gy}};
      if(normal)for(let c=0;c<3;c++){const e=sobel(j=>mask[j]?normal[j*4+c]:normal[i*4+c],x,y);take(Math.hypot(e[0],e[1])/660,e[0],e[1])}
      if(depth){
        // second difference: a slope is not an edge, a step is
        const q=(a,b)=>mask[a]&&mask[b]?Math.abs(z[a]+z[b]-2*z[i]):0,hz=q(i-1,i+1),vt=q(i-w,i+w);
        take(Math.max(hz,vt)*140,hz>vt?1:0,hz>vt?0:1);
      }
      const e=sobel(j=>mask[j]?tone[j]:tone[i],x,y);take(Math.hypot(e[0],e[1])/2.6,e[0],e[1]);
      mag[i]=Math.min(1,best);dx[i]=bx;dy[i]=by;
    }
    if(y%40===39)yield;
  }
  yield;
  const lines=chains(mag,dx,dy,w,h,plant?0.42:0.3,plant?0.72:0.55,Math.max(7,w/(plant?40:55))).sort((a,b)=>b.strength-a.strength).slice(0,plant?430:520);
  yield;
  const unit=w/440,fine=plant?0.55:plant===false?0.7:1,faint=plant?0.72:1;
  let done=0;
  for(const l of lines){
    const outer=l.strength>1;
    A.line(l.pts,{w:unit*fine*(outer?3.6:1.3+l.strength*1.3),a:faint*(outer?0.94:0.5+l.strength*0.35),taper:outer?0.12:0.3,jitter:unit*fine*(outer?0.9:0.5),breaks:outer?0.06:0,echo:!plant&&outer&&l.len>w/5});
    if(++done%45===0)yield;
  }
  // a few flecks from the brush
  A.splat(w*A.rnd(0.12,0.28),h*A.rnd(0.72,0.8),w*0.07,9,(pig[1]||[104,68,42]).join(),0.45,w/130);
  // the figure fades into the page: a bust all round, so arms are gone before they begin; a creature at its foot
  if(fade==='bust')A.fade({cy:h*0.43,rx:w*0.46,ry:h*0.56,soft:0.18,pow:2.5});
  else if(fade){
    g.save();g.globalCompositeOperation='destination-out';
    // foot: fade from higher up and in blade-like strokes, for a clump with no one root
    const from=h*(foot||0.86),f=g.createLinearGradient(0,from,0,h*(foot?0.87:0.97));
    f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,'rgba(0,0,0,1)');g.fillStyle=f;g.fillRect(0,from,w,h-from);
    if(foot){g.fillStyle='rgba(0,0,0,0.85)';for(let i=0;i<110;i++){const x=A.rnd(0,w),top=from+A.rnd(-h*0.05,h*0.2),half=A.rnd(w*0.004,w*0.012),lean=A.rnd(-w*0.02,w*0.02);g.beginPath();g.moveTo(x+lean,top);g.lineTo(x+half,h);g.lineTo(x-half,h);g.fill()}}
    // and at the sides, should a tail reach them
    for(const [x0,x1] of [[0,w*0.09],[w,w*0.91]]){const s=g.createLinearGradient(x0,0,x1,0);s.addColorStop(0.15,'rgba(0,0,0,1)');s.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=s;g.fillRect(Math.min(x0,x1),0,w*0.09,h)}
    for(let i=0;i<22;i++){const x=A.rnd(0,w),y=A.rnd(h*0.93,h),r=A.rnd(w*0.02,w*0.09),c=g.createRadialGradient(x,y,0,x,y,r);c.addColorStop(0,'rgba(0,0,0,0.9)');c.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=c;g.fillRect(x-r,y-r,r*2,r*2)}
    g.restore();
  }
  return A.canvas;
}
