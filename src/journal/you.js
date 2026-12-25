// You: the player's standing from the saves, the run going on, and the crawler's sheet once one has been signed. With the maze left out
// of the journal (scope.js) the page is the player's own in Ari: their name, and what the city's saves say of them.
import {head,sub,para,fact,esc,clock,day} from './blocks.js';
import {fmtMod} from '../bazaar-rules.js';

const signed=n=>(n>0?'+':n<0?'\u2212':'')+Math.abs(n);
function inAri({you,visited}){
  const out=[head(you.name)];
  if(!visited)return [...out,'<p class="j-invite">Somewhere there is a place worth writing about. These pages are waiting for it.</p>'];
  // (the player's Ari identity, you.ari, gets its own block here, between their name and what the city says of them)
  const c=you.city,facts=[];
  if(c?.standing)facts.push(fact('Standing in the city',(c.standing.label||'')+' ('+signed(Math.round(+c.standing.score)||0)+')'));
  if(c?.purse)facts.push(fact('Purse',c.purse));
  if(c?.met)facts.push(fact('People met',c.met));
  if(c?.sketched)facts.push(fact('Plants and animals sketched',c.sketched));
  if(c?.visits)facts.push(fact('Visits',c.visits));
  if(facts.length)out.push(sub('In Aritor'),'<div class="j-facts">'+facts.join('')+'</div>');
  else out.push('<p><em>The city does not know you yet.</em></p>');
  return out;
}

export default {
  id:'you',name:'You',order:10,
  visible:()=>true,
  blocks(data){
    if(!data.scope.maze)return inAri(data);
    const {you}=data,out=[head(you.name),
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
