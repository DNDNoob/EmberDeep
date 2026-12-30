// The map of Setil Island (docs/journal.md "Maps"): the same hand as Aritor's own sheet, drawn back until the whole island is on it. The
// journal turns to it when the player is well out in the country. All of it is read from the plan (src/aritor/country/): the shore, the
// fields by what grows in them, woods, hills, roads, estates, farms and the village; the city is a patch of roofs inside its wall.
import {loadPlan} from '../../aritor/plan-load.js';
import {LAND,WORLD,inCity} from '../../aritor/config.js';
import {LOT,toWorld} from '../../aritor/plan.js';
import {FIELD,CROP,fieldSpot,fieldKey} from '../../aritor/country/plan.js';
import * as M from '../../aritor/map.js';
import {hash2,valueNoise2} from '../../lib/rng.js';
import {fitAspect} from './geom.js';
import {tree,compass,cartouche} from './aritor-sprites.js';
import {bearing,signName,stores,stopsOfVillage} from './aritor-facts.js';
import {HAND,TITLE,loadFonts} from '../fonts.js';

const INK='44,28,17',col=(c,a)=>'rgba('+c+','+a+')';
const BOX={x0:LAND.x0+500,z0:LAND.z0+100,x1:WORLD.x0+WORLD.size+250,z1:LAND.z1-150};
const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const SOWN={[CROP.wheat]:'206,166,78',[CROP.barley]:'176,164,84',[CROP.plowed]:'150,104,68',[CROP.vines]:'128,132,66',[CROP.gobum]:'124,140,108',[CROP.pasture]:'146,158,92',[CROP.apples]:'150,150,84',[CROP.stubble]:'206,178,112',[CROP.chedam]:'184,108,66',[CROP.park]:'134,156,94'};

// the island's edge as closed loops, read off the plan on a grid of G meters
export function shoreline(P,G=40){
  const nx=Math.ceil((BOX.x1-BOX.x0)/G)+3,nz=Math.ceil((BOX.z1-BOX.z0)/G)+3,V=new Float32Array(nx*nz),X=i=>BOX.x0+(i-1)*G,Z=j=>BOX.z0+(j-1)*G;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)V[j*nx+i]=i&&j&&i<nx-1&&j<nz-1?P.shoreAt(X(i),Z(j)):-99;
  const next=new Map(),at=new Map(),key=(i,j,v)=>(j*nx+i)*2+v,cut=(a,b)=>a/(a-b);
  const h=(i,j)=>{const k=key(i,j,0);if(!at.has(k))at.set(k,[X(i+cut(V[j*nx+i],V[j*nx+i+1])),Z(j)]);return k},v=(i,j)=>{const k=key(i,j,1);if(!at.has(k))at.set(k,[X(i),Z(j+cut(V[j*nx+i],V[(j+1)*nx+i]))]);return k};
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const a=V[j*nx+i]>0,b=V[j*nx+i+1]>0,c=V[(j+1)*nx+i+1]>0,d=V[(j+1)*nx+i]>0,n=a|b<<1|c<<2|d<<3;if(!n||n===15)continue;
    const T=()=>h(i,j),R=()=>v(i+1,j),B=()=>h(i,j+1),L=()=>v(i,j),go=(p,q)=>next.set(p,q);
    // land kept on the right hand
    ({1:()=>go(L(),T()),2:()=>go(T(),R()),3:()=>go(L(),R()),4:()=>go(R(),B()),5:()=>{go(L(),T());go(R(),B())},6:()=>go(T(),B()),7:()=>go(L(),B()),8:()=>go(B(),L()),9:()=>go(B(),T()),10:()=>{go(T(),R());go(B(),L())},11:()=>go(B(),R()),12:()=>go(R(),L()),13:()=>go(R(),T()),14:()=>go(T(),L())})[n]();
  }
  const loops=[];while(next.size){const [first]=next.keys(),pts=[];let k=first;while(next.has(k)){pts.push(at.get(k));const q=next.get(k);next.delete(k);k=q}if(pts.length>9){pts.push(pts[0]);loops.push(pts)}}
  return loops;
}
const bare=b=>({bounds:b,coast:null});

