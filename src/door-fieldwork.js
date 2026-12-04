import {validResearchPhoto} from './mob-research.js';
import {ROOM_FIELDWORK} from './door-rooms/index.js';

// Declared per room (door-rooms/*.js, `fieldwork`).
export const DOOR_FIELDWORK = ROOM_FIELDWORK;

export function readFieldwork(value){
  const result={};
  for(const id of Object.keys(DOOR_FIELDWORK)){
    const entry=value?.[id];
    if(!entry||typeof entry!=='object')continue;
    result[id]={
      ...(entry.returned===true?{returned:true}:{}),
      ...(validResearchPhoto(entry.photo)?{photo:entry.photo}:{}),
      ...(entry.recording===true?{recording:true}:{}),
      ...(entry.cleared===true?{cleared:true}:{}),
      ...(entry.mastered===true?{mastered:true}:{})
    };
  }
  return result;
}

export function fieldworkEntry(personal,shared,id){
  return {...personal[id],...shared[id]};
}

export const documented=entry=>!!entry.photo&&entry.recording===true;
export const understood=entry=>entry.returned===true&&documented(entry)&&entry.cleared===true;

export function canSeeFieldSubject(camera,subject,range){
  if(!subject||camera.position.distanceTo(subject)>range)return false;
  camera.updateMatrixWorld();
  const point=subject.clone().project(camera);
  return point.z>=-1&&point.z<=1&&Math.abs(point.x)<=.5&&Math.abs(point.y)<=.56;
}
