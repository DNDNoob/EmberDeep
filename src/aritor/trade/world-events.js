// What happens in the world that the market feels, and the calendar that picks it (docs/aritor-trade.md "World events"). Pure.
// supply and demand: by good id or tag, multiplied together. An event is talk of it (lead: demand moves a little), the thing itself (on: ramps
// in and out) and its end (over: fading). The calendar is drawn from the salt in windows of days, so any day can be asked for by itself.
import {GOODS} from './goods.js';
import {hash2,hashStr} from '../../lib/rng.js';
import {dateOf,SMALL_YEAR} from '../agravosk-system.js';

// every war: arms, iron, hides and medicine dearer, fine things weaker
const WAR={arms:1.34,metal:1.12,leather:1.15,medicine:1.28,skotter_milk:1.22,luxury:0.86,flowers:0.82};
const W=(id,name,cause,supply,talk,demand)=>({id,kind:'war',name,cause,tone:-1,weight:1,days:[24,48],lead:[5,9],supply,demand:{...WAR,...demand},talk});
const E=(id,kind,name,cause,tone,more,supply,demand,talk)=>({id,kind,name,cause,tone,weight:1,days:[12,24],lead:[3,7],supply,demand,talk,...more});
const T=(lead,on,over)=>({lead:lead.split('|'),on:on.split('|'),over:over.split('|')});

