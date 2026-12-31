// Who is at the Tega School and what is said there (docs/aritor.md "The Tega School"): where each of the named ones is by the time of day, who they
// are when talked with (people/talk.js personas, from Andrew's novel as far as its fourth chapter and nothing past it), the lines of the lesson, the
// duel and the meal after it, the ladder of the ring and what a place on it is worth. Pure words and numbers; school.js plays them.
import {PEOPLE} from './script.js';
import {HALL,CELLS,CORNER,TABLE,TREE,RING,POLES,PLACES} from '../civic/tegaschool.js';

export const SAVE_KEY='ariTega',PRE='tega-';
const PI=Math.PI,lin=h=>[16,8,0].map(s=>{const c=((h>>s)&255)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4});
// (twins: "tan, lithe looking warriors with black hair and nearly black eyes"; Sangi: "low cheekbones, brown eyes, and large ears")
const TWIN={hair:lin(0x120d0a),beard:false,skin:lin(0x8a5f42),iris:'#1d1410',scale:0.97,smile:0.2,cloth:lin(0x3a3634)};
export const FOLK={...PEOPLE,
  chosk:{name:'Chosk',seed:91,body:'fighter',look:{...TWIN,wear:['Vest']},face:{heavy:-0.6,jaw:0.1}},
  brosk:{name:'Brosk',seed:91,body:'fighter',look:{...TWIN,wear:['Guard'],cloth:lin(0x4a3c30)},face:{heavy:-0.6,jaw:0.1}},
  sangi:{name:'Sangi',seed:103,body:'fighter',look:{beard:false,iris:'#5a3a22',scale:0.98,smile:0.15,wear:['Guard'],cloth:lin(0x55504a)},face:{heavy:0.1,brow:-0.3}}};
export const NAMED=['fayodan','barna','ezonai','teg','vandian','chosk','brosk','sangi'];

/* ---------- where they are ---------- */
// [x,z,yaw,act] in the school's frame, by the part of the day; `in` for a floor indoors. act: null stands
const bed=k=>{const [s,i]=CELLS[k==='chosk'||k==='brosk'?'twins':k],w=(HALL.z1-HALL.z0)/7,z=HALL.z0+w*(i+0.5);return k==='brosk'?{x:HALL.x+s*3.3,z:z-w/2+0.45,yaw:PI/2,act:'lie',in:true,low:true}:{x:HALL.x+s*4.05,z:z+w/2-0.62,yaw:PI/2,act:'lie',in:true}};
export const seat=(i,act='sit')=>({x:PLACES[i][0],z:PLACES[i][1],yaw:0,act,in:true});
const RINGED=[[RING.x-0.9,RING.z+0.55],[RING.x+0.9,RING.z-0.55]],toward=(a,b)=>Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
export const PARTS=[[0.235,'dawn'],[0.285,'breakfast'],[0.345,'train'],[0.475,'meal'],[0.555,'train'],[0.735,'rest'],[0.785,'meal'],[0.86,'night']];
export const partOf=f=>{let p='night';for(const [t,n] of PARTS)if(f>=t)p=n;return p};
const table=(i,q)=>({x:[-6.8,-0.6][i]+(q&1?0.6:-0.6),z:q&2?8.75:7.05,yaw:q&2?0:PI,act:'sit'});
export function placeFor(k,part,{after=false,late=false}={}){
  if(k==='fayodan')return part==='night'||part==='dawn'?{x:-24.6,z:-16.7,yaw:PI/2,act:'lie',in:true}:part==='train'?{x:-1.6,z:-13.2,yaw:PI,act:null}:{x:-23.55,z:-12.4,yaw:-PI/2,act:'sit',in:true};
  if(part==='night')return bed(k);
  if(part==='dawn')return k==='barna'?{x:CORNER.x,z:CORNER.z,yaw:-0.6,act:'forms'}:k==='ezonai'&&!after?{x:CORNER.x-2.5,z:CORNER.z-1.5,yaw:-2.1,act:'forms'}:bed(k);
  if(part==='breakfast')return {barna:{x:CORNER.x,z:CORNER.z,yaw:-0.6,act:'forms'},ezonai:{x:CORNER.x-2.5,z:CORNER.z-1.5,yaw:-2.1,act:'forms'},vandian:table(1,1),chosk:table(0,0),brosk:table(0,3),sangi:table(1,2),teg:{x:-13.2,z:12.75,yaw:0,act:'sit',in:true}}[k];
  if(part==='train')return {barna:{x:CORNER.x+0.8,z:CORNER.z+0.6,yaw:toward([CORNER.x+0.8,CORNER.z+0.6],[CORNER.x-1.0,CORNER.z-0.5]),act:'pair',with:'ezonai',to:1},ezonai:{x:CORNER.x-1.0,z:CORNER.z-0.5,yaw:toward([CORNER.x-1.0,CORNER.z-0.5],[CORNER.x+0.8,CORNER.z+0.6]),act:'pair',with:'barna',to:0},
    chosk:{x:RINGED[0][0],z:RINGED[0][1],yaw:toward(...RINGED),act:'pair',with:'brosk',to:0},brosk:{x:RINGED[1][0],z:RINGED[1][1],yaw:toward(RINGED[1],RINGED[0]),act:'pair',with:'chosk',to:1},
    vandian:{x:POLES[5][0]+0.02,z:POLES[5][1]+0.34,yaw:PI,act:'lean'},sangi:{x:RING.x-2.9,z:RING.z+3.3,yaw:-0.7,act:'watch'},teg:{x:POLES[1][0]-0.8,z:POLES[1][1]-1.5,yaw:toward([POLES[1][0]-0.8,POLES[1][1]-1.5],POLES[1]),act:'pell'}}[k];
  if(part==='rest')return {barna:{x:26.2,z:12.2,yaw:PI/2,act:'sit'},ezonai:{x:24.6,z:13.6,yaw:1.0,act:'floor'},vandian:table(1,0),chosk:table(0,1),brosk:table(0,2),sangi:{x:8.1,z:9.9,yaw:0,act:'sit'},teg:{x:22.6,z:4.9,yaw:0,act:'sit',in:true}}[k];
  return {barna:seat(2),ezonai:seat(3),chosk:seat(0,'drink'),brosk:seat(1),sangi:seat(4),vandian:seat(5,'drink'),teg:{x:-13.2,z:12.75,yaw:0,act:'sit',in:true}}[k];
}


