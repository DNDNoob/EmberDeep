// Trade: your merchant rank, the last news you read, the market purse, what you carry, the prices you have seen and where goods come from. Draws data.trade (city-trade.js); no bookmark until there is some.
import {head,sub,empty,fact,para,esc} from './blocks.js';

const keeps=left=>left===null?'keeps well':left<=1?'will not keep till your next visit':'keeps '+left+' more days';

export default {
  id:'trade',name:'Trade',order:45,
  visible:({trade})=>!!trade,
  blocks({trade}){
    if(!trade)return [head('Trade'),empty('Your purse, your goods and the prices you have seen will be kept here.')];
    const m=trade.merchant,paper=trade.paper;
    const out=[head(m.name),'<div class="j-facts">'+fact('Rank',m.rank+', '+m.title)+
      fact('Progress',m.next?m.xp+' of '+m.next.at+' to '+m.next.title:'nothing left to learn')+'</div>',
      para('You can see '+m.sees+'.')];
    if(m.next)out.push(para('Next you will see '+m.next.sees+'.'));
    if(paper){
      out.push(head('The last news you read'),para(paper.title,'j-keep'));
      // the chances in brackets, explained once (only a paper read at merchant rank 3 or above has any)
      if(paper.stories.some(s=>s.lines.some(l=>/\(\d+%\)$/.test(l))))out.push('<p class="j-keep"><small>In brackets: how likely it is.</small></p>');
      for(const s of paper.stories)out.push('<div class="j-entry">'+sub(s.head)+'<p>'+esc(s.text)+'</p>'+s.lines.map(l=>'<p>'+esc(l)+'</p>').join('')+
        '<small>'+esc((s.mark==='rumor'?'Rumor':'News')+', from '+s.source)+'</small></div>');
    }
    out.push(head('Purse'),'<div class="j-facts">'+fact('Coin',trade.purse)+'</div>',sub('In your pack'));
    if(!trade.goods.length)out.push('<p><em>Nothing from the market.</em></p>');
    for(const g of trade.goods)out.push('<p class="j-entry">'+esc(g.n+' × '+g.name)+' <small>'+esc(keeps(g.left))+'</small></p>');
    if(trade.seen.length)out.push(head('Prices you have seen'));
    for(const t of trade.seen){
      out.push(sub(t.title));
      for(const r of t.rows)out.push('<div class="j-entry">'+fact(r.name,r.price)+'<small>'+esc([r.where,r.when].filter(Boolean).join(', '))+'</small></div>');
    }
    if(trade.regions.length)out.push(head('Where goods come from'));
    for(const r of trade.regions)out.push('<div class="j-entry">'+sub(r.name)+'<p>'+esc(r.land)+'</p><p>Sends '+esc(r.sends)+'.</p>'+
      (r.state?'<small>'+esc(r.state[0].toUpperCase()+r.state.slice(1)+(r.when?', '+r.when:''))+'</small>':'')+'</div>');
    return out;
  },
};
