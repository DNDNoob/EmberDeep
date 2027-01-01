// What the ranks of stealth and hunting do (docs/aritor.md "Crime and hunting"); what the player is told of them is in ../skills.js SKILLS. Pure.
//   every rank counts a little (per), and each rank from its own on gives one thing more
export const STEALTH={
  felt:0.06,       // off the chance of a hand being felt, a rank
  seen:0.1,        // share off how likely an onlooker or a guard is to notice, a rank
  heard:0.07,      // share off how near a beast lets one creep, a rank
  eye:1,judge:2,quick:3,backstab:4,slip:5,   // the rank each thing comes with
  quickSecs:0.7,back:2,
  xp:{lifted:10,felt:2,crept:1,quiet:12,escaped:15},
};
export const HUNTING={
  dmg:0.08,        // more harm to a beast, a rank
  trail:1,clean:2,unaware:3,draw:4,trophy:5,
  cleanOdds:0.35,first:2,drawWait:1.0,trophyOdds:0.2,
};
export const has=(rank,at)=>rank>=at;
