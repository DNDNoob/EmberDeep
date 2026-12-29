// How a crawler of Aritor looks: the saved `look` {v,face,body,cloth,second,over,height}, the starting one each people deals, and what it
// becomes for the full-length person. The face is a code of src/player-face.js; the lifelike head is drawn from it directly, and lookOf() turns
// the same face into the tint, hair color and style, and the nine NPC_FACES morphs of the body, so both pictures are one person. Pure (node loads it).
//   DYES, BODIES                 what the clothes page offers; cloth, second and over are indexes into DYES
//   bodiesFor(sex) sexOf(body)   the figures of a man ('m') or a woman ('f'), and whose a figure is
//   offers(sex,field)            what a face field offers them: the allowed choice indexes, false (no such row), or null (everything)
//   defaultLook(people,seed,sex) a believable starting look of that people, the same for the same seed; sex optional, and with it the face
//                                reads as that sex and a woman's figure follows her age
//   femaleBody(age)              the dress a woman of that face age (0..1) is dealt: the shawl figure is an older woman
//   cleanLook(v,people,sex)      a safe look from anything a save holds; with sex, one that is offered to them
//   lookOf(self)                 an aritorLook()-shaped object for personRecipe(), plus eyes (hex), ears ('pointed'|''), mustache (no beard), shaved, hairStyle (assets/figure-hair.js; none when shaved) and items (the saved look's `wear`, wardrobe.js)
import {PEOPLES,ARITOR_BODIES} from '../../assets/aritor-people.js';
import {SKIN_TONES,HAIR_COLORS,HAIR_STYLES,EYE_COLORS,FACE_FIELDS,STOPS,faceField,randomFace,faceCode,readFace} from '../../player-face.js';
import {mulberry32,hashStr} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';
import {cleanWear} from './extras.js';

export const DYES=[['Madder red',0x74352c],['Lake blue',0x3d5670],['Weld green',0x626442],['Ocher',0x9a7430],['Plum',0x594452],['Walnut',0x68493a],['Pine',0x36594a],['Undyed wool',0x9a8c74],
  ['Linen',0xdccbac],['Cream',0xeadfc4],['Sunset orange',0xb0602c],['Rose',0xa4606c],['Deep blue',0x243057],['Wine',0x5a2230],['Slate',0x55606a],['Charcoal',0x2e2c30]].map(([name,color])=>({name,color}));
// the figures a grown-up can wear (the children's and the guards' bodies are not offered); colors: which dye fields show on each, and their names
export const BODIES=[
  {id:'carter',label:'Tunic and jerkin',colors:[['cloth','Tunic'],['over','Jerkin']]},{id:'merchant',label:'Coat and sash',colors:[['cloth','Tunic'],['over','Coat']]},
  {id:'weaver',label:'Dress and apron',colors:[['cloth','Dress'],['second','Apron']]},{id:'matron',label:'Dress and shawl',colors:[['cloth','Dress'],['second','Shawl']]},
  {id:'robe',label:'Long robe',colors:[['cloth','Under-robe'],['over','Robe']]},{id:'gown',label:'Long gown',colors:[['cloth','Gown']]}
].map(b=>({...b,sex:ARITOR_BODIES[b.id].sex}));
const bodyOf=id=>BODIES.find(b=>b.id===id);
export const bodiesFor=sex=>BODIES.filter(b=>b.sex===sex);
export const sexOf=id=>bodyOf(id)?.sex||'m';
// what each sex is not offered on the face: choices by name, or (false) the whole row
export const NOT_OFFERED={m:{hair:['Top bun']},f:{hair:['Shaved'],beard:false}};
export function offers(sex,key){
  const rule=NOT_OFFERED[sex]?.[key];
  if(rule===undefined)return null;
  return rule&&faceField[key].choices.map((c,i)=>i).filter(i=>!rule.includes(faceField[key].choices[i]));
}

