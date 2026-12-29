// Anybody in Aritor can be talked to: the townspeople with no entry in the book are somebody when the player turns to them
// (src/aritor/people/passers.js), stay that person while they are about, and leave nothing in the save. No THREE, no page.
//   node tools/aritor_passers_test.mjs
import assert from 'node:assert/strict';
import {cityBook,savedBook} from '../src/aritor/people/book.js';
import {createPassers,WALKS,MARK} from '../src/aritor/people/passers.js';
import {createSociety} from '../src/aritor/people/society.js';
import {mulberry32} from '../src/lib/rng.js';

// a street with one baker at a counter and whoever `folk` puts in it; two homes side by side, and an upstairs
const baker={kind:'spot',act:'keep',x:0,z:0,yaw:0,seed:0.3};
const P={props:[[baker]],places:[{id:'square',x:0,z:0}],markets:[],beats:[],stores:[],districtAt:x=>x>50?'noble':'harbor',homeAt:(x)=>x>20&&x<25?'home A':x>=25&&x<30?'home B':null};
const book=cityBook(P),folk=[],turned=[];
const life={near:(x,z,r)=>folk.filter(o=>Math.hypot(o.x-x,o.z-z)<=r).map(o=>({yaw:0,y:0,body:'1',...o,...(book.at[o.id]&&{person:book.at[o.id]})})),attend:id=>turned.push(id),borrow:()=>null,personOf:null};
const me=(o,more={})=>({x:o.x,y:0,z:o.z+1.4,yaw:0,fx:0,fz:-1,press:false,crouch:false,...more});
const saves=[],says=[];let gems=3,voice=null;const roll=mulberry32(3);
const S=createSociety({P,life,book,rng:roll,save:v=>saves.push(JSON.parse(JSON.stringify(v))),say:t=>says.push(t),purse:()=>gems,takeGems:n=>gems>=n&&(gems-=n,true),name:()=>'Zed',onVoice:v=>{voice=v}});
const press=(at,n=1)=>{says.length=0;for(let i=0;i<n;i++){S.update(0.2,{...at,press:true},{});S.update(0.2,at,{})}return says.join(' | ')};
const put=(...list)=>{folk.length=0;folk.push(...list);return me(list[0])};

/* ---- every kind of townsperson answers, by name and trade ---- */
const kinds=[...Object.keys(WALKS),'priest','scholar','sercie','boy','girl'].filter(k=>k!=='pauper'),names=new Set();
kinds.forEach((kind,i)=>{
  const at=put({id:'walk'+i,kind,x:i*0.01,z:-40,body:'b'+i});
  S.update(0.2,at,{});assert.ok(S.aimed,kind+' can be spoken to');assert.equal(S.offer,'talk');
  const said=press(at);assert.ok(/^[A-Z][\w' ]+(, .+)?: "/.test(said),kind+' says who they are: '+said);
  names.add(said.split(/[,:]/)[0]);assert.ok(turned.includes('walk'+i),'and turns');
  const more=press(at,3);assert.ok(more.length>10,kind+' goes on: '+more);
  assert.ok(S.offer.startsWith('talk to '),'now by name: '+S.offer);
});
assert.equal(names.size,kinds.length,'each has a name of their own');
for(const [f,word] of [['city','City Guard'],['royal','King\'s Guard']]){const said=press(put({id:'beat9.1.0',kind:'guard',faction:f,x:3,z:-60,body:f}));assert.ok(said.includes(word),said)}
/* ---- the same person until they are gone, and at a plan spot the same on every visit ---- */
{
  const p=createPassers({P,book}),o={id:'walk3',kind:'porter',x:1,z:1,body:'x'},a=p.id(o);
  assert.equal(p.id({...o,x:9}),a);assert.equal(p.known({...o,body:'y'}),'','somebody else has the id now');assert.notEqual(p.id({...o,body:'y'}),a);
  const spot={id:'at5.0,6.0',kind:'smith',x:5,z:6,body:'q'},one=book.people[p.id(spot)].name,again=createPassers({P,book:cityBook(P)});
  const book2=cityBook(P);assert.equal(book2.people[createPassers({P,book:book2}).id(spot)].name,one);void again;
  for(let i=0;i<200;i++)p.id({id:'walk'+i,kind:'sailor',x:0,z:0,body:'n'+i});assert.ok(p.size<=60,'only so many are kept');
}
/* ---- nobody lists them, and nothing of theirs is saved ---- */
assert.ok(!Object.keys(book.people).some(k=>k.startsWith(MARK)));
assert.ok(!JSON.stringify(saves.at(-1)).includes(MARK),'the save knows nothing of them');
{const at=put({id:'at0.0,0.0',kind:'keeper',x:0,z:0});press(at);const kept=savedBook(saves.at(-1).book);assert.deepEqual(Object.keys(kept.people).filter(k=>saves.at(-1).gossip.met[k]),[book.at['at0.0,0.0']],'only the baker is in the journal')}
/* ---- walls, floors and sleep ---- */
{
  let at=put({id:'at24.8,0.0',kind:'townsman',x:24.8,z:0});at.x=25.2;S.update(0.2,at,{});assert.ok(!S.aimed,'not through the wall of a house');
  at=put({id:'at22.0,0.0',kind:'townsman',x:22,z:0,y:3});S.update(0.2,at,{});assert.ok(!S.aimed,'not on another floor');
  at=put({id:'at22.0,0.0',kind:'townsman',x:22,z:0,asleep:true});assert.match(press(at),/asleep/);assert.equal(S.offer,'');
}
/* ---- somebody begging: a gem first, then a word; a word at once with an empty purse ---- */
{
  const at=put({id:'walk90',kind:'pauper',x:7,z:-90,body:'p'});S.update(0.2,at,{});assert.equal(S.offer,'give a gem');
  assert.match(press(at),/You give a gem/);assert.equal(gems,2);assert.match(press(at),/: "/);
  gems=0;assert.match(press(put({id:'walk91',kind:'pauper',x:9,z:-90,body:'r'})),/: "/);
}
/* ---- the microphone reaches them too ---- */
{const at=put({id:'walk92',kind:'sailor',x:12,z:-90,body:'s'});at.z=folk[0].z+1;S.update(0.2,at,{});const [q]=voice.near();assert.ok(q&&q.name&&book.people[q.id],'somebody hears');
  assert.ok(S.chat.personaOf(q.id).everyday.work[0].includes('boats'),'and knows their own work')}
S.dispose();
console.log('aritor_passers_test ok: '+kinds.length+' kinds of people, all of them somebody');
