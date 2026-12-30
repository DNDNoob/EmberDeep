// The street duel as it is played: what the quarrel is, who says what and when, how the fight goes and how it ends. All of it follows from the
// place that is sent to the party ({q,arms,end,n,way}), so everybody sees the same duel and only the clock has to be shared. Pure: no THREE,
// no city. duel.js puts people on it; the moves themselves are assets/fight-moves.js.
//   duelPlan({q,arms,end,n},geo) -> {end,marks,cues,hits,fighters,lord,page,ring,friend,winner,loser,Q}
//     everything is in the duel's own frame: the middle at 0,0, the first man at (0,+), the second at (0,-), the lord of law comes from (-,0)
//     geo: {way:[[u,v]] from afar to the lord's place, homes:[[u,v]] where the onlookers come from, exits:[pts,pts] how each man goes off}
//     marks: {call,come,terms,arms,salute,fight,done,verdict,part}   cues: [{at,who,line}] (who: a, b, lord, page or an onlooker's number)
//     hits: [{at,kind}] when the weapons meet
//   fighterAt(plan,i,t) -> {u,v,yaw,move,s,clip,held}  move: null while his hands are empty    moverAt(m,t) -> {u,v,yaw|null,moving}
//   aboutLine(plan,t,i), guardLine(t,plan), lordLine(t,plan), newsText(plan): what those standing by say of it
// To add a quarrel: a row in QUARRELS. It is about daily life, nobody is a villain, and either man might be right.
import {mulberry32} from '../../lib/rng.js';
import {STYLES,PAIRS,APART,rootOf} from '../../assets/fight-moves.js';

const R=(a,b,over,about,say)=>({a,b,over,about,say:say.split('|').map(s=>[s[0],s.slice(2)])});
export const QUARRELS=[
  R('carter','wheelwright','a wheel','It is about a wheel. It came off on the hill, and each says the other one did it.',
    'a:Stones! That wheel was three days old. Three days, and it went down the hill without me!|b:My wheels do not come off. What did you load on it, a roof?|a:Gobum! I carry gobum! You left out the pin and you know it.|b:Call me careless again, in front of my own street.'),
  R('potter','porter','six jars','Six jars, broken on the stairs. The potter wants them paid. The porter says they were cracked before he picked them up.',
    'a:Six jars. Six, you skotterbrain! You could have carried them one at a time.|b:They were cracked when I lifted them. I heard them.|a:You heard them? You hear jars?|b:I hear a man who will not own to bad clay.'),
  R('dyer','fishmonger','a blue fish','The dyer emptied a vat into the gutter and it ran under the fish. Nobody buys a blue fish.',
    'b:Kalon\'s fire, my whole morning is blue. Look at it. Blue!|a:The gutter is for water. You put your baskets in the gutter.|b:I put them where my father put them.|a:Then your father sold blue fish too, and had the manners not to shout about it.|b:You will leave my father out of it.'),
  R('roofer','mason','a ladder','A ladder was lent at midwinter. One says it came back, the other says it did not.',
    'a:You have had my ladder since midwinter.|b:I gave it back. I leaned it on your wall.|a:Then where is it?|b:Ask your wall!|a:You are calling me a liar over my own stoning ladder?|b:I am calling you a man who cannot count to one ladder.'),
  R('miller','baker','a short sack','The baker weighed a sack of flour and found it light. The miller says the scales are crooked.',
    'b:I weighed it twice. It is short. It was short last week as well.|a:Then weigh your scales. My sacks are honest.|b:Honest, and stoning light.|a:Thirty years I have ground flour for this street, and nobody has said that to my face.|b:I am saying it to your face.'),
  R('tailor','clerk','a coat','A coat that does not fit. The clerk will not pay, and the tailor says he has been eating.',
    'b:By Kalon\'s fire, I cannot lift my arms in it. Watch. I cannot lift them!|a:It fitted the day you were measured. What have you eaten since?|b:You will give me back my setil.|a:I will not. I will give you a mirror.|b:Say that once more. Slowly.'),
  R('cooper','brewer','a leaking barrel','A barrel leaked all night into a cellar. The brewer blames the barrel. The cooper blames the cellar.',
    'b:Forty jugs of ale, and my cellar floor has drunk every one of them.|a:You kept it by the oven wall. Wood shrinks. A child knows that wood shrinks.|b:A child could have made a better barrel!|a:My name is burned on that barrel.|b:I know. I saw it when I was mopping.'),
  R('ropemaker','ferry hand','a knot','A boat drifted off in the night. Either the rope was bad or the knot was. They have been at it since breakfast.',
    'b:Your rope parted and my boat went for a walk on the lake.|a:My rope did not part. Your knot did. Show me the end.|b:The end is on the boat!|a:How lucky for the end.|b:You think this is funny. I rowed after it in my shirt.'),
  R('barber','carpenter','half a beard','He went in for a trim and came out with half a beard. The barber says he moved.',
    'b:Stones! Half! You took half of it!|a:You sneezed. I told you not to sneeze.|b:I have a wedding to go to. My own daughter is laughing at me.|a:Then she has eyes. Sit down and I will take the other half.|b:You will not come near me with a blade again. Not unless I have one too.'),
];
const YOU=['a:Will you answer for that?|b:I will answer for it here, today, under the Law of Duel.|a:Then so will I. By consent.|b:By consent.',
  'b:Enough. I call it under the Law of Duel. Do you consent?|a:I do. Aloud, and in front of everybody.|b:Then so do I.',
  'a:Then we settle it as the law lets us. Will you stand to it?|b:I will stand to it. You heard me. All of you heard me.|a:And you have heard me.'];
