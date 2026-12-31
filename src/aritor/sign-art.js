// The pictures on Aritor's signs. Many here cannot read, so every trade, public house, god, quarter and street has one picture of its own, and it
// is the same wherever that thing is named (signs.js says which is whose). All are painted at load in a sign painter's plain way: few
// colors, a dark line round every shape, nothing quite straight. Drawn in a square 100 across with its middle at 0,0 and y downward.
//   paintSymbol(g,name,x,y,size,{R,carved})     carved: only the cut lines and hollows, for letters and pictures in stone
//   SYMBOLS: every name
// A new picture: one row in the table below and, for people giving directions to speak of it ("a pretzel"), one in TOLD in signs.js.
import {write} from './sign-hand.js';

const dk='#24160b',red='#9c2a18',blue='#2a5a92',green='#3c6b2c',wood='#7d4d20',iron='#595b62',gold='#cf9526',cream='#f3ead0',pale='#a9bdc9',stone='#a79c88',purple='#6a3f86',straw='#d8b45c',skin='#c08a58',pink='#c9607e',clay='#b0562a',black='#1d1a1c',ember='#d9481c';
export const INK={dk,red,blue,green,wood,iron,gold,cream,pale,stone,purple,straw,skin,pink,clay,black,ember};
const TAU=Math.PI*2;

// the painter's strokes: every edge wavers a little and is gone round once with a dark brush
function pen(g,R,carved){
  const tone=carved?c=>{const n=parseInt(c.slice(1),16),l=(0.3*(n>>16)+0.6*(n>>8&255)+0.1*(n&255))/255;return `rgba(58,46,32,${(0.78-l*0.72).toFixed(2)})`}:c=>c,edge=carved?'rgba(46,36,24,0.95)':dk;
  const j=a=>(R()-0.5)*a;
  // a straight edge in pieces, each a little off
  const wander=(pts,shut)=>{const out=[],n=pts.length;for(let i=0;i<(shut?n:n-1);i++){const a=pts[i],b=pts[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.round(l/9));for(let q=0;q<k;q++){const t=q/k,e=q?1.1:0.7;out.push([a[0]+(b[0]-a[0])*t+j(e),a[1]+(b[1]-a[1])*t+j(e)])}}if(!shut)out.push(pts[n-1]);return out};
  const trace=(pts,shut)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(shut)g.closePath()};
  // a filled shape: the paint, a lighter streak where the brush was full, a darker one low down, then the line round it
  const body=(c,pts,o)=>{
    trace(pts,true);g.fillStyle=tone(c);g.fill();
    if(!carved){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const w=x1-x0,h=y1-y0;
      if(w>7&&h>7){g.save();g.clip();g.lineCap='round';const n=Math.min(7,2+w*h/260|0);for(let i=0;i<n;i++){const t=(i+R())/n,y=y0+h*t;g.strokeStyle=t<0.45?'rgba(255,246,214,0.17)':'rgba(24,12,4,0.17)';g.lineWidth=Math.max(1.2,h/n*0.6);g.beginPath();g.moveTo(x0+w*R()*0.3,y+j(2));g.lineTo(x1-w*R()*0.3,y+j(3));g.stroke()}g.restore()}}
    const o_=o??2.4;if(o_){trace(pts,true);g.strokeStyle=edge;g.lineWidth=o_*(0.9+R()*0.25);g.stroke()}};
  const fill=(c,pts,o)=>body(c,wander(pts,true),o);
  const dot=(c,a,b,rx,ry=rx,rot=0,o)=>{const n=Math.max(8,Math.min(26,6+Math.max(rx,ry)|0)),p=R()*9,e=Math.min(0.9,Math.max(rx,ry)*0.05),cs=Math.cos(rot),sn=Math.sin(rot);
    body(c,Array.from({length:n},(_,i)=>{const t=i/n*TAU,q=1+Math.sin(t*2+p)*0.02,x=Math.cos(t)*rx*q+j(e),y=Math.sin(t)*ry*q+j(e);return [a+x*cs-y*sn,b+x*sn+y*cs]}),o??(Math.max(rx,ry)<3.2?0:2.2))};
  // a bar or a cord: dark, then its color inside; a thin one is only itself
  const run=(c,w,pts)=>{g.lineCap=g.lineJoin='round';if(w>=4&&c!==dk){trace(pts);g.strokeStyle=edge;g.lineWidth=w+3.6;g.stroke()}trace(pts);g.strokeStyle=tone(c);g.lineWidth=w*(0.94+R()*0.12);g.stroke();
    if(w>=5&&!carved){g.save();g.translate(-w*0.14,-w*0.16);trace(pts);g.strokeStyle='rgba(255,246,214,0.22)';g.lineWidth=w*0.26;g.stroke();g.restore()}};
  const line=(c,w,pts)=>run(c,w,wander(pts,false));
  const arc=(c,w,a,b,r,a0=0,a1=TAU,ry=r)=>{const n=Math.max(6,Math.ceil(Math.abs(a1-a0)*Math.max(r,ry)/6)+4);run(c,w,Array.from({length:n+1},(_,i)=>{const t=a0+(a1-a0)*i/n;return [a+Math.cos(t)*r+j(0.7),b+Math.sin(t)*ry+j(0.7)]}))};
  const word=(t,x,y,w,h,c)=>write(g,t,x,y,w,h,{color:tone(c),R,heavy:1.15});
  const eight=c=>{arc(c,4,0,-5,5.4);arc(c,4,0,6.5,6.6)};
  const rays=(c,w,a,b,r0,r1,n,from=0,to=null)=>{for(let i=0;i<n;i++){const t=to===null?from+i/n*TAU:from+(to-from)*i/(n-1);line(c,w,[[a+Math.cos(t)*r0,b+Math.sin(t)*r0],[a+Math.cos(t)*r1,b+Math.sin(t)*r1]])}};
  // blades and flames, by their outline
  const flame=(a,b,s,c=ember,c2=gold)=>{const q=P=>P.map(([x,y])=>[a+x*s,b+y*s]);fill(c,q([[0,-30],[7,-14],[16,-20],[17,2],[11,16],[0,20],[-11,16],[-17,2],[-13,-10],[-6,-6]]));fill(c2,q([[1,-10],[8,4],[5,14],[-5,14],[-8,4]]),1.4)};
  const sword=(x0,y0,x1,y1,c=pale)=>{const l=Math.hypot(x1-x0,y1-y0),u=(x1-x0)/l,v=(y1-y0)/l,at=(t,s)=>[x0+u*t-v*s,y0+v*t+u*s];fill(c,[at(l*0.26,-3.4),at(l*0.9,-3),at(l,0),at(l*0.9,3),at(l*0.26,3.4)]);line(wood,4.5,[at(0,0),at(l*0.24,0)]);line(gold,4.5,[at(l*0.25,-9),at(l*0.25,9)]);dot(gold,...at(-1,0),3.4)};
  const awning=()=>{for(let i=0;i<7;i++){const a=-42+i*12;fill(i&1?cream:red,[[a+2,-40],[a+12,-40],[a+12,-24],[a+6,-17],[a,-24]],1.8)}};
  return {fill,line,dot,arc,word,eight,rays,flame,sword,awning};
}