export const EVENTS=[
  W('war_reshav','War in the Reshav','the war in the Reshav',{reshav:0.62},T(
    'The desert tribes are gathering out in the Reshav, they say.|A rider says the Reshav tribes are sharpening spears.',
    'The tribes are raiding the Reshav road. Nothing gets through whole.|Another caravan burned in the Reshav. Iron will cost you.',
    'The Reshav raiders have drawn off. The caravans are forming again.|Quiet in the Reshav at last. Give the road a week.')),
  W('war_maja','Rising in the Maja Mountains','the rising in the Maja',{maja:0.55,shoda_wool:0.9},T(
    'There is ugly talk coming down from the Maja Mountains.|The hill folk in the Maja have stopped coming to trade.',
    'The Maja is up in arms. No wool or cheese is coming down.|Soldiers are marching to the Maja to put down the rising.',
    'The rising in the Maja is put down. The herders are creeping back.|They say the Maja passes are open again.')),
  W('war_north','War on the northern front','the fighting in the north',{woods:0.72,attaria:0.86},T(
    'Scouts have seen giants moving near the northern front.|The wild tribes are lighting fires all along the north.',
    'Giants and wild tribes are at the northern front. They want smiths.|Every cart north is full of spears. The front is hard pressed.',
    'The northern front has held. The carts are coming home.|The giants have gone back into the north, for now.')),
  W('war_nefar','Quarrel at sea with Nefar','the quarrel with Nefar',{nefar:0.45,nandoora:0.86},T(
    'Sailors say Nefar is stopping our ships and looking in the holds.|Harsh words with Nefar over the sea lanes, I hear.',
    'It is fighting at sea with Nefar. No frolt is coming in.|The fleet is out against Nefar, and half the trade with it.',
    'The quarrel with Nefar is patched up. Ships are sailing again.|Nefar has made terms. There will be frolt on the stalls soon.')),
  W('war_snake','Snake Sea crossings closed','the closed Snake Sea',{nandoora:0.45},T(
    'Nandoora is muttering about shutting the Snake Sea crossings.|The ferrymen say Nandoora is turning some boats back.',
    'Nandoora has closed the Snake Sea. No silk, no tea.|Nothing crosses the Snake Sea. Hold on to your paper.',
    'Nandoora is letting boats across the Snake Sea again.|The crossings are open. The silk barges are loading.'),{nandoora:1.1}),

  E('rich_harvest','harvest','Rich harvest in Attaria','a rich harvest',1,{season:'summer'},{wheat:1.3,bread:1.18,chedam:1.15,ski:1.15,tapas:1.12},{},T(
    'The fields in Attaria look heavy this season.|Farmers from Attaria are smiling, for once.',
    'Attaria is sending more grain than the barns can hold.|Wagon after wagon from Attaria. Bread should be cheap.',
    'The last of the big Attarian harvest is in the barns.|The wagons from Attaria are thinning out again.')),
  E('poor_harvest','harvest','Poor harvest in Attaria','a poor harvest',-1,{yields:'rich_harvest'},{wheat:0.7,bread:0.85,chedam:0.82,tapas:0.85,candles:0.92},{wheat:1.08},T(
    'The grain in Attaria is coming up thin, I hear.|My cousin in Attaria says the ears are half empty.',
    'A poor harvest in Attaria. The bakers are counting sacks.|There is hardly any wheat on the Attaria road.',
    'Grain is starting to come from Attaria again.|The bakers are breathing easier about their flour.')),
  E('ordus_blight','harvest','Blight on the ordus','the ordus blight',-1,{},{isles:0.65},{},T(
    'Black spots on the ordus leaves, out on the farm islands.|There is a sickness starting on one of the farm islands.',
    'Blight on the farm islands. The ordus is rotting on the stalk.|They are burning sick stalks out on the farm islands.',
    'The ordus blight is burning itself out.|Green shoots on the farm islands again.')),
  E('gobum_glut','harvest','Gobum glut','a gobum glut',1,{season:'summer'},{gobum:1.45,wine:1.15},{},T(
    'The gobum trees are bent right over.|It will be a fat year for gobum, you watch.',
    'So much gobum fruit they are nearly giving it away.|Boats from the orchards are riding low with gobum. Eat up.',
    'The great gobum picking is about done.|No more heaps of gobum at the quay.')),
  E('canal_lock','road','Broken canal lock','a broken canal lock',-1,{days:[6,14],lead:[1,2]},{isles:0.82,orchard:0.82,woods:0.75,clay:0.75,maradell:0.8},{},T(
    'That old canal lock is groaning something awful.|The lock keeper says the great gate is cracked.',
    'A canal lock has broken. Barges are stuck in a line.|Nothing is moving on the canal until that lock is mended.',
    'The lock is mended. The barges are moving again.|They have the canal open. Took them long enough.')),
  E('herd_sickness','luck','Sickness in the bruskav','sickness in the bruskav herds',-1,{},{bruskav:0.65,hides:0.7,candles:0.9},{medicine:1.15},T(
    'A few bruskav in Spadilla are off their feed.|Drovers say there is a cough going round the herds.',
    'The bruskav herds are sick. Beef is scarce.|They are turning bruskav back at the gate. Sickness.',
    'The bruskav are mending, the drovers say.|Healthy herds on the road again.')),
  E('jecooth_run','luck','A great run of jecooth','a run of jecooth',1,{days:[8,16],lead:[1,3]},{jecooth:1.55,smoked_jecooth:1.25,stew:1.3,lamp_oil:1.15},{},T(
    'The fishers say the jecooth are rising early.|Silver shapes all over the deep water, a fisher told me.',
    'The nets are bursting with jecooth. Have some stew.|Never seen so many jecooth on the quay.',
    'The jecooth run is thinning out.|The great run is over. Back to mending nets.')),
  E('empty_nets','luck','Thin catch on the lake','the thin catch',-1,{yields:'jecooth_run'},{jecooth:0.65,smoked_jecooth:0.8,stew:0.78,lamp_oil:0.85},{},T(
    'The nets came up light twice this week.|Old fishers say the jecooth have gone deep.',
    'Hardly a jecooth in the lake. The fishers are fretting.|Thin catches day after day.',
    'The jecooth are coming back to the shallows.|A decent haul this morning, at last.')),
  E('caravan','road','Caravan from the Reshav','the Reshav caravan',1,{days:[6,14]},{reshav:1.4},{},T(
    'A great caravan is said to be crossing the Reshav.|Word is a long caravan was seen two wells out.',
    'The Reshav caravan is in. Faddras and copper by the cartload.|Have you seen the caravan? Codov and metal for days.',
    'The caravan is packing up to go back.|Most of the caravan goods are sold off now.')),
  E('spice_fleet','road','Fleet in from Nandoora','the Nandooran fleet',1,{days:[6,14]},{nandoora:1.4},{},T(
    'Sails from Nandoora have been sighted, they say.|The harbor is clearing berths for Nandooran ships.',
    'The Nandooran fleet is in. Silk and tea on every stall.|Paper, silk, tea: the harbor is stacked with it.',
    'The Nandooran ships are sailing home.|The last bales from Nandoora are going fast.')),
  E('timber_late','road','Timber barges late','the late timber barges',-1,{},{woods:0.62},{},T(
    'The timber barges are a day overdue.|No word from the woodcutters out west.',
    'Still no timber barges. The shipwrights are idle.|Planks are like treasure with the barges late.',
    'The timber barges have tied up at last.|Fresh logs on the slips again.')),
  E('broken_bridge','road','Broken Spadilla bridge','the broken bridge to Spadilla',-1,{days:[8,18],lead:[1,3]},{spadilla:0.72},{},T(
    'The bridge on the Spadilla road is sagging.|Carters are grumbling about the old Spadilla bridge.',
    'The Spadilla bridge gave way. Carts are going the long way.|With that bridge down, little gets through from Spadilla.',
    'They have mended the Spadilla bridge.|Carts from Spadilla are rolling in again.')),
  E('barbitseum_games','feast','Games at the Barbitseum','the games',1,{days:[6,12]},{},{skotter_milk:1.4,arms:1.12,drink:1.2,salve:1.25,skideram_pie:1.25,padorak_cake:1.2,leather:1.1},T(
    'The criers say there will be games at the Barbitseum.|The fighters are training hard. Games soon.',
    'Games at the Barbitseum! The whole city is drinking.|I hear the roar from the Barbitseum from here.',
    'The games are done. The Barbitseum is swept out.|Well, that was a show. Now back to work.')),
  E('weddings','feast','Wedding season','the noble weddings',1,{days:[14,26]},{},{silk:1.35,garland:1.55,gaton:1.3,wine:1.25,frolt:1.25,wiver:1.2,gadinium:1.15,codov:1.2},T(
    'Two great houses have announced weddings.|The tailors say the nobles are all getting betrothed.',
    'It is wedding after wedding on the hill. Not a garland to spare.|Every noble house is marrying someone off.',
    'The last of the wedding feasts has been cleared away.|The weddings are over, thank goodness.')),
  E('lantern_feast','feast','Feast of Lanterns','the lantern feast',1,{days:[5,9]},{},{light:1.4,drink:1.15,stew:1.2,padorak_cake:1.3,tapas:1.2,flowers:1.15},T(
    'Folk are trimming wicks for the lantern feast.|The lantern feast is coming. Buy your oil early.',
    'The lantern feast! Every window is lit.|Lanterns on every bridge tonight.',
    'The feast lanterns are coming down.|Burnt wicks everywhere. Good feast, though.')),
  E('college_terms','feast','College terms begin','the new college term',0,{days:[10,18]},{},{paper:1.45,candles:1.2,lamp_oil:1.12,beer:1.15},T(
    'The students are drifting back to the college.|New term soon. The stationers are stocking up.',
    'Term has begun. You cannot buy a ream of paper.|Students everywhere, all wanting books.',
    'The students have their books. The rush is over.|The college has settled down to its studies.')),
  E('gadoscope_craze','craze','Gadoscope craze','the gadoscope craze',0,{days:[14,28],weight:0.8},{},{gadinium:1.4,copper:1.2,bowls:1.05},T(
    'Some scholar built a new gadoscope and everyone is talking.|I hear the nobles want gadoscopes now.',
    'Everyone with money wants a gadoscope. Gadinium is flying.|Gadoscope mad, this city. Looking at the sky all night.',
    'The gadoscope craze is wearing off.|Half those gadoscopes will be gathering dust now.')),
  E('silk_fashion','craze','A fashion for silk','the silk fashion',0,{days:[14,28]},{},{silk:1.4,shoagt_wool:0.9,coat:0.92},T(
    'Someone on the hill wore Nandooran silk, and now they all look.|Silk is getting talked about up on the hill.',
    'You are nobody this month without Nandooran silk.|Silk sashes everywhere you look.',
    'The silk fashion is fading. Wool will do again.|Nobody is fussing over silk any more.')),
  E('forge_fire','luck',"Fire in the Smiths' Quarter",'the forge fire',-1,{days:[6,14],lead:[1,1]},{tool:0.65,nails:0.8,arms:0.8},{timber:1.3,nails:1.2},T(
    "Smoke over the Smiths' Quarter this morning.|A forge chimney caught last night. They got it out, just.",
    "Fire took half a row of forges in the Smiths' Quarter.|The smiths are working out of the ashes. Tools are short.",
    "The burnt forges are roofed again.|Hammers ringing as usual in the Smiths' Quarter.")),
  E('fever','luck','Fever in the Lower Quarter','the fever',-1,{},{},{medicine:1.45,froughter_leaf:1.2,skotter_milk:1.15,tea:1.15},T(
    'There are a few fevers down in the Lower Quarter.|The apothecaries say people are buying tinctures.',
    'Fever is going round. The apothecaries are cleaned out.|Half my street is down with the fever.',
    'The fever is passing, thank Gado.|Fewer sick this week.')),
  E('cold_snap','luck','Cold snap','the cold snap',-1,{days:[7,15],lead:[1,3],season:'winter'},{ordus:0.8,gaton:0.75},{cloth:1.25,light:1.2,stew:1.3,timber:1.25,tea:1.15,cider:0.85},T(
    'There is a bite in the air. Get your wool out.|The old ones say a cold snap is coming.',
    'Bitter cold. Everyone wants a coat and a hot bowl.|Frost on the fountains. Never felt it so cold.',
    'The cold snap has broken.|Warmer today. You can feel your fingers.')),
  E('eclipse','feast','The eclipse','the eclipse',0,{fixed:true},{},{light:1.4,candles:1.15,garland:1.2},T(
    'The eclipse is near. Folk are laying in lantern oil.|Kalon is closing on Gado. Have you got your lanterns?',
    'Eclipse days. Every lantern in the city is wanted.|Keep a light by you while Kalon takes Gado.',
    'Gado is clear of Kalon. Put the lanterns away.|The eclipse has passed for this month.')),
];

