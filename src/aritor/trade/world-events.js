// What happens in the world that the market feels, and the calendar that picks it (docs/aritor-trade.md "World events"). Pure.
// supply and demand: by good id or tag, multiplied together. An event is talk of it (lead: demand moves a little), the thing itself (on: ramps
// in and out) and its end (over: fading). The calendar is drawn from the salt in windows of days, so any day can be asked for by itself.
import {GOODS} from './goods.js';
import {REGIONS} from './regions.js';
import {hash2,hashStr} from '../../lib/rng.js';
import {dateOf,SMALL_YEAR} from '../agravosk-system.js';

// regions: what an event does to a place (regions.js): {id:{output:{good|tag:factor,all},road}}. output is what it grows, mines or makes, felt
// in the city only once it has travelled; road is how much of what is sent gets through, felt at once. A good takes its own factor, else its
// tags' factors, else `all`. supply is only for what the city and the lake do themselves. short: the cause, for the shipments board.
// every war: arms, iron, hides and medicine dearer, fine things weaker
const WAR={arms:1.34,metal:1.12,leather:1.15,medicine:1.28,skotter_milk:1.22,luxury:0.86,flowers:0.82};
const W=(id,name,cause,regions,talk,demand,short='war')=>({id,kind:'war',name,cause,short,tone:-1,weight:1,days:[24,48],lead:[5,9],supply:{},regions,demand:{...WAR,...demand},talk});
const E=(id,kind,name,cause,short,tone,more,supply,demand,talk)=>({id,kind,name,cause,short,tone,weight:1,days:[12,24],lead:[3,7],supply,regions:{},demand,talk,...more});
// hunger: the place's food fails and its people make and send less of everything else; the city buys up grain to send relief (`relief`: what
// to blame for the price of grain that never came from there)
const F=(id,name,cause,region,talk,more={},grain=1.1,hit={food:0.35,all:0.75},road=1)=>({id,kind:'famine',name,cause,short:'famine',tone:-1,weight:1,
  days:[24,44],lead:[8,14],supply:{},regions:{[region]:{output:hit,road}},relief:'the grain going to '+REGIONS[region].from,demand:{wheat:grain,chedam:grain},talk,...more});
const T=(lead,on,over)=>({lead:lead.split('|'),on:on.split('|'),over:over.split('|')});

