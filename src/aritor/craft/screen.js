// The workbench's screen (docs/aritor-craft.md "The screen"): what to make, of what, how fine and what it should be good at on one page, the bench's own
// shelf of raw materials on another, then three strokes against the swing of a marker, and what came of it. It is laid out in the bag's own sheet
// (../bag/screen.js sheet) and game.js holds the player for it the way it does for the bag. Every binding is a row in src/input.js, scene 'craft'.
//   createCraftScreen(parent,{craft(),bag(),canUse(),onOpen(),onClose(why),sfx}) -> {isOpen, open(), close(why), pad(hit,x,y), watch(), refresh(), el, mode}
import {actionPressed,controlLabel,currentDevice,noteDevice} from '../../input.js';
import {esc} from '../../gossip.js';
import {coinWords} from '../trade/coins.js';
import {sheet} from '../bag/screen.js';
import {icon} from '../bag/icons.js';
import {kindName,kindOrder} from '../bag/tags.js';
import {CAPACITY} from '../trade/account.js';
import {FORMS} from '../items/parts.js';
import {CRAFTS,STROKES} from './recipes.js';
import {thing} from './craft.js';

const WHY={poor:'You have not enough coin for it.',full:'Your pack is full. Make room for the materials first.',noTrade:'Nobody here will deal with you.',away:'You have stepped away from the bench.',rank:'That is beyond you yet.',none:'There is none of that here.',shut:'No trading just now.'};
const STAT={STR:'strength',DEX:'quickness',CON:'hardiness',INT:'wits',CHA:'charm'},cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const pct=x=>Math.round(x*100)+'%',signed=n=>(n<0?'−':'+')+Math.abs(n);
const WAIT=7,AFTER=520;   // sweeps before a stroke is let go by; how long the last one is looked at (ms)

const CSS=sheet('craft')+`
#craft .bg-worn .cr-opt{display:grid;grid-template-columns:30px 1fr 30px;align-items:center;border:1px solid #ffffff17;border-radius:7px;background:#ffffff0a;min-height:46px;flex:none}
#craft .cr-opt>div{text-align:center;padding:3px 2px;cursor:pointer}
#craft .cr-opt small{display:block;color:#bfae93;font-size:12px;line-height:1.25}
#craft .cr-opt b{font-weight:600;line-height:1.25}
#craft .cr-opt button{padding:0;height:100%;min-height:44px;border:0;background:none;color:#e2b860;font-size:19px}
#craft .cr-opt button[disabled]{opacity:.2}
#craft .cr-bill{border-top:1px solid #6d563166;padding-top:6px;margin-top:3px;flex:none}
#craft .cr-bill p{margin:2px 0;display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 10px;color:#dccfb8;line-height:1.35}
#craft .cr-bill p span:last-child{margin-left:auto;text-align:right;color:#ffe9c4}
#craft .cr-bill p.sum{border-top:1px solid #6d563166;padding-top:4px;color:#ffe9c4;font-weight:600}
#craft .cr-skill{border-top:1px solid #6d563166;padding-top:7px;margin-top:auto;flex:none}
#craft .cr-skill i{display:block;height:7px;border-radius:4px;background:#0d0908;border:1px solid #6d5631;overflow:hidden;margin:4px 0}
#craft .cr-skill i u{display:block;height:100%;background:#e2b860}
#craft .cr-skill small{color:#bfae93;font-size:12.5px;line-height:1.3;display:block}
#craft .bg-row.no b{color:#a3947c;font-weight:400}
#craft .cr-odds b{color:#ffdc9c}
#craft .cr-work,#craft .cr-out{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;min-height:0;overflow:auto;padding:10px}
#craft .cr-work{cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none}
#craft .cr-work h4,#craft .cr-out h4{font-size:13px}
#craft .cr-work .nm,#craft .cr-out .nm{font:600 25px Georgia,serif;color:#ffe6b8;line-height:1.2}
#craft .cr-bar{position:relative;width:min(620px,86vw);height:46px;border-radius:9px;border:1px solid #8a6c3f;background:linear-gradient(#0e0a09,#241812);overflow:hidden}
#craft .cr-band{position:absolute;top:0;bottom:0;background:linear-gradient(#ffb84a,#e0641c);box-shadow:0 0 22px #ff8a2e}
#craft .cr-mark{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2.5px;background:#fff6e2;box-shadow:0 0 7px #000}
#craft .cr-pips{display:flex;gap:12px}
#craft .cr-pips s{width:19px;height:19px;border-radius:50%;border:2px solid #8a6c3f;text-decoration:none}
#craft .cr-pips s.y{background:#ffc56b;border-color:#ffe6b8}
#craft .cr-pips s.n{background:#4a3a33;border-color:#6b584d}
#craft .cr-out p{margin:0;max-width:560px;line-height:1.45;color:#dccfb8}
#craft .cr-out p.hi{color:#ffe9c4}
#craft .cr-out .r-Uncommon{color:#a9dc93}#craft .cr-out .r-Rare{color:#93c4f7}#craft .cr-out .r-Epic{color:#d3b1fa}#craft .cr-out .r-Legendary{color:#ffc56b}
#craft .cr-out .bg-acts{flex-direction:row;justify-content:center;flex-wrap:wrap}
@media(max-width:760px),(max-height:520px){#craft .bg-worn .cr-opt,#craft .cr-bill,#craft .cr-skill{grid-column:1/-1}#craft .cr-skill{margin-top:0}#craft .cr-work,#craft .cr-out{gap:11px}}
/* a phone held upright: what can be made comes straight after the order, what it takes and what you know after that */
@media(max-width:760px) and (min-height:521px){#craft .cr-work{min-height:60vh}#craft header{position:relative;padding-right:48px}#craft header .bg-x{position:absolute;right:0;top:0}#craft header .bg-facts{order:1;flex:1 0 100%}
  #craft .bg-body{display:flex;flex-direction:column;gap:5px}#craft .bg-worn{display:contents}#craft .bg-main{order:1;margin-top:5px}#craft .cr-bill{order:2}#craft .cr-skill{order:3}}
@media(max-height:520px) and (min-width:640px){#craft .cr-out{justify-content:flex-start}}
`;

