// Paints the plan of Aritor as a cartographer would: washes, rippled water, massed roofs, inked trees, cliffs and landmarks. One painter for
// both scales: paintTile draws whatever part of the city a tile covers at its own pixels a meter, so the whole-city sheet and the street view
// are the same hand. All geometry is read from the plan and src/aritor/map.js; nothing secret or hidden is drawn (no hidden clearings,
// private courts, guards or people). Paint is transparent where the paper shows: the page multiplies it over its own.
import {foot,world as cragPoint,BRIDGE,TERRACE,HALLS,TOWER} from '../../aritor/sercie.js';
import {isleEdge,isleSeed} from '../../aritor/isles.js';
import * as M from '../../aritor/map.js';
import {WORLD,CELL,N,CHUNK,CHUNKS} from '../../aritor/config.js';
import {LOT,FLAG,TREE,TREE_KINDS,KIND_NAMES} from '../../aritor/plan.js';
import {mulberry32,hash2,valueNoise2} from '../../lib/rng.js';
import {coast,buildings,others,hush} from './aritor-facts.js';
import {landmark,tree,compass,cartouche} from './aritor-sprites.js';

const INK='44,28,17',WATER='58,82,126';
const col=(c,a)=>'rgba('+c+','+a+')';
const TINT={old:[190,112,66],gate:[196,146,80],harbor:[82,128,124],shipyard:[140,104,72],noble:[172,82,98],college:[128,98,150],arena:[186,86,60],market:[212,160,52],
  slum:[128,100,74],smith:[124,104,96],villa:[128,142,72],south:[196,150,70],common:[180,134,82]};
const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};

/* ---------- what is worked out once ---------- */
// the West Wall's x at a given z, so what lies outside it is drawn as country
function wallX(z){
  const W=M.WALL;if(z<=W[0][1])return W[0][0];
  for(let i=1;i<W.length;i++)if(z<=W[i][1])return W[i-1][0]+(W[i][0]-W[i-1][0])*(z-W[i-1][1])/(W[i][1]-W[i-1][1]||1);
  return W[W.length-1][0];
}
const outline=b=>{const c=coast(b),p=new Path2D();c.forEach(([x,z],i)=>i?p.lineTo(x,z):p.moveTo(x,z));p.closePath();return {pts:c,path:p}};
// the sheet with nothing but its shore: what shows until the plan is in
export function bare(b){const c=outline(b);return {bounds:b,coast:c.pts,land:c.path,isles:[],sprites:null}}

let grainCanvas=null;
function grain(){
  if(grainCanvas)return grainCanvas;
  const S=256,c=make(S,S),g=c.getContext('2d'),im=g.createImageData(S,S),r=mulberry32(71);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=valueNoise2(x/21.33,y/21.33,3)*.5+valueNoise2(x/5.33,y/5.33,4)*.3+r()*.2;im.data[(y*S+x)*4+3]=Math.max(0,(v-.45)*170)}
  g.putImageData(im,0,0);return grainCanvas=c;
}

// a place beyond the square the plan covers, folded back inside it
const mirror=(v,lo)=>{const hi=lo+WORLD.size;return Math.max(lo+4,Math.min(hi-4,v<lo?2*lo-v:v>hi?2*hi-v:v))};
// The plan covers only a square. West of it the country is carried on from noise, blended in over a few hundred meters: folding the
// plan's own ground back over its edge would show as a mirrored pattern.
const beyond=x=>Math.max(0,Math.min(1,(WORLD.x0+420-x)/420));
const wild=(x,z)=>valueNoise2(x/330,z/330,31)*.66+valueNoise2(x/95,z/95,32)*.34>.52?1:0;
// the soft washes, one sample every `res` meters: land by district or country, water darker toward the shore
function*washes(P,b,res){
  const w=Math.ceil((b.x1-b.x0)/res),h=Math.ceil((b.z1-b.z0)/res),land=make(w,h),water=make(w,h);
  const L=new ImageData(w,h),W=new ImageData(w,h),cv=[0,0,0,0],kinds=new Map(),Q=40,W0=WORLD.x0,Z0=WORLD.z0,S=WORLD.size;
  const kindAt=(x,z)=>{const i=Math.floor(x/Q),j=Math.floor(z/Q),k=i*8192+j;let v=kinds.get(k);if(v===undefined)kinds.set(k,v=P.districtAt((i+.5)*Q,(j+.5)*Q));return v};
  for(let j=0;j<h;j++){
    const z=b.z0+(j+.5)*res,wx=wallX(z);
    for(let i=0;i<w;i++){
      const x=b.x0+(i+.5)*res,o=(j*w+i)*4,sx=mirror(x,W0),sz=mirror(z,Z0),out=Math.hypot(x-Math.max(W0,Math.min(W0+S,x)),z-Math.max(Z0,Math.min(Z0+S,z))),
        shore=x<W0?P.shoreAt(sx,sz):P.shoreAt(sx,sz)>0&&out?-out:P.shoreAt(sx,sz)-out;
      const n=valueNoise2(x/210,z/210,17),m=valueNoise2(x/61,z/61,18);
      // water
      const d=Math.max(0,-shore),wa=.3+.3*Math.exp(-d/150)+(n-.5)*.13+(m-.5)*.06;
      W.data[o]=40+n*26;W.data[o+1]=78+n*24;W.data[o+2]=150+m*20;W.data[o+3]=255*wa;
      // land (a little past the waterline too: the shore's own polygon cuts it)
      if(shore<-40&&x>W0)continue;
      P.coverAt(sx,sz,cv);
      const far=beyond(x);
      if(far){cv[0]*=1-far;cv[1]*=1-far;cv[3]*=1-far;cv[2]=cv[2]*(1-far)+wild(x,z)*far}
      let c,a;
      if(x<wx){
        if(cv[2]>.3){c=[84,104,62];a=.46}
        else{
          // fields lie askew, their edges wandering
          const u=x+(valueNoise2(x/420,z/420,41)-.5)*260,v=z+(valueNoise2(x/420,z/420,42)-.5)*260,f=hash2(Math.floor((u*.92+v*.39+m*70)/230),Math.floor((v*.92-u*.39+n*70)/150),5);c=f<.34?[170,150,76]:f<.67?[132,142,72]:[186,142,82];a=.2+f*.09}
      }else{
        c=TINT[kindAt(x,z)]||TINT.common;a=.46;
        if(cv[2]>.3){c=[88,110,66];a=.46}else if(cv[1]>.6&&cv[0]<.3){c=[112,136,68];a=.44}
        if(shore<22&&cv[0]<.3){c=[196,160,100];a=.3}
      }
      if(cv[3]>.35){c=[116,92,70];a=.44}
      a*=.72+n*.4+m*.24;
      L.data[o]=c[0];L.data[o+1]=c[1];L.data[o+2]=c[2];L.data[o+3]=255*Math.min(1,a);
    }
    if(j%6===5)yield;
  }
  land.getContext('2d').putImageData(L,0,0);water.getContext('2d').putImageData(W,0,0);
  return {land,water,w:w*res,h:h*res};
}