// what is said at the feast that evening (school.js feast): a toast, tall tales, Teg in the doorway, and what comes after
export const FEAST={at:9,
  toast:[['sangi',"That was stonin' brilliant what you did today!"],['chosk',"I'll second that! To Ezonai! Panther-slayer, chief strategist, and bull rider!"],['vandian',"Careful there, that looked dangerously close to a smile. Wouldn't want to step out of character, would we?"],
    ['barna',"You deserve this, kid. Look around at all of them. They're all here because of you."],['ezonai',"And you. I couldn't have done that without your help. As well as everyone, really."]],
  rode:[['vandian','And here is the other one who came in on a skizat. Somebody find them a mug.']],
  tales:[['sangi',"Well, you haven't seen nothing till you've witnessed a whole field of faddras stalks ignite during an eclipse."],['chosk',"Ha, that's nothing. I'd like to see you stand on the western shores of the Dumac Ocean when a wallwave comes racing toward you at high tide!"],['brosk',"Chosk, you've never done that."],['chosk',"Well, course I have. You just weren't there."]],
  teg:[['teg','I don know how you dith ith. I ha ith unther conthrol, thill you came anth screwthd ith up! Bah!']]};

/* ---------- the scenes of the book that are played through (school.js play) ---------- */
// A list: [who, line] is said when the last one is; {go:{who:place}} sends them there and waits for them, {send} does not wait; {act:{who:act}}, {wait:s},
// {near:[x,z,r]} waits for somebody to be there to see it; {plate:true} sets one down. The words are the book's, chapters four and ten (docs/aritor.md
// "The author's words"); some of what Ezonai only thinks there he says here, under his breath.
const W_=(HALL.z1-HALL.z0)/7,mid=k=>{const [s,i]=CELLS[k];return [HALL.x+s*3.0,HALL.z0+W_*(i+0.5)]},[EX,EZ]=mid('ezonai'),[BX,BZ]=mid('barna'),TBED=bed('teg');
const facing=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1]),AT=(p,to,act=null,o={})=>({x:p[0],z:p[1],yaw:facing(p,to),act,in:true,...o});
// the evening after the Kirodon, in the barracks: who is where before anybody comes in, and what is said
const WALL=[EX-0.75,EZ+W_/2-0.38],BY=[EX+0.2,EZ-0.45],AISLE_=[HALL.x-0.25,EZ+0.75];
export const EVENING={at:{ezonai:{x:WALL[0],z:WALL[1],yaw:0,act:'lean',in:true},barna:AT([BX,BZ],[BX-2,BZ]),vandian:{x:-14.6,z:-5.2,yaw:1.2,act:null},chosk:{x:-14.4,z:-2.2,yaw:1.4,act:null},brosk:{x:-14.0,z:-3.4,yaw:1.8,act:null},teg:{x:-13.2,z:12.75,yaw:0,act:'sit',in:true}},
  say:[{go:{barna:AT(BY,WALL)}},['barna','You should have taken advantage of the sauna while you had it. Your muscles need a chance to recover.'],{wait:0.8},['ezonai','Why?'],['barna','I already told you. You remind me of someone I once knew.'],
    ['ezonai','Who then? Whose memory could be so important you would risk your life for a stranger?'],['barna','Perhaps some other time.'],['ezonai','Well, thank you for saving me anyways.'],
    {send:{vandian:AT(AISLE_,WALL)}},['barna','No one deserves to be here. Not even the criminals among us. This is a fate far worse than death.'],{go:{vandian:AT(AISLE_,WALL)}},
    ['vandian','Not me. I let them capture me and put me in here.'],['ezonai','You… let yourself get captured?'],['vandian','Why, yes of course I did, and what fun it\'s been so far.'],
    ['barna','Whatever sickness is troubling your mind has begun to rub off on me, Vandian. Because I think I might actually believe you\'d do such a thing.'],['vandian','Not a sickness, Barna, just dashing good looks and a quick wit.'],
    ['barna','Hmpf. I\'d ask how you ended up in here, but I saw it play out in front of my own eyes, but how did you become a slave, Ezonai?'],{wait:2.2},
    ['barna','Well, I\'ll tell you how I ended up here, then. I grew up on the Northern plains of Reshav. Most people think of Reshav as one big desert, but really most of it is just very dry.'],
    ['barna','We don\'t have nearly as many Arisprings as you do here. Reshav has been on and off at war with Kosh for the better part of a century, though Kosh has continuously advanced their territory claims and we have steadily lost ours.'],
    ['barna','But hey, we\'ve outlasted most people groups. I remember the day the trumpet call sounded, warning us that Koshan troops were advancing.'],['barna','The men in our village prepared ourselves for war, but we were hopelessly outmatched. We had one tegastone and a few hundred farmers and herdsmen against the finest army the world has ever seen.'],
    ['barna','We were a poor excuse for a defense, but it was our home.'],['barna','The fighting was over before it began, and I was taken as a slave. A few different slave masters later and I found myself here.'],
    ['vandian','I\'m sorry for your loss, Barna.'],{send:{chosk:AT([HALL.x+0.5,EZ-1.6],BY),brosk:AT([HALL.x-0.5,EZ-1.9],BY)}},['barna','We\'ve all lost something to war, though some more than others.'],
    {go:{chosk:AT([HALL.x+0.5,EZ-1.6],BY),brosk:AT([HALL.x-0.5,EZ-1.9],BY)}},['chosk','Barna, you almost had him!'],['brosk','Yeah, if you\'d thrown that spear just a smidge harder you could\'ve killed him!'],['barna','Chosk and Brosk, killing is not something I take joy in.'],['chosk','Well neither do we, unless it\'s Teg of course.'],
    {send:{teg:AT([HALL.x+0.35,EZ-4.6],WALL)}},['brosk','Well, that, and skotters. Have you ever been on a skotter hunt? That is a kill worth taking joy in.'],['brosk','And you Keda, I\'d watch yourself, Teg doesn\'t like being made into a fool.'],
    {go:{chosk:bed('chosk'),brosk:bed('brosk')}},{go:{teg:AT([HALL.x+0.35,EZ-2.2],WALL)}},['teg','Training begins tomorrow, Keda.'],{send:{teg:TBED}},['vandian','How\'s the shoulder, Teg?'],['teg','Good as new.'],{wait:2.5},
    ['ezonai','Barna, what does he mean?'],['barna','Fayodan makes Teg train all of the new slaves, but Teg can\'t kill you, Fayodan wouldn\'t allow that.'],['ezonai','I could be black and blue and still breathing.'],['barna','I\'ll keep an eye on him tomorrow. If he steps out of bounds, I\'ll stop it.'],{wait:1}]};
