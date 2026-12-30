// Who walks the streets of Aritor: the peoples of Ari, what they look like, and a person of any of them from a seed. Pure data, no three.js.
//
//   aritorLook(seed,{people,body,role}) -> a look: everything that tells one person from the next, the same at every distance
//     {seed,people,body,eyes,skin,hair,cloth,second,over,trouser,sash,face,smile,beard,extra,scale}  colors are [r,g,b], linear; eyes a hex color; ears, shaved, hairStyle (a player's picked style, figure-hair.js) and items (a player's own things, aritor-wear.js) only where they apply
//   personRecipe(look) -> the recipe sharedPersonModel (shared-person.js) dresses the full model from
//
// The looks follow Andrew's book and notes. To change how a people looks, change its row here: nothing else holds a skin or a hair color.
import {mulberry32} from '../lib/rng.js';

const lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
// name: how the people is called. skin: from, to. hair: colors with how common each is. eyes: the same for eyes. face: which way the faces
// lean, on the axes of NPC_FACES. curls: how many have curly hair. ears: 'pointed' where they are. rare: {chance,skin}, one born unlike the rest.
// The first seven are the street's crowd (MIX); the others are met as who a crawler may be (src/aritor/self/).
export const PEOPLES={
  koshan:{name:'Koshan',skin:[0xe2b592,0xbf8f69],hair:[[0x14100e,8],[0x241812,2]],eyes:[[0x2e1a0e,1]],face:{bones:0.4,nose:0.3},curls:0.05},                    // an Italian complexion (Andrew), "hair as black as night", high cheekbones, dark brown eyes
  attarian:{name:'Attarian',skin:[0xd6a880,0xb07e58],hair:[[0x16110e,6],[0x2a1b13,3]],eyes:[[0x2e1a0e,7],[0x685033,2]],face:{bones:0.3,jaw:0.3},curls:0},                    // look much like Koshans
  reshavi:{name:'Reshavi',skin:[0x9a6846,0x4e3122],hair:[[0x0f0c0b,1]],eyes:[[0x22130a,1]],face:{lips:0.5,nostrils:0.5},curls:1},                              // dark or dark tan, curly black hair
  braskite:{name:'Braskite',skin:[0xeac6ab,0xd0a181],hair:[[0x3a2417,3],[0x5a4028,2],[0x7a5c3a,1]],eyes:[[0x4a2814,3],[0x5a3a20,1]],face:{bones:-1.1,ears:1.1,heavy:0.3},curls:0.1},   // East European in look (Andrew); "low cheekbones, brown eyes, and large ears"
  majan:{name:'Majan',skin:[0xe6bd9e,0xd09d7a],hair:[[0x4a2413,3],[0x6a3a1c,2],[0x2a1a12,1]],eyes:[[0x55663f,3],[0x6a7a44,1]],face:{long:0.4},curls:0.4},                 // hunters and herdsmen of the mountains; green eyes
  spadillite:{name:'Spadillite',skin:[0xe0b290,0xbd8a66],hair:[[0x1c130f,4],[0x3a2417,3],[0x5a3a20,1]],eyes:[[0x4a2814,3],[0x685033,2],[0x55663f,1]],face:{nose:0.6,long:0.3},curls:0.3},   // Spanish in look, Andrew says
  nandooran:{name:'Nandooran',skin:[0xe4bf9c,0xcfa07a],hair:[[0x100d0c,1]],eyes:[[0x22130a,1]],face:{nose:-0.9,bones:0.4,brow:-0.8,lips:0.2},curls:0},           // Chinese in look, Andrew says
  // Tibetan and Incan together (Andrew). Their ruling caste is born with a mark; a player is never one of them, so nobody is marked
  yorida:{name:'Yorida',skin:[0xc48d66,0x9a6644],hair:[[0x0f0c0b,7],[0x22150f,1]],eyes:[[0x2a170c,1]],face:{bones:0.8,nose:0.4,jaw:0.2},curls:0},
  // the Land of Unending Springs: darker than most Koshans, and every hundredth child is born crimson
  grooda:{name:'Grooda',skin:[0x8a5a3c,0x56362a],hair:[[0x0f0c0b,5],[0x2a1a12,1]],eyes:[[0x2e1a0e,4],[0x8a5a24,1]],face:{lips:0.4,nose:-0.2,jaw:-0.2},curls:0.7,rare:{chance:0.01,skin:[0xa8332c,0x7a1f22]}},
  // pale, pointed ears, vivid hair and eyes; the eyes turn gold with age
  geim:{name:'Geim',skin:[0xf2ded2,0xe4c6b4],hair:[[0xc8ced8,2],[0x2e6a8a,2],[0x6a3a8a,2],[0x8a1f3a,2],[0x1f6a4a,1],[0xd0a84a,1]],eyes:[[0x6a4ab0,2],[0x2a7ac0,2],[0x2a9a6a,2],[0x8a98a8,1]],
    old:{eyes:0xc89a2a},face:{long:0.6,jaw:-0.5,bones:0.5,nose:-0.3},curls:0.15,ears:'pointed'},
  nefarian:{name:'Nefarian',skin:[0xbc8560,0x8a5a3c],hair:[[0x100c0a,5],[0x22150f,2]],eyes:[[0x2a170c,1]],face:{heavy:0.4,nose:0.2,nostrils:0.5,lips:0.4,jaw:0.5},curls:0.35},   // Polynesian (Andrew); Nefar is islands, Sobel one of them
  // Greek islanders, with some fair families
  maradell:{name:'Maradell',skin:[0xe4b896,0xc08c66],hair:[[0x1c130f,4],[0x3a2417,3],[0xa8844a,2]],eyes:[[0x4a2814,3],[0x685033,2],[0x44667f,1],[0x55663f,1]],face:{nose:0.5,brow:0.3},curls:0.55},
};
// who is met: mostly native Koshans; of the others more among the merchants ("the easiest class for nonnatives to join"); captured people of every
// nation among the labor slaves, whose hair is kept short by custom
const MIX={
  town:[['koshan',70],['attarian',8],['reshavi',6],['braskite',5],['spadillite',4],['majan',4],['nandooran',3]],
  merchant:[['koshan',42],['reshavi',20],['spadillite',12],['nandooran',11],['attarian',7],['braskite',5],['majan',3]],
  slave:[['reshavi',22],['braskite',20],['majan',18],['attarian',14],['spadillite',14],['nandooran',12]],
};
// step: meters of ground one pair of steps covers
export const ARITOR_BODIES={carter:{sex:'m',curly:false,step:1.05},merchant:{sex:'m',curly:true,step:0.85},weaver:{sex:'f',curly:false,step:0.95},matron:{sex:'f',curly:false,older:true,step:0.85},
  // made from those four at load time (aritor-bodies.js)
  // Oboras and Janadine only (aritor/tidewalk/): a balding, stout scholar and one with a head of curls
  sage:{sex:'m',curly:false,step:0.7},linguist:{sex:'f',curly:true,step:0.95},
  // the bard of the square (aritor/events/bard-show.js), nobody else
  bard:{sex:'m',curly:true,step:0.7},
  // the arena's fighters (aritor/arena/)
  fighter:{sex:'m',curly:false,step:1.05},brute:{sex:'m',curly:false,step:1.1},
  boy:{sex:'m',curly:false,step:0.8},girl:{sex:'f',curly:false,step:0.6},guard:{sex:'m',curly:false,step:1.05},royal:{sex:'m',curly:false,step:1.0},robe:{sex:'m',curly:true,step:0.7},gown:{sex:'f',curly:false,step:0.95}};
