// The price slates at the stalls and counters and the big price and news boards in the market squares (docs/aritor-trade.md "Playing it"). Where each
// stands, what is drawn on it and what a look from the eye hits are pure functions (node tests them); createSlates() keeps eight slates on the
// nearest keepers and one canvas for all the boards of a kind. The faces take the city's own sign material (id SIGN) with their canvas in place of the
// sign atlas, as the posters do, so nothing new is compiled. What is written comes from trade.js.
//   slateSpots(P) -> [{key,trade,district,x,y,z,yaw,keeper:{x,z},store,stall,room,hours}]   (x,y,z: the foot; the face looks -z turned by yaw)
//   layout(n) -> cells   hitSlate(spot,eye,dir) -> {u,v,t}|null   cellAt(cells,px,py) -> cell|null
//   createSlates({P,materials,scene,document}) -> {pick(me,hour,dt), aim(eye,dir), show(spot,view), flush(), boards(view), news(view), slots, dispose}
import * as THREE from 'three';
import {Kit} from '../../assets/aritor-kit.js';
import {priceSlate,SLATE,PRICE_BOARD,SHIP_BOARD} from '../../assets/aritor-trade.js';
import {GOODS,goodsFor} from './goods.js';
import {SIGN} from '../signs.js';
import {tradeTitle} from './titles.js';
import {storePlan,storeLocal,roomId} from '../stores.js';
import {toWorld} from '../plan.js';
import {chunkAt} from '../config.js';
import {HOURS} from '../events/kit.js';
import {clamp,smoothstep} from '../../lib/math.js';

export const PX={w:512,h:480},BOARD_PX={w:880,h:600},NEWS_PX={w:1040,h:720},REACH=2.6,POOL=8,NEAR=22,KEEP=25,SWAP=3,STAND=0.9;   // (STAND: seconds to set a slate up, or lay it down)
export const keepId=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;

