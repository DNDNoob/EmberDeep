// Every sign in Aritor: what the signs say and show, where each lies on the one shared atlas, and the painting of that atlas at load
// time (docs/aritor.md "Signs"). Pure but for signCanvas(), which needs a page: the plan's worker reads the names, material.js wraps the
// canvas in a texture, and signFace() lays a lettered face into any mesh of the city's format (material id SIGN).
//   signRect(key) -> {u0,v0,u1,v1,aspect}      signFace(kit,key,x,y,z,w,h,{pic})  a face at (x,y,z) looking -z, never mirrored
//   nameStores(stores)   gives each store record its `sign` key                  signCanvas(document,scale) -> the painted atlas
//   hangKey(key) -> the hanging board for a store's sign, a trade, a place      boardShape(key) -> its outline [[u,v]..], both on the atlas
//   pictureOf(key) -> the picture that stands for it (sign-art.js)               tellSign(key) -> "a pretzel": what to look for, in words
// Most people here cannot read, so whatever has a name has a picture too, the same one everywhere. The lettering is painted stroke by stroke
// (sign-hand.js), never set in type.
import {mulberry32} from '../lib/rng.js';
import {write} from './sign-hand.js';
import {paintSymbol} from './sign-art.js';

export const SIGN=16;
const SIZE=4096,TALL=3072,LEFT=2048;   // lettering in the left half, hanging boards in the right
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
// each trade: the short word, and the one family that has its name on the board
export const SHOPS={baker:['Baker','Orrin Brothers, Bakers'],butcher:['Butcher','Haddo & Sons, Butchers'],fish:['Fishmonger',"Sela's Daughters, Fish"],cloth:['Cloth','Dorvan & Daughters, Cloth'],
  potter:['Potter','The Vesh Family, Pots'],books:['Bookbinder','Amarel & Son, Bookbinders'],smith:['Smith','Brakka & Daughter, Smiths'],lanterns:['Lanterns','Iloro & Sons, Lanterns'],
  apothecary:['Apothecary',"Mother Quill's Remedies"],wine:['Vintner','Castavel & Daughters, Wine'],jewels:['Jeweler','Tamsin Sisters, Jewels'],armor:['Armorer','Korr & Sons, Armorers'],
  rope:['Ropemaker','Nyland & Daughters, Rope'],barber:['Barber','Ilvane & Sons, Barbers'],secondhand:['Secondhand',"Old Pim's Odds and Ends"],flowers:['Flowers','The Liriel Sisters, Flowers'],
  general:['General Store','']};   // (no family has one yet)