const CALL=['A lord of law! Will somebody bring a lord of law?','They have both said it. Fetch a lord of law, quickly.','Nobody touches anybody until there is a lord of law here.'];
const WAITING=['Move back. Give them room. You at the front, move back.','My cousin did this over a goat. The goat did not care.','Is it to be swords? I hope it is not to be swords.','They were at the same table last week.','Somebody ought to talk sense to them. Not me.','I only came out for bread.'];
const TERMS=[
  'lord:I am a lord of law. I am told there is a quarrel. Are you both of mature age?|a:I am.|b:I am.|lord:Do you both consent, freely, with nobody pushing you?|a:I consent.|b:I consent.|lord:The law allows it mortal, or by first blood. Which?|a:First blood.|b:First blood. I have work tomorrow.|lord:First blood, then. When I say halt, you halt. Whoever yields has yielded, and there is no shame in it.',
  'lord:Who quarrels here?|a:I do.|b:We both do.|lord:You are of age, and nobody has paid or pushed you to this?|b:Nobody.|a:Nobody.|lord:You may fight to the death, or to first blood. I ask it because I must.|b:To first blood.|a:First blood. I am angry, not mad.|lord:Good. First blood ends it. So does yielding. So do I.',
  'lord:Quiet, please. The law wants this said aloud. Do you consent to this duel?|b:I do.|a:I do.|lord:Mortal, or by first blood?|a:By first blood.|b:By first blood.|lord:Then hear the terms. One wound and it is over. One word and it is over. What it was about is over too, and I will not hear of it again.'];
const HALT=['Halt! First blood. It is done.','Halt! That is blood. Weapons down.','Halt! It is ended.'],GIVE=['Enough! I yield.','Stop. I yield. I yield!','I have no breath left. I yield.'];
const VERDICT={blood:['The law is satisfied. Neither of you owes the other anything now, not even a hard look.','Seen and witnessed. The quarrel ends here, today, and stays here.'],
  yield:['He has yielded, and that takes a clear head. The quarrel is ended. Seen and witnessed.','Yielded before witnesses. It is finished, and nobody bled. I call that a good day.']};
const AFTER={blood:['w:Let me see that arm. It is not deep.|l:It stings. You are quicker than you look.|w:I will pay half. Get it washed.','l:Well. That was a stupid way to spend a morning.|w:It was. Come by tomorrow and we will share the cost.|l:I will come by. With one arm.','w:I am sorry about the arm.|l:I am sorry about the shouting.|w:Then we are done.'],
  yield:['w:You fight better than you argue.|l:And you argue better than you listen. I will pay half.|w:Half is fair.','l:I had forgotten how heavy these are.|w:So had I. Another minute and I would have said it first.|l:Now you tell me.']};
const BLUES=['We are done here. Go home, all of you.','That is all there is to see. Mind the road as you go.'];

export const secs=line=>Math.max(1.9,1.1+line.length*0.052);
export const RING=4.1,LORD=[-3.25,0],PAGE=[-3.45,0.95],COUNT=8;
// where the onlookers stand: round the ring, with a gap where the lord of law comes in
export const ringSpots=(n=COUNT)=>Array.from({length:n},(_,i)=>{const a=Math.PI+0.80+i*(Math.PI*2-1.6)/(n-1);return [Math.cos(a)*RING,Math.sin(a)*RING]});