export const WARS=EVENTS.filter(e=>e.kind==='war');
const OTHERS=EVENTS.filter(e=>e.kind!=='war'&&!e.fixed);
const ECLIPSE=EVENTS.find(e=>e.fixed);
// the windows: a thing of weight 1 comes about once in WINDOW days; a war most of the time once in WAR_WINDOW
const WINDOW=220,WAR_WINDOW=132,WAR_ODDS=0.9,OVER=[4,8];

const span=(r,[a,b])=>a+Math.floor(r*(b-a+1));
// the occurrence of one series in its window k: {def,k,from (talk begins),start,end (the thing itself, inclusive),last (over ends)} or null
function occurrence(seed,series,W,k,pick,odds,shift=0){
  const R=i=>hash2(k,i,seed^series);
  if(R(0)>=odds)return null;
  const def=pick(R(1)),days=span(R(2),def.days),lead=span(R(3),def.lead),over=span(R(4),OVER),total=lead+days+over;
  // inside its own window, so it never runs into the next one
  let from=k*W+Math.floor(R(5)*(W-total+1));
  // a season's thing is moved to the nearest such season in the window, or left out
  if(def.season){
    const want=def.season==='summer'?1:-1,fits=f=>warmth(f-shift+lead+days/2)*want>0.3;
    let f=null;
    for(let i=0;i<SMALL_YEAR&&f===null;i+=4){const x=k*W+(from-k*W+i)%(W-total+1);if(fits(x))f=x}
    if(f===null)return null;
    from=f;
  }
  return {def,n:k,from,start:from+lead,end:from+lead+days-1,last:from+total-1};
}
// -1 mid-winter .. 1 mid-summer, smooth: Kalon stands before Gado in the middle of each winter month
const MIDWINTER=49.5;
export const warmth=day=>-Math.cos(Math.PI*2*(day-MIDWINTER)/SMALL_YEAR);

