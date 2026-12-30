// The map on the page: one sheet over both pages of the book, panned and zoomed. The whole place is painted once in small idle slices and
// kept for the session; up close, the streets are painted again at their own scale, a tile at a time, as soon as the motion stops: the tiles in
// view first, then a ring around them, and each is kept, so a small pan shows finished ink. Until a tile is in, the stretched painting under it
// is washed out to a faint underdrawing. Panning and zooming only move pictures. Nothing runs while the map is shut.
import {actionPressed,padMatch} from '../../input.js';
import {toScreen,toWorld,clampView,zoomAt,fitScale,placeLabels,onWater} from './geom.js';
import {HAND} from '../fonts.js';

const INK='44,28,17',SERIF="'Iowan Old Style','Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif";
const DETAIL_WIDTH=3200,STREET_WIDTH=500,CLOSEST=200;   // meters across the view
const TILE=384,SLICE=12,FADE=180;                        // a street tile's pixels, the milliseconds painted at a time, a new tile's fade
const coarse=()=>matchMedia('(pointer: coarse)').matches;
const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};

const CSS=`
.j-spread.j-full .j-running,.j-spread.j-full .j-body,.j-spread.j-full .j-foot,.j-spread.j-full .j-margin,.j-book.j-full>.j-nav{visibility:hidden}
.j-fullpage{position:absolute;left:8px;right:8px;top:8px;bottom:8px}
.j-map{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab}
.j-map:active{cursor:grabbing}
.j-map canvas{position:absolute;left:0;top:0;width:100%;height:100%;mix-blend-mode:multiply}
.j-mapframe{position:absolute;inset:0;pointer-events:none;border:2.5px solid rgba(62,40,22,.85);box-shadow:inset 0 0 0 3px rgba(239,226,194,.9),inset 0 0 0 4px rgba(62,40,22,.7),inset 0 0 34px rgba(110,72,30,.28)}
.j-spread:not(.single) .j-mapframe:after{content:"";position:absolute;top:0;bottom:0;left:50%;width:56px;margin-left:-28px;background:linear-gradient(90deg,transparent,rgba(98,64,28,.1) 30%,rgba(66,40,16,.3) 50%,rgba(255,245,215,.12) 56%,transparent)}
.j-mapmark{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none}
.j-mapmark[hidden]{display:none}
.j-mapmark svg{position:absolute;left:-22px;top:-22px;width:44px;height:44px;overflow:visible;filter:drop-shadow(1px 2px 1px rgba(40,16,6,.5))}
.j-mapsteed svg{left:-13px;top:-13px;width:26px;height:26px}
.j-mapsteed b{position:absolute;left:0;top:12px;transform:translateX(-50%);white-space:nowrap;font-family:var(--hand);font-weight:700;font-size:15px;line-height:1.1;color:#2c1c11;text-shadow:0 0 3px #f2e5c4,0 0 3px #f2e5c4,0 0 5px #f2e5c4}
.j-mapmark i{position:absolute;left:-19px;top:-19px;width:34px;height:34px;border:2px solid rgba(166,30,22,.8);border-radius:50%;animation:j-here 1.8s ease-out infinite}
@keyframes j-here{from{transform:scale(.45);opacity:1}to{transform:scale(1.5);opacity:0}}
.j-mapbar{position:absolute;right:10px;bottom:10px;display:flex;gap:6px}
.journal .j-mapbar button{font-family:inherit;font-weight:700;font-size:14px;line-height:1;min-width:36px;height:36px;padding:0 10px;margin:0;cursor:pointer;color:var(--ink);background:#efe0bc;border:1.5px solid rgba(62,40,22,.85);border-radius:4px 8px 5px 7px;box-shadow:0 2px 4px rgba(50,28,8,.4);text-shadow:none}
.journal .j-mapbar button.sign{font-size:21px;padding:0}
.j-mapwhere{position:absolute;left:10px;top:10px;max-width:min(360px,62%);margin:0!important;padding:5px 11px 6px;font-family:var(--hand);font-size:17px;line-height:1.3;background:rgba(242,229,196,.95);border:1.5px solid rgba(62,40,22,.75);border-radius:3px 8px 4px 7px;box-shadow:0 2px 5px rgba(50,28,8,.35);pointer-events:none}
.j-mapwhere:empty{display:none}
.journal.short .j-mapwhere,.journal.narrow .j-mapwhere{font-size:15px;max-width:calc(100% - 20px)}
.journal.short .j-mapbar button{min-width:32px;height:32px}
.journal .j-tab[data-tab="map"]:after{background-image:var(--mark-map)}
@media (prefers-reduced-motion:reduce){.j-mapmark i{animation:none;opacity:.7}}
`;
let styled=false;

