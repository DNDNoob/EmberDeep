// Checks src/saves.js (up to five save files: New game, Load, Delete) with a fake localStorage.
// node tools/saves_test.mjs
import assert from 'node:assert/strict';
import {createSaveFiles,readMeta,readSlot,MAX_SAVES} from '../src/saves.js';
import {readSave,writeSave,describeSave} from '../src/account.js';

class Store{
  constructor(o={}){this.m=new Map(Object.entries(o))}
  get length(){return this.m.size}
  key(i){return [...this.m.keys()][i]??null}
  getItem(k){return this.m.has(k)?this.m.get(k):null}
  setItem(k,v){this.m.set(k,String(v))}
  removeItem(k){this.m.delete(k)}
}
const E=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>['emberdeep.'+k,JSON.stringify(v)]));
const get=(s,k)=>JSON.parse(s.getItem('emberdeep.'+k));
let t=1000;const now=()=>++t;

// an existing player with no save files yet is playing save file 1, and nothing is written until they act
{
  const s=new Store(E({wallet:340,deepest:12,name:'Pat',quality:'high'}));
  const f=createSaveFiles({storage:s,now});
  assert.deepEqual(f.list().map(x=>[x.n,x.active,x.summary]),[[1,true,'depth 12, 340 gems']]);
  assert.equal(s.getItem('emberdeep.saves'),null);
  assert.deepEqual(readMeta(s),{active:1,files:[{n:1,played:0}]});
}

// New game: the old game is kept, progress starts empty, name and settings carry over
{
  const s=new Store(E({wallet:340,deepest:12,up:{hp:2},'archive.mobs':{a:1},shipIntroComplete:true,name:'Pat',appearance:3,quality:'high','vol.music':40}));
  const f=createSaveFiles({storage:s,now});
  assert.equal(f.newGame(),true);
  assert.equal(s.getItem('emberdeep.wallet'),null);
  assert.equal(s.getItem('emberdeep.up'),null);
  assert.equal(s.getItem('emberdeep.archive.mobs'),null);
  assert.equal(s.getItem('emberdeep.shipIntroComplete'),null,'the new game plays the intro again');
  assert.equal(get(s,'name'),'Pat');assert.equal(get(s,'appearance'),3);
  assert.equal(get(s,'quality'),'high');assert.equal(get(s,'vol.music'),40);
  let l=f.list();
  assert.deepEqual(l.map(x=>[x.n,x.active]),[[1,false],[2,true]]);
  assert.equal(l[0].summary,'depth 12, 340 gems');assert.equal(l[1].summary,'depth 1, 0 gems');

  // play the new game a bit, then load save 1 back: each file keeps its own progress
  s.setItem('emberdeep.wallet','7');s.setItem('emberdeep.deepest','2');
  assert.equal(f.load(1),true);
  assert.equal(get(s,'wallet'),340);assert.deepEqual(get(s,'up'),{hp:2});assert.equal(get(s,'shipIntroComplete'),true);
  assert.equal(f.load(1),false,'already playing it');
  l=f.list();
  assert.equal(l[1].summary,'depth 2, 7 gems');
  assert.equal(f.load(2),true);
  assert.equal(get(s,'wallet'),7);assert.equal(s.getItem('emberdeep.up'),null);
  assert.equal(f.load(9),false);
}

// at most five files; deleting frees a slot and reuses its number
{
  const s=new Store(E({wallet:1}));
  const f=createSaveFiles({storage:s,now});
  for(let i=2;i<=MAX_SAVES;i++)assert.equal(f.newGame(),true);
  assert.equal(f.list().length,MAX_SAVES);
  assert.equal(f.newGame(),false,'no sixth file');
  assert.deepEqual(f.remove(2),{deleted:true,reload:false});
  assert.equal(f.list().length,4);
  assert.equal(readMeta(s).active,5,'still playing the same file');
  assert.equal(f.newGame(),true);
  assert.equal(readMeta(s).active,2,'reuses the freed number');
  assert.deepEqual(f.remove(42),{deleted:false,reload:false});
}

// deleting the file being played loads the most recently played other one; deleting the only one starts fresh
{
  const s=new Store(E({wallet:100}));
  const f=createSaveFiles({storage:s,now});
  f.newGame();s.setItem('emberdeep.wallet','200');   // file 2
  f.newGame();s.setItem('emberdeep.wallet','300');   // file 3
  f.load(1);                                         // file 1 again; file 3 was played last before it
  assert.deepEqual(f.remove(1),{deleted:true,reload:true});
  assert.equal(readMeta(s).active,3);assert.equal(get(s,'wallet'),300);
  f.remove(2);
  assert.deepEqual(f.remove(3),{deleted:true,reload:true});
  assert.deepEqual(f.list().map(x=>[x.n,x.active,x.summary]),[[1,true,'depth 1, 0 gems']]);
  assert.equal(s.getItem('emberdeep.wallet'),null);
}

// every save file travels with the account save, and comes back whole on another device
{
  const a=new Store(E({wallet:340,deepest:12,name:'Pat',quality:'high'}));
  const f=createSaveFiles({storage:a,now});
  f.newGame();a.setItem('emberdeep.wallet','9');
  const cloudSave=readSave(a);
  assert.ok(cloudSave.saves,'the save files list is part of the account save');
  assert.equal(describeSave(cloudSave),'depth 1, 9 gems, plus 1 more save file');
  const b=new Store(E({quality:'low'}));
  writeSave(b,cloudSave);
  const g=createSaveFiles({storage:b,now});
  assert.deepEqual(g.list().map(x=>[x.n,x.active,x.summary]),[[1,false,'depth 12, 340 gems'],[2,true,'depth 1, 9 gems']]);
  g.load(1);
  assert.equal(get(b,'wallet'),340);assert.equal(get(b,'quality'),'low');
  assert.deepEqual(Object.keys(readSlot(b)).sort(),['deepest','wallet']);
}

// a damaged list never loses the game being played
{
  const s=new Store({...E({wallet:5}),'emberdeep.saves':'{bad json'});
  const f=createSaveFiles({storage:s,now});
  assert.deepEqual(f.list().map(x=>[x.n,x.active]),[[1,true]]);
  assert.equal(get(s,'wallet'),5);
}
console.log('saves_test: ok');
