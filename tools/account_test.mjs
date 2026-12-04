// Checks src/account.js (player accounts and cloud saves) with a fake localStorage and a fake Firebase.
// node tools/account_test.mjs
import assert from 'node:assert/strict';
import {createAccount,readSave,writeSave,isProgressKey,describeSave} from '../src/account.js';

class Store{
  constructor(o={}){this.m=new Map(Object.entries(o))}
  get length(){return this.m.size}
  key(i){return [...this.m.keys()][i]??null}
  getItem(k){return this.m.has(k)?this.m.get(k):null}
  setItem(k,v){this.m.set(k,String(v))}
  removeItem(k){this.m.delete(k)}
}
const E=(o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>['emberdeep.'+k,JSON.stringify(v)]));
const tick=()=>new Promise(r=>setTimeout(r,0));
const settle=async()=>{for(let i=0;i<6;i++)await tick()};
function el(){
  const h={};
  return {hidden:false,disabled:false,textContent:'',addEventListener:(t,f)=>{h[t]=f},click:()=>h.click?.(),h};
}
function ui(){return Object.fromEntries(['status','signIn','signOut','choice','choiceText','useCloud','useLocal'].map(k=>[k,el()]))}
// fake Firebase: one shared cloud, a user that signs in on demand
function cloudSdk(cloud,{user=null,failRead=false}={}){
  let listener=null,current=user;
  const sdk={
    writes:0,
    onUser(fn){listener=fn;fn(current)},
    async signIn(){current={uid:'u1',displayName:'Pat'};listener(current)},
    async signOut(){current=null;listener(null)},
    async read(uid){if(failRead)throw new Error('offline');return cloud.docs[uid]?structuredClone(cloud.docs[uid]):null},
    async write(uid,data){sdk.writes++;cloud.docs[uid]=structuredClone(data)},
  };
  return sdk;
}
function make(storage,sdk,extra={}){
  const timers=[];
  let reloads=0;
  const a=createAccount({storage,ui:extra.ui||ui(),sdkLoader:async()=>sdk,reload:()=>{reloads++},
    setTimer:f=>{timers.push(f);return timers.length},clearTimer:()=>{},canReload:extra.canReload||(()=>true),playerName:()=>'Pat'});
  return {a,flush:async()=>{while(timers.length)timers.shift()();await settle()},reloads:()=>reloads};
}

// which keys travel with the account
assert.ok(isProgressKey('wallet')&&isProgressKey('archive.mobs')&&isProgressKey('shipIntroComplete'));
assert.ok(!isProgressKey('quality')&&!isProgressKey('vol.music')&&!isProgressKey('account')&&!isProgressKey('newsSeen'));
{
  const s=new Store({...E({wallet:5,quality:'high','vol.music':40}),other:'x'});
  assert.deepEqual(readSave(s),{wallet:'5'});
  writeSave(s,{deepest:'7'});
  assert.equal(s.getItem('emberdeep.wallet'),null,'old progress removed');
  assert.equal(s.getItem('emberdeep.deepest'),'7');
  assert.equal(s.getItem('emberdeep.quality'),'"high"','settings untouched');
  assert.equal(describeSave({deepest:'12',wallet:'340'}),'depth 12, 340 gems');
}

// 1. first sign-in, empty cloud: this device's progress goes up
{
  const cloud={docs:{}},s=new Store(E({wallet:30,deepest:4,quality:'low'}));
  const sdk=cloudSdk(cloud),u=ui(),{a}=make(s,sdk,{ui:u});
  assert.equal(sdk.writes,0,'nothing loads before sign-in');
  await a.warm();u.signIn.click();await settle();
  assert.equal(a.phase,'in');
  assert.deepEqual(cloud.docs.u1.save,{wallet:'30',deepest:'4'});
  assert.equal(cloud.docs.u1.name,'Pat');
  assert.match(u.status.textContent,/Signed in as Pat/);
  assert.ok(u.signIn.hidden&&!u.signOut.hidden);
}

// 2. playing while signed in saves to the account (after a short wait)
{
  const cloud={docs:{}},s=new Store(E({wallet:1}));
  const sdk=cloudSdk(cloud,{user:{uid:'u1'}}),{a,flush}=make(s,sdk);
  await a.warm();await settle();
  s.setItem('emberdeep.wallet','9');a.changed('wallet');
  s.setItem('emberdeep.quality','"high"');a.changed('quality');
  assert.equal(cloud.docs.u1.save.wallet,'1','not sent yet');
  await flush();
  assert.equal(cloud.docs.u1.save.wallet,'9');
  assert.equal(cloud.docs.u1.save.quality,undefined,'device settings stay on the device');
  assert.equal(JSON.parse(s.getItem('emberdeep.account')).dirty,false);
}

