// What can be hunted in Ari (hunt.js; docs/aritor.md "Crime and hunting"): every animal there is, how much it takes to fell it, whose it is, what it
// gives and what felling it teaches. Pure. (The arena's panthers, the post's dragons and whatever a player rides are nobody's quarry.)
//   ANIMALS[kind] {hp, wild (nobody's: not theft), goods: [good ids of ../trade/goods.js], xp (hunting XP, the measure of how hard), trophy}
export const ANIMALS={
  deer:{hp:45,wild:true,goods:['venison','deerskin'],xp:8,trophy:'antlers'},rabbit:{hp:12,wild:true,goods:['rabbits'],xp:4},
  dragon:{hp:70,wild:true,goods:['dragonscale'],xp:20,trophy:'dragonhorn'},flomgogem:{hp:40,wild:true,goods:['pelt'],xp:7},treeosk:{hp:25,wild:true,goods:['pelt'],xp:7},
  vinebug:{hp:2,wild:true,goods:[],xp:1},tidewalker:{hp:6,wild:true,goods:['tidewalkers'],xp:1},padayipm:{hp:14,wild:true,goods:['pelt'],xp:5},
  // the rest are somebody's (but for a back-street cat)
  goat:{hp:40,goods:['goatmeat']},pig:{hp:45,goods:['pork']},horse:{hp:130,goods:['roughhide']},bruskav:{hp:180,goods:['bruskav','bruskav','hides']},
  skotter:{hp:160,goods:['roughhide','roughhide']},donkey:{hp:90,goods:['roughhide']},skizat:{hp:110,goods:['roughhide']},dog:{hp:30,goods:[]},cat:{hp:12,goods:[]},
};
// how big the ones are that have no row in ../fauna/minds.js KINDS
export const BODY={padayipm:{len:0.3,r:0.1,tall:0.35},tidewalker:{len:0.16,r:0.14,tall:0.2}};
// what is said on taking: one of it, and two
export const GOT={venison:['a haunch of venison','two haunches of venison'],deerskin:['a deerskin','two deerskins'],rabbits:['a brace of rabbits','two brace of rabbits'],
  goatmeat:['a joint of goat','two joints of goat'],pork:['a joint of pork','two joints of pork'],bruskav:['a joint of beef','two joints of beef'],hides:['the hides','two lots of hides'],
  roughhide:['a rough hide','two rough hides'],pelt:['a small pelt','two small pelts'],tidewalkers:['a string of tidewalkers','two strings of tidewalkers'],
  dragonscale:['a bundle of dragon scales','two bundles of dragon scales'],antlers:['a fine pair of antlers','two pairs of antlers'],dragonhorn:['a dragon horn','two dragon horns']};
