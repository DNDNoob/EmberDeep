// The lifelike style: what a player can change about their realistic face, and how it is saved. Today's look (src/player-appearance.js) is a
// style of its own with its own save, and choosing one never touches the other.
//
// A face is plain data: the sliders are 0..1 (0.5 is the starting face as it is), the choices are whole numbers. faceCode/readFace pack it
// into a short string, one letter a field, so it can be saved now and sent to other players later. Add new fields at the END of FACE_FIELDS:
// an older code then simply lacks them and they take their default.
export const FACE_STYLES=['classic','lifelike'];

// Light to deep, with the lips that go with each. red: how much the blood shows through.
export const SKIN_TONES=[
  {name:'Porcelain',color:0xe8cfc2,lips:0xc48e86,red:1.05},{name:'Fair',color:0xdcbba8,lips:0xb97f74,red:1.05},{name:'Rose beige',color:0xcfa891,lips:0xad7469,red:1},
  {name:'Sand',color:0xc19a7c,lips:0xa06b5d,red:.95},{name:'Honey',color:0xad8567,lips:0x8f5e50,red:.9},{name:'Olive',color:0x987359,lips:0x7f5347,red:.85},
  {name:'Bronze',color:0x805c45,lips:0x6e483d,red:.85},{name:'Chestnut',color:0x664838,lips:0x5b3c34,red:.8},{name:'Umber',color:0x4c3529,lips:0x47302a,red:.75},{name:'Ebony',color:0x37261e,lips:0x382620,red:.7},{name:'Crimson',color:0x9c3f38,lips:0x7a2a2c,red:1.15}
];
export const HAIR_COLORS=[
  {name:'Black',color:0x15110f},{name:'Dark brown',color:0x2e1d14},{name:'Chestnut',color:0x54331f},{name:'Auburn',color:0x5e2f20},{name:'Copper',color:0x8f4e2c},
  {name:'Dark blond',color:0x8a663c},{name:'Blond',color:0xc09a5c},{name:'Silver',color:0x9a9892},{name:'White',color:0xd9d5cc},{name:'Teal',color:0x1f6a66},
  {name:'Violet',color:0x5b3a8c},{name:'Rose',color:0xb4557a},{name:'Sky blue',color:0x3f7fb8},{name:'Leaf green',color:0x3f7a38},{name:'Scarlet',color:0xa32a1e},{name:'Sunflower',color:0xd8a825}
];
export const EYE_COLORS=[
  {name:'Dark brown',color:0x4a2814},{name:'Hazel',color:0x685033},{name:'Amber',color:0x8a5a24},{name:'Green',color:0x55663f},{name:'Blue',color:0x44667f},{name:'Gray',color:0x6b777d},
  {name:'Gold',color:0xc9971e},{name:'Violet',color:0x6a4a9a},{name:'Bright green',color:0x2f8a52},{name:'Rose',color:0xa0506a},{name:'Ice blue',color:0x8fc0d8}
];
// scalp: how strongly the skin under the hair is darkened, and how far behind the hairline it starts (src/assets/lifelike-head.js)
export const HAIR_STYLES=[
  {name:'Shaved'},{name:'Buzz cut',scalp:[.80,.04]},{name:'Short crop',mesh:'crop',scalp:[.95,.0]},{name:'Side part',mesh:'part',scalp:[.95,.02]},
  {name:'Long',mesh:'long',scalp:[.95,.0]},{name:'Curls',mesh:'curls',scalp:[.95,.0]},{name:'Top bun',mesh:'bun',scalp:[.97,.0]}
];
export const BEARDS=[{name:'None'},{name:'Stubble',stubble:.55},{name:'Mustache',mesh:'mustache',stubble:.18},{name:'Short beard',mesh:'beard',stubble:.9}];
export const STARTING_FACES=12;

