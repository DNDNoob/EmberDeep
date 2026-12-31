// Making things in a visit (docs/aritor-craft.md): which bench is within reach, what an order would take and cost, paying for it, how it came out, and
// what it taught. The rules are recipes.js, the thing itself is one of the made things (../items/), and the materials are the market's own goods.
//   createCraft({P,trade,bag,skills,say,snd,tell,rng}) -> {
//     update(dt,me,{busy,aloft,watching}), aimed, used, label, ask() (true once after a press), bench() -> {crafts,name,district,key} or null,
//     order(craft) -> an order to start from, view(order) -> all a screen shows of it, begin(order) -> {ok,why,job}, finish(job,strokes) -> what came of it,
//     supplies(craft) -> [row], buy(good) -> {ok,why,price}, melts(craft) -> [row], melt(id) -> {ok,why,made,...}, crafts() -> [{id,name,rank,title,xp,...}],
//     working -> {act,at} while the crawler is at it, or null}
//   tell(act): the party hears that the crawler is at work, or ('') has stopped.  me: {x,y,z,fx,fz,press}   bag: ../bag/visit.js   P: the plan (storeAt, civicAt)
import {CRAFTS,CRAFT_IDS,BENCHES,HALLS,SOURCE,WORD,MELTS,STROKES,shapes,stuffsFor,aims,billOf,dcOf,rankNeeded,valid,judge,chances,xpFor,finest,suppliesOf,bandFor,SWEEP} from './recipes.js';
import {FORMS,STUFF,RARITIES} from '../items/parts.js';
import {craftOne,wants,madeOf} from '../items/make.js';
import {GOODS} from '../trade/goods.js';
import {coinWords} from '../trade/coins.js';
import {SKILLS,MAX_RANK,xpAt} from '../skills.js';
import {storePlan,storeLocal} from '../stores.js';
import {statMod} from '../../bazaar-rules.js';
import {gearLines} from '../bag/bag.js';
import {mulberry32,hashStr} from '../../lib/rng.js';

export const REACH=1.15;   // how near its edge one must be, with one's face to it (m)
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
export const thing=(form,stuff)=>cap((STUFF[stuff].n+' '+FORMS[form].n).replace(/\b(\w+) \1\b/,'$1'));
// what a piece can be made good at, in the maker's words (a mark's fx, ../items/make.js doing)
export const WANTS={'':'Whatever comes of it','stat:STR':'Strength','stat:DEX':'Quickness','stat:CON':'Hardiness','stat:INT':'Wits','stat:CHA':'Charm',ar:'Thicker armor',red:'Softer blows',
  'resist:Fire':'Against fire','resist:Electric':'Against sparks','resist:Poison':'Against poison','resist:Spiritual':'Against dread',hit:'A true aim',dice:'A heavier blow','type:Fire':'A burning edge','type:Electric':'A sparking edge','type:Poison':'A green sting','type:Spiritual':'A cold touch'};

// the bench this point is at, facing (fx,fz), or null. Pure but for the plan it reads
export function benchAt(P,{x,y=0,z,fx,fz}){
  const s=P.storeAt?.(x,z);let at=null,items=null,def=null,yaw=0,base=null;
  if(s&&BENCHES[s.trade]){const [lx,lz]=storeLocal(s,x,z);at=[lx,lz];items=storePlan(s).items;def=BENCHES[s.trade];yaw=s.yaw;base={name:'',district:s.district||'',key:'bench'+s.x.toFixed(1)+','+s.z.toFixed(1),trade:s.trade}}
  else{const b=P.civicAt?.(x,z,y);if(!b||!HALLS[b.id]||!b.local)return null;at=b.local(x,z);items=b.items;def=HALLS[b.id];yaw=b.yaw;base={name:b.def.name,district:P.districtAt?.(x,z)||'smith',key:'hall:'+b.id,trade:''}}
  const c=Math.cos(yaw),n=Math.sin(yaw),dx=fx*c-fz*n,dz=fx*n+fz*c;
  let best=REACH,hit=null;
  for(const it of items){
    if(!def.items.includes(it.k))continue;
    const px=Math.max(it.x-it.w/2,Math.min(it.x+it.w/2,at[0])),pz=Math.max(it.z-it.d/2,Math.min(it.z+it.d/2,at[1])),d=Math.hypot(px-at[0],pz-at[1]);
    if(d>=best)continue;
    // (its near edge, or its middle, is before one's face)
    const facing=(qx,qz)=>{const l=Math.hypot(qx-at[0],qz-at[1])||1;return ((qx-at[0])*dx+(qz-at[1])*dz)/l};
    if(Math.max(facing(px,pz),facing(it.x,it.z))<0.6)continue;
    best=d;hit=it;
  }
  return hit&&{...base,crafts:def.crafts.slice(),item:hit.k};
}

