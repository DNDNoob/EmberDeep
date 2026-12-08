import {parentPort,workerData} from 'node:worker_threads';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sculptIndexed} from '../src/sculpt.js';
import {encodeFabricationMesh} from '../src/fabrication-protocol.js';
import {bakeFabricationColors,measureFabricationCoverage} from './fabrication-color.mjs';
import {alignFabricationViews,dropSmallFigurePieces,figureDetail,relaxFigureSurface} from './fabrication-figure.mjs';
import {textFabricationRecipe} from './fabrication-text.mjs';
import {compileFabricationRecipe} from './fabrication-recipe.mjs';

function bakeText(prompt,resolution,plan){
  const start=performance.now();
  const recipe=plan?compileFabricationRecipe(plan,resolution):textFabricationRecipe(prompt);
  const {bounds,sdf,color,appearance,kind}=recipe;
  const cell=Math.max(...bounds.slice(3).map((end,axis)=>end-bounds[axis]))/(resolution-1);
  const planned=performance.now();
  const mesh=sculptIndexed(sdf,bounds,cell);
  const meshed=performance.now();
  const colors=new Uint8Array(mesh.P.length);
  const gloss=appearance?new Uint8Array(mesh.P.length/3):undefined;
  const outlines=appearance?new Uint8Array(mesh.P.length/3*4):undefined;
  for(let i=0;i<colors.length;i+=3){
    if(appearance){
      const surface=appearance(mesh.P[i],mesh.P[i+1],mesh.P[i+2]);
      colors.set(surface.color,i);
      gloss[i/3]=surface.gloss;
      outlines.set(surface.outline,i/3*4);
    }else colors.set(color(mesh.P[i],mesh.P[i+1],mesh.P[i+2]),i);
  }
  const buffer=encodeFabricationMesh(mesh,colors,false,gloss,outlines);
  const done=performance.now();
  return {buffer,detail:{source:'text',kind,resolution,parts:recipe.parts},timing:{
    decodeMs:0,reconstructionMs:planned-start,meshMs:meshed-planned,
    colorAndPackMs:done-meshed,bakeMs:done-start,totalMs:done-start,coverageMs:0,
  }};
}

export async function buildFabricationMesh({
  root,sheet,weights,prompt,plan,mode='image',resolution:requestedResolution,meshDensity,refinementStride=2,measureCoverage=false,
}){
  if(mode==='text')return bakeText(prompt,requestedResolution??72,plan);
  const load=name=>import(pathToFileURL(join(root,name)));
  const [{readTurnaroundSources},{learnedDistance,loadMultiview},{reconstructContinuous,sampleField}]=await Promise.all([
    load('photo-mask.mjs'),load('multiview.mjs'),load('volume.mjs'),
  ]);
  const start=performance.now();
  const input=readTurnaroundSources(sheet).map((source,panel)=>({yaw:[0,90,45][panel],...source}));
  const {views,figure,mirrored}=alignFabricationViews(input,prompt);
  const decoded=performance.now();
  const resolution=requestedResolution??(figure?108:72);
  const {dimensions,cell,origin,samples,scale}=reconstructContinuous(views,resolution,.55,learnedDistance(loadMultiview(weights),views),{refinementStride});
  const bounds=[...origin,...origin.map((start,i)=>start+cell*(dimensions[i]-1))];
  const body=sampleField(dimensions,cell,origin,samples);
  const detail=figure?figureDetail(body,scale,bounds,views):null;
  const reconstructed=performance.now();
  const sdf=detail?.sdf||body;
  let meshCell=cell*(meshDensity??(figure ? .57 : 1));
  let mesh=sculptIndexed(sdf,bounds,meshCell);
  if(figure){
    if(mesh.T.length/3>88000||mesh.P.length/3>44000){
      meshCell*=1.08*Math.sqrt(Math.max(mesh.T.length/(3*88000),mesh.P.length/(3*44000)));
      mesh=sculptIndexed(sdf,bounds,meshCell);
    }
    mesh=dropSmallFigurePieces(mesh);
    relaxFigureSurface(mesh,scale,meshCell,detail.keepDetail);
  }
  const meshed=performance.now();
  const walking=figure&&!/\b(statue|statuette|figurine|mannequin|doll|sculpture)\b/i.test(prompt||'');
  const buffer=encodeFabricationMesh(mesh,bakeFabricationColors(mesh,sdf,views,scale,meshCell,detail?.facePriority),walking);
  const done=performance.now();
  const coverage=measureCoverage?measureFabricationCoverage(mesh,views,scale):undefined;
  const checked=performance.now();
  return {buffer,coverage,detail:{source:'image',resolution,refinementStride,mirrored,hands:detail?.hands||0},timing:{
    decodeMs:decoded-start,reconstructionMs:reconstructed-decoded,meshMs:meshed-reconstructed,
    colorAndPackMs:done-meshed,bakeMs:done-decoded,totalMs:done-start,coverageMs:measureCoverage?checked-done:0,
  }};
}

if(parentPort){
  try{
    const result=await buildFabricationMesh(workerData);
    parentPort.postMessage(result,[result.buffer]);
  }catch(error){
    parentPort.postMessage({error:error.message});
  }
}