// key: [words, how it is made]. carved: cut into stone (only the letters are on the atlas); painted: a board; plate: enamel
// [words, how it is made, its picture]
export const PLACE_SIGNS={
  library:['Library of Aritor','carved','library'],barbitseum:['Barbitseum','carved','barbitseum'],tega:['Tega School','carved','tega'],westgate:['West Gate','carved','westgate'],square:['Public Square','carved','square'],
  guard:['City Guard','guard','guard'],harbor:['Harbor','painted','harbor'],fishmarket:['Fish Market','painted','mfish'],
  'm.food':['Food Market','painted','mfood'],'m.veg':['Vegetable Market','painted','mveg'],'m.cloth':['Cloth Market','painted','mcloth'],'m.books':['Book Market','painted','mbooks'],'m.jewels':['Jewel Market','painted','mjewels'],
  'm.arms':['Arms Market','painted','marms'],'m.tools':['Tool Market','painted','mtools'],'m.rope':['Rope Market','painted','mrope'],'m.secondhand':['Secondhand Market','painted','msecond'],'m.flowers':['Flower Market','painted','mflowers'],
  ring:["Gado's Thoroughfare",'plate','ringroad'],flips:['Flip Books','painted','flips'],
  'd.old':['Old Town','district','old'],'d.college':['College Quarter','district','college'],'d.market':['Market Quarter','district','market'],'d.smith':["Smiths' Quarter",'district','smith'],'d.harbor':['Harbor','district','harbor'],
  'd.shipyard':['Shipyards','district','shipyard'],'d.arena':['Arena Quarter','district','barbitseum'],'d.noble':['Noble Quarter','district','noble'],'d.villa':['Villas','district','villa'],'d.south':['Southside','district','south'],
  // where the lake ferries call (ferry.js)
  'y.harbor':['Island Ferry','painted','ferry'],'y.basket':['Basket Farm','painted','basket'],'y.raft':['Little Raft','painted','raft'],'y.old':['The Old Island','painted','stump'],'y.rows':['Long Rows','painted','rows'],
  'y.purple':['Purple Hill','painted','purplehill'],'y.lantern':['Lantern Isle','painted','lanternisle'],'y.weaver':["Weaver's Isle",'painted','weaver'],
  // where the carriages call on the ring (carriages.js)
  'c.palace':['Palace Steps','plate','palace'],'c.tower':['Tower Avenue','plate','sercie'],'c.south':['South Reach','plate','southreach'],'c.east':['East Avenue','plate','east'],'c.hill':['Arena Hill','plate','hill'],
  'c.arena':['Arena Gate','plate','arena'],'c.college':['College Gate','plate','college'],'c.market':['Market Gate','plate','market'],'c.middle':['Middle Avenue','plate','middle'],'c.harbor':['Harbor Road','plate','harbor'],'c.noble':['Noble Gate','plate','noble'],
  restroom:['Public Restroom','carved','restroom'],
  // the other fighting schools (arena/)
  'k.kalon':['Kalon School','carved','kalonschool'],'k.tomah':['Tomah School','carved','tomahschool'],'k.fraya':['Fraya School','carved','frayaschool'],
  // the streets that have a name of their own ('road.' + the road's id in map.js), on the corners of their houses (street-signs.js) and on the
  // journal's map. The ring and the Elbow are named in the books; the rest are called after where they go
  'road.elbow':['The Elbow','plate','elbow'],'road.harbor':['Harbor Road','plate','harbor'],'road.middle':['Middle Avenue','plate','middle'],'road.east':['East Avenue','plate','east'],'road.sercie':['Tower Avenue','plate','sercie'],
  'road.gate':['Gate Road','plate','westgate'],'road.north':['North Road','plate','north'],'road.vista':['Vista Road','plate','vista'],'road.south':['South Reach','plate','southreach'],'road.upper':['Upper Road','plate','upper'],
  'road.market':['Market Road','plate','market'],'road.arena':['Arena Road','plate','arena'],'road.noble':['Noble Road','plate','noble'],
  // where the boat and the cart between the city and the village on Setil's southwest cove call (village-ferry.js, village-cart.js). The village
  // has no name yet: when it gets one, it goes here
  'y.cove':['Village Ferry','painted','villageboat'],'y.city':['City Ferry','painted','cityboat'],'v.city':['Village Cart','painted','villagecart'],'v.green':['City Cart','painted','citycart'],
};
// the public houses that only have a board hung out over their door (civic/*.js `hang`): [words, picture]
export const HOUSE_SIGNS={barracks:['Barracks','barracks'],dungeon:['Dungeon','dungeon'],slavemarket:['Slave Market','slavemarket'],slavequarters:['Slave Quarters','slavequarters'],scholarsguild:['Scholars Guild','scholarsguild'],
  smithsguild:['Smithing Guild','smithsguild'],granary:['Grain Stores','granary'],embassy:['Embassy','embassy'],bathhouse:['Bathhouse','bathhouse'],healer:['Healer','healer'],customs:['Customs House','customs'],mint:['Mint','mint'],
  cemetery:['Cemetery','cemetery'],playhouse:['Playhouse','playhouse'],inn:['Inn','inn'],carriage:['Carriages','carriage'],
  'temple.gado':['Temple of Gado','gado'],'temple.tega':['Temple of Tega','tega_'],'temple.kalon':['Temple of Kalon','kalon'],'temple.ari':['Temple of Ari','ari'],'temple.vando':['Temple of Vando','vando'],'temple.tomah':['Temple of Tomah','tomah'],'temple.fraya':['Temple of Fraya','fraya'],
  stables:['Stables','stables'],post:['Dragon Post','post']};   // (where mounts are sold: mounts/yards.js)