export function createCraft({P,trade,bag,skills,say=()=>{},snd=()=>{},tell=()=>{},rng=Math.random}){
  let here=null,used=false,asked=false,look=0,later=null,working=null,t=0;
  const A=trade.account,rank=c=>skills.rank(c),fee=n=>Math.max(1,Math.round(n*(trade.standing?.()??1)));
  const helps=c=>{const s=CRAFTS[c].stat;return {stat:s,mod:statMod(bag.crawler,s)}};
  const bonusOf=c=>rank(c)+helps(c).mod;
  // what is needed of each good, what of it is carried, and what the rest would cost here
  const needsOf=list=>list.map(({good,n})=>{const have=Math.min(n,A.count(good)),short=n-have;return {good,name:GOODS[good].name,n,have,short,cost:short?A.costOf(good,short,here?.district):0}});
  const total=(f,needs)=>f+needs.reduce((s,q)=>s+q.cost,0);
  // paid for and taken: out of the pack first, and what is missing off the bench's own shelf
  function take(f,needs){
    if(!here)return 'away';
    if(!A.deals(here.district))return 'noTrade';
    if(A.setil<total(f,needs))return 'poor';
    // (what is bought goes through the pack, so there must be room for one of it)
    if(needs.some(q=>q.short)&&A.room()<1&&!needs.some(q=>q.have))return 'full';
    A.pay(f);
    for(const q of needs)for(let i=0;i<q.have;i++)A.take(q.good);
    for(const q of needs)for(let i=0;i<q.short;i++)if(!A.buy(q.good,here.district).ok||!A.take(q.good))return 'poor';
    return '';
  }
  const back=needs=>{const out=[];for(const q of needs){let n=0;for(let i=0;i<Math.floor(q.n/2);i++)if(A.gift(q.good))n++;if(n)out.push(n+' of the '+GOODS[q.good].say)}return out};
  function learn(craft,n){
    const up=skills.earn(craft,n);if(!up)return null;
    const s=SKILLS[craft],q={rank:up,name:s.name,title:s.ranks[up],shows:s.shows[up]};
    later={t:0.4,line:s.name+' rank '+up+': '+q.title+'. You now know '+q.shows+'.'};return q;
  }
  const standing=c=>{const r=rank(c),s=SKILLS[c],xp=skills.xp(c);return {id:c,name:s.name,rank:r,title:s.ranks[r],xp,next:r>=MAX_RANK?null:{at:xpAt(r+1),title:s.ranks[r+1],shows:s.shows[r+1]}}};

  function view(q){
    if(!valid(q)||!here?.crafts.includes(q.craft))return null;
    const r=rank(q.craft),b=billOf(q),f=fee(b.fee),needs=needsOf(b.needs),h=helps(q.craft),bonus=r+h.mod,wanted=rankNeeded(q);
    const eg=madeOf(craftOne(mulberry32(hashStr(['eg',q.form,q.stuff,q.rarity,q.want].join(':'))),q));
    return {...q,name:thing(q.form,q.stuff),stuffName:cap(STUFF[q.stuff].n),fine:RARITIES[q.rarity],wantName:WANTS[q.want]||WANTS[''],kind:FORMS[q.form].k,wear:FORMS[q.form].s,
      fee:f,needs,total:total(f,needs),word:WORD[q.stuff]||'',locked:wanted>r?wanted:0,lockedTitle:wanted>r?SKILLS[q.craft].ranks[wanted]:'',dc:dcOf(q),bonus,rank:r,...h,
      odds:chances(q,bonus),best:chances(q,bonus+STROKES),lines:eg?gearLines(eg):[],worth:eg?.value||0,
      stuffs:stuffsFor(q.craft,q.form),aims:aims(q.form,q.stuff),wants:['',...wants(q.form,q.stuff,q.rarity)]};
  }
  // an order put right after one of its parts has changed: the nearest thing that can be made
  function mend(q){
    const forms=shapes(q.craft),form=forms.includes(q.form)?q.form:forms[0],stuffs=stuffsFor(q.craft,form),stuff=stuffs.includes(q.stuff)?q.stuff:stuffs[0],l=aims(form,stuff);
    const rarity=l.includes(q.rarity)?q.rarity:l.reduce((a,b)=>Math.abs(b-q.rarity)<Math.abs(a-q.rarity)?b:a,l[0]);
    const w=wants(form,stuff,rarity);return {craft:q.craft,form,stuff,rarity,want:w.includes(q.want)?q.want:''};
  }
  const order=craft=>mend({craft,form:'',stuff:'',rarity:0,want:''});

  function begin(q){
    const v=view(q);if(!v)return {ok:false,why:'away'};
    if(v.locked)return {ok:false,why:'rank'};
    const why=take(v.fee,v.needs);if(why)return {ok:false,why,total:v.total};
    trade.changed(null,0);
    working={act:q.craft==='smithing'?'hammer':'mend',from:t};tell(working.act);
    return {ok:true,job:{q:{craft:q.craft,form:q.form,stuff:q.stuff,rarity:q.rarity,want:q.want||''},needs:v.needs,paid:v.total,bonus:v.bonus,band:bandFor(v.rank,q.rarity),sweep:SWEEP[q.rarity],done:false}};
  }
  // strokes: how many of the three were good
  function finish(job,strokes=0,aloud=false){
    if(!job||job.done)return null;job.done=true;working=null;tell('');
    const {q}=job,r=rank(q.craft),n=Math.max(0,Math.min(STROKES,strokes|0)),j=judge(1+Math.floor(rng()*20),job.bonus+n,q),out={...j,rank:r,mod:job.bonus-r,stat:CRAFTS[q.craft].stat,strokes:n,asked:q.rarity,spoiled:j.rarity<0,back:[]};
    if(j.rarity>=0){
      const id=craftOne(rng,{...q,rarity:j.rarity});
      if(id&&bag.award(id)){const it=madeOf(id);Object.assign(out,{id,name:it.name,fine:it.rarity,lines:gearLines(it),about:it.description,wear:it.equipSlot})}
      else out.spoiled=true;
    }
    if(out.spoiled)out.back=back(job.needs);
    out.xp=xpFor(q,out.spoiled?-1:j.rarity,r);out.rose=learn(q.craft,out.xp);
    trade.changed(null,0);
    if(aloud)say(out.spoiled?'It cracks in your hands.':'Off the bench: '+out.name+'. You put it in your bag.',5);
    return out;
  }

  /* ---------- the bench's own shelf ---------- */
  function supplies(craft){
    return suppliesOf(craft).map(id=>{const g=GOODS[id],uses=Object.keys(SOURCE).filter(k=>SOURCE[k].good===id&&STUFF[k]&&CRAFTS[craft].groups.includes(STUFF[k].g)),low=Math.min(...uses.map(k=>SOURCE[k].rank));
      return {good:id,name:g.name,have:A.count(id),price:A.quote(id,here?.district).buy,kind:g.tags.includes('metal')?'metal':g.tags.includes('leather')?'leather':g.tags.includes('timber')?'timber':g.tags.includes('cloth')?'cloth':'luxury',
        rank:uses.length?low:3,use:uses.length?uses.map(k=>STUFF[k].n).filter((n,i,l)=>l.indexOf(n)===i):[],melts:Object.values(MELTS).filter(m=>m.craft===craft&&m.needs.some(n=>n.good===id)).map(m=>GOODS[m.good].say)}});
  }
  function buy(good){
    if(!here)return {ok:false,why:'away'};
    if(!here.crafts.some(c=>suppliesOf(c).includes(good)))return {ok:false,why:'none'};
    const q=A.buy(good,here.district);if(q.ok)trade.changed(null,0);
    return q;
  }
  const melts=craft=>Object.entries(MELTS).filter(([,m])=>m.craft===craft).map(([id,m])=>{const needs=needsOf(m.needs),f=fee(m.fee),bonus=bonusOf(craft);
    return {id,name:GOODS[m.good].name,gives:m.gives,needs,fee:f,total:total(f,needs),locked:m.rank>rank(craft)?m.rank:0,lockedTitle:SKILLS[craft].ranks[m.rank],have:A.count(m.good),chance:Math.max(1,Math.min(19,21-(m.dc-bonus)))/20}});
  function melt(id){
    const m=MELTS[id];if(!m||!here?.crafts.includes(m.craft))return {ok:false,why:'away'};
    if(rank(m.craft)<m.rank)return {ok:false,why:'rank'};
    const needs=needsOf(m.needs);
    // every bar has to have a place once what is carried of the ingredients has gone into the melt, or nothing is paid for
    if(A.room()+needs.reduce((n,q)=>n+q.have,0)<m.gives)return {ok:false,why:'full'};
    const why=take(fee(m.fee),needs);if(why)return {ok:false,why};
    const roll=1+Math.floor(rng()*20),good=roll===20||roll>1&&roll+bonusOf(m.craft)>=m.dc;let made=0;
    for(let i=0;i<(good?m.gives:1);i++)if(A.gift(m.good))made++;
    const rose=learn(m.craft,good?m.xp:4);trade.changed(null,0);
    return {ok:true,good,made,name:GOODS[m.good].say,roll,rose};
  }

  function update(dt,me,{busy=false,aloft=false,watching=false}={}){
    used=false;t+=dt;
    if(later&&(later.t-=dt)<=0){say(later.line,6);snd('levelUp');later=null}
    if(watching||aloft){here=null;return}
    if((look-=dt)<=0||me.press){look=0.15;here=benchAt(P,me)}
    if(here&&!busy&&me.press){used=true;asked=true}
  }
  return {
    update,view,order,mend,begin,finish,supplies,buy,melts,melt,shapes,
    bench:()=>here,ask(){const a=asked;asked=false;return a},
    // (whose prompt it is when nothing else wants the press is room.js's to say)
    get aimed(){return !!here},get used(){return used},get label(){return here?'work at '+CRAFTS[here.crafts[0]].at:''},
    get purse(){return coinWords(A.setil)},get room(){return A.room()},get working(){return working&&{act:working.act,at:t-working.from,arm:null}},
    crafts:()=>CRAFT_IDS.map(standing),standing,
  };
}
