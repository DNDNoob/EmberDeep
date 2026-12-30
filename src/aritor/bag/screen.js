// The bag's screen (docs/aritor-bag.md "The screen"): what is worn on the left, what is carried on the right, sorted by tags, and beside a keeper a second
// side for selling, one, a whole stack, or everything a tag covers, and a third for the made things they have out today (../items/). game.js says when it may open and holds the player the way the journal does
// (alone the city waits, a shared game goes on). Every binding is a row in src/input.js, scene 'bag'. All text is escaped here.
//   createBagScreen(parent,{bag(),canUse(),onOpen(),onClose(why),sfx}) -> {isOpen, open(), close(why), pad(hit,x,y), watch(), refresh(), el}
import {actionPressed,controlLabel,currentDevice,noteDevice} from '../../input.js';
import {esc} from '../../gossip.js';
import {coinWords} from '../trade/coins.js';
import {itemLines,diceText} from '../../market-library.js';
import {SORTS} from './bag.js';
import {tagName} from './tags.js';
import {icon} from './icons.js';

const ARM=6000,SHOW=240;   // how long a second press is waited for; how many rows are drawn (a tag narrows a longer list)
const things=n=>n===1?'1 thing':n+' things';
const lower=s=>s.charAt(0).toLowerCase()+s.slice(1);
const WHY={full:'There is no room among your goods for what you would take off.',none:'That will not go on.',noTrade:'The keeper will not trade with you.',shut:'No trading just now.',away:'There is nobody here to trade with.',poor:'You have not enough coin for it.',gone:'Somebody has had it already.'};

