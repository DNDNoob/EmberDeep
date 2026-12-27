// The paddock's counter, as a screen: a race ticket, a tracksuit, the paint and the emblem on your kart, upgrades, items for the race, and fifty things to
// wear. It is a page element over the room, worked with a mouse or a finger (drag to paint), or with the arrows and the use button. It edits a look
// (src/kart/look.js) and asks for everything that costs something; the kart and its driver on the turntable beside it are drawn by karting.js.
import {INKS,PAINTS,KART_PARTS,SUIT_PARTS,SUITS,PRESETS,SIZE,BLANK,PLATE,PLATE_KEYS,normalizeLook,inkAt,stroke,pour} from './look.js';
import {UPGRADES,ITEMS,WEARS,WEAR,SLOTS,MAX_ITEM,slotsOf} from './shop.js';

const css=n=>'#'+n.toString(16).padStart(6,'0'),TABS=[['race','Race'],['suit','Tracksuit'],['kart','Kart'],['parts','Upgrades'],['items','Items'],['wear','Wardrobe']];
const swatches=(k,n)=>'<div class="kg-row"><span>'+n+'</span><div data-part="'+k+'">'+PAINTS.map((c,i)=>'<button type="button" data-paint="'+i+'" style="background:'+css(c)+'" aria-label="'+n+' color '+(i+1)+'"></button>').join('')+'</div></div>';
/** state(): {kit,tickets,coins,lap,mad}. deal(what,id): buy or use something; returns what to say about it. change(look): something was painted or put on.
 *  thumb(kind,id): a picture. race(), leave(): the two ways out. */
