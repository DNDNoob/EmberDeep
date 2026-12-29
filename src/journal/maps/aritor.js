// The map of Aritor (door room 'aritor'), as src/journal/maps/index.js asks for one. Everything on it is read from the city's plan, its
// traced map and the names on its signs, so it follows the city as that changes.
import {loadPlan} from '../../aritor/plan-load.js';
import {bounds,home,places,stores,districtLabels,locate,namedRoads} from './aritor-facts.js';
import {bare,prepare,paintTile} from './aritor-paint.js';
import {HAND,TITLE,loadFonts} from '../fonts.js';

const RANK={palace:0,square:1,gate:1,harbor:1,great:1.8,door:1.9,other:3,isle:2.6,market:5,tavern:7,shop:8,trade:9};
// how far below its place a name sits under the drawing that stands there on the whole-city sheet (meters)
const UNDER={palace:135,great:95,gate:65,door:40,other:45};
const obj=v=>!!v&&typeof v==='object';

export default {
  id:'aritor',name:'Aritor',
  // has the player been there: the door was opened, or the city kept something of them
  visited:read=>{const doors=read('archive.doors'),work=read('doorFieldwork');return obj(doors)&&Object.hasOwn(doors,'aritor')||read('aritor')?.v===1||obj(work)&&!!work.aritor?.returned},
  plan:place=>place?.plan?Promise.resolve(place.plan):loadPlan(),
  bounds,home,bare,paintTile,
  *prepare(P,b,opts){return yield* prepare(P,b,{...opts,fonts:{title:TITLE,hand:HAND}})},
  fonts:loadFonts,
  locate,
  // the names, most important first. `width`: shown only while the view is narrower than this many meters; `wider`: only while wider
  labels(P,m){
    const out=[];
    for(const p of places(P))out.push({kind:p.kind,text:p.name==='The Palace'?'Palace':p.name,x:p.x,z:p.z,under:UNDER[p.kind]||0,rank:RANK[p.kind],width:p.kind==='market'||p.kind==='other'?5200:p.kind==='harbor'?1400:Infinity});
    // taverns and family shops go by the name on the sign; a bare trade word is said once in a view, after all of those
    for(const p of stores(P)){const kind=p.kind==='tavern'?'tavern':p.family?'shop':'trade';out.push({kind,text:p.name,x:p.x,z:p.z,rank:RANK[kind],width:kind==='tavern'?1100:kind==='shop'?800:650})}
    for(const d of districtLabels(P))out.push({...d,kind:'district',text:d.name,rank:2,wider:1400});
    for(const r of namedRoads(P))out.push({kind:'road',text:r.name,line:r.line,rank:2.5,width:Infinity});
    if(m.lake)out.push({kind:'lake',text:'Koran Lake',x:m.lake.x,z:m.lake.z,rank:1.5,wider:1400});
    return out.sort((a,b)=>a.rank-b.rank);
  },
};
