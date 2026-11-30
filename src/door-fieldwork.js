import {validResearchPhoto} from './mob-research.js';

export const DOOR_FIELDWORK = {
  kiln:{name:'Glass Kiln',photo:'Active kiln board',recording:'Row burning',
    note:'Full rows burn away. The ash keeps rising while you work.',
    objective:'Burn four rows and return to the maze.',
    challenge:'Careful Firing',seed:72401,moves:36,reward:'Ember wallpaper unlocked.',
    rules:'Burn four rows in 36 shifts or rotations. Drops are free. Ash still rises.',
    sign:['Burn four rows in 36 moves','Drops are free. Ash still rises.']},
  stillwood:{name:'The Still Wood',photo:'Pond',recording:'Bird call',
    note:'Birds pass near the water. Their calls are brief.',
    objective:'Find your way back to the maze.',
    challenge:'A Quiet Survey',seed:7,reward:'Pond diorama added to the lobby.',
    rules:'Photograph a pond, record a bird, and find your way out in one visit. No timer.',
    sign:['Photograph a pond and record a bird','Return in the same visit. No timer.']}
};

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