export function createGarage({look,state,deal,change,race,leave,snd,thumb}){
  let q=normalizeLook(look),tab='race',slot='head',trial=null,ink=6,tool='pen',mirror=false,undo=[],at=[7,7],last=null,sel=null,cell5=0,said='',line={text:'',go:'',off:false},missing=false,canvas=null,g=null;
  const el=document.createElement('div');el.id='kartGarage';el.setAttribute('role','dialog');el.setAttribute('aria-label','Go-kart paddock');
  el.innerHTML='<div class="kg-panel"><div class="kg-tabs">'+TABS.map(([k,n])=>'<button type="button" data-tab="'+k+'">'+n+'</button>').join('')+'</div><p class="kg-purse" data-purse></p><div class="kg-body" data-body></div><p class="kg-line" data-line></p><div class="kg-go"><button type="button" data-do="race" class="go"></button><button type="button" data-do="leave">Step away</button></div></div>';
  const $=s=>el.querySelector(s),buttons=()=>[...el.querySelectorAll('button:not([hidden])')],pic=(kind,id)=>{const src=thumb(kind,id);if(!src)missing=true;return src?'<img alt="" src="'+src+'">':'<i class="kg-wait"></i>'};
  const price=n=>'<em>'+n+' tickets</em>';
  const BODY={
    race(){const s=state(),k=s.kit;return '<h2>The paddock</h2><p class="kg-say">'+(s.mad?'"You. Try not to hit anything in the sky."':'"Three laps, seven rivals, 30 tickets for the winner. Who is in?"')+'</p>'
      +'<div class="kg-card"><b>Race ticket</b><span>One coin, one race. You have '+(k.passes||'none')+'.</span><button type="button" data-do="pass"'+(s.coins<1?' disabled':'')+'>Buy one · 1 coin</button></div>'
      +'<ul class="kg-list"><li><b>Fitted</b> '+(k.fit.length?k.fit.map(id=>UPGRADES.find(u=>u.id===id).name).join(', '):'nothing yet')+'</li><li><b>Packed</b> '+(k.pack.length?k.pack.map(id=>ITEMS.find(u=>u.id===id).name).join(', '):'no items')+'</li><li><b>Prizes</b> 30, 12 and 6 tickets</li>'+(s.lap?'<li><b>Your best lap</b> '+s.lap+'</li>':'')+'</ul>'},
    suit(){return '<h2>Tracksuit</h2>'+SUIT_PARTS.map(([k,n])=>swatches(k,n)).join('')+'<h3>Cut</h3><div class="kg-chips">'+SUITS.map((n,i)=>'<button type="button" data-cut="'+i+'">'+n+'</button>').join('')+'</div><h3>Helmet <small>open at the front; a hat goes on instead</small></h3><div class="kg-row"><div data-part="lid"><button type="button" data-lid="0" class="none wide">None</button>'+PAINTS.map((c,i)=>'<button type="button" data-lid="'+(i+1)+'" style="background:'+css(c)+'" aria-label="Helmet color '+(i+1)+'"></button>').join('')+'</div></div><p class="kg-say">You wear it for the race and hand it back after.</p>'},
    kart(){return '<h2>Your kart</h2>'+KART_PARTS.map(([k,n])=>swatches(k,n)).join('')+'<h3>License plate <small>five letters or numbers</small></h3><div class="kg-plate">'+Array.from({length:PLATE},(_,i)=>'<button type="button" data-cell="'+i+'" aria-label="Place '+(i+1)+'"></button>').join('')+'</div><div class="kg-keys">'+[...PLATE_KEYS].map(c=>'<button type="button" data-char="'+c+'"'+(c===' '?' class="wide">blank':'>'+c)+'</button>').join('')+'</div><h3>Emblem <small>goes on both sides</small></h3><div class="kg-art"><canvas width="'+SIZE*16+'" height="'+SIZE*16+'" data-canvas aria-label="Emblem, 16 by 16"></canvas><div class="kg-side"><div class="kg-inks">'+INKS.map((c,i)=>'<button type="button" data-ink="'+i+'" style="'+(c===null?'':'background:'+css(c))+'" class="'+(c===null?'none':'')+'" aria-label="'+(c===null?'Erase':'Ink '+i)+'"></button>').join('')+'</div>'
      +'<div class="kg-tools"><button type="button" data-tool="pen">Pencil</button><button type="button" data-tool="fill">Fill</button><button type="button" data-do="mirror">Mirror</button><button type="button" data-do="undo">Undo</button><button type="button" data-do="clear">Clear</button></div></div></div>'
      +'<div class="kg-chips kg-presets">'+PRESETS.map((p,i)=>'<button type="button" data-preset="'+i+'">'+p.name+'</button>').join('')+'</div>'},
    parts(){const s=state(),k=s.kit;return '<h2>Upgrades <small>yours for good; fit as many as you like</small></h2><div class="kg-parts">'+UPGRADES.map(u=>{const own=k.own.includes(u.id),on=k.fit.includes(u.id);return '<button type="button" data-upgrade="'+u.id+'" aria-pressed="'+on+'" class="'+(own?'own':s.tickets<u.cost?'dear':'')+'"><b>'+u.name+'</b><span>'+u.line+'</span>'+(own?'<em>'+(on?'Fitted':'In the box')+'</em>':price(u.cost))+'</button>'}).join('')+'</div>'},
    items(){const s=state(),k=s.kit,n=slotsOf(k);return '<h2>Items <small>one use each</small></h2><p class="kg-pack">Packed for the next race: '+Array.from({length:n},(_,i)=>k.pack[i]?'<span>'+pic('item',k.pack[i])+'</span>':'<span class="empty"></span>').join('')+'</p><div class="kg-items">'+ITEMS.map(u=>{const have=k.bag[u.id],in_=k.pack.filter(p=>p===u.id).length;return '<div class="kg-item">'+pic('item',u.id)+'<div><b>'+u.name+'</b><span>'+u.line+'</span></div><div class="kg-do"><button type="button" data-item="'+u.id+'" class="'+(s.tickets<u.cost||have>=MAX_ITEM?'dear':'')+'">Buy · '+u.cost+'</button><button type="button" data-packin="'+u.id+'" aria-pressed="'+(in_>0)+'"'+(have?'':' disabled')+'>'+(in_?'Packed'+(in_>1?' '+in_:''):'Pack')+(have?' · have '+have:'')+'</button></div></div>'}).join('')+'</div>'},
    wear(){const s=state(),k=s.kit,list=WEARS.filter(w=>w.slot===slot),t=trial?WEAR[trial]:q.on[slot]?WEAR[q.on[slot]]:null,own=t&&k.wears.includes(t.id);return '<h2>Wardrobe <small>'+k.wears.length+' of '+WEARS.length+'</small></h2><div class="kg-chips">'+SLOTS.map(([id,n])=>'<button type="button" data-slot="'+id+'" aria-pressed="'+(id===slot)+'">'+n+'</button>').join('')+'</div><p class="kg-about">'+(t?'<b>'+t.name+'</b> · '+t.line+(own?'':' <i>'+(s.tickets<t.cost?'You need '+(t.cost-s.tickets)+' more tickets.':'Again to buy it for '+t.cost+' tickets.')+'</i>'):'Pick something to try it on. Hats, faces and backs stay on all over the carnival.')+'</p><div class="kg-wears">'
      +list.map(w=>{const got=k.wears.includes(w.id);return '<button type="button" data-wear="'+w.id+'" aria-pressed="'+(trial?trial===w.id:q.on[slot]===w.id)+'" class="'+(got?'own':s.tickets<w.cost?'dear':'')+'">'+pic('wear',w.id)+'<b>'+w.name+'</b><em>'+(got?q.on[slot]===w.id?'On':'Yours':w.cost)+'</em></button>'}).join('')+'</div>'},
  };
  function build(){missing=false;const was=sel&&sel!==canvas?JSON.stringify(sel.dataset):sel===canvas&&canvas?'canvas':'';$('[data-body]').innerHTML=BODY[tab]();canvas=$('[data-canvas]');g=canvas?.getContext('2d')||null;if(canvas)wire();if(was)sel=was==='canvas'?canvas:buttons().find(b=>JSON.stringify(b.dataset)===was)||null;draw()}
  function draw(){
    if(g){const u=16;for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const c=INKS[inkAt(q.emblem,x,y)];if(c===null){g.fillStyle=css(PAINTS[q.body]);g.fillRect(x*u,y*u,u,u);g.fillStyle='#ffffff30';g.fillRect(x*u,y*u,u/2,u/2);g.fillRect(x*u+u/2,y*u+u/2,u/2,u/2)}else{g.fillStyle=css(c);g.fillRect(x*u,y*u,u,u)}}
      g.strokeStyle='#00000026';g.lineWidth=1;for(let i=1;i<SIZE;i++){g.beginPath();g.moveTo(i*u+0.5,0);g.lineTo(i*u+0.5,SIZE*u);g.moveTo(0,i*u+0.5);g.lineTo(SIZE*u,i*u+0.5);g.stroke()}
      if(sel===canvas){g.strokeStyle='#fff';g.lineWidth=3;g.strokeRect(at[0]*u+1.5,at[1]*u+1.5,u-3,u-3);g.strokeStyle='#000';g.lineWidth=1;g.strokeRect(at[0]*u+0.5,at[1]*u+0.5,u-1,u-1)}}
    const mark=(sel,on)=>{for(const b of el.querySelectorAll(sel))b.setAttribute('aria-pressed',String(on(b.dataset,b)))};
    mark('[data-tab]',d=>d.tab===tab);mark('[data-paint]',(d,b)=>+d.paint===q[b.parentElement.dataset.part]);mark('[data-cell]',(d,b)=>{b.textContent=q.plate[+d.cell]===' '?'\u00a0':q.plate[+d.cell];return +d.cell===cell5});mark('[data-lid]',d=>+d.lid===q.lid);mark('[data-cut]',d=>+d.cut===q.cut);mark('[data-ink]',d=>+d.ink===ink);mark('[data-tool]',d=>d.tool===tool);mark('[data-do=mirror]',()=>mirror);
    const s=state();$('[data-purse]').textContent=s.tickets+(s.tickets===1?' ticket · ':' tickets · ')+s.coins+(s.coins===1?' coin · ':' coins · ')+s.kit.passes+(s.kit.passes===1?' race ticket':' race tickets');
    $('[data-line]').innerHTML=said||line.text;const go=$('[data-do=race]');go.innerHTML=line.go;go.disabled=!!line.off;for(const b of buttons())b.classList.toggle('sel',b===sel);
  }
  const worn=()=>trial?{...q,on:{...q.on,[WEAR[trial].slot]:trial}}:q,put=(p,quiet)=>{q={...q,...p};trial=null;change(q,q);if(!quiet)snd('carnPress')};
  const keep=()=>{undo.push(q.emblem);if(undo.length>60)undo.shift()},set=(art,quiet)=>{if(art===q.emblem)return;put({emblem:art},quiet);draw()};
  function use(x,y,drag){
    if(tool==='fill'){if(!drag){keep();set(pour(q.emblem,x,y,ink))}return}
    const [a,b]=drag&&last||[x,y];set(stroke(q.emblem,a,b,x,y,ink,mirror),drag);last=[x,y];
  }
  /** On the first tap it goes on, just to see; what is not yours yet comes off again when you look elsewhere. */
  function dressUp(id){
    const w=WEAR[id],own=state().kit.wears.includes(id);if(own){const on={...q.on};if(on[w.slot]===id&&!trial)delete on[w.slot];else on[w.slot]=id;put({on})}
    else if(trial===id){said=deal('wear',id);if(state().kit.wears.includes(id))put({on:{...q.on,[w.slot]:id}},true)}
    else{trial=id;change(worn(),null);snd('carnPress')}
  }
  const calm=()=>{if(trial){trial=null;change(q,null)}};
  function press(b){
    if(!b||b.disabled)return;const d=b.dataset;said='';
    if(d.tab){calm();tab=d.tab;snd('carnPress');$('.kg-panel').scrollTop=0}else if(d.slot){calm();slot=d.slot;snd('carnPress')}
    else if(d.paint!==undefined)put({[b.parentElement.dataset.part]:+d.paint});else if(d.lid!==undefined){put({lid:+d.lid});if(+d.lid&&q.on.head)said='It will go on when the hat comes off.'}else if(d.cut!==undefined)put({cut:+d.cut});
    else if(d.cell!==undefined){cell5=+d.cell;snd('carnPress')}else if(d.char!==undefined){const a=[...q.plate];a[cell5]=d.char;cell5=(cell5+1)%PLATE;put({plate:a.join('')})}
    else if(d.ink!==undefined){ink=+d.ink;snd('carnPress')}else if(d.tool){tool=d.tool;snd('carnPress')}else if(d.preset!==undefined){keep();set(PRESETS[+d.preset].art)}
    else if(d.upgrade)said=deal('part',d.upgrade);else if(d.item)said=deal('item',d.item);else if(d.packin)said=deal('pack',d.packin);else if(d.wear)dressUp(d.wear);
    else if(d.do==='pass')said=deal('pass','');else if(d.do==='mirror'){mirror=!mirror;snd('carnPress')}else if(d.do==='undo'){if(undo.length)put({emblem:undo.pop()})}else if(d.do==='clear'){keep();set(BLANK)}
    else if(d.do==='race'){calm();race();return}else if(d.do==='leave'){calm();leave();return}
    build();
  }
  const cell=e=>{const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*SIZE),Math.floor((e.clientY-r.top)/r.height*SIZE)]},inside=([x,y])=>x>=0&&y>=0&&x<SIZE&&y<SIZE;let down=false;
  function wire(){
    canvas.addEventListener('pointerdown',e=>{e.preventDefault();const p=cell(e);if(!inside(p))return;down=true;canvas.setPointerCapture?.(e.pointerId);sel=null;last=null;if(tool==='pen')keep();use(...p,false)});
    canvas.addEventListener('pointermove',e=>{if(!down)return;const p=cell(e);use(...p,true)});for(const k of ['pointerup','pointercancel'])canvas.addEventListener(k,()=>{down=false;last=null});
  }
  el.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b){sel=null;press(b);b.blur()}});
  // keys and pads: move to whatever is nearest that way
  const box=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.height]};
  return {el,look:()=>q,
    /** What the camera should be looking at: 'race', 'suit', 'kart', a slot of the wardrobe... */
    focus:()=>tab!=='wear'?tab:slot==='back'&&(trial||q.on.back)==='bow'?'suit':slot,
    /** dx, dy: one step of the arrows or the stick. */
    move(dx,dy){
      if(sel===canvas&&canvas){const x=at[0]+dx,y=at[1]+dy;if(inside([x,y])){at=[x,y];draw();return}}
      const all=[...buttons().filter(b=>!b.disabled),...(canvas?[canvas]:[])];if(!sel||!all.includes(sel)){sel=$('[data-tab="'+tab+'"]');draw();return}
      const [x,y,w,h]=box(sel);let best=null,b0=1e9;for(const b of all){if(b===sel)continue;const [X,Y,W,H]=box(b),along=(X-x)*dx+(Y-y)*dy,gap=along-(dx?(w+W)/2:(h+H)/2),aside=Math.max(0,Math.abs(dx?Y-y:X-x)-(dx?(h+H)/2:(w+W)/2)+2);if(along<4)continue;const v=Math.max(0,gap)+aside*2.4+Math.abs(dx?Y-y:X-x)*0.12;if(v<b0){b0=v;best=b}}
      if(best){sel=best;if(sel===canvas){at=[dx>0?0:dx<0?SIZE-1:7,dy>0?0:dy<0?SIZE-1:7]}sel.scrollIntoView?.({block:'nearest'});snd('carnReach')}draw();
    },
    hit(){if(sel===canvas&&canvas){if(tool==='pen')keep();last=null;use(...at,false);draw()}else if(sel)press(sel)},
    /** What is said at the bottom, and what the big button reads. */
    line(text,go,off){if(text===line.text&&go===line.go&&off===line.off)return;line={text,go,off};draw()},
    /** Pictures are taken one a frame; put them in as they come. */
    twitch(){const p=$('.kg-panel');p.classList.add('glitch');setTimeout(()=>p.classList.remove('glitch'),900)},fresh(){if(missing)build()},say(t){said=t;draw()},
    open(at){if(at)tab=at;document.body.appendChild(el);document.body.classList.add('kart-garage');build()},close(){el.remove();document.body.classList.remove('kart-garage')}};
}
