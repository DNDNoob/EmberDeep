// Discoveries: only what has been found. Nothing here counts or names what is still out there.
import {head,sub,empty,esc,tick,day,sketchSlot} from './blocks.js';
import {doorDesign} from './ornament.js';

export default {
  id:'discoveries',name:'Discoveries',order:50,
  visible:({scope,discoveries:d})=>scope.maze||!!d.tide||!!d.bard||!!d.kirodon||d.doors.length+d.achievements.length+d.trophies.length+d.floors.length+d.seen.length>0,
  blocks({discoveries:d}){
    const out=[];
    if(d.kirodon)out.push(head('The Kirodon'),
      '<p class="j-entry">'+(d.kirodon.date?'On the '+esc(d.kirodon.date)+' a':'A')+' hundred fighters of five schools stood on the sand of the Barbitseum, and it went on until half of them were down.'+(d.kirodon.fights?' You have fought '+(d.kirodon.fights===1?'once':d.kirodon.fights+' times')+' under the black ring of Tega, stood to the last horn '+(d.kirodon.stood===1?'once':d.kirodon.stood?d.kirodon.stood+' times':'not yet')+', and made '+d.kirodon.best+(d.kirodon.best===1?' point':' points')+' on your best day.':' You watched from the seats.')+'</p>');
    if(d.bard)out.push(head('The Bard in the square'),
      '<p class="j-entry">At dusk'+(d.bard.date?', the '+esc(d.bard.date)+',':'')+' a white-bearded man told in smoke and fire how Agravosk was made, up to the Tryst. When he was done there were only leaves, yellow and red.</p>');
    if(d.tide)out.push(head('The tide that shouldn\'t grow'),
      '<p class="j-entry">Saw Oboras, a scholar from Maradell Isle, and his new assistant Janadine walk out to the rocks of the arrival beach at sunset'+(d.tide.date?', the '+esc(d.tide.date):'')+'.</p>',
      '<p class="j-entry">Tidewalkers keep to the edge of the tide and stain the rock there brown: a band about four feet high, darkest over the middle two feet and paler outward.</p>',
      '<p class="j-entry">Oboras reads it so: the lake stands much where it did, but the tides are growing stronger. The tides answer to Tomah and Kalon.'+(d.tide.answer==='right'?' I saw it before he said it.':'')+'</p>');
    if(d.doors.length)out.push(head('Strange doors'),...d.doors.map(x=>'<article class="j-entry j-found"><canvas class="j-door" data-door="'+doorDesign(x.look)+'" width="1" height="1" aria-hidden="true"></canvas><h4 class="j-sub">'+esc(x.name)+(x.mastered?' <span class="j-seal">Mastered</span>':'')+'</h4>'+
      (x.steps.length?'<ul class="j-ticks j-row">'+x.steps.map(s=>tick(s.label,s.done)).join('')+'</ul>':'')+'</article>'));
    if(d.achievements.length)out.push(head('Achievements'),...d.achievements.map(a=>'<p class="j-entry j-award"><b>'+esc(a.title)+'</b><br>'+esc(a.desc||'')+' <small>'+esc(day(a.at))+'</small></p>'));
    if(d.trophies.length)out.push(head('Boss trophies'),...d.trophies.map(t=>'<p class="j-entry"><b>'+esc(t.name)+'</b><br>Beaten '+esc(t.n)+' time'+(t.n===1?'':'s')+', deepest at depth '+esc(t.best)+'</p>'));
    if(d.floors.length)out.push(head('Floors reached'),...d.floors.map(n=>'<p class="j-line">'+esc(n)+'</p>'));
    // creatures are specimen studies, two to a row, each with its name written under it
    if(d.seen.length){
      out.push(head('Creatures seen'));
      for(let i=0;i<d.seen.length;i+=2)out.push('<div class="j-specimens">'+d.seen.slice(i,i+2).map(m=>'<figure>'+sketchSlot('mob:'+m.id,'j-spec')+'<figcaption>'+esc(m.name)+'</figcaption></figure>').join('')+'</div>');
    }
    return out.length?out:[head('Discoveries'),empty('Things you find and feats you pull off will be recorded here.')];
  },
};
