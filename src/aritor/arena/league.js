// The league between the book's games (docs/aritor.md "The league"): eight schools, a round twice in every week of eight days, five of the eight in any one
// round; what each school is, who its best are, how a season stands, what the window at the gates pays, and what a sponsor gets. Pure numbers: whoever asks
// about the same day gets the same answer, so a party agrees without a word. A round somebody was at counts as it went (the save's results); the rest are
// reckoned here (reckon). games.js holds the days, league-game.js is the fight, league-desk.js the window, league-lines.js the words.
import {FIRST_DAY,WHEN} from './script.js';
import {mulberry32} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

/* ---------- the eight ---------- */
// The first five keep the order of shape.js SCHOOLS, for each has a gate of its own. Andrew's Phase 3 plan has how each of them fights; the books name Kalon, Fraya, Tomah and Tega.
// cloth: linear color; ink: the same on paper; arms: what is in their hands; way: how strong, quick, good at parrying, hard to put down; base: how good they are
export const SCHOOLS=[
  {id:'kalon',name:'Kalon School',cloth:[0.36,0.035,0.022],ink:'#8c1c14',mark:'flame',arms:['firesteel','sword','axe','firesteel'],way:{str:1.16,quick:1.08,parry:0.46,hp:0.94},base:0.62,trait:'all-out attackers, with firesteel blades and burning oil'},
  {id:'gado',name:'Gado School',cloth:[0.055,0.20,0.075],ink:'#2f6a34',mark:'eye',arms:['battlespear','battlespear','quarterstaff','battlespear'],way:{str:0.98,quick:1.06,parry:0.58,hp:0.98},base:0.64,trait:'showmen with spears and nets, and the priests\' favorites'},
  {id:'tomah',name:'Tomah School',cloth:[0.16,0.045,0.24],ink:'#5a2a72',mark:'tower',arms:['sword','axe','sword','sword'],way:{str:0.96,quick:0.90,parry:0.70,hp:1.12},base:0.60,trait:'armored, and climbers: what they stand on, they keep'},
  {id:'fraya',name:'Fraya School',cloth:[0.52,0.42,0.24],ink:'#a08a48',mark:'wing',arms:['sword','scimitar','bow','bow'],way:{str:0.94,quick:1.24,parry:0.55,hp:0.90},base:0.52,trait:'light, fast, and a third of them with bows'},
  {id:'tega',name:'Tega School',cloth:[0.075,0.07,0.068],ink:'#1c1a18',mark:'hammer',arms:['warhammer','warhammer','sword','axe'],way:{str:1.20,quick:0.88,parry:0.52,hp:1.08},base:0.60,trait:'heavy weapons, and they stay together'},
  {id:'vando',name:'Vando School',cloth:[0.60,0.58,0.52],ink:'#8f8b80',mark:'ring',arms:['sword','scimitar','sword','sword'],way:{str:0.98,quick:1.12,parry:0.80,hp:0.92},base:0.50,trait:'duelists who read a blow before it comes'},
  {id:'kagasti',name:'Kagasti School',cloth:[0.13,0.13,0.17],ink:'#4a4a58',mark:'mask',arms:['scimitar','scimitar','sword','scimitar'],way:{str:1.02,quick:1.14,parry:0.52,hp:0.94},base:0.42,trait:'smoke, feints, and half of them come up out of the floor'},
  {id:'jada',name:'Jada School',cloth:[0.035,0.12,0.36],ink:'#1f4a8c',mark:'horn',arms:['battlespear','axe','battlespear','sword'],way:{str:1.00,quick:1.00,parry:0.54,hp:1.02},base:0.46,trait:'beast handlers in blue, and two of them ride skizats'},
];
export const TEGA=4,FIVE=5,indexOf=id=>SCHOOLS.findIndex(s=>s.id===id);

/* ---------- the days ---------- */
// a week has eight days and four games; the second and the fourth are the league's. A season is a month: eight rounds, five for each school
export const WEEK=8,ROUNDS=8;
export function roundOn(day){const g=(day-FIRST_DAY)/2;if(!Number.isInteger(g)||g<0)return null;const q=g%4;return q===1?Math.floor(g/4)*2:q===3?Math.floor(g/4)*2+1:null}
export const dayOf=r=>FIRST_DAY+Math.floor(r/2)*WEEK+(r%2?6:2);
export const seasonOf=r=>Math.floor(r/ROUNDS),legOf=r=>((r%ROUNDS)+ROUNDS)%ROUNDS;
// how many rounds are over at a moment: day, the share of it, and whether today's has been held already
export function roundsDone(day,f=0,held=false){let r=Math.max(0,Math.floor((day-FIRST_DAY)/WEEK)*2);while(dayOf(r)<day||dayOf(r)===day&&(held||f>WHEN.till))r++;return r}
export const nextRound=(day,f=0,held=false)=>roundsDone(day,f,held);