// after the duel, in the same cell: he wakes
const COT=bed('ezonai'),UP={x:COT.x-0.25,z:COT.z-0.33,yaw:-PI/2,act:'sit',in:true};
export const WOKE=[['ezonai','Ouch.'],['barna','By Kalon\'s Fire, kid. First, you ignore my advice to stay away from the hills, then you overcompensate by humiliating the most dangerous radiatorie here? Are you trying to get yourself killed?'],
  {go:{ezonai:UP},wait:1},['ezonai','What happened?'],['vandian','You got between a dragon, an ugly one, and her brood. Though in this case it was Teg and his pride, but that was a splendid performance, Ezonai. I must say, I thoroughly enjoyed it.'],
  ['barna','Try not to encourage the kid to do anything else blatantly reckless, Vandian.'],['vandian','Why, I\'d never do such a thing. Well, seeing as he most likely won\'t spontaneously decide to die in the next hour, I\'m going to get something to eat. I am positively famished.'],{send:{vandian:table(1,1)},wait:3},
  ['barna','After Teg struck you, Vandian helped me pull him off you. I don\'t think he would have stopped beating you if we hadn\'t stepped in.'],['barna','Regardless, Teg probably won\'t get more than a slap on the wrist for this. Fayodan tends to be more lenient with his favorites like that.'],
  ['ezonai','Fayodan, he\'s the whole reason I\'m here and in this mess. Well, not entirely.'],['ezonai','How bad is it?'],{tell:'A long welt runs across his back.',wait:2.6},['barna','Well, I\'ve seen worse, and you\'re fortunate it doesn\'t look like he damaged your spine, but hopefully over the next few days the swelling will go down.'],
  ['barna','I applied a salve we have on hand which should help, but unfortunately, that\'s the extent of my medical knowledge.'],['ezonai','Well, thanks for saving my life, again, Barna.'],['barna','Ezonai, I\'d avoid being alone for the next couple days at least. Teg might still try something, but he probably won\'t try to train you, not after that.'],
  ['barna','How did you do it, anyways? I\'ve never seen someone with so little training move with that much intuition.'],['ezonai','I\'ll let you know when I find out.']];
