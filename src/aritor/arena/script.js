// What is said and settled round a Kirodon (docs/aritor.md "The Barbitseum"): its days, who stands where, their lines, a fighter's strength and
// weapon, the prize and the healer's bill. Pure numbers and words; games.js plays them.
import {maxHp,armorClass,weaponOf,statMod} from '../../bazaar-rules.js';
import {cleanCrawler} from '../../crawler.js';
import {skyState} from '../hours.js';

export const SAVE_KEY='ariKirodon',GORE_KEY='gore';
// the first Kirodon anybody can see (noon of the 18th), and after the book's own has been held, every other day. at: when they file in; till: the
// latest it may start; morning: when the cells fill and the trainer takes names; after: when the arena is empty again
export const FIRST_DAY=Math.floor(skyState(0).t)+1,WHEN={morning:0.27,crowd:0.36,at:0.468,till:0.56,after:0.70};
export const isGameDay=(day,seen)=>day>=FIRST_DAY&&(!seen||(day-FIRST_DAY)%2===0);
// the morning of the next one after a moment t
export function nextGame(t,seen){let d=Math.floor(t);if(t-d>WHEN.at-0.02)d++;while(!isGameDay(d,seen))d++;return d+0.40}

/* ---------- weapons, and what a crawler brings ---------- */
// reach in meters, dmg against a sword's, wait between blows in seconds, wide: how many a blow can meet
export const ARMS={sword:{label:'a sword',reach:2.5,dmg:1.12,wait:0.72,wide:1,style:'sword'},scimitar:{label:'a scimitar',reach:2.4,dmg:0.9,wait:0.58,wide:1,style:'sword'},axe:{label:'an axe',reach:2.4,dmg:1.3,wait:0.95,wide:1,style:'sword'},
  warhammer:{label:'a warhammer',reach:2.4,dmg:1.7,wait:1.25,wide:2,style:'sword'},battlespear:{label:'a battle spear',reach:3.2,dmg:1.05,wait:0.95,wide:1,style:'staff'},
  bow:{label:'a bow',reach:3.4,dmg:0.2,wait:1.5,wide:1,style:'bow'},
  longspear:{label:'a long spear and a small shield',reach:3.4,dmg:1.05,wait:0.9,wide:1,style:'staff',shield:true}};   // (handed out for Vreh's Valley, not on the wall)
export const RACK=Object.keys(ARMS).filter(k=>k!=='longspear'&&k!=='bow');
// the arena's weapon nearest to one a crawler wears ({weaponData:{weaponType},name}), or null
export function armFor(item){
  if(!item)return null;const s=((item.look||'')+' '+(item.weaponData?.weaponType||'')+' '+(item.name||'')).toLowerCase();
  return /hammer|mace|maul|club|mallet/.test(s)?'warhammer':/axe|hatchet|cleaver/.test(s)?'axe':/spear|staff|pole|lance|trident|halberd|glaive/.test(s)?'battlespear':/scimitar|saber|sabre|dagger|knife/.test(s)?'scimitar':/sword|blade|rapier/.test(s)?'sword':null;
}
// hit points out of the hundred everybody has, how hard they strike, and how much of a blow gets through to them. No sheet: a stranger, middling
export function strengthOf(saved){
  const c=cleanCrawler(saved,{signed:false});if(!c)return {hp:110,dmg:26,soak:0.85,arm:null};
  let hp,ac,d=4;try{hp=maxHp(c);ac=armorClass(c);const w=weaponOf(c)?.weaponData;if(w?.damageDice)d=w.damageDice.reduce((n,q)=>n+q.count*(q.sides+1)/2,0);d+=Math.max(statMod(c,'STR'),statMod(c,'DEX'))}catch{return {hp:110,dmg:26,soak:0.85,arm:null}}
  const lim=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
  return {hp:Math.round(lim(88+hp*2.2,90,190)),dmg:Math.round(lim(19+d*1.7,20,48)),soak:+lim(1-(ac-9)*0.035,0.5,1).toFixed(2),arm:armFor(weaponOf(c))};
}