function*prepare(P,b,{s}){
  const K=P.country,m={P,K,bounds:b,extras:[]};
  m.coast=shoreline(P);yield;
  m.land=new Path2D();for(const l of m.coast){l.forEach(([x,z],i)=>i?m.land.lineTo(x,z):m.land.moveTo(x,z));m.land.closePath()}
  // washes: a sample every `res` meters
  const res=22,w=Math.ceil((b.x1-b.x0)/res),h=Math.ceil((b.z1-b.z0)/res),L=new ImageData(w,h),W=new ImageData(w,h),cv=[0,0,0,0],land=make(w,h),water=make(w,h);
  for(let j=0;j<h;j++){for(let i=0;i<w;i++){const x=b.x0+(i+.5)*res,z=b.z0+(j+.5)*res,o=(j*w+i)*4,shore=P.shoreAt(x,z),n=valueNoise2(x/640,z/640,17),q=valueNoise2(x/190,z/190,18);
      const wa=.3+.3*Math.exp(-Math.max(0,Math.min(220,-shore))/210)+(n-.5)*.13+(q-.5)*.06;W.data[o]=40+n*26;W.data[o+1]=78+n*24;W.data[o+2]=150+q*20;W.data[o+3]=255*wa;if(shore<-90)continue;
      P.coverAt(x,z,cv);const y=P.heightAt(x,z),e=(P.heightAt(x+26,z+26)-P.heightAt(x-26,z-26))/74;let c=[150,152,86],a=.3;
      if(cv[2]>.3){c=[84,104,62];a=.5}else if(cv[3]>.4){c=[132,112,92];a=.5}else if(y>110){c=[158,142,92];a=.4}else if(shore<60){c=[206,176,116];a=.36}
      // the slope away from the light is darker: that is all that tells a hill on a map
      const k=Math.max(-.5,Math.min(1,-e*3.2))*(inCity(x,z)?.3:1);c=c.map(v=>v*(1-.45*Math.max(0,k)));a=a*(.76+n*.3+q*.2)+Math.max(0,k)*.4+Math.min(0,k)*.24;
      L.data[o]=c[0];L.data[o+1]=c[1];L.data[o+2]=c[2];L.data[o+3]=255*Math.max(.04,Math.min(1,a))}
    if(j%10===9)yield}
  land.getContext('2d').putImageData(L,0,0);water.getContext('2d').putImageData(W,0,0);m.tint={land,water,w:w*res,h:h*res};
  // the fields, by what is in them, in squares of the sheet
  m.fields=new Map();m.SQ=1600;const A=[0,0];
  for(let j=-FIELD.n/2;j<FIELD.n/2;j++){for(let i=-FIELD.n/2;i<FIELD.n/2;i++){const o=fieldKey(i,j)*4,k=K.parcel[o];if(!k||!K.parcel[o+3])continue;
      const q=[[.03,.04],[.97,.04],[.97,.96],[.03,.96]].map(([u,v])=>fieldSpot(i+u,j+v,A).slice()),x=(q[0][0]+q[2][0])/2,z=(q[0][1]+q[2][1])/2;if(P.shoreAt(x,z)<40||P.coverAt(x,z,cv)[2]>.4)continue;
      const key=Math.floor(x/m.SQ)*4096+Math.floor(z/m.SQ);(m.fields.get(key)||m.fields.set(key,[]).get(key)).push([k,q,i*31+j])}
    if((j&31)===31)yield}
  // strokes down the steeper slopes
  m.strokes=[];for(let z=b.z0;z<b.z1;z+=74){for(let x=b.x0;x<b.x1;x+=74){const u=x+(hash2(x|0,z|0,3)-.5)*70,v=z+(hash2(x|0,z|0,4)-.5)*70;if(P.shoreAt(u,v)<30||inCity(u,v))continue;const gx=(P.heightAt(u+22,v)-P.heightAt(u-22,v))/44,gz=(P.heightAt(u,v+22)-P.heightAt(u,v-22))/44,g=Math.hypot(gx,gz);if(g<.17||P.coverAt(u,v,cv)[2]>.3)continue;
      const l=38+Math.min(80,g*150);m.strokes.push([u,v,-gx/g*l,-gz/g*l,Math.min(1,.35+g)])}yield}
  m.crowns=['broad','pine','oak'].map(k=>[1,2,3].map(n=>tree(k==='oak'?'broad':k,24,n*5+k.length)));yield;
  const put=(s_,fx,fz,wide)=>{const x=b.x0+(b.x1-b.x0)*fx,z=b.z0+(b.z1-b.z0)*fz;m.extras.push({...s_,x,z,wide});return {x,z}};
  put(compass(Math.max(120,1700*s*1.2)),.93,.88,1700);const t=cartouche(Math.max(300,3900*s*1.2),TITLE,HAND,'Setil Island','in the waters of Koran Lake');put(t,.83,.66,3900);
  m.lake={x:b.x0+(b.x1-b.x0)*.8,z:b.z0+(b.z1-b.z0)*.8};
  return m;
}