/* ---------- where they stand ---------- */
// into the frame of o={x,z,yaw} (the inverse of plan.js toWorld)
const into=(o,x,z)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-o.x,dz=z-o.z;return [dx*c-dz*s,dx*s+dz*c]};
// the stall a keep spot belongs to
function stallOf(P,q){
  const seen=new Set();
  for(const dx of [-3,3])for(const dz of [-3,3])seen.add(chunkAt(q.x+dx,q.z+dz));
  for(const c of seen)for(const p of P.props[c]||[]){if(p.kind!=='stall'||!p.trade)continue;const [x,z]=toWorld(p,0,0.95);if(Math.hypot(q.x-x,q.z-z)<=0.9)return p}
  return null;
}
// a person standing at p hides part of the slate s from whoever reads it from READ before it: the view narrows from the slate to the eye
export const READ=1.8,BODY=0.25;
export function hides(s,p){const [dx,dz]=into(s,p.x,p.z),d=SLATE.z-0.012-dz;return d>0&&d<READ&&Math.abs(dx)<BODY+SLATE.w/2*(1-d/READ)}
// Where along the counter (local x of frame o, at depth lz): never before the keeper's face at kx, on the side of them farther from where
// people stand to browse or watch, then further along. fits(x,give): give 0 is every rule, higher gives some up (in that order). `stand` are those spots, `also` the places a companion or a passer-by takes
function alongside(o,lz,kx,fx,side,fits,stand,also){
  const nom=s=>{const x=fx+s*0.86;return s*(x-kx)<0.73?kx+s*0.78:x};
  const at=x=>{const [wx,wz]=toWorld(o,x,lz);return {x:wx,z:wz,yaw:o.yaw}};
  const room=s=>{const a=at(nom(s));return stand.reduce((d,p)=>Math.min(d,Math.hypot(p.x-a.x,p.z-a.z)),9)};
  const away=Math.abs(kx-fx)>0.12?-Math.sign(kx-fx):side,first=room(-away)>room(away)+0.05?-away:away;
  let best=null,score=Infinity;
  for(const give of [0,1,2])for(const more of [0,-0.11,0.06,0.12,0.18,0.25,0.32,0.4,0.5,0.6,0.72,0.85,1,1.1,1.25,1.4,1.6,1.8,2,2.2])for(const s of [first,-first]){
    const x=nom(s)+s*more;if(Math.abs(x-kx)<0.73||!fits(x,give))continue;
    const a=at(x),n=stand.filter(p=>hides(a,p)).length*100+also.filter(p=>hides(a,p)).length;
    if(n<score){score=n;best=x}
    if(!n)return best;
  }
  return best;
}
// is (x,z) inside something solid that is not the stall at `own`
function taken(P,x,z,own){
  for(const i of [-3,3])for(const j of [-3,3])for(const q of P.solidsOf?.(chunkAt(x+i,z+j))||[]){
    if(q.off||q.r!==undefined&&Math.hypot(q.x-own.x,q.z-own.z)<0.01)continue;
    if(q.r!==undefined){if(Math.hypot(x-q.x,z-q.z)<q.r)return true;continue}
    const c=Math.cos(q.yaw),n=Math.sin(q.yaw),dx=x-q.x,dz=z-q.z;if(Math.abs(dx*c-dz*n)<q.w/2&&Math.abs(dx*n+dz*c)<q.d/2)return true;
  }
  return false;
}
// the counter or bar this keeper stands behind: others at work in a shop (the oven, the still, a servant with a tray) have no slate
export function counterOf(store,q){
  const [kx,kz]=storeLocal(store,q.x,q.z);
  return storePlan(store).items.find(i=>(i.k==='counter'||i.k==='bar')&&kz>i.z&&Math.hypot(Math.max(0,Math.abs(i.x-kx)-i.w/2),i.z-kz)<1)||null;
}
const HALF=SLATE.w/2;
export function slateSpots(P){
  const out=[],all=P.props.flat().filter(p=>p?.kind==='spot'),looking=all.filter(p=>p.act==='browse'||p.act==='watch');
  for(const q of all){
    if(q.act!=='keep')continue;
    const store=q.store?P.storeAt?.(q.x,q.z):null,stall=store?null:stallOf(P,q),trade=store?.trade||stall?.trade;if(!trade||!goodsFor(trade).length)continue;   // (a barber sells no goods)
    const near=p=>Math.hypot(p.x-q.x,p.z-q.z)<5,stand=looking.filter(near);
    let o,lx,lz,y,room=0;
    if(store){
      const it=counterOf(store,q);if(!it)continue;
      const plan=storePlan(store),[kx]=storeLocal(store,q.x,q.z),front=plan.rooms[0];
      o=store;y=store.floorY;room=roomId(store);
      // before the counter, in the front room, out of every doorway and the ways through the shop, with nothing in front to bump into.
      // Where a full shop has no such place, something may stand before it, and at last its edge may lie along the way in from the door
      lz=it.z-it.d/2-0.09;
      const over=(r,x,g=0)=>x-HALF<r.x1+g&&x+HALF>r.x0-g&&lz-0.08<r.z1+g&&lz+0.08>r.z0-g;
      // (the way along the counter is where the slate belongs)
      const ways=plan.keep.filter(r=>Math.abs(r.z1-(plan.zc-0.36))>1e-6);
      // somewhere before it to stand and read
      const free=(x,z)=>x>front.x0+0.3&&x<front.x1-0.3&&z>front.z0+0.3&&!plan.items.some(i=>i.solid&&Math.abs(x-i.x)<i.w/2+0.36&&Math.abs(z-i.z)<i.d/2+0.36);
      const fits=(x,give)=>[1,0.8,1.2,0.65].some(d=>[0,0.3,-0.3].some(o=>free(x+o,lz-d)))&&x-HALF>=front.x0&&x+HALF<=front.x1&&!plan.doors.some(r=>over(r,x,0.3))
        &&!ways.some(r=>over(r,x)&&!(give>1&&r===plan.keep[0]&&Math.abs(x-plan.doorX)>0.6))
        &&!plan.items.some(i=>i.solid&&i!==it&&over({x0:i.x-i.w/2,x1:i.x+i.w/2,z0:i.z-i.d/2,z1:i.z+i.d/2},x))
        &&(give>0||[0.55,0.85].every(back=>!plan.items.some(i=>i.solid&&i!==it&&Math.abs(x-i.x)<i.w/2+0.32&&Math.abs(lz-back-i.z)<i.d/2+0.32)));
      lx=alongside(o,lz,kx,it.x,-plan.sx,fits,stand,[]);
      lx??=kx+0.86;
    }else{
      const [kx]=into(stall,q.x,q.z);o=stall;y=stall.y;lz=-0.86;
      const fits=x=>Math.abs(x)<=1.7&&[-HALF,-HALF/2,0,HALF/2,HALF].every(d=>!taken(P,...toWorld(stall,x+d,lz),stall));
      // a second customer beside the first (life.js), and whoever strolls up to the middle of the stall
      const also=stand.filter(p=>p.act==='browse').map(p=>{const [x,z]=toWorld(p,0.85,0.15);return {x,z}});
      const [mx,mz]=toWorld(stall,0,-1.35);also.push({x:mx,z:mz});
      lx=alongside(o,lz,kx,0,1,fits,stand,also);
    }
    const [x,z]=toWorld(o,lx,lz);
    out.push({key:keepId(q),trade,district:store?.district||P.districtAt?.(q.x,q.z)||'',x,y,z,yaw:o.yaw,keeper:{x:q.x,z:q.z},store,stall,room});
  }
  return out;
}
// stalls are covered for the night (places.js); shops keep trading
export const shutAt=(spot,hour)=>!spot.store&&hour===HOURS.night;

