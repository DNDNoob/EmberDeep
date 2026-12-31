// What somebody in Aritor can be asked the way to (docs/aritor.md "Asking the way"): the kinds of place, the words people use for them, and where
// each one is. Everything is read from the plan and the signs, and only what the journal's map may name is known (journal/maps/aritor-facts.js):
// nobody tells of anything hidden. Pure.
//   asksWay(text) -> does this ask the way at all        createPlaces(P) -> {find(text), want(key), menu(name,me), closest(want,x,z,n)}
//   a want: {key, a:'a barber' (what is asked for), the:"the barber's" (how it is spoken of), sites:[{x,z,name,store?,r,reach,near,rough}], one}
//     x,z: where one stands in front of it; one: there is only the one of them
import {storePlan,storeToWorld} from '../stores.js';
import {toWorld} from '../plan.js';
import {yardsOf} from '../mounts/yards.js';
import {places as mapPlaces,districtLabels,signName} from '../../journal/maps/aritor-facts.js';

const W=(re)=>new RegExp('\\b(?:'+re+')\\b','i');
// [key, what one asks for, how it is spoken of, the words for it]
const TRADES=[
  ['barber','a barber',"the barber's",'barbers?|hair ?cuts?|hair ?dresser|shave|beard trim\\w*|cut my hair'],
  ['baker','a baker',"the baker's",'bakers?|bakery|bread'],
  ['butcher','a butcher',"the butcher's",'butchers?|meat'],
  ['fish','a fishmonger',"the fishmonger's",'fish ?mongers?|fish shop'],
  ['cloth','a cloth shop','the cloth shop','cloth shop|clothes|clothing|clothier|tailors?|dress(?:es)?|cloth|dressing rooms?'],
  ['potter','a potter',"the potter's",'potters?|pottery|pots'],
  ['books','a bookbinder',"the bookbinder's",'book ?(?:binders?|shops?|sellers?|stores?)|books'],
  ['smith','a smith','the smithy','(?:black)?smiths?|smithy|forge'],
  ['lanterns','a lantern maker',"the lantern maker's",'lanterns?(?: makers?| shop)?'],
  ['apothecary','an apothecary',"the apothecary's",'apothecary|apothecaries|remed(?:y|ies)|medicines?|salves?|potions?|herbalist'],
  ['wine','a vintner',"the vintner's",'vintners?|wine(?: shop| seller)?'],
  ['jewels','a jeweler',"the jeweler's",'jewell?ers?|jewell?ry|jewels?'],
  ['armor','an armorer',"the armorer's",'armou?rers?|armou?r'],
  ['rope','a ropemaker',"the ropemaker's",'rope ?makers?|rope'],
  ['secondhand','a secondhand shop','the secondhand shop','second ?-?hand|junk|used things|odds and ends|pawn ?(?:shop|broker)'],
  ['flowers','a flower shop','the flower shop','florists?|flower ?shop|flowers'],
  ['general','a general store','the general store','general (?:store|goods|shop)|store ?keepers?|supplies|candles|lamp ?oil'],
];
const MARKETS=[
  ['food','the Food Market','hot food|food|something to eat'],['fish','the Fish Market','fish'],['veg','the Vegetable Market','vegetables?|fruits?|green ?grocers?|greens|gobum'],['cloth','the Cloth Market','cloth'],
  ['books','the Book Market','books?'],['jewels','the Jewel Market','jewel\\w*'],['arms','the Arms Market','arms|weapons?|swords?|blades?|spears?|shields?'],['tools','the Tool Market','tools?'],
  ['rope','the Rope Market','rope'],['secondhand','the Secondhand Market','second ?-?hand'],['flowers','the Flower Market','flowers?'],
];
const PAGE=8,GODS=['gado','tega','kalon','ari','vando','tomah','fraya'];
const cap=s=>s[0].toUpperCase()+s.slice(1);

