// The civic buildings (docs/aritor.md "Civic buildings"): one descriptor a file, keyed by the site id of civic-sites.js.
// Adding one: copy _template.js, import it here, add it to the list. Nothing else changes.
import barracks from './barracks.js';
import dungeon from './dungeon.js';
import slavemarket from './slavemarket.js';
import slavequarters from './slavequarters.js';
import scholarsguild from './scholarsguild.js';
import smithsguild from './smithsguild.js';
import granary from './granary.js';
import embassy from './embassy.js';
import healer from './healer.js';
import customs from './customs.js';
import mint from './mint.js';
import inn from './inn.js';
import temples from './temples.js';
import council from './council.js';
import arenacells from './arenacells.js';
import arenalounge from './arenalounge.js';
import tegaschool from './tegaschool.js';
import under from './under.js';
import bathhouse from './bathhouse.js';
import playhouse from './playhouse.js';
import cemetery from './cemetery.js';
import latrines from './latrines.js';
import posts from './posts.js';

export const CIVIC_DEFS=Object.fromEntries([barracks,dungeon,slavemarket,slavequarters,scholarsguild,smithsguild,granary,embassy,healer,customs,mint,inn,bathhouse,playhouse,cemetery,...temples,...latrines,...posts].map(d=>[d.id,d]));
// rooms inside a landmark, which take no site of their own: `at` names the place, and its outside is the landmark's (own: it is drawn here)
export const HALL_DEFS={council,arenacells,arenalounge,tegaschool};
// what lies under a building (docs/aritor.md "Under the ground"): `at` is the site above
export const DEEP_DEFS={under};