/* ---------- the painted sheet, kept for the session (one at a time) ---------- */
let kept=null;
export const mapStats={slices:0,worst:0,total:0,bytes:0,detail:0,detailWorst:0,detailMs:0};
// run a painting's steps in idle time, a few at once, while anyone wants them
function run(job,gen,done){
  const later=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:90}):setTimeout(fn,24);
  const step=()=>{
    if(!job.live())return job.parked=step;
    const start=performance.now();
    for(;;){
      const t=performance.now(),s=gen.next(),d=performance.now()-t;
      mapStats.slices++;mapStats.total+=d;mapStats.worst=Math.max(mapStats.worst,d);
      if(s.done)return done(s.value);
      if(performance.now()-start>10)break;
    }
    later(step);
  };
  later(step);
}
function sheetFor(map,aspect){
  if(kept&&kept.id===map.id&&Math.abs(kept.aspect-aspect)<.3&&(kept.aspect<.8)===(aspect<.8))return kept;
  // a tall sheet is mostly lake above and below, so it is made longer to keep the city as finely painted
  const bounds=map.bounds(aspect),long=coarse()?aspect<.8?3072:2048:4096,bw=bounds.x1-bounds.x0,bh=bounds.z1-bounds.z0,s=long/Math.max(bw,bh);
  const canvas=make(bw*s,bh*s),mip=make(bw*s/2,bh*s/2),sheet={id:map.id,aspect,bounds,home:map.home?.(aspect)||bounds,s,canvas,mip,bare:map.bare(bounds),model:null,plan:null,done:false,soaked:false,users:new Set()};
  mapStats.bytes=(canvas.width*canvas.height+mip.width*mip.height)*4;
  return kept=sheet;
}
function* tiles(map,model,sheet,order,note){
  const {canvas,mip,bounds:b,s}=sheet,T=256,tile=make(T,T),g=tile.getContext('2d'),out=canvas.getContext('2d'),half=mip.getContext('2d'),list=[];
  for(let y=0;y<canvas.height;y+=T)for(let x=0;x<canvas.width;x+=T)list.push([x,y]);
  let told=0;
  if(order){const [ox,oz]=[(order.x-b.x0)*s,(order.z-b.z0)*s];list.sort((p,q)=>Math.hypot(p[0]+T/2-ox,p[1]+T/2-oz)-Math.hypot(q[0]+T/2-ox,q[1]+T/2-oz))}
  for(const [x,y] of list){
    const w=Math.min(T,canvas.width-x),h=Math.min(T,canvas.height-y);
    yield* map.paintTile(g,model,{x0:b.x0+x/s,z0:b.z0+y/s,w,h,s,ox:x,oz:y});
    out.clearRect(x,y,w,h);out.drawImage(tile,0,0,w,h,x,y,w,h);yield;
    half.clearRect(x/2,y/2,w/2,h/2);half.drawImage(tile,0,0,w,h,x/2,y/2,w/2,h/2);
    if(performance.now()-told>350){told=performance.now();note()}
    yield;
  }
}
// paint the whole sheet (once): the shore first, then the city as soon as its plan is in
function paint(sheet,map,place){
  if(sheet.started){const p=sheet.parked;if(p){sheet.parked=null;p()}return}
  sheet.started=true;
  const tell=()=>{for(const f of sheet.users)f()};
  const job={live:()=>sheet===kept&&sheet.users.size>0,set parked(f){sheet.parked=f}};
  const plan=map.plan(place);
  run(job,tiles(map,sheet.bare,sheet,place,tell),()=>{
    Promise.all([plan,map.fonts?.()]).then(([P])=>{
      sheet.plan=P;tell();
      run(job,map.prepare(P,sheet.bounds,{s:sheet.s,home:sheet.home}),model=>{
        sheet.model=model;tell();
        run(job,tiles(map,model,sheet,place,tell),()=>{sheet.done=true;tell()});
      });
    }).catch(e=>{console.warn('journal map:',e);sheet.failed=true;sheet.started=false;tell()});
  });
}

