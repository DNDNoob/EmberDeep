// You: the player's standing from the saves, the run going on, who they are in Aritor once made, and the crawler's sheet once signed.
// With the maze left out of the journal (scope.js) the page is the player's own in Ari: who they are and what the city's saves say of them.
import {head,sub,para,fact,esc,clock,day} from './blocks.js';
import {fmtMod} from '../bazaar-rules.js';
const sentence=s=>s?s[0].toUpperCase()+s.slice(1):'';

const signed=n=>(n>0?'+':n<0?'\u2212':'')+Math.abs(n);
// who they are in Ari (data.you.ari); the name is left out under a heading that already says it
function identity(a,heading){
  const out=['<div class="j-facts">'+(a.name===heading?'':fact('Name',a.name))+fact('People',a.people)+fact('Home',sentence(a.home))+'</div>',para(a.history)];
  if(a.wardrobe)out.push('<div class="j-facts">'+fact('Wardrobe',a.wardrobe.join(', '))+'</div>');
  for(const q of a.answers)out.push('<p><em>'+esc(q.label)+'.</em> '+esc(sentence(q.text))+'</p>');
  if(a.ties.length){out.push(sub('Ties'));for(const t of a.ties)out.push('<p class="j-entry"><b>'+esc(t.name)+'</b>, '+esc(t.who)+'. '+esc(t.note)+'</p>')}
  out.push(sub('A secret'),para(a.secret));
  return out;
}
function inAri({you,visited}){
  const out=[head(you.name)];
  if(!visited&&!you.ari)return [...out,'<p class="j-invite">Somewhere there is a place worth writing about. These pages are waiting for it.</p>'];
  if(you.ari)out.push(...identity(you.ari,you.name));
  const c=you.city,facts=[];
  if(c?.standing)facts.push(fact('Standing in the city',(c.standing.label||'')+' ('+signed(Math.round(+c.standing.score)||0)+')'));
  if(c?.purse)facts.push(fact('Purse',c.purse));
  if(c?.met)facts.push(fact('People met',c.met));
  if(c?.sketched)facts.push(fact('Plants and animals sketched',c.sketched));
  if(c?.visits)facts.push(fact('Visits',c.visits));
  if(facts.length)out.push(sub('In Aritor'),'<div class="j-facts">'+facts.join('')+'</div>');
  else out.push('<p><em>The city does not know you yet.</em></p>');
  for(const [title,list] of [['At the workbench',c?.crafts],['In the street and the field',c?.street]]){
    if(!list?.length)continue;
    out.push(sub(title));
    for(const k of list)out.push('<div class="j-entry">'+fact(k.name,'rank '+k.rank+', '+k.title)+'<small>'+esc(k.next?k.xp+' of '+k.next.at+'. Next you learn '+k.next.shows+'.':'There is nobody left to teach you.')+'</small></div>');
  }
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
    if(you.ari)out.push(head('In Aritor'),...identity(you.ari,you.name));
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
