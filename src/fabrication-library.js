/* ---------- The Fabricator's personal library: prompt history and favorite props ----------
   Both lists belong to the local player only (they are never sent to the room). Storage is injected ({get,set}: game.js's
   `store`), so this module is plain data and runs in node tests.
   history:   the last 100 prompts, newest first, one entry per prompt (running a prompt again moves it to the top).
              {prompt, at, state:'building'|'ready'|'failed', asset?, scale?, error?}
   favorites: up to 100 props, newest first, one per asset: {asset, prompt, scale?, at}
   A favorite is only a reference to a 64-hex prop id; its bytes are pinned in the browser's prop cache (pinFabricationAsset
   in fabrication.js) so they outlive the in-memory cache, the service's cache and a reload. */
import {FABRICATION_PROMPT_LIMIT,MAX_FABRICATION_SCALE,MIN_FABRICATION_SCALE,validFabricationAsset} from './fabrication-protocol.js';

export const LIBRARY_LIMIT=100;
const HISTORY_KEY='fabricationHistory',FAVORITES_KEY='fabricationFavorites';
const STATES=['building','ready','failed'];
const norm=prompt=>String(prompt).trim().replace(/\s+/g,' ').toLowerCase();
const cleanPrompt=prompt=>String(prompt??'').trim().replace(/\s+/g,' ').slice(0,FABRICATION_PROMPT_LIMIT);
const cleanScale=scale=>Number.isFinite(scale)&&scale>=MIN_FABRICATION_SCALE&&scale<=MAX_FABRICATION_SCALE?scale:undefined;

function readHistory(value,limit){
  if(!Array.isArray(value))return [];
  const seen=new Set(),out=[];
  for(const e of value){
    const prompt=cleanPrompt(e?.prompt);
    if(prompt.length<1||seen.has(norm(prompt)))continue;
    seen.add(norm(prompt));
    const entry={prompt,at:Number.isFinite(e.at)?e.at:0,state:STATES.includes(e.state)?e.state:'failed'};
    if(validFabricationAsset(e.asset))entry.asset=e.asset;
    if(cleanScale(e.scale))entry.scale=e.scale;
    if(typeof e.error==='string')entry.error=e.error.slice(0,160);
    // a build that was still running when the page closed never finished
    if(entry.state==='building')entry.state=entry.asset?'ready':'failed';
    out.push(entry);
    if(out.length>=limit)break;
  }
  return out;
}
function readFavorites(value,limit){
  if(!Array.isArray(value))return [];
  const seen=new Set(),out=[];
  for(const e of value){
    if(!validFabricationAsset(e?.asset)||seen.has(e.asset))continue;
    seen.add(e.asset);
    const entry={asset:e.asset,prompt:cleanPrompt(e.prompt)||'Untitled prop',at:Number.isFinite(e.at)?e.at:0};
    if(cleanScale(e.scale))entry.scale=e.scale;
    out.push(entry);
    if(out.length>=limit)break;
  }
  return out;
}

export function createFabricationLibrary({get,set,limit=LIBRARY_LIMIT,now=Date.now}){
  let history=readHistory(get(HISTORY_KEY,[]),limit);
  let favorites=readFavorites(get(FAVORITES_KEY,[]),limit);
  const saveHistory=()=>set(HISTORY_KEY,history);
  const saveFavorites=()=>set(FAVORITES_KEY,favorites);
  const find=prompt=>history.find(e=>norm(e.prompt)===norm(prompt));
  return {
    limit,
    history:()=>history.map(e=>({...e})),
    favorites:()=>favorites.map(e=>({...e})),
    // the player pressed Generate: the prompt goes to the top (an older copy of it is merged in)
    record(prompt){
      const text=cleanPrompt(prompt);
      if(!text)return null;
      const old=find(text);
      const entry={prompt:text,at:now(),state:'building'};
      if(old?.asset){entry.asset=old.asset;if(old.scale)entry.scale=old.scale}
      history=[entry,...history.filter(e=>e!==old)].slice(0,limit);
      saveHistory();
      return {...entry};
    },
    ready(prompt,asset,scale){
      const e=find(prompt);
      if(!e||!validFabricationAsset(asset))return false;
      e.state='ready';e.asset=asset;delete e.error;
      if(cleanScale(scale))e.scale=scale;else delete e.scale;
      saveHistory();return true;
    },
    fail(prompt,error){
      const e=find(prompt);
      if(!e)return false;
      e.state='failed';e.error=String(error??'').slice(0,160);
      saveHistory();return true;
    },
    isFavorite:asset=>favorites.some(e=>e.asset===asset),
    // true: now a favorite, false: removed, 'full': the list holds `limit` props already
    toggleFavorite({asset,prompt,scale}){
      if(!validFabricationAsset(asset))return false;
      const at=favorites.findIndex(e=>e.asset===asset);
      if(at>=0){favorites.splice(at,1);saveFavorites();return false}
      if(favorites.length>=limit)return 'full';
      const entry={asset,prompt:cleanPrompt(prompt)||'Untitled prop',at:now()};
      if(cleanScale(scale))entry.scale=scale;
      favorites=[entry,...favorites];
      saveFavorites();return true;
    },
    // the prompt a prop was made from, for the result's star when only the id is at hand
    promptFor:asset=>history.find(e=>e.asset===asset)?.prompt??favorites.find(e=>e.asset===asset)?.prompt??'',
  };
}