/* ---------- the view ---------- */
export function mountMap(host,api,map){
  if(!styled){styled=true;const st=document.createElement('style');st.textContent=CSS;document.head.append(st)}
  const el=(tag,cls,parent,attrs={})=>{const e=document.createElement(tag);if(cls)e.className=cls;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent?.append(e);return e};
  host.textContent='';
  const root=el('div','j-map',host,{role:'application','aria-label':'Map of '+map.name+'. Drag or use the arrow keys to move, plus and minus to zoom.',tabindex:'0'});
  const canvas=el('canvas','',root,{'aria-hidden':'true'}),g=canvas.getContext('2d');
  el('div','j-mapframe',root,{'aria-hidden':'true'});
  const mark=el('div','j-mapmark',root,{'aria-hidden':'true'});
  mark.innerHTML='<i></i><svg viewBox="-22 -22 44 44"><path d="M0-21 8-6 0-9-8-6Z" fill="#b01e16" stroke="#3a0a06" stroke-width="1.4" stroke-linejoin="round"/><circle r="6.5" fill="#c42a1e" stroke="#fbeccc" stroke-width="2"/><circle r="8" fill="none" stroke="#3a0a06" stroke-width="1"/></svg>';
  mark.hidden=true;
  // a horseshoe where one's own mount was left (the room's journalMap() says so: src/aritor/mounts/)
  const steedMark=el('div','j-mapmark j-mapsteed',root,{'aria-hidden':'true'});
  steedMark.innerHTML='<svg viewBox="-13 -13 26 26"><g fill="none" stroke-linecap="round"><path d="M-5 9C-13-1-8-9 0-9S13-1 5 9" stroke="#fbeccc" stroke-width="7.5"/><path d="M-5 9C-13-1-8-9 0-9S13-1 5 9" stroke="#3a2412" stroke-width="4.6"/><path d="M-7.6 1V1.2M-6.6-4V-3.8M0-8.9V-8.8M6.6-4V-3.8M7.6 1V1.2" stroke="#e8d3a2" stroke-width="1.7"/></g></svg><b></b>';
  steedMark.hidden=true;
  const where=el('p','j-mapwhere',root,{role:'status','aria-live':'polite'}),bar=el('div','j-mapbar',root);
  const button=(label,text,fn,cls='')=>{const b=el('button',cls,bar,{type:'button','aria-label':label,title:label});b.textContent=text;b.addEventListener('click',fn);return b};
  button('Zoom in','+',()=>zoom(1.6),'sign');button('Zoom out','−',()=>zoom(1/1.6),'sign');button(map.id==='setil'?'Show the whole island':'Show the whole city',map.id==='setil'?'Island':'City',()=>whole());
  const findBtn=button('Find me','Find me',()=>find());

  const view={cx:0,cz:0,s:1,w:1,h:1};
  let sheet=null,dpr=1,min=1,max=1,rest=1,here=null,dead=false,raf=0,settleTimer=0,labels=null,fitted=true,steed=null;
  const live=()=>!dead;
  const redraw=()=>{if(!raf&&live())raf=requestAnimationFrame(()=>{raf=0;draw()})};
  const changed=()=>{if(!live())return;redraw();if(!labels||labels.stage!==stage())settle(90)};
  const stage=()=>sheet.done?2:sheet.plan&&sheet.model?1:0;

  function resize(){
    const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
    const first=view.w===1,mid=[view.cx,view.cz];
    dpr=Math.min(coarse()?1.5:2,devicePixelRatio||1);view.w=w;view.h=h;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const aspect=Math.max(.4,Math.min(2.1,w/h));
    const next=sheetFor(map,aspect);
    if(next!==sheet){sheet?.users.delete(changed);sheet=next;sheet.users.add(changed);labels=null;dropDetail()}
    const b=sheet.bounds;min=fitScale(b,w,h);max=w/CLOSEST;rest=Math.max(min,fitScale(sheet.home,w,h));
    if(first||fitted)toHome();else{view.s=Math.max(min,Math.min(max,view.s));view.cx=mid[0];view.cz=mid[1]}
    clampView(view,b);paint(sheet,map,here);moved();
  }
  // the view has been moved: show it at once, set the names and the streets again when it rests
  function moved(){fitted=view.s<=rest*1.001;stopDetail();redraw();settle(60)}
  // the view has rested: the streets first, then (a moment later, so they are not held up) the names
  function settle(ms){clearTimeout(settleTimer);settleTimer=setTimeout(()=>{if(!live())return;paintDetail();layLabels();redraw()},ms)}

  function zoom(f,px=view.w/2,py=view.h/2){
    // the buttons and keys zoom about the player when the whole place is in view
    if(px===view.w/2&&py===view.h/2&&fitted&&here&&f>1)[px,py]=toScreen(view,here.x,here.z);
    zoomAt(view,f,px,py,min,max);clampView(view,sheet.bounds);moved();
  }
  function pan(dx,dy){view.cx+=dx/view.s;view.cz+=dy/view.s;clampView(view,sheet.bounds);moved()}
  function toHome(){const h=sheet.home;view.s=rest;view.cx=(h.x0+h.x1)/2;view.cz=(h.z0+h.z1)/2}
  function whole(){toHome();clampView(view,sheet.bounds);moved()}
  function find(){
    if(!here)return;
    view.s=Math.max(min,Math.min(max,view.w/STREET_WIDTH));view.cx=here.x;view.cz=here.z;clampView(view,sheet.bounds);moved();
  }

  /* ---- where the player is: read again a few times a second (a shared game goes on while the book is open) ---- */
  let last='';
  function locate(){
    const p=api.place();here=p&&p.id===map.id?p:null;
    {const q=p?.mount||null,was=steed&&steed.x+','+steed.z;steed=q;if((q&&q.x+','+q.z)!==was)placeMark()}
    findBtn.hidden=!here;
    if(here&&sheet?.plan){const key=[here.x.toFixed(1),here.z.toFixed(1),here.yaw.toFixed(2)].join();
      if(key!==last){last=key;const at=map.locate(sheet.plan,here.x,here.z);if(where.textContent!==at.text){where.textContent=at.text;if(labels)settle(60)}placeMark()}}
    else{const text=here?'Finding where you are…':sheet?.done?map.name:sheet?.failed?'The ink would not take. Close the book and try again.':'The ink is still wet…';if(where.textContent!==text)where.textContent=text;last='';placeMark()}
  }
  // the marker stands on the sheet even when the player has flown past its edge
  const onSheet=()=>{const b=sheet.bounds;return [Math.max(b.x0,Math.min(b.x1,here.x)),Math.max(b.z0,Math.min(b.z1,here.z))]};
  function placeMark(){
    const b=sheet?.bounds;steedMark.hidden=!steed||!b||steed.x<b.x0||steed.x>b.x1||steed.z<b.z0||steed.z>b.z1;
    if(!steedMark.hidden){const [x,y]=toScreen(view,steed.x,steed.z),name=steedMark.lastChild;steedMark.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)';if(name.textContent!==steed.name)name.textContent=steed.name}
    mark.hidden=!here||!sheet;if(mark.hidden)return;
    const [x,y]=toScreen(view,...onSheet());
    mark.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)';mark.querySelector('svg').style.transform='rotate('+(here.yaw*180/Math.PI).toFixed(1)+'deg)';
    mark.dataset.x=x.toFixed(1);mark.dataset.y=y.toFixed(1);
  }

  /* ---- drawing ---- */
  function draw(){
    if(!sheet)return;const k=view.s*dpr,W=canvas.width,H=canvas.height,b=sheet.bounds,X=x=>(x-view.cx)*k+W/2,Z=z=>(z-view.cz)*k+H/2;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    // the shore is inked at once, before any paint has dried
    if(!sheet.done&&sheet.bare.coast){g.beginPath();sheet.bare.coast.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.closePath();g.strokeStyle='rgba('+INK+',.85)';g.lineWidth=1.4*dpr;g.stroke()}
    const src=k<sheet.s*.6?sheet.mip:sheet.canvas,whole=()=>g.drawImage(src,X(b.x0),Z(b.z0),(b.x1-b.x0)*k,(b.z1-b.z0)*k);
    // nothing of the painting shows once the streets cover the view, so it is not drawn then
    // while they are not all in, a much stretched painting is washed out to a faint underdrawing
    const inked=close()&&level&&covers(level);
    if(!inked){if(close()&&level&&k>sheet.s*1.6){g.globalAlpha=.24;g.imageSmoothingQuality='low';whole();g.globalAlpha=1}else whole()}
    if(close()&&level)drawDetail(k,X,Z,whole);
    // where the sheet ends short of the page (a tall phone), its edge is ruled, so it reads as a map laid on the paper
    {const x=X(b.x0),y=Z(b.z0),w=(b.x1-b.x0)*k,h=(b.z1-b.z0)*k;
      if(x>dpr||y>dpr||x+w<W-dpr||y+h<H-dpr){g.strokeStyle='rgba('+INK+',.8)';g.lineWidth=2*dpr;g.strokeRect(x,y,w,h);g.lineWidth=.8*dpr;g.strokeRect(x-4*dpr,y-4*dpr,w+8*dpr,h+8*dpr)}}
    if(labels){const r=k/labels.k;g.drawImage(labels.canvas,X(labels.cx)-labels.canvas.width/2*r,Z(labels.cz)-labels.canvas.height/2*r,labels.canvas.width*r,labels.canvas.height*r)}
    scaleBar(k,H);placeMark();
  }
  function scaleBar(k,H){
    const room=Math.min(150,view.w*.24)*dpr,nice=[25,50,100,200,500,1000,2000,5000],m=nice.filter(v=>v*k<=room).pop()||25,len=m*k,x=14*dpr,y=H-16*dpr,t=6*dpr;
    g.fillStyle='rgba(248,238,208,.95)';g.fillRect(x-7*dpr,y-22*dpr,len+14*dpr,34*dpr);
    g.strokeStyle='rgb('+INK+')';g.lineWidth=1.2*dpr;g.strokeRect(x-7*dpr,y-22*dpr,len+14*dpr,34*dpr);
    for(let i=0;i<4;i++){g.fillStyle=i%2?'rgb(248,238,208)':'rgb('+INK+')';g.fillRect(x+len*i/4,y,len/4,t)}
    g.strokeRect(x,y,len,t);g.fillStyle='rgb('+INK+')';g.font=13*dpr+'px '+SERIF;g.textAlign='center';g.textBaseline='alphabetic';g.fillText(m>=1000?m/1000+' km':m+' meters',x+len/2,y-6*dpr);
  }

  /* ---- the streets, painted again at the view's own scale ---- */
  // level: the tiles at one scale ({k pixels a meter, tiles: 'i,j' -> {canvas,t,done}}), laid from the sheet's corner. `under`: the level
  // before, shown beneath until this one covers the view
  let level=null,under=null,job=null,pumpTimer=0,askedAt=0;
  const close=()=>!!sheet?.model&&view.w/view.s<DETAIL_WIDTH;
  const sharpness=()=>view.s*Math.min(dpr,coarse()?1.25:1.5);
  const free=l=>{for(const t of l?.tiles.values()||[])t.canvas.width=t.canvas.height=0};
  function dropDetail(){clearTimeout(pumpTimer);pumpTimer=0;job=null;free(level);free(under);level=under=null}
  function stopDetail(){clearTimeout(pumpTimer);pumpTimer=0}
  // the tile cells that cover the view, and `ring` more on every side
  function cells(l,ring=0){
    const b=sheet.bounds,size=TILE/l.k,[x0,z0]=toWorld(view,0,0),[x1,z1]=toWorld(view,view.w,view.h),out=[];
    const i0=Math.floor((Math.max(x0,b.x0)-b.x0)/size),i1=Math.ceil((Math.min(x1,b.x1)-b.x0)/size)-1,j0=Math.floor((Math.max(z0,b.z0)-b.z0)/size),j1=Math.ceil((Math.min(z1,b.z1)-b.z0)/size)-1;
    for(let j=j0-ring;j<=j1+ring;j++)for(let i=i0-ring;i<=i1+ring;i++){
      const x=b.x0+i*size,z=b.z0+j*size;if(x>=b.x1||z>=b.z1||x+size<=b.x0||z+size<=b.z0)continue;
      out.push({key:i+','+j,i,j,x,z,size,seen:i>=i0&&i<=i1&&j>=j0&&j<=j1,far:Math.hypot(x+size/2-view.cx,z+size/2-view.cz)});
    }
    return out;
  }
  const ready=l=>!!l&&cells(l).every(c=>l.tiles.get(c.key)?.done);
  // every cell in view is inked and done fading in
  const covers=l=>cells(l).every(c=>{const t=l.tiles.get(c.key);return t?.done&&performance.now()-t.t>=FADE});
  function paintDetail(){
    if(!close())return;
    const k=sharpness();
    if(!level||level.k<k*.85||level.k>k*1.2){
      // a new scale: keep what is on the page under it until it is painted
      if(level&&[...level.tiles.values()].some(t=>t.done)){free(under);under=level}else free(level);
      level={k,tiles:new Map()};job=null;
    }
    // forget tiles well out of the way
    const keep=new Set(cells(level,2).map(c=>c.key));
    for(const [key,t] of level.tiles)if(!keep.has(key)){t.canvas.width=t.canvas.height=0;level.tiles.delete(key)}
    if(!askedAt&&!ready(level))askedAt=performance.now();
    if(!pumpTimer)pumpTimer=setTimeout(pump,0);
  }
  // paint the most wanted tile a few milliseconds at a time, letting the page draw between
  function pump(){
    pumpTimer=0;if(!live()||!close()||!level)return;
    const start=performance.now();
    while(performance.now()-start<SLICE){
      if(!job){
        const next=cells(level,1).filter(c=>!level.tiles.get(c.key)?.done).sort((a,b)=>b.seen-a.seen||a.far-b.far)[0];
        if(!next)return;
        let t=level.tiles.get(next.key);
        if(!t){t={canvas:make(TILE,TILE),x:next.x,z:next.z,done:false,t:0};level.tiles.set(next.key,t)}
        job={t,seen:next.seen,gen:map.paintTile(t.canvas.getContext('2d'),sheet.model,{x0:next.x,z0:next.z,w:TILE,h:TILE,s:level.k,ox:next.i*TILE,oz:next.j*TILE})};
      }
      const at=performance.now(),step=job.gen.next();mapStats.detailWorst=Math.max(mapStats.detailWorst,performance.now()-at);
      if(step.done){
        job.t.done=true;job.t.t=performance.now();const shows=job.seen;job=null;mapStats.detail++;if(shows)redraw();
        if(askedAt&&ready(level)){mapStats.detailMs=performance.now()-askedAt;askedAt=0}
        break;   // one finished tile at a time: its ink reaches the screen before the next is begun
      }
    }
    pumpTimer=setTimeout(pump,0);
  }
  function drawDetail(k,X,Z,whole){
    const now=performance.now();let fading=false,covered=true;
    g.imageSmoothingQuality='medium';
    const box=(x,z,size)=>{const a=Math.round(X(x)),c=Math.round(Z(z));return [a,c,Math.round(X(x+size))-a,Math.round(Z(z+size))-c]};
    const list=cells(level);
    // the level before, where it is still sharp enough to help
    if(under&&under.k>level.k*.45)for(const t of under.tiles.values()){if(!t.done)continue;const r=box(t.x,t.z,TILE/under.k);if(r[0]>g.canvas.width||r[1]>g.canvas.height||r[0]+r[2]<0||r[1]+r[3]<0)continue;g.clearRect(...r);g.drawImage(t.canvas,...r)}
    for(const t of level.tiles.values()){
      if(!t.done)continue;const r=box(t.x,t.z,TILE/level.k);if(r[0]>g.canvas.width||r[1]>g.canvas.height||r[0]+r[2]<0||r[1]+r[3]<0)continue;
      const a=Math.min(1,(now-t.t)/FADE);
      if(a<1){fading=true;g.globalAlpha=a}else g.clearRect(...r);
      g.drawImage(t.canvas,...r);g.globalAlpha=1;
    }
    for(const c of list){const t=level.tiles.get(c.key);if(!t?.done||now-t.t<FADE)covered=false}
    if(covered&&under){free(under);under=null}
    if(fading)redraw();
  }

  /* ---- the names ---- */
  function layLabels(){
    if(!sheet.plan||!sheet.model){labels=null;return}
    sheet.names??=map.labels(sheet.plan,sheet.model);
    const c=labels?.canvas||make(1,1);c.width=canvas.width;c.height=canvas.height;
    const t=c.getContext('2d');t.scale(dpr,dpr);t.textAlign='center';t.textBaseline='middle';t.lineJoin='round';
    const across=view.w/view.s,list=[],compact=view.w<620;
    const font=(size,face,weight=400,italic='')=>italic+weight+' '+size+'px '+face;
    const box=(x,y,w,h)=>[x-w/2-2,y-h/2-1,x+w/2+2,y+h/2+1];
    // words along a line of {x,y,angle}, one letter at a time, each with its own box
    const spread=(text,fontName,size,spacing,at)=>{
      t.font=fontName;const widths=[...text].map(ch=>t.measureText(ch).width),total=widths.reduce((a,v)=>a+v,0)+spacing*(text.length-1),glyphs=[];let u=-total/2;
      [...text].forEach((ch,i)=>{const p=at(u+widths[i]/2,total);u+=widths[i]+spacing;if(p)glyphs.push({ch,...p})});
      return glyphs.length===text.length?{glyphs,font:fontName,size,boxes:glyphs.map(q=>box(q.x,q.y,size*.66,size*.74))}:null;
    };
    for(const n of sheet.names){
      if(across>n.width||n.wider&&across<n.wider)continue;
      if(n.kind==='district'){
        const span=n.span*view.s,[cx,cy]=toScreen(view,n.x,n.z),size=Math.max(compact?10:13,Math.min(compact?17:28,span*.085)),f=font(size,SERIF,700),name=n.text.toUpperCase();
        if(span<name.length*size*.62)continue;
        t.font=f;const plain=t.measureText(name).width,spacing=Math.max(size*.08,Math.min(size*.75,(span*.74-plain)/(name.length-1))),co=Math.cos(n.angle),si=Math.sin(n.angle),half=span/2,bend=n.bend*view.s;
        // it may sit a little above or below its middle, to keep clear of what is there already
        for(const lift of compact?[0,-1.6,1.6]:[0,-1.6,1.6,-3.2,3.2]){
          const got=spread(name,f,size,spacing,u=>{const q=u/half,v=bend*(q*q-1/3)+lift*size,slope=Math.atan(2*bend*q/half);return {x:cx+u*co-v*si,y:cy+u*si+v*co,angle:n.angle+slope}});
          if(got)list.push({...got,style:'district',rank:n.rank,group:n.text});
        }
      }else if(n.kind==='road'){
        const pts=n.line,S=[[0,0,0]];for(let i=2;i<pts.length;i+=2)S.push([pts[i],pts[i+1],0]);S[0]=[pts[0],pts[1],0];
        for(let i=1;i<S.length;i++)S[i][2]=S[i-1][2]+Math.hypot(S[i][0]-S[i-1][0],S[i][1]-S[i-1][1]);
        const long=S[S.length-1][2],size=compact?13:16,f=font(size,HAND),at=d=>{let i=1;while(i<S.length-1&&S[i][2]<d)i++;const a=S[i-1],b=S[i],q=(d-a[2])/(b[2]-a[2]||1);return toScreen(view,a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q)};
        t.font=f;const width=t.measureText(n.text).width/view.s,every=Math.max(width*2.6,640/view.s);let set=0;
        for(let d=width;d<long-width&&set<14;d+=Math.max(width*.3,60/view.s)){
          const [mx,my]=at(d);if(mx<0||my<0||mx>view.w||my>view.h)continue;
          const flip=at(d+width/2)[0]<at(d-width/2)[0]?-1:1;
          const got=spread(n.text,f,size,0,u=>{const d0=d+flip*u/view.s,[x,y]=at(d0),[x1,y1]=at(d0-flip*12),[x2,y2]=at(d0+flip*12);return {x,y,angle:Math.atan2(y2-y1,x2-x1)}});
          if(got){list.push({...got,style:'road',rank:n.rank,group:'road'+Math.floor(d/every)});set++}
        }
      }else{
        const [x,y0]=toScreen(view,n.x,n.z),y=y0+(across>=DETAIL_WIDTH?(n.under||0)*view.s:0);
        if(x<-80||x>view.w+80||y<-40||y>view.h+40)continue;
        const big=n.rank<=1,size=n.kind==='lake'?(compact?17:30):big?(compact?14:19):n.kind==='great'||n.kind==='door'||n.kind==='other'?(compact?13:17):n.kind==='market'?(compact?12:15):(compact?12:14);
        if(n.kind==='lake'){
          for(const k of [1,.75,.6]){
            const px=Math.max(13,size*k),f=font(px,SERIF,400,'italic ');t.font=f;const w=t.measureText(n.text).width,h=px*1.1;
            for(const [dx,dy] of [[0,0],[-w/2,0],[w/2,0],[0,-h*2],[0,h*2],[-w/2,-h*2],[w/2,-h*2],[-w/2,h*2],[w/2,h*2],[0,-h*4],[0,h*4],[w/2,-h*4],[w/2,h*4]]){
              const bx=box(x+dx,y+dy,w,h),[x0,z0]=toWorld(view,bx[0]-4,bx[1]-4),[x1,z1]=toWorld(view,bx[2]+4,bx[3]+4);
              if(onWater(sheet.model.coast,[x0,z0,x1,z1]))list.push({text:n.text,x:x+dx,y:y+dy,font:f,size:px,boxes:[bx],style:n.kind,rank:n.rank,group:n.text});
            }
          }
          continue;
        }
        const f=n.kind==='shop'||n.kind==='trade'||n.kind==='tavern'?font(size,SERIF,n.kind==='tavern'?700:400,n.kind==='tavern'?'':'italic '):font(size+1,HAND);
        t.font=f;const w=t.measureText(n.text).width,h=size*1.1,gap=big?9:7;
        for(const [dx,dy] of [[0,h/2+gap],[0,-h/2-gap],[w/2+gap+3,0],[-w/2-gap-3,0],[0,h/2+gap+11],[w/2+gap+11,0],[-w/2-gap-11,0]])
          list.push({text:n.text,x:x+dx,y:y+dy,font:f,size,boxes:[box(x+dx,y+dy,w,h)],style:n.kind,rank:n.rank,group:n.kind==='trade'?'trade '+n.text:n.text+Math.round(n.x)+','+Math.round(n.z)});
      }
    }
    // the marker, the scale, the buttons and the words about where you are keep their ground
    const reserved=[[0,view.h-48,Math.min(190,view.w*.32),view.h]],r=root.getBoundingClientRect();
    for(const e of [bar,where]){const q=e.getBoundingClientRect();if(q.width)reserved.push([q.left-r.left-6,q.top-r.top-6,q.right-r.left+6,q.bottom-r.top+6])}
    // the title and the compass are painted on the sheet itself, and show while the whole place does
    if(across>=DETAIL_WIDTH)for(const e of sheet.model.extras||[]){const [x,y]=toScreen(view,e.x,e.z),w=e.wide*view.s/2,h=e.wide*e.h/e.w*view.s/2;reserved.push([x-w,y-h,x+w,y+h])}
    if(here){const [x,y]=toScreen(view,...onSheet());reserved.push([x-13,y-13,x+13,y+13])}
    if(!steedMark.hidden){const [x,y]=toScreen(view,steed.x,steed.z);reserved.push([x-34,y-13,x+34,y+28])}
    // one setting a name: the first of its places that is free
    const taken=reserved.slice(),seen=new Set(),set=[];
    for(const l of list){
      if(seen.has(l.group))continue;
      if(!placeLabels([l],{reserved:taken,within:[4,4,view.w-4,view.h-4]}).length)continue;
      seen.add(l.group);taken.push(...l.boxes);set.push(l);
    }
    const paper='rgb(250,241,214)';
    for(const l of set){
      t.font=l.font;t.lineWidth=l.style==='district'?5:3.6;t.strokeStyle=paper;
      t.fillStyle=l.style==='lake'?'rgb(38,58,104)':l.style==='tavern'?'rgb(122,30,24)':l.style==='road'?'rgb(96,40,20)':'rgb('+INK+')';
      if(l.glyphs){
        for(const pass of [0,1])for(const q of l.glyphs){t.save();t.translate(q.x,q.y);t.rotate(q.angle);if(pass)t.fillText(q.ch,0,0);else t.strokeText(q.ch,0,0);t.restore()}
      }else{
        if(l.style!=='lake')t.strokeText(l.text,l.x,l.y);
        t.fillText(l.text,l.x,l.y);
      }
    }
    labels={canvas:c,cx:view.cx,cz:view.cz,k:view.s*dpr,stage:stage(),set:set.map(l=>({text:l.text||l.glyphs.map(q=>q.ch).join(''),boxes:l.boxes,style:l.style}))};
    mapStats.labels=labels.set;
  }

  /* ---- hands ---- */
  const held=new Map();
  const local=e=>{const r=root.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  root.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();root.setPointerCapture(e.pointerId);held.set(e.pointerId,local(e))});
  root.addEventListener('pointermove',e=>{
    const was=held.get(e.pointerId);if(!was)return;const now=local(e);
    if(held.size===1){held.set(e.pointerId,now);pan(was[0]-now[0],was[1]-now[1]);return}
    const other=[...held].find(([id])=>id!==e.pointerId)[1],a=Math.hypot(was[0]-other[0],was[1]-other[1]),b=Math.hypot(now[0]-other[0],now[1]-other[1]);
    held.set(e.pointerId,now);
    view.cx+=(was[0]-now[0])/2/view.s;view.cz+=(was[1]-now[1])/2/view.s;
    if(a>8&&b>8)zoomAt(view,b/a,(now[0]+other[0])/2,(now[1]+other[1])/2,min,max);
    clampView(view,sheet.bounds);moved();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,e=>held.delete(e.pointerId));
  root.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const d=e.deltaY*(e.deltaMode===1?30:e.deltaMode===2?300:1);zoom(Math.exp(-Math.max(-300,Math.min(300,d))*.002),...local(e))},{passive:false});

  here=api.place();resize();locate();
  const watch=setInterval(locate,250);
  let padAt=0;
  return {
    resize,
    focus:()=>root.focus(),
    key(e){
      const is=id=>actionPressed(id,e,'journal'),step=Math.max(60,view.w*.12);
      for(const [id,fn] of [['journalZoomIn',()=>zoom(1.35)],['journalZoomOut',()=>zoom(1/1.35)],['journalFind',find],
        ['journalPrev',()=>pan(-step,0)],['journalNext',()=>pan(step,0)],['journalPanUp',()=>pan(0,-step)],['journalPanDown',()=>pan(0,step)]])
        if(is(id)){fn();return true}
      return false;
    },
    // controller, each frame while the map shows: hit(button) is true on the press; axes are the right stick and the triggers
    pad(hit,axes={}){
      const now=performance.now(),dt=Math.min(.05,padAt?(now-padAt)/1000:.016);padAt=now;
      if(padMatch('journalFind',hit))find();
      const step=view.w*.14;
      if(padMatch('journalPrev',hit))pan(-step,0);if(padMatch('journalNext',hit))pan(step,0);
      if(padMatch('journalPanUp',hit))pan(0,-step);if(padMatch('journalPanDown',hit))pan(0,step);
      if(axes.lx||axes.ly)pan((axes.lx||0)*700*dt,(axes.ly||0)*700*dt);
      const z=(axes.zoomIn||0)-(axes.zoomOut||0);if(z)zoom(Math.exp(z*1.8*dt));
    },
    destroy(){
      dead=true;clearInterval(watch);clearTimeout(settleTimer);cancelAnimationFrame(raf);sheet?.users.delete(changed);
      dropDetail();for(const c of [canvas,labels?.canvas])if(c)c.width=c.height=0;
      labels=null;host.textContent='';
    },
    // for tests
    get state(){return {cx:view.cx,cz:view.cz,s:view.s,w:view.w,h:view.h,min,max,rest,done:!!sheet?.done,detail:close()&&ready(level),busy:close()&&!ready(level),labels:labels?.set||[],bounds:sheet?.bounds,stats:mapStats}},
  };
}
