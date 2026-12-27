// Quests: the crawler's jobs. Open ones first with their steps and the leads heard, then those ready to collect, then finished ones.
import {head,para,empty,tick,esc} from './blocks.js';

const entry=(q,state)=>'<article class="j-quest j-'+state+'"><h4 class="j-sub">'+esc(q.name)+'</h4>'+
  (state==='done'?'':'<p>'+esc(q.description)+'</p>')+'<ul class="j-ticks">'+q.steps.map(s=>tick(s.text,s.done)).join('')+'</ul>'+
  q.leads.map(l=>'<p class="j-lead">Heard: '+esc(l)+'</p>').join('')+
  (state==='ready'?'<p class="j-stamp">Collect '+esc(q.gems)+(q.gems===1?' gem':' gems')+' and '+esc(q.xp)+' XP at the job board</p>':'')+'</article>';

export default {
  id:'quests',name:'Quests',order:20,
  visible:({scope,quests})=>scope.market||quests.open.length+quests.ready.length+quests.done.length>0,
  blocks({quests}){
    const out=[];
    for(const [key,title,state] of [['open','Under way','open'],['ready','Ready to collect','ready'],['done','Finished','done']]){
      if(!quests[key].length)continue;
      out.push(head(title),...quests[key].map(q=>entry(q,state)));
    }
    return out.length?out:[head('Quests'),empty('Jobs you take on will be written down here, step by step.')];
  },
};
