// Every written sign in Aritor: what the signs say, where each lettering lies on the one shared atlas, and the painting of that atlas at load
// time (docs/aritor.md "Signs"). Pure but for signCanvas(), which needs a page: the plan's worker reads the names, material.js wraps the
// canvas in a texture, and signFace() lays a lettered face into any mesh of the city's format (material id SIGN).
//   signRect(key) -> {u0,v0,u1,v1,aspect}      signFace(kit,key,x,y,z,w,h,{pic})  a face at (x,y,z) looking -z, never mirrored
//   nameStores(stores)   gives each store record its `sign` key                  signCanvas(document) -> the painted atlas
import {mulberry32} from '../lib/rng.js';

export const SIGN=16;
const SIZE=2048,TALL=2656;
// name, picture, the quarters it belongs in
export const TAVERNS=[
  ['The Fifth Horn','horn','arena'],['The Skotter and Spear','spear','arena'],['The Dented Shield','shield','arena'],
  ['The Salted Oar','oar','harbor shipyard'],["The Tidewalker's Rest",'wave','harbor shipyard'],['The Mended Net','net','harbor shipyard'],['The Lazy Anchor','anchor','harbor shipyard'],['The Koran Pearl','pearl','harbor shipyard'],
  ['The Quiet Scholar','book','college'],['Ink and Ale','quill','college'],["The Smith's Thirst",'anvil','smith'],['The Hammer and Bread','hammer','smith'],['The Gilded Cup','cup','noble'],
  ['The Empty Purse','flat','slum'],['The Crooked Step','step','slum'],['The Kind Widow','heart','slum'],
  ['The Blue Gobum','gobum'],['The Sleeping Bruskav','bruskav'],["The Padayipm's Purse",'purse'],['The Froughter Bough','bough'],['The Winking Moon','moon'],["The Carter's Elbow",'wheel'],
  ['The Twelfth Barrel','barrel'],['The Lucky Trestocur','tree'],['The Old Wiverwell','well'],['The Last Eclipse','eclipse'],['The Seven Stairs','stairs'],['The Warm Hearth','fire'],
  ['The Two Bridges','bridge'],['The Copper Kettle','kettle'],['The Long Table','table'],['The Dancing Goose','goose'],['The Patched Sail','sail'],['The Lamplighter','lamp'],['The Eighth Day','sun'],['The Leaning Mast','mast'],
];
// each trade: the short word, and the one family that has its name over the door
export const SHOPS={baker:['Baker','Orrin Brothers, Bakers'],butcher:['Butcher','Haddo & Sons, Butchers'],fish:['Fishmonger',"Sela's Daughters, Fish"],cloth:['Cloth','Dorvan & Daughters, Cloth'],
  potter:['Potter','The Vesh Family, Pots'],books:['Bookbinder','Amarel & Son, Bookbinders'],smith:['Smith','Brakka & Daughter, Smiths'],lanterns:['Lanterns','Iloro & Sons, Lanterns'],
  apothecary:['Apothecary',"Mother Quill's Remedies"],wine:['Vintner','Castavel & Daughters, Wine'],jewels:['Jeweler','Tamsin Sisters, Jewels'],armor:['Armorer','Korr & Sons, Armorers'],
  rope:['Ropemaker','Nyland & Daughters, Rope'],barber:['Barber','Ilvane & Sons, Barbers'],secondhand:['Secondhand',"Old Pim's Odds and Ends"],flowers:['Flowers','The Liriel Sisters, Flowers'],
  general:['General Store','']};   // (no family has one yet)
