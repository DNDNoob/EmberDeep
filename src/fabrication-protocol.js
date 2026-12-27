export const FABRICATION_API='/api/fabrication';
export const FABRICATION_PAGES_URL='https://dndnoob.github.io/EmberDeep/';
// the printer and its bay stand in the workshop off the lobby's west hall (src/lobby-plan.js)
export const FABRICATION_DESK={x:-34.1,z:-5.7,width:3.35,depth:1.4};
export const FABRICATION_SCREEN={x:.90,y:1.49,z:.71,w:1.34,h:1.0};
export const FABRICATION_BAY={x:-29.41,z:-5.7,width:4.72,depth:4.12};
// where the bay used to be, newest first: props saved there move to today's bay with the same spacing
const previousBays=[{x:-13.86,z:.4,width:4.72,depth:4.12},{x:-15.35,z:8.2,width:5.2,depth:4.2}];
export const FABRICATION_LIMIT=8;
export const FABRICATION_REACH=5;
export const FABRICATION_PROMPT_LIMIT=240;
export const FABRICATION_MODEL_SIZE=1.08;
export const MIN_FABRICATION_SCALE=.34,MAX_FABRICATION_SCALE=2.77;
export const FABRICATION_WORK_PHASES=['Starting fabrication','Drawing views','Planning the shape','Building the prop'];
export const FABRICATION_PHASES=[...FABRICATION_WORK_PHASES,'Ready to place','Build failed'];
const MAGIC=0x31444645; // EFD1
const COLOR_MAGIC=0x32444645; // EFD2
const FIGURE_MAGIC=0x33444645; // EFD3
const GLOSS_MAGIC=0x34444645; // EFD4, RGB followed by one gloss byte per vertex
const OUTLINE_MAGIC=0x35444645; // EFD5, gloss followed by four outline bytes per vertex
const HEADER=12;
const MAX_VERTICES=50000,MAX_TRIANGLES=100000;
export const MAX_FABRICATION_BYTES=HEADER+20*MAX_VERTICES+12*MAX_TRIANGLES;
export const validFabricationAsset=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export const validFabricationPlacementId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);

export function fabricationScaleFor(prompt){
  let meters=FABRICATION_MODEL_SIZE;
  if(/\b(miniature|figurine|doll|toy)\b/i.test(prompt))meters=.35;
  else if(/\b(person|man|woman|human|cartographer|explorer|guard|life.size)\b/i.test(prompt))meters=1.75;
  else if(/\b(tree|pine|fir|conifer|palm)\b/i.test(prompt))meters=2.4;
  else if(/\b(?:basketball|football)s?\b/i.test(prompt))meters=.37;
  else if(/\b(coin|ring|key|gem)\b/i.test(prompt))meters=.37;
  else if(/\b(lantern|mug|bottle|book|vase|helmet)\b/i.test(prompt))meters=.48;
  else if(/\b(stool|chair|basket|crate)\b/i.test(prompt))meters=.8;
  return Math.max(MIN_FABRICATION_SCALE,meters/FABRICATION_MODEL_SIZE);
}

export function fabricationDeskReach(position){
  const {x,z}=FABRICATION_DESK;
  return position?.x>x+FABRICATION_SCREEN.z&&Math.abs(position.y)<1.5&&
    Math.hypot(position.x-x-FABRICATION_SCREEN.z,Math.max(0,Math.abs(position.z-z)-1.28))<=3.0;
}

export function readFabricationPlacement(value,{allowPreviousBay=false,others=[]}={}){
  if(!value||!validFabricationAsset(value.asset)||![value.x,value.z,value.yaw].every(Number.isFinite))return null;
  const {asset,x,z,yaw,scale=1}=value;
  if(!Number.isFinite(scale)||scale<MIN_FABRICATION_SCALE||scale>MAX_FABRICATION_SCALE)return null;
  const fits=b=>Math.abs(x-b.x)<=b.width/2-.55*scale&&Math.abs(z-b.z)<=b.depth/2-.55*scale;
  if(yaw<0||yaw>=Math.PI*2)return null;
  if(fits(FABRICATION_BAY))return {asset,x,z,yaw,scale};
  const old=allowPreviousBay&&previousBays.find(fits);
  return old?moveToBay({asset,x,z,yaw,scale},old,others):null;
}

// The same place in today's bay, or the closest open spot to it when another prop already stands there
function moveToBay(record,old,others){
  const bay=FABRICATION_BAY,halfX=bay.width/2-.55*record.scale,halfZ=bay.depth/2-.55*record.scale;
  const inside=(x,z)=>({...record,x:Math.max(bay.x-halfX,Math.min(bay.x+halfX,x)),z:Math.max(bay.z-halfZ,Math.min(bay.z+halfZ,z))});
  const wish=inside(bay.x+(record.x-old.x),bay.z+(record.z-old.z));
  if(fabricationSpotFree(wish,others))return wish;
  let best=null,near=Infinity;
  for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
    const spot=inside(bay.x+halfX*(i/8-1),bay.z+halfZ*(j/8-1)),d=Math.hypot(spot.x-wish.x,spot.z-wish.z);
    if(d<near&&fabricationSpotFree(spot,others)){near=d;best=spot}
  }
  return best;
}

