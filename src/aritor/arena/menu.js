// A small list at somebody's window or table in the Barbitseum (docs/aritor.md "The league"): the same list one talks with (src/talk-list.js), so the
// player still walks and looks about, and it shuts when they walk off. league-desk.js fills it. No page unless one is there.
//   createMenu() -> {on, id, sel, open({id,name,sub,at:{x,z}}), show(rows,line), rows, move(d), choose(i), pick(), key(e), draw(o,prefix), update(me), close()}
//     rows: [{label, go(), dim}]; the last one is always the way out, and Back does the same
import {talkListHtml,createTypingHud} from '../../talk-list.js';
import {actionPressed,actionIndex,controlLabel} from '../../input.js';

export function createMenu({far=3.6,closed=()=>{}}={}){
  let on=false,q={},L=[],line='',sel=0,hud=null,room=null;
  const api={
    get on(){return on},get id(){return on?q.id:''},get sel(){return sel},get rows(){return L},get line(){return line},
    open(o){q=o;on=true;L=[];line='';sel=0},
    show(rows,text){L=rows.slice(0,9);if(text!==undefined)line=text;sel=Math.max(0,L.findIndex(r=>!r.dim))},
    move(d){if(L.length)sel=(sel+d+L.length)%L.length},
    choose(i){const r=L[i];if(!on||!r||r.dim)return false;r.go();return true},
    pick(){return api.choose(Math.min(sel,L.length-1))},
    key(e){if(!on)return false;const i=actionIndex('replyChoose',e,'room');if(i>=0){api.choose(i);return true}if(actionPressed('replyClose',e,'room')){api.close();return true}return false},
    update(me){if(on&&q.at&&Math.hypot(me.x-q.at.x,me.z-q.at.z)>far)api.close()},
    close(){if(!on)return;on=false;hud?.reset();closed(q.id)},
    draw(o,prefix=''){if(!on){hud?.reset();return false}if(room!==o){room=o;hud=createTypingHud(o,{id:'ariDesk',onSend(){},onLeave(){}})}const device=o.inputDevice?.(),label=a=>o.control?.(a)||controlLabel(a,device);
      hud.flush(prefix+talkListHtml({name:q.name,sub:q.sub||'',line,rows:L,sel,hint:device==='touch'?'Tap a choice':label('navUp')+' / '+label('navDown')+' · '+label('press')+' pick'}));return true},
  };
  return api;
}