// trees by the chunk they stand in; the woods are not read tree by tree but sown evenly over the woods floor, so no gap in them tells a thing
function*forest(P){
  const by=new Map(),T=P.trees,cv=[0,0,0,0];
  for(let i=0;i<T.length;i+=TREE){
    const x=T[i],z=T[i+2];P.coverAt(x,z,cv);if(cv[2]>.3)continue;
    const c=Math.floor((z-WORLD.z0)/CHUNK)*CHUNKS+Math.floor((x-WORLD.x0)/CHUNK);
    if(!by.has(c))by.set(c,[]);by.get(c).push([x,z,T[i+3],T[i+4]]);
    if(i%(TREE*1500)===0)yield;
  }
  return by;
}
// short strokes down the face of every cliff, from the brink to the water
function hachures(P){
  const out=[],pts=M.CLIFF.pts,h=M.CLIFF.h,C=M.COAST;
  const near=(x,z)=>{let best=1e9,tall=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(d<best){best=d;tall=h[i-1]+(h[i]-h[i-1])*t}}return [best,tall]};
  let carry=0;
  for(let i=1;i<C.length;i++){
    const a=C[i-1],b=C[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;
    for(;carry<len;carry+=9){
      const x=a[0]+dx*carry/len,z=a[1]+dz*carry/len,[d,tall]=near(x,z);if(d>170)continue;
      let nx=-dz/len,nz=dx/len;if(P.shoreAt(x+nx*20,z+nz*20)<P.shoreAt(x-nx*20,z-nz*20)){nx=-nx;nz=-nz}
      out.push([x,z,nx,nz,(24+tall*1.1)*(.65+hash2(out.length,7,2)*.7),tall]);
    }
    carry-=len;
  }
  return out;
}
// open water for the title, the compass and the name of the lake: the spot nearest a corner with no land within reach
function openWater(P,b,w,h,cornerX,cornerZ,avoid){
  let best=null,cost=1e18;
  const wet=(x,z)=>x<WORLD.x0||x>WORLD.x0+WORLD.size||z<WORLD.z0||z>WORLD.z0+WORLD.size?x>M.GATE.x+200:P.shoreAt(x,z)<-30;
  const tx=cornerX?b.x1-w/2:b.x0+w/2,tz=b.z0+h/2+cornerZ*(b.z1-b.z0-h);
  for(let z=b.z0+h/2+60;z<=b.z1-h/2-60;z+=120)for(let x=b.x0+w/2+60;x<=b.x1-w/2-60;x+=120){
    const c=(x-tx)**2+(z-tz)**2;if(c>=cost||avoid.some(o=>Math.abs(o.x-x)<(o.w+w)/2&&Math.abs(o.z-z)<(o.h+h)/2))continue;
    let ok=true;for(let i=0;i<=6&&ok;i++)for(let j=0;j<=4&&ok;j++)ok=wet(x+(i/6-.5)*w,z+(j/4-.5)*h);
    if(ok){cost=c;best={x,z,w,h}}
  }
  return best;
}
// `s`: the pixels a meter of the whole-city sheet, which its little drawings are made for
export function*prepare(P,b,{s,fonts,home=b}){
  // the title, the compass and the lake's name stand in what the view opens on; a tall page keeps them clear of what lies over its ends
  const tall=home.x1-home.x0<(home.z1-home.z0)*.8,h=home.z1-home.z0,room=tall?{...home,z0:home.z0+h*.13,z1:home.z1-h*.08}:home;
  const c=outline(b),res=Math.max(7,(b.x1-b.x0)/1400);
  const isles=(P.isles||[]).map((o,k)=>{const edge=isleEdge(o.r,isleSeed(o,k)).edge,n=o.r>300?120:28,path=new Path2D(),pts=[];for(let i=0;i<n;i++){const t=i/n*Math.PI*2,q=edge(t);pts.push([o.x+Math.cos(t)*q,o.z+Math.sin(t)*q])}pts.push(pts[0]);pts.forEach(([x,z],i)=>i?path.lineTo(x,z):path.moveTo(x,z));return {...o,pts,path}});
  // the Sercies' crag: its own waterline, turned to where it stands
  const crag=P.places.find(p=>p.id==='sercie');if(crag){const pts=[],path=new Path2D();for(let i=0;i<=40;i++)pts.push(cragPoint(Math.cos(i/20*Math.PI)*foot(i%40/20*Math.PI),Math.sin(i/20*Math.PI)*foot(i%40/20*Math.PI)));pts.forEach(([x,z],i)=>i?path.lineTo(x,z):path.moveTo(x,z));isles.push({x:crag.x,z:crag.z,r:50,rock:crag,pts,path})}
  const land=new Path2D(c.path);for(const o of isles)land.addPath(o.path);
  yield;
  const tint=yield* washes(P,b,res);yield;
  const woods=yield* forest(P);yield;
  const cliffs=hachures(P);yield;
  // the drawings, at the size they are set on the sheet (meters wide)
  const sprites={},wide={palace:640,sercie:120,barbitseum:420,library:380,college:230,school:140,oboras:96,belltower:80,gate:280,door:130,ship:150,hall:120};
  for(const id in wide){sprites[id]={...landmark(id,Math.max(20,wide[id]*s*1.25)),wide:wide[id]};yield}
  const crowns={};for(const k of ['broad','pine','cypress','olive','bush']){crowns[k]=[tree(k,28,k.length*3+1),tree(k,28,k.length*5+2),tree(k,28,k.length*7+3)];yield}
  const extras=[],avoid=[];
  const rose=openWater(P,room,900,980,0,1,avoid)||openWater(P,room,600,660,0,1,avoid);
  if(rose){avoid.push(rose);extras.push({...compass(Math.max(120,rose.w*s*1.2)),x:rose.x,z:rose.z,wide:rose.w})}
  yield;
  const title=openWater(P,room,2300,990,1,0,avoid)||openWater(P,room,1700,730,1,0,avoid)||openWater(P,room,1300,560,1,1,avoid);
  if(title){avoid.push(title);extras.push({...cartouche(Math.max(300,title.w*s*1.2),fonts.title,fonts.hand),x:title.x,z:title.z,wide:title.w,title:true})}
  const lake=openWater(P,room,1600,380,1,.62,avoid)||openWater(P,room,1200,300,0,1,avoid);
  return {P,bounds:b,coast:c.pts,land,isles,tint,woods,cliffs,sprites,crowns,extras,lake,avoid};
}