export const EVENTS=[
  W('war_reshav','War in the Reshav','the war in the Reshav',{reshav:{output:{metal:0.7,all:0.9},road:0.55}},T(
    'The desert tribes are gathering out in the Reshav, they say.|A rider says the Reshav tribes are sharpening spears.|Traders from the Reshav are packing their tents in a hurry.',
    'The tribes are raiding the Reshav road. Nothing gets through whole.|Another caravan burned in the Reshav. Iron will cost you.|No caravan leaves the Reshav without guards, and few leave.',
    'The Reshav raiders have drawn off. The caravans are forming again.|Quiet in the Reshav at last. Give the road a week.|The desert road is open again, though folk still look over it.')),
  W('war_maja','Rising in the Maja Mountains','the rising in the Maja',{maja:{output:{all:0.75},road:0.6}},T(
    'There is ugly talk coming down from the Maja Mountains.|The hill folk in the Maja have stopped coming to trade.|The wool men say the Maja folk are sharpening more than shears.',
    'The Maja is up in arms. No wool or cheese is coming down.|Soldiers are marching to the Maja to put down the rising.|Nothing but bad news comes down from the Maja this week.',
    'The rising in the Maja is put down. The herders are creeping back.|They say the Maja passes are open again.|The Maja herders are bringing their flocks down again.')),
  W('war_north','War on the northern front','the fighting in the north',{north:{output:{all:0.6},road:0.55},attaria:{road:0.9},woods:{road:0.85}},T(
    'Scouts have seen giants moving near the northern front.|The wild tribes are lighting fires all along the north.|The smiths say the north is ordering spears by the hundred.',
    'Giants and wild tribes are at the northern front. They want smiths.|Every cart north is full of spears. The front is hard pressed.|The north road is all soldiers, and no room for carts.',
    'The northern front has held. The carts are coming home.|The giants have gone back into the north, for now.|Fewer spears going north now. A good sign.')),
  W('war_nefar','Quarrel at sea with Nefar','the quarrel with Nefar',{nefar:{road:0.45},nandoora:{road:0.86}},T(
    'Sailors say Nefar is stopping our ships and looking in the holds.|Harsh words with Nefar over the sea lanes, I hear.|A captain swears Nefar ships are shadowing ours.',
    'It is fighting at sea with Nefar. No frolt is coming in.|The fleet is out against Nefar, and half the trade with it.|Ships wait in the harbor rather than meet Nefar at sea.',
    'The quarrel with Nefar is patched up. Ships are sailing again.|Nefar has made terms. There will be frolt on the stalls soon.|Nefar flags are back in the harbor, all smiles.')),
  W('war_snake','Snake Sea crossings closed','the closed Snake Sea',{nandoora:{road:0.45}},T(
    'Nandoora is muttering about shutting the Snake Sea crossings.|The ferrymen say Nandoora is turning some boats back.|A boatman says the Snake Sea crossings may close soon.',
    'Nandoora has closed the Snake Sea. No silk, no tea.|Nothing crosses the Snake Sea. Hold on to your paper.|Bales for Aritor sit waiting on the far side of the Snake Sea.',
    'Nandoora is letting boats across the Snake Sea again.|The crossings are open. The silk barges are loading.|Boats are crossing the Snake Sea in a long line again.'),{nandoora:1.1},'closed sea'),
  W('war_plains','Raiders on the Eastern Plains','the raids on the plains',{plains:{output:{all:0.75},road:0.55}},T(
    'Herdsmen say strange riders are watching the Eastern Plains.|There is talk of raiders gathering out on the plains.|A drover sold half a herd early. The plains make him nervous.',
    'Raiders are loose on the Eastern Plains, driving off the herds.|No drover will cross the plains while the raiders are about.|The plains are not safe, and the herdsmen are staying away.',
    'The raiders are gone from the plains. Drovers are setting out.|Quiet on the plains again. The herds are on the move.|Drovers are trusting the plains road again.'),{},'raiders'),
  W('war_pirates','Pirates on the Maradell run','the pirates off Maradell',{maradell:{road:0.45}},T(
    'Sailors talk of strange sails off the coast of Maradell.|A ship from Maradell came in saying it was followed.|The harbor watch is counting strange masts off Maradell.',
    'Pirates are taking ships on the run from Maradell.|Half the Maradell ships are hiding in port from pirates.|Another Maradell ship is late, and folk fear the worst.',
    'The pirates have been driven off. Maradell ships are sailing.|The sea road to Maradell is safe again, they say.|No pirate sail seen off Maradell for days.'),{},'pirates'),

  F('famine_attaria','Famine in Attaria','the famine in Attaria','attaria',T(
    'The fields in Attaria have failed, and people are eating seed.|Families from Attaria are at the gates, asking for bread.|Attarian farmers are selling their carts to buy food.',
    'Attaria is starving. What little grain there is stays there.|Spare what you can. They are going hungry in Attaria.|The roads from Attaria carry people now, not grain.',
    'The worst is past in Attaria. They are sowing again.|A few carts are coming from Attaria. People are eating there.|There are green shoots in Attaria again.'),{},1.2),
  F('famine_spadilla','Famine in Spadilla','the famine in Spadilla','spadilla',T(
    'The springs in Spadilla are running low. It worries people.|Drovers say the grass is gone round the Spadilla springs.|Spadilla herdsmen are driving their animals a long way to drink.',
    'The springs have run dry in Spadilla, and people are hungry.|It is famine in Spadilla. The herds are thin and so are they.|Spadilla is parched, and little leaves it.',
    'Water is rising in the Spadilla springs again.|Spadilla is getting back on its feet, slowly.|The Spadilla springs are filling, drovers say.'),{},1.2),
  F('famine_maja','Hard winter in the Maja','the hard winter in the Maja','maja',T(
    'Snow has come early to the Maja. The herders are fretting.|They say the Maja folk have not stored enough for winter.|A shepherd says the Maja barns are half bare.',
    'The Maja is snowed in and hungry. Spare them a thought.|Flocks are dying in the Maja snow, and folk are going short.|The Maja is living on what little it put by.',
    'The thaw has reached the Maja. Food is getting up to them.|The Maja passes are clearing. They came through it.|Smoke rises from the Maja villages again, and supper with it.'),{season:'winter'}),
  F('famine_reshav','Famine in the Reshav','the dry wells in the Reshav','reshav',T(
    'The wells are low in the Reshav. The tribes are worried.|A trader says the desert herds have little to drink.|Desert riders are asking where else there is water.',
    'The Reshav wells are failing, and the codov are dying.|The desert people are going hungry. Few caravans can set out.|Dry wells across the Reshav. The herds cannot walk far.',
    'Water is back in some of the Reshav wells.|The desert tribes are rebuilding their herds.|The Reshav caravans are watering again at the old wells.'),{},1.1,{codov:0.35,scales:0.6,food:0.35,all:0.75}),
  F('famine_maradell','Padorak blight in Maradell','the blight in Maradell','maradell',T(
    'Sailors say a rot has got into the Maradell padorak.|There is sickness on the padorak trees over in Maradell.|A sailor showed me a padorak leaf from Maradell, all spotted.',
    'Maradell has lost its padorak, and people there are hungry.|The blight has taken everything in Maradell. Send what you can.|Maradell ships come in light and leave loaded with grain.',
    'New shoots in Maradell. They will have a crop again.|Maradell is mending. A ship or two is loading there.|Maradell padorak may be back before long.'),{},1.1,{food:0.35,cider:0.35,all:0.75}),
  F('famine_nandoora','Hunger in Nandoora','the hunger in Nandoora','nandoora',T(
    'Nandooran ships are asking after grain. That is not like them.|I hear the crops are failing across the Snake Sea.|Word from across the Snake Sea is of thin fields.',
    'Nandoora is hungry. Their ships buy grain and bring little.|There is famine in Nandoora. They are buying all the wheat.|Nandoorans are selling fine things cheap to buy food.',
    'Nandoora has had a harvest at last.|The Nandoorans are sending goods again, not only asking.|Nandoora is eating well again, the ferrymen say.'),{},1.2,{all:0.75},0.7),
  F('famine_plains','Famine on the Eastern Plains','the famine on the plains','plains',T(
    'The herdsmen say the grass is failing on the Eastern Plains.|Thin herds are coming off the plains, I hear.|A herdsman says the streams are low out on the plains.',
    'Herds are dying on the Eastern Plains, and people with them.|The plains folk are starving. They have little left to trade.|The plains are brown, and the herds are thinner every week.',
    'The grass is coming back on the plains.|The herdsmen are holding on. The herds will grow again.|Rope and hides are trickling in from the plains again.'),{},1.1,{leather:0.5,cloth:0.55,all:0.75}),

  E('rich_harvest','harvest','Rich harvest in Attaria','a rich harvest','rich harvest',1,{season:'summer',yields:'famine_attaria',
    regions:{attaria:{output:{wheat:1.35,chedam:1.2,ski:1.2,deram:1.2}}}},{},{},T(
    'The fields in Attaria look heavy this season.|Farmers from Attaria are smiling, for once.',
    'Attaria is sending more grain than the barns can hold.|Wagon after wagon from Attaria. Bread should be cheap.',
    'The last of the big Attarian harvest is in the barns.|The wagons from Attaria are thinning out again.')),
  E('poor_harvest','harvest','Poor harvest in Attaria','a poor harvest','poor harvest',-1,{yields:'rich_harvest',
    regions:{attaria:{output:{wheat:0.65,chedam:0.75,ski:0.85,deram:0.85}}}},{},{wheat:1.08},T(
    'The grain in Attaria is coming up thin, I hear.|My cousin in Attaria says the ears are half empty.',
    'A poor harvest in Attaria. The bakers are counting sacks.|There is hardly any wheat on the Attaria road.',
    'Grain is starting to come from Attaria again.|The bakers are breathing easier about their flour.')),
  E('ordus_blight','harvest','Blight on the ordus','the ordus blight','blight',-1,{regions:{lake:{output:{ordus:0.65,gaton:0.65}}}},{},{},T(
    'Black spots on the ordus leaves, out on the farm islands.|There is a sickness starting on one of the farm islands.',
    'Blight on the farm islands. The ordus is rotting on the stalk.|They are burning sick stalks out on the farm islands.',
    'The ordus blight is burning itself out.|Green shoots on the farm islands again.')),
  E('gobum_glut','harvest','Gobum glut','a gobum glut','glut',1,{season:'summer',regions:{kosha:{output:{gobum:1.45}}}},{},{},T(
    'The gobum trees are bent right over.|It will be a fat year for gobum, you watch.',
    'So much gobum fruit they are nearly giving it away.|Boats from the orchards are riding low with gobum. Eat up.',
    'The great gobum picking is about done.|No more heaps of gobum at the quay.')),
  E('canal_lock','road','Broken canal lock','a broken canal lock','broken lock',-1,{days:[6,14],lead:[1,2],
    regions:{lake:{road:0.85},kosha:{road:0.72},woods:{road:0.75},maradell:{road:0.8}}},{},{},T(
    'That old canal lock is groaning something awful.|The lock keeper says the great gate is cracked.',
    'A canal lock has broken. Barges are stuck in a line.|Nothing is moving on the canal until that lock is mended.',
    'The lock is mended. The barges are moving again.|They have the canal open. Took them long enough.')),
  E('herd_sickness','luck','Sickness in the bruskav','sickness in the bruskav herds','sick herds',-1,
    {regions:{spadilla:{output:{bruskav:0.6,hides:0.65}},attaria:{output:{bruskav:0.65,hides:0.7}}}},{},{medicine:1.15},T(
    'A few bruskav in Spadilla are off their feed.|Drovers say there is a cough going round the herds.',
    'The bruskav herds are sick. Beef is scarce.|They are turning bruskav back at the gate. Sickness.',
    'The bruskav are mending, the drovers say.|Healthy herds on the road again.')),
  E('jecooth_run','luck','A great run of jecooth','a run of jecooth','good run',1,{days:[8,16],lead:[1,3]},{jecooth:1.6},{},T(
    'The fishers say the jecooth are rising early.|Silver shapes all over the deep water, a fisher told me.',
    'The nets are bursting with jecooth. Have some stew.|Never seen so many jecooth on the quay.',
    'The jecooth run is thinning out.|The great run is over. Back to mending nets.')),
  E('empty_nets','luck','Thin catch on the lake','the thin catch','thin catch',-1,{yields:'jecooth_run'},{jecooth:0.65},{},T(
    'The nets came up light twice this week.|Old fishers say the jecooth have gone deep.',
    'Hardly a jecooth in the lake. The fishers are fretting.|Thin catches day after day.',
    'The jecooth are coming back to the shallows.|A decent haul this morning, at last.')),
  E('caravan','road','Caravan from the Reshav','the Reshav caravan','caravan',1,{days:[6,14],yields:['famine_reshav','war_reshav'],regions:{reshav:{road:1.4}}},{},{},T(
    'A great caravan is said to be crossing the Reshav.|Word is a long caravan was seen two wells out.',
    'The Reshav caravan is in. Faddras and copper by the cartload.|Have you seen the caravan? Codov and metal for days.',
    'The caravan is packing up to go back.|Most of the caravan goods are sold off now.')),
  E('spice_fleet','road','Fleet in from Nandoora','the Nandooran fleet','fleet in',1,{days:[6,14],yields:['famine_nandoora','war_snake'],regions:{nandoora:{road:1.4}}},{},{},T(
    'Sails from Nandoora have been sighted, they say.|The harbor is clearing berths for Nandooran ships.',
    'The Nandooran fleet is in. Silk and tea on every stall.|Paper, silk, tea: the harbor is stacked with it.',
    'The Nandooran ships are sailing home.|The last bales from Nandoora are going fast.')),
  E('timber_late','road','Timber barges late','the late timber barges','late barges',-1,{regions:{woods:{road:0.62}}},{},{},T(
    'The timber barges are a day overdue.|No word from the woodcutters out west.',
    'Still no timber barges. The shipwrights are idle.|Planks are like treasure with the barges late.',
    'The timber barges have tied up at last.|Fresh logs on the slips again.')),
  E('broken_bridge','road','Broken Spadilla bridge','the broken bridge to Spadilla','broken bridge',-1,{days:[8,18],lead:[1,3],regions:{spadilla:{road:0.68}}},{},{},T(
    'The bridge on the Spadilla road is sagging.|Carters are grumbling about the old Spadilla bridge.',
    'The Spadilla bridge gave way. Carts are going the long way.|With that bridge down, little gets through from Spadilla.',
    'They have mended the Spadilla bridge.|Carts from Spadilla are rolling in again.')),
  E('narabal_ash','road','Ash from Mount Narabal','ash from Mount Narabal','ash',-1,{days:[8,18],lead:[2,4],regions:{braskil:{output:{all:0.8},road:0.65}}},{},{},T(
    'Mount Narabal is smoking, the Braskil carters say.|There is gray dust on the carts coming in from Braskil.',
    'Ash from Narabal lies deep on the Braskil roads.|Braskil is digging out from the ash. Few carts get through.',
    'The mountain has settled. Braskil is sweeping its roads.|Carts are leaving Braskil again, a bit dusty.')),
  E('barbitseum_games','feast','Games at the Barbitseum','the games','',1,{days:[6,12]},{},{skotter_milk:1.4,arms:1.12,drink:1.2,salve:1.25,skideram_pie:1.25,padorak_cake:1.2,leather:1.1},T(
    'The criers say there will be games at the Barbitseum.|The fighters are training hard. Games soon.',
    'Games at the Barbitseum! The whole city is drinking.|I hear the roar from the Barbitseum from here.',
    'The games are done. The Barbitseum is swept out.|Well, that was a show. Now back to work.')),
  E('weddings','feast','Wedding season','the noble weddings','',1,{days:[14,26]},{},{silk:1.35,garland:1.55,gaton:1.3,wine:1.25,frolt:1.25,wiver:1.2,gadinium:1.15,codov:1.2},T(
    'Two great houses have announced weddings.|The tailors say the nobles are all getting betrothed.',
    'It is wedding after wedding on the hill. Not a garland to spare.|Every noble house is marrying someone off.',
    'The last of the wedding feasts has been cleared away.|The weddings are over, thank goodness.')),
  E('lantern_feast','feast','Feast of Lanterns','the lantern feast','',1,{days:[5,9]},{},{light:1.4,drink:1.15,stew:1.2,padorak_cake:1.3,tapas:1.2,flowers:1.15},T(
    'Folk are trimming wicks for the lantern feast.|The lantern feast is coming. Buy your oil early.',
    'The lantern feast! Every window is lit.|Lanterns on every bridge tonight.',
    'The feast lanterns are coming down.|Burnt wicks everywhere. Good feast, though.')),
  E('college_terms','feast','College terms begin','the new college term','',0,{days:[10,18]},{},{paper:1.45,candles:1.2,lamp_oil:1.12,beer:1.15},T(
    'The students are drifting back to the college.|New term soon. The stationers are stocking up.',
    'Term has begun. You cannot buy a ream of paper.|Students everywhere, all wanting books.',
    'The students have their books. The rush is over.|The college has settled down to its studies.')),
  E('gadoscope_craze','craze','Gadoscope craze','the gadoscope craze','',0,{days:[14,28],weight:0.8},{},{gadinium:1.4,copper:1.2,bowls:1.05},T(
    'Some scholar built a new gadoscope and everyone is talking.|I hear the nobles want gadoscopes now.',
    'Everyone with money wants a gadoscope. Gadinium is flying.|Gadoscope mad, this city. Looking at the sky all night.',
    'The gadoscope craze is wearing off.|Half those gadoscopes will be gathering dust now.')),
  E('silk_fashion','craze','A fashion for silk','the silk fashion','',0,{days:[14,28]},{},{silk:1.4,shoagt_wool:0.9,coat:0.92},T(
    'Someone on the hill wore Nandooran silk, and now they all look.|Silk is getting talked about up on the hill.',
    'You are nobody this month without Nandooran silk.|Silk sashes everywhere you look.',
    'The silk fashion is fading. Wool will do again.|Nobody is fussing over silk any more.')),
  E('forge_fire','luck',"Fire in the Smiths' Quarter",'the forge fire','',-1,{days:[6,14],lead:[1,1]},{tool:0.65,nails:0.8,arms:0.8},{timber:1.3,nails:1.2},T(
    "Smoke over the Smiths' Quarter this morning.|A forge chimney caught last night. They got it out, just.",
    "Fire took half a row of forges in the Smiths' Quarter.|The smiths are working out of the ashes. Tools are short.",
    "The burnt forges are roofed again.|Hammers ringing as usual in the Smiths' Quarter.")),
  E('fever','luck','Fever in the Lower Quarter','the fever','',-1,{},{},{medicine:1.45,froughter_leaf:1.2,skotter_milk:1.15,tea:1.15},T(
    'There are a few fevers down in the Lower Quarter.|The apothecaries say people are buying tinctures.',
    'Fever is going round. The apothecaries are cleaned out.|Half my street is down with the fever.',
    'The fever is passing, thank Gado.|Fewer sick this week.')),
  E('cold_snap','luck','Cold snap','the cold snap','cold',-1,{days:[7,15],lead:[1,3],season:'winter',regions:{lake:{output:{ordus:0.8,gaton:0.75}}}},{},{cloth:1.25,light:1.2,stew:1.3,timber:1.25,tea:1.15,cider:0.85},T(
    'There is a bite in the air. Get your wool out.|The old ones say a cold snap is coming.',
    'Bitter cold. Everyone wants a coat and a hot bowl.|Frost on the fountains. Never felt it so cold.',
    'The cold snap has broken.|Warmer today. You can feel your fingers.')),
  E('eclipse','feast','The eclipse','the eclipse','',0,{fixed:true},{},{light:1.4,candles:1.15,garland:1.2},T(
    'The eclipse is near. Folk are laying in lantern oil.|Kalon is closing on Gado. Have you got your lanterns?',
    'Eclipse days. Every lantern in the city is wanted.|Keep a light by you while Kalon takes Gado.',
    'Gado is clear of Kalon. Put the lanterns away.|The eclipse has passed for this month.')),
];