// one series' occurrence in the window that holds a day, in days of the calendar. Each series has its own offset, so their windows do not
// turn over together
function seriesAt(seed,def,day){
  const i=OTHERS.indexOf(def),W=Math.round(WINDOW/def.weight),shift=Math.floor(hash2(i,99,seed)*W);
  const o=occurrence(seed,(i+1)*104729,W,Math.floor((day+shift)/W),()=>def,0.94,shift);
  return o&&{...o,from:o.from-shift,start:o.start-shift,end:o.end-shift,last:o.last-shift};
}
// opposite things never go on at once: one that yields is left out if any occurrence of the other shares a day with it, talk and all.
// (An occurrence is far shorter than a window, so the two ends of the span find every one that could.)
const crowded=(seed,other,o)=>[o.from,o.last].some(d=>{const q=seriesAt(seed,other,d);return !!q&&q.from<=o.last&&q.last>=o.from});

// the eclipse keeps the calendar: the 12th to the 18th of every winter month, talked of from the 8th
function eclipseOn(day){
  const d=dateOf(day);if(!d.winter||d.day<8||d.day>21)return null;
  const first=day-d.day+1;
  return {def:ECLIPSE,n:first,from:first+7,start:first+11,end:first+17,last:first+20};
}

function record(salt,o,day){
  const {def}=o,part=day<o.start?'lead':day<=o.end?'on':'over';
  const strength=part==='lead'?0.35:part==='on'?Math.min(1,(day-o.start+1)/3,(o.end-day+2)/3):0.5*(o.last-day+1)/(o.last-o.end);
  const lines=def.talk[part];
  return {key:`${salt}:${def.id}:${o.n}:${part}`,id:def.id,kind:def.kind,name:def.name,part,strength,start:o.start,end:o.end,
    text:lines[hashStr(`${salt}|${def.id}|${o.n}|${part}`)%lines.length]};
}

