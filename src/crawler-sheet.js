// The crawler sheet in the pause menu: shows your crawler (src/crawler.js), or a creator like the DnD app's when you have none:
// a name, folk and trade, and 10 ability points over the five stats (at most 5 in one). The same crawler is the one the desert
// market's registry shows. sheetHtml() is pure so tools/crawler_test.mjs can check it; mountCrawlerSheet() wires it to the page.
import {STATS,RACES,JOBS,raceOf,jobOf,newCrawler,randomName,POINTS_MAX,pointsLeft,shiftPoint,learnSpell,knowsSpell,SPELLS,
  LEVEL_XP,MAX_LEVEL,maxHp,maxMana,armorClass} from './bazaar-rules.js';
import {statLines,crawlerTitle} from './crawler.js';

const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const opts=(list,id)=>list.map(x=>`<option value="${x.id}"${x.id===id?' selected':''}>${esc(x.name)}</option>`).join('');

/* view: {c: the signed crawler or null, page: the unsigned page being filled in or null, confirm: start-over asked once}.
   Buttons carry data-cs="action" (and data-stat); inputs carry data-cs-field. */
export function sheetHtml({c,page,confirm}){
  if(c){
    const next=c.level<MAX_LEVEL?LEVEL_XP[c.level]:null,spells=SPELLS.filter(s=>knowsSpell(c,s.id)).map(s=>s.name);
    return `<div class="cs-head"><b>${esc(c.name)}</b> <span>${esc(crawlerTitle(c))} · ${c.xp|0}${next?' / '+next:''} XP</span></div>`+
      `<div class="cs-sub">Market bouts: ${maxHp(c)} hit points · ${maxMana(c)} mana · armor ${armorClass(c)}${spells.length?' · Spells: '+esc(spells.join(', ')):''}</div>`+
      '<ul class="cs-stats">'+statLines(c).map(l=>`<li><b>${l.name}</b> ${l.score} (${l.mod})${l.weak?' <i>rolls with disadvantage</i>':''}<span>${esc(l.does)}</span></li>`).join('')+'</ul>'+
      `<button type="button" class="cs-small" data-cs="over">${confirm?'Really start over? Click again':'Start a new crawler'}</button>`;
  }
  if(!page)return '<div class="cs-sub">You have no crawler yet. Make one here, or at the registry in the desert market.</div>'+
    '<button type="button" data-cs="new">Make a crawler</button>';
  const left=pointsLeft(page.points),j=jobOf(page.job);
  return '<div class="cs-make">'+
    `<label>Name <input class="plain" type="text" maxlength="28" data-cs-field="name" value="${esc(page.name)}"></label> <button type="button" class="cs-small" data-cs="rename">↻</button>`+
    `<label>Folk <select data-cs-field="race">${opts(RACES,page.race)}</select></label>`+
    `<label>Trade <select data-cs-field="job">${opts(JOBS,page.job)}</select></label>`+
    `<div class="cs-sub">${esc(raceOf(page.race).name)}: ${Object.entries(raceOf(page.race).bonus).map(([s,v])=>s+' +'+v).join(', ')} · ${esc(j.name)}: ${esc(j.special.name)}, ${esc(j.special.desc)}</div>`+
    `<div class="cs-sub">${left?left+' ability point'+(left===1?'':'s')+' left (at most '+POINTS_MAX+' in one stat).':'Every point is spent.'} A stat with no points rolls with disadvantage.</div>`+
    '<ul class="cs-stats">'+statLines(page).map(l=>`<li><button type="button" class="cs-pm" data-cs="minus" data-stat="${l.stat}" aria-label="One point out of ${l.name}">−</button>`+
      `<button type="button" class="cs-pm" data-cs="plus" data-stat="${l.stat}" aria-label="One point into ${l.name}">+</button> <b>${l.name}</b> ${l.score} (${l.mod}) · ${l.points} pts<span>${esc(l.does)}</span></li>`).join('')+'</ul>'+
    `<button type="button" data-cs="sign"${left?' disabled':''}>Sign the sheet</button> <button type="button" class="cs-small" data-cs="cancel">Not now</button></div>`;
}

/* Does what a button asks. view is changed in place; returns the crawler to save when it should be saved (signed or started over),
   else null. rng: ()=>0..1 for names and the first page. */
export function sheetAct(view,act,{stat,rng=Math.random}={}){
  if(act==='new'){view.page=newCrawler(rng);view.confirm=false;return null}
  if(act==='cancel'){view.page=null;return null}
  if(act==='rename'&&view.page){view.page.name=randomName(rng);return null}
  if((act==='plus'||act==='minus')&&view.page){shiftPoint(view.page,stat,act==='plus'?1:-1);return null}
  if(act==='sign'&&view.page&&pointsLeft(view.page.points)===0){
    const c=view.page;c.name=c.name.trim().slice(0,28)||randomName(rng);c.made=true;
    if(jobOf(c.job).atk==='INT')learnSpell(c,'missile');   // a mage-minded crawler knows one spell, as at the market's registry
    view.c=c;view.page=null;return c;
  }
  if(act==='over'&&view.c){
    if(!view.confirm){view.confirm=true;return null}
    view.confirm=false;view.c=null;view.page=newCrawler(rng);return view.page;   // saved unsigned, so the old crawler stays gone
  }
  return null;
}

/* el: the sheet's container. get(): the signed crawler or null. save(c): store it. Returns refresh(), to call when the pause menu
   opens or the crawler changes elsewhere (the market). */
export function mountCrawlerSheet(el,{get,save}){
  if(!el)return ()=>{};
  const view={c:get(),page:null,confirm:false};
  const draw=()=>{el.innerHTML=sheetHtml(view)};
  el.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-cs]');if(!b||!el.contains(b))return;
    e.stopPropagation();
    const out=sheetAct(view,b.dataset.cs,{stat:b.dataset.stat});
    if(out)save(out);
    draw();
  });
  el.addEventListener('change',e=>{
    const f=e.target.dataset?.csField;if(!f||!view.page)return;
    if(f==='name')view.page.name=String(e.target.value).slice(0,28);
    else if(f==='race'&&RACES.some(r=>r.id===e.target.value))view.page.race=e.target.value;
    else if(f==='job'&&JOBS.some(j=>j.id===e.target.value))view.page.job=e.target.value;
    draw();
  });
  // typing a name: keep it without redrawing (that would drop focus); the game already ignores keys typed into a text box
  el.addEventListener('input',e=>{if(e.target.dataset?.csField==='name'&&view.page)view.page.name=String(e.target.value).slice(0,28)});
  draw();
  return ()=>{const c=get();if(c!==view.c||!c){view.c=c;view.confirm=false}draw()};
}
