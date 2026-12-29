// node tools/market_languages_test.mjs  -- the desert market's languages (src/market-languages.js and the talk rules in src/bazaar-rules.js),
// ported from Andrew's DnD app. No browser. Checks: all twelve of the app's languages, its scramble (lines below were made by the app
// itself), the two starting picks, the tomes, Mindspeech needing telepathy, the app's reply rule, every language having someone in the
// market who speaks it, and that only the desert market uses any of it. Run by tools/room_check.mjs.
import {readFileSync,readdirSync} from 'node:fs';
import * as L from '../src/market-languages.js';
import * as R from '../src/bazaar-rules.js';
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

// ---- the twelve languages, as the app lists them
const IDS=['worldspeech','dervish','vernonacular','mindspeech','ward-sign','mewmew','base64','kra-kow','spanish','beast','plant','dead'];
ok(L.LANGUAGES.map(l=>l.id).join()===IDS.join(),'the twelve languages of the DnD app, in its order');
ok(L.LANGUAGES.every(l=>l.name&&l.description),'every language has a name and a description');
ok(L.PICKABLE.join()==='dervish,vernonacular,ward-sign,mewmew,base64,kra-kow,spanish','the seven a crawler can pick, as in the app');

// ---- scrambling: the same line in each language, as the DnD app scrambles it
const APP={worldspeech:'Tastor mel lo torsa, tortor!',dervish:'Dranik zib nik fentum, bikfen!',vernonacular:"Othixa ixa y'ra sereth, y'raeth!",
  mindspeech:'≈≈◌~ ∿ ≋~ ∾∾≋≋ ◌≋~~','ward-sign':'◬◬ ⎔⟡ ⟐ ⟐⊹ ⎔⟡',mewmew:'Hssmrow nya mreow prrmrow, mreowprr!',
  base64:'V2VsY29tZSB0byB0aGUgbWFya2V0LCBmcmllbmQh','kra-kow':'KOW-zug THRAK dak KOW-ugg, rrah-zug!',spanish:'Welcome to the market, friend!',
  beast:'Awoorrr chrr grr rrrchrr, rrrsnrf!',plant:'Krrcreak shff creak swshswsh, swshcrrk!',dead:'Kktkkt uhh kkt uhhkhh, thhahh!','elvish-ish':'Goju vu vu qizqiz, vucy!'};
for(const [id,want] of Object.entries(APP))ok(L.scramble('Welcome to the market, friend!',id)===want,'scramble in '+id+' should match the app: '+L.scramble('Welcome to the market, friend!',id));

// ---- the crawler's languages: Worldspeech plus two picks, plus what the tomes give
const c={name:'Andy'};
ok(L.crawlerLanguages(c).join()==='worldspeech,dervish,vernonacular','a crawler with no picks yet gets the first two');
c.languages=['spanish','spanish'];ok(L.cleanPicks(c.languages).join()==='dervish,vernonacular','two of the same pick are not kept');
c.languages=['beast','dervish'];ok(L.cleanPicks(c.languages).join()==='dervish,vernonacular','a gifted language cannot be a starting pick');
c.languages=['spanish','kra-kow'];ok(L.crawlerLanguages(c).join()==='worldspeech,spanish,kra-kow','picks are kept');
for(let i=0;i<20;i++){const p=L.cyclePick(c,i%2,i%3?1:-1);ok(p[0]!==p[1]&&p.every(id=>L.PICKABLE.includes(id)),'cycling a pick never doubles up or leaves the list: '+p)}
c.languages=['spanish','kra-kow'];
ok(!L.understands(c,'mewmew')&&L.understands(c,'spanish')&&L.understands(c,'worldspeech'),'understands only what they know');
ok(!L.understands(c,'mindspeech'),'Mindspeech needs telepathy');
ok(L.learnTome(c,'telepathy')&&!L.learnTome(c,'telepathy'),'a tome is learned once');
ok(L.understands(c,'mindspeech'),'Telepathy gives Mindspeech');
for(const t of L.LANGUAGE_TOMES){L.learnTome(c,t.id);ok(L.understands(c,t.language),t.name+' gives '+t.language)}
ok(L.LANGUAGE_TOMES.map(t=>t.language).sort().join()==='beast,dead,mindspeech,plant','tomes for the four gifted languages');

