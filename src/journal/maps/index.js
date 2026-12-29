// The maps the journal can show: one descriptor a place (see "Maps" in docs/journal.md). Register a new one here.
//   {id,            the place's door room
//    name,
//    visited(read)  has the player been there, from the saves alone
//    plan(place)    a promise of the place's plan; `place` is what the room's journalMap() said, when the player is there
//    bounds(aspect) the sheet's box in world meters {x0,z0,x1,z1}
//    home(aspect)   optional: the box inside it that the whole-place view opens on (all of it without one)
//    bare(bounds)   what can be drawn before the plan is in
//    prepare(plan,bounds,{s})  generator -> model, for a whole sheet of s pixels a meter
//    paintTile(g,model,{x0,z0,w,h,s,ox,oz})  generator: paint the part of the place a tile covers
//    labels(plan,model)        the names, most important first
//    locate(plan,x,z)          {district,near,text}
//    fonts?()}       a promise of anything the lettering needs
import aritor from './aritor.js';
import setil from './setil.js';

export const MAPS=[aritor,setil];
export const mapById=id=>MAPS.find(m=>m.id===id)||null;
// the maps to offer: of every place visited, and of the one the player is in now (first)
export function mapsFor(read,place){
  const out=MAPS.filter(m=>{try{return m.id===place?.id||m.visited(read)}catch{return false}}).map(m=>m.id);
  return out.sort((a,b)=>(b===place?.id)-(a===place?.id));
}