export function worldEvents(salt,day){
  day=Math.floor(day);
  const seed=hashStr('aritor-events|'+salt),out=[];
  const add=o=>{if(o&&day>=o.from&&day<=o.last)out.push(record(salt,o,day))};
  add(occurrence(seed,7919,WAR_WINDOW,Math.floor(day/WAR_WINDOW),r=>WARS[Math.floor(r*WARS.length)],WAR_ODDS));
  for(const def of OTHERS){
    const o=seriesAt(seed,def,day);
    if(o&&!(def.yields&&crowded(seed,eventDef(def.yields),o)))add(o);
  }
  add(eclipseOn(day));
  return out;
}

const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const byId=new Map(EVENTS.map(e=>[e.id,e]));
export const eventDef=id=>byId.get(id);
const match=(table,id,tags)=>{let f=own(table,id)?table[id]:1;for(const t of tags)if(own(table,t))f*=table[t];return f};
// what the active events do to one good: {supply,demand} multipliers
export function eventFactors(active,goodId){
  let supply=1,demand=1;
  const g=own(GOODS,goodId)?GOODS[goodId]:null;
  if(g)for(const a of active){
    const def=byId.get(a.id);if(!def)continue;
    if(a.part!=='lead')supply*=match(def.supply,goodId,g.tags)**a.strength;
    demand*=match(def.demand,goodId,g.tags)**a.strength;
  }
  return {supply,demand};
}