const line=(g,pts,w,style,dash)=>{g.strokeStyle=style;g.lineWidth=w;if(dash)g.setLineDash(dash);g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();if(dash)g.setLineDash([])};
function near(pts,x0,z0,x1,z1){const out=[];let run=null;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(Math.max(a[0],b[0])<x0||Math.min(a[0],b[0])>x1||Math.max(a[1],b[1])<z0||Math.min(a[1],b[1])>z1){run=null;continue}if(!run)out.push(run=[a]);run.push(b)}return out}

function*paintTile(g,m,{x0,z0,w,h,s}){
  const x1=x0+w/s,z1=z0+h/s,px=v=>v/s,hit=(x,z,r)=>x+r>x0&&x-r<x1&&z+r>z0&&z-r<z1,b=m.bounds,P=m.P,K=m.K;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.lineJoin=g.lineCap='round';g.setTransform(s,0,0,s,-x0*s,-z0*s);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  if(!m.coast){g.fillStyle='rgba(58,82,126,.3)';g.fillRect(x0,z0,x1-x0,z1-z0);return}
  g.drawImage(m.tint.water,b.x0,b.z0,m.tint.w,m.tint.h);
  // ripples hugging the shore, then the land laid over them
  const R=px(34),shores=m.coast.flatMap(p=>near(p,x0-R,z0-R,x1+R,z1+R));
  for(const [d,a] of [[24,.14],[16,.22],[9,.32],[4,.5]])for(const r of shores)line(g,r,px(d*2),col('36,56,100',a*.35));
  g.globalCompositeOperation='destination-out';g.fillStyle='#000';g.fill(m.land);g.globalCompositeOperation='source-over';g.save();g.clip(m.land);g.drawImage(m.tint.land,b.x0,b.z0,m.tint.w,m.tint.h);g.restore();yield;
  for(let i=Math.floor((x0-300)/m.SQ);i<=(x1+300)/m.SQ;i++)for(let j=Math.floor((z0-300)/m.SQ);j<=(z1+300)/m.SQ;j++){const L=m.fields.get(i*4096+j);if(!L)continue;
    const by=new Map(),edge=new Path2D();for(const [k,q] of L){let p=by.get(k);if(!p)by.set(k,p=new Path2D());for(const o of [p,edge]){q.forEach((c,n)=>n?o.lineTo(c[0],c[1]):o.moveTo(c[0],c[1]));o.closePath()}}
    for(const [k,p] of by){g.fillStyle=col(SOWN[k]||'150,152,86',.5);g.fill(p)}g.strokeStyle=col(INK,.3);g.lineWidth=px(.7);g.stroke(edge);
    // rows, where something is planted in them
    if(s>.12){g.strokeStyle=col('70,78,36',.4);g.lineWidth=px(.6);g.beginPath();for(const [k,q] of L)if(k===CROP.vines||k===CROP.plowed)for(let t=.14;t<.95;t+=.18){const e=(a,c)=>[q[a][0]+(q[c][0]-q[a][0])*t,q[a][1]+(q[c][1]-q[a][1])*t];g.moveTo(...e(0,3));g.lineTo(...e(1,2))}g.stroke()}}
  yield;
  g.lineCap='butt';for(const [x,z,dx,dz,a] of m.strokes)if(hit(x,z,130)){g.strokeStyle=col(INK,.5*a);g.lineWidth=px(.9);g.beginPath();g.moveTo(x,z);g.lineTo(x+dx,z+dz);g.stroke()}g.lineCap='round';
  // the woods, sown evenly
  {const gap=Math.max(36,px(8)),cv=[0,0,0,0];let n=0;for(let j=Math.floor((z0-40)/gap);j*gap<z1+40;j++)for(let i=Math.floor((x0-40)/gap)-1;i*gap<x1+40+gap;i++){const x=(i+(j&1)*.5+(hash2(i,j,11)-.5)*.9)*gap,z=(j+.5+(hash2(i,j,12)-.5)*.9)*gap;if(P.coverAt(x,z,cv)[2]<.36||hash2(i,j,13)<.12)continue;
      const r=Math.max(20,px(3.6))*(.8+.4*hash2(i,j,15)),img=m.crowns[P.heightAt(x,z)>90||hash2(i,j,14)<.3?1:0][(i*7+j*3&0xffff)%3];g.drawImage(img,x-r*1.4,z-r*1.5,r*2.8,r*2.8);if(++n%700===0)yield}}
  yield;
  for(const pass of [0,1])for(const r of [...K.roads,...(m.streets||(m.streets=P.roads.map(r=>({city:true,w:14,pts:r.pts.reduce((o,v,i)=>(i&1?o.at(-1).push(v):o.push([v]),o),[])}))))]){const wide=Math.max(r.w,px(r.kind===0&&!r.city?3.4:r.city?1.5:r.drive||r.id==='lane'?1:2.2)),small=r.drive||r.id==='lane'||r.city;
    for(const run of near(r.pts,x0-60,z0-60,x1+60,z1+60)){if(r.kind===2){if(!pass)line(g,run,px(1.5),col(INK,.75),[px(5),px(4)]);continue}if(!pass)line(g,run,wide+px(small?1:2),col(INK,small?.5:.8));else{g.globalCompositeOperation='destination-out';line(g,run,wide,'#000');g.globalCompositeOperation='source-over';line(g,run,wide,col('214,180,124',.35))}}}
  // the ferry's way round the cape, dotted on the water, and the carts' along the road
  if(P.cove){const J=P.cove.stages[1];if(hit(J.x,J.z-45,60))line(g,[[J.x,J.z-90],[J.x,J.z+4]],Math.max(5,px(2)),col('96,70,44',.95));
    m.lines||(m.lines=[P.cove,P.cart].filter(Boolean).map(L=>{const cart=L===P.cart,n=cart?Math.floor(L.stops[2].s/60):Math.floor((L.legs[0].d)/120),q=[0,0,0,0];return {cart,pts:Array.from({length:n+1},(_,i)=>{if(cart){L.at(L.stops[0].s+i*60,q);return [q[0],q[1]]}const k=Math.round((L.stops[0].s+i*120)/L.step)%L.n;return [L.pts[k*2],L.pts[k*2+1]]})}}));
    for(const l of m.lines)for(const run of near(l.pts,x0-150,z0-150,x1+150,z1+150))line(g,run,px(l.cart?1.9:2.3),l.cart?col('128,44,28',.85):col('30,48,92',.9),l.cart?[px(3),px(4)]:[px(5),px(5)])}
  yield;
  // roofs: the city's as a mass, the country's one by one
  {const L=P.lots,first=K.firstLot*LOT,c=new Path2D();let a=new Path2D(),n=0;
    // (a few hundred at a time: one path of all the city's roofs takes seconds to fill)
    const roofs=()=>{g.fillStyle=col('178,96,62',.62);g.fill(a);g.strokeStyle=col(INK,.3);g.lineWidth=px(.4);g.stroke(a);a=new Path2D()};
    for(let o=0;o<L.length;o+=LOT){const x=L[o],z=L[o+1],k=Math.max(1,px(o<first?1.6:2.6)/Math.min(L[o+3],L[o+4])),lw=L[o+3]/2*k,ld=L[o+4]/2*k;if(!hit(x,z,lw+ld))continue;const u=Math.cos(L[o+5]),v=Math.sin(L[o+5]),p=o<first?a:c;[[-lw,-ld],[lw,-ld],[lw,ld],[-lw,ld]].forEach(([e,f],n)=>{const X=x+e*u+f*v,Z=z-e*v+f*u;n?p.lineTo(X,Z):p.moveTo(X,Z)});p.closePath();if(p===a&&++n%250===0){roofs();yield}}
    roofs();g.fillStyle=col('176,70,46',.95);g.fill(c);g.strokeStyle=col(INK,.9);g.lineWidth=px(.9);g.stroke(c)}
  yield;
  // an estate's walls, and the West Wall with its gate
  for(const e of K.estates)if(hit(e.x,e.z,220)){const q=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([u,v])=>toWorld(e,u*Math.max(e.w/2,px(7)),v*Math.max(e.d/2,px(8))));line(g,q,px(1.6),col(INK,.9))}
  for(const r of near(M.WALL,x0-90,z0-90,x1+90,z1+90)){line(g,r,px(4.6),col(INK,.9));line(g,r,px(2.2),col('168,140,108',1))}
  if(hit(M.GATE.x,M.GATE.z,px(9))){g.beginPath();g.arc(M.GATE.x,M.GATE.z,px(5.5),0,7);g.fillStyle=col('178,60,44',1);g.fill();g.strokeStyle=col(INK,.95);g.lineWidth=px(1.4);g.stroke()}
  for(const r of shores)line(g,r,px(2),col(INK,.92));
  for(const o of m.extras){const hh=o.wide*o.h/o.w;if(hit(o.x,o.z,Math.max(o.wide,hh)/2))g.drawImage(o.img,o.x-o.wide/2,o.z-hh/2,o.wide,hh)}
}