/* ---------- what is where on the face ---------- */
export const ROW={y:46,h:44},COL={name:[10,204],arrow:232,buy:[256,92],sell:[354,92],have:478};
export function layout(n){
  const cells=[];
  for(let i=0;i<Math.min(n,6);i++)for(const [id,[x,w]] of [['buy',COL.buy],['sell',COL.sell]])cells.push({id:id+':'+i,act:id,row:i,x,y:ROW.y+i*ROW.h+2,w,h:ROW.h-3});
  cells.push({id:'buyCoins',act:'buyCoins',x:10,y:350,w:242,h:45},{id:'buyGem',act:'buyGem',x:260,y:350,w:242,h:45});
  return cells;
}
export const cellAt=(cells,px,py)=>cells.find(c=>px>=c.x&&px<c.x+c.w&&py>=c.y&&py<c.y+c.h)||null;
// which good's line a point of the face is on, or -1
export const rowAt=(n,py)=>{const i=Math.floor((py-ROW.y)/ROW.h);return i>=0&&i<Math.min(n,6)?i:-1};
// eye and dir: [x,y,z], dir a unit vector. Where the look meets the face (canvas pixels), if it does, from the front and within reach
export function hitSlate(s,eye,dir,reach=REACH){
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw),[fx,fz]=toWorld(s,0,SLATE.z-0.012),nx=-n,nz=-c;
  const den=dir[0]*nx+dir[2]*nz;if(den>-0.05)return null;
  const t=((fx-eye[0])*nx+(fz-eye[2])*nz)/den;if(t<0||t>reach)return null;
  // the viewer's right is the slate's own -x
  const u=0.5+((eye[0]+dir[0]*t-fx)*-c+(eye[2]+dir[2]*t-fz)*n)/SLATE.w,v=0.5-(eye[1]+dir[1]*t-s.y-SLATE.y)/SLATE.h;
  return u<0||u>1||v<0||v>1?null:{u,v,px:u*PX.w,py:v*PX.h,t};
}
// the point of the face at a canvas pixel (for tests and pictures)
export function facePoint(s,px,py){const [x,z]=toWorld(s,(0.5-px/PX.w)*SLATE.w,SLATE.z-0.012);return [x,s.y+SLATE.y+(0.5-py/PX.h)*SLATE.h,z]}

