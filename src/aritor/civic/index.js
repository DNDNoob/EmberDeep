// The civic buildings (docs/aritor.md "Civic buildings"): one descriptor a file, keyed by the site id of civic-sites.js.
// Adding one: copy _template.js, import it here, add it to the list. Nothing else changes.
import barracks from './barracks.js';
import dungeon from './dungeon.js';

export const CIVIC_DEFS=Object.fromEntries([barracks,dungeon].map(d=>[d.id,d]));