const inPoly=(p,x,z)=>{let in_=false;for(let i=0,k=p.length-1;i<p.length;k=i++){const [ax,az]=p[i],[bx,bz]=p[k];if((az>z)!==(bz>z)&&x<ax+(z-az)/(bz-az)*(bx-ax))in_=!in_}return in_};
/* ---------- painting a tile ---------- */
let scratch=null;
const line=(g,pts,w,style,dash)=>{g.strokeStyle=style;g.lineWidth=w;if(dash)g.setLineDash(dash);g.beginPath();for(let i=0;i<pts.length;i++)i?g.lineTo(pts[i][0],pts[i][1]):g.moveTo(pts[i][0],pts[i][1]);g.stroke();if(dash)g.setLineDash([])};
// the stretches of a closed or open polyline that come near a box
function near(pts,x0,z0,x1,z1){
  const out=[];let run=null;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];
    if(Math.max(a[0],b[0])<x0||Math.min(a[0],b[0])>x1||Math.max(a[1],b[1])<z0||Math.min(a[1],b[1])>z1){run=null;continue}
    if(!run)out.push(run=[a]);run.push(b)}
  return out;
}
const pairs=(a,stride=2)=>{const o=[];for(let i=0;i<a.length;i+=stride)o.push([a[i],a[i+stride-1]]);return o};

