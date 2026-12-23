// node tools/market_places_test.mjs  -- the places episodes build on the fly in the desert market (src/market-places.js, src/market-skies.js):
// every sky template and size range, the place tool's answer checked against the prop and mob catalogs, the Room Builder's spec for each
// place (sizes inside their range, roofed places with a ceiling, open skies without), ready-made places read from the words, and each
// sky's dome painted. Also checks every catalog creature and prop the menu offers really exists. No browser.
import * as THREE from 'three';
const ctx2d=new Proxy({},{get:(t,k)=>k in t?t[k]:(k==='createLinearGradient'||k==='createRadialGradient')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true}});
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d})};
const M=await import('../src/market-places.js');
const {createSky}=await import('../src/market-skies.js');
const {ASSETS}=await import('../src/assets/index.js');
const {PROPS,MAX_PROPS}=await import('../src/room-builder/plan.js');
const {createRoomBuild}=await import('../src/room-builder/build.js');
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

ok(M.SKY_IDS.length>=10&&M.SIZE_IDS.length>=6,'ten sky templates and six size ranges ('+M.SKY_IDS.length+', '+M.SIZE_IDS.length+')');
for(const id of M.CREATURE_IDS)ok(ASSETS[id]?.group==='creature','the mob catalog has '+id);
for(const id of M.PROP_IDS)ok(PROPS[id],'the prop catalog has '+id);
ok(M.placeMenu().length<1700,'the menu fits the place tool\'s field ('+M.placeMenu().length+')');

// every sky with every size: the size lands in its range, a roof only where the sky is roofed, and the dome paints
for(const sky of M.SKY_IDS)for(const size of M.SIZE_IDS){
  const place=M.cleanPlace({sky,size,shape:'box',theme:'forest',props:[{id:'oak',count:3}]});
  ok(place,'a '+sky+' '+size+' place passes');if(!place)continue;
  const spec=M.placeSpec(place,'a clearing',7);
  const [lo,hi]=M.SIZES[place.size].w;
  ok(spec.size.w>=lo&&spec.size.w<=hi&&spec.size.d>=lo&&spec.size.d<=hi,sky+' '+size+': '+spec.size.w+' x '+spec.size.d+' is inside '+lo+' to '+hi);
  ok(!!spec.light.sky===!M.SKIES[sky].roof,sky+': open sky only when it is not roofed');
  ok(spec.props.reduce((a,p)=>a+p.count,0)<=MAX_PROPS,'the Room Builder\'s prop cap holds');
}
ok(M.cleanPlace({sky:'roofed',size:'huge',theme:'cave',props:[]}).size==='large','a roofed place stays at most large');
const hall=M.placeSpec(M.cleanPlace({sky:'night',size:'medium',shape:'hall',theme:'castle',props:[]}),'a hall',3);
ok(hall.size.d>hall.size.w*2,'a hall is long ('+hall.size.w+' x '+hall.size.d+')');
const round=M.placeSpec(M.cleanPlace({sky:'night',size:'medium',shape:'round',theme:'temple',props:[]}),'a temple',3);
ok(round.size.w===round.size.d,'a round place is round');
ok(M.placeSpec(M.cleanPlace({sky:'night',size:'small',theme:'crypt',props:[]}),'a crypt with candles',3).props.length>0,'no props named: the theme\'s own');

// the place tool's answer, checked
ok(M.cleanPlace({sky:'disco',size:'small',theme:'cave'})===null&&M.cleanPlace({sky:'night',size:'galactic',theme:'cave'})===null&&M.cleanPlace({sky:'night',size:'small',theme:'mall'})===null&&M.cleanPlace('x')===null,'unknown sky, size or theme fails');
const c=M.cleanPlace({sky:'storm',size:'vast',theme:'forest',props:[{id:'oak',count:99},{id:'oak',count:2},{id:'bee'},{id:'laser'}],
  creatures:[{id:'fox',count:4},{id:'kite',count:4},{id:'glowbell',count:4},{id:'cloudback',count:1}],fabricate:['a tall <b>totem</b> pole',{prompt:'ok'},{prompt:'a stone frog fountain',count:9},'a lantern','a fourth']});
ok(c.props.length===1&&c.props[0].count===16,'props: catalog ids only, once each, at most 16');
ok(c.creatures.map(x=>x.id+x.count).join()==='fox4,kite4,glowbell2','creatures: catalog ids only, at most 10 in all');
ok(c.fabricate.length===3&&!c.fabricate[0].prompt.includes('<')&&c.fabricate[1].prompt==='a stone frog fountain'&&c.fabricate[1].count===3,'custom props: up to three, cleaned, at most three of each');

// ready-made places from the words
const pick=t=>M.presetPlace(t,5);
ok(pick('a dusty tomb with candles').sky==='roofed'&&pick('a dusty tomb with candles').theme==='crypt','a tomb is roofed');
ok(pick('a moonlit forest clearing').sky==='night','moonlit is a night sky');
ok(pick('a wrecked camp under a stormy sky').sky==='storm','stormy is a storm');
ok(pick('an icy cavern').sky==='roofed'&&pick('a frozen lake').sky==='aurora','an icy cavern has a roof; a frozen lake has the aurora');
ok(pick('a garden at sunset').sky==='sunset','sunset');
ok(pick('a cool green cave').creatures.some(x=>x.id==='cave-crawler'),'a cave gets cave creatures');

// the skies paint, and a storm flashes
for(const id of M.SKY_IDS){const s=createSky(id,3);ok(M.SKIES[id].roof?s===null:s&&s.mesh.isMesh,'the '+id+' sky')}
const storm=createSky('storm',3);let flashed=0;for(let i=0;i<600;i++)flashed=Math.max(flashed,storm.update(i/30,1/30));ok(flashed>0.5,'a storm flashes lightning');
ok(createSky('night',3).update(0,1/30)===0,'a calm sky does not');

// a place builds: the Room Builder makes it from the spec
const b=createRoomBuild(M.placeSpec(M.cleanPlace({sky:'aurora',size:'large',shape:'round',theme:'ice',props:[{id:'crystal',count:4}]}),'an ice field',9));
for(const p of b.phases)await p.run();
ok(!b.info.ceiling&&b.info.shape==='round'&&b.info.w>=19,'an open round ice field builds ('+b.info.w+' m)');

if(fails.length){console.log('market_places_test FAILED');for(const f of fails)console.log(' - '+f);process.exit(1)}
console.log('market_places_test ok: '+M.SKY_IDS.length+' skies x '+M.SIZE_IDS.length+' sizes, '+M.CREATURE_IDS.length+' creatures, '+M.PROP_IDS.length+' props');