/* ---------- money (setil: 8 to the duoa, 64 to the gado) ---------- */
// what is put up for each point, a little for having stood to the end, what the school keeps of it, and what the sercie asks for a night's healing
export const PRIZE={point:14,stood:64},CUT=0.4,HEALING=56;
export function settle(points,stood,cut=CUT){const all=points*PRIZE.point+(stood?PRIZE.stood:0),keeps=Math.round(all*cut);return {all,keeps,yours:all-keeps}}

/* ---------- who they are ---------- */
const lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
// looks of the people the book names: seed and body for aritorLook, and what is changed on it. cell: a key of civic/arenacells.js CELL
export const PEOPLE={
  fayodan:{name:'Fayodan',seed:21,body:'brute',people:'maradell',look:{hair:lin(0x2a2420),beard:true,beardColor:lin(0x3a332e),iris:'#d8dcd8',scale:1.02,smile:0,over:lin(0x3a2416)},face:{heavy:1.3,brow:1.2,jaw:0.9},spot:{x:2.2,z:16.4,yaw:Math.PI*0.9}},
  ezonai:{name:'Ezonai',seed:33,body:'fighter',look:{hair:lin(0x5a2c16),beard:false,iris:'#5f9a58',scale:0.955,smile:0.04,wear:['Vest','Guard'],cloth:lin(0x6a6660)},face:{heavy:-0.8,jaw:-0.7,brow:-0.5},arm:'sword'},
  barna:{name:'Barna',seed:44,body:'brute',people:'reshavi',look:{hair:lin(0x17110d),beard:true,beardColor:lin(0x2c2622),skin:lin(0x6b4a3a),iris:'#4a3524',scale:1.0,smile:0.08},face:{heavy:0.4},arm:'battlespear'},
  teg:{name:'Teg',seed:52,body:'brute',people:'koshan',look:{beard:true,scale:1.12,smile:0.3,over:lin(0x2a1a10)},face:{heavy:1.2,brow:1.4,jaw:1.3},arm:'warhammer'},
  vandian:{name:'Vandian',seed:61,body:'fighter',look:{hair:lin(0xc9a860),beard:false,iris:'#a9cfe8',scale:0.985,smile:0.25,cloth:lin(0xc99a1e),trouser:[1.2,1.17,1.1],wear:['Guard']},face:{heavy:-0.4,jaw:0.2},arm:'sword'},
  rystaff:{name:'The man with the Rystaff',seed:75,body:'brute',people:'spadillite',look:{wear:['Helm2'],scale:1.05,over:lin(0x2e2a28)},arm:'rystaff'},
  sangi:{name:'Sangi',seed:91,body:'fighter',people:'koshan',look:{beard:true,cloth:lin(0x33302e),second:lin(0x3a2c22),wear:['Vest','Guard']}},
  chosk:{name:'Chosk',seed:97,body:'fighter',people:'reshavi',look:{beard:false,cloth:lin(0x2c2a2c),second:lin(0x3a2c22),wear:['Vest','Helm2','Guard'],scale:1.03}},
  rallien:{name:'Rallien',seed:82,body:'carter',look:{beard:false,smile:0,scale:0.96}},
  sercie:{name:'Sercie healer',seed:12,body:'sage',role:'sercie',spot:{x:-11.9,z:17.6,yaw:0.5}},
  aritea:{name:'Aritea',seed:7,body:'gown',role:'noble',look:{hair:lin(0xd9b36a),cloth:lin(0x7a1420),over:lin(0x7a1420),second:lin(0xe8dcc0),iris:'#8065a0',scale:0.95,smile:0.1,wear:['Jewels']},face:{heavy:-1,jaw:-0.8,brow:-0.7}},
  vania:{name:'Vania',seed:17,body:'gown',role:'noble',look:{hair:lin(0x1c130e),cloth:lin(0x1c4a6a),over:lin(0x1c4a6a),wear:['Jewels','Cloak'],smile:0.2}},
  dantin:{name:'Dantin',seed:27,body:'robe',role:'noble',look:{beard:true,wear:['Cloak','Sword'],smile:0.05}},
  kalri:{name:'Kalri',seed:47,body:'robe',role:'noble',people:'koshan',look:{hair:lin(0x0c0a0b),beard:false,iris:'#a8622c',cloth:lin(0x2a1216),over:lin(0x2a1216),second:lin(0x8a6a2a),wear:['Cloak','Sword'],scale:1.02,smile:0.12},face:{bones:0.9,jaw:0.2,heavy:-0.6}},
  lordA:{name:'A lord',seed:131,body:'robe',role:'noble',people:'koshan',look:{beard:true,wear:['Jewels'],smile:0.25}},
  lordB:{name:'Another lord',seed:142,body:'robe',role:'noble',people:'koshan',look:{beard:false,wear:['Cloak'],smile:0.15}},
  yetan:{name:'Yetan',seed:37,body:'robe',role:'noble',look:{beard:false,wear:['Jewels'],smile:0.3}},
};
export const NOBLE_SEATS=[['aritea',0.475],['vania',0.488],['dantin',0.501],['yetan',0.462]],PROUD=['kalri',0.449];

