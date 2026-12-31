// What the people of Aritor (./book.js) say: hellos, remarks in passing, refusals, what they make of something just done, and the
// talk a street event leaves behind. Pure: no THREE, no page; the dice come in with the question.
//   greeting(p,ctx)  remark(p,ctx)  refusal(p,ctx)  reaction(p,kind,ctx) -> a plain string, or ''
//   eventNews(eventId,place) -> {text,tone} or null (an event nobody talks about)
// p: a person of the book, with its id. ctx: {score,tier,level,met,name,rng,district}
//   score/tier: the player's standing (src/reputation.js); level: wanted 0..3; name: the player's; rng: 0..1
//   met: how many times this person has been met, counting this one (0 or 1 is a first meeting)
// Lines are spoken, short and never a hint about the game: no keys, no places to find things.

import {hashStr} from '../../lib/rng.js';
import * as oaths from './oaths.js';

// voices: child, guard, royal, tavern, noble, low, priest, scholar, sercie (hellos of their own, the scholars' lines otherwise), plain
// (workers too)
export const voiceOf=p=>p?.kind==='child'?'child':p?.kind==='guard'?'guard':p?.kind==='royal'?'royal':
  p?.kind==='priest'?'priest':p?.kind==='scholar'?'scholar':p?.kind==='sercie'?'sercie':p?.kind==='worker'?'plain':
  p?.kind==='keeper'&&/tavern/.test(p.role||'')?'tavern':p?.faction==='noble'?'noble':p?.faction==='low'?'low':'plain';