// does a sentence ask the way: "where is", "how do I get to", "take me to" ...
const ASKS=/\b(where(?:['’]?s|s|(?: \w+)?(?: (?:is|are|can|could|do|would|might|am)\b)?)|how (?:do|can|could|would|might) (?:i|we|one|you) (?:get|find|go|reach)|how to (?:get|find|reach)|which way|what way|(?:the|your|my) way (?:to|from)|directions?|point (?:me|us)|looking for|look for|searching for|trying to find|(?:help|let) (?:me|us) find|find (?:me |us )?(?:a|an|the|some|my)|near(?:est|by)|closest|(?:take|lead|bring|guide|show|walk) (?:me|us)|is there (?:a|an|any|some)|are there any|do you know (?:of )?(?:a|an|any|where)|i need (?:a|an|the|to find|some))\b/i;
// and what sounds like it and is about themselves
const NOT=/\bwhere (?:do|did|are|were|have|had|does) (?:you|your|he|she|they)\b|\bwhere(?:['’]?s| is) your\b/i;
export const asksWay=text=>ASKS.test(text)&&!NOT.test(text);
// asks to be taken there
export const asksGuide=text=>/\b(?:take|lead|bring|guide|walk|show) (?:me|us)\b/i.test(text);

export function createPlaces(P){
  const wants=new Map(),rows=[];   // rows: [regular expression, key], the narrower ones first
  const add=(key,a,the,sites,re)=>{if(!sites.length)return;wants.set(key,{key,a,the,sites,one:sites.length===1});if(re)rows.push([re,key])};
  const store=s=>{const p=storePlan(s),[x,z]=storeToWorld(s,p.doorX,-p.hd-1.6);return {x,z,at:{x:s.x,z:s.z},name:signName(s.sign),store:s,r:Math.max(s.w,s.d)/2}};
  // in front of whatever has a front, a pace or two out
  const front=(p,out=2.2,o={})=>{const [x,z]=toWorld(p,0,-(p.d||0)/2-out);return {x,z,at:{x:p.x,z:p.z},name:'',r:Math.max(p.w||0,p.d||0)/2,reach:46,near:3,rough:true,...o}};
  const all=id=>P.places.filter(p=>p.id===id),civic=site=>all('civic').filter(p=>p.site===site||p.site.startsWith(site+'-'));
  const stores=P.stores||[];

  // each tavern and each family's shop by the name on its sign (before the plain words, which are often part of a name)
  for(const s of stores){const q=store(s);if(!q.name||s.kind!=='tavern'&&!s.sign?.startsWith('f.'))continue;
    const words=q.name.toLowerCase().replace(/^the /,'').split(',')[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/['’]/g,"['’]?");
    add('sign:'+s.sign,q.name,q.name.split(',')[0],[q],W(words))}
  // the gods' houses
  const temples=civic('temple').map(p=>({p,q:front(p,2.4)})),godOf=p=>P.civic?.find(b=>b.site===p.site||b.id===p.site)?.def.god||{'temple-old':'tega','temple-market':'vando','temple-noble':'gado','temple-south':'ari','temple-kalon':'kalon','temple-tomah':'tomah','temple-fraya':'fraya'}[p.site];
  for(const g of GODS){const t=temples.filter(t=>godOf(t.p)===g).map(t=>({...t.q,name:'the Temple of '+cap(g)}));
    add('temple:'+g,'the Temple of '+cap(g),'the Temple of '+cap(g),t,new RegExp('\\b(?:temple|shrine|house|church) (?:of |to |for )?'+(g==='fraya'?'fr[ae]ya':g)+'\\b|\\b'+(g==='fraya'?'fr[ae]ya':g)+"['’]?s? (?:temple|shrine)\\b",'i'))}
  add('temple','a temple','the temple',temples.map(t=>({...t.q,name:'the Temple of '+cap(godOf(t.p)||'the gods')})),W('temples?|shrines?|church|priests?|(?:somewhere|a place) to pray'));

  const latrines=civic('latrine').map(p=>front(p,1.8)),one=(site,out)=>civic(site).map(p=>front(p,out));
  add('restroom','a public restroom','the public restroom',latrines,W('rest ?rooms?|bath ?rooms?|toilets?|latrines?|priv(?:y|ies)|loo|lavator(?:y|ies)|wash ?rooms?|outhouse|somewhere to (?:go|pee|piss)|relieve myself'));
  add('post','a Dragon Post','the Dragon Post',civic('post').map(p=>front(p,2.2)),W('dragon ?(?:post|mail)|post ?office|(?<!(?:guard|lamp|bell) )post|mail|letters?|aer(?:ie|y)s?|eyr(?:ie|y)s?|scribe|(?:send|write) (?:a )?(?:message|word home)'));
  add('bathhouse','the bathhouse','the bathhouse',one('bathhouse'),W('bath ?houses?|baths?|bathe|somewhere to wash'));
  add('healer','a healer',"the healer's",one('healer'),W('healers?|doctors?|physicians?|infirmary|hospital|somebody hurt'));
  add('inn','an inn','the inn',one('inn'),W('inns?|lodgings?|(?:somewhere|a place|a bed) to sleep|room for the night'));

  // markets by what they sell, when the word market is said; and those that no shop deals in
  const market=t=>(P.markets||[]).filter(m=>m.trade===t).map(m=>({x:m.x,z:m.z,at:m,name:'',r:Math.max(m.w,m.d)/2,reach:Math.max(m.w,m.d)*0.7+14,near:Math.max(m.w,m.d)*0.32,rough:true}));
  for(const [t,name,re] of MARKETS)add('market:'+t,name,name,market(t),new RegExp('\\b(?:'+re+')s? (?:market|stalls?)\\b','i'));
  for(const [t,,,re] of TRADES){const row=TRADES.find(r=>r[0]===t);add('shop:'+t,row[1],row[2],stores.filter(s=>s.kind!=='tavern'&&s.trade===t).map(store),W(re))}
  for(const [t,,re] of MARKETS)if(['food','veg','arms','tools'].includes(t)&&wants.has('market:'+t))rows.push([W(re),'market:'+t]);
  add('tavern','a tavern','the tavern',stores.filter(s=>s.kind==='tavern').map(store),W('taverns?|pubs?|ale ?houses?|bar|ale|beer|(?:a|something to) drink'));
  add('market','a market','the market',(P.markets||[]).map(m=>({...market(m.trade).find(q=>q.at===m),name:MARKETS.find(r=>r[0]===m.trade)?.[1]||''})),W('markets?'));

  add('guard','a guardhouse','the guardhouse',P.places.filter(p=>p.id==='townmark'&&p.mark==='guardhouse').map(p=>front(p,2.6)),W('guard ?houses?|(?:city |town )?guards?|watch ?house|the watch'));
  if(P.coach?.stops)add('carriage','a carriage stop','the carriage stop',P.coach.stops.map(s=>({x:s.x,z:s.z,at:s,name:signName(s.key),r:3,reach:40,near:3,rough:true})),W('carriages?(?: stops?)?|coach(?:es)?(?: stops?)?'));
  // the village on the island's southwest cove, and what goes there and back: each has a stop at either end (village-cart.js, village-ferry.js)
  if(P.cart)add('villagecart','the bruskav cart','the bruskav cart',P.cart.stops.slice(0,3).map(s=>({x:s.x-s.tz*2.2,z:s.z+s.tx*2.2,at:s,name:'',r:3,reach:60,near:4,rough:true})),W("(?:village(?:['’]?s)?|city|bruskav) carts?|carts? (?:to|for|back to|from|that goes)|carts?"));
  if(P.cove)add('villageferry','the village ferry','the village ferry',P.cove.stages.map(S=>{const [x,z]=toWorld(S,0,-3);return {x,z,at:S,name:'',r:6,reach:320,near:8,rough:true}}),W("(?:village(?:['’]?s)?|city) (?:ferry|boat)|(?:ferry|boats?) (?:to|for|back to) (?:the )?(?:village|cove|city|aritor)"));
  if(P.country?.village){const V=P.country.village;add('village','the village','the village',[{x:V.x+4,z:V.z-6,at:V,name:'',r:60,reach:120,near:40,rough:true}],W('village|(?:southwest )?cove'))}
  if(P.solidsOf)add('stables','a mount','the stables',yardsOf(P).map(y=>({x:y.front.x,z:y.front.z,at:y,name:'',r:5,reach:60,near:4,rough:true})),W('stables?|horses?|mounts?|steeds?|donkeys?|skizats?|(?:something|anything|an animal) to ride|(?:buy|get|find) a ride'));
  {const y=P.ferry?.stops?.find(s=>!s.isle);if(y)add('ferry','the island ferry','the ferry',[{x:y.x,z:y.z,at:y,name:'',r:6,reach:320,near:8,rough:true}],W('ferr(?:y|ies)|boats? to|farm islands?'))}
  {const water=[];for(const list of P.props||[])for(const p of list||[])if(p.kind==='well'||p.kind==='fountain')water.push({x:p.x,z:p.z,at:p,name:p.kind==='well'?'the well':'the fountain',r:2,reach:30,near:2.6,rough:true});
    for(const id of ['well','fountain'])for(const p of all(id))water.push({x:p.x,z:p.z,at:p,name:'the '+id,r:4,reach:30,near:4,rough:true});add('water','water','the well',water,W('wells?|fountains?|(?:drinking )?water'))}

  // the one-of-a-kind, as the map has them
  const known=mapPlaces(P),named=n=>known.find(p=>p.name===n),mark=(key,name,the,re,o={})=>{const p=named(name);if(!p)return;const q=P.places.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<1&&q.d);
    add(key,the,the,[{...(q&&!o.mid?front(q,o.out??3):{x:p.x,z:p.z,at:p,name:'',r:p.r}),r:p.r,reach:o.reach??Math.max(50,p.r+30),near:o.near??6,rough:true}],W(re))};
  mark('square','Public Square','the Public Square','(?:public |main |town |city )?square',{mid:true,near:16});
  mark('harbor','Harbor','the harbor','harbou?r|docks?|port|quays?|ships?',{mid:true,reach:200,near:30});
  mark('palace','The Palace','the palace','palace|king|castle',{reach:140,near:20,out:36});
  mark('library','Library of Aritor','the library','library',{reach:80});
  {const p=all('barbitseum')[0];if(p){const [x,z]=toWorld(p,0,-(p.r||90)-7);add('barbitseum','the Barbitseum','the Barbitseum',[{x,z,at:p,name:'',r:p.r||90,reach:80,near:8,rough:true}],W('barbitseum|arena|kirodon|games|bouts?|the fights?'))}}
  mark('tega','Tega School','the Tega School','tega(?: school)?|fighting school');
  mark('kalonschool','Kalon School','the Kalon School','kalon school');mark('tomahschool','Tomah School','the Tomah School','tomah school');mark('frayaschool','Fraya School','the Fraya School','fr[ae]ya school');
  mark('playhouse','Playhouse','the playhouse','play ?house|theat(?:er|re)|a play');
  mark('gate','West Gate','the West Gate','(?:west |city )?gate|the way out',{near:12,mid:true});
  mark('barracks','Barracks','the barracks','barracks');mark('dungeon','Dungeon','the dungeon','dungeon|jail|prison|cells');
  mark('mint','Mint','the mint','mint');mark('customs','Customs House','the Customs House','customs(?: house)?');mark('embassy','Embassy','the embassy','embassy');
  mark('granary','Grain Stores','the grain stores','grain(?: stores?)?|granary');mark('cemetery','Cemetery','the cemetery','cemetery|graves?|graveyard|burial ground');
  mark('scholars','Scholars Guild','the Scholars Guild',"scholars['’]? guild|scholars?");mark('smiths','Smithing Guild','the Smithing Guild',"smith(?:s|ing)?['’]? guild");
  mark('sercie','Sercie Tower','Sercie Tower','sercies?(?: tower)?|stone wielders?',{reach:220,near:30});
  mark('slavemarket','Slave Market','the slave market','slave market');mark('slavequarters','Slave Quarters','the slave quarters','slave quarters');
  // the narrower names go ahead of the plain words they contain ("slave market", "Kalon School")
  rows.sort((a,b)=>rank(a[1])-rank(b[1]));
  function rank(k){return k.startsWith('sign:')?0:/^village(?:cart|ferry)$/.test(k)?1:k.startsWith('temple:')?1:/school$|^slave|^smiths$|^scholars$|^customs$|^ferry$|^carriage$/.test(k)?2:k.startsWith('market:')?3:k==='restroom'||k==='bathhouse'||k==='post'?4:k==='water'||k==='market'||k==='guard'?8:5}

  let quarters=null;
  // the quarters by name: their middle
  const quarter=text=>{
    quarters??=(P.lots?districtLabels(P):[]).map(d=>({key:'quarter:'+d.name,a:/^(Old|South)/.test(d.name)?d.name:'the '+d.name,the:/^(Old|South)/.test(d.name)?d.name:'the '+d.name,one:true,re:W(d.name.toLowerCase().replace("'","['’]?")),sites:[{x:d.x,z:d.z,at:d,name:'',r:160,reach:120,near:30,rough:true}]}));
    return quarters.find(q=>q.re.test(text)&&!/^(Harbor)$/.test(q.key.slice(8)))||null;
  };
  const want=key=>wants.get(key)||(key.startsWith('quarter:')?(quarter(key.slice(8))):null)||null;

  return {
    want,
    find(text){const t=String(text||'').toLowerCase();const q=quarter(t);for(const [re,key] of rows)if(re.test(t)){if(q&&rank(key)>=5)return q;return wants.get(key)}return q},
    // the nearest few as the dragon flies; which of them is nearest on foot the streets decide (ways.js)
    closest(w,x,z,n=3){const L=w.sites.map(q=>[Math.hypot(q.x-x,q.z-z),q]).sort((a,b)=>a[0]-b[0]),far=(L[0]?.[0]||0)*1.7+60;return L.filter(q=>q[0]<=far).slice(0,n).map(q=>q[1])},
    // the pages of "Where can I find…?" in the talk list: [{key,label}]; a key that starts with '>' opens another page (menu(key.slice(1)))
    // me: where one asks. In the village on the island its own come first, and the general store, which the city has none of, is only named there
    menu(page='',me=null){
      const village=!!me&&P.districtAt?.(me.x,me.z)==='village';
      const [name,from=0]=page.split('@');
      const go=(key,label)=>want(key)&&{key,label:label||cap(want(key).a)};
      const L=(village&&!name?[go('villagecart'),go('villageferry'),{key:'>city',label:'Somewhere in the city…'},...['tavern','shop:general','shop:baker','shop:fish','shop:rope','water'].map(k=>go(k))]
        :name==='temple'?[go('temple','The nearest temple'),...GODS.map(g=>go('temple:'+g,'The Temple of '+cap(g)))]
        :name==='shop'?TRADES.filter(t=>t[0]!=='barber'&&t[0]!=='general').map(t=>go('shop:'+t[0]))
        :name==='market'?[...MARKETS].map(t=>go('market:'+t[0]))
        :name==='more'?['post','bathhouse','inn','guard','stables','carriage','ferry','village','villagecart','villageferry','water','square','harbor','palace','library','barbitseum','tega','playhouse','gate'].map(k=>go(k))
        :[go('shop:barber'),go('restroom'),go('tavern'),go('healer'),{key:'>temple',label:'A temple…'},{key:'>shop',label:'A shop…'},{key:'>market',label:'A market…'},{key:'>more',label:'Somewhere else…'}]).filter(Boolean);
      // eight at a time, so that a number key picks any of them
      return L.length<=PAGE?L:[...L.slice(+from,+from+PAGE-1),+from+PAGE-1<L.length?{key:'>'+name+'@'+(+from+PAGE-1),label:'More…'}:{key:'>'+name,label:'Back to the first…'}];
    },
  };
}