/* ---------- the chalk ---------- */
const FONT="'Trebuchet MS','Segoe UI','DejaVu Sans',Verdana,sans-serif";
const CHALK='#f1eee2',DIM='#b4bab4',UP='#ffab70',DOWN='#93dcf2',HOT='#f6dc7a',INK='#1b2124';
function ground(g,w,h,seed){
  g.fillStyle='#222b2e';g.fillRect(0,0,w,h);
  let a=seed*9301+49297;const r=()=>(a=(a*9301+49297)%233280)/233280;
  // what was wiped off, and the dust of it
  for(let i=0;i<70;i++){g.fillStyle=`rgba(220,225,215,${0.012+r()*0.018})`;g.fillRect(r()*w-60,r()*h,40+r()*200,2+r()*10)}
  for(let i=0;i<500;i++){g.fillStyle=`rgba(240,240,230,${0.05+r()*0.12})`;g.fillRect(r()*w,r()*h,1+r(),1+r())}
}
function chalk(g,text,x,y,size,color=CHALK,{align='left',max}={}){
  g.font=`700 ${size}px ${FONT}`;g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
  g.fillText(text,x,y,max);g.globalAlpha=0.35;g.fillText(text,x+0.9,y+0.6,max);g.globalAlpha=1;
}
// where the lines at the foot of a slate go, [height, type size] a line, for one, two or three of them: the longest of each fits the face
const NOTE=[[[443,22]],[[427,22],[459,23]],[[418,21],[441,21],[465,22]]];
const rule=(g,x,y,w,a=0.35)=>{g.fillStyle=`rgba(240,238,226,${a})`;g.fillRect(x,y,w,2);g.fillStyle=`rgba(240,238,226,${a*0.4})`;g.fillRect(x+6,y+2,w*0.6,1)};
// an arrow drawn as a shape: one head for a move, two for a big one, a bar for none (so color is never the only sign)
function arrow(g,x,y,t,s=1){
  g.fillStyle=t>0?UP:t<0?DOWN:DIM;
  if(!t){g.fillRect(x-9*s,y-2*s,18*s,4*s);return}
  const d=t>0?-1:1,head=cy=>{g.beginPath();g.moveTo(x,cy+d*8*s);g.lineTo(x+10*s,cy-d*3*s);g.lineTo(x-10*s,cy-d*3*s);g.closePath();g.fill()};
  if(Math.abs(t)>1){head(y+d*4*s);head(y-d*7*s)}else{head(y+d*3*s);g.fillRect(x-3*s,d<0?y-1*s:y-10*s,6*s,11*s)}
}
// view: {title, rows:[{name,trend?,word?,buy,sell,have}], note:[up to three lines], setil (words), gems, coins:[words of the two changes], refused,
//   hot (a cell id)}. What a row or the note holds is what the reader's merchant rank shows (views.js): nothing is drawn for what is not there
export function drawSlate(g,view){
  const {w,h}=PX;ground(g,w,h,view.title.length+view.rows.length);
  const box=c=>{const hot=view.hot===c.id;if(hot){g.fillStyle=HOT;g.fillRect(c.x,c.y,c.w,c.h)}else{g.strokeStyle='rgba(240,238,226,0.45)';g.lineWidth=2;g.strokeRect(c.x+1,c.y+2,c.w-2,c.h-4)}return hot?INK:null};
  chalk(g,view.title,COL.name[0],23,30,CHALK,{max:COL.name[1]+40});
  for(const [word,x] of [['BUY',COL.buy[0]+COL.buy[1]/2],['SELL',COL.sell[0]+COL.sell[1]/2],['HAVE',COL.have]])chalk(g,word,x,27,19,DIM,{align:'center'});
  rule(g,8,43,w-16,0.55);
  const cells=layout(view.rows.length);
  view.rows.slice(0,6).forEach((r,i)=>{
    const y=ROW.y+i*ROW.h+ROW.h/2;if(i)rule(g,10,ROW.y+i*ROW.h,w-20,0.12);
    // the word for dear or cheap stands under the name, and the name moves up to make room
    if(r.word){chalk(g,r.name,COL.name[0],y-8,23,CHALK,{max:COL.name[1]});chalk(g,r.word,COL.name[0],y+13,17,r.word==='dear'?UP:r.word==='cheap'?DOWN:DIM)}
    else chalk(g,r.name,COL.name[0],y,25,CHALK,{max:COL.name[1]});
    if(r.trend!==undefined)arrow(g,COL.arrow,y,r.trend);
    for(const c of cells)if(c.row===i){const ink=view.refused?null:box(c);chalk(g,String(r[c.act]),c.x+c.w/2,y+1,26,ink||(c.act==='sell'?DIM:CHALK),{align:'center',max:c.w-8})}
    chalk(g,r.have?String(r.have):'-',COL.have,y+1,24,r.have?CHALK:DIM,{align:'center'});
  });
  rule(g,8,313,w-16,0.55);
  chalk(g,'Purse: '+view.setil,12,332,23,CHALK,{max:330});chalk(g,'Gems: '+view.gems,w-12,332,23,CHALK,{align:'right',max:150});
  for(const c of cells)if(c.row===undefined){const ink=view.refused?null:box(c);chalk(g,view.coins[c.id==='buyCoins'?0:1],c.x+c.w/2,c.y+c.h/2+1,23,ink||CHALK,{align:'center',max:c.w-14})}
  rule(g,8,402,w-16,0.55);
  // what the thing is comes first; what is coming (the last line, when there is more than one) is in the other chalk
  const note=(view.note||[]).slice(0,NOTE.length);
  note.forEach((t,i)=>{const [y,size]=NOTE[note.length-1][i];chalk(g,t,w/2,y,size,i&&i===note.length-1?HOT:CHALK,{align:'center',max:w-24})});
  if(view.refused){g.save();g.fillStyle='rgba(20,24,26,0.6)';g.fillRect(0,46,w,h-46);g.translate(w/2,214);g.rotate(-0.12);
    g.strokeStyle=UP;g.lineWidth=5;g.strokeRect(-200,-48,400,96);chalk(g,'Not to you.',0,4,62,CHALK,{align:'center',max:370});g.restore()}
}
// word wrap to lines no wider than w
function wrap(g,text,w){const out=[];let line='';for(const word of String(text).split(' ')){const next=line?line+' '+word:word;if(line&&g.measureText(next).width>w){out.push(line);line=word}else line=next}if(line)out.push(line);return out}
// the frame, title and date every big board starts with
function heading(g,w,h,title,date){
  ground(g,w,h,date.length);
  g.strokeStyle='rgba(240,238,226,0.4)';g.lineWidth=3;g.strokeRect(10,10,w-20,h-20);
  chalk(g,title,w/2,56,58,CHALK,{align:'center',max:w-60});chalk(g,date,w/2,110,32,HOT,{align:'center',max:w-60});rule(g,30,138,w-60,0.6);
}
// view: {date, list:[{name,price}]} for a newcomer, or {date, up:[{name,pct}], down:[...]}
export function drawBoard(g,view){
  const {w,h}=BOARD_PX;heading(g,w,h,'Prices in Aritor',view.date);
  if(view.list){
    const half=Math.ceil(view.list.length/2);
    view.list.forEach((q,i)=>{const x=44+Math.floor(i/half)*(w/2-30),y=196+(i%half)*92;
      g.font=`700 36px ${FONT}`;const room=w/2-66-g.measureText(q.price).width-26;
      chalk(g,q.name,x,y,36,CHALK,{max:room});chalk(g,q.price,x+w/2-70,y,36,HOT,{align:'right'});rule(g,x,y+44,w/2-70,0.14)});
    chalk(g,'What the city is paying today.',w/2,h-44,28,DIM,{align:'center'});
    return;
  }
  for(const [i,[head,list,dir,color]] of [['Dear',view.up,1,UP],['Cheap',view.down,-1,DOWN]].entries()){
    const x=40+i*(w/2-20);chalk(g,head,x+4,178,40,color);
    if(!list.length)chalk(g,'nothing much',x+4,236,30,DIM);
    list.slice(0,7).forEach((q,j)=>{const y=236+j*52;   // no arrows: these stand against the usual price, not against last week's
      // the name gets what the percentage leaves, less a clear gap
      const pct=(dir>0?'+':'-')+q.pct+'%';g.font=`700 32px ${FONT}`;
      chalk(g,q.name,x+4,y,32,CHALK,{max:w/2-70-4-24-g.measureText(pct).width});chalk(g,pct,x+w/2-70,y,32,color,{align:'right'});
      rule(g,x,y+26,w/2-70,0.1)});
  }
}

