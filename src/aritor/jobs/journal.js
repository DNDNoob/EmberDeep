// Jobs as the journal's Quests tab shows them: what is under way, step by step, and what is finished. Read from the save alone. Pure.
import {cleanState,parts} from './rules.js';
import {jobDef} from './index.js';
import {cleanJob} from './made.js';

export function jobEntries(saved){
  const s=cleanState(saved,jobDef,cleanJob),open=[],done=[];
  for(const [id,p] of Object.entries(s.active)){
    const j=jobDef(id)||s.ai.find(a=>a.job.id===id)?.job;if(!j)continue;
    // what is done, and what is asked now; what comes after is not told
    const steps=j.steps.slice(0,p.i+1).map((st,i)=>{const n=parts(st).length,got=Object.keys(p.k).length;
      return {text:st.text+(i===p.i&&n>1?' ('+got+' of '+n+')':''),done:i<p.i}});
    open.push({name:j.title,description:j.paper+(p.pay?' Pays '+p.pay+' setil.':''),steps,leads:[],gems:0,xp:0});
  }
  for(const [id,d] of Object.entries(s.done)){const title=jobDef(id)?.title||d.title;if(title)done.push({name:title,description:'',steps:[],leads:[],gems:0,xp:0})}
  return {open,done};
}