export const WARS=EVENTS.filter(e=>e.kind==='war');
export const FAMINES=EVENTS.filter(e=>e.kind==='famine');
const OTHERS=EVENTS.filter(e=>!e.fixed&&e.kind!=='war'&&e.kind!=='famine');
const ECLIPSE=EVENTS.find(e=>e.fixed);
// the windows: a thing of weight 1 comes about once in WINDOW days; a war most of the time once in WAR_WINDOW, a famine in FAMINE_WINDOW
const WINDOW=240,WAR_WINDOW=132,WAR_ODDS=0.9,FAMINE_WINDOW=220,FAMINE_ODDS=1,OVER=[4,8];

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
// how often a thing comes about, in times a day, near enough (false rumors are dealt to match: stories.js); the eclipse keeps the calendar
export const ratePerDay=def=>def.fixed?0:def.kind==='war'?WAR_ODDS/WAR_WINDOW/WARS.length:def.kind==='famine'?FAMINE_ODDS/FAMINE_WINDOW/FAMINES.length:0.94*def.weight/WINDOW;
// -1 mid-winter .. 1 mid-summer, smooth: Kalon stands before Gado in the middle of each winter month
const MIDWINTER=49.5;
export const warmth=day=>-Math.cos(Math.PI*2*(day-MIDWINTER)/SMALL_YEAR);

