// What is said round the league (docs/aritor.md "The league"). The books and the outline have no scene of an ordinary league day, so nearly every line here is
// this game's own, not Andrew's. His are marked: what the sponsor's message says, and how it is signed (the Ezonai plotline). Pure words.
import {SCHOOLS,FORMS,TWISTS} from './league.js';

const cap=s=>s[0].toUpperCase()+s.slice(1),short=i=>SCHOOLS[i].name.replace(' School',''),and=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' and '+L.at(-1);
// what each kind of game asks, in the trainer's words
const OFFER={half:'A hundred on the sand, twenty of each, until half of them are down.',pairs:'One against one. Eight from each school. Your man comes for you and nobody else may, and when he is down another one does. It stops when ten are left.',
  hills:'The four hills. Sixteen from each school. Whoever holds a hill is paid for it by the bellows, and a hundred and fifty seconds is all there is.',beasts:'Skotters. Twelve from each school, and five of the beasts. Nobody fights anybody else today. The school that brings one down is paid for it.'};
// how to meet each of them: Barna's advice
const TIPS={kalon:'Kalon School comes straight at you, and all at once. Let them come, give ground, and strike when they are out of breath. If you see a man with a burning pot, do not stand still.',gado:'Gado School carries nets. A man in a net is a man on his back. Keep moving, and they have nothing to throw at.',
  tomah:'Tomah School will take a hill and wait for you to climb it. Let somebody else climb it.',fraya:'Fraya School shoots. Run at a bowman, never away from him. He has a sword, but he would rather not.',vando:'Vando School watches your shoulders. Do not strike first. When he has two of you before him he gives ground.',
  kagasti:'If you count Kagasti School and half of them are missing, look at the floor. When there is smoke, get out of it before you do anything else.',jada:'Jada School has two riders. Strike the beast, not the man. It throws him when it has had enough.',tega:'Stay with us. Nobody has ever been better off alone out there.'};
const round=F=>'Today '+and(F.five.map(short))+'. ';
// the words of one round, with the same names as script.js LINES
export function wordsOf(F,{gift=false,rank=0}={}){
  const others=F.five.filter(i=>i!==4),tips=others.map(i=>TIPS[SCHOOLS[i].id]),tw=F.twist?' And they tell me '+TWISTS[F.twist]+'.':'';
  return {
    offer:['A league day. '+round(F)+OFFER[F.form]+tw+' Do I put you down?'],
    signed:['Good. Your cell, and wait for the horn.','I have you down already. Go and sit in your cell.'],
    cells:{barna:[...tips],
      ezonai:gift?['It is a better sword than I am a fighter. I am working on that.','Stay where I can see you. I do not mean to lose anybody today.']:['I am still here. That is more than I expected of it.','Barna says to watch the man, not the blade.'],
      teg:['Did you see the cloth against the wall? The big one, with the hammer. That is me.','Stay out of my way, and count.'],
      vandian:F.five.includes(5)?['Vando School believes it knows what I will do next. I am looking forward to finding out.']:['Another day, another crowd that has paid too much. Try to be worth it.','I have a wager with Teg about you. I shall not say which way.']},
    mark:'The horn of the coward. The red light is on you, and whoever kills you gets triple the points. They are all coming, so stand and fight!',
    over:'The horns. It is over.',box:[]};
}
export const HERALD={start:F=>'Hear the round! '+and(F.five.map(short))+'. '+FORMS[F.form].name+', '+FORMS[F.form].till+'.',twist:t=>cap(TWISTS[t])+'!',result:(s,T,place)=>SCHOOLS[s].name+' has the round! '+(T?short(T)+' is '+place+' in the league.':''),};
export const BONUS={hill:'One point for holding your hill.',wound:'It bleeds. One point.',beast:'It is down, and it was yours. # points!'};
export const YOURS=n=>'The one from '+n+' is yours. Nobody else may touch him, or you.',SMOKED='Up through the floor!';
// the days Tega rests
export const RESTS={fayodan:['We do not stand today. Go up, and put a coin on somebody.','A day of rest. Watch how the others do it. One of them is ours next.']};
export const nth=n=>['','first','second','third','fourth','fifth','sixth','seventh','last'][n]||n+'th';

/* ---------- the window at the gates ---------- */
export const CLERK={name:'The clerk of the bets',hello:'The official window. The city puts its money in one pot, we keep an eighth of it, and the rest goes to whoever was right.',own:'You are on Tega\'s roll for that one. Black, or nothing.',poor:'That is more than you have on you.',full:'Three slips to a head for one round. That is the rule.',late:'The horn has gone. The window is shut till it is over.',
  none:'Nothing on that name today.',taken:(a,b)=>'Written down: '+a+'. If you are right it is '+b+'.',void:'You stood on the sand with one school and your coin on another. The window gives you the coin back, and a long look.',paid:s=>'Here is '+s+'. Count it before you turn round.',lost:'Nothing for you, I am afraid. Somebody else is very happy.'};
export const SPONSOR={hello:'The strong ones on the wall are taken. Somebody has to feed the rest, and a man who eats well stands longer. You get a share of what he earns.',done:n=>n+' has you to thank for his supper. Come to the window for your share.',has:n=>'You keep '+n+' already. One man to a patron.',late:'It is the last round of the season. Wait for the new one.'};