// ---- where each lies: the lettering of places at the left, the hanging boards at the right ----
const RECT=new Map(),cell=(key,i,cols,x0,y0,w,h,o)=>RECT.set(key,{x:x0+(i%cols)*w,y:y0+(i/cols|0)*h,w,h,...o});
const PH=88,BW=186,BH=236;
Object.entries(PLACE_SIGNS).forEach(([key,[text,form,pic]],i)=>cell(key,i,4,0,0,512,PH,{kind:form,text,pic}));
// a hanging board: the picture large, the name small under it. h.<trade>, h.f.<trade> (a family's shop), h.t<n> (taverns), h.<place>
const SHAPES={
  arch:[[0,0],[1,0],[1,.80],[.95,.89],[.83,.955],[.67,.99],[.5,1],[.33,.99],[.17,.955],[.05,.89],[0,.80]],
  ogee:[[0,0],[1,0],[1,.80],[.87,.835],[.76,.92],[.64,.98],[.5,1],[.36,.98],[.24,.92],[.13,.835],[0,.80]],
  gable:[[0,0],[1,0],[1,.83],[.5,1],[0,.83]],
  notch:[[.09,0],[.91,0],[1,.07],[1,.93],[.91,1],[.09,1],[0,.93],[0,.07]],
  tongue:[[0,.13],[.12,.05],[.3,.01],[.5,0],[.7,.01],[.88,.05],[1,.13],[1,1],[0,1]],
};
const HUNG=new Map();   // key -> {text,pic,shape,kind}
{const KINDS=Object.keys(SHAPES);let n=0;
  for(const [t,[word]] of Object.entries(SHOPS))HUNG.set('h.'+t,{text:word,pic:t,shape:KINDS[n++%3],kind:'trade'});
  // the shops of the families that everybody knows by name
  for(const [t,[,family]] of Object.entries(SHOPS))if(family)HUNG.set('h.f.'+t,{text:family.split(',')[0],pic:t,shape:HUNG.get('h.'+t).shape,kind:'trade'});
  HUNG.set('h.leather',{text:'Leather',pic:'boot',shape:KINDS[1],kind:'trade'});   // (no such store: for the open shop fronts of ordinary houses)
  TAVERNS.forEach(([name,pic],i)=>HUNG.set('h.t'+i,{text:name,pic,shape:KINDS[(i*2+1)%5],kind:'tavern'}));
  for(const k of ['library','barbitseum','tega','k.kalon','k.tomah','k.fraya','guard','harbor','restroom','y.harbor','square','westgate',...Object.keys(PLACE_SIGNS).filter(k=>/^m\.|^fishmarket/.test(k))])HUNG.set('h.'+k,{text:PLACE_SIGNS[k][0],pic:PLACE_SIGNS[k][2],shape:/^m\.|^fishmarket/.test(k)?'notch':'arch',kind:/^m\.|^fishmarket/.test(k)?'market':'house'});
  for(const [k,[text,pic]] of Object.entries(HOUSE_SIGNS))if(k!=='post')HUNG.set('h.'+k,{text,pic,shape:k.startsWith('temple')?'gable':'arch',kind:k.startsWith('temple')?'temple':'house'});
  // the streets' and the quarters' own, all of one make, so that nobody takes them for a shop's
  for(const k of Object.keys(PLACE_SIGNS).filter(k=>/^road\.|^ring$|^d\./.test(k)))HUNG.set('h.'+k,{text:PLACE_SIGNS[k][0],pic:PLACE_SIGNS[k][2],shape:'notch',kind:k.startsWith('d.')?'quarter':'street'});
  let i=0;for(const [k,o] of HUNG)cell(k,i++,11,LEFT,0,BW,BH,{...o,hung:true});
  // (the right half is full: these lie along the foot of the left one)
  i=0;for(const k of ['y.cove','y.city','v.city','v.green','post']){const [text,,pic]=PLACE_SIGNS[k]||[HOUSE_SIGNS[k][0],,HOUSE_SIGNS[k][1]],o={text,pic,shape:'ogee',kind:'house'};HUNG.set('h.'+k,o);cell('h.'+k,i++,11,0,TALL-BH,BW,BH,{...o,hung:true})}}