const rgb=h=>[h>>16&255,h>>8&255,h&255];
const nearest=(list,hex,skip=()=>false)=>{const [r,g,b]=rgb(hex);let best=0,d=1e12;list.forEach((c,i)=>{if(skip(c))return;const [x,y,z]=rgb(c.color),q=2*(x-r)**2+4*(y-g)**2+3*(z-b)**2;if(q<d){d=q;best=i}});return best};
const mixHex=(a,b,t)=>{const A=rgb(a),B=rgb(b);return A.reduce((h,v,i)=>h*256+Math.round(v+(B[i]-v)*t),0)};
const weighted=(list,r)=>{let q=r()*list.reduce((s,e)=>s+e[1],0);for(const [v,w] of list)if((q-=w)<0)return v;return list[0][0]};
const lin=h=>rgb(h).map(v=>{const c=v/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
const step=v=>Math.round(clamp(v,0,1)*STOPS)/STOPS;
const peopleRow=id=>PEOPLES[id]||PEOPLES.koshan;
// which sliders each axis of a people's face leans
const LEAN={heavy:['build'],bones:['cheekbones'],nose:['noseWidth','noseBridge'],nostrils:['noseWidth'],jaw:['jaw'],long:['faceLength'],lips:['lips'],brow:['brow']};
const DARK_EYES=[[0x4a2814,1]];
export const femaleBody=age=>age<=.5?'weaver':'matron';
// a face dealt for a sex asked for: how strong its features are (the dealt .1-.55 of a woman, .45-.9 of a man, squeezed), and how far
// a woman's jaw, chin, brow ridge and brows may go
const softer=v=>step(v*.35),stronger=v=>step(.7+(v-.5)*.75),WOMAN_MAX={jaw:.45,chin:.38,browRidge:.25,brows:.4};

export function defaultLook(people,seed=1,sex){
  const P=peopleRow(people),r=mulberry32(hashStr(String(people))^Math.imul((seed|0)+1,2654435761)),pick=n=>Math.floor(r()*n),face=randomFace(r);
  // the sex asked for, where the dealt face is the other: the partner of its starting face, its features mirrored (no extra draw of r,
  // so everything else is as dealt)
  if((sex==='m'||sex==='f')&&(face.masculine>.5)!==(sex==='m')){face.start^=1;face.masculine=step(1-face.masculine)}
  const man=face.masculine>.5;
  for(const [axis,keys] of Object.entries(LEAN))for(const k of keys)face[k]=step(face[k]+(P.face?.[axis]||0)*.2);
  // every face here is a grown-up's (see randomFace)
  face.eyeSize=Math.min(face.eyeSize,step(.6));for(const k of ['faceLength','noseLength','jaw'])face[k]=Math.max(face[k],step(.42));
  if(sex==='m')face.masculine=stronger(face.masculine);
  if(sex==='f'){face.masculine=softer(face.masculine);for(const [k,v] of Object.entries(WOMAN_MAX))face[k]=Math.min(face[k],step(v))}
  face.age=step(.05+.45*r()**1.5);
  // a people's rare skin (the Grooda born crimson): a row's `rare` is {chance,skin:hex or [hex,...]}
  const rare=P.rare&&r()<(P.rare.chance??.01)?[P.rare.skin].flat()[0]:null;
  face.skin=rare!=null?nearest(SKIN_TONES,rare):nearest(SKIN_TONES,mixHex(P.skin[0],P.skin[1],r()),c=>c.name==='Crimson');
  face.freckles=face.skin<4&&r()<.25?step(r()*.8):0;
  face.hairColor=nearest(HAIR_COLORS,weighted(P.hair,r));
  face.eyeColor=nearest(EYE_COLORS,weighted(P.eyes||DARK_EYES,r));
  // only styles the full-length figure can show too: the merchant's hair is curly, the carter's cropped, the women's long or put up
  face.hair=r()<(P.curls||0)?5:man?[2,3,3,2,2,1][pick(6)]:(sex==='f'?[3,4,4,4,4,6]:[3,4,4,6,6,6])[pick(6)];
  face.beard=man&&r()<.45?1+pick(3):0;
  face.ears=P.ears==='pointed'?1:0;
  let body=man?(face.hair===5?'merchant':'carter'):r()<.6?'weaver':'matron';
  if(sex==='f')body=femaleBody(face.age);
  return {v:1,face:faceCode(face),body,cloth:pick(DYES.length),second:pick(DYES.length),over:pick(DYES.length),height:Math.round((.3+.4*r())*20)/20};
}

// hair and beard that are not offered to them become their own default
function fit(face,sex,d){
  const hair=offers(sex,'hair');if(hair&&!hair.includes(face.hair))face.hair=readFace(d.face).hair;
  if(offers(sex,'beard')===false)face.beard=0;
  return face;
}
export function cleanLook(v,people,sex){
  const d=defaultLook(people,1,sex);if(!v||typeof v!=='object')return d;
  const dye=k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<DYES.length?v[k]:d[k];
  const code=typeof v.face==='string'&&v.face.length<=FACE_FIELDS.length+1&&/^1[\w-]+$/.test(v.face)?faceCode(fit(readFace(v.face),sex,d)):d.face;
  const body=bodyOf(v.body)&&(!sex||sexOf(v.body)===sex)?v.body:d.body,wear=cleanWear(v.wear,body);
  return {v:1,face:code,body,cloth:dye('cloth'),second:dye('second'),over:dye('over'),height:Number.isFinite(v.height)?clamp(v.height,0,1):d.height,...(wear.length?{wear}:{})};
}

export function lookOf(self){
  const people=PEOPLES[self?.people]?self.people:'koshan',P=peopleRow(people),L=cleanLook(self?.look,people),f=readFace(L.face),B=bodyOf(L.body);
  const seed=hashStr(people+L.body),dye=i=>lin(DYES[i].color),lean=v=>clamp((v-.5)*3,-1.5,1.5);
  const face={heavy:lean(f.build),bones:lean(f.cheekbones),nose:lean((f.noseWidth+f.noseBridge)/2),nostrils:lean(f.noseWidth),jaw:lean(f.jaw),long:lean(f.faceLength),
    lips:lean(f.lips),brow:lean(f.brow),ears:clamp((P.face?.ears||0)*.8,-1.6,1.6)};
  // the hair color they chose, at any age: the lifelike head does not gray it either
  const hair=lin(HAIR_COLORS[f.hairColor].color);
  // jerkins are leather, painted already: a dye only shades them
  const leather=L.body==='carter',over=leather?dye(L.over).map(v=>clamp(v*5,.12,1.6)):dye(L.over);
  return {seed,people,body:L.body,role:'town',skin:lin(SKIN_TONES[f.skin].color),hair,cloth:dye(L.cloth),second:L.body==='gown'?dye(L.cloth):dye(L.second),
    over:L.body==='gown'?dye(L.cloth):over,trouser:lin(0x4a3c30),sash:lin([0x9a3a22,0xb0802c,0x2c5a5a,0x7a2a3a,0xb89a5c][L.over%5]),face,smile:.1,
    beard:B.sex==='m'&&f.beard>1,mustache:f.beard===2,extra:true,scale:(B.sex==='m'?.955:1)*(.93+.14*L.height),wear:L.body==='robe'?['UnderRobe']:[],...(L.wear?{items:L.wear}:{}),
    eyes:EYE_COLORS[f.eyeColor].color,ears:f.ears?'pointed':'',shaved:!f.hair,...(f.hair?{hairStyle:HAIR_STYLES[f.hair].mesh||'buzz'}:{})};
}
