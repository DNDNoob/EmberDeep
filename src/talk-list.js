/* ---------- A list of things to say, on the HUD ----------
   The picture of a small reply list that leaves the player walking and looking about (docs/conversations.md), and the text box
   in it. The place keeps the state and handles the picking (src/aritor/people/replies.js). Buttons carry data-room-choice, so a
   click or tap reaches the room's choose(i). No page unless one is there, so node can run it.
     talkListHtml({name, sub, you, line, thinking, rows:[{label, wide, dim}], sel, typing:{id, max}|null, hint}) -> html
     const hud=createTypingHud(o,{id, onSend(text), onLeave()}); hud.flush(html, focus); hud.reset() */
export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function talkListHtml({name,sub='',you='',line='',thinking=false,rows,sel,typing=null,hint=''}){
  return '<div class="talk-list"><div class="tl-head"><b>'+esc(name)+'</b>'+(sub?' <i>'+esc(sub)+'</i>':'')+'</div>'+
    (you?'<p class="tl-you">You: '+esc(you)+'</p>':'')+
    (thinking?'<p class="tl-think">'+esc(name)+' is thinking…</p>':line?'<p class="tl-line">'+esc(line)+'</p>':'')+
    (typing?'<input id="'+typing.id+'" class="tl-say" type="text" maxlength="'+typing.max+'" autocomplete="off" spellcheck="false" placeholder="Say something, then press Enter">':'')+
    '<div class="tl-rows">'+rows.map((r,i)=>'<button type="button" data-room-choice="'+i+'" aria-pressed="'+(i===sel)+'" class="'+(r.wide?'tl-wide':'')+(r.dim?' tl-off':'')+'">'+
      (i<9?(i+1)+'. ':'')+esc(r.label)+'</button>').join('')+'</div>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</div>';
}

// the HUD is only rewritten when it changes, so a click lands and the text box keeps its words and focus
export function createTypingHud(o,{id,onSend,onLeave}){
  let last=null;
  const box=()=>typeof document!=='undefined'?document.getElementById?.(id):null;
  return {
    flush(h,focus=false){
      let el=box();
      if(h!==last||focus){
        const draft=el?.value||'',had=!!el&&document.activeElement===el;
        last=h;o.hud(h);el=box();if(!el)return;
        if(draft)el.value=draft;
        if(!el.dataset.wired){
          el.dataset.wired='1';
          // Enter sends, Escape leaves the box; no key typed here reaches the game
          el.addEventListener('keydown',e=>{
            e.stopPropagation();
            if(e.isComposing)return;
            if(e.key==='Enter'){e.preventDefault();const text=el.value;el.value='';onSend(text)}
            else if(e.key==='Escape'){e.preventDefault();el.blur();onLeave()}
          });
        }
        if(had||focus)el.focus();
      }
    },
    reset(){last=null},
  };
}