export const atlasFits=()=>[...RECT.values()].every(r=>r.x+r.w<=(r.hung?SIZE:LEFT)&&r.y+r.h<=(r.hung?TALL:TALL-BH));
export const signKeys=()=>[...RECT.keys()];

export function signRect(key,pic=false){
  const r=RECT.get(key);if(!r)return null;const w=pic?r.h:r.w,e=r.hung?2:1;
  // a pixel inside the cell, so the mip levels do not pull the neighbor in
  return {u0:(r.x+e)/SIZE,u1:(r.x+w-e)/SIZE,v0:1-(r.y+r.h-e)/TALL,v1:1-(r.y+e)/TALL,aspect:(w-2*e)/(r.h-2*e)};
}
export const hangKey=key=>{const k='h.'+(/^s\./.test(key)?key.slice(2):key);return HUNG.has(k)?k:null};
export const boardShape=key=>SHAPES[HUNG.get(key)?.shape]||SHAPES.arch;
export const pictureOf=key=>(HUNG.get(key)||RECT.get(key))?.pic||null;
const BASES={carved:[0.62,0.58,0.50],painted:[0.20,0.12,0.06],plate:[0.03,0.08,0.10],district:[0.20,0.12,0.06],guard:[0.25,0.02,0.015]};
// a lettered face of w x h (h may be left out: the lettering's own shape), centered at (x,y,z), looking -z. `color` is the stone under carving
// `round`: only the picture of a hanging board, on a disc w across
export function signFace(k,key,x,y,z,w,h,{pic=false,round=false,color=null,ao=1}={}){
  const q=signRect(key,pic);if(!q)return;h??=w/q.aspect;const r=RECT.get(key),keep=[k.id,k.color,k.y,k.ao],W=k.W;
  k.win(null).mat(SIGN,{color:color||BASES[r.kind]||BASES.painted,y:r.hung?0.8:r.kind==='plate'?1:0,ao});
  if(r.hung&&round){const at=i=>{const a=i/10*Math.PI*2+0.31,c=Math.cos(a),n=Math.sin(a);return [[x-c*w/2,y+n*w/2,z],[q.u0+(q.u1-q.u0)*(0.5+c*0.39),q.v1-(q.v1-q.v0)*(0.41-n*0.39*q.aspect)]]},m=[x,y,z],mu=[(q.u0+q.u1)/2,q.v1-(q.v1-q.v0)*0.41];
    for(let i=0;i<10;i++){const a=at(i+1),b=at(i);k.tri(m,a[0],b[0],[mu,a[1],b[1]])}
  }else if(r.hung){   // cut to the board's own outline, so its corners are air
    const P=boardShape(key).map(([a,b])=>[[x+w/2-a*w,y-h/2+b*h,z],[q.u0+(q.u1-q.u0)*a,q.v0+(q.v1-q.v0)*b]]),m=[[x,y,z],[(q.u0+q.u1)/2,(q.v0+q.v1)/2]];
    for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];k.tri(m[0],a[0],b[0],[m[1],a[1],b[1]])}
  }else k.quad([x+w/2,y-h/2,z],[x-w/2,y-h/2,z],[x-w/2,y+h/2,z],[x+w/2,y+h/2,z],{uv:[[q.u0,q.v0],[q.u1,q.v0],[q.u1,q.v1],[q.u0,q.v1]]});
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