/* ---------- the lord at the dice ---------- */
export const LORD={name:'Lord Ostrey',hello:'Ah. Somebody with a purse and no sense. Sit down, sit down.',about:['The window keeps an eighth, and writes down your name. I keep nothing, and I forget your face. It is against the rule, of course. Most pleasant things are.','If the guard at the door asks, we are discussing the weather.'],
  wager:'A better price than the window gives. If you win you come to me for it, and you do not wave it about.',taken:(a,b)=>a+'. Then I owe you '+b+', if the gods are blind.',dice:'Two dice with eight sides, for the eight that hang over us. Throw once, and one of them again if you like. High man takes it, and if we are level it is mine: they are my dice.',
  owes:s=>'You were right, curse you. '+s+'.',lost:'What a pity. The same again?',won:'Well thrown. I hate that.',level:'Level. My dice, my coin.',poor:'Come back when your purse makes a sound.'};
export const CAUGHT=['The guard at the door has been watching your hands. "Bets go through the window." He takes what is on the table, and he will remember you.','A hand on your shoulder. "Not in here." The guard sweeps the coins into his glove, and writes something down.'];

/* ---------- the crawler among the ten ---------- */
export const RISEN={fayodan:p=>'You are on the wall. Among the ten. '+cap(p)+' has hung the cloth, and pays your healer from today. Do not let it go to your head.',fallen:'Your cloth came down this morning. It happens. Get up again.',gift:(p,s)=>cap(p)+' sends '+s+'. '};
export const TITLE={fayodan:['First of the season. The king\'s clerk was here with a laurel, eight gado, and a paper with a seal on it that says you are free.','You were free when you walked in, and you walked in anyway. Keep the paper. Most of the men who ever held one were back inside a year.'],
  herald:n=>'The season is over! '+n+' is first of all the fighters of Kosh!'};

/* ---------- the Veiled Mistress ---------- */
// The books end with "Yes, I want to anonymously sponsor him." The outline says what comes of it, in points: the master tells Ezonai he has been sponsored and
// hands him superior weapons and equipment; the sponsor has a message; he answers with his gratitude; he sees that everybody has lost something, and means to
// fight back; Kalri is shocked that anybody would sponsor so new a gladiator, and Aritea smirks. The crawler's part in it, and the words but two, are this game's
export const VEIL={
  ask:[['vania','You. You were near enough to hear us the other day, and you have told nobody. I would have heard.'],['vania','A friend of mine wants something carried to Master Fayodan. It cannot be me, and it cannot be anybody from the palace.'],['vania','Give it into his own hand. If he asks, it comes from the Veiled Mistress. That is all you know, and it is all you want to know.']],
  yes:'Then you never saw me. Under the seats, in his own room, on any day.',no:'A pity. I shall be here a while, if you think better of it.',
  give:[['fayodan','From whom?'],['fayodan','The Veiled Mistress. Hm. There is enough in here for a good sword, a mail coat and the healer, all season. For the boy? He has hardly been here a month.'],['fayodan','Well, I do not ask rich people for their reasons. He will hear of it at the school, when the others are at practice.']],
  // at the school, in the yard (school.js): 'fayodan' twice in Andrew's own words
  told:[['fayodan','Ezonai! Over here.'],['ezonai','Master Fayodan.'],['fayodan','Somebody in this city has put money on you, lad. You have been sponsored.'],['ezonai','Sponsored? Me? By whom?'],['fayodan','I do not know, and I would not tell you if I did. This is yours. The coat, and the sword. It is a better one than I ever had.'],
    ['ezonai','Why would anybody do that?'],['fayodan','The sponsor has a message.'],['fayodan','The Veiled Mistress informs me to tell you, not all love bloodshed.'],['fayodan','And under it: She who watches with consternation.'],
    ['ezonai','Then tell her... tell her thank you. If there is anybody to tell.'],['barna','Somebody who hates blood, and buys you a sword. I would keep that one.'],['ezonai','Everybody here has lost something to them. Haven\'t they?'],['barna','Everybody.'],['ezonai','Then it isn\'t for me. It\'s for all of us.']],
  back:[['vania','Did he take it?'],['vania','Thank you. That is what he said? Nothing else?'],['vania','I will tell her. She will say that it is nothing, and then she will ask me three times how he looked when he said it.'],['vania','This is for you, and for a short memory.']],
  box:[['kalri','Somebody has sponsored that boy. A slave of a few months! Who would throw good coin after him?'],['aritea','Somebody who thinks he will win, I suppose.'],['kalri','I will find out who.'],['aritea','I am sure you will tell us all about it, Kalri.']],
};
// what the people in the box have to say on an ordinary round
export const BOX={start:F=>[['yetan','And which are we for today?'],['dantin',F.form==='pairs'?'One against one. It is the only honest way of doing it.':F.form==='hills'?'Now this one takes some thinking. I wish they were all like this.':F.form==='beasts'?'At least the skotters have it coming less than most, and nobody is asked to kill his neighbor.':'Whoever has the fewest widows by evening, Ambassador.']]};
