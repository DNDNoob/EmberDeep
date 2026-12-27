// Small HTML pieces the tabs build their blocks from. Every argument that holds text is escaped here.
// A block is never cut across two pages; put class 'j-keep' on a heading so it stays with what follows it.
import {esc} from '../gossip.js';
export {esc};
export const head=t=>'<h3 class="j-h j-keep">'+esc(t)+'</h3>';
export const sub=t=>'<h4 class="j-sub j-keep">'+esc(t)+'</h4>';
export const para=(t,cls='')=>'<p'+(cls?' class="'+cls+'"':'')+'>'+esc(t)+'</p>';
export const empty=t=>'<p class="j-empty">'+esc(t)+'</p>';
export const fact=(label,value)=>'<div class="j-fact"><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div>';
export const tick=(label,done)=>'<li class="'+(done?'j-done':'j-todo')+'"><span aria-hidden="true">'+(done?'✓':'○')+'</span> '+esc(label)+'<span class="j-sr">'+(done?' (done)':' (not yet)')+'</span></li>';
// room for a sketch of something the player has met (book.js draws it): key is 'person:<id>' or 'mob:<id>'
export const sketchSlot=(key,cls)=>'<span class="j-sketch '+cls+'" data-sketch="'+esc(key)+'" aria-hidden="true"></span>';
export const day=at=>at?new Date(at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
export const clock=s=>{const t=Math.floor(s),h=Math.floor(t/3600),m=Math.floor(t/60)%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(t%60).padStart(2,'0')};