// (the workbench's screen, ../craft/screen.js, wears the same clothes: sheet(id) is this for another element)
const CSS=`
#bag{position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;background:#07060899;font:500 14px 'Segoe UI',sans-serif;color:#efe4d0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#bag.hidden{display:none}
#bag *{box-sizing:border-box}
#bag .bg-box{width:min(980px,96vw);height:min(660px,94vh);height:min(660px,94dvh);display:flex;flex-direction:column;background:linear-gradient(#231a16f7,#171110f7);border:1px solid #a5854f;border-radius:10px;box-shadow:0 0 0 4px #120d0bcc,0 0 0 5px #6d5631,0 14px 60px #000c;padding:14px 16px 10px;outline:none}
#bag header{display:flex;align-items:baseline;gap:8px 18px;flex-wrap:wrap;border-bottom:1px solid #6d563188;padding-bottom:8px}
#bag h3{margin:0;font:600 23px Georgia,serif;letter-spacing:.04em;color:#ffdc9c}
#bag .bg-facts{color:#d9cbb2;flex:1}
#bag .bg-facts b{color:#ffe9c4;font-weight:600}
#bag button{font:inherit;color:#ffe9c4;background:#3a2b20;border:1px solid #8a6c3f;border-radius:6px;padding:5px 11px;cursor:pointer;text-shadow:none;box-shadow:none;letter-spacing:0}
#bag button:hover{background:#4b3828}
#bag button[disabled]{opacity:.45;cursor:default}
#bag button[aria-pressed=true],#bag button[aria-selected=true]{background:#e2b860;color:#1d1409;border-color:#f5d690;font-weight:600}
#bag .bg-x{padding:2px 10px;font-size:17px}
#bag .bg-body{flex:1;min-height:0;display:grid;grid-template-columns:236px 1fr;gap:14px;padding-top:10px}
#bag .bg-worn{display:flex;flex-direction:column;gap:5px;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:#8a6c3f #1a1311}
#bag h4{margin:0 0 3px;font:600 12px 'Segoe UI',sans-serif;letter-spacing:.09em;color:#d7b377;text-transform:uppercase}
#bag .bg-slot,#bag .bg-row{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:0 9px;text-align:left;border:1px solid #ffffff17;border-radius:7px;background:#ffffff0a;padding:3px 9px 3px 5px;cursor:pointer;min-height:43px}
#bag .bg-slot.on,#bag .bg-row.on{border-color:#ffd98a;box-shadow:0 0 0 1px #ffd98a;background:#ffdc9c1f}
#bag svg{width:26px;height:26px;fill:none;stroke:#d9b878;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round;justify-self:center}
#bag .bg-slot.empty svg{opacity:.45}
#bag .bg-slot small,#bag .bg-row small{display:block;color:#bfae93;font-size:12px;line-height:1.25}
#bag .bg-slot b,#bag .bg-row b{font-weight:600;line-height:1.25}
#bag .bg-slot.empty b{color:#a3947c;font-weight:400}
#bag .bg-worn h4 span{float:right;letter-spacing:0;text-transform:none;font-weight:600;color:#ffe9c4;font-size:13px}
#bag .bg-main{display:flex;flex-direction:column;min-height:0;min-width:0;gap:8px}
#bag .bg-bar{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
#bag .bg-bar button{padding:3px 9px;font-size:13px}
#bag .bg-bar .bg-gap{flex:1}
#bag .bg-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:4px;padding:2px;scrollbar-width:thin;scrollbar-color:#8a6c3f #1a1311}
#bag .bg-list h4{margin:7px 0 1px 3px}
#bag .bg-row{min-height:42px}
#bag .bg-row .n{color:#ffe9c4;font-weight:600}
#bag .bg-row .p{text-align:right;color:#ffdc9c}
#bag .bg-none{color:#bfae93;padding:18px 8px;line-height:1.5}
#bag .r-Uncommon b{color:#a9dc93}#bag .r-Rare b{color:#93c4f7}#bag .r-Epic b{color:#d3b1fa}#bag .r-Legendary b{color:#ffc56b}
#bag .bg-det{border-top:1px solid #6d563188;padding-top:8px;display:grid;grid-template-columns:1fr auto;gap:4px 14px;min-height:92px}
#bag .bg-det .nm{font:600 17px Georgia,serif;color:#ffe6b8}
#bag .bg-det p{margin:1px 0;line-height:1.4;color:#dccfb8}
#bag .bg-det p.hi{color:#ffe9c4}
#bag .bg-acts{display:flex;flex-direction:column;gap:5px;align-items:stretch;min-width:150px}
#bag .bg-say{min-height:19px;color:#ffd58a}
#bag .bg-hint{color:#b5a68d;font-size:12.5px;text-align:center;padding-top:5px}
#bag .bg-hint b{color:#e8dcc8;font-weight:600}
@media(max-width:760px),(max-height:520px){
  #bag .bg-box{width:100vw;height:100vh;height:100dvh;border-radius:0;padding:8px 10px;overflow:auto;box-shadow:none}
  #bag h3{font-size:19px}
  #bag .bg-body{grid-template-columns:minmax(0,1fr);gap:8px;flex:none}
  #bag .bg-worn{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));overflow:visible}
  #bag .bg-worn h4{grid-column:1/-1}
  #bag .bg-list{flex:none;overflow:visible}
  #bag .bg-det{position:sticky;bottom:-8px;z-index:1;background:#1b1412;margin:0 -10px -8px;padding:8px 10px;min-height:0;flex:none}
  #bag header{flex:none}
  #bag .bg-tags{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;flex:none}
  #bag .bg-tags button{white-space:nowrap;flex:none}
  #bag .bg-tags .bg-gap{display:none}
  #bag .bg-det{grid-template-columns:1fr}
  #bag .bg-acts{min-width:0;flex-flow:row wrap}
  #bag .bg-acts>*{flex:1 1 auto}
  #bag .bg-det .bg-lines{max-height:30vh;overflow:auto}
  #bag .bg-hint{display:none}
}
@media(max-height:520px) and (min-width:640px){
  #bag .bg-box{overflow:hidden}
  #bag .bg-body{grid-template-columns:200px minmax(0,1fr);flex:1}
  #bag .bg-worn{display:flex;overflow:auto}
  #bag .bg-worn h4,#bag .bg-slot{flex:none}
  #bag .bg-list{flex:1;overflow:auto}
  #bag .bg-say:empty{display:none}
  #bag .bg-det{position:static;margin:0;padding:6px 0 0;grid-template-columns:1fr auto}
  #bag .bg-det .bg-lines{max-height:80px}
  #bag .bg-acts{flex-flow:row;align-items:flex-start}
  #bag .bg-acts>*{flex:none}
}
@media(pointer:coarse){#bag button{min-height:38px}#bag .bg-bar button{min-height:36px;padding:3px 12px}}
`;