// key: [words, how it is made]. carved: cut into stone (only the letters are on the atlas); painted: a board; plate: enamel
export const PLACE_SIGNS={
  library:['Library of Aritor','carved'],barbitseum:['Barbitseum','carved'],tega:['Tega School','carved'],westgate:['West Gate','carved'],square:['Public Square','carved'],
  guard:['City Guard','guard'],harbor:['Harbor','painted'],fishmarket:['Fish Market','painted'],
  'm.food':['Food Market','painted'],'m.veg':['Vegetable Market','painted'],'m.cloth':['Cloth Market','painted'],'m.books':['Book Market','painted'],'m.jewels':['Jewel Market','painted'],
  'm.arms':['Arms Market','painted'],'m.tools':['Tool Market','painted'],'m.rope':['Rope Market','painted'],'m.secondhand':['Secondhand Market','painted'],'m.flowers':['Flower Market','painted'],
  ring:["Gado's Thoroughfare",'plate'],flips:['Flip Books','painted'],
  'd.old':['Old Town','district'],'d.college':['College Quarter','district'],'d.market':['Market Quarter','district'],'d.smith':["Smiths' Quarter",'district'],'d.harbor':['Harbor','district'],
  'd.shipyard':['Shipyards','district'],'d.arena':['Arena Quarter','district'],'d.noble':['Noble Quarter','district'],'d.villa':['Villas','district'],'d.south':['Southside','district'],
  // where the lake ferries call (ferry.js)
  'y.harbor':['Island Ferry','painted'],'y.basket':['Basket Farm','painted'],'y.raft':['Little Raft','painted'],'y.old':['The Old Island','painted'],'y.rows':['Long Rows','painted'],
  'y.purple':['Purple Hill','painted'],'y.lantern':['Lantern Isle','painted'],'y.weaver':["Weaver's Isle",'painted'],
  // where the carriages call on the ring (carriages.js)
  'c.palace':['Palace Steps','plate'],'c.tower':['Tower Avenue','plate'],'c.south':['South Reach','plate'],'c.east':['East Avenue','plate'],'c.hill':['Arena Hill','plate'],
  'c.arena':['Arena Gate','plate'],'c.college':['College Gate','plate'],'c.market':['Market Gate','plate'],'c.middle':['Middle Avenue','plate'],'c.harbor':['Harbor Road','plate'],'c.noble':['Noble Gate','plate'],
  restroom:['Public Restroom','carved'],
  // the other fighting schools (arena/)
  'k.kalon':['Kalon School','carved'],'k.tomah':['Tomah School','carved'],'k.fraya':['Fraya School','carved'],
  // where mounts are sold (mounts/yards.js)
  stables:['Stables','painted'],
};

// ---- where each lies: taverns (with a square picture at the left), shops, then places ----
const RECT=new Map(),cell=(key,i,cols,y0,w,h,o)=>RECT.set(key,{x:(i%cols)*w,y:y0+(i/cols|0)*h,w,h,...o});
const TH=96,SH=80,PH=88;
TAVERNS.forEach(([name,pic],i)=>cell('t'+i,i,4,0,512,TH,{kind:'tavern',text:name,pic}));
const LATE=['barber','general'];   // trades added since: their boards go under everything else, so no other lettering moves on the atlas
const boards=(t,i,y0)=>{const [word,family]=SHOPS[t];cell('s.'+t,i*2,5,y0,408,SH,{kind:'shop',text:word,trade:t});if(family)cell('f.'+t,i*2+1,5,y0,408,SH,{kind:'shop',text:family,trade:t,family:true})};
Object.keys(SHOPS).filter(t=>!LATE.includes(t)).forEach((t,i)=>boards(t,i,9*TH));
Object.entries(PLACE_SIGNS).forEach(([key,[text,form]],i)=>cell(key,i,4,9*TH+6*SH,512,PH,{kind:form,text}));
LATE.forEach((t,i)=>boards(t,i,9*TH+6*SH+Math.ceil(Object.keys(PLACE_SIGNS).length/4)*PH));
export const atlasFits=()=>[...RECT.values()].every(r=>r.x+r.w<=SIZE&&r.y+r.h<=TALL);
export const signKeys=()=>[...RECT.keys()];

