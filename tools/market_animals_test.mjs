// node tools/market_animals_test.mjs  -- the desert market's animals and cacti (src/assets/market.js), built in node with no GPU.
// Checks that the camel, donkey and sheep stand on their hooves, walk, graze with the head down and lie down near the ground,
// and that every kind of cactus builds, stands on the sand, and is the size it was asked for.
import assert from 'node:assert/strict';
const THREE=await import('three');
const {ASSETS}=await import('../src/assets/index.js');
const box=m=>{m.updateMatrixWorld(true);return new THREE.Box3().setFromObject(m)};
const headY=m=>{m.updateMatrixWorld(true);return m.userData.parts.head.getWorldPosition(new THREE.Vector3()).y};
const SIZE={camel:[1.9,2.9],donkey:[1.3,1.9],sheep:[0.7,1.0]};   // how tall each stands, ears and hump included (m)
for(const id of['camel','donkey','sheep']){
  for(const seed of[0,1,2,3,9]){
    const m=ASSETS[id].build({seed,packs:seed===1});
    assert.equal(typeof m.userData.pose,'function',id+' has a pose');
    m.userData.pose(0,{});const stand=box(m),h0=headY(m);
    assert.ok(Math.abs(stand.min.y)<0.05,id+' stands on its hooves (lowest point '+stand.min.y.toFixed(3)+')');
    assert.ok(stand.max.y>SIZE[id][0]&&stand.max.y<SIZE[id][1],id+' is '+stand.max.y.toFixed(2)+' m tall');
    m.userData.pose(0.4,{graze:1});assert.ok(headY(m)<h0-0.15,id+' drops its head to graze');
    m.userData.pose(0.4,{rest:1});const lie=box(m);
    assert.ok(lie.max.y<stand.max.y-0.2&&lie.min.y>-0.2,id+' lies down near the ground ('+lie.min.y.toFixed(2)+' to '+lie.max.y.toFixed(2)+')');
    const legs=m.userData.parts.legs;
    m.userData.pose(0.3,{speed:1});const a=legs.map(L=>L.hip.rotation.x);
    m.userData.pose(0.55,{speed:1});const c=legs.map(L=>L.hip.rotation.x);
    assert.ok(a.some((v,i)=>Math.abs(v-c[i])>0.1),id+' moves its legs when it walks');
    m.userData.pose(0.3,{speed:0});assert.ok(legs.every(L=>Math.abs(L.hip.rotation.x)<1e-6),id+' stands still at speed 0');
  }
}
// camels pace (both legs on a side together); donkeys and sheep step on diagonals
{const legs=k=>{const m=ASSETS[k].build({});m.userData.pose(0.2,{speed:1});return m.userData.parts.legs.map(L=>Math.sign(L.hip.rotation.x))};
  const c=legs('camel');assert.ok(c[0]===c[2]&&c[1]===c[3]&&c[0]!==c[1],'the camel paces');
  const d=legs('donkey');assert.ok(d[0]===d[3]&&d[1]===d[2]&&d[0]!==d[1],'the donkey steps on diagonals');}
// cacti: each kind, with and without flowers, on the ground, and the height asked for
const KINDS=['saguaro','barrel','pear','organ'];
for(let v=0;v<4;v++)for(const seed of[0,4,11,23]){
  const m=ASSETS['desert-cactus'].build({variant:v,seed});
  assert.equal(m.userData.kind,KINDS[v],'variant '+v+' is a '+KINDS[v]);
  const bb=box(m);assert.ok(Math.abs(bb.min.y)<0.1,KINDS[v]+' stands on the sand ('+bb.min.y.toFixed(2)+')');
  assert.ok(m.geometry.attributes.position.count<20000,KINDS[v]+' stays light');
}
for(const [kind,h] of[['saguaro',4],['barrel',0.6],['organ',2.5]]){
  const bb=box(ASSETS['desert-cactus'].build({variant:KINDS.indexOf(kind),height:h,seed:3}));
  assert.ok(bb.max.y>h*0.85&&bb.max.y<h*1.6,kind+' asked for '+h+' m is '+bb.max.y.toFixed(2)+' m');
}
{const a=ASSETS['desert-cactus'].build({variant:1,seed:5,flowers:true}).geometry.attributes.position.count,b=ASSETS['desert-cactus'].build({variant:1,seed:5,flowers:false}).geometry.attributes.position.count;
  assert.ok(a>b,'flowers add blooms');}
console.log('market_animals_test ok: camels, donkeys, sheep and four kinds of cactus');