// what the Veiled Mistress sent: Fayodan calls Ezonai over from his practice, and Barna stands by (school.js sponsored; the words in league-lines.js)
const CALL=[CORNER.x-4.6,CORNER.z-2.6],COMES=[CALL[0]+1.25,CALL[1]+0.7],BY_=[CALL[0]+1.5,CALL[1]+2.4];
export const SENT=L=>{const g=L.findIndex(([,t])=>/This is yours/.test(t))+1;return [{go:{fayodan:AT(CALL,COMES,null,{arm:'patronsword'})}},...L.slice(0,1),{go:{ezonai:AT(COMES,CALL),barna:AT(BY_,CALL)}},...L.slice(1,g),{act:{fayodan:null},go:{ezonai:AT(COMES,CALL,null,{arm:'patronsword'})},wait:1.2},...L.slice(g),{wait:1.5}]};
// the night of the feast: from the table, to Teg's cell with a plate, to the tree round the corner
const BARS=[HALL.x-0.72,TBED.z-0.55],SAT=[TREE.x-1.5,TREE.z-1.3],BESIDE=[SAT[0]-1.85,SAT[1]+0.6],ROUND=[CORNER.x-3.6,CORNER.z-1.6];
export const NIGHT={plate:[HALL.x-1.62,BARS[1]],say:[
  {send:{teg:TBED}},['sangi',"He's lost it. And good riddance to him too. I've met skotters nicer than him."],{wait:3},['barna','What are you doing?'],['ezonai',"I'm, I'm going to go check on him. Stoning idiot, I am."],['sangi',"Don't waste your time with him! What'd he ever do for you?"],
  ['ezonai',"What did I do to deserve being rescued by Barna? It's time we realize who the real enemy is. It isn't each other, it's them."],
  ['ezonai',"The game orchestrators, Kosh, the King, the nobility, the citizens who support the games by purchasing tickets, keeping them profitable. They're the ones we should hate, not each other."],['vandian','Good luck with that, Ezonai.'],
  {go:{ezonai:AT(BARS,[TBED.x,BARS[1]],null,{carry:'bread',arm:'platter'}),teg:TBED}},{near:[...BARS,6]},{act:{ezonai:'crouch'},plate:true,wait:1.6},{act:{ezonai:null},wait:3},
  ['teg','Do you know how I ended up here?'],{wait:1},['teg','My father was a Master Smith, one of the finest in Kosh, if he\'s still alive that is. His clients were some of the wealthiest in the Aritor nobility.'],
  ['teg','They would bring him materials, gemstones, tomatite, trostium, gold, silver, you name it. He mostly crafted jewelry, but he was even skilled enough to forge firesteel swords for wealthy officers, but father had a problem.'],
  ['teg','He liked gambling on the games a little too much, but he never could seem to pick a winner. He started skimming from the materials his clients brought him, selling the scraps to fuel his habit.'],['teg','Eventually, as was bound to happen, someone found out.'],{wait:1.5},
  ['ezonai','That still doesn\'t explain how you ended up here, though.'],['teg','Kosh, if anything, is efficient. They don\'t waste talent. You ever notice no one gets sent down here who could actually be useful?'],
  ['teg','My father was forced to join the army and continue to use his skillset for the kingdom, without pay. The real punishment was that his oldest son would be sent here to die.'],{wait:1},
  ['teg','Most radiatories are lucky to survive one season. This is my fifth. Each large year I struggle to climb the scoreboard, always hoping this will be the year; this will be the year I win and claim my freedom,'],
  ['teg','and every year some young, quick warrior slides in and takes my place. The season isn\'t even over yet, and I already know I\'ve been beat. I\'m cursed to live down here, forever.'],['teg','Ezonai, Fayodan has never owned a slave as long as me. He calls me his sure bet. Bah, it\'s useless.'],
  ['ezonai','You\'re right, Teg. It is useless. We all fight in the games, most dying, a few surviving, and only one ever gaining freedom. Let\'s stop playing by their rules. Let\'s make our own. Let\'s escape.'],
  ['ezonai','If enough radiatories joined us, we could escape the school, reach the harbor, steal a ship and leave this cursed city.'],['teg','And live our whole lives constantly looking over our shoulder, sleeping on wet ground, starving, hunted like dogs? Forget it.'],
  ['teg','Escape is impossible, the life you propose would be little better than the one we live now. No, Ezonai, there is no hope for us. This is our destiny to waste away here and eventually die at the tip of a younger man\'s blade.'],{wait:1.5},
  ['ezonai','I\'m sorry for what happened to you, Teg, but I won\'t give up, not yet.'],{wait:0.6},
  {go:{ezonai:AT(SAT,BESIDE,'floor',{in:false})}},{near:[...SAT,7]},{wait:3},{go:{barna:AT(BESIDE,SAT,'floor',{in:false})}},{wait:3},
  ['ezonai','Barna, I don\'t want to be angry anymore. I can\'t let what happened to Teg happen to me too. I can\'t give up all hope. I don\'t want to just exist anymore. I want to live, whatever that means, no matter the cost.'],['ezonai','How do you do it? Why don\'t the games consume you like they do everyone else?'],{wait:2},
  ['barna','Ezonai, what is inside you is not enough. You must find a purpose beyond yourself to live for, whatever that purpose is, it cannot originate from yourself.'],
  ['barna','You must find something to believe in, to fight for, that which will propel you even when you would otherwise have lost all will to live and surrendered hope.'],['barna','You must find that of which you will say, "It matters not what befalls me, only that this purpose be complete."'],
  ['barna','My wife and my daughter are that thing which I hold fast to. One day, I will see them again, whether in this life or the next, and I will tell them, no matter how dark the night grew, I have never surrendered hope of seeing them again.'],{wait:3},
  ['barna','How did you know?'],['ezonai','Know what?'],['barna','How did you know Fraya and Kalon School had teamed up on us?'],['ezonai','Sometimes, I can skeeg things I shouldn\'t be able to, like emotions.'],['barna','How?'],
  ['ezonai','I don\'t know how; I just do it. I\'ve always had a stronger perception than most, but since I was captured as a slave it\'s seemed to be getting stronger.'],['barna','Tell me what emotion I feel now.'],{wait:1},['ezonai','You feel confusion and bewilderment?'],['barna','You could have guessed that.'],
  ['ezonai','You could have asked me a better question. Here, there are currently five radiatories around the corner walking toward the barracks.'],['barna','I feel nothing, how can you skeeg that far away?'],
  {go:{barna:{x:ROUND[0],z:ROUND[1],yaw:1.2,act:null,run:true}},wait:1.2},{go:{barna:AT(BESIDE,SAT,'floor',{in:false,run:true})},wait:0.8},['ezonai','Careful Barna. I\'m not quite a god.'],
  ['barna','It all makes so much sense now. When you tripped Teg, the battle earlier today. You have a gift Ezonai. We need to train you to better make use of it.'],['ezonai','Ok, but how? I don\'t even know how I am doing it in the first place. It just sort of happens.'],['barna','I\'m not sure yet. Let me think on this.'],{wait:1.5},['barna','Kalon\'s Fire, what are you boy?'],{wait:2}]};