export function signRect(key,pic=false){
  const r=RECT.get(key);if(!r)return null;const w=pic?r.h:r.w;
  // a pixel inside the cell, so the mip levels do not pull the neighbor in
  return {u0:(r.x+1)/SIZE,u1:(r.x+w-1)/SIZE,v0:1-(r.y+r.h-1)/TALL,v1:1-(r.y+1)/TALL,aspect:(w-2)/(r.h-2)};
}
const BASES={carved:[0.62,0.58,0.50],painted:[0.20,0.12,0.06],plate:[0.03,0.08,0.10],district:[0.20,0.12,0.06],guard:[0.25,0.02,0.015],tavern:[0.08,0.06,0.04],shop:[0.45,0.36,0.22]};
// a lettered face of w x h (h may be left out: the lettering's own shape), centered at (x,y,z), looking -z. `color` is the stone under carving
export function signFace(k,key,x,y,z,w,h,{pic=false,color=null,ao=1}={}){
  const q=signRect(key,pic);if(!q)return;h??=w/q.aspect;const r=RECT.get(key),keep=[k.id,k.color,k.y,k.ao],W=k.W;
  k.win(null).mat(SIGN,{color:color||BASES[r.kind],y:r.kind==='tavern'||r.kind==='plate'?1:0,ao});
  k.quad([x+w/2,y-h/2,z],[x-w/2,y-h/2,z],[x-w/2,y+h/2,z],[x+w/2,y+h/2,z],{uv:[[q.u0,q.v0],[q.u1,q.v0],[q.u1,q.v1],[q.u0,q.v1]]});
  [k.id,k.color,k.y,k.ao]=keep;k.W=W;
}

// ---- who is called what ----
const NEAR={shipyard:'harbor'};
export function nameStores(stores){
  const used=new Set(),family=new Set();
  const free=f=>TAVERNS.findIndex((t,i)=>!used.has(i)&&f(t));
  const taverns=stores.filter(s=>s.kind==='tavern');
  // those with a quarter's name first, then the rest, then whatever is left
  for(const s of taverns){const k=NEAR[s.district]||s.district,i=free(t=>t[2]?.split(' ').includes(k));if(i>=0){used.add(i);s.sign='t'+i}}
  for(const s of taverns){if(s.sign)continue;let i=free(t=>!t[2]);if(i<0)i=free(()=>true);if(i>=0)used.add(i);s.sign='t'+Math.max(0,i)}
  for(const s of stores){if(s.kind==='tavern')continue;const fam=!family.has(s.trade)&&(s.seed*91.7)%1<0.4;if(fam)family.add(s.trade);s.sign=(fam?'f.':'s.')+s.trade}
}

// a tavern's sign that hangs nowhere yet, one of that quarter's names if any is left (for a house that opens after the city's: country/plan.js)
export function spareTavern(stores,quarter){
  const used=new Set(stores.map(s=>s.sign)),free=TAVERNS.map((t,i)=>['t'+i,t[2]]).filter(([k])=>!used.has(k));
  return (free.find(([,q])=>q?.split(' ').includes(quarter))||free.find(([,q])=>!q)||free[0]||['t0'])[0];
}