// short with strangers, by their nature and their name: about one in six grown people. Hosts are not: turning people away is bad for trade
export function gruff(p){
  if(!p||p.sheet||p.kind==='child'||p.kind==='priest'||voiceOf(p)==='tavern')return false;
  const t=p.traits||{},c=t.charm??3;
  return c<=1||c===2&&((t.talk??3)<=2||hashStr('gruff:'+p.name)%3===0);
}
// how they take the player: enemy, wanted, hated, cold, watched, plain, warm, dear
export function bandOf({score=0,tier,level=0}={}){
  if(level>=3)return 'enemy';
  if(level>=2)return 'wanted';
  if(tier==='hated'||score<=-60)return 'hated';
  if(tier==='disliked'||score<=-25)return 'cold';
  if(level>=1)return 'watched';
  if(tier==='respected'||tier==='beloved'||score>=35)return 'dear';
  return tier==='liked'||score>=10?'warm':'plain';
}
const L=s=>s.split('|');
// those with a bowl or a hand held out: what they say as somebody comes by, and once they have been given something
export const ASKING={
  beggar:L('A coin, if you can spare one.|Gado keep you. Anything helps.|I hauled nets until my back went. Anything you can spare.|I laid half the stones in this street. A coin for an old mason?|Good day to you. That is free. The rest is up to you.|Even a kind word. A coin is better, mind.'),
  urchin:L('Lost? I know every street. A coin or two and I will take you.|Got a coin? I\'ll watch your boots for you.|Please? We only had the one loaf, and there\'s all of us.|You look rich. Are you rich?|One coin! I know a song. It\'s a good one.|My sister\'s hungry. She won\'t say, but she is.'),
};
export const THANKS={
  beggar:L('"Bless your door."|"That is supper. Thank you."|"You are kinder than most."|"May your road be short."|"I will remember your face, and not for anything bad."|"Thank you. I mean that."'),
  urchin:L('"Really? Really! Come on, come on!"|"Thank you! You\'re all right, you are!"|"It\'s a whole one! Look!"|"We\'ll split it. We always split it."'),
};
// a voice's lines in a table: its own, else the scholars' for a sercie
const own=(table,v)=>table[v]||(v==='sercie'?table.scholar:undefined);
const pick=(list,ctx)=>list[Math.min(list.length-1,Math.max(0,((ctx?.rng?ctx.rng():Math.random())*list.length)|0))]||'';
// {n}: the player's name, or a word that fits when they have none; {me}: the speaker; {role}: what they are. Whatever lands at the
// start of a sentence gets its capital ("I'm Emwen. A food seller, ...")
export const fill=(line,p,ctx)=>{
  const name=ctx?.name&&!/^the delver$/i.test(ctx.name)?String(ctx.name).slice(0,40):'';
  return line.replaceAll('{n}',name||(voiceOf(p)==='noble'||voiceOf(p)==='royal'?'traveler':'friend')).replaceAll('{me}',p?.short||p?.name||'me').replaceAll('{role}',p?.role||'a neighbor').replace(/(^|[.!?]["']?\s+)([a-z])/g,(m,a,c)=>a+c.toUpperCase());
};
const from=(table,p,ctx)=>{const v=voiceOf(p),band=bandOf(ctx),list=own(table,v)?.[band]||table.plain[band];return list?fill(pick(list,ctx),p,ctx):''};

/* ---------- hello ---------- */
// the first time: who they are
const INTRO={
  child:L('I\'m {me}. You\'re big. What are you doing here?|They call me {me}. Are you lost?|I\'m {me}! Do you want to see how fast I run?|{me}, that\'s me. Who are you supposed to be?'),
  guard:L('{me}, {role}. Keep the peace and we\'ll get along.|Name\'s {me}. I\'m on watch, so make it quick.|I\'m {me}, {role}. New in town, are you?'),
  royal:L('{me}, {role}. State your business briefly.|I am {me}, of the palace watch. You may look, not loiter.|{me}. I am on duty.'),
  tavern:L('Come in off the street! I\'m {me}, {role}.|I\'m {me}. {role}, for my sins. Sit where there\'s room.|New face! {me}\'s the name, and the cups are mine.'),
  noble:L('I am {me}, {role}. How may I be of service?|Good day. {me}. I don\'t believe we have been introduced.|{me}, {role}. Do mind the displays.'),
  low:L('{me}. {role}. You\'re not from the watch, are you?|Name\'s {me}. Don\'t stare, it\'s rude.|I\'m {me}. What brings you down this way?'),
  priest:L('Gado warm you. I\'m {me}, {role}.|I am {me}, {role}. Sit a moment, if you like.|A new face. I\'m {me}.|{me}, {role}. You look as if you have walked far.'),
  scholar:L('Oh. Hello. I\'m {me}, {role}.|{me}, {role}. Forgive me, I was miles away.|I am {me}. I do not believe we have met.|My name is {me}. Yours can wait until I have somewhere to write it.'),
  sercie:L('I\'m {me}, {role}. You caught me resting.|{me}, {role}. Forgive me, it was a long walk in.|I am {me}, {role}. Yes, the blue robe gives it away.'),
  worker:L('Good day. I\'m {me}, {role}.|{me}, {role}. Mind where you step.|Haven\'t seen you before. I\'m {me}.|I\'m {me}. {role}, most days.'),
  plain:L('Good day. I\'m {me}, {role}.|I\'m {me}. {role}, if you need one.|Haven\'t seen you before. I\'m {me}.|{me}\'s my name. Looking or buying?'),
};
const HELLO=oaths.lay({
  child:{plain:L('You again!|Hello. I\'m busy.|Did you want something?'),warm:L('{n}! Watch this!|It\'s {n}! I told them you\'d come back.|Hi {n}! Guess what I found!'),
    dear:L('{n}! {n}! Over here!|Everybody, it\'s {n}!|You\'re my favorite grown-up. Don\'t tell.'),watched:L('Are you in trouble? You look like you\'re in trouble.|The guards were looking at you.'),
    cold:L('I\'m not supposed to talk to you.|Go away. You\'re mean.'),hated:L('No! Leave us alone!|I\'m telling! I\'m telling on you!'),
    wanted:L('That\'s the face on the paper!|You\'re on the poster. I\'m not scared. I\'m a bit scared.'),enemy:L('Run! It\'s them!|Don\'t! I\'ll scream, I will!')},
  guard:{plain:L('Yes? What is it?|Afternoon. Or whatever this is.|Move along if you\'ve no business.'),warm:L('{n}. Good to see an honest face.|Staying out of trouble, {n}? Good.|All quiet so far. You?'),
    dear:L('{n}! The sergeant speaks well of you.|If more folk were like you, {n}, I could sit down.|Always a pleasure, {n}.'),watched:L('I have my eye on you.|Careful where your hands go, {n}.'),
    cold:L('I\'ve heard about you. Keep it short.|Say your piece and go.'),hated:L('Not another step closer.|I\'ve nothing to say to the likes of you.'),
    wanted:L('You. Stand where I can see you.|There\'s paper up with your face on it.'),enemy:L('Weapons down! Hold right there!|Enemy of the city! Don\'t move!')},
  royal:{plain:L('Yes?|You are close enough.|The palace receives by appointment.'),warm:L('Good day, {n}.|You are known here, {n}. Favorably.'),dear:L('{n}. An honor, and I do not say that often.|The whole watch knows your name, {n}.'),
    watched:L('You have been noted. Behave.|Keep your distance.'),cold:L('Step back.|Your reputation arrived before you.'),hated:L('Away from the palace. Now.|You will not be spoken to.'),
    wanted:L('Halt. You are known to the watch.|Do not approach.'),enemy:L('Guard! To me!|On your knees before the palace!')},
  tavern:{plain:L('Back again? Sit, sit.|What\'ll it be?|You look like you\'ve walked a long way.'),warm:L('{n}! Your stool\'s still warm.|There\'s {n}. I\'ll pour.|Good to see you, {n}. Sit by me.'),
    dear:L('{n}! The first cup\'s mine to give!|Make room! Make room for {n}!|This house is yours, {n}, you know that.'),watched:L('Keep your head down in my house, {n}.|There was a guard asking. I didn\'t hear the question.'),
    cold:L('One cup. Then you\'re gone.|I\'ve heard stories. I hope they\'re wrong.'),hated:L('Not under my roof.|The door\'s where you left it.'),
    wanted:L('You can\'t be seen here. They\'ll shut me down!|Keep your voice low. Your face is on every board.'),enemy:L('Please. I have a family. Just go.|Out. Out before somebody sees!')},
  noble:{plain:L('Good day to you.|Was there something?|You have returned, I see.'),warm:L('Ah, {n}. A pleasure.|{n}, how good of you to call.'),dear:L('{n}! The whole quarter speaks of you.|My dear {n}, I was hoping you would come by.'),
    watched:L('One hears things, {n}.|I shall be counting the silver.'),cold:L('I am rather busy.|Another time, perhaps. Much later.'),hated:L('I do not receive people of your sort.|Leave, or I shall have you removed.'),
    wanted:L('Good heavens. Guard!|I have nothing of value. Truly.'),enemy:L('Please, take what you like and go!|Stay back! Somebody!')},
  low:{plain:L('You again.|What?|Still in one piece, then.'),warm:L('All right, {n}?|Here\'s {n}. Pull up a tub.'),dear:L('{n}! Anyone gives you trouble down here, you say.|You\'re one of ours now, {n}.'),
    watched:L('Guards have been looking your way. Mind yourself.|Careful, {n}. Eyes about.'),cold:L('We don\'t want your sort of luck.|Take it somewhere else.'),hated:L('You robbed your own kind. Get out.|Nothing here for you. Nothing.'),
    wanted:L('I never saw you. Keep walking.|You\'ll bring the watch down on us all.'),enemy:L('Not here! They\'ll pull the street apart!|Go, before they find you by my door.')},
  priest:{plain:L('Good day to you again.|The sun is kind today.|Come and share the shade.'),warm:L('{n}. It does me good to see you.|Gado warm you, {n}.|Sit with me, {n}.'),
    dear:L('{n}! I was hoping the day would bring you.|There is always room beside me for you, {n}.'),watched:L('You have the look of someone with a weight on them, {n}.|Walk gently today, {n}.'),
    cold:L('I will not turn you away, but be brief.|I have heard things. Mend them.'),hated:L('Not today. Go and make amends.|I cannot sit with you.'),
    wanted:L('The watch is looking for you. Go to them yourself.|Please do not bring trouble to this step.'),enemy:L('Peace. Please. Take your trouble elsewhere.|There are children here. Go.')},
  scholar:{plain:L('Ah, you again.|Yes? I have a moment.|Hello. What was I doing?'),warm:L('{n}! Good. I needed an interruption.|Well met, {n}.|I remember you, {n}. I wrote it down.'),
    dear:L('{n}! Stay, stay, I will make room.|My favorite interruption. Hello, {n}.'),watched:L('I have been hearing your name, {n}. Curious.|You are being talked about, {n}.'),
    cold:L('I am occupied.|Perhaps another day.'),hated:L('I would prefer you did not stand there.|Kindly leave me be.'),
    wanted:L('I have seen the notice boards. Please keep walking.|That face is on the boards. Yours.'),enemy:L('No closer. I will call out.|Please go. I want no part of this.')},
  plain:{plain:L('Good day again.|Hello. Need something?|Back, are you?'),warm:L('{n}! Good to see you.|Well met, {n}. How\'s the road?|There you are, {n}.'),
    dear:L('{n}! You do a heart good.|Whatever you need, {n}. I mean that.|The best customer the street ever had!'),watched:L('People are saying things, {n}.|I\'ll keep my eye on the counter, if you don\'t mind.'),
    cold:L('What do you want?|I\'m busy. Very busy.'),hated:L('I\'ve nothing for you.|Get away from here.'),wanted:L('Don\'t hurt me. I haven\'t seen a thing.|Your face is up on the boards. Please go.'),
    enemy:L('Help! It\'s them!|Stay away from me!')},
},oaths.HELLO);
export function greeting(p,ctx={}){
  const first=ctx.met!==true&&!(+ctx.met>1),band=bandOf(ctx);
  // somebody they have never spoken to but have every reason to fear or turn away does not introduce themselves
  if(first&&(band==='plain'||band==='warm'||band==='dear'||band==='watched')){
    const intro=fill(pick(INTRO[p?.kind==='worker'?'worker':voiceOf(p)],ctx),p,ctx);
    return band==='dear'&&ctx.name?intro+' I\'ve heard good things.':intro;
  }
  // (a gruff one is no gladder the second time)
  if(band==='plain'&&gruff(p)){const v=voiceOf(p);return fill(pick(oaths.GRUFF[v]||oaths.GRUFF.plain,ctx),p,ctx)}
  return from(HELLO,p,ctx);
}

/* ---------- in passing ---------- */
const PASSING=oaths.lay({
  child:{plain:L('Bet you can\'t catch me.|I\'m not allowed past the corner.|My foot\'s asleep.|Have you seen a ball?|I found a button!'),warm:L('Hi {n}!|{n}! Look, no hands!|I\'m going to be like {n}. Or a lamplighter.'),
    dear:L('It\'s {n}! Hooray!|{n}! Walk with me!|I drew you on a wall!'),watched:L('Ooh, you did something.|Somebody\'s in trouble, somebody\'s in trouble!'),cold:L('Don\'t talk to that one.|Mam says hide your things.'),
    hated:L('Boo! Go home!|Thief, thief, big fat thief!'),wanted:L('It\'s the poster person!|Is there a reward? Can I have it?'),enemy:L('Hide! Hide!|Mam! It\'s them!')},
  guard:{plain:L('Keep to the side for the carts.|Quiet round. Long may it last.|My feet. My poor feet.|Lamps need trimming on this stretch.'),warm:L('Evening, {n}.|Walk safe, {n}.|Good sort, that one.'),
    dear:L('There goes {n}. Finest in the quarter.|Saw what you did. Well done.|Anyone bothers you, {n}, shout.'),watched:L('I have my eye on you.|Hands where they belong.|I know your walk now.'),
    cold:L('Don\'t linger.|Trouble on two legs, there.'),hated:L('Keep walking. Faster.|I\'d love an excuse.'),wanted:L('Wait. I know that face.|You there!'),enemy:L('There! Stop that one!|To arms! It\'s them!')},
  royal:{plain:L('Keep off the steps.|Mind the line.|No loitering on the forecourt.'),warm:L('Good day, {n}.'),dear:L('The watch salutes you, {n}.|Pass freely, {n}.'),watched:L('You are observed.|Do not test the forecourt.'),
    cold:L('Move on.'),hated:L('You are not welcome here.'),wanted:L('That one. Mark them.'),enemy:L('Enemy at the palace!')},
  tavern:{plain:L('Stew\'s on!|Mind the step on your way in.|Who drank my good cup?|A thirsty day, this.|The nimroot is running sweet today!'),warm:L('{n}! Come and wet your throat.|Don\'t be a stranger, {n}.'),
    dear:L('{n}! There\'s a bowl with your name on it!|Best company in the city, going right past my door!'),watched:L('Watch yourself, {n}. Ears everywhere.'),cold:L('Keep walking, love. No credit.'),
    hated:L('Don\'t even look at my door.'),wanted:L('Not here, not here, not here.|Bar the door, would you?'),enemy:L('Shutters! Get the shutters!')},
  noble:{plain:L('Such a crush today.|The gadinium has not been polished.|One cannot get good help.'),warm:L('Charmed, {n}.|A fine day to you, {n}.'),dear:L('Do dine with us sometime, {n}.|The celebrated {n}!'),
    watched:L('Check your purse, dear.'),cold:L('How dreadful. That one again.'),hated:L('Somebody ought to do something about that.'),wanted:L('Is that not the face on the boards?'),enemy:L('Guards! Guards!')},
  low:{plain:L('Spare a thought, spare a crust.|Roof\'s leaking again.|Water queue\'s long today.'),warm:L('All right, {n}.|Good one, that {n}.'),dear:L('{n}! Bless you.|Nobody lays a finger on that one.'),
    watched:L('Watch is about. Heads down.'),cold:L('Hold on to your things.'),hated:L('Spit, and keep walking.'),wanted:L('Didn\'t see you. Never did.'),enemy:L('Clear the street! They\'re coming for that one!')},
  priest:{plain:L('Gado is generous this hour.|Drink some water. It is warm out.|A quiet prayer, then breakfast.|Mind the old step there.'),warm:L('Go brightly, {n}.|Good to see you about, {n}.'),
    dear:L('There is {n}, who does good quietly.|Gado shine on you, {n}.'),watched:L('Whatever it is, it can be mended.'),cold:L('Some doors close for a reason.'),hated:L('Shame is a heavy thing to carry so lightly.'),wanted:L('The boards have your face on them.'),enemy:L('Get indoors, all of you.')},
  scholar:{plain:L('Now where did I put that?|The light is very good just now.|One moment, I had a thought.|My neck aches.'),warm:L('Good day, {n}.|Ah, {n}. Watch your step.'),dear:L('{n}! I was just speaking well of you.|Always glad to see you, {n}.'),
    watched:L('Interesting company to keep an eye on.'),cold:L('I shall look elsewhere.'),hated:L('Some people teach nothing but caution.'),wanted:L('I have read that notice. That is the one.'),enemy:L('Stand aside! Make for the doors!')},
  plain:{plain:L('Fresh today!|Come and look, looking is free.|Weather\'s holding.|My back is not what it was.|Who moved my stool?|A good price, a fair price!'),
    warm:L('Morning, {n}!|Saved you a good one, {n}.|Nice to see you about.'),dear:L('There\'s {n}! Bless your boots!|I was just saying how kind you are.|{n}! Take the shade, sit a while!'),
    watched:L('Count the stock after that one goes by.|I\'m watching the counter.'),cold:L('Keep your hands to yourself.|Not that one again.'),hated:L('Shame on you.|Cover the goods!'),
    wanted:L('Oh no. It\'s the face on the board.|Look away. Look away.'),enemy:L('Run for the watch!')},
},oaths.PASSING);
export const remark=(p,ctx={})=>from(PASSING,p,ctx);

/* ---------- not talking ---------- */
const NO=oaths.lay({
  child:L('I\'m not talking to you.|No. Mam said.|You can\'t make me.'),guard:L('I don\'t chat with wanted folk.|Save it for the sergeant.|Nothing to say to you.'),
  royal:L('You will not be heard.|Leave the palace ground.'),tavern:L('No cup, no talk. Out.|I\'m closed. To you.|You\'ll get nothing across my counter.'),
  noble:L('I have nothing whatever to say to you.|Remove yourself.'),
  priest:L('Make your amends first.|I will not speak with you today.'),scholar:L('I have nothing to say to you.|Please go. I am occupied.'),low:L('Get lost.|I don\'t know you and I don\'t want to.'),
  plain:L('I won\'t serve you.|Not to you. Not today.|Please leave.|I\'ve nothing to say.'),
},oaths.NO);
export const refusal=(p,ctx={})=>fill(pick(own(NO,voiceOf(p))||NO.plain,ctx),p,ctx);

/* ---------- something just done, to them or before their eyes ---------- */
const SORT={steal:'theft',rob:'theft',hurt:'violence',kill:'violence',threaten:'violence',lie:'slight',rude:'slight',kind:'nice',play:'play',help:'help',return:'return',quest:'help',charity:'charity',amends:'amends'};
const REACT=oaths.lay({
  child:{theft:L('Hey! That\'s not yours!|Thief! Give it back!|I saw that! I saw!'),violence:L('Stop it! Stop it!|Help! Somebody!'),slight:L('That\'s rude.|You\'re horrible.'),nice:L('You\'re all right.|Hee. Thanks.'),
    play:L('Again! Do it again!|You play good for a grown-up!|Pass it here!'),help:L('Thanks!|You did it!'),return:L('You brought it back!|Hooray! It\'s ours again!'),charity:L('For me? Really?|I\'ll save half.'),amends:L('All right. Friends again.')},
  guard:{theft:L('Thief! Stop right there!|I saw that. Put it back.|Hands off!'),violence:L('Enough! Back away!|Lay one more hand on anyone and see.'),slight:L('Mind your tongue.|Watch your manners on my round.'),
    nice:L('Civil of you.|Now that\'s manners.'),play:L('Mind the carts while you play.'),help:L('Good work. Saves me the trouble.|Much obliged.'),return:L('Honest of you. I\'ll remember it.'),charity:L('Decent thing to do.|Don\'t see that every watch.'),amends:L('That\'s the way. We\'ll say no more.')},
  plain:{theft:L('Thief! Somebody stop them!|Hey! That\'s mine!|I saw that! Shame on you!|Watch! Watch!'),violence:L('Stop! Stop it!|Get off! Help!|Are you mad?'),slight:L('There\'s no call for that.|Well! Charming.|I\'ll not forget that.'),
    nice:L('That\'s kindly said.|You\'ve a good way about you.|Why, thank you.'),play:L('Good to see the young ones laughing.|You\'ve still got legs on you.'),help:L('Thank you, truly.|I couldn\'t have managed.|Bless you for that.'),
    return:L('You brought it back. Well, I never.|Honest folk still walk the streets.'),charity:L('That was a good thing you did.|Not many would.'),amends:L('Well. It takes something to come back. Accepted.')},
  noble:{theft:L('Unhand that at once!|Thievery! In this quarter!'),violence:L('Barbarity! Guards!'),slight:L('I beg your pardon?'),nice:L('How very gracious.'),help:L('Most obliging of you.'),charity:L('Commendable. Truly.')},
  priest:{theft:L('That does not belong to you!|Put it back. There is still time.'),violence:L('Stop this! Stop at once!|No! Not before my eyes.'),slight:L('That was unkindly said.|You are better than that, I hope.'),
    nice:L('Gado warm you for that.|A gentle word. Thank you.'),play:L('Laughter is a good offering.|Carry on, it does everyone good.'),help:L('Thank you. Hands like yours are needed.'),return:L('Honestly done. It will be remembered.'),charity:L('That was well given.|You have fed more than a stomach.'),amends:L('Then it is mended. Come, sit.')},
  scholar:{theft:L('I saw that! I was looking straight at it!|Thief! Over here!'),violence:L('Stop! Somebody, stop this!|This is barbarous.'),slight:L('That was neither clever nor kind.|I beg your pardon?'),
    nice:L('How pleasant. Thank you.|Oh. That is kind.'),play:L('A lively game. Mind my notes.|I used to be quite good at that.'),help:L('Much obliged. I would have been here all day.'),return:L('You brought it back. Remarkable.'),charity:L('A decent act. I shall note it.'),amends:L('Very well. We begin again.')},
  low:{theft:L('Oi! We\'ve little enough!|Thieving off us? Us?'),violence:L('Leave off! Leave them be!'),slight:L('Say that again. Go on.'),nice:L('Huh. Nice to hear.'),help:L('Ta. Won\'t forget it.'),charity:L('You\'re a good one. Don\'t let it get about.')},
},oaths.REACT);
export function reaction(p,kind,ctx={}){
  const sort=SORT[kind];if(!sort)return '';
  const v=voiceOf(p),table=v==='royal'?REACT.guard:v==='tavern'?REACT.plain:own(REACT,v)||REACT.plain;
  return fill(pick(table[sort]||REACT.plain[sort],ctx),p,ctx);
}

/* ---------- what a street event leaves people saying ---------- */
// @ is the place
export const NEWS={
  ball:[1,L('The children had their ball game going again by @|Somebody nearly lost a hat to the children\'s ball by @')],
  snatch:[0,L('A padayipm made off with a baker\'s loaf by @|The baker by @ is still shouting about a loaf and a padayipm')],
  spill:[0,L('A cart shed a wheel by @ and there was fruit everywhere|Gobum fruit all over the paving by @, and the carter in a state')],
  procession:[0,L('The priests went by @ and the whole street stopped for them|There was a procession past @, very solemn')],
  lamplighter:[0,L('The lamplighter was late on the round by @|The lamps came up very prettily by @')],
  bard:[1,L('A bard was making lights by @ and people forgot their errands|There was a fine bit of playing by @')],
  thief:[-1,L('There was a thief running past @ with the watch behind|Hold on to your purse by @, there was a thief about')],
  carriage:[0,L('A grand carriage came through by @ and everyone had to jump|Somebody very important drove past @ without looking at anyone')],
  barbitseum:[0,L('You could hear the horns of the Barbitseum all the way to @|The horns blew, and half of @ argued about the bout')],
  kirodon:[0,L('There was a Kirodon today, and they say a boy from Tega was nearly killed by his own side|You missed it if you were not at the Barbitseum. Forty-eight standing, and the red light on a boy')],
  vreh:[0,L("They played the Battle of Vreh's Valley today, and somebody rode a herd of skizats straight through it|Did you hear about the panther? As tall as a man. Two of them killed it with one spear between them|Fraya and Kalon had a deal between them today, so people say. Much good it did them")],
  suffer:[-1,L("People left before the end today. People who never leave before the end|They called it a battle. There are some who were there and have not said a word since|Nobody cheered on the way out, they say. All those people, and nobody cheered")],
  eclipse:[0,L("Tega took the Fourth Battle! The tower came down in the dark with everybody on it, and there he stood with the flag|They were shouting one name at first light, up and down the whole arena. Ezonai, Ezonai|There were skotters loose in the dark, three of them. They say so many people were never so quiet")],
  tega:[0,L('The new boy at the Tega School put the biggest man in the place on his face with a bit of rope|There was shouting over the wall of the Tega School all morning. They say the big one went down like a tree')],
  duel:[0,L('Two men have called each other out by @, and somebody has gone for a lord of law|There is a quarrel by @, and the words Law of Duel have been said aloud')],
  census:[0,L('The census is going from door to door by @, with a ledger as big as a tray|Somebody is counting heads by @. Say you are in, they only come back')],
  tavern:[0,L('There was a loud game of dice by @ and somebody is poorer for it|The dice were hot by @ and the whole room was shouting')],
};
export function eventNews(eventId,place){
  if(!Object.prototype.hasOwnProperty.call(NEWS,eventId))return null;
  const [tone,list]=NEWS[eventId],where=String(place||'the market').replace(/[<>]/g,'').slice(0,50);
  let h=0;for(const c of eventId+'|'+where)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;
  // "the Cloth Market" reads as it stands
  return {text:list[h%list.length].replace('@',where),tone};
}