/* ---------- who they are, talked with ---------- */
const everyday=(work,home,food,howareyou,help,weather,family)=>({work,home,food,howareyou,help,weather,...(family&&{family})});
export const SHEETS={
  fayodan:{role:'Master of the Tega School',place:'the Tega School in Aritor',talk:2,aliases:['fayodan','master','master fayodan'],
    story:'You own the Tega School and the fighters in it. You fought yourself, long ago. Your school has just pushed out Kalon School and is third in the league. Teg is your surest earner.',
    manner:'You speak in short flat sentences and count in your head while others talk. You do not raise your voice.',opinions:'You think a man is worth what he brings in. You allow no blood inside the school, because blood costs money.',
    knows:'The five schools: Kalon red, Gado green, Tomah purple, Fraya cream, Tega black. A better rank means better living. The game masters send a letter before each game. The Kirodon is fought at midday.',
    everyday:everyday('I keep forty-five men fed and I put them on the sand. That is the work.','You are standing in it.','Bread, cheese, whatever the cook has. More of it since we went up in the league.','Third in the league. Ask me when we are second.','Do as you are told in here and you will come to no harm in here.','Dry. The sand will be fast.'),
    about:[['teg','He is the surest bet I own. He is not paid to be liked.'],['ezonai|boy|kid','He lived. I had not counted on it.'],['league|rank|third|kalon','We pushed out Kalon School. Third. Second pays better.'],['blood|rule','No bloodshed inside these walls. Outside them I sell tickets to it.'],['barna','Steady. He would earn more if he enjoyed it.']]},
  barna:{role:'a fighter of the Tega School, from Reshav',place:'the Tega School in Aritor',talk:3,aliases:['barna'],
    story:'You grew up on the northern plains of Reshav. Kosh came with the finest army in the world, and your village had one tegastone and a few hundred farmers and herdsmen. It was over before it began. You were sold a few times and ended here. You are in your forties.',
    manner:'You are calm and you measure your words. You have a smooth accent. You teach by asking for a price: a bruise now, rather than a death later.',opinions:'You take no joy in killing. You think no one deserves to be here, not even the criminals among you: it is a fate far worse than death.',
    knows:'Sword stances, every dawn round the corner by the skideram tree. How to stay alive in a Kirodon: keep near the wall but not against it, stay off the hills, stay away from the tower. Most of Reshav is not desert, only very dry. Skizats are ridden there in place of horses.',
    everyday:everyday('I practice at dawn, when there is room to. Then I practice with the rest.','The northern plains of Reshav. Most of it is just very dry.','Stale bread. You learn to chew slowly.','My shoulders ache and I am alive. A good morning.','Come round the corner at dawn. I will give you a lesson, and it will cost you a bruise.','In Reshav we would call this a wet day.','We have all lost something to war, though some more than others.'),
    about:[['reshav|home|village','We were a poor excuse for a defense, but it was our home.'],['skizat','You hold the yacaks, never pull them. A skizat goes where its herd goes.'],['ezonai|boy|kid','He reminds me of someone I once knew. Perhaps some other time.'],['teg','He is loud and he is strong, and he hates to look a fool. Remember the last one most.'],['sword|lesson|stance|teach','Swinging a sword begins with standing.'],['vandian','I might actually believe that he came here on purpose.']]},
  ezonai:{role:'a new fighter of the Tega School',place:'the Tega School in Aritor',talk:2,aliases:['ezonai','boy','kid','keda'],
    story:'You were a slave for months and were thrown into the Kirodon with no training. You lived, because Barna helped you. You sleep in the cell of a man who was too sick to fight. You will not talk about how you became a slave.',
    manner:'You are guarded and a little bitter, and you are honest when it slips out. You are young.',opinions:'You do not see why Barna would risk his life for a stranger. You think the food is terrible.',
    knows:'You can feel when people are near, better than most can. You keep that to yourself. The well fills from an arispring at night.',
    everyday:everyday('I try not to be hit. I am getting slower at being hit.','I would rather not.','Shoagt cheese and a loaf. I could eat the table as well.','Everything hurts. Ask me something else.','You could tell me when Teg is behind me.','It is quiet in the early morning. I like that.','I can\'t talk about that. Not now.'),
    about:[['slave|how did you|end up here','That is one thing I won\'t discuss.'],['barna','He did not have to help me. I keep asking him why.'],['teg','He says he wants to teach me how to fight. I have seen what he teaches.'],['vandian','He says he let himself be captured. I think he means it.'],['keda|coward','It is what they call somebody who runs. It was that or die.'],['fayodan|master|owner','Bastard. He\'s the whole reason I\'m here and in this mess. Well, not entirely.'],['rallien|cell','It was Rallien\'s cell. Now it is mine.']]},
  teg:{role:'the oldest hand of the Tega School',place:'the Tega School in Aritor',talk:2,aliases:['teg'],
    story:'You are the strongest fighter in the school and Fayodan\'s favorite. You train every new man whether he likes it or not. There is one scratch on your hammer for every man it has put down.',
    manner:'You are loud, you boast, and you take everything as an insult. You are missing teeth.',opinions:'You think running is for cowards. You think Vandian talks too much. You think you will win the season this year.',
    knows:'How many scratches are on your hammer: sixty-eight. How to win.',
    everyday:everyday('I break people. When there is nobody to break I break the poles.','Here. This is mine. Go and find your own.','More than you get.','Better than you will be.','Help? Pick up a sword and I will help you.','Who cares about the weather?'),
    about:[['ezonai|boy|keda','He ran. In front of everyone. Nobody runs from me twice.'],['hammer|scratch|sixty','Sixty-eight. Count them, if you can count.'],['vandian','One day I will catch him with his mouth open.'],['barna|reshi','The Reshi thinks he is a teacher.'],['fayodan','He knows what I am worth.']]},
  vandian:{role:'a fighter of the Tega School',place:'the Tega School in Aritor',talk:5,aliases:['vandian'],
    story:'You let the City Guard capture you and put you in here, and you say so cheerfully. You do not say why. You are quick, and you are handsome and you know it.',
    manner:'You are cheerful and mocking, and you use too many words. Every so often you are serious for one sentence and then cover it.',opinions:'You think Teg is a gift to anybody with a sense of humor. You think smiling is half of a fight.',
    knows:'That there are only sixty-seven scratches on Teg\'s hammer. A good deal about history that a prisoner has no reason to know.',
    everyday:everyday('I am very decorative, and I am hard to hit.','Oh, here and there. Mostly there.','I am positively famished. I am always famished.','Radiant. You may write that down.','Smile when you walk out. They pay to see your face.','It does wonders for my hair.'),
    about:[['captured|prison|why are you here|end up','I let them, of course. And what fun it has been so far.'],['teg','He is a dragon. An ugly one. I am very fond of him.'],['ezonai|boy|kid','A splendid performance is coming from that one, mark me.'],['barna','He thinks I have a sickness of the mind. It is only good looks and a quick wit.'],['scratch|hammer','I have counted. Sixty-seven. Do not tell him I told you.'],['vreh','Nobody won it. It was a bloodbath. The uniforms were dashing, though.']]},
  chosk:{role:'a fighter of the Tega School, and Brosk\'s twin',place:'the Tega School in Aritor',talk:5,aliases:['chosk','twin','twins'],
    story:'You and your twin Brosk were hired as caravan guards for a load of sheken pearls bound for Ruba. Bandits took the caravan and sold you both. You grew up in a village on a cliff over the Dumac Ocean.',
    manner:'You are eager and loud, and you tell tall tales. You say mucking and stoning.',opinions:'You think skotter hunting is the best thing there is.',
    knows:'The wallwaves on the western shore of the Dumac Ocean. Skotters. Which of you is which.',
    everyday:everyday('I hit my brother with a stick. He hits me back. It is a living.','A cliff over the Dumac Ocean. You could feel the spray on your face.','We get the good cheese now. Third in the league!','Mucking fine. Did you see that last bout?','Watch his feet, not his sword. That is free.','No salt in it. I miss the salt.','You have met Brosk. That is the lot.'),
    about:[['brosk|brother|twin','He is the slow one. He will tell you it is me.'],['ocean|wave|wallwave|sea','Waves a hundred feet tall, coming at the cliffs. I stood on the shore for one.'],['skotter|hunt','Have you ever been on a skotter hunt? You have not lived.'],['teg','Everybody wants to see him sit down in the dirt. Just once.'],['pearl|caravan|bandit','A mucking bit of bad luck, it was.']]},
  brosk:{role:'a fighter of the Tega School, and Chosk\'s twin',place:'the Tega School in Aritor',talk:3,aliases:['brosk','twin','twins'],
    story:'You and your twin Chosk were hired as caravan guards for a load of sheken pearls bound for Ruba. Bandits took the caravan and sold you both. You grew up in a village on a cliff over the Dumac Ocean.',
    manner:'You are dry, and you correct your brother.',opinions:'You think your brother has never stood in front of a wallwave in his life.',
    knows:'What really happened in every story that Chosk tells.',
    everyday:everyday('I hit my brother with a stick. It is the best part of the day.','A cliff over the ocean. Far from here.','It is food. It holds still.','Ask Chosk. He will tell you how we both are.','Keep away from Teg when he has been laughed at.','Hot. It is always hot in here.','Chosk. There is nothing I can do about that.'),
    about:[['chosk|brother|twin','He is the one talking.'],['ocean|wave|wallwave','He has never done that. I was there. We were both in bed.'],['teg','He doesn\'t like being made into a fool. Who does?'],['ezonai|boy|kid','I would watch myself, if I were him.']]},
  sangi:{role:'a fighter of the Tega School, from Brask',place:'the Tega School in Aritor',talk:4,aliases:['sangi'],
    story:'You are a few years older than the new boy and you have been here longer than you like. You have the look of a Braskite: brown eyes, low cheekbones and large ears.',
    manner:'You are open and quick to like people. You offer your hand.',opinions:'You think nobody ever stands up to Teg, and that somebody should.',
    knows:'A whole field of faddrass stalks catching fire during an eclipse. How to lose a bout without being hurt.',
    everyday:everyday('I stand in line, I fight in line, I eat in line.','Brask, a long time ago.','Sit down, there is bread. The cheese goes first.','Not dead. You?','Lose to me first. I do it gently.','Good drying weather, if we had anything worth washing.'),
    about:[['teg','I have met skotters nicer than him.'],['faddras|eclipse|fire','You have seen nothing till you have seen a field of faddrass stalks catch in an eclipse.'],['chosk|brosk|twins','Chosk is the one who has done everything. Brosk is the one who was there.'],['ezonai|boy|kid','He has guts. I hope he keeps them on the inside.']]},
};
// what each lets be known of themselves (the talk list's "Tell me about yourself")
const TOLD={fayodan:['Fayodan fought on the sand once, and now owns forty-five who do.'],barna:['Barna comes from the northern plains of Reshav, and was taken when Kosh came.'],ezonai:['Ezonai lived through a first Kirodon with no training at all.'],teg:['Teg keeps count on the handle of a warhammer, one scratch for each man.'],
  vandian:['Vandian says it was no accident, getting caught by the City Guard.'],chosk:['Chosk was guarding a load of sheken pearls on the road to Ruba when it all went wrong.'],brosk:['Brosk says that Chosk tells it wrong, whatever it is.'],sangi:['Sangi is from Brask, and shakes the hand of everybody new.']};
