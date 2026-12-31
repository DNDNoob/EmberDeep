// The way somewhere in somebody's own words (docs/aritor.md "Asking the way"): which of the places asked for is nearest on foot, and how one
// tells another to get there, from where the two of them stand. Pure.
//   createDirections(P,{places,ways,village (ways.js villageWays)}) -> {
//     find(want,me)    an iterator (ways.js works a little at a time) that returns {want,site,way|null,len,from,out} for the nearest there is;
//                      way is null when the streets do not lead there (then only the bearing is told); out: they are indoors, that way out
//     tell(found,{who,me,voice,curt,rng,again}) -> {text,at:{x,z}}: the words, and what to point at. who, me: where the two stand
//   }
import {storeToWorld,storePlan} from '../stores.js';
import {toWorld} from '../plan.js';
import {lotToWorld} from '../homes.js';
import {GATE} from '../map.js';
import {signName,districtLabels,buildings} from '../../journal/maps/aritor-facts.js';
import {tellSign} from '../signs.js';
import {cartCall} from '../village-cart.js';
import {nextCall} from '../ferry.js';

const PACE=0.8,LONG=900,ACROSS=1300,LEGS=4,NEAR=22;
const COUNT=[[10,'ten'],[20,'twenty'],[30,'thirty'],[40,'forty'],[50,'fifty'],[60,'sixty'],[80,'eighty'],[100,'a hundred'],[120,'a hundred and twenty'],[150,'a hundred and fifty'],[200,'two hundred'],[250,'two hundred and fifty'],[300,'three hundred'],[400,'four hundred'],
  [500,'five hundred'],[600,'six hundred'],[700,'seven hundred'],[800,'eight hundred'],[1000,'a thousand'],[1200,'twelve hundred'],[1500,'fifteen hundred'],[2000,'two thousand'],[3000,'three thousand'],[4000,'four thousand'],[6000,'six thousand']];
export const paces=m=>{const n=m/PACE;let best=COUNT[0];for(const c of COUNT)if(Math.abs(Math.log(c[0]/n))<Math.abs(Math.log(best[0]/n)))best=c;return best[1]+' paces'};
const WINDS=['north','northeast','east','southeast','south','southwest','west','northwest'];
export const wind=(dx,dz)=>WINDS[((Math.round(Math.atan2(dx,-dz)/(Math.PI/4))%8)+8)%8];
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s,L=s=>s.split('|');
// which side of the way (ux,uz) a place lies on: below 0 left, above 0 right
const cross=(ux,uz,vx,vz)=>ux*vz-uz*vx;
const angle=(a,b)=>Math.atan2(cross(a.dx,a.dz,b.dx,b.dz),a.dx*b.dx+a.dz*b.dz);

// how each opens; {n} is the place
const OPEN={
  plain:L('{N}? Easy enough.|{N}? I can tell you that.|You want {n}? Let me think.|{N}, is it?|Ah, {n}.||'),
  child:L('Ooh, I know that one!|{N}? I know where that is!|I go past there every day!|Easy!'),
  guard:L('{N}. Right.|{N}. Listen, then.|{N}? Yes.|'),
  royal:L('{N}. Very well.|{N}. Attend.'),
  noble:L('{N}? But of course.|{N}? Allow me.|I believe I can help you there.'),
  priest:L('{N}? Gladly.|{N}? Praise Gado, one I can answer.|Let me set you on your way.'),
  scholar:L('{N}? One moment. Yes.|{N}. Let me picture it.|{N}? A sensible question.'),
  sercie:L('{N}? I have passed it.|{N}. Yes, I know it.'),
  tavern:L('{N}? Everybody asks me that.|{N}? I send folk there all day.|{N}? Right you are.'),
  low:L('{N}? Aye.|{N}, eh?|{N}? Fine, listen.|'),
};
const CURT=L('{N}? Stones. Listen once.|{N}. I will say it one time.|Fine. {N}.');
const CLOSE_=L('You are nearly standing on it.|You could spit on it from here.|It is right there.|By Kalon\'s fire, it is right in front of you.');