// ---- what to look for, in words: for people who point the way to somebody who may not read ----
const TOLD={baker:'a pretzel',butcher:'a ham',fish:'a blue fish',cloth:'a blue shirt',potter:'a jug',books:'a red book',smith:'an anvil',lanterns:'a lantern',apothecary:'a mortar and pestle',wine:'grapes',jewels:'a ring',armor:'a breastplate',
  rope:'a coil of rope',boot:'a boot',barber:'a comb and shears',secondhand:'an old chair',flowers:'a pink flower',general:'a sack and a lantern',guard:'a red shield and two spears',barracks:'a helmet',dungeon:'a barred door',slavemarket:'shackles and coins',
  slavequarters:'a shackle under a roof',scholarsguild:'a scroll',smithsguild:'a hammer and tongs',granary:'a sheaf of grain',embassy:'three linked rings',bathhouse:'a steaming tub',healer:'a leaf in a hand',customs:'a key',mint:'a stack of coins',
  cemetery:'a gravestone',playhouse:'two masks',inn:'a bed',carriage:'a carriage',stables:'a horse in a horseshoe',post:'a small dragon carrying a letter',restroom:'three waves and a sponge on a stick',library:'an open book',barbitseum:'two swords over an arch',tega:'a white fist on black',kalonschool:'a flame on red',
  tomahschool:'a moon on purple',frayaschool:'a white bird on green',harbor:'an anchor',ferry:'a boat',westgate:'a gate',square:'a fountain',palace:'a crown',sercie:'a tower with a shining stone',
  gado:'the sun',tega_:'two hands holding up a rock',kalon:'a flame and a sword',ari:'a green bowl of water',vando:'an eye in a crystal ball',tomah:'a moon on a purple shield',fraya:'a white bird',
  horn:'a horn with five marks',spear:'a skotter and a spear',shield:'a dented shield',oar:'an oar',wave:'waves',net:'a net',anchor:'an anchor lying down',pearl:'a pearl',book:'an open book',quill:'a quill',anvil:'an anvil',hammer:'a hammer and a loaf',
  cup:'a gold cup',flat:'an empty purse',step:'a crooked step',heart:'a red heart',gobum:'a blue gobum',bruskav:'a sleeping bruskav',purse:'a padayipm\'s purse',bough:'a flowering bough',moon:'a winking moon',wheel:'a wheel',barrel:'a barrel',
  tree:'a tree',well:'a well',eclipse:'an eclipse',stairs:'seven stairs',fire:'a hearth',bridge:'two bridges',kettle:'a copper kettle',table:'a long table',goose:'a goose',sail:'a patched sail',lamp:'a lamp',sun:'a sun with an eight in it',mast:'a leaning mast',
  mfood:'a steaming bowl under an awning',mveg:'carrots under an awning',marms:'crossed swords under an awning',mtools:'a hammer and a saw under an awning',mfish:'two fish under an awning',mcloth:'rolls of cloth under an awning',
  mbooks:'three books under an awning',mjewels:'three jewels under an awning',mrope:'a coil of rope under an awning',msecond:'an old chair under an awning',mflowers:'flowers under an awning',villageboat:'a boat and a cottage',cityboat:'a boat and a tower',villagecart:'a cart and a cottage',citycart:'a cart and a tower'};
export const tellSign=key=>{const h=hangKey(key);return h&&TOLD[pictureOf(h)]||''};

/* ---------- the painting ---------- */
const BOARDS=['#1d3a2c','#4a1712','#182648','#141110','#5a370f','#3a1d35','#123a3c'];
// light grounds a picture stands out on, and the few pictures that are pale themselves and want a deep one
const FIELDS=['#e2d2a4','#e6c98a','#cfd9d0','#e0c0a2','#c8d4dc','#e8dcc0'],DEEP={goose:'#3f7288',sail:'#44758c',apothecary:'#4b7a68',college:'#47708a',playhouse:'#6d2c36',inn:'#4b5f8c',fraya:'#5a86a4',barber:'#35707a',library:'#4f7690',north:'#5d8456',
  palace:'#7a2a24',moon:'#d8c48e',vista:'#5d8456',villa:'#6f97a8',tega_:'#dcc79a'};
