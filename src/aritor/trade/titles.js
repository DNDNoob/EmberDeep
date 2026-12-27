// What the slates and the journal call a trade and a district. Pure.
import {SHOPS} from '../signs.js';
import {WHERE} from '../people/book.js';

const TITLES={veg:'Vegetables',food:'Food',fish:'Fish'};
export const tradeTitle=t=>TITLES[t]||SHOPS[t]?.[0]||t.charAt(0).toUpperCase()+t.slice(1);
// for "seen ... by the harbor", in the townspeople's own words for each district; one with no name goes unnamed
export const whereWords=d=>Object.prototype.hasOwnProperty.call(WHERE,d)?WHERE[d]:'';