/* ---------- somebody walking about: legs of a way, each begun at its own time ---------- */
const mover=at=>({at,legs:[]});
function leg(m,t,pts,v=1.25){let from=m.legs.length?m.legs.at(-1).pts.at(-1):m.at;const all=[from,...pts],s=[0];for(let i=1;i<all.length;i++)s.push(s[i-1]+Math.hypot(all[i][0]-all[i-1][0],all[i][1]-all[i-1][1]));
  m.legs.push({t,pts:all,s,v,till:t+s.at(-1)/v});return t+s.at(-1)/v}
export function moverAt(m,t){
  let L=null;for(const l of m.legs)if(t>=l.t)L=l;if(!L)return {u:m.at[0],v:m.at[1],yaw:null,speed:0};
  const d=(t-L.t)*L.v,n=L.pts.length-1;if(d>=L.s[n])return {u:L.pts[n][0],v:L.pts[n][1],yaw:null,speed:0};
  let i=1;while(L.s[i]<d)i++;const a=L.pts[i-1],b=L.pts[i],k=(d-L.s[i-1])/(L.s[i]-L.s[i-1]||1);
  return {u:a[0]+(b[0]-a[0])*k,v:a[1]+(b[1]-a[1])*k,yaw:Math.atan2(a[0]-b[0],a[1]-b[1]),speed:L.v};
}
// a man goes on by a move from where he is: fight-moves' root is in his own frame
const onward=(p,r)=>({u:p.u-r[0]*Math.cos(p.yaw)-r[1]*Math.sin(p.yaw),v:p.v+r[0]*Math.sin(p.yaw)-r[1]*Math.cos(p.yaw),yaw:p.yaw+r[2]});