// `scale` 1 paints it full size (4096 x 3072); smaller for weaker cards
export function signCanvas(doc=document,scale=1){
  const c=doc.createElement('canvas');c.width=SIZE*scale;c.height=TALL*scale;const g=c.getContext('2d',{willReadFrequently:true})||c.getContext('2d'),R=mulberry32(33);g.scale(scale,scale);
  const gilt=(a,b)=>{const q=g.createLinearGradient(0,a,0,b);q.addColorStop(0,'#ffe9a8');q.addColorStop(0.45,'#ecc05a');q.addColorStop(0.6,'#c8943a');q.addColorStop(1,'#f0c860');return q};
  // the painter of a sign: its own brush, slant and steadiness
  let hand=0.3;const words=(text,x,y,w,h,color,o={})=>{hand=(hand+0.381966)%1;write(g,text,x,y,w,h,{color,hand,R,...o})};
  // a painted board: planks, their grain, the ground laid over them with a broad brush, a line round the edge put on by eye
  const board=(r,col,line,grain=1)=>{g.fillStyle=col;g.fillRect(r.x,r.y,r.w,r.h);
    for(let i=0;i<r.h*0.45*grain;i++){g.fillStyle=R()<0.5?'rgba(255,240,210,0.05)':'rgba(0,0,0,0.075)';const x=r.x+(R()*1.3-0.3)*r.w;g.fillRect(Math.max(r.x,x),r.y+R()*r.h,Math.min(r.x+r.w-Math.max(r.x,x),r.w*(0.2+R()*0.7)),0.8+R()*2.6)}
    if(line)rim([[r.x+6,r.y+6],[r.x+r.w-6,r.y+6],[r.x+r.w-6,r.y+r.h-6],[r.x+6,r.y+r.h-6]],line,3)};
  const rim=(pts,color,w)=>{g.strokeStyle=color;g.lineJoin=g.lineCap='round';const n=pts.length;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.round(l/26));g.beginPath();g.lineWidth=w*(0.75+R()*0.5);g.moveTo(a[0]+(R()-0.5),a[1]+(R()-0.5));
      for(let q=1;q<=k;q++)g.lineTo(a[0]+(b[0]-a[0])*q/k+(R()-0.5)*1.5,a[1]+(b[1]-a[1])*q/k+(R()-0.5)*1.5);g.stroke()}};
  // weather: flecks where the paint has let go along the grain, scratches, grime along the foot
  const wear=(r,n=1)=>{g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
    for(let i=0;i<100*n*r.w*r.h/36000;i++){const edge=R()<0.55,x=r.x+R()*r.w,y=r.y+(edge?(R()<0.5?R()*R()*16:r.h-R()*R()*16):R()*r.h),long=R()*R()*7;g.fillStyle=R()<0.7?`rgba(112,84,54,${0.3+R()*0.5})`:`rgba(24,16,8,${0.2+R()*0.3})`;g.beginPath();g.ellipse(x,y,0.7+long,0.5+R()*1.5,(R()-0.5)*0.25,0,7);g.fill()}
    for(let i=0;i<4*n;i++){const x=r.x+R()*r.w,y=r.y+R()*r.h;g.strokeStyle='rgba(230,210,170,0.16)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-0.5)*50,y+(R()-0.5)*16);g.stroke()}
    const q=g.createLinearGradient(0,r.y,0,r.y+r.h);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(30,18,6,0.28)');g.fillStyle=q;g.fillRect(r.x,r.y,r.w,r.h);g.restore()};
  // the picture in its light square at the left end of a lettered board
  const square=(r,pic,n)=>{const m=7,s=r.h-2*m,q={x:r.x+m+2,y:r.y+m,w:s,h:s};g.save();g.beginPath();g.rect(q.x,q.y,q.w,q.h);g.clip();board(q,DEEP[pic]||FIELDS[n%FIELDS.length],null,0.7);g.restore();paintSymbol(g,pic,q.x+s/2,q.y+s/2,s*0.97,{R})};
  let n=0;
  for(const r of RECT.values()){
    const {x,y,w,h,kind,text,pic}=r,cy=y+h/2,tx=x+h+(w-h)/2-3,tw=w-h-32;n++;
    if(r.hung){hangingBoard(r,n);continue}
    if(kind==='carved'){
      // only the cut: a dark hollow with the light catching its lower edge
      const o={heavy:0.92,steady:1.05,hand:0.62};paintSymbol(g,pic,x+h/2,cy,h*0.94,{R,carved:true});
      const seed=n*77+5;write(g,text,tx+1.6,cy+2.2,tw,h*0.66,{...o,R:mulberry32(seed),color:'rgba(255,250,235,0.95)'});write(g,text,tx,cy,tw,h*0.66,{...o,R:mulberry32(seed),color:'#3b3022'});
    }else if(kind==='plate'){
      board(r,'#143a40','#e8ddb8',0.5);square(r,pic,0);words(text,tx,cy,tw,h*0.6,'#f2e8c4',{shade:'rgba(0,0,0,0.6)',steady:0.75});wear(r,0.6);
    }else{
      const light=kind==='district';board(r,kind==='guard'?'#6a120c':light?'#d6c396':'#2c2414',light?'#4a2a10':kind==='guard'?'#b9bcc0':'#c9a860');square(r,pic,light?5:n);
      words(text,tx,cy,tw,h*0.64,light?'#26140a':kind==='guard'?'#e6e6e2':gilt,{shade:light?null:'rgba(0,0,0,0.75)',steady:0.6});wear(r,0.7);
    }
  }
  return c;
  function hangingBoard(r,n){
    const {x,y,w,h,pic,text,kind}=r,shape=SHAPES[r.shape].map(([a,b])=>[x+a*w,y+(1-b)*h]),cx=x+w/2,cy=y+h/2,inset=d=>shape.map(([a,b])=>[a+(a<cx-1?d:a>cx+1?-d:0),b+(b<cy?d:-d)]);
    const way=kind==='street',band=way?'#123f47':kind==='quarter'?'#3a2412':kind==='temple'?'#2a2018':kind==='house'?['#4a1712','#182648','#1d3a2c'][n%3]:kind==='market'?'#5a1a12':BOARDS[n%BOARDS.length],by=y+h*(r.shape==='tongue'?0.70:0.745);
    // bare wood at the edge, the ground, the dark band for the name
    board(r,'#4a2f18',null);g.save();g.beginPath();inset(7).forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.clip();
    board({x,y,w,h},way?'#1b5560':kind==='quarter'?'#7d5a34':DEEP[pic]||(kind==='temple'?'#efe6cc':FIELDS[(n*5+2)%FIELDS.length]),null);g.fillStyle=band;g.fillRect(x,by,w,h);for(let i=0;i<14;i++){g.fillStyle=R()<0.5?'rgba(255,240,210,0.06)':'rgba(0,0,0,0.12)';g.fillRect(x,by+R()*h*0.26,w,1+R()*3)}
    // a street's or a quarter's picture stands in a round of light ground
    const line=way?'#efe3bd':kind==='tavern'||kind==='temple'||kind==='quarter'?'#d2a24a':'#2b190b';
    if(way||kind==='quarter'){g.fillStyle=way?'#efe3bd':'#e2cf9c';g.beginPath();for(let i=0;i<40;i++){const t=i/40*Math.PI*2,q=h*0.352+(R()-0.5)*1.6;g.lineTo(cx+Math.cos(t)*q*1.04,y+h*0.375+Math.sin(t)*q)}g.fill();for(let i=0;i<16;i++){g.fillStyle='rgba(90,60,20,0.07)';g.fillRect(cx-h*0.25+R()*h*0.1,y+h*(0.12+R()*0.5),h*0.4,1+R()*3)}}
    g.restore();rim(inset(9),line,4);rim([[x+9,by],[x+w-9,by]],line,3.4);
    const top=r.shape==='gable'?0.055:r.shape==='arch'||r.shape==='ogee'?0.03:0;paintSymbol(g,pic,cx,y+h*(r.shape==='tongue'?0.36:0.385+top),h*(way||kind==='quarter'?0.56:r.shape==='gable'?0.60:0.655),{R});
    words(text,cx,(by+y+h*(r.shape==='tongue'?0.955:0.965))/2,w*(r.shape==='tongue'?0.76:0.84),h*0.185,'#f3e2b2',{shade:'rgba(0,0,0,0.7)',lines:2,steady:0.7,heavy:0.95});wear(r,0.8);
  }
}