// the entries of the city's book for them, so gossip, talk and the journal know them as they know anybody
export function join(book,x,z,{ezonai=true}={}){
  for(const k of NAMED){const id=PRE+k;if(k==='ezonai'&&!ezonai||book.people[id])continue;const S=SHEETS[k];
    book.people[id]={name:FOLK[k].name,short:FOLK[k].name,role:S.role,details:[...TOLD[k]],traits:{talk:S.talk,tight:3,memory:4,wits:3,charm:k==='vandian'?5:k==='teg'?1:3},faction:'low',base:k==='teg'?-6:4,x:Math.round(x*10)/10,z:Math.round(z*10)/10,district:'arena',kind:'worker',sheet:S}}
}

/* ---------- the ring ---------- */
// from the bottom up: whom one must beat for the next place. tier: how much better than a pit fighter of the crawler's own level
export const LADDER=[{k:'sangi',tier:0.75,place:'fifth'},{k:'chosk',tier:0.95,place:'fourth'},{k:'vandian',tier:1.15,place:'third'},{k:'barna',tier:1.4,place:'second'},{k:'teg',tier:1.7,place:'first'}];
export const canSpar=k=>LADDER.some(q=>q.k===(k==='brosk'?'chosk':k));
// what the school keeps of a prize and what of the healer's bill it pays, by how many of the ladder have been beaten
export const TERMS=[{cut:0.40,healer:0},{cut:0.36,healer:0},{cut:0.32,healer:0.25},{cut:0.28,healer:0.5},{cut:0.24,healer:0.75},{cut:0.20,healer:1}];
export function foeOf(k,level=1){const q=LADDER.find(q=>q.k===(k==='brosk'?'chosk':k))||LADDER[0],L=Math.max(1,level|0),T=q.tier,hp=Math.round((9+L*4)*T);
  return {key:PRE+k,id:PRE+k,name:FOLK[k].name,hp,max:hp,ac:Math.round(10.5+L/2+(T-0.75)*3),hit:Math.round(1+L/2+(T-0.75)*3),die:6,plus:Math.round(L/3+T-0.75),save:1+Math.floor(L/3),damageType:'Basic',resist:[],vulnerable:[],cond:[],attacks:null}}