export function fabricationSpotFree(point,records){
  return records.every(record=>Math.hypot(record.x-point.x,record.z-point.z)>=.675*((point.scale??1)+(record.scale??1)));
}

export function decodeFabricationMesh(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<HEADER||buffer.byteLength>MAX_FABRICATION_BYTES)throw new Error('Invalid prop size.');
  const view=new DataView(buffer);
  const version=view.getUint32(0,true),vertices=view.getUint32(4,true),triangles=view.getUint32(8,true);
  const figure=version===FIGURE_MAGIC;
  const outlined=version===OUTLINE_MAGIC;
  const glossy=version===GLOSS_MAGIC||outlined;
  const colorBytes=version===COLOR_MAGIC||figure||glossy?vertices*3:0;
  if((version!==MAGIC&&version!==COLOR_MAGIC&&!figure&&!glossy)||vertices<4||triangles<4||vertices>MAX_VERTICES||triangles>MAX_TRIANGLES||
    buffer.byteLength!==HEADER+12*(vertices+triangles)+colorBytes+(glossy?vertices:0)+(outlined?4*vertices:0))throw new Error('Invalid prop format.');
  const positions=new Float32Array(buffer,HEADER,vertices*3);
  const indices=new Uint32Array(buffer,HEADER+positions.byteLength,triangles*3);
  if(!positions.every((value,i)=>Number.isFinite(value)&&(i%3===1?value>=-.001&&value<=1.10:Math.abs(value)<=.57))||
    !indices.every(value=>value<vertices))throw new Error('Invalid prop geometry.');
  const colors=colorBytes?new Uint8Array(buffer,HEADER+positions.byteLength+indices.byteLength,colorBytes):null;
  const gloss=glossy?new Uint8Array(buffer,HEADER+positions.byteLength+indices.byteLength+colorBytes,vertices):null;
  const outlines=outlined?new Uint8Array(buffer,buffer.byteLength-4*vertices,4*vertices):null;
  return {positions,indices,colors,figure,gloss,outlines};
}

export function encodeFabricationMesh({P,T},colors,figure=false,gloss,outlines){
  if(P.length/3>MAX_VERTICES||T.length/3>MAX_TRIANGLES)throw new Error('This prop has too many triangles. Try a simpler shape.');
  if((colors||figure)&&(!(colors instanceof Uint8Array)||colors.length!==P.length))throw new Error('Invalid prop colors.');
  if(gloss&&(figure||!colors||!(gloss instanceof Uint8Array)||gloss.length!==P.length/3))throw new Error('Invalid prop gloss.');
  if(outlines&&(!gloss||!(outlines instanceof Uint8Array)||outlines.length!==4*P.length/3))throw new Error('Invalid prop outlines.');
  const bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  for(let i=0;i<P.length;i++){
    bounds[0][i%3]=Math.min(bounds[0][i%3],P[i]);
    bounds[1][i%3]=Math.max(bounds[1][i%3],P[i]);
  }
  const size=Math.max(...bounds[1].map((end,i)=>end-bounds[0][i]));
  if(!Number.isFinite(size)||size<=0)throw new Error('No usable 3D prop was found.');
  const origin=bounds[0].map((start,i)=>i===1?start:(start+bounds[1][i])/2);
  const colorOffset=HEADER+(P.length+T.length)*4;
  const buffer=new ArrayBuffer(colorOffset+(colors?.length||0)+(gloss?.length||0)+(outlines?.length||0)),view=new DataView(buffer);
  view.setUint32(0,figure?FIGURE_MAGIC:outlines?OUTLINE_MAGIC:gloss?GLOSS_MAGIC:colors?COLOR_MAGIC:MAGIC,true);
  view.setUint32(4,P.length/3,true);
  view.setUint32(8,T.length/3,true);
  for(let i=0;i<P.length;i++)view.setFloat32(HEADER+4*i,(P[i]-origin[i%3])*FABRICATION_MODEL_SIZE/size,true);
  for(let i=0;i<T.length;i++)view.setUint32(HEADER+4*(P.length+i),T[i],true);
  if(colors)new Uint8Array(buffer,colorOffset).set(colors);
  if(gloss)new Uint8Array(buffer,colorOffset+colors.length).set(gloss);
  if(outlines)new Uint8Array(buffer,colorOffset+colors.length+gloss.length).set(outlines);
  decodeFabricationMesh(buffer);
  return buffer;
}