// dyes a town like this has: madder, weld, woad, walnut, undyed wool
const DRESS=[0x74352c,0x3d4f60,0x626442,0x82693a,0x594452,0x68493a,0x46574f,0x8c806c,0x4c4250,0x804c34],LINEN=[0xd8c4a6,0xe2d2ba,0xc4ae92,0xd0b48e,0xb4a492,0xa58c70],
  COAT=[0x304257,0x5a2a32,0x36493f,0x64492c,0x3c3440,0x503a30],SHAWL=[0x5e6452,0x74594a,0x6a6a70,0x505a68,0x82685c,0x90846a],APRON=[0xd2c6a8,0xbfb294,0xa89c84,0xc8b894],LEATHER=[[1,1,1],[0.62,0.60,0.58],[1.25,1.15,1.0],[0.95,0.80,0.68],[0.75,0.82,0.80]],SASH=[0x9a3a22,0xb0802c,0x2c5a5a,0x7a2a3a,0xb89a5c];

export function aritorLook(seed,{people,body,role='town',old:aged,dull}={}){
  const r=mulberry32((seed|0)*2654435761+977),pick=L=>L[Math.floor(r()*L.length)],weighted=L=>{let q=r()*L.reduce((a,b)=>a+b[1],0);for(const [v,w] of L)if((q-=w)<0)return v;return L[0][0]};
  const g=()=>(r()+r()+r()-1.5)*1.15;   // a bell, almost always within -1..1
  people??=weighted(MIX[role]||MIX.town);const P=PEOPLES[people];
  if(!body){const m=r()<0.5,curly=r()<P.curls;body=m?(curly||role==='merchant'&&r()<0.55?'merchant':'carter'):r()<0.62?'weaver':'matron'}
  const B=ARITOR_BODIES[body],old=(B.older||body==='merchant'&&r()<0.5)||!!aged,a=lin(P.skin[0]),b=lin(P.skin[1]),k=r(),wear=0.92+0.16*r(),shade=h=>lin(h).map(v=>v*(0.80+0.35*r()));
  let hair=lin(weighted(P.hair));
  // gray comes with the years: a few streaks to nearly white
  const gray=old?Math.max(0,r()*1.25-0.25):r()<0.06?0.3*r():0;hair=hair.map((v,i)=>v+([0.42,0.40,0.38][i]-v)*gray*gray*0.8);
  const face={};for(const q of ['heavy','bones','nose','nostrils','jaw','long','lips','brow','ears'])face[q]=Math.max(-1.6,Math.min(1.6,(P.face[q]||0)*0.8+g()*0.95));
  if(old)face.heavy=Math.min(1.6,face.heavy+0.3);
  const linen=shade(pick(LINEN)),dress=shade(pick(DRESS)),slave=role==='slave';
  const born=mulberry32((seed|0)*2246822519+3141),odd=born()<(P.rare?.chance||0),skin=odd?P.rare.skin.map(lin):[a,b];
  let q=born()*P.eyes.reduce((t,e)=>t+e[1],0);const eyes=old&&P.old?.eyes||(P.eyes.find(e=>(q-=e[1])<0)||P.eyes[0])[0];
  const look=outfit({seed:seed|0,people,body,role,eyes,...(P.ears?{ears:P.ears}:{}),skin:skin[0].map((v,i)=>(v+(skin[1][i]-v)*k)*wear),hair,cloth:B.sex==='f'?dress:linen,second:B.sex==='f'?shade(pick(body==='matron'?SHAWL:APRON)):linen,
    over:body==='merchant'?shade(pick(COAT)):pick(LEATHER).map(v=>v*(0.8+0.4*wear)),trouser:(q=>[q,q*0.97,q*0.92])(0.6+0.8*r()),sash:shade(pick(SASH)),
    face,smile:0.05+0.3*r()*r(),beard:B.sex==='m'&&(body==='merchant'?r()<0.8:r()<0.55)&&!slave,
    extra:body==='weaver'?r()<0.62:body==='matron'?r()<0.75:true,      // the apron, the shawl; the jerkin and the coat are always worn, because the belt is cut to lie over them
    scale:(B.sex==='m'?0.955:1.0)*(1+0.045*g())},r,role);
  // washed-out clothes
  if(dull)for(const k of ['cloth','second','over','sash'])look[k]=look[k].map(v=>v*dull);
  return look;
}