// g draws onto a canvas holding the world from (x0,z0) at s pixels a meter; (ox,oz) is that corner in pixels of the whole layer
export function*paintTile(g,m,{x0,z0,w,h,s,ox=0,oz=0}){
  const x1=x0+w/s,z1=z0+h/s,px=v=>v/s,world=()=>g.setTransform(s,0,0,s,-x0*s,-z0*s),street=s>1.15;
  const hit=(x,z,r)=>x+r>x0&&x-r<x1&&z+r>z0&&z-r<z1;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.lineJoin=g.lineCap='round';world();
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  const b=m.bounds,P=m.P;

  // water, then the land over it
  if(m.tint)g.drawImage(m.tint.water,b.x0,b.z0,m.tint.w,m.tint.h);else{g.fillStyle=col(WATER,.22);g.fillRect(x0,z0,x1-x0,z1-z0)}
  g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.fill(m.land);g.globalCompositeOperation='source-over';
  if(m.tint){g.save();g.clip(m.land);g.drawImage(m.tint.land,b.x0,b.z0,m.tint.w,m.tint.h);g.restore()}
  else{g.fillStyle=col('168,128,74',.14);g.fill(m.land)}
  // the farm isles lie outside the washes, so they are tinted here
  for(const o of m.isles)if(hit(o.x,o.z,o.r*1.3)){g.fillStyle=col(o.rock?'120,108,96':o.crop?'176,154,74':'112,136,68',.42);g.fill(o.path)}
  yield;

  // ripple lines that hug the shore, fainter the farther out
  {
    scratch??=make(8,8);if(scratch.width<w||scratch.height<h){scratch.width=Math.max(scratch.width,w);scratch.height=Math.max(scratch.height,h)}
    const r=scratch.getContext('2d');r.setTransform(1,0,0,1,0,0);r.globalCompositeOperation='source-over';r.clearRect(0,0,w,h);r.lineJoin=r.lineCap='round';
    r.setTransform(s,0,0,s,-x0*s,-z0*s);
    const R=px(34),shores=[m.coast,...m.isles.filter(o=>hit(o.x,o.z,o.r*1.2+R)).map(o=>o.pts)].flatMap(p=>near(p,x0-R,z0-R,x1+R,z1+R));
    if(shores.length){
      const path=new Path2D();for(const run of shores)run.forEach((p,i)=>i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]));
      for(const [d,a,t] of [[27,.2,1],[18,.32,1.1],[11,.45,1.2],[5.5,.62,1.3]]){
        r.globalCompositeOperation='source-over';r.strokeStyle=col('36,56,100',a);r.lineWidth=px(d*2);r.stroke(path);
        r.globalCompositeOperation='destination-out';r.strokeStyle='#000';r.lineWidth=px(d*2-t*2);r.stroke(path);
      }
      r.globalCompositeOperation='destination-out';r.fillStyle='#000';r.fill(m.land);
      g.setTransform(1,0,0,1,0,0);g.drawImage(scratch,0,0,w,h,0,0,w,h);world();
    }
  }
  // the grain of the washes, fixed to the sheet so tiles meet unseen
  {
    g.setTransform(1,0,0,1,-ox,-oz);g.globalCompositeOperation='destination-out';g.globalAlpha=.55;g.fillStyle=g.createPattern(grain(),'repeat');g.fillRect(ox,oz,w,h);g.globalAlpha=1;g.globalCompositeOperation='source-over';world();
  }
  if(!P){line(g,m.coast,px(2.2),col(INK,.9));return}
  yield;
  const occupied=(x,z)=>x>WORLD.x0&&x<WORLD.x0+WORLD.size&&z>WORLD.z0&&z<WORLD.z0+WORLD.size;

  // up close, the paving of every street and square lifted out of the wash, and the gardens greened, cell by cell from the plan
  if(street){
    const i0=Math.max(0,Math.floor((x0-WORLD.x0)/CELL)-1),j0=Math.max(0,Math.floor((z0-WORLD.z0)/CELL)-1),i1=Math.min(N,Math.ceil((x1-WORLD.x0)/CELL)+1),j1=Math.min(N,Math.ceil((z1-WORLD.z0)/CELL)+1),cw=i1-i0,ch=j1-j0;
    if(cw>0&&ch>0){
      const pave=new ImageData(cw,ch),green=new ImageData(cw,ch),C=P.cover,soft=v=>Math.max(0,Math.min(1,(v-100)/70));
      for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const k=4*((j+j0)*N+i+i0),o=4*(j*cw+i),woods=C[k+2]>76;
        pave.data[o+3]=woods?0:255*soft(C[k]);
        if(!woods&&C[k+1]>150){green.data[o]=108;green.data[o+1]=128;green.data[o+2]=66;green.data[o+3]=255*.2*(1-soft(C[k]))}}
      const tmp=make(cw,ch),t=tmp.getContext('2d'),X=WORLD.x0+i0*CELL,Z=WORLD.z0+j0*CELL;
      t.putImageData(green,0,0);g.drawImage(tmp,X,Z,cw*CELL,ch*CELL);
      t.putImageData(pave,0,0);g.globalCompositeOperation='destination-out';g.globalAlpha=.85;g.drawImage(tmp,X,Z,cw*CELL,ch*CELL);g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.save();g.globalAlpha=.11;g.drawImage(tmp,X,Z,cw*CELL,ch*CELL);g.restore();
    }
    yield;
  }
  // great roads: an inked casing round bare paper; the ring road touched with gold
  for(const pass of [0,1])for(const r of P.roads){
    const pts=pairs(r.pts),half=r.hw.reduce((a,v)=>a+v,0)/r.hw.length,wd=Math.max(half*2,px(r.id==='ring'?9:r.id==='palace'?11:5.4));
    for(const run of near(pts,x0-60,z0-60,x1+60,z1+60)){
      if(!pass)line(g,run,wd+px(street?2.6:3.4),col(INK,street?.66:.82));
      else{g.globalCompositeOperation='destination-out';line(g,run,wd,'#000');g.globalCompositeOperation='source-over';line(g,run,wd,r.id==='ring'?col('226,160,40',.7):col('190,150,96',.16));
        if(r.id==='ring')line(g,run,px(1.6),col('152,48,36',.85),[px(9),px(6)])}
    }
  }
  if(P.path){const pts=pairs(P.path);for(const run of near(pts,x0-30,z0-30,x1+30,z1+30))line(g,run,px(1.3),col(INK,.7),[px(3),px(3.5)])}
  // the stream
  {
    const S=P.stream,pts=[];for(let i=0;i<S.length;i+=4)pts.push([S[i],S[i+2]]);
    const wd=Math.max(M.STREAM.w*1.5,px(5));
    for(const run of near(pts,x0-30,z0-30,x1+30,z1+30)){line(g,run,wd+px(2),col('36,56,100',.9));g.globalCompositeOperation='destination-out';line(g,run,wd,'#000');g.globalCompositeOperation='source-over';line(g,run,wd,col('86,122,166',.62))}
  }
  yield;

  // the buildings
  {
    const L=P.lots,roofs=new Map(),shade=new Path2D(),ridge=new Path2D(),slope=new Path2D(),roof=key=>{let p=roofs.get(key);if(!p)roofs.set(key,p=new Path2D());return p};
    const off=px(street?2.4:1.4),grow=street?0:Math.max(0,px(.5));
    const ci=x=>Math.max(0,Math.min(CHUNKS-1,Math.floor((x-WORLD.x0)/CHUNK))),cj=z=>Math.max(0,Math.min(CHUNKS-1,Math.floor((z-WORLD.z0)/CHUNK)));
    for(let j=cj(z0-40);j<=cj(z1+40);j++)for(let i=ci(x0-40);i<=ci(x1+40);i++){
      const [start,count]=P.lotsOf[j*CHUNKS+i];
      for(let n=start;n<start+count;n++){
        const o=n*LOT,x=L[o],z=L[o+1],lw=L[o+3]/2+grow,ld=L[o+4]/2+grow;if(!hit(x,z,lw+ld+off))continue;
        const c=Math.cos(L[o+5]),q=Math.sin(L[o+5]),style=L[o+7];
        const at=(a,d,dx=0)=>[x+a*c+d*q+dx,z-a*q+d*c+dx],quad=(path,dx)=>{const A=at(-lw,-ld,dx),B=at(lw,-ld,dx),C=at(lw,ld,dx),D=at(-lw,ld,dx);path.moveTo(...A);path.lineTo(...B);path.lineTo(...C);path.lineTo(...D);path.closePath()};
        quad(shade,off);
        quad(roof(L[o+11]&FLAG.store?'store':(style===2||style===6?'noble':(style===3||style===4?'dark:':'')+KIND_NAMES[L[o+9]])+'|'+(street?L[o+8]*3|0:1)),0);
        if(street&&!(L[o+11]&FLAG.flat)){
          const half=lw>ld?[at(-lw,0),at(lw,0),at(lw,ld),at(-lw,ld)]:[at(0,-ld),at(lw,-ld),at(lw,ld),at(0,ld)];half.forEach((p,k)=>k?slope.lineTo(...p):slope.moveTo(...p));slope.closePath();if(lw>ld){ridge.moveTo(...at(-lw*.82,0));ridge.lineTo(...at(lw*.82,0))}else{ridge.moveTo(...at(0,-ld*.82));ridge.lineTo(...at(0,ld*.82))}}
      }
      if(i%4===3)yield;
    }
    g.fillStyle=col(INK,street?.5:.55);g.fill(shade);
    const fills=[];
    for(const [key,path] of roofs){
      // terracotta, leaning to the quarter's own color so the quarters read apart
      const [name,tone]=key.split('|'),dark=name.startsWith('dark:'),t=TINT[dark?name.slice(5):name],k=1+((tone??1)-1)*.07,base=name==='store'?[168,52,44]:(name==='noble'?[218,176,112]:t.map((v,i)=>(v*.66+[192,122,80][i]*.34)*(dark?.78:1))).map(v=>Math.round(v*k));
      fills.push([path,base.join(),key==='store'&&street]);
    }
    for(const [path,c,strong] of fills){g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.fill(path);g.globalCompositeOperation='source-over';g.fillStyle=col(c,strong?.85:street?.56:.66);g.fill(path)}
    if(street){g.fillStyle=col(INK,.14);g.fill(slope)}
    yield;
    // hatched: the pen's slant across every roof
    g.save();const all=new Path2D();for(const [p] of fills)all.addPath(p);g.clip(all);
    const gap=px(street?5:3.2),ax=Math.floor((x0+z0)/gap)*gap;g.beginPath();
    for(let k=ax;k<x1+z1;k+=gap){g.moveTo(k-z0,z0);g.lineTo(k-z1,z1)}
    g.strokeStyle=col(INK,street?.24:.34);g.lineWidth=px(street?.9:1);g.stroke();g.restore();
    if(street){g.strokeStyle=col(INK,.85);g.lineWidth=px(1.3);for(const [p] of fills)g.stroke(p);g.strokeStyle=col(INK,.55);g.lineWidth=px(1.1);g.stroke(ridge)}
    else{g.strokeStyle=col(INK,.55);g.lineWidth=px(.7);for(const [p] of fills)g.stroke(p)}
  }
  yield;

  // the palace gardens
  for(const it of P.garden||[]){
    if(!street&&!['hedge','flowerbed','pool','pavilion'].includes(it.kind))continue;
    const R=Math.max(it.w||0,it.d||0,it.r||0,6);if(!hit(it.x,it.z,R))continue;
    g.save();g.translate(it.x,it.z);g.rotate(-(it.yaw||0));
    const box=(c,a,edge=true)=>{g.fillStyle=col(c,a);g.fillRect(-it.w/2,-it.d/2,it.w,it.d);if(edge){g.strokeStyle=col(INK,.7);g.lineWidth=px(1);g.strokeRect(-it.w/2,-it.d/2,it.w,it.d)}};
    const dot=(c,a,r)=>{g.fillStyle=col(c,a);g.beginPath();g.arc(0,0,r,0,7);g.fill();g.strokeStyle=col(INK,.85);g.lineWidth=px(1.1);g.stroke()};
    if(it.kind==='hedge')box('86,108,58',.8);else if(it.kind==='flowerbed'){box('110,126,64',.6);g.fillStyle=col('176,58,82',.85);const q=mulberry32(it.x|0);for(let i=0;i<14;i++){g.beginPath();g.arc((q()-.5)*(it.w||4),(q()-.5)*(it.d||4),Math.max(.5,px(1.3)),0,7);g.fill()}}
    else if(it.kind==='pool')box(WATER,.6);else if(it.kind==='balustrade')line(g,[[-it.w/2,0],[it.w/2,0]],Math.max(.7,px(1.6)),col(INK,.8));
    else if(it.kind==='pavilion'){dot('214,170,108',.9,Math.max(4,px(6)));dot('104,68,42',.8,1.4)}else if(it.kind==='statue'){dot('238,224,190',1,Math.max(1.6,px(4)));dot(INK,.9,Math.max(.6,px(1.4)))}
    else if(it.kind==='wiverwell'){dot(WATER,.75,Math.max(2,px(4.5)));dot('238,224,190',1,Math.max(.7,px(1.6)))}
    g.restore();
  }
  // trees: the woods sown evenly, the parks and streets tree by tree
  {
    const size={broad:3.6,pine:3,cypress:1.8,olive:2.4,bush:1.3};
    const crown=(k,x,z,r,v)=>{const img=(m.crowns[k]||m.crowns[k==='poplar'||k==='spire'?'cypress':'broad'])[Math.abs(v)%3];g.drawImage(img,x-r*1.4,z-r*1.5,r*2.8,r*2.8*img.height/img.width)};
    const gap=street?8:Math.max(30,px(10)),C=P.cover,list=[];
    for(let j=Math.floor((z0-20)/gap);j*gap<z1+20;j++)for(let i=Math.floor((x0-20)/gap)-1;i*gap<x1+20+gap;i++){
      // every other row set half a step over, and each tree well off its spot, so no rows show
      const x=(i+(j&1)*.5+(hash2(i,j,11)-.5)*1.3)*gap,z=(j+.5+(hash2(i,j,12)-.5)*1.3)*gap,mx=mirror(x,WORLD.x0),mz=mirror(z,WORLD.z0);if(!occupied(x,z)&&(x>WORLD.x0||!inPoly(m.coast,x,z)))continue;
      const k=4*(Math.floor((mz-WORLD.z0)/CELL)*N+Math.floor((mx-WORLD.x0)/CELL));
      const far=beyond(x),wood=C[k+2]*(1-far)+wild(x,z)*255*far;
      if(wood<77||P.shoreAt(mx,mz)<16||!far&&C[k]>110&&wood<90)continue;
      if(!street&&hash2(i,j,13)<.2)continue;
      list.push([x,z,hash2(i,j,14)<.55?'broad':'pine',(street?3.6+hash2(i,j,15)*1.8:Math.max(12,px(4.6)))*(1),i*7+j*3]);
    }
    const seen=new Set();
    for(const [c,trees] of m.woods){
      const cx=WORLD.x0+(c%CHUNKS+.5)*CHUNK,cz=WORLD.z0+((c/CHUNKS|0)+.5)*CHUNK;if(!hit(cx,cz,CHUNK))continue;
      for(const [x,z,scale,kind] of trees){
        if(!hit(x,z,street?12:px(16)))continue;
        const name=TREE_KINDS[kind];
        let X=x,Z=z;
        if(!street){if(name==='bush')continue;const key=Math.floor(x/34)*8192+Math.floor(z/34);if(seen.has(key))continue;seen.add(key);
          // thinned to one a cell, then shaken loose of the cells so that orchard rows and streets do not read as a grid
          X+=(hash2(x|0,z|0,21)-.5)*30;Z+=(hash2(x|0,z|0,22)-.5)*30}
        list.push([X,Z,name,street?size[name]*scale:Math.max(9,px(3.4)),Math.abs(x*3+z)|0]);
      }
    }
    list.sort((a,b)=>a[1]-b[1]);
    for(let i=0;i<list.length;i++){const [x,z,k,r,v]=list[i];crown(k,x,z,r,v);if(i%500===499)yield}
  }
  yield;

  // what the plan places: squares, walls, quays, bridges, wells and, up close, the ground plan of each great building
  const turned=(p,fn)=>{g.save();g.translate(p.x,p.z);g.rotate(-(p.yaw||0));fn();g.restore()};
  const slab=(wd,d,fill,edge=1.4,cx=0,cz=0)=>{g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.fillRect(cx-wd/2,cz-d/2,wd,d);g.globalCompositeOperation='source-over';g.fillStyle=fill;g.fillRect(cx-wd/2,cz-d/2,wd,d);if(edge){g.strokeStyle=col(INK,.88);g.lineWidth=px(edge);g.strokeRect(cx-wd/2,cz-d/2,wd,d)}};
  const round=(x,z,r,fill,edge=1.2)=>{g.beginPath();g.arc(x,z,r,0,7);if(fill){g.fillStyle=fill;g.fill()}if(edge){g.strokeStyle=col(INK,.85);g.lineWidth=px(edge);g.stroke()}};
  // a building that matters: deeper color, a heavy edge, a light line inside and a fine one round it
  const hall=(wd,d,cx=0,cz=0)=>{slab(wd,d,col('168,86,60',.86),2.8,cx,cz);g.strokeStyle=col('246,226,180',.95);g.lineWidth=px(1.4);const i=Math.min(px(4),wd*.18,d*.18);g.strokeRect(cx-wd/2+i,cz-d/2+i,wd-i*2,d-i*2);
    g.strokeStyle=col(INK,.6);g.lineWidth=px(1);g.strokeRect(cx-wd/2-px(3.5),cz-d/2-px(3.5),wd+px(7),d+px(7));line(g,[[cx-wd*.36,cz],[cx+wd*.36,cz]],px(1.3),col(INK,.7))};
  // open ground that matters (a burial ground, a garden): a walled plot with small marks in rows
  const plot=(wd,d)=>{g.fillStyle=col('118,138,82',.4);g.fillRect(-wd/2,-d/2,wd,d);g.strokeStyle=col(INK,.9);g.lineWidth=px(2.2);g.strokeRect(-wd/2,-d/2,wd,d);g.strokeStyle=col(INK,.55);g.lineWidth=px(1);g.strokeRect(-wd/2+px(3),-d/2+px(3),wd-px(6),d-px(6));
    const step=Math.max(px(11),Math.min(wd,d)/6);g.beginPath();for(let z=-d/2+step;z<d/2-step/2;z+=step)for(let x=-wd/2+step;x<wd/2-step/2;x+=step){g.moveTo(x,z-px(3));g.lineTo(x,z+px(3));g.moveTo(x-px(2),z-px(1));g.lineTo(x+px(2),z-px(1))}g.strokeStyle=col(INK,.7);g.stroke()};
  const extra=new Map(others(P).map(o=>[o.p,o]));
  const water=(x,z,r)=>{g.globalCompositeOperation='destination-out';round(x,z,r,'#000',0);g.globalCompositeOperation='source-over';round(x,z,r,col('238,224,190',.55),1.2);round(x,z,r*.62,col(WATER,.75),.9)};
  for(const p of buildings(P)){
    const R=Math.max(p.w||0,p.d||0,p.r||0,p.len||0,20);if(!hit(p.x,p.z,R+px(30)))continue;
    if(p.id==='quay')turned(p,()=>{slab(p.pier?Math.max(p.w,px(3.4)):p.w,p.d,col('150,110,70',.6),p.pier?1.3:.8);if(street)for(let z=-p.d/2+2;z<p.d/2;z+=3)line(g,[[-p.w/2,z],[p.w/2,z]],px(.8),col(INK,.35))});
    else if(p.id==='bridge')turned(p,()=>{const wd=Math.max(p.w,px(4));slab(wd,p.d,col('226,204,160',.8),0);for(const q of [-1,1])line(g,[[q*wd/2,-p.d/2-px(2)],[q*(wd/2),p.d/2+px(2)]],px(1.6),col(INK,.9))});
    else if(p.id==='wall')turned(p,()=>{const d=Math.max(p.d,px(3.6));slab(p.len,d,col('128,108,88',.85),1.1);for(let x=-p.len/2+px(3);x<p.len/2;x+=Math.max(5,px(5.5)))slab(Math.max(1.8,px(2.2)),Math.max(1.8,px(2.2)),col(INK,.75),0,x,-d/2-px(.8))});
    else if(p.id==='walltower')round(p.x,p.z,Math.max(p.r,px(4.6)),col('150,126,100',.95),1.5);
    else if(p.id==='square'||p.id==='market')turned(p,()=>{g.strokeStyle=col(INK,.72);g.lineWidth=px(1.2);g.setLineDash([px(5),px(2.5)]);g.strokeRect(-p.w/2,-p.d/2,p.w,p.d);g.setLineDash([]);
      if(street){g.beginPath();for(let x=-p.w/2+5;x<p.w/2;x+=5){g.moveTo(x,-p.d/2);g.lineTo(x,p.d/2)}for(let z=-p.d/2+5;z<p.d/2;z+=5){g.moveTo(-p.w/2,z);g.lineTo(p.w/2,z)}g.strokeStyle=col(INK,.13);g.lineWidth=px(.8);g.stroke()}
      if(p.id==='market'){const q=mulberry32(p.x*13+p.z|0),sz=Math.max(2.6,px(2.6));for(let i=0;i<(street?0:9);i++){const x=(q()-.5)*(p.w-8),z=(q()-.5)*(p.d-8);g.fillStyle=col(i%2?'168,52,44':'46,62,104',.85);g.fillRect(x-sz/2,z-sz/2,sz,sz)}}});
    else if(p.id==='well'||p.id==='fountain'){const r=Math.max(2,px(street?4:2.6));water(p.x,p.z,r)}
    else if(p.id==='mosaic'){const r=p.r||Math.max(p.w,22)/2;round(p.x,p.z,r,col('212,152,48',.5),1.2);g.fillStyle=col('152,48,44',.8);g.beginPath();for(let i=0;i<16;i++){const t=i*Math.PI/8,q=i%2?r*.38:r*.92;g.lineTo(p.x+Math.cos(t)*q,p.z+Math.sin(t)*q)}g.fill();round(p.x,p.z,r*.2,col('46,62,104',.9),.8)}
    else if(p.id==='spring'){water(p.x,p.z,Math.max(p.r||5,px(4)));for(const q of [1,2])round(p.x,p.z,Math.max(p.r||5,px(4))+px(q*3.5),null,.8)}
    else if(p.id==='waterfall'){const u=Math.max(3,px(3));for(let i=-2;i<=2;i++)line(g,[[p.x+i*u,p.z-u*2.5],[p.x+i*u+u*.5,p.z],[p.x+i*u-u*.2,p.z+u*2.5]],px(1.3),col('36,56,100',.9))}
    else if(extra.has(p)){
      // anything the city has that this painter does not know by name: its ground plan, or a mark
      const o=extra.get(p),wd=Math.max(o.w,px(street?20:9)),d=Math.max(o.d,px(street?16:8));
      if(o.open)turned(p,()=>plot(wd,d));
      else if(street){if(o.round)round(p.x,p.z,Math.max(o.w/2,px(12)),col('168,86,60',.86),2.8);else turned(p,()=>hall(wd,d))}
    }
    else if(street){
      if(p.id==='palace')turned(p,()=>{slab(p.w,p.d,col('214,170,108',.7),3.4);slab(p.w*.82,p.d*.7,col('196,140,80',.6),1.4);for(const a of [-1,1])for(const c of [-1,1])round(a*p.w*.45,c*p.d*.43,14,col('168,72,52',.85),1.6);round(0,0,52,col('226,172,62',.9),2);round(0,0,30,null,1.2);for(let i=0;i<12;i++){const t=i*Math.PI/6;line(g,[[0,0],[Math.cos(t)*52,Math.sin(t)*52]],px(1),col(INK,.55))}round(0,0,8,col('238,224,190',1),1.2);
        for(let x=-p.w*.36;x<=p.w*.37;x+=p.w*.06)round(x,-p.d/2-4,2.4,col('238,224,190',1),1)});
      else if(p.id==='barbitseum'){const r=p.r||90;g.globalCompositeOperation='destination-out';round(p.x,p.z,r,'#000',0);g.globalCompositeOperation='source-over';round(p.x,p.z,r,col('176,108,66',.7),2.2);for(let i=1;i<=4;i++)round(p.x,p.z,r*(1-i*.1),null,.9);round(p.x,p.z,r*.52,col('212,176,112',.8),1.6);for(let i=0;i<32;i++){const t=i*Math.PI/16;line(g,[[p.x+Math.cos(t)*r*.6,p.z+Math.sin(t)*r*.6],[p.x+Math.cos(t)*r,p.z+Math.sin(t)*r]],px(1),col(INK,.55))}}
      else if(p.id==='library')turned(p,()=>{slab(p.w,p.d,col('214,170,108',.66),3.4);slab(p.w*.62,p.d*.6,col('196,140,80',.5),1.2);round(0,0,Math.min(p.w,p.d)*.19,col('90,128,124',.85),1.8);for(let x=-p.w*.44;x<=p.w*.45;x+=p.w*.08)round(x,-p.d/2-5,2.6,col('238,224,190',1),1)});
      else if(['college','tega','school','oboras'].includes(p.id))turned(p,()=>hall(p.w,p.d));
      else if(p.id==='belltower')turned(p,()=>{slab(7,7,col('168,72,52',.8),2.8);round(0,0,1.8,col('212,152,48',1),1)});
      else if(p.id==='gate')turned(p,()=>{slab(p.w,p.d,col('150,126,100',.95),2);for(const a of [-1,1])round(a*p.w*.42,0,p.d*.66,col('150,126,100',.95),1.8)});
      else if(p.id==='townmark'&&p.mark!=='guardhouse')turned(p,()=>slab(p.w,p.d,col('150,110,80',.45),1));
      else if(p.id==='door')turned(p,()=>{slab(2.4,.7,col('238,224,190',1),1.4);round(0,0,3.6,null,.9)});
    }
  }
  // the small things of the streets that show up close
  if(street){
    const ci=x=>Math.floor((x-WORLD.x0)/CHUNK),cj=z=>Math.floor((z-WORLD.z0)/CHUNK);
    for(let j=Math.max(0,cj(z0-20));j<=Math.min(CHUNKS-1,cj(z1+20));j++)for(let i=Math.max(0,ci(x0-20));i<=Math.min(CHUNKS-1,ci(x1+20));i++)for(const p of P.props[j*CHUNKS+i]){
      if(p.kind==='well'||p.kind==='fountain'||p.kind==='wiverwell')water(p.x,p.z,Math.max(1.6,px(3.4)));
      else if(p.kind==='figure'||p.kind==='statue'){round(p.x,p.z,Math.max(1.3,px(3.4)),col('238,224,190',1),1.1);round(p.x,p.z,Math.max(.5,px(1.2)),col(INK,.9),0)}
      else if(p.kind==='stall')turned(p,()=>slab(3,2,col(hash2(p.x|0,p.z|0,1)<.5?'168,52,44':'46,62,104',.75),.8));
    }
    yield;
  }

  // cliffs, the harbor's stone edge and the waterline itself
  {
    g.beginPath();
    for(const [x,z,nx,nz,len,tall] of m.cliffs){if(!hit(x,z,len*1.6+px(20)))continue;const k=Math.max(1,px(7)/len);g.moveTo(x-nx*px(.5),z-nz*px(.5));g.lineTo(x+nx*len*k,z+nz*len*k);if(tall>40){g.moveTo(x+nz*4.5,z-nx*4.5);g.lineTo(x+nz*4.5+nx*len*k*.55,z-nx*4.5+nz*len*k*.55)}}
    g.strokeStyle=col(INK,.78);g.lineWidth=px(1.1);g.stroke();
    for(const run of near(M.HARBOR,x0-80,z0-80,x1+80,z1+80))line(g,run,px(1),col(INK,.35),[px(2),px(4)]);
  }
  for(const run of near(m.coast,x0-40,z0-40,x1+40,z1+40)){line(g,run,px(2.2),col(INK,.92));line(g,run.map((p,i)=>[p[0]+(hash2(p[0]|0,i,3)-.5)*px(2.4),p[1]+(hash2(p[1]|0,i,4)-.5)*px(2.4)]),px(.8),col(INK,.5))}
  for(const o of m.isles){if(!hit(o.x,o.z,o.rock?170:o.r*1.3))continue;line(g,o.pts,px(1.7),col(INK,.9));
    if(o.rock){
      // cliffs all round, the terrace, the bridge to the shore and, close up, the tower's plan
      const p=o.rock;g.beginPath();o.pts.forEach(([x,z],i)=>{const q=[p.x-x,p.z-z],k=.16+.1*(i%3);g.moveTo(x,z);g.lineTo(x+q[0]*k,z+q[1]*k)});g.strokeStyle=col(INK,.7);g.lineWidth=px(1);g.stroke();
      turned(p,()=>{const wd=Math.max(BRIDGE.w,px(4)),l=BRIDGE.z1-BRIDGE.z0,c=(BRIDGE.z0+BRIDGE.z1)/2;slab(wd,l,col('226,204,160',.8),0,0,c);for(const q of [-1,1])line(g,[[q*wd/2,BRIDGE.z0],[q*wd/2,BRIDGE.z1]],px(1.6),col(INK,.9));
        if(street){for(const z of BRIDGE.piers)slab(wd+4,BRIDGE.pier*.8,col('150,126,100',.9),1,0,z);g.beginPath();TERRACE.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.closePath();g.fillStyle=col('226,204,160',.8);g.fill();g.strokeStyle=col(INK,.88);g.lineWidth=px(1.8);g.stroke();
          for(const h of HALLS)hall(h.x1-h.x0,h.z1-h.z0,(h.x0+h.x1)/2,(h.z0+h.z1)/2);hall(TOWER.hw*2+2,TOWER.hw*2+2,0,TOWER.z);slab(TOWER.hw,TOWER.hw,col('46,62,104',.85),1.4,0,TOWER.z)}});
    }
    else if(o.crop){g.save();g.clip(o.path);const gap=Math.max(9,px(5));g.beginPath();for(let z=o.z-o.r*1.2;z<o.z+o.r*1.2;z+=gap){g.moveTo(o.x-o.r*1.2,z);g.lineTo(o.x+o.r*1.2,z+o.r*.4)}g.strokeStyle=col('104,80,36',.55);g.lineWidth=px(1);g.stroke();g.restore()}
    else{const q=mulberry32(o.x|0);for(let i=0;i<Math.min(40,o.r/7);i++){const t=q()*6.3,d=Math.sqrt(q())*o.r*.62,r=Math.max(5,px(3)),img=m.crowns.broad[i%3];g.drawImage(img,o.x+Math.cos(t)*d-r*1.4,o.z+Math.sin(t)*d-r*1.5,r*2.8,r*2.8)}}
  }
  yield;

  // the whole-city sheet's drawings: landmarks standing up in elevation, ships, the compass and the title
  if(!street){
    const stand=(id,x,z,scale=1)=>{const sp=m.sprites[id],wd=sp.wide*scale,ht=wd*sp.h/sp.w,X=x-wd/2,Z=z-ht*.72;if(!hit(x,z-ht*.2,Math.max(wd,ht)))return;
      g.globalCompositeOperation='destination-out';g.drawImage(sp.mask,X,Z,wd,ht);g.globalCompositeOperation='source-over';g.drawImage(sp.img,X,Z,wd,ht)};
    const ids={palace:'palace',barbitseum:'barbitseum',library:'library',quad:'college',tega:'school',school:'school',oboras:'oboras',belltower:'belltower',gate:'gate',door:'door',sercie:'sercie'};
    for(const p of buildings(P).filter(p=>ids[p.id]).sort((a,b)=>a.z-b.z)){stand(ids[p.id],p.x,p.z);yield}
    (P.boats||[]).forEach((r,i)=>{const p=r.pts,n=p.length/2|0;for(const f of i%2?[.2,.7]:[.45]){const k=(n*f|0)*2;if(P.shoreAt(p[k],p[k+1])<-110&&!m.avoid.some(o=>Math.abs(o.x-p[k])<o.w/2+80&&Math.abs(o.z-p[k+1])<o.h/2+80))stand('ship',p[k],p[k+1])}});
    for(const [p,o] of extra)if(!o.open)stand('hall',p.x,p.z);
    for(const e of m.extras){const ht=e.wide*e.h/e.w;if(!hit(e.x,e.z,Math.max(e.wide,ht)))continue;g.drawImage(e.img,e.x-e.wide/2,e.z-ht/2,e.wide,ht)}
  }
}