const pictures=({fill,line,dot,arc,word,eight,rays,flame,sword,awning})=>{const T={
  /* ---- the taverns ---- */
  horn(){line(wood,13,[[-24,14],[-6,18],[12,8],[22,-14]]);line(wood,7,[[-24,14],[-30,8]]);dot(gold,23,-16,11,6,-0.4);for(let i=0;i<5;i++)line(dk,3,[[-26+i*8,30],[-26+i*8,24]])},
  spear(){line(wood,5,[[-28,28],[20,-20]]);fill(iron,[[16,-24],[31,-31],[24,-16]]);dot(green,-4,8,15,11);dot(green,-18,-2,8,7);dot(dk,-21,-4,2);line(green,4,[[-8,16],[-10,28]]);line(green,4,[[5,14],[9,27]]);line(green,5,[[8,6],[24,12],[30,4]])},
  shield(){fill(red,[[-22,-24],[22,-24],[20,6],[0,30],[-20,6]]);line(gold,4,[[-22,-24],[22,-24],[20,6],[0,30],[-20,6],[-22,-24]]);dot(dk,7,-4,7,5,0.5);line(dk,2,[[7,-4],[17,-12]])},
  boot(){fill(wood,[[-14,-28],[8,-28],[7,2],[24,10],[29,18],[28,23],[-17,23],[-15,4]]);fill(dk,[[-18,22],[29,22],[29,28],[2,28],[-1,24],[-5,24],[-6,28],[-18,28]]);line(straw,5,[[-14,-25],[8,-25]]);for(const b of [-15,-7,1])line(cream,2.2,[[-1,b],[8,b+3]])},
  oar(){line(wood,7,[[-24,-26],[12,10]]);dot(wood,19,18,9,17,-0.79);for(const [a,b] of [[-12,22],[24,-10],[-26,8],[6,-24]])fill(cream,[[a,b-6],[a+5,b],[a,b+6],[a-5,b]])},
  wave(){for(let i=0;i<3;i++){arc(blue,6,-20,8+i*10,13,3.4,6);arc(blue,6,6,8+i*10,13,3.4,6)}dot(dk,4,-10,16,10,-0.2);dot(dk,18,-20,7);dot(cream,20,-22,2)},
  net(){for(let i=-24;i<=24;i+=12){line(dk,2.5,[[i-12,-28],[i+12,28]]);line(dk,2.5,[[i+12,-28],[i-12,28]])}dot(blue,0,0,13,7);fill(blue,[[11,0],[22,-7],[22,7]])},
  anchor(){const q=P=>P.map(([x,y])=>[x*0.42-y*0.9+2,x*0.9+y*0.42+4]);line(iron,7,q([[0,-22],[0,26]]));line(iron,6,q([[-14,-12],[14,-12]]));dot(iron,...q([[0,-28]])[0],7);dot(straw,...q([[0,-28]])[0],3);line(iron,7,q([[-24,12],[-14,23],[0,27],[14,23],[24,12]]));fill(iron,q([[-28,14],[-20,7],[-18,18]]));fill(iron,q([[28,14],[20,7],[18,18]]));line(blue,4,[[-34,34],[-20,30],[-6,34],[8,30],[22,34],[34,30]])},
  pearl(){fill(pink,[[-32,-2],[-28,-18],[-16,-29],[0,-33],[16,-29],[28,-18],[32,-2],[0,8]]);for(const a of [-20,-7,7,20])line(clay,2.2,[[a*0.35,4],[a,-25+Math.abs(a)*0.35]]);fill(cream,[[-32,2],[0,-4],[32,2],[24,20],[8,29],[-8,29],[-24,20]]);dot('#ffffff',0,7,11,11);dot(pale,3,10,6,5,0,0);dot('#ffffff',-3,4,3.4)},
  book(){fill(red,[[-30,-12],[0,-4],[30,-12],[30,18],[0,28],[-30,18]]);fill(cream,[[-26,-18],[0,-8],[0,22],[-26,14]]);fill(cream,[[26,-18],[0,-8],[0,22],[26,14]]);for(let i=0;i<4;i++){line(dk,1.5,[[-21,-9+i*6],[-5,-3+i*6]]);line(dk,1.5,[[21,-9+i*6],[5,-3+i*6]])}},
  quill(){dot(dk,-10,16,15,13);fill(iron,[[-18,6],[-2,6],[-4,0],[-16,0]]);dot(cream,14,-12,8,22,0.7);line(wood,3,[[-8,6],[26,-28]])},
  anvil(){fill(iron,[[-26,-8],[24,-8],[24,2],[10,4],[8,14],[18,24],[-18,24],[-8,14],[-10,4],[-30,-2]]);dot(gold,12,-20,7,9);line(cream,2,[[-22,-5],[20,-5]])},
  hammer(){dot(gold,4,14,26,14);for(let i=-1;i<2;i++)line(wood,3,[[i*11-4,6],[i*11+4,16]]);line(wood,6,[[-22,6],[10,-20]]);fill(iron,[[1,-30],[24,-8],[16,0],[-7,-22]])},
  cup(){fill(gold,[[-20,-22],[20,-22],[13,4],[3,10],[3,20],[15,26],[-15,26],[-3,20],[-3,10],[-13,4]]);line(cream,3,[[-13,-18],[-9,-2]]);dot(red,0,-22,19,4)},
  flat(){fill(wood,[[-22,4],[-4,-10],[18,-6],[26,10],[6,18],[-18,16]]);line(dk,3,[[-4,-10],[-10,-22],[2,-18]]);line(dk,2,[[-12,4],[-6,10]]);dot(dk,16,26,5,3)},
  step(){fill(iron,[[-30,26],[-30,12],[-10,12],[-12,-4],[10,-2],[8,-20],[30,-18],[30,26]]);line(cream,3,[[-30,12],[-10,12]]);line(cream,3,[[-12,-4],[10,-2]]);line(cream,3,[[8,-20],[30,-18]])},
  heart(){dot(red,-10,-8,13);dot(red,10,-8,13);fill(red,[[-22,-3],[22,-3],[0,26]]);dot(cream,-12,-13,4)},
  gobum(){dot(blue,0,6,22,19);dot(blue,-14,-14,8);dot(blue,14,-14,8);dot(cream,-8,0,6);dot(cream,8,0,6);dot(dk,-7,1,3);dot(dk,9,1,3);arc(dk,3,0,8,9,0.3,2.8);dot(blue,-18,24,8,5);dot(blue,18,24,8,5)},
  bruskav(){dot(wood,4,10,26,15);dot(wood,-22,12,11,10);arc(cream,4,-24,0,9,1.8,4.2);arc(dk,2,-25,11,4,0.2,2.9);for(const a of [-6,8,20])line(dk,5,[[a,22],[a,27]]);word('z z',8,-14,24,13,cream)},
  purse(){dot(wood,0,9,23,20);fill(wood,[[-11,-8],[-17,-24],[0,-17],[17,-24],[11,-8]]);line(gold,4,[[-13,-9],[13,-9]]);dot(gold,0,10,8);dot(dk,-20,-6,8,5);dot(cream,-23,-7,2)},
  bough(){line(wood,7,[[-30,16],[-4,2],[28,-14]]);for(const [a,b] of [[-14,-4],[6,-18],[10,8],[24,2],[-24,6]]){for(let i=0;i<5;i++)dot('#c4527a',a+Math.cos(i*1.26)*6,b+Math.sin(i*1.26)*6,4.5);dot(gold,a,b,3)}},
  moon(){dot(blue,0,0,33);dot(cream,0,0,22);dot(blue,11,-6,17);dot(cream,-14,-4,2.5);arc(dk,2.5,-12,-5,5,0.2,2.9)},
  wheel(){arc(wood,8,0,0,26);for(let i=0;i<8;i++){const a=i*0.785;line(wood,4,[[0,0],[Math.cos(a)*24,Math.sin(a)*24]])}dot(iron,0,0,7);arc(iron,2,0,0,31)},
  barrel(){dot(wood,0,0,23,30);for(const b of [-17,0,17])line(iron,4,[[-21,b],[21,b]]);word('XII',0,-6,26,16,cream)},
  tree(){line(wood,9,[[0,28],[0,0]]);dot(green,0,-12,22,18);dot(green,-17,0,13);dot(green,17,0,13);for(const [a,b] of [[-10,-16],[8,-20],[14,-4],[-18,2],[0,-4]])dot(gold,a,b,3.5)},
  well(){fill(iron,[[-26,6],[26,6],[22,26],[-22,26]]);dot(blue,0,6,26,8);arc(cream,2,0,6,16,0,3.1);line(wood,4,[[-22,6],[-22,-18]]);line(wood,4,[[22,6],[22,-18]]);fill(red,[[-30,-16],[0,-32],[30,-16]])},
  eclipse(){dot(dk,0,0,32);for(let i=0;i<14;i++){const a=i*0.449;line(gold,3,[[Math.cos(a)*17,Math.sin(a)*17],[Math.cos(a)*29,Math.sin(a)*29]])}dot(gold,0,0,19);dot(dk,2,-1,17)},
  stairs(){for(let i=0;i<7;i++)fill(i&1?wood:iron,[[-28+i*8,26],[-28+i*8,20-i*7],[-20+i*8,20-i*7],[-20+i*8,26]])},
  fire(){fill(iron,[[-30,28],[-30,-20],[30,-20],[30,28],[20,28],[20,-8],[-20,-8],[-20,28]]);fill(red,[[-16,24],[-10,2],[-4,10],[2,-6],[8,10],[13,4],[16,24]]);fill(gold,[[-8,24],[-2,10],[2,16],[6,8],[10,24]]);line(wood,6,[[-17,26],[17,26]])},
  bridge(){for(const b of [-10,18]){line(wood,7,[[-32,b],[32,b]]);for(const a of [-16,16])arc(wood,5,a,b+12,11,3.3,6.1)}line(blue,3,[[-24,4],[24,4]])},
  kettle(){dot('#a8521c',0,6,22,18);fill('#a8521c',[[-16,-6],[16,-6],[10,-14],[-10,-14]]);dot(dk,0,-17,4);line('#a8521c',7,[[18,4],[32,-10]]);arc(dk,4,0,-6,20,3.5,5.9);dot('#e8a060',-9,0,5,7)},
  table(){fill(wood,[[-32,-4],[32,-4],[28,6],[-28,6]]);for(const a of [-22,22])line(wood,5,[[a,6],[a,26]]);for(const a of [-16,0,16])fill(gold,[[a-4,-18],[a+4,-18],[a+4,-5],[a-4,-5]])},
  goose(){dot(cream,2,10,21,13,-0.2);line(cream,8,[[-10,4],[-18,-10],[-12,-22]]);dot(cream,-12,-22,7);fill(gold,[[-18,-24],[-31,-19],[-17,-18]]);dot(dk,-12,-24,1.8);line(gold,4,[[-2,21],[-8,30]]);line(gold,4,[[9,20],[18,25],[24,18]]);fill(cream,[[8,2],[30,-12],[22,10]])},
  sail(){line(wood,4,[[-4,-30],[-4,16]]);fill(cream,[[-1,-28],[26,10],[-1,10]]);fill(cream,[[-7,-20],[-26,10],[-7,10]]);fill(red,[[4,-8],[13,-5],[11,4],[2,2]]);fill(wood,[[-30,14],[30,14],[18,28],[-20,28]])},
  lamp(){fill(gold,[[-18,-14],[0,-30],[18,-14]]);fill(red,[[-13,-12],[13,-12],[13,18],[-13,18]]);dot('#ffb060',0,4,6,10);for(const a of [-13,0,13])line(gold,3,[[a,-12],[a,18]]);line(gold,7,[[-17,21],[17,21]])},
  sun(){for(let i=0;i<8;i++){const a=i*0.785;line(gold,7,[[Math.cos(a)*20,Math.sin(a)*20],[Math.cos(a)*32,Math.sin(a)*32]])}dot(gold,0,0,18);eight(dk)},
  mast(){line(wood,6,[[-14,24],[10,-30]]);line(wood,3,[[-12,-16],[20,-2]]);fill(cream,[[-10,-14],[18,-2],[8,14],[-16,2]]);for(const b of [24,30])line(blue,4,[[-28,b],[-10,b-4],[10,b],[28,b-4]])},
  /* ---- the trades ---- */
  baker(){const P=[[-6,30],[-24,12],[-34,-8],[-28,-26],[-12,-28],[0,-12],[14,8],[26,24]],q=P.map(([x,y])=>[-x,y]);line(clay,9,P);line(clay,9,q);line(clay,9,[[-12,29],[0,33],[12,29]]);for(const [a,b] of [[-31,-14],[-20,-27],[31,-14],[20,-27],[-20,17],[20,17],[0,-10],[0,32]])dot(cream,a,b,1.7)},
  butcher(){dot(red,-7,4,28,21,-0.35);dot(pink,-12,7,15,10,-0.35,1.6);dot(cream,-14,8,5,4);line(cream,7,[[16,-12],[29,-23]]);dot(cream,31,-29,5.5);dot(cream,36,-21,5.5)},
  fish(){fill(blue,[[-36,2],[-22,-14],[0,-18],[18,-6],[36,-22],[32,2],[37,24],[18,9],[0,20],[-22,16]]);fill(pale,[[-30,6],[-14,10],[6,10],[-2,16],[-20,13]],0);fill(blue,[[-8,-17],[6,-29],[12,-13]]);dot(cream,-24,-2,4.4);dot(dk,-24,-2,2);arc(dk,2.2,-14,1,11,-1,1);for(const [a,b] of [[2,-5],[10,2],[2,6]])arc(dk,2,a,b,5,-1,1)},
  cloth(){fill(blue,[[-14,-32],[-5,-27],[5,-27],[14,-32],[36,-18],[29,2],[18,-4],[20,32],[-20,32],[-18,-4],[-29,2],[-36,-18]]);line(gold,3,[[-19,25],[19,25]]);line(gold,3,[[-6,-26],[0,-12],[6,-26]]);line(gold,3,[[0,-12],[0,4]]);line(gold,3,[[-33,-8],[-26,-3]]);line(gold,3,[[33,-8],[26,-3]])},
  potter(){arc(clay,6,20,-2,13,-1.5,1.7);fill(clay,[[-13,-34],[13,-34],[9,-24],[10,-18],[24,0],[22,18],[12,33],[-12,33],[-22,18],[-24,0],[-10,-18],[-9,-24]]);line(cream,3.4,[[-22,2],[-15,7],[-8,1],[0,7],[8,1],[15,7],[22,2]]);line(cream,2.6,[[-19,18],[19,18]])},
  books(){fill(cream,[[-22,24],[28,24],[28,32],[-20,33]]);fill(red,[[-28,-32],[24,-34],[26,24],[-26,26]]);fill(wood,[[-28,-32],[-17,-32],[-16,26],[-26,33]]);line(gold,3,[[-11,-24],[17,-26],[19,15],[-10,17],[-11,-24]]);dot(gold,4,-5,7);line(iron,4,[[24,-6],[32,-6]]);line(red,3,[[6,26],[7,38],[12,35]])},
  smith(){fill(iron,[[-36,-4],[-14,0],[-14,-8],[34,-8],[34,2],[14,6],[10,17],[22,30],[-20,30],[-8,17],[-12,8],[-24,6]]);line(wood,5,[[-20,-36],[4,-20]]);fill(pale,[[2,-33],[15,-25],[7,-11],[-6,-19]]);for(const [a,b] of [[20,-16],[27,-24],[30,-14],[-2,-13]])line(ember,2.8,[[a,b],[a+3,b-4]])},
  lanterns(){arc(iron,4,0,-31,7);fill(gold,[[-20,-14],[0,-28],[20,-14]]);fill(ember,[[-16,-14],[16,-14],[16,20],[-16,20]]);dot('#ffc65c',0,4,8,12,0,0);for(const a of [-16,0,16])line(gold,3.4,[[a,-13],[a,20]]);fill(gold,[[-22,20],[22,20],[18,29],[-18,29]]);for(const [a,b,c,d] of [[-26,-4,-36,-8],[26,-4,36,-8],[-26,10,-36,13],[26,10,36,13]])line(gold,3,[[a,b],[c,d]])},
  apothecary(){line(wood,8,[[4,2],[26,-31]]);dot(wood,27,-32,6);fill(cream,[[-28,-6],[28,-6],[24,12],[12,23],[12,30],[20,34],[-20,34],[-12,30],[-12,23],[-24,12]]);line(green,3,[[-14,3],[-4,14],[8,8]]);dot(green,-15,-13,9,5,-0.7);dot(green,-4,-18,9,5,0.5);dot(green,-24,-16,8,4.5,0.5)},
  wine(){line(wood,4,[[0,-20],[4,-36]]);fill(green,[[2,-24],[14,-38],[34,-34],[28,-20],[12,-16]]);for(const [a,b] of [[-20,-10],[-6,-13],[9,-11],[-14,2],[1,1],[15,3],[-7,14],[8,15],[0,27]])dot(purple,a,b,8.2);for(const [a,b] of [[-22,-13],[-8,-16],[7,-14],[-16,-1],[-1,-2]])dot(cream,a,b,1.7)},
  jewels(){arc(gold,7,0,14,20);fill(blue,[[-15,-20],[-8,-34],[8,-34],[15,-20],[0,-4]]);line(cream,2.4,[[-14,-20],[14,-20]]);line(cream,2.2,[[-6,-20],[0,-6],[6,-20]]);rays(gold,2.6,0,-20,20,27,4,-2.7,-0.44)},
  armor(){fill(pale,[[-13,-33],[-22,-30],[-31,-12],[-23,-5],[-25,16],[-14,31],[14,31],[25,16],[23,-5],[31,-12],[22,-30],[13,-33],[7,-24],[-7,-24]]);line(dk,2.4,[[0,-22],[0,14]]);line(gold,4,[[-24,14],[0,20],[24,14]]);for(const a of [-1,1]){line(dk,2.2,[[a*19,-2],[a*10,5],[a*3,3]]);line(gold,3.4,[[a*23,-28],[a*17,-17]]);dot(gold,a*17,-15,2.6)}line(dk,2,[[-12,24],[12,24]])},
  rope(){for(const [r,y] of [[30,12],[29,3],[28,-6]])arc(straw,8,0,y,r,0,TAU,r*0.42);line(straw,7,[[22,-14],[34,-26],[24,-36]]);for(let i=0;i<9;i++){const a=i/9*Math.PI+0.2;line(dk,1.7,[[Math.cos(a)*28-2,20+Math.sin(a)*5],[Math.cos(a)*28+2,27+Math.sin(a)*3]])}},
  barber(){fill(cream,[[-36,18],[36,16],[36,24],[-36,26]]);for(let i=0;i<13;i++)line(cream,2.6,[[-34+i*5.7,24],[-34+i*5.7,37]]);line(pale,6,[[-20,-38],[12,4]]);line(pale,6,[[20,-38],[-12,4]]);arc(red,5,17,8,7);arc(red,5,-17,8,7);dot(gold,0,-13,3.4)},
  secondhand(){for(const [a,b,c,d] of [[-20,-36,-18,34],[6,-36,8,8],[8,8,14,34]])line(wood,6,[[a,b],[c,d]]);line(wood,5,[[-19,-30],[6,-30]]);line(wood,5,[[-19,-16],[7,-16]]);fill(straw,[[-22,2],[14,0],[18,9],[-20,11]]);line(cream,3,[[-23,22],[-13,18]]);line(cream,3,[[-23,17],[-13,23]]);fill(clay,[[24,14],[34,14],[37,26],[33,34],[24,34],[21,26]])},
  flowers(){line(green,5,[[2,8],[4,38]]);dot(green,14,26,11,5,-0.6);dot(green,-7,30,10,4.6,0.6);for(let i=0;i<7;i++){const a=i/7*TAU;dot(pink,Math.cos(a)*15,-10+Math.sin(a)*15,9.5,9.5)}dot(gold,0,-10,8.5)},
  general(){fill(straw,[[-10,-20],[-19,-32],[-6,-28],[6,-33],[5,-20],[17,-6],[20,20],[12,34],[-26,34],[-34,18],[-28,-6]]);line(wood,4,[[-12,-19],[6,-19]]);fill(gold,[[12,-2],[24,-10],[36,-2]]);fill(ember,[[15,0],[33,0],[33,26],[15,26]]);line(gold,2.6,[[24,0],[24,26]]);fill(gold,[[11,26],[37,26],[35,34],[13,34]])},
  /* ---- the markets: the goods under a striped awning ---- */
  mfood(){awning();fill(clay,[[-28,8],[28,8],[20,28],[10,34],[-10,34],[-20,28]]);dot(straw,0,8,28,6);for(const a of [-13,1,15])line(cream,3,[[a,-1],[a+4,-6],[a-2,-11],[a+2,-15]])},
  mveg(){awning();for(const [a,r] of [[-15,-0.5],[0,0],[15,0.5]]){const q=(x,y)=>[a+x*Math.cos(r)-y*Math.sin(r),8+x*Math.sin(r)+y*Math.cos(r)];fill(ember,[q(-7,-3),q(7,-3),q(4,16),q(0,30),q(-4,16)]);for(const d of [-5,0,5])line(green,3.6,[q(0,-4),q(d,-15)])}},
  marms(){awning();sword(-26,34,24,-14);sword(26,34,-24,-14)},
  mtools(){awning();line(wood,6,[[-26,34],[8,-6]]);fill(iron,[[-1,-14],[12,-14],[22,-3],[14,4]]);fill(pale,[[-26,-8],[-18,-13],[16,24],[8,29]]);fill(wood,[[8,29],[16,23],[29,28],[24,37]])},
  mfish(){awning();for(const [y,c] of [[4,blue],[25,pale]]){fill(c,[[-32,y],[-18,y-9],[4,y-10],[18,y-2],[31,y-10],[30,y+9],[18,y+3],[4,y+9],[-18,y+8]]);dot(dk,-22,y-2,2.2)}},
  mcloth(){awning();for(const [a,b,c] of [[-14,25,red],[14,25,green],[0,3,blue]]){dot(c,a,b,13.5,12);arc(cream,2.4,a,b,7);dot(cream,a,b,2)}},
  mbooks(){awning();fill(blue,[[-26,24],[24,24],[24,34],[-26,34]]);fill(green,[[-20,12],[28,12],[28,23],[-20,23]]);fill(red,[[-28,0],[20,0],[20,11],[-28,11]]);for(const y of [29,17.5,5.5])line(cream,2.6,[[-10,y],[8,y]])},
  mjewels(){awning();for(const [x,y,s,c] of [[-17,14,1,red],[17,14,1,green],[0,24,1.15,blue]]){fill(c,[[x-12*s,y-4*s],[x-6*s,y-12*s],[x+6*s,y-12*s],[x+12*s,y-4*s],[x,y+12*s]]);line(cream,2,[[x-11*s,y-4*s],[x+11*s,y-4*s]])}},
  mrope(){awning();for(const y of [24,15,6])arc(straw,7,0,y,24,0,TAU,10);line(straw,6,[[20,2],[32,-6],[34,8]])},
  msecond(){awning();fill(wood,[[-26,-8],[-20,-8],[-18,34],[-24,34]]);fill(straw,[[-24,14],[2,14],[4,21],[-24,21]]);line(wood,5,[[0,20],[2,34]]);fill(clay,[[13,4],[25,4],[31,18],[25,34],[13,34],[8,18]]);arc(clay,4,31,16,6,-1.4,1.5)},
  mflowers(){awning();for(const [a,b,c] of [[-19,8,pink],[19,8,gold],[0,1,red]]){line(green,4,[[a,b],[a*0.3,36]]);for(let i=0;i<5;i++){const t=i/5*TAU;dot(c,a+Math.cos(t)*7,b+Math.sin(t)*7,5.6)}dot(cream,a,b,3.6)}},
  flips(){for(const [r,c] of [[-0.55,pale],[-0.2,straw],[0.15,cream]]){const q=(x,y)=>[x*Math.cos(r)-y*Math.sin(r)-8,y*Math.cos(r)+x*Math.sin(r)+4];fill(c,[q(-12,-26),q(22,-26),q(22,22),q(-12,22)])}dot(dk,0,-10,3.6);line(dk,3,[[0,-6],[-1,6]]);line(dk,3,[[-1,6],[-8,16]]);line(dk,3,[[-1,6],[7,14]]);line(dk,3,[[-9,-1],[8,-3]])},
  /* ---- the city's own houses ---- */
  guard(){line(wood,4.5,[[-30,36],[26,-28]]);line(wood,4.5,[[30,36],[-26,-28]]);fill(pale,[[22,-31],[34,-39],[31,-24]]);fill(pale,[[-22,-31],[-34,-39],[-31,-24]]);fill(red,[[-19,-16],[19,-16],[19,8],[0,29],[-19,8]]);line(pale,4,[[0,-15],[0,26]]);line(pale,4,[[-18,0],[18,0]])},
  barracks(){line(wood,4.5,[[-35,36],[-35,-26]]);fill(pale,[[-39,-25],[-35,-39],[-31,-25]]);line(wood,4.5,[[35,36],[35,-26]]);fill(pale,[[31,-25],[35,-39],[39,-25]]);fill(pale,[[-23,32],[-26,2],[-20,-14],[-8,-23],[8,-23],[20,-14],[26,2],[23,32],[12,34],[9,16],[10,2],[-10,2],[-9,16],[-12,34]]);fill(dk,[[-10,3],[10,3],[8,16],[11,33],[-11,33],[-8,16]],0);line(gold,4,[[-25,1],[25,1]]);line(pale,5,[[0,2],[0,17]]);fill(red,[[-22,-15],[-16,-29],[0,-38],[16,-29],[22,-15],[12,-22],[0,-26],[-12,-22]])},
  dungeon(){fill(stone,[[-32,36],[-32,-12],[-20,-31],[0,-38],[20,-31],[32,-12],[32,36]]);fill(black,[[-21,28],[-21,-8],[-12,-22],[0,-27],[12,-22],[21,-8],[21,28]]);for(const a of [-13,0,13])line(iron,4.4,[[a,-20+Math.abs(a)*0.3],[a,28]]);line(iron,4.4,[[-20,2],[20,2]])},
  shackles(){for(const a of [-20,20]){arc(iron,8,a,14,14);dot(dk,a,1,3.4)}for(let i=0;i<5;i++)arc(iron,3.6,-16+i*8,-12-(i===2?6:i%4?4:0),5.5,0,TAU,4.2)},
  slavemarket(){for(const a of [-20,20]){arc(iron,7,a,-12,12.5)}for(let i=0;i<4;i++)arc(iron,3.4,-10+i*6.7,-28,4.6,0,TAU,3.6);for(const [a,b] of [[-13,30],[13,30],[0,20]]){dot(gold,a,b,10.5,7.5);arc(wood,2,a,b,6,0,TAU,4)}},
  slavequarters(){fill(clay,[[-38,-6],[0,-36],[38,-6]]);fill(straw,[[-29,-6],[29,-6],[29,34],[-29,34]]);arc(iron,6.5,0,18,10.5);for(let i=0;i<3;i++)arc(iron,3,0,4-i*6,3.6,0,TAU,4.4)},
  scholarsguild(){fill(cream,[[-24,-18],[22,-18],[24,28],[-22,28]]);dot(straw,-1,-20,26,6);dot(straw,1,30,26,6);for(let i=0;i<8;i++){const a=i/8*TAU,r=i&1?8:17;line(blue,3.4,[[0,5],[Math.cos(a)*r,5+Math.sin(a)*r]])}dot(gold,0,5,5)},
  smithsguild(){line(iron,5,[[-28,34],[2,-4],[18,-26],[26,-22]]);line(iron,5,[[-20,37],[2,4],[8,-24],[18,-34]]);line(wood,6,[[30,34],[-10,-14]]);fill(iron,[[-24,-12],[-6,-30],[6,-19],[-13,-1]]);line(ember,6,[[20,-30],[32,-38]])},
  granary(){for(const a of [-13,0,13]){line(straw,4,[[a*0.25,36],[a*1.2,-10]]);for(let i=0;i<4;i++)for(const s of [-1,1])dot(gold,a*1.25+s*4.6,-32+i*8+Math.abs(a)*0.35,3.6,5.4,s*0.5,1.5)}line(red,5,[[-10,20],[10,20]])},
  embassy(){for(const [a,b,c] of [[0,-14,red],[-14,11,blue],[14,11,green]])arc(c,7,a,b,17);for(const [a,b] of [[-13,-2],[13,-2],[0,21]])dot(cream,a,b,3)},
  bathhouse(){fill(wood,[[-34,4],[34,4],[28,32],[-28,32]]);line(iron,3.2,[[-31,14],[31,14]]);line(iron,3.2,[[-29,25],[29,25]]);dot(blue,0,4,34,6.5);for(const a of [-18,0,18])line(pale,4.6,[[a,-6],[a+5,-14],[a-3,-23],[a+3,-33]])},
  healer(){fill(skin,[[-30,14],[-12,8],[10,8],[34,-2],[37,5],[18,24],[-6,30],[-30,28]]);line(green,4,[[0,8],[0,-8]]);dot(green,0,-20,9,14);dot(green,-13,-6,11,6,0.6);dot(green,13,-8,11,6,-0.6);line(cream,2.2,[[0,-30],[0,-10]])},
  customs(){arc(gold,7,0,-20,11);line(gold,7,[[0,-8],[0,32]]);line(gold,7,[[0,30],[15,30]]);line(gold,7,[[0,17],[11,17]]);line(blue,3.6,[[-34,30],[-27,26],[-20,30],[-13,26]]);line(blue,3.6,[[-34,20],[-27,16],[-20,20],[-13,16]])},
  mint(){for(let i=0;i<4;i++){dot(gold,-13,28-i*9,19,7)}for(let i=0;i<2;i++)dot(gold,20,30-i*8,14,5.6);dot(gold,16,-14,17);arc(wood,2.6,16,-14,11.5);rays(wood,2.4,16,-14,3,8,8)},
  cemetery(){fill(stone,[[-19,26],[-19,-14],[-12,-28],[0,-34],[12,-28],[19,-14],[19,26]]);arc(dk,3,0,-10,7);rays(dk,2.4,0,-10,10,14.5,8);line(dk,2.6,[[-9,10],[9,10]]);line(dk,2.6,[[-7,17],[7,17]]);fill(green,[[-38,36],[-30,25],[-14,22],[14,22],[30,25],[38,36]]);line(green,3,[[27,26],[29,14]]);dot(pink,29,12,5)},
  playhouse(){for(const [a,b,r,c,s] of [[-12,4,-0.2,cream,1],[14,-4,0.22,straw,-1]]){const q=(x,y)=>[a+x*Math.cos(r)-y*Math.sin(r),b+x*Math.sin(r)+y*Math.cos(r)];fill(c,[q(-19,-24),q(0,-27),q(19,-24),q(18,6),q(9,22),q(0,27),q(-9,22),q(-18,6)]);for(const e of [-8,8])dot(dk,...q(e,-6),4.4,3.2,r);line(dk,3.6,s>0?[q(-9,8),q(-4,13),q(4,13),q(9,8)]:[q(-8,15),q(-3,10),q(3,10),q(8,15)])}},
  inn(){line(wood,6,[[-36,-24],[-36,30]]);line(wood,6,[[36,-2],[36,30]]);fill(red,[[-34,4],[34,4],[34,18],[-34,18]]);fill(cream,[[-33,-8],[-12,-8],[-10,5],[-33,5]]);line(wood,5,[[-35,20],[35,20]]);T._moon(20,-24,11)},
  restroom(){for(let j=0;j<3;j++)line(blue,5,Array.from({length:9},(_,i)=>[-36+i*9,8+j*12+(i&1?-3.5:3.5)]));line(wood,6,[[-20,26],[14,-14]]);dot(gold,20,-22,13,12);for(const [a,b] of [[16,-26],[24,-24],[20,-17],[14,-19],[25,-17]])dot(wood,a,b,1.9)},
  library(){fill(red,[[-38,-2],[0,8],[38,-2],[38,26],[0,36],[-38,26]]);fill(cream,[[-34,-9],[-16,-10],[0,0],[0,30],[-16,21],[-34,21]]);fill(cream,[[34,-9],[16,-10],[0,0],[0,30],[16,21],[34,21]]);for(let i=0;i<3;i++){line(dk,1.9,[[-29,-1+i*7],[-7,5+i*7]]);line(dk,1.9,[[29,-1+i*7],[7,5+i*7]])}dot(gold,0,-24,7);rays(gold,3,0,-24,11,17,9,0.2)},
  barbitseum(){fill(stone,[[-38,30],[-38,-6],[-28,-14],[28,-14],[38,-6],[38,30]]);for(const a of [-25,0,25])fill(black,[[a-7,30],[a-7,12],[a,4],[a+7,12],[a+7,30]],1.6);sword(-20,8,16,-38);sword(20,8,-16,-38)},
  tega(){fill(black,[[-26,-36],[26,-36],[26,30],[13,22],[0,33],[-13,22],[-26,30]]);fill(cream,[[-13,-6],[-13,-16],[-7,-19],[13,-19],[15,-8],[12,8],[-9,8],[-15,0]]);for(const a of [-6,0,6])line(dk,2.2,[[a,-18],[a,-8]]);line(cream,8,[[-2,10],[-2,20]])},
  kalonschool(){fill(red,[[-26,-36],[26,-36],[26,30],[13,22],[0,33],[-13,22],[-26,30]]);flame(0,0,0.95,gold,cream)},
  tomahschool(){fill(purple,[[-26,-36],[26,-36],[26,30],[13,22],[0,33],[-13,22],[-26,30]]);fill(pale,[[-14,-22],[14,-22],[13,2],[0,16],[-13,2]]);T._moon(0,-7,8)},
  frayaschool(){fill(green,[[-26,-36],[26,-36],[26,30],[13,22],[0,33],[-13,22],[-26,30]]);T._bird(0,-6,0.7,cream)},
  westgate(){fill(stone,[[-36,34],[-36,-26],[-28,-26],[-28,-34],[-18,-34],[-18,-26],[-6,-26],[-6,-34],[6,-34],[6,-26],[18,-26],[18,-34],[28,-34],[28,-26],[36,-26],[36,34]]);fill(black,[[-15,34],[-15,4],[-9,-8],[0,-13],[9,-8],[15,4],[15,34]]);fill(straw,[[-7,34],[-2,10],[2,10],[7,34]],0)},
  square(){fill(stone,[[-34,24],[34,24],[30,34],[-30,34]]);dot(blue,0,23,32,6);line(stone,7,[[0,20],[0,-4]]);dot(stone,0,-4,16,4.5);for(const s of [-1,1])for(const [x,y] of [[10,-26],[20,-20]])line(blue,3.4,[[0,-8],[s*x*0.5,y-4],[s*x,y+6],[s*(x+5),16]])},
  harbor(){line(iron,7,[[0,-20],[0,30]]);line(iron,6,[[-15,-10],[15,-10]]);arc(iron,4.4,0,-28,7);arc(iron,7,0,4,26,0.3,2.84);fill(iron,[[-33,14],[-20,8],[-22,23]]);fill(iron,[[33,14],[20,8],[22,23]]);line(straw,4,[[4,-28],[18,-24],[12,-12],[22,-2],[16,8]])},
  ferry(){fill(wood,[[-36,8],[36,8],[24,24],[-24,24]]);line(wood,4.4,[[0,8],[0,-34]]);fill(cream,[[3,-32],[27,2],[3,2]]);line(red,3,[[0,-34],[-12,-30]]);for(const [a,s] of [[-17,1],[-7,1]]){dot(skin,a,-5,4.4);fill(a<-10?green:red,[[a-5,8],[a-4,0],[a+4,0],[a+5,8]],1.6)}for(const y of [30,38])line(blue,3.6,Array.from({length:7},(_,i)=>[-34+i*11,y+(i&1?-2:2)]))},
  carriage(){fill(red,[[-28,-22],[18,-22],[22,10],[-24,10]]);fill(cream,[[-17,-15],[-4,-15],[-4,-2],[-17,-2]]);fill(cream,[[2,-15],[13,-15],[14,-2],[2,-2]]);line(gold,4,[[-32,-24],[22,-24]]);line(wood,4.4,[[20,8],[38,2]]);for(const a of [-16,14]){dot(straw,a,19,13);rays(wood,2.6,a,19,2,12,6);arc(wood,4,a,19,12.5);dot(iron,a,19,3.4)}},
  // the village's boat and cart: what it is below, where it goes above, a cottage or the city's tower
  _boat(y){fill(wood,[[-36,y],[36,y],[24,y+15],[-24,y+15]]);for(const [a,c] of [[-14,green],[-3,red],[8,straw]]){dot(skin,a,y-13,4.2);fill(c,[[a-5,y],[a-4,y-8],[a+4,y-8],[a+5,y]],1.6)}for(const b of [y+21,y+29])line(blue,3.6,Array.from({length:7},(_,i)=>[-34+i*11,b+(i&1?-2:2)]))},
  _cart(y){fill(wood,[[-6,y-9],[34,y-9],[31,y+5],[-3,y+5]]);line(dk,2,[[-3,y-2],[31,y-2]]);line(wood,4,[[-4,y+3],[-20,y-2]]);dot(straw,16,y+10,12);rays(wood,2.6,16,y+10,2,11,6);arc(wood,4,16,y+10,11.5);dot(iron,16,y+10,3);
    dot(clay,-26,y+3,13,9);dot(clay,-38,y+4,6,6);line(cream,3,[[-40,y-1],[-44,y-7]]);for(const a of [-33,-26,-18])line(dk,4,[[a,y+10],[a,y+19]]);for(const [a,c] of [[6,blue],[22,red]]){dot(skin,a,y-22,4.2);fill(c,[[a-5,y-9],[a-4,y-17],[a+4,y-17],[a+5,y-9]],1.6)}},
  _cottage(x,y){fill(cream,[[x-13,y],[x-13,y-13],[x+13,y-13],[x+13,y]]);fill(clay,[[x-18,y-12],[x,y-27],[x+18,y-12]]);fill(dk,[[x-3,y],[x-3,y-9],[x+4,y-9],[x+4,y]],0)},
  _tower(x,y){fill(stone,[[x-7,y],[x-5,y-24],[x+5,y-24],[x+7,y]]);fill(stone,[[x-9,y-24],[x-9,y-30],[x+9,y-30],[x+9,y-24]]);dot('#ffd76a',x,y-35,4.6);for(const s of [-1,1])fill(cream,[[x+s*17-7,y],[x+s*17-7,y-11],[x+s*17,y-17],[x+s*17+7,y-11],[x+s*17+7,y]])},
  villageboat(){T._cottage(0,-10);T._boat(6)},cityboat(){T._tower(0,-9);T._boat(6)},
  villagecart(){T._cottage(-20,-12);T._cart(18)},citycart(){T._tower(-20,-6);T._cart(18)},
  stables(){arc(iron,10,0,-3,33,2.05,2.05+5.32,35);for(const a of [2.5,3.0,3.5,4.1,5.3,5.9,6.4,6.9])dot(black,Math.cos(a)*33,-3+Math.sin(a)*35,2.1);
    fill(wood,[[4,-29],[9,-19],[17,-6],[20,12],[20,33],[-9,33],[-5,17],[-7,8],[-15,11],[-22,13],[-27,8],[-26,1],[-17,-8],[-9,-18],[-3,-21]]);fill(dk,[[4,-29],[11,-22],[21,-8],[26,12],[26,30],[18,32],[17,12],[12,-6],[5,-17]],1.4);
    line(red,3,[[-19,-6],[-12,9]]);line(red,3,[[-15,2],[2,-12],[5,-19]]);line(red,3,[[-12,9],[10,14]]);dot(cream,-7,-11,2.8);dot(dk,-7.6,-11,1.5);dot(dk,-23,5,1.6);line(dk,1.8,[[-26,9],[-20,8]])},
  // a small dragon on the wing, a sealed letter in its claws
  post(){line(green,5,[[-14,4],[-27,10],[-36,5],[-40,-3]]);fill(green,[[-45,-2],[-40,-12],[-35,-1]]);
    fill(ember,[[-4,0],[-14,-20],[-32,-31],[-28,-19],[-33,-10],[-21,-8],[-16,4]]);line(dk,1.8,[[-6,-2],[-28,-19]]);line(dk,1.8,[[-8,0],[-21,-8]]);
    fill(green,[[-18,2],[-4,-6],[12,-7],[21,-17],[27,-13],[20,0],[8,9],[-8,10]]);
    fill(ember,[[4,-3],[2,-24],[14,-39],[17,-27],[28,-24],[19,-13],[15,-3]]);line(dk,1.8,[[6,-6],[13,-33]]);line(dk,1.8,[[9,-5],[22,-23]]);
    fill(green,[[18,-17],[27,-25],[43,-17],[42,-12],[27,-9]]);fill(gold,[[23,-22],[14,-31],[28,-25]],1.6);dot(cream,29,-18,2.5);dot(dk,29.6,-18,1.2);
    line(green,3.6,[[-6,8],[-7,17]]);line(green,3.6,[[8,7],[10,17]]);
    fill(cream,[[-19,15],[21,13],[23,36],[-17,38]]);line(dk,1.8,[[-18,16],[2,27],[20,14]]);dot(red,2,27,4.8)},
  palace(){fill(gold,[[-26,8],[-32,-18],[-16,-6],[-9,-26],[0,-10],[9,-26],[16,-6],[32,-18],[26,8]]);for(const [a,b] of [[-32,-20],[-9,-28],[9,-28],[32,-20]])dot(cream,a,b,3.6);line(red,4,[[-24,3],[24,3]]);line(pale,5.4,[[-32,28],[24,28]]);fill(ember,[[22,28],[28,18],[37,22],[37,33],[28,37]])},
  sercie(){fill(stone,[[-12,36],[-9,-4],[9,-4],[12,36]]);fill(stone,[[-14,-4],[-14,-13],[14,-13],[14,-4]]);for(const y of [10,23])line(dk,3.4,[[0,y-3],[0,y+3]]);dot('#ffd76a',0,-24,8.5);rays(gold,3.2,0,-24,13,20,9,-1.57)},
  /* ---- the gods, as their windows show them (sacred.js) ---- */
  gado(){rays(gold,6,0,0,24,36,12);dot('#f0b63a',0,0,20);dot(cream,-5,-6,6,5,0,0)},
  tega_(){fill(iron,[[-30,-4],[-22,-26],[4,-34],[26,-22],[30,0],[12,9],[-18,9]]);line(pale,3,[[-16,-20],[2,-26]]);fill(skin,[[-22,38],[-20,16],[-26,4],[-18,2],[-10,12],[-9,38]]);fill(skin,[[22,38],[20,16],[26,4],[18,2],[10,12],[9,38]])},
  kalon(){flame(-12,2,1.05);sword(17,38,17,-34)},
  ari(){fill(green,[[-30,0],[30,0],[22,18],[8,24],[8,30],[16,35],[-16,35],[-8,30],[-8,24],[-22,18]]);dot(blue,0,0,30,6);fill(blue,[[0,-36],[9,-20],[7,-11],[0,-8],[-7,-11],[-9,-20]]);line(cream,2.6,[[-4,-19],[-3,-14]])},
  vando(){dot(pale,0,-4,25);dot(cream,-8,-12,8,6,-0.5,0);arc(blue,3,0,-4,16,0.3,2.2);fill(straw,[[-20,24],[20,24],[26,36],[-26,36]]);fill(blue,[[-13,-4],[0,-13],[13,-4],[0,5]],1.6);dot(dk,0,-4,4)},
  tomah(){fill(purple,[[-26,-34],[26,-34],[25,2],[0,36],[-25,2]]);line(pale,3.4,[[-21,-29],[21,-29],[20,1],[0,28],[-20,1],[-21,-29]]);T._moon(0,-7,14)},
  fraya(){T._bird(0,2,1.15,cream)},
  /* ---- the quarters ---- */
  old(){fill(stone,[[-15,36],[-13,-20],[13,-20],[15,36]]);fill(clay,[[-19,-19],[-2,-39],[19,-19]]);fill(black,[[-5,36],[-5,24],[0,19],[5,24],[5,36]],1.6);for(const y of [-10,6])fill(black,[[-3,y],[3,y],[3,y+8],[-3,y+8]],1);for(const [a,b] of [[-14,30],[-16,20],[-13,10],[-15,1],[-11,-6]])dot(green,a,b,5.4,4.4)},
  college(){fill(cream,[[-38,-14],[0,-36],[38,-14]]);line(cream,5,[[-36,-10],[36,-10]]);for(const a of [-26,-9,9,26])fill(cream,[[a-5,-6],[a+5,-6],[a+4,26],[a-4,26]]);fill(cream,[[-36,27],[36,27],[38,35],[-38,35]]);dot(blue,0,-20,5)},
  market(){line(wood,5,[[0,-32],[0,30]]);line(wood,5,[[-28,-22],[28,-26]]);fill(wood,[[-14,30],[14,30],[18,37],[-18,37]]);for(const [a,b] of [[-28,-22],[28,-26]]){line(dk,2.2,[[a,b],[a-10,b+26]]);line(dk,2.2,[[a,b],[a+10,b+26]]);fill(gold,[[a-13,b+26],[a+13,b+26],[a+7,b+35],[a-7,b+35]])}dot(ember,-28,0,5)},
  shipyard(){fill(wood,[[-38,-10],[-30,14],[-14,24],[16,24],[34,10],[38,-16],[24,-6],[-22,-4]]);for(const a of [-22,-8,6,20])line(cream,3,[[a,-3],[a+1,20]]);line(straw,4.4,[[-24,36],[-18,22]]);line(straw,4.4,[[24,36],[19,20]]);line(straw,4.4,[[0,36],[0,25]]);line(wood,4,[[-10,-14],[4,-30]]);fill(iron,[[0,-37],[13,-26],[8,-21],[-5,-32]])},
  noble(){for(const s of [-1,1])for(let i=0;i<7;i++){const t=0.5+i*0.36,x=s*Math.sin(t)*27,y=2+Math.cos(t)*27;dot(gold,x,y,8.5,4.6,s>0?-t+0.5:t-0.5)}fill(purple,[[-14,-6],[-7,-16],[7,-16],[14,-6],[0,14]]);line(cream,2.4,[[-13,-6],[13,-6]]);line(cream,2.2,[[-5,-6],[0,12],[5,-6]]);line(red,5,[[-8,33],[0,28],[8,33]])},
  villa(){fill(cream,[[-34,34],[-34,0],[12,0],[12,34]]);fill(clay,[[-39,1],[-11,-20],[17,1]]);fill(blue,[[-16,34],[-16,16],[-6,16],[-6,34]],1.6);fill(green,[[27,30],[18,8],[27,-34],[36,8]]);line(wood,4,[[27,30],[27,37]])},
  south(){fill('#f0b63a',[[-24,12],[-20,-6],[-8,-17],[8,-17],[20,-6],[24,12]]);rays(gold,4.4,0,12,29,38,6,-3.0,-0.14);for(const y of [15,25,34])line(clay,5,[[-36+y*0.4,y],[36-y*0.4,y]])},
  /* ---- the streets ---- */
  ringroad(){arc(straw,9,0,0,31);dot('#f0b63a',0,0,11);rays(gold,3.4,0,0,14,20,10);for(const a of [0.5,1.7,2.9,4.2,5.4])dot(wood,Math.cos(a)*31,Math.sin(a)*31,2)},
  elbow(){fill(skin,[[-34,30],[-36,16],[-6,14],[8,4],[10,-14],[6,-26],[16,-38],[29,-30],[25,-10],[28,14],[16,31],[-6,35]]);arc(dk,2.6,10,18,9,-0.3,1.6);line(red,5,[[-35,15],[-33,31]])},
  middle(){for(const [a,s] of [[-24,0.8],[24,0.8]]){line(wood,5,[[a,34],[a,8]]);dot(green,a,-2,13*s+2,17*s)}fill(straw,[[-10,36],[-3,-8],[3,-8],[10,36]]);dot('#f0b63a',0,-22,9)},
  east(){for(const y of [24,33])line(blue,4.4,Array.from({length:8},(_,i)=>[-36+i*10,y+(i&1?-2:2)]));fill('#f0b63a',[[-20,16],[-17,2],[-7,-7],[7,-7],[17,2],[20,16]]);rays(gold,4,0,14,27,37,5,-2.8,-0.34);line(wood,4,[[-37,17],[37,17]])},
  north(){fill(cream,[[-20,-6],[12,-8],[20,-22],[30,-24],[35,-14],[26,-8],[20,8],[-16,10],[-24,2]]);for(const [a,b] of [[-15,8],[-6,9],[8,8],[15,6]])line(cream,4.4,[[a,b],[a+(a<0?-2:2),32]]);line(wood,3.6,[[23,-24],[17,-36],[8,-36]]);line(wood,3.6,[[28,-24],[26,-38],[17,-41]]);dot(dk,29,-18,1.8);line(cream,3,[[-23,-1],[-31,-8]])},
  vista(){fill(cream,[[-38,0],[-18,-16],[0,-21],[18,-16],[38,0],[18,15],[0,19],[-18,15]]);dot(blue,0,-1,15);dot(dk,0,-1,7);dot(cream,-5,-6,3.4);for(const [a,b,c,d] of [[-24,-19,-30,-29],[0,-26,0,-37],[24,-19,30,-29]])line(wood,3.4,[[a,b],[c,d]])},
  southreach(){line(wood,6,[[-30,-34],[16,14]]);dot(wood,23,22,9,18,-0.79);fill('#f0b63a',[[-26,34],[-23,24],[-14,18],[-4,24],[-1,34]]);line(blue,4,[[-38,37],[4,37]])},
  upper(){for(let i=0;i<5;i++)fill(i&1?stone:cream,[[-36+i*14,34],[-36+i*14,24-i*12],[-22+i*14,24-i*12],[-22+i*14,34]]);line(red,5,[[-30,-4],[-4,-28]]);fill(red,[[-10,-36],[6,-37],[-1,-22]])},
  arena(){for(const s of [-1,1])arc(gold,4,0,4,34,s<0?2.2:-0.95,s<0?4.0:0.94);fill(pale,[[-23,32],[-26,2],[-20,-14],[-8,-23],[8,-23],[20,-14],[26,2],[23,32],[12,34],[9,16],[10,2],[-10,2],[-9,16],[-12,34]]);fill(dk,[[-10,3],[10,3],[8,16],[11,33],[-11,33],[-8,16]],0);line(gold,4,[[-25,1],[25,1]]);line(pale,5,[[0,2],[0,17]]);fill(red,[[-4,-22],[-10,-40],[0,-35],[10,-40],[4,-22]])},
  hill(){fill(green,[[-38,34],[-24,6],[-4,-10],[16,2],[38,34]]);line(straw,5,[[-14,34],[2,22],[-8,12],[0,0]]);T.sm(0,-24)},
  setsun(){dot('#f0b63a',0,0,17);fill(blue,[[-36,2],[36,2],[36,30],[-36,30]]);for(const y of [10,20])line(pale,3.4,[[-26,y],[26,y]]);rays(gold,4,0,0,23,32,5,-2.9,-0.24)},
  /* ---- where the ferries call ---- */
  basket(){arc(wood,5,0,-2,26,3.2,6.22);fill(straw,[[-32,-4],[32,-4],[24,32],[-24,32]]);for(const y of [6,16,25])line(wood,2.4,[[-28+y*0.2,y],[28-y*0.2,y]]);for(const a of [-16,-5,5,16])line(wood,2.4,[[a*1.2,-3],[a,31]]);for(const [a,c] of [[-18,green],[-4,red],[11,green],[22,red]])dot(c,a,-9,8)},
  raft(){for(let i=0;i<5;i++)line(wood,8,[[-32,-2+i*8],[32,-2+i*8]]);for(const a of [-22,22])line(straw,4,[[a,-6],[a,34]]);line(wood,4,[[0,-4],[0,-36]]);fill(red,[[2,-35],[22,-27],[2,-19]])},
  stump(){fill(wood,[[-20,30],[-16,4],[-22,-14],[-8,-6],[-4,-34],[6,-8],[22,-26],[15,2],[19,30],[32,36],[-32,36]]);arc(dk,2.6,0,14,7);dot(green,-24,-18,7,5);dot(green,25,-30,7,5);dot(green,-4,-37,6,4)},
  rows(){fill(clay,[[-38,34],[-20,-8],[20,-8],[38,34]]);for(const a of [-1,-0.5,0,0.5,1])line(green,4.4,[[a*34,34],[a*17,-7]]);dot('#f0b63a',0,-22,9)},
  purplehill(){fill(purple,[[-38,32],[-26,4],[-6,-14],[14,-4],[38,32]]);for(const [a,b] of [[-20,18],[-6,2],[8,14],[22,24],[-4,24]])dot(pink,a,b,3.4);line(green,3,[[-37,34],[37,34]]);dot('#f0b63a',22,-26,8)},
  lanternisle(){fill(green,[[-34,24],[-16,14],[16,14],[34,24],[22,32],[-22,32]]);line(wood,4,[[0,16],[0,-34]]);line(wood,4,[[0,-32],[16,-32]]);fill(ember,[[9,-26],[23,-26],[22,-8],[10,-8]]);line(gold,4,[[8,-27],[24,-27]]);line(gold,4,[[9,-7],[23,-7]]);line(blue,3.6,[[-37,37],[37,37]])},
  weaver(){for(const a of [-30,30])line(wood,6,[[a,-34],[a,36]]);line(wood,6,[[-32,-30],[32,-30]]);for(let i=0;i<7;i++)line(cream,2,[[-21+i*7,-26],[-21+i*7,30]]);for(const [y,c] of [[28,red],[20,gold],[12,blue],[4,red]])line(c,5.4,[[-23,y],[23,y]])},
  /* ---- pieces the others borrow ---- */
  sm(x=0,y=0){dot('#f0b63a',x,y,8)},
  _moon(x=0,y=0,r=14){fill(cream,Array.from({length:15},(_,i)=>{const t=-2.2+i/14*4.4+Math.PI;return [x+Math.cos(t)*r,y+Math.sin(t)*r]}).concat(Array.from({length:9},(_,i)=>{const t=2.2-i/8*4.4+Math.PI;return [x+r*0.42+Math.cos(t)*r*0.94*0.86,y+Math.sin(t)*r*0.8]})),2)},
  _bird(x=0,y=0,s=1,c=cream){const q=P=>P.map(([a,b])=>[x+a*s,y+b*s]);fill(c,q([[-8,2],[-22,-22],[-36,-26],[-26,-2],[-14,12]]));fill(c,q([[6,0],[14,-26],[32,-34],[26,-8],[12,10]]));fill(c,q([[-30,26],[-14,8],[2,-4],[16,-6],[26,-2],[34,2],[22,8],[10,16],[-8,18]]));dot(dk,...q([[22,0]])[0],1.9*s+0.5);for(const [a,b,d,e] of [[-26,-18,-16,0],[24,-24,13,0]])line(gold,2.2,q([[a,b],[d,e]]))},
};return T};

// (the taverns' were first drawn for a round of light ground, and keep their sizes)
const SMALL=Object.fromEntries('horn spear shield oar wave net anchor pearl book quill anvil hammer cup flat step heart gobum bruskav purse bough wheel barrel tree well stairs fire bridge kettle table goose sail lamp sun mast'.split(' ').map(k=>[k,1.18]));
export const SYMBOLS=Object.keys(pictures(pen(null,Math.random,false))).filter(k=>k!=='sm'&&k[0]!=='_');
export function paintSymbol(g,name,x,y,size,{R=Math.random,carved=false}={}){
  const T=pictures(pen(g,R,carved));if(!T[name])throw new Error('no picture called '+name);
  const k=size/100*(SMALL[name]||1);g.save();g.translate(x,y);g.scale(k,k);g.lineCap=g.lineJoin='round';T[name]();g.restore();
}