// ---- how a look colors the models ----
// The pale paint of cloth and hair, and what turns it into a dye. Leather keeps its own color and is only made lighter or darker.
export const PAINT={cloth:0.59,hair:0.40,beard:0.80,lift:0.80};
const over=(c,k)=>c.map(v=>v/k);
// what each body can leave off
export const EXTRAS={carter:['Jerkin','Flaps','JerkinTrim','FlapTrim'],weaver:['Apron','ApronTrim'],matron:['Shawl','ShawlTrim','Pin'],merchant:[],girl:['Apron','ApronTrim'],
  boy:[],guard:[],royal:[],fighter:[],brute:[],robe:[],gown:[],sage:[],linguist:['Apron','ApronTrim'],bard:[]};
// what a robe or a gown can have over it, and the dyes of those who are known by their colors
export const PIECES=['Hood','Cloak','Cap','UnderRobe','Sword','Jewels','Vest','Helm2','Shield','Boss','Guard'];
const UNDER=new Set(['robe','sage','bard']);   // the long robes
const OUTFITS={
  priest:{cloth:0xd9a414,over:0xd9a414,stripe:1,wear:r=>['UnderRobe',r<0.6?'Hood':'Cap']},
  scholar:{cloth:0x2a6a3a,over:0x2a6a3a,stripe:2,wear:r=>['UnderRobe',...(r<0.35?['Cap']:[])]},
  sercie:{cloth:0x14245a,over:0x14245a,stripe:3,wear:()=>['UnderRobe','Sword']},
  noble:{rich:[0x6e1430,0x17286a,0x35174e,0x0f4a3a,0x8c1c14],trim:[0xd8cdb4,0x1c1c28,0xb99a58],stripe:4,wear:r=>['Jewels',...(r<0.7?['Cloak']:[]),...(r<0.35?['Cap']:[]),'Sword']},
};
// a lord of law, bareheaded, and whoever writes for the city: sober cloth, no stripes
OUTFITS.law={cloth:0x1f1d22,over:0x1f1d22,sash:0x4a1c1a,wear:()=>['UnderRobe']};
OUTFITS.clerk={cloth:0x5a5348,over:0x5a5348,sash:0x2c3440,wear:()=>['UnderRobe','Cap']};
// in the baths: a plain long shift or wrap of undyed linen, a colored sash
OUTFITS.bather={rich:[0xe6dcc8,0xd9c9ab,0xcfd6d2,0xdcc0a4],trim:[0xe6dcc8],plain:true,wear:()=>[]};
const CHILD=[0x8e3a2c,0x3f6a8c,0x6f7a3a,0xa8813a,0x7a4a6a,0x3a7a6a,0xb0a080,0x9a5430];
// those with next to nothing: undyed, walnut and ash, worn thin and washed out; the children's are other people's old clothes
const RAGS={beggar:{cloth:[0x6e6048,0x5c5444,0x7a6a50,0x544c42],over:[0x4a3f33,0x5a4c3a,0x3f3a34],trouser:[0x4a4238,0x3c362e]},
  urchin:{cloth:[0x6e523a,0x5a5c46,0x66604e,0x756644,0x5c5852,0x6c4a38],over:[0x5a4c3a],trouser:[0x4e4436,0x5c503e,0x44444a]}};