export const sheet=id=>CSS.replaceAll('#bag','#'+id);

export function createBagScreen(parent,{bag,canUse,onOpen=()=>{},onClose=()=>{},sfx=()=>{}}){
  const doc=parent.ownerDocument,win=doc.defaultView,now=()=>win.performance.now();
  let el=null,open=false,B=null,side='carry',zone='list',row=0,slot=0,tag='',armed=null,said='',keeper=null,list=[],tags=[],stick=[0,0],again=0,device='';

  const slots=()=>B.slots(),current=()=>list[row]||null;
  const selling=()=>side==='sell',buying=()=>side==='buy';
  let wares=[];   // what the keeper here has out
  // what "sell all" would take: everything shown but what is being kept
  const free=()=>list.filter(r=>!r.kept).map(r=>({key:r.key,n:r.n}));
  const line=t=>{said=t};

  // the pieces on the counter go by the same order as the bag
  const sorted=l=>{const by=B.sort;return [...l].sort((a,b)=>by==='name'?a.name.localeCompare(b.name):by==='worth'?b.price-a.price:a.price-b.price)};
  function read(){
    keeper=B.keeper();
    wares=keeper?B.wares():[];
    if(side==='sell'&&!keeper||buying()&&!wares.length)side='carry';
    const all=buying()?sorted(wares):B.rows({keeper:selling()?keeper:null});
    if(buying())B.look();
    tags=B.tags(all);
    if(tag&&!tags.some(t=>t.tag===tag))tag='';
    list=tag?all.filter(r=>r.tags.includes(tag)):all;
    row=Math.max(0,Math.min(row,list.length-1));
    if(selling()||buying())zone='list';
  }

  /* ---------- drawing ---------- */
  const key=id=>controlLabel(id,device);
  const btn=(act,label,{id='',off=false,pressed,cls=''}={})=>'<button type="button" tabindex="-1" data-bag="'+act+'"'+(cls?' class="'+cls+'"':'')+(off?' disabled':'')+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+esc(label)+(id&&key(id)?' <small>('+esc(key(id))+')</small>':'')+'</button>';
  const keeps=r=>r.left===null?'':r.left<=1?'Will not keep past today':'Keeps '+r.left+' more days';
  function slotHtml(s,i){
    const on=zone==='slots'&&i===slot,it=s.item;
    return '<div role="button" class="bg-slot'+(on?' on':'')+(s.id?'':' empty')+(it&&it.rarity!=='Common'?' r-'+esc(it.rarity):'')+'" data-slot="'+i+'">'+icon(s.slot)+'<div><small>'+esc(s.name)+'</small><b>'+esc(s.id?it?.name||'Something put away':'nothing')+'</b></div></div>';
  }
  function rowHtml(r,i){
    const on=zone==='list'&&i===row,note=[r.rarity,r.kept?'keeping':'',r.left!==null&&r.left<=2?keeps(r):''].filter(Boolean).join(' · ');
    return '<div role="button" class="bg-row'+(on?' on':'')+(r.rarity?' r-'+esc(r.rarity):'')+'" data-row="'+i+'">'+icon(r.kind)+'<div><b>'+esc(r.name)+'</b>'+(note?'<small>'+esc(note)+'</small>':'')+'</div><div class="'+(selling()||buying()?'p':'n')+'">'+
      (buying()?esc(coinWords(r.price)):selling()?esc(coinWords(r.price))+(r.n>1?'<small>× '+r.n+'</small>':''):r.n>1?'× '+r.n:'')+'</div></div>';
  }
  function listHtml(){
    if(!list.length)return '<div class="bg-none">'+(selling()?'You carry nothing this keeper buys.':tag?'Nothing of that kind.':'Your bag is empty. What you buy at the stalls and what you win goes in here.')+'</div>';
    let out='',kind=null;const heads=B.sort==='kind'&&!tag&&!buying();
    list.slice(0,SHOW).forEach((r,i)=>{if(heads&&r.kind!==kind){kind=r.kind;out+='<h4>'+esc(B.kindName(kind))+'</h4>'}out+=rowHtml(r,i)});
    if(list.length>SHOW)out+='<div class="bg-none">And '+(list.length-SHOW)+' more. Pick a tag to narrow it down.</div>';
    return out;
  }
  function detail(){
    if(zone==='slots'){
      const s=slots()[slot],it=s.item;
      if(!s.id)return ['<div class="nm">'+esc(s.name)+'</div><p>Nothing here. Whatever you put on goes to its own place.</p>',''];
      return ['<div class="nm">'+esc(it?.name||'Something put away')+'</div>'+(it?itemLines(it).map(l=>'<p class="hi">'+esc(l)+'</p>').join('')+'<p>'+esc(it.description)+'</p>':'')+
        (it?.locked?'<p class="hi">Cursed: it stays on.</p>':it?.destroyOnUnequip?'<p class="hi">Cursed: it will not survive being taken off.</p>':''),
        it?.locked?'':btn('pick',armed?.act==='off'?'Yes, destroy it':'Take off',{id:'bagPick'})];
    }
    const r=current();if(!r)return ['',''];
    const worn=r.wear&&slots().find(s=>s.slot===r.wear),kept=btn('keep',r.kept?'Stop keeping':'Keep',{id:'bagKeep'});
    const text='<div class="nm">'+esc(r.name)+(r.n>1?' × '+r.n:'')+'</div>'+r.lines.map(l=>'<p class="hi">'+esc(l)+'</p>').join('')+
      (r.wear?'<p>'+esc(B.slotName(r.wear))+(worn?.item?': you wear '+esc(worn.item.name)+(itemLines(worn.item).length?' ('+esc(itemLines(worn.item).join('; '))+')':''):': nothing on')+'</p>':'')+
      (r.about?'<p>'+esc(r.about)+'</p>':'')+'<p>'+esc([...r.tags.map(tagName),keeps(r),r.kept?'You are keeping this, so it is never sold with the rest':''].filter(Boolean).join(' · '))+'</p>';
    if(buying())return [text,btn('pick',(armed?.act==='buy'?'Press again: ':'Buy for ')+coinWords(r.price),{id:'bagPick'})+(r.wear?btn('stack',armed?.act==='wear'?'Press again':'Buy and put on',{id:'bagStack'}):'')];
    if(!selling())return [text,(r.wear?btn('pick','Put on',{id:'bagPick'}):'')+(r.unknown?'':kept)];
    const all=r.n>1?B.sale(keeper,[{key:r.key,n:r.n}]).setil:0;
    return [text,btn('pick',(armed?.act==='one'?'Press again: ':'Sell 1 for ')+coinWords(r.price),{id:'bagPick',off:r.kept})+
      (r.n>1?btn('stack',(armed?.act==='stack'?'Press again: ':'Sell '+r.n+' for ')+coinWords(all),{id:'bagStack',off:r.kept}):'')+kept];
  }
  function build(){
    device=currentDevice();read();
    const w=B.gear,[text,acts]=detail(),pads=el.querySelector('.bg-list')?.scrollTop||0,whole=el.firstChild?.scrollTop||0,along=el.querySelector('.bg-tags')?.scrollLeft||0,arms=w.weapon;
    const all=selling()?free():[],sum=all.length?B.sale(keeper,all):{n:0,setil:0};
    const sort=btn('sort','Sort: '+SORTS.find(([k])=>k===B.sort)[1],{id:'bagSort'});
    const what=tag?lower(tagName(tag)):'everything shown';
    el.innerHTML='<div class="bg-box" role="dialog" aria-modal="true" aria-label="Your bag" tabindex="-1"><header><h3>Your bag</h3><div class="bg-facts">Purse <b>'+esc(B.purse)+'</b> · Goods <b>'+B.used+' of '+B.capacity+'</b></div>'+
      btn('carry','Carried',{pressed:side==='carry'})+(keeper?btn('sell','Sell here: '+keeper.title,{pressed:selling()}):'')+(wares.length?btn('buy','For sale here: '+wares.length,{pressed:buying()}):'')+btn('close','×',{cls:'bg-x'})+'</header>'+
      '<div class="bg-body"><div class="bg-worn"><h4>Worn <span>Armor '+w.armor+(w.less?', '+w.less+' less a hit':'')+(arms?' · '+esc(diceText(arms.dice)):'')+'</span></h4>'+slots().map(slotHtml).join('')+'</div>'+
      '<div class="bg-main"><div class="bg-bar bg-tags">'+(tags.length?(device==='touch'?sort:'')+btn('tag:','All',{pressed:!tag})+tags.map(t=>'<button type="button" tabindex="-1" data-bag="tag:'+esc(t.tag)+'" aria-pressed="'+(t.tag===tag)+'">'+esc(t.name)+' '+t.n+'</button>').join('')+'<span class="bg-gap"></span>'+(device==='touch'?'':sort):'')+'</div>'+
      '<div class="bg-list">'+listHtml()+'</div>'+
      (selling()&&sum.n?'<div class="bg-bar">'+btn('all',armed?.act==='all'?'Press again to sell '+things(sum.n)+' for '+coinWords(sum.setil):'Sell '+(tag?'all '+what:what)+': '+things(sum.n)+' for '+coinWords(sum.setil),{id:'bagAll',pressed:armed?.act==='all'})+'</div>':'')+
      '<div class="bg-say" role="status" aria-live="polite">'+esc(said)+'</div></div></div>'+
      '<div class="bg-det"><div class="bg-lines">'+text+'</div><div class="bg-acts">'+acts+'</div></div>'+
      '<div class="bg-hint">'+(device==='touch'?'':hints())+'</div></div>';
    const L=el.querySelector('.bg-list');L.scrollTop=pads;el.firstChild.scrollTop=whole;el.querySelector('.bg-tags').scrollLeft=along;
  }
  const hints=()=>[['arrows',device==='controller'?'Stick or D-pad':'Arrows','choose'],['',key('bagTagPrev')+' '+key('bagTagNext'),'tag'],['',key('bagSort'),'sort'],...(keeper?[['',key('bagSide'),{sell:'sell here',buy:'for sale here',carry:'carried'}[nextSide()]]]:[]),['',key('bagClose'),'close']]
    .map(([,k,t])=>'<b>'+esc(k)+'</b> '+esc(t)).join(' &nbsp; ');
  // the row that is chosen, in view: on a phone held upright the box below lies over the list, and is taller for a thing with a long story
  const show=()=>{
    const on=el.querySelector('.on'),d=el.querySelector('.bg-det');on?.scrollIntoView?.({block:'nearest'});
    if(on?.classList?.contains('bg-row')&&d?.getBoundingClientRect){const over=on.getBoundingClientRect().bottom+4-d.getBoundingClientRect().top;if(over>0)el.firstChild.scrollTop+=over}
  };
  const draw=()=>{build();show()};

  /* ---------- doing ---------- */
  const disarm=()=>{armed=null};
  // a step that cannot be taken back is asked for twice
  function twice(act,ask){if(armed?.act===act&&now()-armed.t<ARM){armed=null;return true}armed={act,t:now()};line(ask);sfx('pick');return false}
  const refuse=r=>{sfx('seal');line(r.why==='locked'?r.name+' will not come off. It is cursed.':WHY[r.why]||WHY.none)};
  function pick(){
    if(zone==='slots'){
      const s=slots()[slot];if(!s.id){sfx('seal');line('There is nothing on there.');return}
      if(s.item?.destroyOnUnequip&&!s.item.locked&&!twice('off',s.item.name+' will be lost if you take it off. Press again to do it.'))return;
      const r=B.off(s.slot);disarm();if(!r.ok)return refuse(r);
      sfx('key');line(r.destroyed?r.name+' comes apart in your hands.':'You take off '+r.name+'.');return;
    }
    const r=current();if(!r)return;
    if(buying())return buy(r,false);
    if(!selling()){
      if(!r.wear){sfx('seal');line(r.name+' is not something you wear.');return}
      const q=B.put(r.key);if(!q.ok)return refuse(q);
      sfx('key');line('You put on '+q.name+'.'+(q.old?' '+q.old+' goes back in the bag.':''));return;
    }
    sale([{key:r.key,n:1}],'one',r);
  }
  function stack(){const r=current();if(buying()){if(r?.wear)buy(r,true)}else if(selling()&&r&&r.n>1)sale([{key:r.key,n:r.n}],'stack',r)}
  // there is one of each, and a keeper gives less than half of it back: so it is asked for twice
  function buy(r,on){
    if(!twice(on?'wear':'buy',(on?'Press again to buy it and put it on, for ':'Press again to buy it, for ')+coinWords(r.price)+'.'))return;
    const q=B.buy(r.key);if(!q.ok)return refuse(q);
    sfx('ding');line('You buy '+q.name+' for '+coinWords(q.price)+'.');
    if(!on)return;
    const p=B.put('gear:'+q.id);if(!p.ok){refuse(p);line(said+' It is in your bag.');return}
    line(said+' You put it on.'+(p.old?' '+p.old+' goes back in the bag.':''));
  }
  function sale(picks,act,r){
    if(r?.kept){sfx('seal');line('You are keeping that. Stop keeping it first.');return}
    if(!picks.length)return;
    // the market will have goods again; a thing off the crawler's own back it will not
    if((act==='all'||r&&!r.good)&&!twice(act,act==='all'?'Press again to sell them. What you are keeping stays.':'You will not find another. Press again to sell it.'))return;
    disarm();
    const q=B.sellHere(picks);
    if(!q.ok)return refuse(q);
    sfx('ding');line('Sold '+(q.n===1&&r?r.name:things(q.n))+' for '+coinWords(q.setil)+'.');
  }
  // the sides of the bag, in the order one key goes round them
  const sides=()=>['carry',...(keeper?['sell']:[]),...(wares.length?['buy']:[])],nextSide=()=>{const l=sides();return l[(l.indexOf(side)+1)%l.length]};
  function turnTo(to){disarm();if(side===to||!sides().includes(to))return;side=to;row=0;tag='';line('');sfx('pick')}
  const DO={
    close:()=>close('user'),pick,stack,all:()=>{if(selling())sale(free(),'all')},
    keep(){const r=zone==='list'&&!buying()&&current();if(!r||r.unknown)return;disarm();const on=B.keep(r.key);sfx('pick');line(on?'Keeping '+r.name+'. It will not be sold with the rest.':r.name+' may be sold again.')},
    sort(){disarm();B.nextSort();sfx('pick');row=0},
    carry:()=>turnTo('carry'),sell:()=>turnTo('sell'),buy:()=>turnTo('buy'),side:()=>turnTo(nextSide()),
  };
  function setTag(t){disarm();tag=t;row=0;zone='list';line('');sfx('pick')}
  const nextTag=d=>{const ids=['',...tags.map(t=>t.tag)];if(ids.length>1)setTag(ids[(ids.indexOf(tag)+d+ids.length)%ids.length])};
  function move(dx,dy){
    disarm();line('');
    if(dx&&!selling()&&!buying()){if(dx<0&&zone==='list')zone='slots';else if(dx>0&&zone==='slots'&&list.length)zone='list'}
    if(dy){if(zone==='slots')slot=Math.max(0,Math.min(slots().length-1,slot+dy));else row=Math.max(0,Math.min(Math.min(list.length,SHOW)-1,row+dy))}
  }
  const act=id=>{
    if(id==='bagClose'){close('user');return}
    if(id==='bagUp')move(0,-1);else if(id==='bagDown')move(0,1);else if(id==='bagLeft')move(-1,0);else if(id==='bagRight')move(1,0);
    else if(id==='bagTagPrev')nextTag(-1);else if(id==='bagTagNext')nextTag(1);
    else DO[{bagPick:'pick',bagKeep:'keep',bagSort:'sort',bagStack:'stack',bagAll:'all',bagSide:'side'}[id]]();
    if(open)draw();
  };
  const KEYS=['bagClose','bagUp','bagDown','bagLeft','bagRight','bagTagPrev','bagTagNext','bagPick','bagKeep','bagSort','bagStack','bagAll','bagSide'];

  function make(){
    const st=doc.createElement('style');st.textContent=CSS;doc.head.appendChild(st);
    el=doc.createElement('div');el.id='bag';el.className='hidden';parent.appendChild(el);
    el.addEventListener('click',e=>{
      e.stopPropagation();
      const b=e.target.closest('[data-bag]'),r=e.target.closest('[data-row]'),s=e.target.closest('[data-slot]');
      if(b){const a=b.dataset.bag;if(b.disabled)return;if(a.startsWith('tag:'))setTag(a.slice(4));else DO[a]?.();if(open)build();return}
      if(r){disarm();line('');zone='list';row=+r.dataset.row;draw();return}
      if(s){if(side!=='carry')DO.carry();disarm();line('');zone='slots';slot=+s.dataset.slot;build();return}
      if(e.target===el)close('user');
    });
    for(const t of ['touchstart','touchmove','touchend','mousedown','mouseup','pointerdown','wheel'])el.addEventListener(t,e=>e.stopPropagation(),{passive:true});
    el.addEventListener('dblclick',e=>{if(e.target.closest('[data-row],[data-slot]')&&side==='carry'){pick();if(open)build()}});
  }
  // first in line for every key press while it is up
  win.addEventListener('keydown',e=>{
    if(!open)return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopImmediatePropagation();
    const id=KEYS.find(k=>actionPressed(k,e,'bag'));if(!id)return;
    e.preventDefault();
    if(e.repeat&&!['bagUp','bagDown'].includes(id))return;
    noteDevice('keyboard');act(id);
  },true);

  function start(){
    if(open||!canUse())return false;
    B=bag();if(!B)return false;
    if(!el)make();
    open=true;armed=null;said='';tag='';row=0;stick=[1,1];   // (a stick still pushed from walking does not move the choice)
    keeper=B.keeper();side=keeper&&B.buys(keeper)?'sell':keeper&&B.wares().length?'buy':'carry';
    zone='list';slot=0;
    onOpen();el.classList.remove('hidden');draw();el.firstChild.focus({preventScroll:true});sfx('voxelLeaf');
    return true;
  }
  function close(why='user'){
    if(!open)return;
    open=false;B=null;el.classList.add('hidden');el.innerHTML='';
    onClose(why);
  }
  return {
    get isOpen(){return open},get el(){return el},open:start,close,
    // once a frame: a second press waits only so long, and the hints follow the device in use
    watch(){if(!open)return;if(!bag()){close('auto');return}if(armed&&now()-armed.t>ARM){armed=null;said='';build()}else if(currentDevice()!==device)build()},
    refresh(){if(open)build()},
    // controller: hit(action) is true on the press; the left stick moves once a push
    pad(hit,x,y){
      if(!open)return;
      const sx=Math.abs(x)>0.6?Math.sign(x):0,sy=Math.abs(y)>0.6?Math.sign(y):0,was=stick;stick=[sx,sy];
      const id=KEYS.find(hit);if(id){act(id);return}
      if(sy&&(!was[1]||now()>again)){again=now()+(was[1]?110:420);act(sy<0?'bagUp':'bagDown')}
      else if(sx&&!was[0])act(sx<0?'bagLeft':'bagRight');
    },
  };
}
