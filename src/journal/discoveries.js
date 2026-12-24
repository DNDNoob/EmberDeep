// Discoveries: only what has been found. Nothing here counts or names what is still out there.
import {head,sub,empty,esc,tick,day} from './blocks.js';

export default {
  id:'discoveries',name:'Discoveries',order:50,
  visible:()=>true,
  blocks({discoveries:d}){
    const out=[];
    if(d.doors.length)out.push(head('Strange doors'),...d.doors.map(x=>'<article class="j-entry"><h4 class="j-sub">'+esc(x.name)+(x.mastered?' <span class="j-seal">Mastered</span>':'')+'</h4>'+
      (x.steps.length?'<ul class="j-ticks j-row">'+x.steps.map(s=>tick(s.label,s.done)).join('')+'</ul>':'')+'</article>'));
    if(d.achievements.length)out.push(head('Achievements'),...d.achievements.map(a=>'<p class="j-entry j-award"><b>'+esc(a.title)+'</b><br>'+esc(a.desc||'')+' <small>'+esc(day(a.at))+'</small></p>'));
    if(d.trophies.length)out.push(head('Boss trophies'),...d.trophies.map(t=>'<p class="j-entry"><b>'+esc(t.name)+'</b><br>Beaten '+esc(t.n)+' time'+(t.n===1?'':'s')+', deepest at depth '+esc(t.best)+'</p>'));
    if(d.floors.length)out.push(head('Floors reached'),...d.floors.map(n=>'<p class="j-line">'+esc(n)+'</p>'));
    if(d.mobs.length)out.push(head('Creatures seen'),...d.mobs.map(n=>'<p class="j-line">'+esc(n)+'</p>'));
    return out.length?out:[head('Discoveries'),empty('Things you find and feats you pull off will be recorded here.')];
  },
};
