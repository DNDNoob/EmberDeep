// The places the side quests ask for by name, read from the city's own table (quest-places.js): windows:N (in the hymn's order), roof:scope,
// roof:desk, blossoms[:cloths], faddras:N, cover:N, island[:owner|heap|edge|pods|young] and basket:N. A spot is
// {x,z,y?,r?,lx?,lz?,exact?}: where one stands, how near is near enough, and where one looks. No y means "on whatever is underfoot", which
// on the floating farm moves.
import {questPlaces} from '../quest-places.js';
import {FARM} from '../quest-ground.js';
import {isleOf} from '../isles.js';

// the order the hymn names them (quests/windows.js)
export const HYMN=['gado','tega','kalon','ari','vando','tomah','fraya'];
const stand=(at,look,r,y)=>({x:at.x,z:at.z,lx:look.x,lz:look.z,r,exact:true,...(y===undefined?{}:{y})});
// a point on the small farm: u toward its bridge, v across
function farm(D,u,v){const a=D.isle.farm.a,c=Math.cos(a),s=Math.sin(a);return {x:D.x+c*u-s*v,z:D.z+s*u+c*v}}
const ISLAND={
  owner:D=>({...farm(D,3,-3.2),exact:true}),
  heap:D=>({...stand(farm(D,-6.6,0),farm(D,-9,0),2.6),isle:true}),
  edge:D=>{const a=D.isle.farm.a+2.2,q=isleOf(D.isle).edge(((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI)),c=Math.cos(a),s=Math.sin(a);
    return stand({x:D.x+c*(q-2.6),z:D.z+s*(q-2.6)},{x:D.x+c*q,z:D.z+s*q},2.2)},
  pods:D=>stand({x:D.pods.x+(D.x-D.pods.x)*0.22,z:D.pods.z+(D.z-D.pods.z)*0.22},D.pods,2.2),
  young:D=>({x:D.youngAt.x,z:D.youngAt.z,r:FARM.young.r,exact:true}),
};
export const SPOTS={
  windows:(P,i)=>{const T=questPlaces(P),w=T.windows.find(w=>w.god===HYMN[+i||0]);return w&&stand(w.stand,w,1.8,w.stand.y)},
  roof:(P,what)=>{const R=questPlaces(P).roof;if(!R)return null;// beside the seat, where somebody writes by night
    return what==='desk'?stand({x:2*R.seat.x-R.desk.x+(R.desk.z-R.seat.z)*1.2,z:2*R.seat.z-R.desk.z-(R.desk.x-R.seat.x)*1.2},R.desk,2.4,R.y):stand(R.scope.stand,R.scope,1.9,R.y)},
  blossoms:(P,what)=>{const B=questPlaces(P).blossoms;return B&&(what==='cloths'?{x:B.cloths.x,z:B.cloths.z}:{x:B.bench.x,z:B.bench.z})},
  faddras:(P,i)=>{const f=questPlaces(P).faddras[+i||0];return f&&{x:f.x,z:f.z,r:2.3,exact:true}},
  cover:(P,i)=>{const c=questPlaces(P).blossoms?.covers[+i||0];return c&&stand(c.stand,c,1.7)},
  island:(P,what)=>{const D=questPlaces(P).island;return D&&(ISLAND[what]||ISLAND.owner)(D)},
  basket:(P,i)=>{const D=questPlaces(P).island,b=D?.baskets[+i||0];return b&&{x:b.to.x,z:b.to.z,r:2.2,exact:true}},
};