export function createCraftScreen(parent,{craft,bag=()=>null,canUse,onOpen=()=>{},onClose=()=>{},sfx=()=>{}}){
  const doc=parent.ownerDocument,win=doc.defaultView,now=()=>win.performance.now();
  let el=null,open=false,C=null,mode='order',side='',q=null,tag='',list=[],tags=[],row=0,said='',stick=[0,0],again=0,device='';
  const last={};   // the order last looked at, by craft
  let job=null,hits=[],band=[0,0],t0=0,ended=0,out=null;

  const shelf=()=>side==='shelf',crafts=()=>C.bench()?.crafts||[];
  function read(){
    if(shelf()){
      const c=q.craft,melts=C.melts(c).map(m=>({key:'melt:'+m.id,melt:m,name:'Melt your own: '+m.name.toLowerCase(),kind:'metal',price:m.total,locked:m.locked}));
      list=[...C.supplies(c).map(s=>({...s,key:s.good})),...melts];tags=[];
    }else{
      const all=C.shapes(q.craft).map(f=>({key:f,form:f,name:cap(FORMS[f].n),kind:FORMS[f].k}));
      tags=[...new Set(all.map(r=>r.kind))].sort((a,b)=>kindOrder(a)-kindOrder(b));if(tags.length<2)tags=[];if(tag&&!tags.includes(tag))tag='';
      list=tag?all.filter(r=>r.kind===tag):all;
      const i=list.findIndex(r=>r.form===q.form);if(i>=0)row=i;else{row=0;q=C.mend({...q,form:list[0].form})}
    }
    row=Math.max(0,Math.min(row,list.length-1));last[q.craft]=q;
  }

  /* ---------- drawing ---------- */
  const key=id=>controlLabel(id,device);
  const btn=(act,label,{id='',off=false,pressed,cls=''}={})=>'<button type="button" tabindex="-1" data-do="'+act+'"'+(cls?' class="'+cls+'"':'')+(off?' disabled':'')+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+esc(label)+(id&&device!=='touch'&&key(id)?' <small>('+esc(key(id))+')</small>':'')+'</button>';
  const opt=(id,label,value,n,k)=>'<div class="cr-opt">'+'<button type="button" tabindex="-1" aria-label="Previous" data-do="'+id+':-1"'+(n<2?' disabled':'')+'>‹</button><div data-do="'+id+':1"><small>'+esc(label)+(device!=='touch'&&k?' ('+esc(k)+')':'')+'</small><b>'+esc(value)+'</b></div><button type="button" tabindex="-1" aria-label="Next" data-do="'+id+':1"'+(n<2?' disabled':'')+'>›</button></div>';
  function head(){
    const b=C.bench();
    return '<header><h3>'+esc(b?.name&&crafts().length?cap(b.name):cap(CRAFTS[q.craft].at.replace(/^the /,'')))+'</h3><div class="bg-facts">Purse <b>'+esc(C.purse)+'</b> · Goods <b>'+(CAPACITY-C.room)+' of '+CAPACITY+'</b></div>'+
      crafts().map(c=>btn('craft:'+c,CRAFTS[c].name,{pressed:!shelf()&&q.craft===c})).join('')+btn('shelf','Materials',{pressed:shelf()})+btn('close','×',{cls:'bg-x'})+'</header>';
  }
  function skill(){
    const s=C.standing(q.craft),n=s.next,was=n?[0,50,150,300,500,750][s.rank]:0;
    return '<div class="cr-skill"><b>'+esc(s.name)+', rank '+s.rank+'</b><small>'+esc(s.title)+'</small><i><u style="width:'+(n?Math.round((s.xp-was)/(n.at-was)*100):100)+'%"></u></i><small>'+esc(n?s.xp+' of '+n.at+'. Next you learn '+n.shows+'.':'There is nobody left to teach you.')+'</small></div>';
  }
  const bill=(needs,fee,total,word='')=>'<div class="cr-bill"><h4>What it takes</h4>'+needs.map(n=>'<p><span>'+esc(n.name)+(n.n>1?' × '+n.n:'')+'<small> '+(n.have?'you carry '+n.have:'')+'</small></span><span>'+(n.short?(n.have?n.short+' more: ':'')+esc(coinWords(n.cost)):'have it')+'</span></p>').join('')+
    (word?'<p><small>'+esc(cap(word))+'</small></p>':'')+'<p><span>The bench and tools</span><span>'+esc(coinWords(fee))+'</span></p><p class="sum"><span>To pay</span><span>'+esc(coinWords(total))+'</span></p></div>';
  function odds(v){
    const o=v.odds,b=v.best;
    return '<p class="cr-odds"><b>'+pct(o.asked)+'</b> to come out as you want it, up to <b>'+pct(b.asked)+'</b> with a steady hand.'+(o.plainer?' '+pct(o.plainer)+' for something plainer.':'')+(o.spoiled?' '+pct(o.spoiled)+' spoiled.':'')+'</p>';
  }
  function drawOrder(){
    const v=C.view(q);if(!v)return '';
    const text='<div class="nm">'+esc(v.name)+'</div>'+v.lines.map(l=>'<p class="hi">'+esc(l)+'</p>').join('')+
      (v.locked?'<p>This takes '+esc(CRAFTS[q.craft].name.toLowerCase())+' rank '+v.locked+': '+esc(v.lockedTitle)+'. '+(v.aims.length>1||v.stuffs.length>1?'Try something plainer first.':'')+'</p>':odds(v)+'<p>A d20, '+signed(v.rank)+' for skill and '+signed(v.mod)+' for '+STAT[v.stat]+', against '+v.dc+'. Each good '+esc(CRAFTS[q.craft].stroke.one)+' adds 1.</p>');
    return '<div class="bg-body"><div class="bg-worn"><h4>Your order</h4>'+opt('stuff','Made of',v.stuffName,v.stuffs.length,key('craftStuff'))+opt('fine','How fine',v.fine,v.aims.length,key('craftPlainer')+' '+key('craftFiner'))+
      opt('want','Good for',v.wantName,v.wants.length,key('craftWant'))+bill(v.needs,v.fee,v.total,v.word)+skill()+'</div>'+
      '<div class="bg-main">'+(tags.length?'<div class="bg-bar bg-tags">'+btn('tag:','All',{pressed:!tag})+tags.map(t=>btn('tag:'+t,kindName(t),{pressed:tag===t})).join('')+'</div>':'')+
      '<div class="bg-list">'+list.map((r,i)=>{
        // (what cannot be made just so is priced as the nearest thing that can, and says what that is)
        const w=C.view(C.mend({...q,form:r.form})),note=[w.stuff!==q.stuff?'of '+w.stuffName:'',w.rarity!==q.rarity?w.fine:'',w.locked?'takes rank '+w.locked:''].filter(Boolean).join(' · ');
        return '<div role="button" class="bg-row'+(i===row?' on':'')+(w.locked?' no':'')+'" data-row="'+i+'">'+icon(r.kind)+'<div><b>'+esc(r.name)+'</b>'+(note?'<small>'+esc(note)+'</small>':'')+'</div><div class="p">'+esc(coinWords(w.total))+'</div></div>'}).join('')+'</div>'+
      '<div class="bg-say" role="status" aria-live="polite">'+esc(said)+'</div></div></div>'+
      '<div class="bg-det"><div class="bg-lines">'+text+'</div><div class="bg-acts">'+btn('make',v.locked?'Not yet':'Make it for '+coinWords(v.total),{id:v.locked?'':'craftDo',off:!!v.locked})+'</div></div>';
  }
  function drawShelf(){
    const r=list[row],m=r?.melt;let text='',acts='',left='';
    if(m){
      text='<div class="nm">'+esc(m.name)+'</div><p>The Smithing Guild worked it out in the thirty-sixth century: faddras, tonac and iron, in that order. One melt gives '+m.gives+' bars.</p>'+
        (m.locked?'<p>This takes smithing rank '+m.locked+': '+esc(m.lockedTitle)+'.</p>':'<p class="cr-odds"><b>'+pct(m.chance)+'</b> to come out right. If it does not, one bar can be saved.</p>');
      acts=btn('make',m.locked?'Not yet':'Melt it for '+coinWords(m.total),{id:m.locked?'':'craftDo',off:!!m.locked});left=bill(m.needs,m.fee,m.total);
    }else if(r){
      text='<div class="nm">'+esc(r.name)+'</div>'+(r.use.length?'<p>For things of '+esc(r.use.join(' and '))+'.'+(r.rank>C.standing(q.craft).rank?' It takes rank '+r.rank+' to work it.':'')+'</p>':'')+(r.melts.length?'<p>And for melting '+esc(r.melts.join(' and '))+'.</p>':'')+'<p>What you buy goes in with your goods, and any keeper of its trade will buy it back for less.</p>';
      acts=btn('make','Buy one for '+coinWords(r.price),{id:'craftDo'});left='<div class="cr-bill"><h4>Carried</h4><p><span>'+esc(r.name)+'</span><span>'+(r.have||'none')+'</span></p></div>';
    }
    return '<div class="bg-body"><div class="bg-worn"><h4>'+esc(CRAFTS[q.craft].name)+'</h4>'+left+skill()+'</div><div class="bg-main">'+
      '<div class="bg-list">'+list.map((r,i)=>'<div role="button" class="bg-row'+(i===row?' on':'')+(r.locked?' no':'')+'" data-row="'+i+'">'+icon(r.kind)+'<div><b>'+esc(r.name)+'</b>'+(r.have?'<small>you carry '+r.have+'</small>':'')+'</div><div class="p">'+esc(coinWords(r.price))+'</div></div>').join('')+'</div>'+
      '<div class="bg-say" role="status" aria-live="polite">'+esc(said)+'</div></div></div><div class="bg-det"><div class="bg-lines">'+text+'</div><div class="bg-acts">'+acts+'</div></div>';
  }
  const pips=()=>'<div class="cr-pips">'+Array.from({length:STROKES},(_,i)=>'<s class="'+(hits[i]===undefined?'':hits[i]?'y':'n')+'"></s>').join('')+'</div>';
  function drawWork(){
    const k=CRAFTS[job.q.craft].stroke,left=STROKES-hits.length;
    return '<div class="cr-work" data-stroke="1"><h4>'+esc(k.ask)+'</h4><div class="nm">'+esc(thing(job.q.form,job.q.stuff))+'</div>'+
      '<div class="cr-bar"><div class="cr-band" style="left:'+(band[0]*100).toFixed(2)+'%;width:'+(band[1]*100).toFixed(2)+'%"></div><div class="cr-mark"></div></div>'+pips()+
      '<p class="bg-none" style="padding:0">'+esc(said||(device==='touch'?'Tap':'Press '+key('craftDo'))+' when the mark is over the bright part. '+(left===1?'One':['','One','Two','Three'][left])+' '+k.one+(left===1?'':k.one==='touch'||k.one==='stitch'?'es':'s')+' to go.')+'</p></div>';
  }
  function drawOut(){
    const o=out,s=CRAFTS[q.craft].stroke,sum='You rolled '+o.roll+', '+signed(o.rank)+' for skill, '+signed(o.mod)+' for '+STAT[o.stat]+' and '+signed(o.strokes)+' for good '+(s.one==='touch'||s.one==='stitch'?s.one+'es':s.one+'s')+': '+o.total+' against '+o.dc+'.';
    const top=o.spoiled?'Spoiled':o.great?'Better than you meant it':o.rarity<o.asked?'Not quite what you meant':'Just as you meant it';
    return '<div class="cr-out"><h4>'+esc(top)+'</h4><div class="nm'+(o.spoiled?'':' r-'+esc(o.fine))+'">'+esc(o.spoiled?'It cracks in your hands':o.name)+'</div>'+
      (o.spoiled?'<p>'+esc(o.back.length?'You save '+o.back.join(' and ')+'. The rest goes in the scrap bin.':'There is nothing left worth saving.')+'</p>':'<p>'+esc(o.fine)+'</p>'+o.lines.map(l=>'<p class="hi">'+esc(l)+'</p>').join('')+'<p>'+esc(o.about)+'</p>')+
      '<p>'+esc(sum)+'</p><p>'+esc(CRAFTS[q.craft].name+' +'+o.xp+'.'+(o.rose?' Rank '+o.rose.rank+': '+o.rose.title+'. You now know '+o.rose.shows+'.':''))+'</p>'+
      '<div class="bg-acts">'+(o.id&&o.wear&&!o.worn?btn('wear','Put it on',{id:'craftWear'}):'')+btn('again','Back to the bench',{id:'craftDo'})+'</div><div class="bg-say" role="status" aria-live="polite">'+esc(said)+'</div></div>';
  }
  const hints=()=>(mode==='order'?[[device==='controller'?'Stick or D-pad':key('craftUp')+' '+key('craftDown'),'choose'],...(shelf()?[]:[[key('craftPlainer')+' '+key('craftFiner'),'how fine'],[key('craftStuff'),'made of'],[key('craftWant'),'good for'],...(tags.length?[[key('craftTagPrev')+' '+key('craftTagNext'),'kind']]:[])]),[key('craftSide'),shelf()?'back to work':'materials'],[key('craftClose'),'close']]:mode==='work'?[[key('craftDo'),'now'],[key('craftClose'),'leave it to luck']]:[[key('craftClose'),'close']])
    .map(([k,t])=>'<b>'+esc(k)+'</b> '+esc(t)).join(' &nbsp; ');
  function build(){
    device=currentDevice();if(mode==='order')read();
    const scroll=el.querySelector('.bg-list')?.scrollTop||0,whole=el.firstChild?.scrollTop||0;
    el.innerHTML='<div class="bg-box" role="dialog" aria-modal="true" aria-label="The workbench" tabindex="-1">'+head()+(mode==='work'?drawWork():mode==='out'?drawOut():shelf()?drawShelf():drawOrder())+'<div class="bg-hint">'+(device==='touch'?'':hints())+'</div></div>';
    if(mode!=='order')for(const b of el.querySelectorAll('header [data-do]:not([data-do=close])'))b.disabled=true;
    const L=el.querySelector('.bg-list');if(L)L.scrollTop=scroll;el.firstChild.scrollTop=mode==='order'?whole:0;
    if(mode==='work')mark();
  }
  const draw=()=>{build();el.querySelector('.bg-row.on')?.scrollIntoView?.({block:'nearest'})};

  /* ---------- the order ---------- */
  function set(part){q=C.mend({...q,...part});said='';sfx('pick')}
  const turn=(l,at,d)=>l[(l.indexOf(at)+d+l.length)%l.length];
  function change(id,d){
    if(shelf()||mode!=='order')return;const v=C.view(q);if(!v)return;
    if(id==='stuff')set({stuff:turn(v.stuffs,q.stuff,d)});else if(id==='want')set({want:turn(v.wants,q.want,d)});
    else{const i=v.aims.indexOf(q.rarity)+d;if(i>=0&&i<v.aims.length)set({rarity:v.aims[i]})}
  }
  function move(d){row=Math.max(0,Math.min(list.length-1,row+d));if(shelf())said='';else set({form:list[row].form})}
  function go(to){if(mode!=='order')return;if(to==='shelf')side='shelf';else{side='';if(to!==q.craft)q=last[to]||C.order(to);tag=''}row=0;said='';sfx('pick')}
  const refuse=why=>{sfx('seal');said=WHY[why]||WHY.none};
  function make(){
    if(shelf()){
      const r=list[row];if(!r)return;
      if(r.melt){const m=C.melt(r.melt.id);if(!m.ok)return refuse(m.why);sfx(m.good?'aritorAnvil':'aritorBellows');said=m.good?'It runs red and clean. '+m.made+(m.made===1?' bar of ':' bars of ')+m.name.replace(/ bar$/,'')+' go in with your goods.':'It goes dull too soon. You save one bar of it.';return}
      const b=C.buy(r.good);if(!b.ok)return refuse(b.why);sfx('key');said=r.name+': yours for '+coinWords(b.price)+'.';return;
    }
    const v=C.view(q);if(!v)return refuse('away');if(v.locked)return refuse('rank');
    const b=C.begin(q);if(!b.ok)return refuse(b.why);
    job=b.job;hits=[];mode='work';said='';aim();sfx('aritorBellows',{vol:0.5});
  }

  /* ---------- the strokes ---------- */
  function aim(){band=[0.06+Math.random()*(0.88-job.band),job.band];t0=now()}
  // back and forth, a sweep at a time
  const at=()=>{const u=(now()-t0)/1000/job.sweep%2;return u<1?u:2-u};
  function mark(){const m=el.querySelector('.cr-mark');if(m)m.style.left=(at()*100).toFixed(2)+'%'}
  function stroke(){
    if(mode!=='work'||ended)return;
    const p=at(),good=p>=band[0]-0.006&&p<=band[0]+band[1]+0.006,k=CRAFTS[job.q.craft].stroke;
    hits.push(good);sfx(good?k.snd:k.miss);said='';
    if(hits.length>=STROKES){ended=now();build();const m=el.querySelector('.cr-mark');if(m)m.style.left=(p*100).toFixed(2)+'%';return}
    aim();build();
  }
  function done(){
    ended=0;out=C.finish(job,hits.filter(Boolean).length);job=null;mode='out';said='';
    sfx(out.spoiled?'aritorCrash':out.rarity>=out.asked?'ding':'key',out.spoiled?{vol:0.4}:undefined);
  }
  function wear(){
    if(mode!=='out'||!out.id||out.worn)return;const r=bag()?.put('gear:'+out.id);
    if(!r?.ok){sfx('seal');said=r?.why==='locked'?r.name+' will not come off. It is cursed.':'That will not go on just now.';return}
    out.worn=true;sfx('key');said='You put it on.'+(r.old?' '+r.old+' goes back in the bag.':'');
  }
  function doing(a){
    if(a==='close')return leave();
    if(mode==='work'){return}
    if(mode==='out'){if(a==='wear')wear();else if(a==='again'){mode='order';out=null;said=''}return}
    if(a==='make')make();else if(a==='shelf')go('shelf');else if(a.startsWith('craft:'))go(a.slice(6));
    else if(a.startsWith('tag:')){tag=a.slice(4);said='';sfx('pick')}
    else{const [id,d]=a.split(':');change(id,+d)}
  }
  // out of the work with whatever luck gives; out of the result, back to the bench; and else shut
  function leave(){if(mode==='work'){done();return}if(mode==='out'){mode='order';out=null;said='';return}close('user')}
  const act=id=>{
    if(id==='craftClose')leave();
    else if(mode==='work'){if(id==='craftDo')stroke();return}
    else if(mode==='out'){if(id==='craftDo')doing('again');else if(id==='craftWear')wear()}
    else if(id==='craftUp')move(-1);else if(id==='craftDown')move(1);else if(id==='craftPlainer')change('fine',-1);else if(id==='craftFiner')change('fine',1);
    else if(id==='craftStuff')change('stuff',1);else if(id==='craftWant')change('want',1);else if(id==='craftDo')make();
    else if(id==='craftSide'){const l=[...crafts(),'shelf'],i=l.indexOf(shelf()?'shelf':q.craft);go(l[(i+1)%l.length])}
    else if(id==='craftTagPrev'||id==='craftTagNext'){if(tags.length&&!shelf()){tag=turn(['',...tags],tag,id==='craftTagNext'?1:-1);said='';sfx('pick')}}
    if(open)draw();
  };
  const KEYS=['craftClose','craftUp','craftDown','craftPlainer','craftFiner','craftTagPrev','craftTagNext','craftDo','craftStuff','craftWant','craftWear','craftSide'];

  function build_(){
    const st=doc.createElement('style');st.textContent=CSS;doc.head.appendChild(st);
    el=doc.createElement('div');el.id='craft';el.className='hidden';parent.appendChild(el);
    el.addEventListener('pointerdown',e=>{e.stopPropagation();if(mode==='work'&&e.target.closest('[data-stroke]')){e.preventDefault();stroke()}});
    el.addEventListener('click',e=>{
      e.stopPropagation();
      const b=e.target.closest('[data-do]'),r=e.target.closest('[data-row]');
      if(b){if(b.disabled)return;doing(b.dataset.do);if(open)build();return}
      if(r&&mode==='order'){row=+r.dataset.row;if(shelf())said='';else set({form:list[row].form});build();return}
      if(e.target===el&&mode==='order')close('user');
    });
    for(const t of ['touchstart','touchmove','touchend','mousedown','mouseup','wheel'])el.addEventListener(t,e=>e.stopPropagation(),{passive:true});
  }
  // first in line for every key press while it is up
  win.addEventListener('keydown',e=>{
    if(!open||e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopImmediatePropagation();
    const id=KEYS.find(k=>actionPressed(k,e,'craft'));if(!id)return;
    e.preventDefault();
    if(e.repeat&&!['craftUp','craftDown'].includes(id))return;
    noteDevice('keyboard');act(id);
  },true);

  function start(){
    if(open||!canUse())return false;
    C=craft();const b=C?.bench();if(!b)return false;
    if(!el)build_();
    open=true;mode='order';side='';said='';tag='';stick=[1,1];job=out=null;ended=0;
    q=last[b.crafts[0]]||C.order(b.crafts[0]);q=C.mend(q);
    onOpen();el.classList.remove('hidden');draw();el.firstChild.focus({preventScroll:true});sfx('key');
    return true;
  }
  function close(why='user'){
    if(!open)return;
    // (work that is broken off still comes to something)
    if(job){C.finish(job,hits.filter(Boolean).length,true);job=null}
    open=false;C=null;mode='order';ended=0;el.classList.add('hidden');el.innerHTML='';
    onClose(why);
  }
  return {
    get isOpen(){return open},get el(){return el},get mode(){return mode},open:start,close,
    // once a frame: the mark swings, the last stroke is looked at for a moment, and the hints follow the device in use
    watch(){
      if(!open)return;if(!craft()||!C.bench()){close('auto');return}
      if(mode==='work'){
        if(ended){if(now()-ended>AFTER){done();build()}}
        else if((now()-t0)/1000>job.sweep*WAIT){hits.push(false);sfx(CRAFTS[job.q.craft].stroke.miss);if(hits.length>=STROKES)ended=now();else aim();build()}
        else mark();
      }else if(currentDevice()!==device)build();
    },
    refresh(){if(open)build()},
    // for tests and pictures: where the mark and the bright part are
    get swing(){return job&&!ended?{at:at(),band:band.slice()}:null},
    pad(hit,x,y){
      if(!open)return;
      const sx=Math.abs(x)>0.6?Math.sign(x):0,sy=Math.abs(y)>0.6?Math.sign(y):0,was=stick;stick=[sx,sy];
      const id=KEYS.find(hit);if(id){act(id);return}
      if(sy&&(!was[1]||now()>again)){again=now()+(was[1]?110:420);act(sy<0?'craftUp':'craftDown')}
      else if(sx&&!was[0])act(sx<0?'craftPlainer':'craftFiner');
    },
  };
}