// ---- what the crawler sees
const fresh={name:'B',languages:['dervish','vernonacular']};
let v=L.seen(fresh,{text:'Hello there.'},'mewmew');ok(!v.understood&&v.line===L.scramble('Hello there.','mewmew')&&/which you don't speak/.test(v.note),'a line in a tongue they lack is scrambled');
v=L.seen(fresh,{text:'Hello there.'},'dervish');ok(v.understood&&v.line==='Hello there.'&&v.note==='In Dervish','a line they follow is plain');
v=L.seen(fresh,{text:'Water.',act:'The palm sways.'},'plant');ok(!v.line&&v.act==='The palm sways.','without Speak with Plants you only see what the plant does');
v=L.seen({...fresh,tomes:['plants']},{text:'Water.',act:'The palm sways.'},'plant');ok(v.line==='Water.'&&v.act,'with it you hear the words too');
v=L.seen(fresh,{text:'Hola.',meaning:'Hello.'},'spanish');ok(v.line==='Hola.'&&!/Hello/.test(v.note),'Spanish shows as Spanish, without the meaning to those who lack it');
v=L.seen({...fresh,languages:['spanish','dervish']},{text:'Hola.',meaning:'Hello.'},'spanish');ok(/Hello/.test(v.note),'and with the meaning to those who speak it');
ok(L.splitLine('Hola. || Hello.','spanish').meaning==='Hello.'&&L.splitLine('Grr. || He snorts.','beast').act==='He snorts.','fixed lines split in two');
ok(L.presetLine('spanish',0).startsWith('¿')&&L.presetLine('mewmew',1)===L.PRESET_LINES.any[1],'preset lines, in Spanish where the app has them');

// ---- the reply rule: the language spoken to them if they know it, else the last one they knew, else their native tongue
const mem={};
ok(L.replyLanguage(['dervish','worldspeech'],'worldspeech',mem).reply==='worldspeech','answers in what it was spoken to in');
ok(L.replyLanguage(['dervish','worldspeech'],'mewmew',mem).reply==='worldspeech'&&!L.replyLanguage(['dervish','worldspeech'],'mewmew',mem).heardKnown,'keeps the last one it knew');
ok(L.replyLanguage(['dervish'],'worldspeech',{}).reply==='dervish','else its native tongue');
ok(L.replyLanguage(['dead'],'dead',{}).reply==='dead','a corpse answers in Dead');

// ---- the market's people: every language has a speaker, and the new folk don't speak Worldspeech
const spoken=new Set(Object.values(R.PERSONAS).flatMap(p=>p.languages||[]));
for(const id of IDS)ok(spoken.has(id),'nobody in the market speaks '+id);
const NAMED=['ossi','teb','ketch','gravel','vernon','sabra','dorrin'];
for(const [pid,P] of Object.entries(R.PERSONAS)){
  ok(Array.isArray(P.languages)&&P.languages.length&&P.languages.every(id=>IDS.includes(id)),pid+' has known languages');
  if(!NAMED.includes(pid))ok(!P.languages.includes('worldspeech'),pid+' should need their own language, not Worldspeech');
  const native=P.languages[0];
  for(const list of Object.values(P.topics))for(const line of list)
    ok((L.isGesture(native)||L.isReal(native))===line.includes('||'),pid+': fixed lines in '+native+' need "words || '+(L.isReal(native)?'English':'what they do')+'"');
}
const src=readFileSync(new URL('../src/bazaar.js',import.meta.url),'utf8');
for(const pid of Object.keys(R.PERSONAS))ok(new RegExp("pid:'"+pid+"'").test(src),pid+' has a station in the market');

// ---- talking: the model is asked only for lines the crawler can follow, or where everyone sees what the speaker does
const k=R.newCrawler(()=>0.5,{name:'Kit'});k.languages=['dervish','vernonacular'];
let t=R.talkLanguage(k,'pib','dervish');ok(t.reply==='dervish'&&t.askModel,'Pib answers Dervish in Dervish');
t=R.talkLanguage(k,'grukka','worldspeech');ok(t.reply==='kra-kow'&&!t.heardKnown&&!t.askModel,'Grukka answers in Kra Kow, which Kit lacks: a preset line');
t=R.talkLanguage(k,'barley','worldspeech');ok(t.reply==='beast'&&t.askModel,'the camel is still asked: everyone sees what it does');
let q=R.npcAsk(k,'barley',{say:'Hello',lang:t});ok(q.language&&q.language.style==='beast'&&q.language.heard==='Worldspeech'&&q.language.understood===false,'the camel hears Worldspeech it cannot follow');
t=R.talkLanguage(k,'ossi','worldspeech');q=R.npcAsk(k,'ossi',{topic:'self',lang:t});ok(!q.language,'Worldspeech both ways adds nothing to the ask');
t=R.talkLanguage(k,'ossi','dervish');q=R.npcAsk(k,'ossi',{topic:'self',lang:t});ok(q.language?.reply==='Dervish'&&q.language.style==='plain','Ossi answers Dervish in Dervish');
k.languages=['spanish','dervish'];t=R.talkLanguage(k,'rosa','spanish');q=R.npcAsk(k,'rosa',{topic:'market',lang:t});ok(q.language?.style==='real'&&t.askModel,'Rosa answers in Spanish');

// ---- how each language sounds, as the DnD app's NPC voices do it (src/lib/npcSpeech/linePlan.mjs): each listener by their own languages
{
  const line={text:'Welcome to the market, friend!'},knows=(...ids)=>({name:'K',languages:['dervish','vernonacular'],tomes:ids});
  const plain={name:'P',languages:['dervish','vernonacular']},wide={name:'W',languages:['spanish','base64'],tomes:['animals','plants','dead','telepathy']};
  const h=(c,id,l=line)=>L.heardAs(c,l,id);
  ok(h(plain,'worldspeech').kind==='voice'&&h(plain,'worldspeech').text===line.text,'Worldspeech is read as it is');
  ok(h(plain,'vernonacular').text===line.text,'a language you know is read in its own words');
  ok(h(wide,'vernonacular').kind==='voice'&&h(wide,'vernonacular').text===APP.vernonacular,'Vernonacular you don\'t know is read aloud scrambled, the wizard sound: '+h(wide,'vernonacular').text);
  ok(h(plain,'kra-kow').text===APP['kra-kow']&&h(plain,'mewmew').text===APP.mewmew,'Kra Kow and Mewmew you don\'t know are read aloud scrambled');
  ok(h(plain,'base64').kind==='droid'&&h(wide,'base64').kind==='droid','Base64 is droid beeps for everyone, whether they know it or not');
  ok(h(wide,'mindspeech').kind==='none'&&h(plain,'mindspeech').kind==='none','Mindspeech is silent, even with telepathy');
  ok(h(wide,'ward-sign').kind==='none'&&h(plain,'ward-sign').kind==='none','Ward sign is silent');
  ok(h(plain,'spanish').text===line.text&&h(wide,'spanish').text===line.text,'Spanish is read in Spanish for everyone');
  for(const g of ['beast','plant','dead']){
    ok(h(plain,g).kind==='none',g+' you can\'t understand makes no sound (you see what it does)');
    ok(h(wide,g).kind==='voice'&&h(wide,g).text===line.text,g+' you understand is read in its words');
  }
  ok(h(wide,'beast',{text:'*snorts* Dates, finally.'}).text==='Dates, finally.','*actions* are not read aloud');
  ok(h(plain,'worldspeech',{text:'...'}).kind==='none','a line with no words is not read');
  ok(knows('animals')&&h(knows('animals'),'beast').kind==='voice','the Speak with Animals tome lets you hear the camel');
}
// ---- the droid chatter is the DnD app's own, sample for sample (checksums made by the app's droid.ts)
{
  const {droidChatter}=await import('../src/lib/droid.js');
  const sum=t=>{const b=droidChatter(t).samples;let s=0;for(let i=0;i<b.length;i+=97)s=(s*31+Math.round(b[i]*1e5))|0;return [b.length,s]};
  ok(sum('Unit busy. Leave.').join()==='14191,-921057318','droid chatter for "Unit busy. Leave." matches the app: '+sum('Unit busy. Leave.'));
  ok(sum('Greetings, organic. Exact change only.').join()==='39860,-75751024','droid chatter for a longer line matches the app');
  const n=droidChatter('x'.repeat(2000)).samples.length;ok(n<=22050*4.5,'droid chatter stops near 4 seconds');
}

// ---- outside the desert market only Aritor reads market-languages.js, through one module of its own (docs/aritor.md "Jobs")
const users=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).filter(f=>/\.js$/.test(f)&&!/^(bazaar|bazaar-rules|market-languages)\.js$|^aritor[\\/]jobs[\\/]tongues\.js$/.test(f))
  .filter(f=>/from '(\.\.?\/)+market-languages\.js'/.test(readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
ok(users.length===0,'only the desert market and Aritor\'s tongues use the languages, not '+users.join(', '));

if(fails.length){console.error('market_languages_test FAILED\n - '+fails.join('\n - '));process.exit(1)}
console.log('market_languages_test ok: '+IDS.length+' languages scrambled as in the DnD app, '+Object.keys(R.PERSONAS).length+' people to talk to, used only in the desert market and Aritor');
