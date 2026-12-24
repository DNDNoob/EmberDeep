// You: the player's standing from the saves, the run going on, and the crawler's sheet once one has been signed.
import {head,sub,para,fact,esc,clock,day} from './blocks.js';
import {fmtMod} from '../bazaar-rules.js';

export default {
  id:'you',name:'You',order:10,
  visible:()=>true,
  blocks({you}){
    const out=[head(you.name),
      '<div class="j-facts">'+fact('Level',you.level)+fact('Gems banked',you.gems.toLocaleString('en-US'))+
        fact('Best run',you.best?'Depth '+you.best.depth+', '+you.best.score.toLocaleString('en-US')+' points':'None finished yet')+
        fact('Deepest depth',you.deepest||'Not yet down')+'</div>'];
    const r=you.run;
    if(r)out.push('<div class="j-inset">'+'<h4 class="j-sub">This run</h4>'+fact('Depth',r.depth)+(r.floor?fact('Floor',r.floor):'')+
      fact('Gems',r.gems)+fact('Shards',r.shards+' / 3')+fact('Time',clock(r.time))+'</div>');
    const c=you.crawler;
    if(!c)return out;
    out.push(head('Crawler'),'<div class="j-facts">'+fact('Name',c.name)+fact('Calling','Level '+c.level+' '+c.race+' '+c.job)+
      fact('Experience',c.xp+(c.next?' / '+c.next:'')+' XP')+fact('Pit bouts',c.bouts.won+' won, '+c.bouts.lost+' lost')+'</div>');
    out.push('<div class="j-stats">'+c.stats.map(s=>'<div><b>'+esc(s.score)+'</b><span>'+esc(s.name)+'</span><i>'+esc(fmtMod(s.mod))+'</i></div>').join('')+'</div>');
    if(c.story.length){out.push(sub('Backstory'));for(const q of c.story)out.push('<p><em>'+esc(q.label)+'.</em> '+esc(q.text)+'</p>')}
    if(c.moments.length){out.push(sub('Moments'));for(const m of c.moments)out.push('<p class="j-entry">'+esc(m.text)+' <small>'+esc(day(m.at))+'</small></p>')}
    return out;
  },
};