// the last touches of a look that its body or office asks for
function outfit(L,r,role){
  const O=OUTFITS[role],rag=RAGS[role];
  if(L.body==='boy'||L.body==='girl'){
    // about five, eight and eleven: smaller all over, and the youngest largest of head
    const age=Math.floor(r()*3);L.age=[5,8,11][age];L.scale=[0.86,0.99,1.1][age]*(0.97+0.06*r());L.head=[1.09,1,0.93][age];L.beard=false;
    L.cloth=lin(CHILD[r()*CHILD.length|0]).map(v=>v*(0.85+0.3*r()));L.second=L.body==='girl'?lin(LINEN[r()*LINEN.length|0]):L.cloth;L.trouser=lin([0x6a4a30,0x54483a,0x8a7658,0x3f4650][r()*4|0]);
    L.extra=L.body==='girl'&&r()<0.4;L.smile=0.2+0.4*r();L.face={};
  }
  if(O){
    const main=lin(O.cloth??O.rich[r()*O.rich.length|0]);L.cloth=main;L.over=O.over||O.plain||L.body==='gown'||L.body==='linguist'?main:lin(O.rich[r()*O.rich.length|0]);
    L.second=O.trim?lin(O.trim[r()*O.trim.length|0]):main;L.sash=O.plain?L.sash:lin(O.sash??(role==='noble'?0xc89a30:role==='priest'?0x1a1408:role==='scholar'?0xc8a020:0xd8dce2));
    L.trouser=lin(role==='noble'?0x2a2430:O.plain?0xcdbfa4:0x1c1c22);L.stripe=O.stripe;L.wear=O.wear(r());L.extra=false;
    if(L.body==='gown'||L.body==='linguist'){L.wear=role==='noble'?['Jewels',...(r()<0.7?['Cloak']:[])]:[]}
    if(role==='noble')L.over=L.body==='gown'||L.body==='linguist'?main:L.over;
  }
  if(rag){const of=c=>lin(c[r()*c.length|0]).map(v=>v*(0.75+0.4*r()));L.cloth=of(rag.cloth);L.second=of(rag.cloth);L.over=of(rag.over);L.trouser=of(rag.trouser);L.extra=role==='beggar'&&L.body==='matron';L.stripe=5+Math.floor(r()*5)*0.09;L.smile=role==='beggar'?0:0.1+0.3*r()}
  // who fights for a living: a school's color on the back, scars of leather and steel; bare to the waist, the cloth is his own skin
  if(role==='fighter'){L.cloth=lin([0x3c3a3e,0x343238,0x46424a][r()*3|0]);L.second=lin(0x4a3423);L.trouser=lin([0x3a2f26,0x4a3b2c,0x2c2826][r()*3|0]);L.extra=false;L.smile=0;
    L.wear=L.body==='brute'?[...(r()<0.3?['Guard']:[])]:['Vest',...(r()<0.45?['Helm2']:[]),...(r()<0.4?['Shield','Boss']:[]),...(r()<0.4?['Guard']:[])];if(L.body==='brute')L.scale*=1.05}
  if(L.body==='brute')L.cloth=L.skin.map(v=>v*0.94);
  if(L.body==='guard'){L.cloth=lin(0x63503c);L.trouser=lin(0x3a302a);L.extra=false}
  if(L.body==='royal'){L.cloth=lin(0xd8d2c2);L.trouser=lin(0x20284a);L.extra=false}
  return L;
}
export function personRecipe(L){
  const cloth=over(L.cloth,PAINT.cloth),second=over(L.second,PAINT.cloth),hair=over(L.hair,PAINT.hair),stubble=L.hairStyle==='buzz'?over(L.hair.map((v,i)=>v+(L.skin[i]-v)*0.45),PAINT.hair):null,   // (a buzz cut lets the scalp show through)
    beard=over(L.beardColor||L.hair,PAINT.beard).map(v=>v*1.25),skin=over(L.skin,PAINT.lift),coat=['merchant','robe','sage','bard'].includes(L.body);
  return {body:'aritor-'+L.body,seed:L.seed,skin:0xc08a68,
    tint:{skin,handskin:skin,tunic:cloth,tail:cloth,linen2:cloth,gown:cloth,skirt:cloth,wool:cloth,apron:second,shawl:second,hair:stubble?stubble.map((v,i)=>(v+hair[i])/2):hair,cap:stubble||hair,...(L.body==='brute'?{tail:second}:{}),twist:hair,beard,bcap:beard,
      trousers2:L.trouser,...(coat?{coat:over(L.over,PAINT.cloth),flaps:over(L.over,PAINT.cloth),sash:over(L.sash,PAINT.cloth)}:{jerkin:L.over,flaps:L.over})},
    hide:[...(L.beard?[]:['Beard','BeardCap','Mustache']),...(L.extra?[]:EXTRAS[L.body]),...PIECES.filter(p=>!(L.body==='royal'&&(p==='Cloak'||p==='Sword')||L.body==='guard'&&p==='Sword'||L.wear?.includes(p))),
      ...(L.shaved||L.wear?.includes('Hood')||L.wear?.includes('Helm2')||L.items?.includes('hood')?['Hair',...(L.shaved||L.wear?.includes('Hood')||L.wear?.includes('Helm2')?['HairCap']:[]),'Twists',...(L.items?.includes('hood')?['HairPin']:[])]:L.hairStyle?['Hair','Twists','HairPin']:[]),...(L.mustache?['Beard','BeardCap']:[]),...(UNDER.has(L.body)&&L.wear?.includes('UnderRobe')?['Tail','Trousers']:[])],   // (under an under-robe the trousers and the tunic's skirt would come through it in a stride)
    ...(L.shaved?{bare:true}:{}),...(L.ears?{ears:L.ears}:{}),...(L.iris?{iris:L.iris}:{}),...(L.hairStyle&&!L.shaved&&!L.wear?.includes('Hood')&&!L.wear?.includes('Helm2')&&!L.items?.includes('hood')?{hairStyle:L.hairStyle}:{}),...(L.items?.length?{items:L.items}:{}),face:L.face,shape:{smile:L.smile},scale:L.scale};
}
