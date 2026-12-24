// Save files: a player keeps up to MAX_SAVES separate games on one device (and, signed in, on their account).
//
// The game itself only ever reads and writes the live keys ("emberdeep.wallet", "emberdeep.up"...): those are the
// save file being played. The others wait in "emberdeep.saves" as copies of their keys:
//   {active:2, files:[{n:1, played:<ms>, data:{wallet:'120', up:'{...}', ...}}, {n:2, played:<ms>}]}
// The active file carries no data (its data is the live keys). Starting, loading or deleting a file swaps keys
// in storage, and the page reloads so the game starts from the new keys. "emberdeep.saves" is a progress key, so
// src/account.js copies every save file to the player's account with the rest of the save.
//
// The player's name and look (SHARED_KEYS) stay the same across save files.
import {isProgressKey,describeSave} from './account.js';

export const MAX_SAVES=5;
const PREFIX='emberdeep.';
const META='saves';
export const SHARED_KEYS=new Set(['name','appearance','jacketColor','face']);
export const isSlotKey=k=>isProgressKey(k)&&!SHARED_KEYS.has(k)&&k!==META;

// The live save file's keys, as raw JSON strings.
export function readSlot(storage){
  const data={};
  for(let i=0;i<storage.length;i++){
    const full=storage.key(i);
    if(!full?.startsWith(PREFIX))continue;
    const k=full.slice(PREFIX.length);
    if(isSlotKey(k))data[k]=storage.getItem(full);
  }
  return data;
}
function swapIn(storage,data){
  for(const k of Object.keys(readSlot(storage)))storage.removeItem(PREFIX+k);
  for(const [k,v] of Object.entries(data||{}))if(isSlotKey(k)&&typeof v==='string')storage.setItem(PREFIX+k,v);
}

// A device that has never made a second save file has no "emberdeep.saves": it is playing save file 1.
export function readMeta(storage){
  let m=null;
  try{m=JSON.parse(storage.getItem(PREFIX+META))}catch{}
  const files=(Array.isArray(m?.files)?m.files:[])
    .filter(f=>Number.isInteger(f?.n)&&f.n>=1&&f.n<=MAX_SAVES)
    .filter((f,i,a)=>a.findIndex(g=>g.n===f.n)===i)
    .map(f=>({n:f.n,played:+f.played||0,...(f.data&&typeof f.data==='object'?{data:f.data}:{})}));
  let active=files.some(f=>f.n===m?.active)?m.active:files[0]?.n;
  if(!active){active=1;files.push({n:1,played:0})}
  const live=files.find(f=>f.n===active);
  delete live.data;
  return {active,files:files.sort((a,b)=>a.n-b.n)};
}
const writeMeta=(storage,meta)=>storage.setItem(PREFIX+META,JSON.stringify(meta));

export function createSaveFiles({storage=globalThis.localStorage,now=()=>Date.now()}={}){
  // keep the file being left behind: copy its live keys into the list
  function stash(meta){
    const cur=meta.files.find(f=>f.n===meta.active);
    cur.data=readSlot(storage);cur.played=now();
  }
  function activate(meta,file){
    swapIn(storage,file.data);
    delete file.data;file.played=now();
    meta.active=file.n;
    writeMeta(storage,meta);
  }
  return {
    max:MAX_SAVES,
    // [{n, active, played, summary}] in file order
    list(){
      const meta=readMeta(storage);
      return meta.files.map(f=>{
        const active=f.n===meta.active;
        return {n:f.n,active,played:active?now():f.played,summary:describeSave(active?readSlot(storage):f.data||{})};
      });
    },
    // Start a fresh game in a new save file. false when all MAX_SAVES files are in use.
    newGame(){
      const meta=readMeta(storage);
      if(meta.files.length>=MAX_SAVES)return false;
      stash(meta);
      let n=1;while(meta.files.some(f=>f.n===n))n++;
      const file={n,played:0,data:{}};
      meta.files.push(file);meta.files.sort((a,b)=>a.n-b.n);
      activate(meta,file);
      return true;
    },
    // Switch to another save file. false when it is already the one being played (or does not exist).
    load(n){
      const meta=readMeta(storage);
      const file=meta.files.find(f=>f.n===n);
      if(!file||n===meta.active)return false;
      stash(meta);
      activate(meta,file);
      return true;
    },
    // Delete a save file for good. Deleting the one being played loads the most recently played other file,
    // or starts a fresh game when it was the only one. Returns {deleted, reload}.
    remove(n){
      const meta=readMeta(storage);
      const i=meta.files.findIndex(f=>f.n===n);
      if(i<0)return {deleted:false,reload:false};
      meta.files.splice(i,1);
      if(n!==meta.active){writeMeta(storage,meta);return {deleted:true,reload:false}}
      let next=meta.files.reduce((a,f)=>!a||f.played>a.played?f:a,null);
      if(!next){next={n:1,played:0,data:{}};meta.files.push(next)}
      activate(meta,next);
      return {deleted:true,reload:true};
    },
  };
}