/* ---------- what is held ---------- */
// half: a hundred, until half are down. pairs: one against one, and whoever wins waits for the next. hills: four hills and a hundred and fifty seconds. beasts: skotters
export const FORMS={half:{name:'A hundred on the sand',fighters:20,till:'until half of them are down'},pairs:{name:'One against one',fighters:8,till:'until ten are left'},
  hills:{name:'The four hills',fighters:16,till:'and the time is the bellows\' to call'},beasts:{name:'Skotters',fighters:12,till:'until the last skotter lies'}};
const ORDER=['half','pairs','hills','beasts','half','hills','pairs','beasts'];
export const TWISTS={light:'a white light wanders over the sand, and whoever falls in it counts double',trap:'the floor is not to be trusted',crown:'one hill is worth two'};
const TWIST={half:[null,'light','trap'],pairs:[null,'light'],hills:[null,'crown','trap'],beasts:[null,'light']};
// who rests in a round: three of the eight, never the same school twice running
export const resting=r=>[r,r-3,r-6].map(s=>((s%8)+8)%8);
const rnd=(r,k)=>mulberry32((r+97)*7919+k*104729);
// {r,form,twist,five: which school comes in by each of the five gates}. A school with a gate of its own uses it; the others take what is left over
export function fixture(r){
  const rest=resting(r),in_=SCHOOLS.map((_,i)=>i).filter(i=>!rest.includes(i)),five=[0,1,2,3,4].map(i=>in_.includes(i)?i:-1),far=in_.filter(i=>i>4);for(let g=0;g<5;g++)if(five[g]<0)five[g]=far.shift();
  const form=ORDER[(legOf(r)+seasonOf(r)*3)%8],R=rnd(r,1),L=TWIST[form];return {r,form,five,twist:r===0?null:L[Math.floor(R()*L.length)]};
}

/* ---------- the men ---------- */
// three of each school's fighters whom the city knows by name, a season at a time. Teg and Kagunde are the books', the other names are not
const NAMES=[['Harrok','Belsin','Corvath','Istan','Rusk','Dravik'],['Perrok','Luthen','Orsen','Maddric','Yevran','Cathmar'],['Kagunde','Tolvar','Hadrin','Ostan','Brannoc','Wendrel'],['Sabrec','Jorvas','Eskil','Pellar','Finnoch','Arlen'],
  ['Teg','Gethin','Kelmar','Hollin','Varrick','Dorrin'],['Nemrik','Zorin','Lisandre','Arvek','Quillan','Emric'],['Mothe','Serrik','Ashlan','Noll','Vesk','Tamsin'],['Bruno','Hesk','Oxley','Marlo','Ferren','Dunmar']];
export const nameOf=id=>id==='me'?'You':NAMES[Math.floor(id/10)]?.[id%10]||'',homeOf=id=>Math.floor(id/10);
export function roster(season){
  const out=[];for(let s=0;s<8;s++){const R=rnd(season,200+s),L=[0,1,2,3,4,5];const first=s===TEGA||s===2?[L.shift()]:[];while(first.length<3)first.push(L.splice(Math.floor(R()*L.length),1)[0]);
    first.forEach((k,n)=>out.push({id:s*10+k,name:NAMES[s][k],school:s,skill:s===TEGA&&k===0?0.93:clamp(0.48+SCHOOLS[s].base*0.3+(R()-0.5)*0.44-n*0.05,0.4,0.97)}))}
  return out;
}

