// What the fortune teller says, and what it turns into a floor or two later in the maze. Ids are carried in the run, so never rename one.
//   {id, line: what she says (vague), later: what you see when it comes true, come(X)}   X is what src/game.js lends it: {P, maxHp, gems(n), clamp}
// Good ones outnumber bad ones; none of them can kill you.
export const FORTUNES=[
  {id:'gold',line:'I see something small and bright, and more of it than you had.',later:'Gems, piled neatly where you arrived.',come:X=>X.gems(8)},
  {id:'light',line:'When you think it is getting dark, it will not be.',later:'Your torch burns as if it were new.',come:X=>{X.P.fuel=100}},
  {id:'mend',line:'An old hurt closes. You will not see who closes it.',later:'You feel whole.',come:X=>{X.P.hp=X.maxHp()}},
  {id:'spark',line:'You will reach into your pocket and be glad.',later:'Two flash bombs you do not remember packing.',come:X=>{X.P.flash+=2}},
  {id:'stone',line:'A stone stands between you and a bad day.',later:'A ward stone, warm, in your hand.',come:X=>{X.P.ward=1}},
  {id:'coin',line:'Fortune favors you. Not much. But it does favor you.',later:'One gem. She did say not much.',come:X=>X.gems(1)},
  {id:'dim',line:'Something down there is thirsty, and you are carrying what it drinks.',later:'Your torch sinks low, all at once.',come:X=>{X.P.fuel=Math.min(X.P.fuel,45)}},
  {id:'cold',line:'Bring a coat.',later:'A cold you cannot see takes hold of your legs.',come:X=>{X.P.chill=Math.max(X.P.chill||0,6)}},
];
export const fortuneOf=id=>FORTUNES.find(f=>f.id===id)||null;
