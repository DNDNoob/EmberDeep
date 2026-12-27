// The achievement table: every achievement the game can award, one row each, keyed by the id that is stored in localStorage (emberdeep.ach).
// game.js's achieve(id) looks the id up here for the toast text; tools/hud_check.mjs fails when an achieve call with a literal id names an
// id that is not in this table.
//
// Strange-door rooms declare their own achievements in their descriptor (src/door-rooms/<id>.js, `achievements`); they are folded in below, so
// a new room's achievement needs no edit here. Achievements that belong to no room are listed in OWN.
//
// Never rename an id or reword a title once shipped: players' saves hold the id, and the toast shows the title.
import {ROOM_ACHIEVEMENTS} from './door-rooms/index.js';

const OWN=[
  {id:'infinite',title:"It's Bigger on the Inside",desc:'Discover your first infinite room'},
  {id:'strike',title:'Strike!',desc:'Threw one monster into another'},
  {id:'goldfish',title:'Best in show',desc:'Carried a goldfish ten floors down'},
];

export const ACHIEVEMENTS=Object.freeze(Object.fromEntries([...Object.values(ROOM_ACHIEVEMENTS),...OWN].map(a=>[a.id,a])));

// The title screen's "Achievements:" line shows these, in this order, once earned.
export const ACH_LINE=['rangerOverlook','infinite','knowledge','mooseWin','mooseLose'];

export const achievementDef=id=>ACHIEVEMENTS[id]||null;
