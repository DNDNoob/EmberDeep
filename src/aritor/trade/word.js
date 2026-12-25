// Word of mouth (docs/aritor-trade.md "Word of mouth"): which of today's stories a person can tell, how they say it, and which of them the
// news board in a square carries. Everything comes from hashes of the story, the person and the day, so it is the same for a whole party and
// however often it is asked. Nothing here reads whether a rumor is true. Pure.
//   knows(market,day,person) -> at most 2 of stories(market,day)      person: {id,kind,role,district,faction,traits:{talk,tight}} (people/book.js)
//   tellLine(story,person,day) -> the words, in the first person
//   boardStories(market,day) -> the 2 or 3 the board shows
import {stories,SOURCES} from './stories.js';
import {hashStr} from '../../lib/rng.js';
import {clamp} from '../../lib/math.js';

export const MOST_KNOWN=2;
// how likely somebody is to have a story: those its source moves among, and everybody else. Both grow with each day it has been about
export const CHANCE={match:[0.12,0.04],other:[0.022,0.008],days:5};
// who a source's word goes to first
export const AMONG={
  pilot:p=>p.district==='harbor'||p.district==='shipyard'||p.faction==='harbor',
  guard:p=>p.kind==='guard'||p.kind==='royal'||p.kind==='carter'||p.district==='gate',
  regular:p=>p.kind==='keeper'&&/tavern/.test(p.role||''),
  singer:p=>p.kind==='child'||p.district==='slum',
  crier:p=>p.kind==='keeper'||p.kind==='stall',
};
const roll=s=>hashStr(s)/4294967296;
// the shy and the tight-lipped tell less
export const openness=p=>clamp(1+0.15*((p.traits?.talk??3)-3)-0.12*((p.traits?.tight??3)-3),0.35,1.4);
// the days a thing has been talked of. A city bit is new today
const age=(story,day)=>clamp(story.from?day-story.from:story.city?0:1,0,CHANCE.days);
export function chance(story,person,day){
  const [base,a_day]=AMONG[story.source]?.(person)?CHANCE.match:CHANCE.other;
  return (base+a_day*age(story,day))*openness(person);
}
export function knows(market,day,person){
  day=Math.floor(day);
  return stories(market,day).map(story=>({story,r:roll(`${story.thread}|${story.stage}|${person.id}|${day}`)/chance(story,person,day)}))
    .filter(q=>q.r<1).sort((a,b)=>a.r-b.r).slice(0,MOST_KNOWN).map(q=>q.story);
}

// {Who}: the source with a capital; {who}: in the middle of a sentence. {t}: the story
export const WAYS={
  news:['Have you heard? {t}','Did you hear? {t}','Here is news for you. {t}','You will want to know this. {t}'],
  rumor:['I had this from {who}. {t}','{Who} was saying this. {t}','Now, this is from {who}. {t}','This is only what {who} says. {t}'],
  childNews:['Guess what! {t}','Did you know? {t}'],
  childRumor:['{Who} said this! {t}','I heard {who} say it. {t}'],
};
export function tellLine(story,person,day){
  const list=WAYS[person.kind==='child'?(story.kind==='rumor'?'childRumor':'childNews'):story.kind],who=SOURCES[story.source].name;
  return list[hashStr(`${person.id}|${story.thread}|${Math.floor(day)}|way`)%list.length].replace('{who}',who).replace('{Who}',who[0].toUpperCase()+who.slice(1)).replace('{t}',()=>story.text);
}

// the board in a square: two or three of the day's stories. One of them moves prices, on about one day in four two; the rest are city bits
export function boardStories(market,day){
  day=Math.floor(day);
  const all=stories(market,day),h=s=>hashStr(`${market.salt}|${day}|board|${s}`);
  const order=list=>list.sort((a,b)=>h(a.thread)-h(b.thread));
  const priced=order(all.filter(s=>!s.city)),city=order(all.filter(s=>s.city));
  const n=Math.min(priced.length,h('two')%4===0?2:1),out=priced.slice(0,n);
  out.push(...city.slice(0,3-out.length));
  // never fewer than two
  if(out.length<2)out.push(...priced.slice(n,n+2-out.length));
  return out.sort((a,b)=>h('place'+a.thread)-h('place'+b.thread));
}