export function createDirections(P,{places,ways,village=null}){
  const Q=P.cove?.stages[1],inVillage=p=>!!village&&(P.districtAt?.(p.x,p.z)==='village'||!!Q&&Math.hypot(p.x-Q.x,p.z-Q.z)<130);   // (Setil's: its streets are a net of their own)
  /* ---------- what one steers by ---------- */
  // {x,z,name,r (how far off its middle one is still beside it),big}: what is pointed to at a corner, the plainer things last
  let marks=null;const CELL=70,bins=new Map(),bin=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
  function landmarks(){
    if(marks)return marks;marks=[];
    const add=(x,z,name,r,big,site=null)=>{if(!name)return;name=name.replace(/^The /,'the ');const m={x,z,name,r,big,site};marks.push(m);const reach=r>CELL?2:1;const [i,j]=[Math.floor(x/CELL),Math.floor(z/CELL)];for(let a=-reach;a<=reach;a++)for(let b=-reach;b<=reach;b++){const k=(i+a)+','+(j+b);(bins.get(k)||bins.set(k,[]).get(k)).push(m)}};
    const the=(key,r,big)=>{const w=places.want(key);if(w)for(const s of w.sites)add(s.at?.x??s.x,s.at?.z??s.z,s.name&&!w.one?s.name:w.the,r??s.r+6,big,s)};
    for(const m of P.markets||[])add(m.x,m.z,'the '+signName(m.trade==='fish'?'fishmarket':'m.'+m.trade),Math.max(m.w,m.d)/2+8,4);
    the('square',55,5);the('palace',90,5);the('library',50,5);the('barbitseum',110,5);the('tega',30,4);the('playhouse',28,4);the('healer',20,3);the('inn',20,3);the('bathhouse',22,3);the('gate',30,4);the('guard',16,3);
    the('temple',22,4);the('restroom',14,3);the('post',16,3.5);the('tavern',14,3.5);
    for(const p of buildings(P)){if(p.id==='belltower')add(p.x,p.z,'the bell tower',16,3.6);else if(p.id==='well'||p.id==='fountain')add(p.x,p.z,'the '+p.id,14,3.2)}
    for(const list of P.props||[])for(const p of list||[])if(p.kind==='well'||p.kind==='fountain')add(p.x,p.z,'the '+p.kind,9,3);
    for(const s of P.stores||[])if(s.kind!=='tavern'){const w=places.want('shop:'+s.trade);add(s.x,s.z,signName(s.sign).includes(',')?signName(s.sign).split(',')[0]:w?.the,14,2.4,{store:s})}
    for(const s of P.coach?.stops||[])add(s.x,s.z,'the carriage stop',12,2.8);for(const s of P.cart?.signs||[])add(s.x,s.z,'the cart stop',12,2.8);for(const b of P.boards||[])add(b.x,b.z,'the notice board',8,2.6);
    for(const p of buildings(P))if(p.id==='bridge')add(p.x,p.z,'the bridge',14,3);else if(p.id==='college')add(p.x,p.z,'the college',Math.max(p.w,p.d)/2+6,3.4);
    return marks;
  }
  // the best thing to steer by next to (x,z), not the place asked for itself
  function mark(x,z,slack=6,not=null,the=''){
    landmarks();let best=null,score=-1e9;
    for(const m of bins.get(bin(x,z))||[]){
      if(m.site&&not&&(m.site===not||m.site.store&&m.site.store===not.store)||m.name===not?.name||m.name===the)continue;
      if(not&&Math.hypot(m.x-(not.at?.x??not.x),m.z-(not.at?.z??not.z))<4)continue;
      const d=Math.hypot(m.x-x,m.z-z);if(d>m.r+slack)continue;const s=m.big*4-Math.max(0,d-m.r*0.6)*0.35;if(s>score){score=s;best=m}
    }
    return best;
  }

  /* ---------- from where ---------- */
  // out of whatever they stand in: the place before its door, and which way one faces there
  function outside(x,z){
    const s=P.storeAt?.(x,z);if(s){const p=storePlan(s),[a,b]=storeToWorld(s,p.doorX,-p.hd-1.6),[c,d]=storeToWorld(s,p.doorX,-p.hd-2.6);return {x:a,z:b,dx:c-a,dz:d-b,store:s}}
    const r=P.homeAt?.(x,z),h=r?.h||r;if(h&&Number.isFinite(h.doorX)&&h.d){const [a,b]=lotToWorld(h,h.doorX,-h.d/2-1.5),[c,d]=lotToWorld(h,h.doorX,-h.d/2-2.5);return {x:a,z:b,dx:c-a,dz:d-b}}
    const b=P.civicAt?.(x,z);if(b?.d&&!b.def?.open){const [a,q]=toWorld(b,0,-b.d/2-1.5),[c,d]=toWorld(b,0,-b.d/2-2.5);return {x:a,z:q,dx:c-a,dz:d-q,civic:b}}
    return null;
  }
  function* find(want,me){
    const out=outside(me.x,me.z),from=out?{x:out.x,z:out.z}:{x:me.x,y:me.y,z:me.z};
    // they stand in one, or before it
    const here=want.sites.find(s=>s.store&&s.store===out?.store||out?.civic&&s.at&&Math.hypot(s.at.x-out.civic.x,s.at.z-out.civic.z)<1);
    if(here)return {want,site:here,way:null,len:0,from,out,here:true};
    const list=places.closest(want,from.x,from.z);if(!list.length)return null;
    if(!P.float?.isleAt?.(me.x,me.z)&&inVillage(from)===inVillage(list[0])){
      const way=yield* (inVillage(from)?village:ways).search(from,list,{most:7000});
      if(way)return {want,site:way.goal,way,len:way.len,from,out};
    }
    const site=list[0];return {want,site,way:null,len:Math.hypot(site.x-from.x,site.z-from.z)*1.25,from,out,far:true};
  }

  /* ---------- the way as a few turns ---------- */
  function legs(pts){
    // as few straight lines as hold the way within some meters
    const keep=[0],cut=(a,b)=>{let far=0,k=-1;const p=pts[a],q=pts[b],l=Math.hypot(q.x-p.x,q.z-p.z)||1;
      for(let i=a+1;i<b;i++){const d=Math.abs(cross((q.x-p.x)/l,(q.z-p.z)/l,pts[i].x-p.x,pts[i].z-p.z));if(d>far){far=d;k=i}}
      if(far>9){cut(a,k);cut(k,b)}else keep.push(b)};
    if(pts.length>1)cut(0,pts.length-1);
    const leg=(a,b)=>{const p=pts[a],q=pts[b],l=Math.hypot(q.x-p.x,q.z-p.z)||0.01;const on={};let road='';for(let i=a+1;i<=b;i++){const r=pts[i].road;if(r&&(on[r]=(on[r]||0)+1)>(b-a)*0.6)road=r}return {a,b,dx:(q.x-p.x)/l,dz:(q.z-p.z)/l,len:l,road}};
    let out=[];for(let i=1;i<keep.length;i++)out.push(leg(keep[i-1],keep[i]));
    const join=i=>{out.splice(i,2,leg(out[i].a,out[i+1].b))};
    for(let more=true;more&&out.length>1;){
      more=false;
      for(let i=0;i+1<out.length;i++)if(Math.abs(angle(out[i],out[i+1]))<0.62){join(i);more=true;break}
      if(more)continue;
      // a few steps to one side are not worth a word
      let least=-1,l=NEAR;for(let i=0;i<out.length;i++)if(out[i].len<l&&(out.length>2||out[i].len<10)){l=out[i].len;least=i}
      if(least>=0){const i=least;join(i===0?0:i===out.length-1?i-1:Math.abs(angle(out[i-1],out[i]))<Math.abs(angle(out[i],out[i+1]))?i-1:i);more=true}
    }
    return out;
  }
  // the roads that have boards with a name on them (signs.js)
  const roadOf=g=>{const n=g.road?signName(g.road==='ring'?'ring':'road.'+g.road):'';return n?' along '+n:''};
  const turn=(a,b)=>{const t=angle(a,b);return Math.abs(t)>2.2?(t<0?'double back to the left':'double back to the right'):Math.abs(t)<0.85?(t<0?'bear left':'bear right'):t<0?'turn left':'turn right'};
  let names=null;
  const inQuarter=(x,z)=>{let best='',d=420;for(const q of names??=P.lots?districtLabels(P):[]){const e=Math.hypot(q.x-x,q.z-z);if(e<d){d=e;best=q.name}}return best&&(best==='Old Town'?'in Old Town':best==='Southside'?'on the Southside':best==='Harbor'?'by the harbor':'in the '+best)};
  // to one's left, right, ahead or behind, facing (fx,fz)
  const side=(fx,fz,dx,dz)=>{const a=Math.atan2(cross(fx,fz,dx,dz),fx*dx+fz*dz),b=Math.abs(a);return b<0.7?'ahead':b>2.3?'behind':a<0?'left':'right'};

  // where it stands at the end of the last stretch
  function there(found,last){
    const s=found.site,x=(s.at?.x??s.x)-s.x,z=(s.at?.z??s.z)-s.z,big=s.r>24,k=cross(last.dx,last.dz,x,z)/(Math.hypot(x,z)||1);
    const where=big||Math.abs(k)<0.45?'straight ahead of you':k<0?'on your left':'on your right';
    const m=big?null:mark(s.x,s.z,10,s,found.want.the);if(!m)return where;
    const over=cross(last.dx,last.dz,m.x-s.x,m.z-s.z)*k<-3;
    return where+', '+(m.big>=3&&m.r>20?'by ':over?'across from ':'next to ')+m.name;
  }
  // the carriages, where a long walk has a stop near both ends
  function ride(found){
    const c=places.want('carriage');if(!c||found.len<LONG)return '';
    const near=(x,z)=>c.sites.map(s=>[Math.hypot(s.x-x,s.z-z),s]).sort((a,b)=>a[0]-b[0])[0],a=near(found.from.x,found.from.z),b=near(found.site.x,found.site.z);
    return a[1]!==b[1]&&a[0]<450&&b[0]<Math.min(650,found.len*0.3)?`A carriage from ${a[1].name} to ${b[1].name} would spare your feet.`:'';
  }
  const named=found=>{const {want:w,site:s}=found,own=s.name&&(s.store?.kind==='tavern'||/,/.test(s.name)||/^the Temple/.test(s.name)||/Market$/.test(s.name))?s.name.split(',')[0]:'';return own&&!w.one?own.replace(/^The /,'the '):''};

  // the picture that hangs over its door, for whoever cannot read the name (signs.js); where the board is not to be seen from, nothing
  const HUNG=/^(?:post|restroom|bathhouse|healer|inn|guard|barracks|dungeon|mint|customs|embassy|granary|cemetery|playhouse|slavemarket|slavequarters|stables)$/,signed=found=>{const {want:w,site:s}=found,god=/^the Temple of (\w+)/.exec(s.name||'')?.[1]?.toLowerCase();
    return tellSign(w.key==='villagecart'?(inVillage(s)?'v.green':'v.city'):w.key==='villageferry'?(inVillage(s)?'y.city':'y.cove'):s.store?s.store.sign:god?'temple.'+god:HUNG.test(w.key)?w.key:w.key==='scholars'?'scholarsguild':w.key==='smiths'?'smithsguild':w.key.startsWith('market:')?(w.key==='market:fish'?'fishmarket':w.key.replace('market:','m.')):'')};
  // what goes to the village and back, and when the next one does, as people say it: by the city's clock at this moment (carriages.js keeps it)
  const SOON=w=>w<1?'There is one there now.':w<45?'The next is nearly here.':w<140?'The next will be along before long.':'You have a while before the next.';
  const next=(key,home)=>{const t=P.coaches?.t;if(!Number.isFinite(t))return '';return SOON(key==='villagecart'?cartCall(P,home?2:0,t,4).wait:nextCall(P,home?1:0,t,P.cove))};
  const crossing=home=>P.cart&&P.cove?home?'The bruskav cart goes there from the green, and a ferry from the long jetty at the end of the shore road, a setil for either.':'A bruskav cart goes there from Harbor Road, just off the great road, and a ferry from the pier at the foot of it, a setil for either.':'';
  function tell(found,{who=null,me=null,voice='plain',curt=false,rng=Math.random}={}){
    const {want:w,site:s,way,from,out}=found,quarter=(x,z)=>w.key.startsWith('quarter:')?'':inQuarter(x,z),pick=l=>l[Math.floor(rng()*l.length)%l.length],own=named(found);
    const open=t=>t.replaceAll('{n}',w.one?w.the:w.a).replaceAll('{N}',cap(w.one?w.the.replace(/^the /,'The '):w.a)),plural=/s$/.test(w.the)&&!/['’]s$/.test(w.the)?'they are':'it is';
    const at={x:s.at?.x??s.x,z:s.at?.z??s.z},say=(parts,p=at)=>({text:parts.filter(Boolean).join(' ').replace(/ {2,}/g,' '),at:p});
    // facing whoever tells it (or, indoors, facing out of the door)
    const f=out||(who&&me&&Math.hypot(who.x-me.x,who.z-me.z)>0.3?{dx:who.x-me.x,dz:who.z-me.z}:{dx:0,dz:-1});
    if(found.here)return say([pick(['You are standing in it.','You have found it. This is '+(own||w.a)+'.','Look around you. This is it.'])]);
    const hello=open(pick(curt?CURT:OPEN[voice]||OPEN.plain)),dx=s.x-from.x,dz=s.z-from.z,d=Math.hypot(dx,dz);
    if(!way&&P.float?.isleAt?.(from.x,from.z))return say([hello,'That is over in the city. Take the ferry across to the harbor, then ask on the quay.']);
    // (nobody walks from the city to the village by turns and corners, nor back)
    const by=P.cart?.stops,cart=home=>{const q=by?.[home?2:0];return q?{x:q.x,z:q.z}:{x:GATE.x,z:GATE.z}};
    if(!way&&inVillage(s)&&!inVillage(from)){const out_=from.x<GATE.x-60,here=w.key==='village'?'It is by the cove at the southwest of the island.':own?`The nearest is ${own}, in the village by the southwest cove.`:'There is one in the village by the southwest cove.';
      return out_?say([hello,here,`Keep to the road, ${wind(dx,dz)} of here, all the way down to the water${by?', or wave down the bruskav cart when it comes by':''}.`]):say([hello,here,crossing(false),next('villagecart',false),'On foot it is out by the West Gate and southwest until you reach the water, a few hours.'],cart(false))}
    if(!way&&inVillage(from)&&by)return say([hello,'That is in the city.',crossing(true),next('villagecart',true)],cart(true));
    if(!way&&from.x<GATE.x-60&&w.key==='villagecart')return say([hello,'It goes along the road between the West Gate and the village, both ways, all day and all night.','Stand beside the road and wave when you see it.']);
    if(!way&&from.x<GATE.x-60)return say([hello,'That is in the city. Follow the road '+wind(GATE.x-from.x,GATE.z-from.z)+' to the West Gate, and ask again once you are through it.'+(by?' The bruskav cart will take you, if you wave it down.':'')],{x:GATE.x,z:GATE.z});
    if(!way){const q=quarter(s.x,s.z);return say([hello,`I could not give you every turn of it from here, but ${plural} ${wind(dx,dz)} of us, about ${paces(found.len)}${q?', '+q:''}. Keep that way and ask again when you are closer.`])}
    const nearest=!curt&&own?`The nearest is ${own}.`:'';
    if(d<16||way.len<20){
      const k=side(f.dx,f.dz,dx,dz),rel=out?'just outside the door'+(k==='left'||k==='right'?', to your '+k:''):k==='behind'?'right behind you':k==='ahead'?'just past me':'just to your '+k;
      return say([d<9?pick(CLOSE_):hello,nearest,`${cap(plural)} ${rel}.`,/^village(?:cart|ferry)$/.test(w.key)?next(w.key,inVillage(from)):'']);
    }
    const G=legs(way.pts),first=G[0],k=side(f.dx,f.dz,first.dx,first.dz),w0=wind(first.dx,first.dz),ahead=way.pts[Math.min(way.pts.length-1,first.b,30)],corner=q=>mark(way.pts[q.b].x,way.pts[q.b].z,8,s,w.the);
    if(curt){
      // no more words than it takes
      const bits=[`${cap(w0)}, ${paces(first.len)}`];
      for(let i=1;i<Math.min(G.length,LEGS);i++){const m=corner(G[i-1]);bits.push(`${cap(turn(G[i-1],G[i]).replace('turn ',''))}${m?' at '+m.name:''}, ${paces(G[i].len).replace(' paces','')}`)}
      return say([hello,bits.join('. ')+'.',G.length>LEGS?'Then ask somebody else.':cap(there(found,G.at(-1)))+'.'],ahead);
    }
    const look=signed(found),goes=/^village(?:cart|ferry)$/.test(w.key)?next(w.key,inVillage(from)):'',seek=[look?pick([`Look for ${look} on the sign.`,`The sign has ${look} on it.`,`You will see ${look} on the sign.`]):'',goes].filter(Boolean).join(' ');
    const start=out?`Out of the door, ${k==='ahead'?'straight on':k==='behind'?'round behind the house':'to your '+k}, ${w0}`:k==='behind'?`Go the way behind you, ${w0}`:k==='ahead'?`Go on past me, ${w0}`:`Go to your ${k}, ${w0}`;
    const along=roadOf(first);
    if(G.length===1)return say([hello,nearest,`${start}${along}, about ${paces(way.len)}. ${cap(plural)} ${there(found,first)}.`,seek],ahead);
    if(way.len>ACROSS){
      // the far side of the city: where it is, how to set out, and somebody nearer can say the rest
      const q=quarter(s.x,s.z),m=corner(first),c=ride(found);
      return say([hello,nearest,`${pick(way.len>3200?['That is clear across the city','That is a long walk']:['That is a long walk','You have a walk ahead of you'])}: ${paces(way.len)} ${wind(dx,dz)}${q?', '+q:''}.`,
        `${start}${along}, ${m?'as far as '+m.name:'about '+paces(first.len)}, and ${turn(first,G[1])}.`,c||'Ask again along the way.',goes],ahead);
    }
    const parts=[];let m=corner(first),walked=first.len;
    parts.push(`${start}${along}, ${m?'as far as '+m.name:'about '+paces(first.len)}, and ${turn(first,G[1])}.`);
    const last=Math.min(G.length,LEGS)-1;
    for(let i=1;i<last;i++){
      m=corner(G[i]);walked+=G[i].len;const road=roadOf(G[i]);
      const t=turn(G[i],G[i+1]);
      parts.push(m?pick([`Keep on${road} to ${m.name} and ${t} there.`,`Then it is ${paces(G[i].len)}${road} to ${m.name}, where you ${t}.`]):pick([`After about ${paces(G[i].len)}${road}, ${t}.`,`Go on ${paces(G[i].len)}${road} and ${t}.`]));
    }
    if(G.length<=LEGS)parts.push(pick([`${cap(plural)} ${paces(G[last].len)} farther, ${there(found,G[last])}.`,`From there ${plural} ${paces(G[last].len)} on, ${there(found,G[last])}.`]),seek);
    else{const a=way.pts[G[last].a],q=quarter(s.x,s.z);parts.push(`From there ${plural} still ${paces(Math.max(way.len-walked,30))} ${wind(s.x-a.x,s.z-a.z)}${q?', '+q:''}. Ask again when you get that far.`)}
    return say([hello,nearest,...parts,ride(found)],ahead);
  }
  return {find,tell,legs,mark};
}