export const RING_LINES={
  start:{sangi:'Easy, now. I will go gently if you do.',chosk:'Wood only, and no crying to my brother.',brosk:'If you beat me, tell people it was Chosk.',vandian:'Do mind the face. It is on loan to the public.',barna:'Show me how you stand.',teg:'I will teach you. By example.'},
  won:{sangi:'That was good! You have done this before.',chosk:'Mucking brilliant! Again tomorrow.',brosk:'Well. That was Chosk you beat.',vandian:'How very embarrassing. Do not let it get about.',barna:'Good. You were standing when you swung.',teg:'Bah. My foot slipped.'},
  lost:{sangi:'Up you get. Here is my hand.',chosk:'Watch the feet! I told you, the feet!',brosk:'You looked at the sword. Everybody looks at the sword.',vandian:'Beautifully fallen. Truly.',barna:'You let your guard down. Better here than there.',teg:'Stay down. It suits you.'},
  yielded:{sangi:'Fair enough. Sit, there is water.',chosk:'Already? I was only getting warm!',brosk:'Sensible.',vandian:'A wise choice. I was about to be brilliant.',barna:'Knowing when to stop is also a lesson.',teg:'Ha! Run, then, Keda.'}};

/* ---------- lines ---------- */
export const DUEL_LINES={call:'Keda!',watch:'Go. I\'ll watch.',again:'Your Reshi friend can\'t help you now, Keda! Your training begins now, or are you going to run away again?',grateful:'You\'d better not run away from me again, Keda. You just be grateful Fayodan forbids bloodshed within the confines of the School.',
  want:'What do you want from me, Teg?',teach:'Why, I want to teach you how to fight, of course! And the best way to learn is by example.',away:'You\'re not getting away from me again, Keda.',escape:'You can\'t escape me forever!',
  foolish:'Ha! You think you can catch me? You\'re even more foolish than I thought, Keda. I\'ll teach you to run from me!',told:'Ha, see, I told you it was foolish!',done:'We\'re done here, Teg.',enough:'Enough, Teg! He is down.',easy:'Easy, big man. You have won. Look how very won you have.',cell:'No blood in my school. To your cell, Teg.'};