// the news board's measures: a few stories in one column, large and airy, each as tall as what it holds
const NEWS={top:152,foot:66,x:44,head:36,text:30,line:28,row:{head:46,text:39,line:36},after:14};
// the forecast lines of a story run side by side, as many to a row as fit
function forecastRows(g,lines,w){
  const rows=[];let row=[],used=0;
  for(const l of lines){const t=g.measureText(l).width+52;if(row.length&&used+t>w){rows.push(row);row=[];used=0}row.push({text:l,x:used});used+=t}
  if(row.length)rows.push(row);
  return rows;
}
// where each story goes, in the order given, one under the other with the room left over shared between them; where they will not all fit at
// full size the type comes down a little. view: {date, hint, stories:[{mark:'news'|'rumor',source,head,text,lines}]} ->
// [{story,x,y,w,size,tall,head,text,rows}] (head and text wrapped; rows: the forecast lines, [{text,x}] a row)
export function newsLayout(g,view){
  const {w,h}=NEWS_PX,wide=w-NEWS.x*2,most=h-NEWS.foot-NEWS.top;
  let out=[],total=0;
  for(const size of [1,0.9,0.82,0.74,0.66]){
    out=view.stories.map(story=>{
      g.font=`700 ${Math.round(NEWS.head*size)}px ${FONT}`;const head=wrap(g,story.head,wide*0.6);
      g.font=`700 ${Math.round(NEWS.text*size)}px ${FONT}`;const text=wrap(g,story.text,wide);
      g.font=`700 ${Math.round(NEWS.line*size)}px ${FONT}`;const rows=forecastRows(g,story.lines,wide);
      return {story,x:NEWS.x,y:0,w:wide,size,head,text,rows,tall:(head.length*NEWS.row.head+text.length*NEWS.row.text+rows.length*NEWS.row.line+NEWS.after)*size};
    });
    total=out.reduce((n,q)=>n+q.tall,0);
    if(total<=most)break;
  }
  const gap=Math.min(48,Math.max(0,most-total)/Math.max(1,out.length));
  let y=NEWS.top+gap/2;for(const q of out){q.y=y;y+=q.tall+gap}
  return out;
}
export function drawNews(g,view){
  const {w,h}=NEWS_PX;heading(g,w,h,'News of the Day',view.date);
  for(const q of newsLayout(g,view)){
    const rumor=q.story.mark==='rumor',k=q.size,px=n=>Math.round(n*k);let y=q.y+NEWS.row.head*k/2;
    // what it is, in words, and who says so, across from its name
    chalk(g,(rumor?'RUMOR':'NEWS')+', from '+q.story.source,q.x+q.w,y+2,px(23),rumor?HOT:DIM,{align:'right',max:q.w*0.38});
    for(const t of q.head){chalk(g,t,q.x,y,px(NEWS.head),CHALK,{max:q.w*0.6});y+=NEWS.row.head*k}
    for(const t of q.text){chalk(g,t,q.x,y-2,px(NEWS.text),CHALK,{max:q.w});y+=NEWS.row.text*k}
    for(const row of q.rows){for(const c of row){g.fillStyle=DOWN;g.fillRect(q.x+c.x+3,y-4,8,7);chalk(g,c.text,q.x+c.x+20,y,px(NEWS.line),DOWN,{max:q.w-c.x-20})}y+=NEWS.row.line*k}
    rule(g,q.x,q.y+q.tall-4,q.w,0.16);
  }
  if(view.hint)chalk(g,view.hint,w/2,h-40,25,view.hint.startsWith('In brackets')?DIM:HOT,{align:'center',max:w-60});
}

