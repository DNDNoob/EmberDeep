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
// The morning of the first Kirodon under the seats, as the first chapter has it, for whoever is there to see it (games.js morning): lines, and between
// them where people go ({go}), how, and what is done. Places are in the hall's own frame; `huska` is Ezonai before he has anybody's armor on.
export const MORNING=[
  {go:{huska:[-1.45,7.1]},face:{huska:'bookkeeper'}},
  ['bookkeeper',"Please! Please, ask the master to spare me, I-I can't fight. I don't know how! I was a bookkeeper before all this!"],['huska',"I'm sorry, friend, but you know as well as I do, Fayodan wouldn't spare you."],
  {go:{huska:[1.5,-0.7]},face:{huska:'rallien'}},{do:'rattle',wait:0.8},['huska',"Hey, you, wake up. I've got your weapon here."],{do:'rattle',wait:1.6},
  {go:{huska:[0.7,14.9]},run:true,face:{huska:'fayodan'}},
  ['huska','Master Fayodan.'],['fayodan','What is it, Ezonai?'],['huska','One of the radiatories, I think his name was Rallien, is very sick. I could barely skeeg his pulse off him.'],
  ['fayodan',"Kalon's fire! That's stoning inconvenient. I was worried this would happen; he didn't look very good this morning."],['fayodan',"Well, let's have a look at him then."],
  {go:{fayodan:[3.7,0.5],huska:[4.0,-1.25]},door:'open',face:{fayodan:'rallien',huska:'rallien'}},
  ['fayodan','Come on, give me a hand turning him on his back, so we can have a proper look at him.'],{do:'turn',wait:1.4},
  ['fayodan',"Stones! The plague's gotten to him. He could barely fight, but he'll probably be dead in a day at this rate if I don't pay twice his worth for one of the sercie healers to come down here."],
  ['huska',"That'll take too long. The game will begin any minute. What are you going to do?"],{face:{fayodan:'huska',huska:'fayodan'},wait:1.6},
  {do:'shove',wait:0.9},{go:{fayodan:[1.45,0.3]},run:true,door:'shut',face:{fayodan:'huska'}},{do:'bars',wait:0.6},
  ['huska','Master, what are you doing?'],['fayodan',"I'm sorry lad, but there's just no way around it. You're a good kid, and you're quick on your feet. Who knows? Maybe you'll survive."],['fayodan','I had little more experience than you do now, when I was tossed into my first fight.'],
  ['huska',"Master, please! I can't fight!"],['fayodan',"It's a stonin' shame lad. It really is. Here ya go."],{do:'sword',wait:0.5},{go:{fayodan:'home'},along:true},
  ['teg','Don\'t worry kid, I will make sure to give you an honorable death!'],['teg','You see these marks? I\'ll let you guess what all sixty-eight of them mean.'],['vandian','Well, thank you Teg.'],['teg','Eh? For what?'],
  ['vandian','Why, for giving me yet another insult in my rapidly growing arsenal from which to assault you with! I already knew you were ugly, now I know you are stupid, too! There are only sixty-seven scratches on your handle.'],['teg','Why, I\'ll kill you, you snake!'],
  ['vandian','Come now, Teg. I really must advise that you leave such higher cognitive functions to those actually in possession of a brain. As for killing me, well, the day Teg the Clumsy can catch me, I\'ll gladly bend my neck.'],
  ['vandian','Well, on second thought, maybe I\'ll lift it. I\'m afraid if I got any closer to your feet, the smell just might make me faint, and going into the afterlife unconscious would be so undignified, I really must protest.'],
  {do:'slam',wait:0.8},['teg','I\'ll show you.'],['vandian','The name\'s Vandian, kid. Don\'t worry about Teg. He\'s all bark and no bite, on account of him missing several teeth that is.'],['teg','Why you imbecile! I\'m gonna kill you this time, Vandian. I—'],
  ['barna','I\'m sure we\'ll all be grateful if we see the other side of this fight. Ezonai, right?'],['huska','Yes.'],
  ['barna','I won\'t lie to you; it\'s going to be ugly out there. Your best chance for survival is to just stay out of combat. Don\'t engage anyone. If someone engages you, run in the opposite direction, and you might just survive.'],['huska','Thank you, Barna.'],
  ['barna','Rallien\'s armor will no longer prevent him from entering into Gorah\'s Court, but it might keep you this side of eternity. Take it off and put it on. He looks to be about your size.'],{do:'armor',wait:3},
  ['barna','The left vambrace is reinforced with iron. Do you feel the extra weight?'],['barna','Good. Now, if you must, raise your left arm to block a blow, you\'ll at least have a better chance that way than trying to block it with your sword, which will be little more than deadweight in your arms.'],
  ['teg','It\'s pointless trying to help the boy. He\'ll be food for mighty warriors like me in a matter of minutes.'],['vandian','Cannibalism, Teg? Really? I had suspected there were some animals, particularly ugly ones, that is, in your lineage, but I hadn\'t anticipated they would be so close in your ancestry.'],
  ['teg','Cannibalism? That\'s not what I… bah.'],['ezonai','Why are you helping me, Barna?'],['barna','You remind me of someone I once knew.'],
  ['barna','Last thing. There might be some artificial hills in the Barbitseum this time. Stay away from them. People go for them because they think it will give them an advantage, but it only makes you a target.'],
  ['barna','Stick to the edge of the arena, but not so far that your back gets pressed against a wall. And avoid getting too close to the Watch Tower, or else they might single you out for failing to engage in the fight.'],
];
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
  huska:{name:'Ezonai',seed:33,body:'fighter',look:{hair:lin(0x5a2c16),beard:false,iris:'#5f9a58',scale:0.955,smile:0,wear:[],cloth:lin(0x6a6660)},face:{heavy:-0.8,jaw:-0.7,brow:-0.5}},
  bookkeeper:{name:'The bookkeeper',seed:118,body:'carter',look:{beard:false,smile:0,scale:0.95}},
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
// Ezonai in what the Veiled Mistress sent him: a mail coat over red, and a sword with gadinium at the grip (league-lines.js VEIL)
export const GIFTED={cloth:lin(0x6e1a22),second:lin(0x8a9098),wear:['Vest','Guard']};
export const NOBLE_SEATS=[['aritea',0.475],['vania',0.488],['dantin',0.501],['yetan',0.462]],PROUD=['kalri',0.449];