const slider=(key,label,o={})=>({key,label,shape:key,slider:true,value:.5,...o});
const choice=(key,label,list,value=0)=>({key,label,choices:list.map(c=>c.name??c),value});
export const FACE_FIELDS=[
  choice('start','Starting face',Array.from({length:STARTING_FACES},(_,i)=>(i+1)+' of '+STARTING_FACES)),
  slider('masculine','Features',{ends:['soft','strong']}),slider('age','Age',{oneWay:true,value:.12,ends:['20s','70s']}),slider('build','Build',{ends:['lean','heavy']}),
  slider('faceLength','Face length',{ends:['short','long']}),slider('jaw','Jaw width',{ends:['narrow','wide']}),slider('chin','Chin',{ends:['soft','strong']}),slider('cheekbones','Cheekbones',{ends:['flat','high']}),
  slider('brow','Brow height',{ends:['low','high']}),slider('browRidge','Brow ridge',{ends:['flat','deep']}),slider('eyeSize','Eye size',{ends:['small','large']}),
  slider('eyeSpacing','Eye spacing',{ends:['close','wide']}),slider('eyeTilt','Eye tilt',{ends:['down','up']}),slider('cheeks','Cheeks',{ends:['hollow','full']}),
  slider('noseWidth','Nose width',{ends:['narrow','wide']}),slider('noseLength','Nose length',{ends:['short','long']}),slider('noseBridge','Nose bridge',{ends:['low','high']}),
  slider('noseTip','Nose tip',{ends:['down','up']}),slider('mouthWidth','Mouth width',{ends:['narrow','wide']}),slider('lips','Lips',{ends:['thin','full']}),
  choice('skin','Skin tone',SKIN_TONES,2),slider('freckles','Freckles',{shape:null,value:0,ends:['none','many']}),choice('eyeColor','Eye color',EYE_COLORS),
  choice('hair','Hairstyle',HAIR_STYLES,3),choice('hairColor','Hair color',HAIR_COLORS,1),slider('brows','Eyebrows',{shape:null,ends:['thin','thick']}),choice('beard','Facial hair',BEARDS),
  choice('ears','Ears',['Round','Pointed'])
];
export const FACE_SLIDERS=FACE_FIELDS.filter(f=>f.slider);
export const faceField=Object.fromEntries(FACE_FIELDS.map(f=>[f.key,f]));
/** The pages the mirror shows, in order. */
export const FACE_PAGES=[
  ['Face',['start','masculine','age','build','faceLength','jaw','chin','cheekbones']],
  ['Eyes',['eyeColor','eyeSize','eyeSpacing','eyeTilt','brow','browRidge','brows','cheeks']],
  ['Nose and mouth',['noseWidth','noseLength','noseBridge','noseTip','mouthWidth','lips']],
  ['Skin and hair',['skin','freckles','hair','hairColor','beard','ears']]
].map(([title,keys])=>({title,fields:keys.map(k=>faceField[k])}));

export const defaultFace=()=>Object.fromEntries(FACE_FIELDS.map(f=>[f.key,f.value]));

// ---- saving: a version letter, then one letter a field; a slider has 64 stops ----
const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',VERSION='1';
export const STOPS=LETTERS.length-1;
export const faceCode=face=>VERSION+FACE_FIELDS.map(f=>LETTERS[f.slider?Math.round(face[f.key]*STOPS):face[f.key]]).join('');
/** The face a code stands for. Anything unreadable, out of range or missing takes its default, so an odd save never breaks the mirror. */
export function readFace(code){
  const face=defaultFace();
  if(typeof code!=='string'||code[0]!==VERSION)return face;
  FACE_FIELDS.forEach((f,i)=>{
    const n=i+1<code.length?LETTERS.indexOf(code[i+1]):-1;
    if(n<0||!f.slider&&n>=f.choices.length)return;
    face[f.key]=f.slider?n/STOPS:n;
  });
  return face;
}
/** What is saved: {style, face:code}. */
export function readFaceSave(saved){
  return {style:FACE_STYLES.includes(saved?.style)?saved.style:'classic',face:readFace(saved?.face)};
}

/** A believable new face: a starting face with every slider nudged, and hair and coloring picked to go together. */
export function randomFace(random=Math.random){
  const face=defaultFace(),pick=n=>Math.floor(random()*n),bell=()=>(random()+random()+random())/3;
  for(const f of FACE_FIELDS)if(f.slider&&f.shape)face[f.key]=Math.min(1,Math.max(0,.5+(bell()-.5)*1.25));
  // every face here is a grown-up's: keep clear of the big eyes, short nose and short face that read as a child
  face.eyeSize=Math.min(face.eyeSize,.6);for(const k of ['faceLength','noseLength','jaw'])face[k]=Math.max(face[k],.42);
  face.start=pick(STARTING_FACES);face.age=.05+.95*random()**1.6;
  face.masculine=face.start%2?.45+.45*random():.1+.45*random();
  // the starting faces come in pairs; each leans to a range of skin tones, with plenty of overlap
  const [low,high]=[[0,4],[6,9],[1,5],[2,6],[1,6],[1,8]][face.start>>1];
  face.skin=low+pick(high-low+1);
  face.freckles=face.skin<5&&random()<.35?random():random()<.2?random()*.4:0;
  face.hair=face.masculine<.5?[2,3,4,4,5,6,6][pick(7)]:pick(HAIR_STYLES.length);face.brows=.25+.6*random();
  face.hairColor=face.age>.72&&random()<.7?7+pick(2):random()<.05?9:face.skin>4?pick(3):pick(7);
  face.eyeColor=face.skin>4?pick(3):pick(6);   // the six of everyday people: the vivid ones after them are chosen, never dealt
  face.beard=face.masculine>.55&&random()<.6?1+pick(BEARDS.length-1):0;
  for(const f of FACE_FIELDS)if(f.slider)face[f.key]=Math.round(face[f.key]*STOPS)/STOPS;
  return face;
}