// 3. a new device signs in: the account save loads and the page reloads
{
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'50',deepest:'9'},savedAt:1,rev:'r1'}}};
  const s=new Store(E({quality:'low'}));
  const sdk=cloudSdk(cloud),u=ui(),{a,reloads}=make(s,sdk,{ui:u});
  await a.warm();u.signIn.click();await settle();
  assert.equal(reloads(),1);
  assert.equal(s.getItem('emberdeep.wallet'),'50');
  assert.equal(s.getItem('emberdeep.quality'),'"low"');
  assert.deepEqual(JSON.parse(s.getItem('emberdeep.account')),{uid:'u1',rev:'r1',dirty:false});
}

// 4. both sides have different progress: the player chooses
for(const pick of ['useCloud','useLocal']){
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'50',deepest:'9'},savedAt:1,rev:'r1'}}};
  const s=new Store(E({wallet:3,deepest:2}));
  const sdk=cloudSdk(cloud),u=ui(),{a,reloads}=make(s,sdk,{ui:u});
  await a.warm();u.signIn.click();await settle();
  assert.equal(a.phase,'choice');
  assert.ok(!u.choice.hidden);
  assert.match(u.choiceText.textContent,/depth 9, 50 gems.*depth 2, 3 gems/);
  a.changed('wallet');await settle();
  assert.equal(sdk.writes,0,'no writes while the choice is open');
  u[pick].h.click();await settle();
  if(pick==='useCloud'){assert.equal(reloads(),1);assert.equal(s.getItem('emberdeep.wallet'),'50')}
  else{assert.equal(reloads(),0);assert.equal(cloud.docs.u1.save.wallet,'3');assert.equal(a.phase,'in')}
}

// 5. back on a device that synced before, after playing elsewhere: newer cloud save loads
{
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'80'},savedAt:2,rev:'r2'}}};
  const s=new Store({...E({wallet:50}),'emberdeep.account':JSON.stringify({uid:'u1',rev:'r1',dirty:false})});
  const sdk=cloudSdk(cloud,{user:{uid:'u1'}}),{a,reloads}=make(s,sdk);
  await settle();   // reconnects by itself at startup
  assert.equal(reloads(),1);
  assert.equal(s.getItem('emberdeep.wallet'),'80');
}

// 6. same, but mid-run: the newer save waits and this device never overwrites it
{
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'80'},savedAt:2,rev:'r2'}}};
  const s=new Store({...E({wallet:50}),'emberdeep.account':JSON.stringify({uid:'u1',rev:'r1',dirty:false})});
  const sdk=cloudSdk(cloud,{user:{uid:'u1'}}),{a,flush,reloads}=make(s,sdk,{canReload:()=>false});
  await settle();
  assert.equal(reloads(),0);
  s.setItem('emberdeep.wallet','51');a.changed('wallet');await flush();
  assert.equal(cloud.docs.u1.save.wallet,'80');
  assert.equal(sdk.writes,0);
}

// 7. unsynced progress here and newer progress on the account: ask
{
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'80'},savedAt:2,rev:'r2'}}};
  const s=new Store({...E({wallet:60}),'emberdeep.account':JSON.stringify({uid:'u1',rev:'r1',dirty:true})});
  const sdk=cloudSdk(cloud,{user:{uid:'u1'}}),{a}=make(s,sdk);
  await settle();
  assert.equal(a.phase,'choice');
}

// 8. offline when reconnecting: keep playing locally, never write over the account
{
  const cloud={docs:{u1:{name:'Pat',save:{wallet:'80'},savedAt:2,rev:'r2'}}};
  const s=new Store({...E({wallet:50}),'emberdeep.account':JSON.stringify({uid:'u1',rev:'r2',dirty:false})});
  const sdk=cloudSdk(cloud,{user:{uid:'u1'},failRead:true}),{a,flush}=make(s,sdk);
  await settle();
  a.changed('wallet');await flush();
  assert.equal(sdk.writes,0);
}

// 9. sign out: progress stays on this device, the account link is forgotten
{
  const cloud={docs:{}},s=new Store(E({wallet:4}));
  const sdk=cloudSdk(cloud,{user:{uid:'u1'}}),u=ui(),{a}=make(s,sdk,{ui:u});
  await a.warm();await settle();
  u.signOut.h.click();await settle();
  assert.equal(a.phase,'out');
  assert.equal(s.getItem('emberdeep.wallet'),'4');
  assert.equal(s.getItem('emberdeep.account'),null);
  assert.ok(!u.signIn.hidden);
}
console.log('account_test: ok');