/* ---------- lines ---------- */
export const LINES={
  offer:["A Kirodon, at midday. A death battle. Five schools, a hundred men, and it goes on until half of them are dead or too injured to fight. I am one short. Take a weapon off my rack and stand for Tega. A share of the prize, less mine.","Black ring, twenty men. I need the twentieth. Can you hold a blade the right way round?"],
  plain:["Kirodon at midday. Five schools, a hundred on the sand, and it goes on until half of them are dead or too injured to fight. I have room on my line.","You again. The black ring has a gap in it."],
  signed:["Good. Go to your cell and wait for the horn. When the doors go, walk out to the light.","Do not run from it all day. The men in the tower see everything."],
  noGame:["No Kirodon today. Come back in the morning of a game.","The sand is raked and the bars are down. There is nothing here for you today."],
  late:["You are too late for this one. Go up and watch."],
  absent:"Tega stood with nineteen today. Fayodan will not forget it.",
  won:["You stood to the end. Here is your share."],
  lost:["You owe the healer. I have already paid her out of your purse."],
  mark:'The horn of the coward. The red light is on you, and whoever kills you gets triple the points. They are all coming, so stand and fight!',
  // From here on, what the book has is word for word the book's (docs/aritor.md "The author's words"): chapters one and two.
  cells:{
    barna:["I won't lie to you; it's going to be ugly out there. Your best chance for survival is to just stay out of combat.","Don't engage anyone. If someone engages you, run in the opposite direction, and you might just survive.",
      "There might be some artificial hills in the Barbitseum this time. Stay away from them. People go for them because they think it will give them an advantage, but it only makes you a target.","Stick to the edge of the arena, but not so far that your back gets pressed against a wall.",
      "And avoid getting too close to the Watch Tower, or else they might single you out for failing to engage in the fight."],
    ezonai:["One way or another, I'm going to die.","It goes on until half of us are either dead or too injured to fight, and even then, there's always a chance a particularly demented game orchestrator will demand the fight continue.","I can't fight!"],
    teg:["Don't worry kid, I will make sure to give you an honorable death!","You see these marks? I'll let you guess what all sixty-eight of them mean.","You'll be food for mighty warriors like me in a matter of minutes."],
    vandian:["There are only sixty-seven scratches on his handle. I already knew he was ugly, now I know he is stupid, too!","Don't worry about Teg, kid. He's all bark and no bite, on account of him missing several teeth that is."],
    bookkeeper:["Please, ask the master to spare me, I-I can't fight. I don't know how! I was a bookkeeper before all this!"],
    sercie:["Lie still. Half of what hurts will be gone by evening.","You will keep the arm. Tell your trainer he owes me for it."],
  },
  // what the people in the box say, and when: t in seconds from the last horn, or an event of the fight. One after another, till something happens
  box:[{on:'horn1',say:[['yetan','Here they come! Black is Tega. My money is on black.']]},
    {on:'horn3',say:[['aritea','I know that these games are supposed to be the highlight of Koshan social life, but must there always be such bloodshed?'],['yetan','But Princess, is it not for the bloodshed that the people watch the games?'],['aritea','Do you have entertainment such as this in Nandoora, Yetan?'],
      ['yetan','Well, yes we have entertainment, but not quite of this nature.'],['aritea','Do your people enjoy watching that entertainment as well, Yetan?'],['yetan','Of course. You should see the turnout our Banji tournaments get!'],['aritea','Well then, it\'s quite clear that bloodshed doesn\'t determine how interesting a game can be.'],
      ['dantin','I do agree though, I wish the fights could be done with less bloodshed.'],['vania','How would such a thing be achieved?'],['dantin','Oh, in any number of ways, really. Score points based on hits rather than blood, provide better armor to the radiatories, focus on games involving more strategy.']]},
    {on:'cry',say:[['yetan','The games in and of themselves I see no issue with, but if there is fault to be found it is in the manner by which the warriors are selected. If they were all hardened, violent criminals, it would be one thing, but I have… heard that is not the case.'],
      ['dantin','We are refined, or so we say, and yet we can\'t seem to part with the centuries old practices of our ancestors. Perhaps reform is in order.']]},
    {on:'mark',say:[['aritea','What\'s going on? Someone is refusing to fight?'],['dantin','No, it looks like someone is running, trying to stay out of combat. He\'s actually doing a halfway decent job of it, by the looks of it too.'],['aritea','He looks like just a boy! He can\'t possibly know how to fight.'],
      ['dantin','In hard times, the military has been known to press lads as young as fourteen into the military, Arisvan, but in this case I\'d have to agree. He looks very poorly trained.'],['aritea','I thought there were rules against this. There\'s a requirement that radiatories be trained in combat prior to entering the Barbitseum. They threw him in to be slaughtered!'],
      ['yetan','In Nandoora, we have a saying Princess. Ya Toobah, Riah, Yakam: A law is only as useful as the measure by which it is enforced.']]},
    {on:'hill',say:[['dantin','Ah, see there. Now he\'s effectively trapped himself. There\'s nowhere for him to run.']]},
    {on:'no',say:[['aritea','They are from the same school. Why is he doing that?']]},
    {on:'over',say:[['dantin','Well then, he\'ll live to fight another day.'],['aritea','Dantin, will you do me a favor and determine which school that boy fought for? This can\'t happen again.']]}],
  // on the hill (kirodon.js), and what Ezonai thinks as he runs past somebody
  no:'No!',howl:'Aaargh!',defies:'No man defies me and lives.',watch:'Watch yourselves.',keeper:'Was that the bookkeeper from before?',
  count:n=>n+' more, and it is over!',
};