/* ---------- lines ---------- */
export const LINES={
  offer:["I am one short, and the horn sounds at midday. Take a weapon off my rack and stand for Tega. A share of the prize, less mine.","Black ring, twenty men. I need the twentieth. Can you hold a blade the right way round?"],
  plain:["Kirodon at midday. Five schools, a hundred on the sand, and it stops when half of them are down. I have room on my line.","You again. The black ring has a gap in it."],
  signed:["Good. Go to your cell and wait for the horn. When the doors go, walk out to the light.","Do not run from it all day. The men in the tower see everything."],
  noGame:["No Kirodon today. Come back in the morning of a game.","The sand is raked and the bars are down. There is nothing here for you today."],
  late:["You are too late for this one. Go up and watch."],
  absent:"Tega stood with nineteen today. Fayodan will not forget it.",
  won:["You stood to the end. Here is your share."],
  lost:["You owe the healer. I have already paid her out of your purse."],
  cells:{
    barna:["First time? Then listen. Stay out of the fighting for as long as they let you.","Keep to the edge of the arena, but not so far that your back gets pressed against a wall.","Stay off the hills. A hill only makes you a target.","Block with the arm that has the iron on it. Keep the other one for the blade.","And stay away from the tower."],
    ezonai:["I have never done this. Do you think it shows?","The boy over there is sick. Nobody has come for him.","Barna says to stay by the wall. But not against it. How far is that?"],
    teg:["Sixty-eight. One scratch for every man. There is room on the handle for more.","Do not stand near me out there. I swing wide."],
    vandian:["He says sixty-eight. I have counted. There are only sixty-seven scratches on your handle, Teg.","Smile when you walk out. They pay to see your face."],
    rallien:["Leave me be. I cannot even stand up."],
    sercie:["Lie still. Half of what hurts will be gone by evening.","You will keep the arm. Tell your trainer he owes me for it."],
  },
  // what the people in the box say, and when: t in seconds from the last horn, or an event of the fight
  box:[{on:'horn1',who:'yetan',line:'Here they come! Black is Tega. My money is on black.'},{on:'mark',who:'vania',line:'The red light! He has been running from them. Oh, now he will have to fight.'},{on:'marked',who:'aritea',line:'He looks like just a boy!'},
    {on:'hill',who:'dantin',line:'He is on a hill. That is a mistake.'},{on:'defies',who:'aritea',line:'They are from the same school. Why is he doing that?'},
    {on:'over',who:'aritea',line:'Dantin, will you do me a favor and determine which school that boy fought for? This can\'t happen again.'}],
  defies:'No man defies me and lives.',enough:'The horn is about to sound, Teg. Put it down.',after:'Watch yourselves.',
  count:n=>n+' more, and it is over!',
};