export function duelPlan({q=0,arms='sword',end='blood',n=1}={},geo={}){
  const Q=QUARRELS[q%QUARRELS.length],rand=mulberry32((n|0)*7919+q*131+17),pick=L=>L[Math.floor(rand()*L.length)],ring=ringSpots(),homes=geo.homes||ring.map(([u,v])=>[u*1.7,v*1.7]);
  const cues=[],marks={},hits=[],M=STYLES[arms].moves,D=APART[arms]/2;let t=0;
  const winner=rand()<0.5?0:1,loser=1-winner,name={a:'a',b:'b',lord:'lord',w:'ab'[winner],l:'ab'[loser]};
  const say=(who,line,gap=0.35)=>{cues.push({at:t,who:name[who]??who,line,for:secs(line)});t+=secs(line)+gap},talk=text=>{for(const s of text.split('|')){const i=s.indexOf(':');say(s.slice(0,i),s.slice(i+1))}};
  const men=[{u:0,v:D,yaw:0},{u:0,v:-D,yaw:Math.PI}].map(p=>({list:[{at:0,p,move:null}],p}));
  // each man's clock: what he is doing from when
  const does=(i,at,move)=>{const F=men[i];F.list.push({at,p:F.p,move});if(move&&!M[move].loop)F.p=onward(F.p,rootOf(arms,move,M[move].dur));return at+(move?M[move].dur:0)};

  for(const [who,line] of Q.say)say(who,line);
  marks.agree=t;talk(pick(YOU));
  marks.call=t;say(1,pick(CALL));
  const lord=mover((geo.way||[[-18,0]])[0]),page=mover([lord.at[0]-0.9,lord.at[1]+0.5]),way=(geo.way||[]).slice(1);
  marks.come=t-1;const here=leg(lord,marks.come,[...way,LORD],1.35);leg(page,marks.come+0.5,[...way,PAGE],1.35);
  {const L=[...WAITING];let k=3;while(t+4<here&&L.length){t+=1.2;say(k=(k+3)%COUNT,L.splice(Math.floor(rand()*L.length),1)[0])}}
  t=Math.max(t,here+0.8);marks.terms=t;talk(pick(TERMS));
  // the page hands each man what he fights with, and steps out of the ring
  marks.arms=t;const beside=p=>{const du=LORD[0]-p.u,dv=LORD[1]-p.v,l=Math.hypot(du,dv);return [p.u+du/l*0.98,p.v+dv/l*0.98]};
  t=leg(page,t,[beside(men[0].p)],1.2)+0.7;marks.given=[t];does(0,t,'low');
  t=leg(page,t+0.4,[[-1.3,0],beside(men[1].p)],1.2)+0.7;marks.given.push(t);does(1,t,'low');
  t=leg(page,t+0.4,[PAGE],1.25)+0.4;
  marks.salute=t;say('lord',pick(['Salute.','To me, and to each other.']),0);t=marks.salute+0.8;does(0,t,'salute');does(1,t+0.12,'salute');t+=M.salute.dur+0.3;does(0,t-0.1,'low');does(1,t-0.05,'low');
  say('lord','On guard.',-0.9);does(0,t,'engarde');does(1,t+0.1,'engarde');t+=1.15;does(0,t,'guard');does(1,t,'guard');t+=0.7;
  say('lord','Begin.',-0.6);marks.fight=t;

  /* the fight: they close, go round each other, strike and are met; never the same exchange twice running */
  const plain=PAIRS[arms].filter(p=>!p.end),last=PAIRS[arms].find(p=>p.end),rounds=6+Math.floor(rand()*3);
  let was=null,by=rand()<0.5?0:1,drift=0,spun=0;
  const step=(a,b)=>{const d=Math.max(M[a].dur,M[b].dur);does(0,t,a);does(1,t,b);t+=d;does(0,t,'guard');does(1,t,'guard')};
  const meet=(i,P)=>{const at=t;does(i,at,P.by);does(1-i,at,P.to);hits.push({at:at+M[P.by].hit,kind:P.by});t+=M[P.by].dur;does(0,t,'guard');does(1,t,'guard')};
  for(let r=0;r<rounds;r++){
    t+=0.35+rand()*1.0;
    if(rand()<0.8){const turn=spun>0.7?'right':spun<-0.7?'left':rand()<0.5?'left':'right';for(let k=rand()<0.4?2:1;k--;){step(turn,turn);spun+=turn==='left'?0.4:-0.4}}
    if(rand()<0.6){const first=drift>0.2?1:drift<-0.2?0:by;step(first?'retreat':'advance',first?'advance':'retreat');drift+=first?-0.42:0.42;t+=0.1+rand()*0.4}
    const P=pick(plain.filter(p=>p!==was));was=P;meet(by,P);
    // struck back at once, now and then
    if(P.by!=='bind'&&rand()<0.45){const B=pick(plain.filter(p=>p!==was&&p.by!=='bind'));was=B;meet(1-by,B)}
    if(rand()<0.65)by=1-by;
  }
  t+=0.5+rand()*0.6;marks.last=t;
  if(end==='yield'){
    const P=plain.find(p=>p.by==='bind');meet(winner,P);t+=0.35;marks.done=t;does(loser,t,'yield');does(loser,t+M.yield.dur,'low');say('l',pick(GIVE));
    t=Math.max(t,marks.done+1.6);say('lord','Halt! He yields.',0.3);
  }else{
    does(winner,t,last.by);does(loser,t,last.to);marks.done=t+M[last.by].hit;hits.push({at:marks.done,kind:'touch',end:true});does(winner,t+M[last.by].dur,'guard');does(loser,t+M[last.to].dur,'held');
    t=marks.done+0.55;say('lord',pick(HALT),0.4);
  }
  t=Math.max(t,marks.last+2.5);does(winner,t-0.6,'lower');does(winner,t-0.6+M.lower.dur,'low');
  marks.verdict=t+0.6;t=marks.verdict;say('lord',pick(VERDICT[end]));
  // the weapons are given back, and somebody ties a cloth round the arm
  t=leg(page,t-1.5,[beside(men[loser].p)],1.3)+0.7;const free=[0,0];free[loser]=t;does(loser,t,null);marks.taken=[];marks.taken[loser]=t;
  const near=ring.map((s,i)=>[Math.hypot(s[0]-men[loser].p.u,s[1]-men[loser].p.v),i]).filter(s=>s[1]!==1).sort((a,b)=>a[0]-b[0]),friend=near[0][1];
  const people=ring.map((s,i)=>{const m=mover(homes[i]);m.spot=s;leg(m,1.5+rand()*4+i*0.9,[s],1.15);return m});
  let bound=t;
  if(end==='blood'){const p=men[loser].p,s=ring[friend],l=Math.hypot(s[0]-p.u,s[1]-p.v);marks.tend=leg(people[friend],t-0.6,[[p.u+(s[0]-p.u)/l*0.62,p.v+(s[1]-p.v)/l*0.62]],1.3);bound=marks.tend+3.4;marks.bound=bound}
  t=leg(page,t+0.3,[[-1.5,0],beside(men[winner].p)],1.3)+0.7;does(winner,t,null);marks.taken[winner]=t;leg(page,t+0.3,[PAGE],1.25);
  t=Math.max(t-0.5,bound-2.2);talk(pick(AFTER[end]));t=Math.max(t,bound+0.3);
  say('lord',pick(BLUES));marks.part=t;
  // and everybody goes their way
  const exits=geo.exits||[[[0,16]],[[0,-16]]];
  people.forEach((m,i)=>{if(i===friend&&end==='blood')return;leg(m,t+0.3+rand()*4,[homes[i]],1.05)});
  const go=men.map((F,i)=>{const m=mover([F.p.u,F.p.v]);leg(m,t+1.6+(i===winner?0:0.5),exits[i],1.1);return m});
  if(end==='blood'){const m=people[friend],p=moverAt(m,t);leg(m,t+2.3,exits[loser].map(([u,v])=>[u+0.55,v+0.55]),1.1)}
  leg(lord,t+1,[...way].reverse(),1.2);leg(page,t+1.5,[...way].reverse(),1.2);
  return {Q,arms,kind:end,winner,loser,cues,marks,hits,fighters:men.map((F,i)=>({list:F.list,go:go[i]})),lord,page,ring:people,friend:end==='blood'?friend:-1,end:t+26};
}