// what stands nearest, in words. (The village, the estates and the hills have no names of their own yet: they are said plainly.)
export function locate(P,x,z){
  const K=P.country,G=M.GATE,V=K.village,d=(p,r)=>Math.hypot(p.x-x,p.z-z)<r,far=Math.hypot(x-G.x,z-G.z),km=(far/1000).toFixed(1)+' km '+bearing(x-G.x,z-G.z)+' of the West Gate',cv=P.coverAt(x,z),say=(where)=>({district:'',near:'',text:'You are '+where+', '+km+'.'});
  if(P.shoreAt(x,z)<0&&P.deckAt(x,z)===null)return say('out over Koran Lake');
  const store=P.storeAt?.(x,z);if(store)return say('inside '+(store.kind==='tavern'?signName(store.sign):'the '+signName(store.sign).toLowerCase()+(/store$/i.test(signName(store.sign))?'':"'s")));
  if(d(V,240))return say('in the village by the cove');
  if(K.estates.some(e=>d(e,100)))return say('at an estate');if(K.farms.some(e=>d(e,46)))return say('at a farm');
  if(P.heightAt(x,z)>130)return say('up in the hills');if(cv[2]>.4)return say('in the woods');if(P.shoreAt(x,z)<45)return say('on the shore');
  return say(P.roadAt(x,z)>150?'on the road':'in the country');
}
export default {
  id:'setil',name:'Setil Island',visited:()=>false,   // (offered while the player is out in it; from anywhere else the journal opens on the city)
  plan:place=>place?.plan?Promise.resolve(place.plan):loadPlan(),
  bounds:aspect=>fitAspect(BOX,aspect),bare,prepare,paintTile,fonts:loadFonts,locate,
  labels(P,m){const K=P.country,V=K.village,out=[{kind:'palace',text:'Aritor',x:-300,z:200,rank:0,width:Infinity},{kind:'gate',text:'West Gate',x:M.GATE.x,z:M.GATE.z,under:240,rank:1,width:9000},{kind:'other',text:'Village',x:V.x,z:V.z,under:330,rank:1,width:Infinity},{kind:'other',text:'The hills',x:-11300,z:4500,under:0,rank:1.5,width:Infinity}];
    // the village's tavern and shops, once the sheet is drawn close enough to tell its houses apart
    for(const s of stores(P,true))out.push({kind:s.kind==='tavern'?'tavern':'trade',text:s.name,x:s.x,z:s.z,rank:s.kind==='tavern'?3:4,width:s.kind==='tavern'?1100:650});
    // both ends of the way there, and the two lines are drawn dotted (paintTile)
    for(const q of stopsOfVillage(P))out.push({kind:'other',text:q.name,x:q.x,z:q.z,under:60,rank:q.away?2:3,width:q.away?5200:3600});
    if(m.lake)out.push({kind:'lake',text:'Koran Lake',x:m.lake.x,z:m.lake.z,rank:1.5,wider:5000});return out},
};