export const LINES={
  // the lesson
  lesson:{here:'It\'s good you\'re here. I can give you a few actual lessons before Teg publicly beats somebody.',plain:'You are early. Good. Take a wooden one.',guard:'First lesson: never let your guard down.',free:'Free lessons seldom produce anything of value. If you want to learn something, you must pay a price for it.',price:'Better a lesson you can afford now, than one that will cost you your life tomorrow.',
    stand:'Swinging a sword begins with standing. Bend your knees, and stand on the balls of your feet.',more:'A little less. What are you trying to do, squat?',block:'Now lift your sword and meet mine.',eased:'See how much easier that was, with your feet under you?',late:'Too late. Again.',strike:'Now you. Strike at me.',good:'Better.',both:'Both, now. Meet it, and then answer it.',end:'Enough. That is worth more than breakfast.',left:'We are done, then. The corner is here every morning.',done:'You have had your lesson today. Let it settle.'},
  // Fayodan, and signing on
  offer:['I am always short of bodies. Sign with Tega and you get a cell with your own key, a place at the table and the ring to train in. I keep my share of what you win.','You want to train here, you wear the black. Sign, or go home.'],
  sign:'Good. The third cell on the left, past the door. The key is yours. No blood inside these walls.',
  signed:['Work your way up that ring and I will keep less of what you win. That is how it goes here.','Third in the league. Do not cost me that.'],
  rank:n=>['You have beaten nobody yet. Start with Sangi.','You are fifth in the yard. The twins next.','Fourth. Vandian will not make it easy. He will make it annoying.','Third. Barna is waiting for you.','Second. There is only Teg.','First in the yard. I keep a fifth of what you win now, and I pay your healer. Do not tell the others.'][n],
  // (rests: a round of the league that Tega has no part in)
  game:(d,kind='kirodon',rests=false)=>rests?'The next is a round of the league, '+(d<1?'today':d===1?'tomorrow':'in '+d+' days')+', and we are not in it. Rest your arms. You can watch who we meet after.':'The next game is '+({league:'a round of the league, ',vreh:"the Battle of Vreh's Valley, ",suffer:'one they will not put a name to, ',eclipse:'the Fourth Battle, on the day of the eclipse, '}[kind===true?'vreh':kind]||'the Kirodon, ')+(d<1?'today':d===1?'tomorrow':'in '+d+' days')+', at midday. Be in the cells under the arena that morning.',
  // the letter, read to the table
  letter:['Radiatories. Good work in the last game. We pushed out Kalon School, and we are now ranked number three in the league!','As for the next game, I have the instructions from the game masters. It will be a reenactment of the Battle of Vreh\'s Valley: us, Kalon School and Fraya School. We fight as Attarian rebels, in a shield wall shaped like a V.','Teg, as the most senior radiatorie in the school, will command. We train until the day is set.'],
  // (as he comes in with it)
  bastard:[['ezonai','Bastard.'],['barna','That letter\'s got the details on the next game, so we can train for it.']],
  table:[['chosk','Ezonai, that was mucking incredible, what you did!'],['sangi','Yeah, no one\'s ever stood up to Teg like that before! The name\'s Sangi.'],['brosk','You\'d better watch yourself around him. I\'m starting to think he doesn\'t like you.'],['ezonai','Yeah, I had no idea.']],
  after:[['chosk','Does anyone remember who won the Battle of Vreh\'s Valley?'],['vandian','Nobody won. It was a bloodbath. But hey, I hear the Attarian rebel uniforms look quite dashing.']],
  thanks:{full:'You were calling out to me the whole time. I would not have moved half as fast without it.',some:'I heard you shout, out there. It helped.',none:'You watched, like the rest. I don\'t blame you.',took:'That blow was meant for my back. Why would you do that?'},
};