/* ---------- how it goes when nobody is there to see ---------- */
// what each school makes of each kind of game, on top of how good it is
const SUITS={half:[0.10,0.02,0.02,0,0.06,-0.04,0.08,0.06],pairs:[0,-0.02,0.04,-0.06,0.02,0.24,-0.04,-0.08],hills:[0,0,0.20,0.06,0.02,-0.04,0.02,0],beasts:[0.06,0.08,-0.02,0.10,0.04,-0.06,-0.06,0.20]};
// how hard each of them has to be on the sand for it to come out so (found by playing hundreds of rounds of each form and counting who won)
export const MIGHT={half:[1.01,1.13,1.44,0.8,1.04,1.06,0.92,0.76],pairs:[0.95,1.08,1.26,0.9,1.03,0.91,0.86,1.07],hills:[0.98,1.18,1.22,0.97,1.14,1.01,0.92,0.69],beasts:[1.01,1.25,1.07,1.05,1.14,0.9,0.91,0.75]};
const FLAT=5.2;   // how much of it is luck
export const worth=(s,r,form)=>SCHOOLS[s].base+SUITS[form][s]+(rnd(seasonOf(r),40+s)()-0.5)*0.12;
// the chance of each of the five to come first
export function chances(r,boost={}){const F=fixture(r),w=F.five.map(s=>Math.exp((worth(s,r,F.form)+(boost[s]||0))*FLAT)),n=w.reduce((a,b)=>a+b);return F.five.map((s,i)=>({s,p:w[i]/n}))}
// a round as it would have gone: {schools:{s:points},men:{id:points},stood:{id:0|1},first}. steel: ids with a sponsor's better weapon in their hand
export function reckon(r,steel=[]){
  const F=fixture(r),R=rnd(r,2),C=chances(r),L=[...C];let x=R();const order=[];
  while(L.length){const n=L.reduce((a,c)=>a+c.p,0);let q=x*n,i=0;while(i<L.length-1&&(q-=L[i].p)>0)i++;order.push(L.splice(i,1)[0].s);x=R()}
  const top=16+Math.floor(R()*7),schools={},men={},stood={};order.forEach((s,i)=>{schools[s]=Math.max(1,Math.round(top*[1,0.76,0.58,0.42,0.26][i]-R()*2-i*0.01))});for(let i=1;i<5;i++)if(schools[order[i]]>=schools[order[i-1]])schools[order[i]]=Math.max(0,schools[order[i-1]]-1);
  for(const m of roster(seasonOf(r))){if(!F.five.includes(m.school))continue;const Q=rnd(r,300+m.id),k=m.skill+(steel.includes(m.id)?0.12:0);let n=0,q=Q()*Math.exp((MEAN[F.form]*(0.55+0.75*k)))-1,u=1;while(q>0&&n<8){n++;u*=MEAN[F.form]*(0.55+0.75*k)/n;q-=u}men[m.id]=n;stood[m.id]=Q()<standing(k,F.form)?1:0}
  return {schools,men,stood,first:order[0]};
}
// how many a man puts down in each kind of game, and how likely he is to be on his feet at the end of it (as the rounds on the sand come out)
const MEAN={half:0.85,pairs:1.2,hills:1.0,beasts:0.6},FEET={half:[0.36,0.62],pairs:[0.22,0.42],hills:[0.02,0.77],beasts:[0.88,0.1]};
const standing=(k,form)=>clamp(FEET[form][0]+FEET[form][1]*k,0.1,0.98);
// what a round came to: as it went for whoever was there, or as reckoned
// (steel: [{id,from}], from: the first round he had it)
const armed=(steel,r)=>steel.filter(s=>s.from<=r).map(s=>s.id);
export const outcome=(r,results={},steel=[])=>{const q=results[r],R=reckon(r,armed(steel,r));return q?{...R,...q}:R};

/* ---------- how the season stands ---------- */
export const PLACES=[5,3,2,1,0];
// the first season is half over when the crawler comes: with the first Kirodon Tega pushed out Kalon and is third (V.2, chapter four)
const OPENING=[[11,9,'kalon'],[14,12,'gado'],[13,11,'tomah'],[9,8,'fraya'],[12,10,'tega'],[8,7,'vando'],[5,4,'kagasti'],[6,6,'jada']].map(q=>q[0]);
export const placed=schools=>Object.keys(schools).map(Number).sort((a,b)=>schools[b]-schools[a]||a-b);
// after n rounds in all: {season,rounds: how many of its own, table:[{s,points,won,fought}], men:[{id,name,school,points}] best first, me}
// results: what the crawler saw; mine: {round: points} of their own; steel: who has their sponsor's weapon
export function season(n,{results={},mine={},steel=[],of=null}={}){
  const S=of??(n>0?seasonOf(Math.min(n-1,1e6)):0),from=S*ROUNDS,to=Math.min(n,from+ROUNDS),table=SCHOOLS.map((_,s)=>({s,points:S===0?OPENING[s]:0,won:0,fought:0})),men=new Map(roster(S).map(m=>[m.id,{...m,points:0}]));let me=0;
  for(let r=from;r<to;r++){const O=outcome(r,results,steel),P=placed(O.schools);P.forEach((s,i)=>{table[s].points+=PLACES[i]||0;table[s].fought++;if(!i)table[s].won++});for(const id in O.men){const m=men.get(+id);if(m)m.points+=O.men[id]}me+=mine[r]||0}
  table.sort((a,b)=>b.points-a.points||b.won-a.won||a.s-b.s);
  return {season:S,rounds:to-from,over:to-from===ROUNDS,table,men:[...men.values()].sort((a,b)=>b.points-a.points||b.skill-a.skill),me};
}
export const placeOf=(T,s)=>T.table.findIndex(q=>q.s===s)+1;
// the ten whose banners stand against the wall, the crawler among them once they have earned it, in two rounds or more. Early in a season the last one still counts for something
export const TEN=10,MIN_RANK=5;
export function ranked(n,o={}){
  const T=season(n,o),k=Math.max(0,1-T.rounds/4)*0.5,was=T.season>0&&k?season(T.season*ROUNDS,{...o,of:T.season-1}):null,old=id=>was?(id==='me'?was.me:was.men.find(m=>m.id===id)?.points||0)*k:0;
  const L=T.men.map(m=>({...m,score:m.points+old(m.id)+m.skill*(T.season||T.rounds?2.5:9)}));const me=T.me+old('me');if(me>=MIN_RANK&&Object.values(o.mine||{}).filter(v=>v>0).length>1)L.push({id:'me',name:o.name||'You',school:TEGA,points:T.me,skill:1,score:me+0.5});
  return L.sort((a,b)=>b.score-a.score).slice(0,TEN)}