// A series is one thing coming round: each of the small events its own, the wars one, the famines one, so there is never more than one war or
// famine at a time. Each has its own offset, so their windows do not turn over together
const series=(defs,id,window,odds,shift)=>({defs,id,window,odds,shift});
const SMALL=OTHERS.map((def,i)=>series([def],(i+1)*104729,Math.round(WINDOW/def.weight),0.94,null));
const WARRING=series(WARS,7919,WAR_WINDOW,WAR_ODDS,0),HUNGER=series(FAMINES,15485863,FAMINE_WINDOW,FAMINE_ODDS,null);
// which of several comes in window k: dealt like cards, so each comes round before long
function deal(seed,defs,k){
  const n=defs.length,round=Math.floor(k/n),order=[...defs.keys()];
  for(let i=n-1;i>0;i--){const j=Math.floor(hash2(round,i,seed)*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  return defs[order[k-round*n]];
}
// its occurrence in the window that holds a day, in days of the calendar
function seriesAt(seed,S,day){
  const W=S.window,shift=S.shift??Math.floor(hash2(S.id%1000,99,seed)*W),k=Math.floor((day+shift)/W);
  const o=occurrence(seed,S.id,W,k,()=>S.defs.length>1?deal(seed^S.id,S.defs,k):S.defs[0],S.odds,shift);
  return o&&{...o,from:o.from-shift,start:o.start-shift,end:o.end-shift,last:o.last-shift};
}
const seriesOf=def=>def.kind==='war'?WARRING:def.kind==='famine'?HUNGER:SMALL[OTHERS.indexOf(def)];
// opposite things never go on at once: one that yields is left out if any occurrence of the other shares a day with it, talk and all.
// (An occurrence is far shorter than a window, so the two ends of the span find every one that could.)
const crowded=(seed,other,o)=>[o.from,o.last].some(d=>{const q=seriesAt(seed,seriesOf(other),d);return !!q&&q.def===other&&q.from<=o.last&&q.last>=o.from});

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
  return {key:`${salt}:${def.id}:${o.n}:${part}`,id:def.id,kind:def.kind,name:def.name,part,strength,from:o.from,start:o.start,end:o.end,
    text:lines[hashStr(`${salt}|${def.id}|${o.n}|${part}`)%lines.length]};
}

export function worldEvents(salt,day){
  day=Math.floor(day);
  const seed=hashStr('aritor-events|'+salt),out=[];
  const add=o=>{if(o&&day>=o.from&&day<=o.last)out.push(record(salt,o,day))};
  add(seriesAt(seed,WARRING,day));
  add(seriesAt(seed,HUNGER,day));
  for(const S of SMALL){
    const o=seriesAt(seed,S,day);
    if(o&&day>=o.from&&day<=o.last&&![o.def.yields||[]].flat().some(id=>crowded(seed,eventDef(id),o)))add(o);
  }
  add(eclipseOn(day));
  return out;
}

const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const byId=new Map(EVENTS.map(e=>[e.id,e]));
export const eventDef=id=>byId.get(id);
// a good takes a table's factor by its id and by each of its tags; a place's `output` by its id, else by its tags, else `all`
const match=(table,id,tags)=>{let f=own(table,id)?table[id]:1;for(const t of tags)if(own(table,t))f*=table[t];return f};
function made(output,id){
  if(!output)return 1;
  if(own(output,id))return output[id];
  let f=1,hit=false;for(const t of GOODS[id].tags)if(own(output,t)){f*=output[t];hit=true}
  return hit?f:output.all??1;
}
// each table is read once for every good: the market asks thousands of times a day it works out
const tables=new Map();
function factorsOf(table,read){
  let m=tables.get(table);
  if(!m){tables.set(table,m=new Map());for(const id in GOODS){const f=read(table,id,GOODS[id].tags);if(f!==1)m.set(id,f)}}
  return m;
}
// what one active event does to the goods in the city itself: f(goodId, factor) for each it moves, at its strength. supply only once the thing
// itself is here; what it does to the places goods come from is below
export function eachFactor(a,onSupply,onDemand){
  const def=byId.get(a.id);if(!def)return;
  if(a.part!=='lead')for(const [id,f] of factorsOf(def.supply,match))onSupply(id,f**a.strength);
  for(const [id,f] of factorsOf(def.demand,match))onDemand(id,f**a.strength);
}
// all of the active ones on one good: {supply,demand} multipliers
export function eventFactors(active,goodId){
  let supply=1,demand=1;
  for(const a of active)eachFactor(a,(id,f)=>{if(id===goodId)supply*=f},(id,f)=>{if(id===goodId)demand*=f});
  return {supply,demand};
}
// what the active events do to a place: how much of a good it turns out, and how much of what it sends gets through
export function regionOutput(active,region,goodId){
  let f=1;
  for(const a of active){
    const o=a.part!=='lead'&&byId.get(a.id)?.regions[region]?.output;
    const x=o?factorsOf(o,(t,id)=>made(t,id)).get(goodId):undefined;
    if(x!==undefined)f*=x**a.strength;
  }
  return f;
}
// does this record do anything to the place at all (talk of a thing does not)
export const touches=(a,region)=>a.part!=='lead'&&!!byId.get(a.id)?.regions[region];
export function regionRoad(active,region){
  let f=1;
  for(const a of active){const road=a.part!=='lead'?byId.get(a.id)?.regions[region]?.road:undefined;if(road!==undefined)f*=road**a.strength}
  return f;
}