/* ---------- the pool and the boards ---------- */
export function createSlates({P,materials,scene,document:doc=globalThis.document}){
  const spots=slateSpots(P),own=[],base=materials.solid;
  const surface=(cw,ch)=>{const canvas=doc.createElement('canvas');canvas.width=cw;canvas.height=ch;
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=8;
    // the same program and every uniform shared but the one texture
    const mat=new THREE.ShaderMaterial({glslVersion:base.glslVersion,vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,defines:{...base.defines},side:base.side,uniforms:{...base.uniforms,uSign:{value:tex}}});
    own.push(tex,mat);return {canvas,tex,mat}};
  // a blank face looking -z, u running from +x so that it is never mirrored
  const face=(k,w,h,y,z,ao=1)=>{k.mat(SIGN,{color:[0.05,0.06,0.07],y:0,seed:0.4,ao});k.quad([w/2,y-h/2,z],[-w/2,y-h/2,z],[-w/2,y+h/2,z],[w/2,y+h/2,z],{uv:[[0,0],[1,0],[1,1],[0,1]]})};
  const geos=new Map(),geo=(key,make)=>{let g=geos.get(key);if(!g){geos.set(key,g=make());own.push(g)}return g};
  const mesh=(g,m,name)=>{const o=new THREE.Mesh(g,m);o.name=name;o.matrixAutoUpdate=false;o.visible=false;scene?.add(o);return o};
  const place=(o,s)=>{o.position.set(s.x,s.y,s.z);o.rotation.y=s.yaw;o.updateMatrix();o.matrixWorldNeedsUpdate=true};
  const slots=Array.from({length:POOL},()=>{const t=surface(PX.w,PX.h);return {...t,spot:null,view:null,sig:'',dirty:false,drawn:false,frame:null,face:null,up:0,going:false}});
  // how far a slate stands up: a keeper sets it out, and at night lays it down behind it and takes it in
  function stand(slot){for(const o of [slot.frame,slot.face]){place(o,slot.spot);const a=(1-slot.up)*1.45;if(!a)continue;o.rotation.set(a,slot.spot.yaw,0,'YXZ');o.position.y-=0.22*smoothstep(0.35,0,slot.up);o.updateMatrix()}}
  function assign(slot,s){
    slot.spot=s;slot.up=0;slot.going=false;slot.view=null;slot.sig='';slot.dirty=slot.drawn=false;
    if(!s){if(slot.frame)slot.frame.visible=slot.face.visible=false;return}
    const f=geo('f'+s.room,()=>priceSlate({room:s.room})),q=geo('q'+s.room,()=>{const k=new Kit();face(k,SLATE.w-0.04,SLATE.h-0.04,SLATE.y,SLATE.z,s.room?2*s.room+0.95:1);return k.build()});
    if(!slot.frame){slot.frame=mesh(f,base,'slate');slot.face=mesh(q,slot.mat,'slate-face')}
    slot.frame.geometry=f;slot.face.geometry=q;slot.frame.visible=slot.face.visible=false;
  }
  // the slates go to the nearest keepers who are trading; one holds its place until it is well out of range or another is much nearer
  function pick(me,hour){
    const far=s=>Math.hypot(s.x-me.x,s.z-me.z);
    for(const slot of slots)if(slot.spot){slot.going=shutAt(slot.spot,hour);if(far(slot.spot)>KEEP)assign(slot,null)}
    const held=new Set(slots.map(q=>q.spot));
    const want=spots.filter(s=>!held.has(s)&&!shutAt(s,hour)&&far(s)<=NEAR).sort((a,b)=>far(a)-far(b));
    for(const s of want){
      let slot=slots.find(q=>!q.spot);
      if(!slot){slot=slots.reduce((a,b)=>far(a.spot)>far(b.spot)?a:b);if(far(slot.spot)<far(s)+SWAP)break}
      assign(slot,s);
    }
  }
  function tick(dt){for(const slot of slots){if(!slot.spot)continue;if(slot.going&&!slot.up){assign(slot,null);continue}if(!slot.drawn)continue;const up=clamp(slot.up+(slot.going?-dt:dt)/STAND,0,1);if(up!==slot.up){slot.up=up;stand(slot)}}}
  // the nearest slate the look meets: {slot, spot, cell, row}
  function aim(eye,dir){
    let best=null;
    for(const slot of slots){if(!slot.spot||!slot.view||slot.going)continue;const q=hitSlate(slot.spot,eye,dir);if(q&&(!best||q.t<best.t))best={slot,spot:slot.spot,t:q.t,cell:cellAt(layout(slot.view.rows.length),q.px,q.py),row:rowAt(slot.view.rows.length,q.py)}}
    return best;
  }
  function show(slot,view){const sig=JSON.stringify(view);if(sig===slot.sig)return;slot.sig=sig;slot.view=view;slot.dirty=true}

  // the big boards: one canvas and one mesh for every market's board of a kind
  function wall(list,size,px,draw,name){
    if(!(list||[]).length)return null;
    const t=surface(px.w,px.h),k=new Kit();
    for(const b of list){k.push({x:b.x,y:b.y,z:b.z,yaw:b.yaw});face(k,size.w,size.h,size.y,size.z);k.pop()}
    const o=mesh(geo(name,()=>k.build()),t.mat,name);o.frustumCulled=false;
    return {...t,draw,mesh:o,view:null,dirty:false};
  }
  const prices=wall(P.priceBoards,PRICE_BOARD,BOARD_PX,drawBoard,'price-boards'),news=wall(P.shipBoards,SHIP_BOARD,NEWS_PX,drawNews,'news-boards');
  const walls=[prices,news].filter(Boolean),write=(b,view)=>{if(b){b.view=view;b.dirty=true}};
  const paint=(t,fn)=>{try{fn(t.canvas.getContext('2d'));t.tex.needsUpdate=true}catch(e){console.warn('A price slate could not be drawn:',e?.message||e)}};
  // at most one canvas a call; `first` (the one looked at) goes before the others
  function flush(first=null){
    const slot=first?.dirty?first:slots.find(q=>q.dirty);
    if(slot){slot.dirty=false;paint(slot,g=>drawSlate(g,slot.view));slot.drawn=true;stand(slot);slot.frame.visible=slot.face.visible=true;return slot}
    const b=walls.find(b=>b.dirty);
    if(b){b.dirty=false;paint(b,g=>b.draw(g,b.view));b.mesh.visible=true;return b}
    return null;
  }
  return {spots,slots,pick,tick,aim,show,flush,boardMesh:()=>prices?.mesh||null,newsMesh:()=>news?.mesh||null,
    boards:view=>write(prices,view),news:view=>write(news,view),
    dispose(){for(const slot of slots){slot.frame?.removeFromParent();slot.face?.removeFromParent()}for(const b of walls)b.mesh.removeFromParent();for(const o of own)o.dispose()}};
}