/* ---------- the window at the gates ---------- */
// The pool: what the city has put on each of the five, a little for the window, and the rest goes to whoever was right. {total,on:[{s,money,rate}]}; rate: what comes back for one coin
export const HOUSE=0.12,LEAST=1.1,MOST=12;
export function pool(r){const R=rnd(r,3),total=Math.round(520+R()*700),C=chances(r).map(c=>({s:c.s,w:c.p**0.92*(0.8+R()*0.4)})),n=C.reduce((a,c)=>a+c.w,0);return {total,on:C.map(c=>({s:c.s,money:Math.max(12,Math.round(total*c.w/n))}))}}
const tenth=x=>Math.floor(clamp(x,LEAST,MOST)*10+1e-6)/10;
export function rateOn(r,s,stake=0){const P=pool(r),q=P.on.find(o=>o.s===s);return q?tenth((1-HOUSE)*(P.total+stake)/(q.money+stake)):0}
// that a man is on his feet when the horns end it
export function rateMan(r,id,steel=[]){const m=roster(seasonOf(r)).find(m=>m.id===id);if(!m||!fixture(r).five.includes(m.school))return 0;const p=standing(m.skill+(armed(steel,r).includes(id)?0.12:0),fixture(r).form);return p>0.78?0:tenth((1-HOUSE)/p)}   // (0: no bets on what is as good as sure)
export const STAKES=[4,8,32,64];
// a slip: {r,on:'s'|'m',id,stake,rate,where:'window'|'lounge'} -> what it is worth when the round is over (0: nothing)
export function worthOf(slip,results={},steel=[]){const O=outcome(slip.r,results,steel),won=slip.on==='s'?O.first===slip.id:!!O.stood[slip.id];return won?Math.floor(slip.stake*slip.rate+1e-6):0}

/* ---------- a sponsor ---------- */
// what a crawler pays for a man for what is left of the season, and what comes back of what he earns: food and the healer, or those and better steel
export const BACKING=[{k:'food',cost:64,share:0.24,label:'food and the healer'},{k:'steel',cost:160,share:0.55,label:'food, the healer and better steel'}],PRIZE_POINT=14,PRIZE_STOOD=64;
export const backingCost=(k,r)=>{const left=ROUNDS-legOf(r);return Math.max(8,Math.round(BACKING.find(b=>b.k===k).cost*left/ROUNDS/8)*8)};
export function backingPays(man,r,results={}){if(seasonOf(r)!==man.season||r<man.from)return 0;const O=outcome(r,results,man.k==='steel'?[{id:man.id,from:man.from}]:[]);if(O.men[man.id]===undefined)return 0;return Math.round((O.men[man.id]*PRIZE_POINT+(O.stood[man.id]?PRIZE_STOOD:0))*BACKING.find(b=>b.k===man.k).share)}
// the wealthy of the city who put up a banner for whoever is among the ten: name, what is on their cloth, its color. (Names of this game's, not the books')
export const PATRONS=[['Oswin Tarrant, who ships grain','sheaf','#8a6a24'],['Lady Merel Aubrec','heron','#2a4f6e'],['the Weavers of the Long Row','shuttle','#6e2a3e'],['Dorian Kesh, the wine merchant','cup','#5a1f4a'],['Lord Halvar Brune','boar','#4a3a22'],
  ['the Widow Tamrin, of the quays','anchor','#24505a'],['Ansel Corvane, the money changer','coin','#7a5a14'],['Lord Perrin Ostrey','stag','#2e4a2a'],['the Brothers Veld, who build ships','keel','#3a3f52'],['Lady Isaude Marrec','lily','#7a4a5e'],['Joss Farrel, the bathhouse owner','wave','#1f5a5e']];
export const patronOf=(id,season)=>PATRONS[id==='me'?(season*5+3)%PATRONS.length:(id*7+Math.floor(id/10)*3+season)%PATRONS.length];
// a crawler with a sponsor: no healer's bill, and this much more for each game they stand in
export const PATRON_GIFT=24,TITLE_PRIZE=8*64;
