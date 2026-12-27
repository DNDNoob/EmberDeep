// Who else lives in Aritor: priests, scholars, sercies, the Public Square's fruit seller and the working folk of the quay, the islands and the Barbitseum, each given a
// place of their own on an outdoor spot the plan already has. seatPeople(P) only marks those spots (who: a CITIZEN_ROLES name, read by
// life.js; named: a person of the book, there all day; seat: which hand-written person of ./book.js stands there) and moves and adds
// nothing. Called once, at the end of buildPlan. Pure: no dice, the same spots on every build, and a second call changes nothing.
import {districtAt} from '../town.js';

const PRIESTS=8,SERCIES=3;
export function seatPeople(P){
  const all=(P.props||[]).flat().filter(p=>p&&p.kind==='spot');
  if(all.some(p=>p.named))return P;
  // out of doors, and nobody's already
  const open=all.filter(p=>!p.store&&!p.home&&!p.who),district=p=>districtAt(P.seed,p.x,p.z);
  const mark=id=>P.places.find(p=>p.id===id),square=mark('square')||{x:0,z:0},library=mark('library')||square,bouts=mark('barbitseum')||square;
  const fish=(P.markets||[]).find(m=>m.trade==='fish')||square;
  const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),by=o=>(a,b)=>d(a,o)-d(b,o)||a.x-b.x||a.z-b.z;
  const seated=[],gap=p=>seated.reduce((m,q)=>Math.min(m,d(p,q)),1e9);
  const free=(acts,where)=>open.filter(p=>!p.named&&acts.includes(p.act)&&(!where||where.includes(district(p))));
  const sit=(p,who,seat)=>{if(!p)return;p.who=who;p.named=true;if(seat)p.seat=seat;seated.push(p)};
  // the one of a list farthest from everybody seated so far, one of the first kind of place if there is one
  const apart=(list,first)=>{const some=first?list.filter(first):[];return (some.length?some:list).slice().sort((a,b)=>gap(b)-gap(a)||a.x-b.x||a.z-b.z)[0]};

  // priests at their prayers: one by the Public Square, the rest spread over the quarters
  sit(free(['pray']).sort(by(square))[0],'priest','priest');
  // the fruit seller's basket, as near the square's middle as anybody can stand: nothing is free there but the spot the guardhouse's
  // third guard leans at, and the two on duty stay
  sit(all.filter(p=>!p.named&&!p.store&&!p.home&&(!p.who||p.who==='guard')&&['lean','sweep','browse','watch'].includes(p.act)).sort(by(square))[0],'vendor','fruitseller');
  for(let i=1;i<PRIESTS;i++){const had=new Set(seated.map(district));sit(apart(free(['pray']),p=>!had.has(district(p))),'priest')}
  // every reader out of doors in the College Quarter is a scholar; the hand-written one reads by the library
  free(['read'],['college']).sort(by(library)).forEach((p,i)=>sit(p,'scholar',i?'':'scholar'));
  for(let i=0;i<SERCIES;i++)sit(apart(free(['lean','watch','browse'],['college']),p=>p.act!=='browse'),'sercie',i?'':'sercie');
  // the quay, nearest the fish market first, with a few paces between them and nobody standing in a stallholder's lap
  const stalls=(P.props||[]).flat().filter(p=>p&&p.kind==='stall'),roomy=p=>!stalls.some(q=>d(p,q)<2)&&!all.some(q=>q!==p&&q.act==='keep'&&d(p,q)<1.5);
  const quay=acts=>{const list=free(acts,['harbor','shipyard']).filter(roomy).sort(by(fish));return list.find(p=>gap(p)>12)||list[0]};
  sit(quay(['watch']),'townsman','harbormaster');
  sit(quay(['watch','load','mend']),'vendor','trader');
  sit(quay(['load','mend']),'sailor','ferryman');
  sit(quay(['load','mend']),'farmhand','farmer');
  sit(quay(['load','mend']),'farmhand','laborer');
  // the follower of the bouts, as near the Barbitseum as anybody can stand
  const fans=free(['watch'],['arena']);
  sit((fans.length?fans:free(['lean','browse'],['arena'])).sort(by(bouts))[0],'townsman','fan');
  return P;
}