/* ---------- the painting ---------- */
const FONT="Georgia,'Palatino Linotype','Book Antiqua','DejaVu Serif',serif";
const BOARDS=['#1d3a2c','#4a1712','#182648','#141110','#6b4310','#3a1d35','#123a3c'];
export function signCanvas(doc=document){
  const c=doc.createElement('canvas');c.width=SIZE;c.height=TALL;const g=c.getContext('2d'),R=mulberry32(33);
  const words=(text,x,y,w,size,fill,{weight=700,italic=false,shadow=null,light=null,spread=0}={})=>{
    g.save();g.font=`${italic?'italic ':''}${weight} ${size}px ${FONT}`;g.textAlign='center';g.textBaseline='alphabetic';if('letterSpacing' in g)g.letterSpacing=spread+'px';
    const m=g.measureText(text),k=Math.min(1,w/m.width),up=m.actualBoundingBoxAscent??size*0.7;g.translate(x,y+size*0.34);g.scale(k,Math.min(1,0.4+k*0.6));
    if(shadow){g.fillStyle=shadow;g.fillText(text,size*0.035,size*0.05)}if(light){g.fillStyle=light;g.fillText(text,size*0.022,size*0.038)}
    g.fillStyle=typeof fill==='function'?fill(-up,0):fill;g.fillText(text,0,0);g.restore();
  };
  const gilt=(a,b)=>{const q=g.createLinearGradient(0,a,0,b);q.addColorStop(0,'#ffe9a8');q.addColorStop(0.45,'#e8b84a');q.addColorStop(0.55,'#b9842a');q.addColorStop(1,'#f0c860');return q};
  // a painted board: ground, brush strokes, a ruled border
  const board=(r,col,line)=>{g.fillStyle=col;g.fillRect(r.x,r.y,r.w,r.h);
    for(let i=0;i<40;i++){g.fillStyle=R()<0.5?'rgba(255,240,210,0.035)':'rgba(0,0,0,0.07)';g.fillRect(r.x,r.y+R()*r.h,r.w,1+R()*3)}
    g.strokeStyle=line;g.lineWidth=3;g.strokeRect(r.x+6,r.y+6,r.w-12,r.h-12)};
  // weather: flecks where the paint is gone, scratches, grime along the foot
  const wear=(r,n=1)=>{g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
    for(let i=0;i<90*n*r.w/400;i++){const edge=R()<0.6,x=r.x+R()*r.w,y=r.y+(edge?(R()<0.5?R()*R()*14:r.h-R()*R()*14):R()*r.h);g.fillStyle=R()<0.65?`rgba(96,74,50,${0.25+R()*0.45})`:`rgba(20,14,8,${0.2+R()*0.3})`;g.beginPath();g.ellipse(x,y,0.6+R()*R()*5,0.5+R()*R()*2.4,R()*3,0,7);g.fill()}
    for(let i=0;i<5*n;i++){const x=r.x+R()*r.w,y=r.y+R()*r.h;g.strokeStyle='rgba(230,210,170,0.14)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-0.5)*50,y+(R()-0.5)*16);g.stroke()}
    const q=g.createLinearGradient(0,r.y,0,r.y+r.h);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(30,18,6,0.28)');g.fillStyle=q;g.fillRect(r.x,r.y,r.w,r.h);g.restore()};
  let n=0;
  for(const r of RECT.values()){
    const {x,y,w,h,kind,text}=r,cy=y+h/2;
    if(kind==='tavern'){
      const col=BOARDS[n%BOARDS.length];board(r,col,'#b98d3c');picture(g,r.pic,x,y,h,col);
      words(text,x+h+(w-h)/2-4,cy,w-h-34,h*0.56,gilt,{shadow:'rgba(0,0,0,0.75)'});wear(r,0.7);n++;
    }else if(kind==='shop'){
      const i=(r.x/w+r.y/h|0)%4,dark=i<2;board(r,['#1c2f3a','#3b140f','#d9c79c','#cdb27a'][i],dark?'#c9a860':'#4a2a10');
      words(text,x+w/2,cy,w-32,h*(r.family?0.5:0.66),dark?'#f0dfae':'#2a150a',{italic:r.family,shadow:dark?'rgba(0,0,0,0.7)':null,spread:r.family?0:2});wear(r,0.8);
    }else if(kind==='carved'){
      // only the cut: a dark face with the light catching its lower edge
      words(text.toUpperCase(),x+w/2,cy,w-24,h*0.66,'#3b3022',{light:'rgba(255,250,235,0.95)',spread:4});
    }else if(kind==='plate'){
      board(r,'#143a40','#e8ddb8');words(text,x+w/2,cy,w-44,h*0.56,'#f2e8c4',{shadow:'rgba(0,0,0,0.6)'});wear(r,0.5);
    }else{
      board(r,kind==='guard'?'#6a120c':kind==='district'?'#d6c396':'#2c2414',kind==='district'?'#4a2a10':kind==='guard'?'#b9bcc0':'#c9a860');
      words(text,x+w/2,cy,w-40,h*0.62,kind==='district'?'#26140a':kind==='guard'?'#e6e6e2':gilt,{shadow:kind==='district'?null:'rgba(0,0,0,0.75)',spread:1});wear(r,0.6);
    }
  }
  return c;
}
// a tavern's picture in the h x h square at (x,y): flat shapes, a light ground, a painter's plain hand
function picture(g,pic,x,y,h,col){
  g.save();g.translate(x+h/2,y+h/2);const s=h/100;g.scale(s,s);
  g.fillStyle='#d9c490';g.beginPath();g.arc(0,0,40,0,7);g.fill();g.strokeStyle='#8a6420';g.lineWidth=4;g.stroke();
  g.lineCap=g.lineJoin='round';
  const fill=(c,pts)=>{g.fillStyle=c;g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fill()};
  const line=(c,w,pts)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke()};
  const dot=(c,a,b,rx,ry=rx,rot=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(a,b,rx,ry,rot,0,7);g.fill()};
  const arc=(c,w,a,b,r,a0=0,a1=7)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(a,b,r,a0,a1);g.stroke()};
  const dk='#2b1a0c',red='#8e2416',blue='#1f4a86',green='#2d5c2a',wood='#6e431c',iron='#4a4a50',gold='#b8861e',cream='#f2e8cc';
  switch(pic){
    case 'horn':line(wood,13,[[-24,14],[-6,18],[12,8],[22,-14]]);line(wood,7,[[-24,14],[-30,8]]);dot(gold,23,-16,11,6,-0.4);for(let i=0;i<5;i++)line(dk,3,[[-26+i*8,30],[-26+i*8,24]]);break;
    case 'spear':line(wood,5,[[-28,28],[20,-20]]);fill(iron,[[16,-24],[31,-31],[24,-16]]);dot(green,-4,8,15,11);dot(green,-18,-2,8,7);dot(dk,-21,-4,2);line(green,4,[[-8,16],[-10,28]]);line(green,4,[[5,14],[9,27]]);line(green,5,[[8,6],[24,12],[30,4]]);break;
    case 'shield':fill(red,[[-22,-24],[22,-24],[20,6],[0,30],[-20,6]]);line(gold,4,[[-22,-24],[22,-24],[20,6],[0,30],[-20,6],[-22,-24]]);dot(dk,7,-4,7,5,0.5);line(dk,2,[[7,-4],[17,-12]]);break;
    case 'oar':line(wood,7,[[-24,-26],[12,10]]);dot(wood,19,18,9,17,-0.79);for(const [a,b] of [[-12,22],[24,-10],[-26,8],[6,-24]])fill(cream,[[a,b-6],[a+5,b],[a,b+6],[a-5,b]]);break;
    case 'wave':for(let i=0;i<3;i++){arc(blue,6,-20,8+i*10,13,3.4,6);arc(blue,6,6,8+i*10,13,3.4,6)}dot(dk,4,-10,16,10,-0.2);dot(dk,18,-20,7);dot(cream,20,-22,2);break;
    case 'net':for(let i=-24;i<=24;i+=12){line(dk,2.5,[[i-12,-28],[i+12,28]]);line(dk,2.5,[[i+12,-28],[i-12,28]])}dot(blue,0,0,13,7);fill(blue,[[11,0],[22,-7],[22,7]]);break;
    case 'anchor':line(iron,7,[[0,-22],[0,26]]);line(iron,6,[[-14,-12],[14,-12]]);arc(iron,4,0,-27,6);arc(iron,7,0,4,23,0.35,2.8);fill(iron,[[-27,14],[-17,9],[-18,21]]);fill(iron,[[27,14],[17,9],[18,21]]);break;
    case 'pearl':fill(blue,[[-30,6],[0,-16],[30,6],[18,22],[-18,22]]);fill('#8aa9c8',[[-26,8],[0,-4],[26,8],[14,18],[-14,18]]);dot(cream,0,5,12);dot('#fff',-4,1,4);break;
    case 'book':fill(red,[[-30,-12],[0,-4],[30,-12],[30,18],[0,28],[-30,18]]);fill(cream,[[-26,-18],[0,-8],[0,22],[-26,14]]);fill(cream,[[26,-18],[0,-8],[0,22],[26,14]]);for(let i=0;i<4;i++){line(dk,1.5,[[-21,-9+i*6],[-5,-3+i*6]]);line(dk,1.5,[[21,-9+i*6],[5,-3+i*6]])}break;
    case 'quill':dot(dk,-10,16,15,13);fill(iron,[[-18,6],[-2,6],[-4,0],[-16,0]]);dot(cream,14,-12,8,22,0.7);line(wood,3,[[-8,6],[26,-28]]);break;
    case 'anvil':fill(iron,[[-26,-8],[24,-8],[24,2],[10,4],[8,14],[18,24],[-18,24],[-8,14],[-10,4],[-30,-2]]);dot(gold,12,-20,7,9);line(cream,2,[[-22,-5],[20,-5]]);break;
    case 'hammer':dot(gold,4,14,26,14);for(let i=-1;i<2;i++)line(wood,3,[[i*11-4,6],[i*11+4,16]]);line(wood,6,[[-22,6],[10,-20]]);fill(iron,[[1,-30],[24,-8],[16,0],[-7,-22]]);break;
    case 'cup':fill(gold,[[-20,-22],[20,-22],[13,4],[3,10],[3,20],[15,26],[-15,26],[-3,20],[-3,10],[-13,4]]);line(cream,3,[[-13,-18],[-9,-2]]);dot(red,0,-22,19,4);break;
    case 'flat':fill(wood,[[-22,4],[-4,-10],[18,-6],[26,10],[6,18],[-18,16]]);line(dk,3,[[-4,-10],[-10,-22],[2,-18]]);line(dk,2,[[-12,4],[-6,10]]);dot(dk,16,26,5,3);break;
    case 'step':fill(iron,[[-30,26],[-30,12],[-10,12],[-12,-4],[10,-2],[8,-20],[30,-18],[30,26]]);line(cream,3,[[-30,12],[-10,12]]);line(cream,3,[[-12,-4],[10,-2]]);line(cream,3,[[8,-20],[30,-18]]);break;
    case 'heart':dot(red,-10,-8,13);dot(red,10,-8,13);fill(red,[[-22,-3],[22,-3],[0,26]]);dot(cream,-12,-13,4);break;
    case 'gobum':dot(blue,0,6,22,19);dot(blue,-14,-14,8);dot(blue,14,-14,8);dot(cream,-8,0,6);dot(cream,8,0,6);dot(dk,-7,1,3);dot(dk,9,1,3);arc(dk,3,0,8,9,0.3,2.8);dot(blue,-18,24,8,5);dot(blue,18,24,8,5);break;
    case 'bruskav':dot(wood,4,10,26,15);dot(wood,-22,12,11,10);arc(cream,4,-24,0,9,1.8,4.2);arc(dk,2,-25,11,4,0.2,2.9);for(const a of [-6,8,20])line(dk,5,[[a,22],[a,27]]);words(g,'z z',8,-14,cream);break;
    case 'purse':dot(wood,0,9,23,20);fill(wood,[[-11,-8],[-17,-24],[0,-17],[17,-24],[11,-8]]);line(gold,4,[[-13,-9],[13,-9]]);dot(gold,0,10,8);dot(dk,-20,-6,8,5);dot(cream,-23,-7,2);break;
    case 'bough':line(wood,7,[[-30,16],[-4,2],[28,-14]]);for(const [a,b] of [[-14,-4],[6,-18],[10,8],[24,2],[-24,6]]){for(let i=0;i<5;i++)dot('#c4527a',a+Math.cos(i*1.26)*6,b+Math.sin(i*1.26)*6,4.5);dot(gold,a,b,3)}break;
    case 'moon':dot(blue,0,0,33);dot(cream,0,0,22);dot(blue,11,-6,17);dot(cream,-14,-4,2.5);arc(dk,2.5,-12,-5,5,0.2,2.9);break;
    case 'wheel':arc(wood,8,0,0,26);for(let i=0;i<8;i++){const a=i*0.785;line(wood,4,[[0,0],[Math.cos(a)*24,Math.sin(a)*24]])}dot(iron,0,0,7);arc(iron,2,0,0,31);break;
    case 'barrel':dot(wood,0,0,23,30);for(const b of [-17,0,17])line(iron,4,[[-21,b],[21,b]]);words(g,'XII',0,-6,cream);break;
    case 'tree':line(wood,9,[[0,28],[0,0]]);dot(green,0,-12,22,18);dot(green,-17,0,13);dot(green,17,0,13);for(const [a,b] of [[-10,-16],[8,-20],[14,-4],[-18,2],[0,-4]])dot(gold,a,b,3.5);break;
    case 'well':fill(iron,[[-26,6],[26,6],[22,26],[-22,26]]);dot(blue,0,6,26,8);arc(cream,2,0,6,16,0,3.1);line(wood,4,[[-22,6],[-22,-18]]);line(wood,4,[[22,6],[22,-18]]);fill(red,[[-30,-16],[0,-32],[30,-16]]);break;
    case 'eclipse':dot(dk,0,0,32);for(let i=0;i<14;i++){const a=i*0.449;line(gold,3,[[Math.cos(a)*17,Math.sin(a)*17],[Math.cos(a)*29,Math.sin(a)*29]])}dot(gold,0,0,19);dot(dk,2,-1,17);break;
    case 'stairs':for(let i=0;i<7;i++)fill(i&1?wood:iron,[[-28+i*8,26],[-28+i*8,20-i*7],[-20+i*8,20-i*7],[-20+i*8,26]]);break;
    case 'fire':fill(iron,[[-30,28],[-30,-20],[30,-20],[30,28],[20,28],[20,-8],[-20,-8],[-20,28]]);fill(red,[[-16,24],[-10,2],[-4,10],[2,-6],[8,10],[13,4],[16,24]]);fill(gold,[[-8,24],[-2,10],[2,16],[6,8],[10,24]]);line(wood,6,[[-17,26],[17,26]]);break;
    case 'bridge':for(const b of [-10,18]){line(wood,7,[[-32,b],[32,b]]);for(const a of [-16,16])arc(wood,5,a,b+12,11,3.3,6.1)}line(blue,3,[[-24,4],[24,4]]);break;
    case 'kettle':dot('#a8521c',0,6,22,18);fill('#a8521c',[[-16,-6],[16,-6],[10,-14],[-10,-14]]);dot(dk,0,-17,4);line('#a8521c',7,[[18,4],[32,-10]]);arc(dk,4,0,-6,20,3.5,5.9);dot('#e8a060',-9,0,5,7);break;
    case 'table':fill(wood,[[-32,-4],[32,-4],[28,6],[-28,6]]);for(const a of [-22,22])line(wood,5,[[a,6],[a,26]]);for(const a of [-16,0,16])fill(gold,[[a-4,-18],[a+4,-18],[a+4,-5],[a-4,-5]]);break;
    case 'goose':dot(cream,2,10,21,13,-0.2);line(cream,8,[[-10,4],[-18,-10],[-12,-22]]);dot(cream,-12,-22,7);fill(gold,[[-18,-24],[-31,-19],[-17,-18]]);dot(dk,-12,-24,1.8);line(gold,4,[[-2,21],[-8,30]]);line(gold,4,[[9,20],[18,25],[24,18]]);fill(cream,[[8,2],[30,-12],[22,10]]);break;
    case 'sail':line(wood,4,[[-4,-30],[-4,16]]);fill(cream,[[-1,-28],[26,10],[-1,10]]);fill(cream,[[-7,-20],[-26,10],[-7,10]]);fill(red,[[4,-8],[13,-5],[11,4],[2,2]]);fill(wood,[[-30,14],[30,14],[18,28],[-20,28]]);break;
    case 'lamp':fill(gold,[[-18,-14],[0,-30],[18,-14]]);fill(red,[[-13,-12],[13,-12],[13,18],[-13,18]]);dot('#ffb060',0,4,6,10);for(const a of [-13,0,13])line(gold,3,[[a,-12],[a,18]]);line(gold,7,[[-17,21],[17,21]]);break;
    case 'sun':for(let i=0;i<8;i++){const a=i*0.785;line(gold,7,[[Math.cos(a)*20,Math.sin(a)*20],[Math.cos(a)*32,Math.sin(a)*32]])}dot(gold,0,0,18);words(g,'8',0,0,dk);break;
    case 'mast':line(wood,6,[[-14,24],[10,-30]]);line(wood,3,[[-12,-16],[20,-2]]);fill(cream,[[-10,-14],[18,-2],[8,14],[-16,2]]);for(const b of [24,30])line(blue,4,[[-28,b],[-10,b-4],[10,b],[28,b-4]]);break;
    default:dot(col,0,0,20);
  }
  g.restore();
}
function words(g,t,x,y,c){g.fillStyle=c;g.font=`700 18px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y)}