// what the first man (0) or the second (1) is doing at t
export function fighterAt(D,i,t){
  const F=D.fighters[i];let L=F.list[0];for(const l of F.list)if(t>=l.at)L=l;
  const held=!L.move&&D.marks.bound&&i===D.loser&&t>=D.marks.bound?'armband':null;
  if(!L.move){const w=moverAt(F.go,t);if(t>=F.go.legs[0].t)return {u:w.u,v:w.v,yaw:w.yaw,move:null,speed:w.speed,held};return {...L.p,move:null,speed:0,held}}
  const s=t-L.at;return {...onward(L.p,rootOf(D.arms,L.move,s)),move:L.move,s,speed:0,held:null};
}

/* ---------- what those standing by say of it ---------- */
const the=s=>'the '+s,The=s=>'The '+s;
export const nameOf=(D,who)=>who==='a'?The(D.Q.a):who==='b'?The(D.Q.b):who==='lord'?'Lord of law':who==='page'?'Page':'Onlooker';
export function aboutLine(D,t,i=0){
  const m=D.marks,Q=D.Q,won=[Q.a,Q.b][D.winner],lost=[Q.a,Q.b][D.loser];
  const L=t<m.come?[Q.about,`${The(Q.a)} and ${the(Q.b)}. ${Q.about}`]
    :t<m.fight?[Q.about,'They both said it aloud, so now it is a matter for a lord of law.',`Over ${Q.over}. I have seen it done over less.`]
    :t<m.done?[`${Q.about} Hush now, I am watching.`,'Two of age, both willing, and a lord of law to see it. That is the Law of Duel.',`First blood ends it. My money is on ${the(i&1?Q.a:Q.b)}.`]
    :[D.kind==='yield'?`${The(lost)} gave it up. That is allowed, and it is wise.`:`${The(won)} has it. A scratch on the arm, and ${Q.over} is forgotten.`,`All that over ${Q.over}. They will be sharing a jug by nightfall.`,'It is settled now. Nobody may bring it up again, that is the best of it.'];
  return L[i%L.length];
}
export const guardLine=(D,t)=>t<D.marks.terms?'Words are free. If it comes to blows without a lord of law, then it is mine.':t<D.marks.done?'Both consented and a lord of law is standing there. It is no business of the Guard.':'Clean and lawful. I wish they were all like that.';
export const lordLine=(D,t)=>t<D.marks.fight?'Both are of age, and both consent. Stay behind the others, please.':t<D.marks.done?'Not now. I must see every stroke.':'It is settled. What is settled under the law stays settled.';
export const newsText=D=>D.kind==='yield'?`${The(D.Q.a)} and ${the(D.Q.b)} fought a duel by @ over ${D.Q.over}, all lawful, and ${the([D.Q.a,D.Q.b][D.loser])} yielded`
  :`${The(D.Q.a)} and ${the(D.Q.b)} fought a duel by @ over ${D.Q.over}. First blood to ${the([D.Q.a,D.Q.b][D.winner])}, and then they shook hands`;
