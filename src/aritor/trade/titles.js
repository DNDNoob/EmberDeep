// What the slates and the journal call a trade and a district. Pure.
import {SHOPS} from '../signs.js';

const TITLES={veg:'Vegetables',food:'Food',fish:'Fish'};
export const tradeTitle=t=>TITLES[t]||SHOPS[t]?.[0]||t.charAt(0).toUpperCase()+t.slice(1);
// for "seen ... at the harbor"; a district with no name here goes unnamed
const WHERE={harbor:'at the harbor',shipyard:'at the shipyard',smith:'in the smiths\' quarter',arena:'by the arena',market:'in the market quarter',old:'in the old town',
  college:'at the college',noble:'in the noble quarter',villa:'among the villas',south:'in the south city',common:'in the common quarter',slum:'in the poor quarter',gate:'by the gate'};
export const whereWords=d=>Object.prototype.hasOwnProperty.call(WHERE,d)?WHERE[d]:'';
