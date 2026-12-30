// The journal itself: a leather book open at a two-page spread (one page on a narrow screen), bookmark tabs down the side and pages
// that turn. It knows nothing of the game: game.js hands it a way to read the store and write the notes, says when it may open,
// and holds or releases the world in onOpen and onClose. Tabs are in index.js; the data they draw is data.js.
//
// createJournal(root,{tabs, read(key), write(key,value), live(), canUse(), onOpen(), onClose(why), sfx(name), sketch(key,spec)})
//   sketch draws one of the game's models for the book (studio.js, given by game.js); without it there are no portraits
//   why is 'user' (the player closed it) or whatever the caller passed to close()
import {actionPressed,padMatch,isTypingTarget,controlLabel,currentDevice,noteDevice} from '../input.js';
import {journalData,NOTES_KEY,NOTE_COUNT,NOTE_CHARS,cleanNotes} from './data.js';
import {head} from './blocks.js';
import {webParts} from './people.js';
import {CSS} from './style.js';
import {paperCanvas,leatherArt} from './art.js';
import {loadFonts,HAND,TITLE} from './fonts.js';
import {idle} from './ink.js';
import {paintPlate,PLATES,CUTS,PLATE_W,PLATE_H} from './plates.js';
import {initial,margin,rule,mark,seal,stamp,doorArt,webArt,stitched,coverArt,tailpiece,study,TAB_COLORS} from './ornament.js';

const el=(tag,cls,attrs={})=>{const e=document.createElement(tag);if(cls)e.className=cls;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};

export function createJournal(root,{tabs,read,write,live=()=>null,here=()=>null,canUse=()=>true,onOpen=()=>{},onClose=()=>{},sfx=()=>{},sketch=null}){
  let dom=null,open=false,data=null,shown=[],tabId=tabs[0].id,spreadAt=0,pages=[],returnFocus=null,stale=false,leafTimer=0,resizeTimer=0;
  const draft={text:''};
  let full=null;   // a tab that takes the whole spread (tab.full), while it shows
  // pictures kept for the session: the chapter paintings, door drawings, margins and initials
  const plates={},doors={},margins={},initials={},faces={},tails={},studies={};
  let platePx=0,fontsIn=false,leatherImg=null,covered=false,coverTimers=[],queue=[],drawing=false;
  const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const whenIdle=window.requestIdleCallback||(f=>setTimeout(f,60));

  function build(){
    if(dom)return dom;
    const style=el('style');style.textContent=CSS;document.head.append(style);
    const wrap=el('div','journal',{role:'dialog','aria-modal':'true','aria-label':'Journal',id:'journal'});wrap.hidden=true;
    wrap.style.setProperty('--hand',HAND);wrap.style.setProperty('--title',TITLE);
    const frame=el('div','j-wrap'),book=el('div','j-book'),spread=el('div','j-spread');
    for(const c of ['tl','tr','bl','br'])book.append(el('i','j-corner '+c,{'aria-hidden':'true'}));
    const page=side=>{
      const p=el('section','j-page '+side),running=el('div','j-running',{'aria-hidden':'true'}),body=el('div','j-body'),foot=el('div','j-foot');
      p.append(running,body,foot);spread.append(p);return {p,running,body,foot};
    };
    const left=page('left'),right=page('right');
    spread.append(el('div','j-stitch',{'aria-hidden':'true'}));
    const vine=el('canvas','j-margin',{'aria-hidden':'true'});left.p.append(vine);
    spread.id='journalPages';spread.setAttribute('role','tabpanel');
    const prev=el('button','j-nav prev',{type:'button','aria-label':'Previous page'}),next=el('button','j-nav next',{type:'button','aria-label':'Next page'});
    prev.textContent='‹';next.textContent='›';
    const measure=el('div','j-measure',{'aria-hidden':'true'}),hint=el('div','j-hint');
    book.append(spread,prev,next,measure,hint);
    const rail=el('div','j-tabs',{role:'tablist','aria-orientation':'vertical','aria-label':'Journal sections'});
    const close=el('button','j-close',{type:'button','aria-label':'Close journal'});close.textContent='✕';
    frame.append(book,rail,close);wrap.append(frame);root.append(wrap);
    prev.addEventListener('click',()=>turn(-1));next.addEventListener('click',()=>turn(1));
    close.addEventListener('click',()=>api.close());
    // a resize that came while a note was being typed is laid out once the field is left (not under a button being pressed)
    wrap.addEventListener('focusout',()=>setTimeout(()=>{if(stale&&open&&!typing()&&!document.activeElement?.matches('.j-btn'))render()},300));
    dom={wrap,frame,book,spread,left,right,prev,next,measure,rail,close,hint,vine};
    wrap.addEventListener('pointerdown',()=>uncover(true),true);
    ornaments();
    loadFonts().then(()=>{fontsIn=true;if(open)render();whenIdle(prepaint)});
    return dom;
  }
  // the small drawn pieces the style sheet asks for, a few at a time so no one of them is felt
  let jobs=[];
  function ornaments(){
    const set=(name,url)=>dom.wrap.style.setProperty(name,'url('+url+')');
    // (the sheets of paper are large: they are encoded off the main thread)
    const sheetOf=(name,side)=>paperCanvas(side).toBlob(b=>{if(b)set(name,URL.createObjectURL(b))});
    // (the leather takes a few turns: each asks for the next until it is done)
    const leather=leatherArt();
    const hide=()=>{const s=leather.next();if(!s.done)return void jobs.unshift(hide);s.value.toBlob(b=>{if(!b)return;const url=URL.createObjectURL(b);set('--leather',url);leatherImg=new Image();leatherImg.src=url})};
    jobs=[hide,
      ()=>sheetOf('--paper-l',-1),()=>sheetOf('--paper-r',1),...[0,1,2].map(i=>()=>set('--rule'+i,rule(3+i))),...[0,1,2].map(i=>()=>set('--tick'+i,mark(true,11+i*5))),
      ...[0,1,2].map(i=>()=>set('--todo'+i,mark(false,31+i*7))),()=>set('--seal',seal(4)),()=>set('--stamp',stamp(9)),
      ...tabs.map(({id})=>()=>set('--mark-'+id,stitched(id)))];
    // (only the quick ones share a turn)
    const run=()=>{const t=performance.now();do jobs.shift()?.();while(jobs.length&&performance.now()-t<4);if(jobs.length)whenIdle(run)};
    whenIdle(run);
  }

  // ---- the chapter paintings ----
  // cut: the middle alone, for an empty chapter (plates.js)
  function plate(id,cut=false){
    if(!PLATES[id])return Promise.resolve(null);
    if(!platePx)platePx=Math.round(Math.min(1100,Math.max(640,(Math.min(1120,innerWidth)/(innerWidth<720?1:2)-60)*Math.min(2,devicePixelRatio||1))));
    return plates[cut?id+'~':id]??=idle(paintPlate(id,cut?Math.round(platePx*1.3):platePx,cut),{budget:12}).catch(e=>{console.warn('journal painting:',id,e);return null});
  }
  const isBare=blocks=>blocks.some(b=>b.includes('class="j-empty"'));
  // paint the rest quietly, one after another, so a tab is ready when it is turned to
  async function prepaint(){
    const now=journalData(read,live(),here());
    for(const t of tabs)if(t.visible(now))await plate(t.id,innerHeight>=520&&isBare(t.blocks(now)));
  }

  // ---- sketches of people and creatures: asked for one at a time, only while the book is open ----
  const specOf=key=>{
    const at=key.indexOf(':'),kind=key.slice(0,at),id=key.slice(at+1);
    if(kind==='mob'||kind==='nature')return {kind,id};
    const look=data.people.find(p=>p.id===id)?.look;
    return look?{kind,id,look}:null;
  };
  // an episode's people share ids from one tale to the next, so the look is part of what a picture is kept by
  const keyOf=(key,spec)=>spec.look?key+':'+(spec.look.model==='aritor-person'?JSON.stringify(spec.look):spec.look.seed):key;
  function want(key){if(!queue.includes(key))queue.push(key);pump()}
  async function pump(){
    if(drawing||!open||!sketch)return;
    const key=queue.shift();if(!key)return;
    const spec=specOf(key);
    if(spec){
      drawing=true;
      let pic=null;
      // (given up if the book is shut meanwhile, so none of it lands on the game)
      try{pic=await sketch(keyOf(key,spec),spec,()=>open)}catch(e){console.warn('journal sketch:',e)}
      drawing=false;
      if(pic!==undefined)faces[keyOf(key,spec)]=pic;
      if(dom&&pic!==undefined){for(const slot of dom.wrap.querySelectorAll('.j-sketch'))if(slot.dataset.sketch===key)place(slot,pic,true);
        if(pic&&spec.kind==='person')drawWebs()}
    }
    pump();
  }
  // a finished sketch soaks into its place; one that could not be drawn leaves no gap
  function place(slot,pic,fresh){
    if(slot.firstChild)return;
    if(!pic){slot.classList.add('j-none');return}
    const c=el('canvas',fresh?'j-soak':'');c.width=pic.width;c.height=pic.height;c.getContext('2d').drawImage(pic,0,0);slot.append(c);
  }
  function sketches(){
    for(const slot of dom.spread.querySelectorAll('.j-sketch')){
      const key=slot.dataset.sketch,spec=specOf(key);
      if(!spec||!sketch){slot.classList.add('j-none');continue}
      const k=keyOf(key,spec);
      if(k in faces)place(slot,faces[k]);else want(key);
    }
    if(sketch)for(const {part} of drawWebs())for(const n of part.nodes){const key='person:'+n.id,spec=specOf(key);if(spec&&!(keyOf(key,spec) in faces))want(key)}
  }
  // the drawings of who knows whom on the pages in view
  function drawWebs(){
    const boxes=[...dom.spread.querySelectorAll('[data-web]')];if(!boxes.length)return [];
    const known={};for(const p of data.people)if(p.look){const pic=faces[keyOf('person:'+p.id,{look:p.look})];if(pic)known[p.id]=pic}
    const parts=webParts(data.web);
    return boxes.map(box=>{
      const part=parts[+box.dataset.web],w=box.clientWidth||300,c=webArt(part,known,Math.round(w*Math.min(2,devicePixelRatio||1)),HAND);
      c.setAttribute('aria-hidden','true');box.replaceChildren(c);
      return {part};
    });
  }

  // ---- decorations of the pages on show ----
  function decorate(){
    for(const c of dom.spread.querySelectorAll('canvas[data-door]')){
      if(c.dataset.done)continue;
      const d=+c.dataset.door,pic=doors[d]??=doorArt(d);c.width=pic.width;c.height=pic.height;c.getContext('2d').drawImage(pic,0,0);c.dataset.done='1';
    }
    for(const slot of dom.spread.querySelectorAll('.j-plate')){
      if(slot.firstChild||slot.dataset.asked)continue;
      slot.dataset.asked='1';
      const id=slot.dataset.plate,cut=!!slot.dataset.cut,made=plates[cut?id+'~':id];
      plate(id,cut).then(pic=>{if(pic&&!slot.firstChild){pic.className=made&&pic.dataset.seen?'':'j-soak';pic.dataset.seen='1';slot.append(pic)}});
    }
    const v=dom.vine,show=spreadAt===0&&!dom.wrap.classList.contains('short'),h=dom.left.p.clientHeight-24;
    v.hidden=!show;
    if(show&&h>100){
      const key=tabId+':'+h,url=margins[key]??=margin(tabId,30,h,60);
      if(v.dataset.key!==key){v.dataset.key=key;const img=new Image();img.onload=()=>{if(v.dataset.key!==key)return;v.width=img.width;v.height=img.height;v.getContext('2d').drawImage(img,0,0)};img.src=url}
    }
    sketches();
  }
  // the chapter's opening: its painting, and its name lettered into the foot of it behind a painted initial
  // On a short screen (a phone on its side) the painting and its lettering are kept only where there is nothing else to show: a full tab
  // opens straight on its content.
  function opening(tab,width,height,bare){
    const short=height<360;
    if(short&&!bare)return null;
    // an empty chapter's painting is cut nearer square and stands as tall as the page allows
    const cut=bare&&!short&&!!CUTS[tab.id],aspect=cut?(CUTS[tab.id][1]-CUTS[tab.id][0])/PLATE_H:PLATE_W/PLATE_H;
    const h=Math.round(cut?Math.min(width/aspect,height*0.6,height-270):Math.min(width*0.57,height*(short?0.4:!bare||height<480?0.34:0.43))),cell=el('div','j-cell'),name=tab.name;
    const box=el('div','j-opening j-keep');
    if(h>=84){const p=el('div','j-plate',{'aria-hidden':'true','data-plate':tab.id});if(cut)p.dataset.cut='1';p.style.height=h+'px';box.append(p)}else box.classList.add('j-bare');
    const title=el('h2','j-chapter',{'aria-label':name});
    let cap=null;
    if(fontsIn){const key=name[0]+tabs.indexOf(tab);cap=initials[key]??=initial(name[0],tabs.indexOf(tab)+1,160)}
    const c=el('canvas','j-initial',{'aria-hidden':'true'});
    // the initial stands on the same line as the letters after it
    if(cap){c.width=cap.width;c.height=cap.height;c.getContext('2d').drawImage(cap,0,0);c.style.verticalAlign='calc(var(--cap) * '+(cap.baseline-1).toFixed(3)+')'}
    const rest=el('span','',{'aria-hidden':'true'});rest.textContent=name.slice(1);
    title.append(c,rest);box.append(title);cell.append(box);
    return cell;
  }

  // ---- the closed book, the first time it is taken up ----
  function cover(){
    if(covered)return;
    covered=true;
    if(still())return;
    const narrow=single(),w=dom.book.clientWidth/(narrow?1:2),h=dom.book.clientHeight;
    const name=String(data.you.crawler?.name||data.you.name||'');
    const c=coverArt(Math.round(w),h,Math.round(w*Math.min(2,devicePixelRatio||1)),name,leatherImg?.complete&&leatherImg.naturalWidth?leatherImg:null,TITLE,getComputedStyle(dom.wrap).fontFamily,!data.scope.maze&&data.visited);
    c.className='j-cover';c.setAttribute('aria-hidden','true');
    dom.book.append(c);dom.wrap.classList.add('closed');
    coverTimers=[setTimeout(()=>uncover(false),550),setTimeout(()=>uncover(true),1050)];
  }
  // swing it open, or (skip) be done with it at once
  function uncover(skip){
    const c=dom?.book.querySelector('.j-cover');if(!c)return;
    dom.wrap.classList.remove('closed');
    if(skip){coverTimers.forEach(clearTimeout);coverTimers=[];c.remove()}else c.classList.add('swing');
  }
  const typing=()=>isTypingTarget(document.activeElement)&&dom.wrap.contains(document.activeElement);
  const single=()=>dom.spread.classList.contains('single');
  const per=()=>single()?1:2;

  // the book's size for this screen
  function size(){
    const w=innerWidth,h=innerHeight,one=w<720&&h>=520,short=h<520,rail=one?30:short?116:138;
    dom.wrap.classList.toggle('narrow',one);dom.wrap.classList.toggle('short',short);
    dom.spread.classList.toggle('single',one);
    const bw=Math.min(one?560:1120,w-rail-(one?16:short?24:56));
    const bh=Math.min(760,h-(one?48:short?16:76));
    dom.book.style.width=bw+'px';dom.book.style.height=dom.rail.style.height=bh+'px';
    dom.close.style.right=(rail-(one?20:24))+'px';
    dom.close.style.top=short?'-4px':'-16px';
  }

  function save(notes){
    const clean=notes.slice(0,NOTE_COUNT);
    write(NOTES_KEY,clean);data.notes=clean;
  }
  function addDraft(){
    const text=draft.text.slice(0,NOTE_CHARS);
    if(!text.trim())return false;
    const notes=data?data.notes:cleanNotes(read(NOTES_KEY));
    if(notes.length>=NOTE_COUNT)return false;
    const id=notes.reduce((a,n)=>Math.max(a,n.id),0)+1;
    save([{id,text,at:Date.now()},...notes]);draft.text='';
    return true;
  }
  const mountApi={get data(){return data},draft,save,addDraft,redraw(focus){spreadAt=0;render();dom.spread.querySelector(focus)?.focus()}};

  // lay the current tab's blocks into pages
  function paginate(){
    const tab=shown.find(t=>t.id===tabId);
    const width=dom.left.body.clientWidth,height=dom.left.body.clientHeight;
    dom.measure.style.width=width+'px';
    dom.wrap.style.setProperty('--page-h',height+'px');   // (a specimen takes its share of the page)
    const blocks=tab.blocks(data);
    // the painted title says the tab's name already, so a first heading that only repeats it is left off
    const top=opening(tab,width,height,isBare(blocks));
    if(top&&blocks[0]===head(tab.name))blocks.shift();
    const cells=[...(top?[top]:[]),...blocks.map((html,i)=>{
      // neighbors get different rules and check marks
      const cell=el('div','j-cell j-v'+i%3);cell.innerHTML=html;
      if(tab.mount)for(const node of cell.children)tab.mount(node,mountApi);
      return cell;
    })];
    dom.measure.replaceChildren(...cells);
    // a long name on a narrow page is lettered as large as it fits
    const title=dom.measure.querySelector('.j-chapter');
    if(title){
      const fit=title.clientWidth/title.scrollWidth;
      if(fit<1){const css=getComputedStyle(title);title.style.fontSize=(parseFloat(css.fontSize)*fit*0.97).toFixed(1)+'px';title.style.setProperty('--cap',(parseFloat(css.getPropertyValue('--cap'))*fit*0.97).toFixed(1)+'px')}
    }
    // on a page too small for a portrait and its story together, the story goes on as a block of its own
    for(const cell of [...cells]){
      const story=cell.querySelector('.j-story');
      if(!story||cell.getBoundingClientRect().height<=height)continue;
      const rest=el('div','j-cell');rest.append(story);cell.after(rest);cells.splice(cells.indexOf(cell)+1,0,rest);
      cell.firstElementChild.classList.add('j-keep');
    }
    const heights=cells.map(c=>c.getBoundingClientRect().height);
    // the first thing written shares the painting's page: the painting gives up height for it, and goes if it would be a mere strip
    // (an empty chapter's page holds all of it, and the tailpiece at its foot)
    const whole=isBare(blocks),plateBox=top?.querySelector('.j-plate');
    if(plateBox){
      let need=heights[0]+(whole?64:0);
      for(let i=1;i<cells.length;i++){need+=heights[i];if(!whole&&!cells[i].querySelector(':scope>.j-keep'))break}
      if(need>height){
        const h=Math.floor(parseFloat(plateBox.style.height)-(need-height));
        if(h>=84)plateBox.style.height=h+'px';else{plateBox.parentNode.classList.add('j-bare');plateBox.remove()}
        heights[0]=top.getBoundingClientRect().height;
      }
    }
    pages=[[]];let used=0;
    cells.forEach((cell,i)=>{
      const h=heights[i];
      if(used+h>height+0.5&&pages.at(-1).length){
        // a heading goes over with what it heads
        const now=pages.at(-1),carry=[];
        while(now.length>1&&now.at(-1).cell.querySelector(':scope>.j-keep'))carry.unshift(now.pop());
        const held=carry.reduce((a,x)=>a+x.h,0);
        pages.push(carry);used=held;
        if(used+h>height+0.5&&used<height*0.5&&h>height){/* an over-tall block scrolls in what is left */}
        else if(used+h>height+0.5&&carry.length){pages.push([]);used=0}
      }
      const room=height-used;
      if(h>room+0.5){cell.classList.add('j-tall');cell.style.maxHeight=Math.floor(room)+'px';cell.tabIndex=0;used=height}
      else used+=h;
      pages.at(-1).push({cell,h});
    });
    dom.measure.replaceChildren();
  }
  function show(){
    const n=per(),max=Math.max(0,Math.ceil(pages.length/n)-1);
    spreadAt=Math.max(0,Math.min(max,spreadAt));
    const name=shown.find(t=>t.id===tabId).name;
    [dom.left,dom.right].forEach((side,i)=>{
      const at=spreadAt*n+i,page=i<n?pages[at]:null;
      side.body.replaceChildren(...(page||[]).map(x=>x.cell));
      side.running.textContent=i?name:(n===1?name:'Journal');
      side.foot.textContent=i<n&&at<pages.length?String(at+1):'';
      // a page that only says what will be there is set in its middle, closed by a tailpiece at the foot
      const bare=!!side.body.querySelector('.j-empty');
      side.body.classList.toggle('j-blank',bare);
      // two specimens share a page evenly
      side.body.classList.toggle('j-pair',side.body.querySelectorAll('.j-specimen').length===2);
      if(bare){
        const art=tails[tabId]??=tailpiece(shown.findIndex(t=>t.id===tabId)+3),c=el('canvas','j-tail',{'aria-hidden':'true'});
        c.width=art.width;c.height=art.height;c.getContext('2d').drawImage(art,0,0);side.body.append(c);
        // (where the words take more room than was reckoned, the painting gives it up)
        const plateBox=side.body.querySelector('.j-plate'),over=side.body.scrollHeight-side.body.clientHeight;
        if(plateBox&&over>0)plateBox.style.height=Math.max(84,parseFloat(plateBox.style.height)-over)+'px';
      }
    });
    // a facing page with nothing to say (an empty chapter's, above all) holds a pencil study of something that belongs to the chapter
    const facing=!single()&&!dom.right.body.firstChild;
    dom.right.body.classList.toggle('j-studied',facing);
    if(facing){
      const art=studies[tabId]??=study(tabId),c=el('canvas','j-study',{'aria-hidden':'true'});
      c.width=art.width;c.height=art.height;c.getContext('2d').drawImage(art,0,0);dom.right.body.append(c);
    }
    dom.prev.disabled=spreadAt<=0;dom.next.disabled=spreadAt>=max;
    decorate();
  }
  // the pages of the current tab: blocks laid into them, or one view over the whole spread
  function lay(){
    const tab=shown.find(t=>t.id===tabId);
    if(full&&(full.id!==tab.id||!tab.full))dropFull();
    dom.spread.classList.toggle('j-full',!!tab.full);dom.book.classList.toggle('j-full',!!tab.full);
    if(!tab.full){paginate();show();return}
    if(full){full.view.resize();return}
    for(const side of [dom.left,dom.right]){side.body.replaceChildren();side.running.textContent=side.foot.textContent=''}
    dom.vine.hidden=true;pages=[];
    const host=el('div','j-fullpage');dom.spread.append(host);
    full={id:tab.id,host,view:tab.full(host,{data,place:here,sfx})};
  }
  function dropFull(){
    if(!full)return;
    full.view.destroy();full.host.remove();full=null;dom.spread.classList.remove('j-full');dom.book.classList.remove('j-full');
  }
  function drawTabs(){
    const had=dom.rail.contains(document.activeElement);
    dom.rail.replaceChildren(...shown.map(t=>{
      const b=el('button','j-tab',{type:'button',role:'tab',id:'journal-tab-'+t.id,'aria-controls':'journalPages','aria-selected':String(t.id===tabId),tabindex:t.id===tabId?'0':'-1'});
      b.style.setProperty('--tab',TAB_COLORS[t.id]||'#5d442f');b.style.setProperty('--markart','var(--mark-'+t.id+')');b.textContent=t.mark||t.name;if(t.mark)b.setAttribute('aria-label',t.name);b.dataset.tab=t.id;
      b.addEventListener('click',()=>pick(t.id));
      return b;
    }));
    dom.spread.setAttribute('aria-labelledby','journal-tab-'+tabId);
    if(had)dom.rail.querySelector('[aria-selected="true"]')?.focus();
    fitTabs();
  }
  // bookmarks standing on end that have had to shrink: letter them all at the size the longest name fits (measured as if chosen)
  function fitTabs(){
    const rail=dom.rail;rail.classList.remove('j-tight');rail.style.removeProperty('--tabfont');
    const list=[...rail.children];
    if(!dom.wrap.classList.contains('narrow')||list[0].offsetHeight>=92)return;
    rail.classList.add('j-tight','j-fit');
    let fit=1;const text=document.createRange();
    for(const b of list){
      const css=getComputedStyle(b);text.selectNodeContents(b);
      fit=Math.min(fit,(b.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom))/text.getBoundingClientRect().height);
    }
    if(fit<1)rail.style.setProperty('--tabfont',Math.floor(140*fit)/10+'px');
    rail.classList.remove('j-fit');
  }
  function render(){
    stale=false;size();
    shown=tabs.filter(t=>t.visible(data));
    if(!shown.some(t=>t.id===tabId))tabId=shown[0].id;
    drawTabs();lay();
    hint();
  }
  // the keys or buttons of the device in use; a touch screen has the bookmarks, corners and ✕ instead
  function hint(){
    const touch=currentDevice()==='touch',pair=(a,b)=>controlLabel(a)+' and '+controlLabel(b);
    const text=touch?'':full?controlLabel('journalClose')+' to close  ·  '+pair('journalTabPrev','journalTabNext')+' change section  ·  '+(currentDevice()==='controller'?'right stick to move  ·  '+pair('journalZoomIn','journalZoomOut'):'drag or arrows to move  ·  wheel, '+pair('journalZoomIn','journalZoomOut'))+' to zoom  ·  '+controlLabel('journalFind')+' finds you':controlLabel('journalClose')+' to close  ·  '+pair('journalTabPrev','journalTabNext')+' change section  ·  '+
      pair('journalPrev','journalNext')+' turn pages';
    dom.hint.hidden=touch;
    if(dom.hint.textContent!==text)dom.hint.textContent=text;
  }
  function leaf(back){
    clearTimeout(leafTimer);dom.spread.querySelector('.j-leaf')?.remove();
    if(still())return;
    const l=el('div','j-leaf'+(back?' back':''),{'aria-hidden':'true'});dom.spread.append(l);
    leafTimer=setTimeout(()=>l.remove(),320);
  }
  function turn(d){
    if(full)return;
    const at=spreadAt,had=document.activeElement;
    spreadAt+=d;show();
    if(spreadAt===at)return;
    leaf(d<0);sfx('voxelLeaf');
    if(had===dom.prev||had===dom.next)(had.disabled?dom.rail.querySelector('[aria-selected="true"]'):had).focus();
  }
  function pick(id){
    if(id===tabId||!shown.some(t=>t.id===id))return;
    const back=shown.findIndex(t=>t.id===id)<shown.findIndex(t=>t.id===tabId);
    tabId=id;spreadAt=0;drawTabs();lay();hint();leaf(back);sfx('voxelLeaf');
  }
  const step=d=>{const i=shown.findIndex(t=>t.id===tabId);pick(shown[(i+d+shown.length)%shown.length].id)};

  // While open the journal takes every key press before the game, a room or the phone can see it.
  function onKey(e){
    e.stopImmediatePropagation();
    uncover(true);   // any key skips the cover, and still does what it does
    noteDevice('keyboard');hint();   // the game's own listener never sees this press
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)api.close();return}
    if(e.code==='Tab'){
      const all=[...dom.wrap.querySelectorAll('button:not([disabled]),textarea,[tabindex="0"]')].filter(x=>x.tabIndex>=0&&x.getClientRects().length);
      const i=all.indexOf(document.activeElement),to=i<0?0:(i+(e.shiftKey?-1:1)+all.length)%all.length;
      e.preventDefault();all[to]?.focus();return;
    }
    if(isTypingTarget(e.target)||e.ctrlKey||e.metaKey||e.altKey)return;
    const is=id=>actionPressed(id,e,'journal');
    if(is('journalClose')){e.preventDefault();if(!e.repeat)api.close();return}
    // the room's map key: to the map from another tab, and shut again from it
    if(is('journalMapKey')&&shown.some(t=>t.id==='map')){e.preventDefault();if(!e.repeat){if(tabId==='map')api.close();else pick('map')}return}
    if(dom.rail.contains(e.target)&&(e.code==='ArrowUp'||e.code==='ArrowDown')){e.preventDefault();step(e.code==='ArrowUp'?-1:1);dom.rail.querySelector('[aria-selected="true"]').focus();return}
    if(full&&full.view.key(e)){e.preventDefault();return}
    for(const [id,fn] of [['journalTabPrev',()=>step(-1)],['journalTabNext',()=>step(1)],['journalPrev',()=>turn(-1)],['journalNext',()=>turn(1)]])
      if(is(id)){e.preventDefault();fn();return}
  }
  const onResize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!open)return;if(typing()){stale=true;return}render()},120)};

  const api={
    build,
    get isOpen(){return open},
    get tab(){return tabId},
    get page(){return spreadAt},
    get full(){return full?.view||null},
    // tab: open straight on this one, if there is such a tab to show (else nothing opens)
    open(tab){
      if(open||!canUse())return false;
      if(tab){const t=tabs.find(t=>t.id===tab);if(!t?.visible(journalData(read,live(),here())))return false;tabId=tab}
      build();
      returnFocus=document.activeElement;
      open=true;onOpen();
      data=journalData(read,live(),here());
      while(jobs.length)jobs.shift()();
      dom.wrap.hidden=false;spreadAt=0;render();cover();
      addEventListener('keydown',onKey,true);addEventListener('resize',onResize);
      dom.rail.querySelector('[aria-selected="true"]')?.focus();
      sfx('voxelPouch');
      return true;
    },
    close(why='user'){
      if(!open)return;
      addDraft();   // a note left in the box is kept, not lost
      open=false;uncover(true);queue=[];
      removeEventListener('keydown',onKey,true);removeEventListener('resize',onResize);
      dropFull();
      if(dom.wrap.contains(document.activeElement))document.activeElement.blur();
      dom.wrap.hidden=true;
      sfx('voxelPouch');
      onClose(why);
      if(returnFocus?.isConnected&&returnFocus!==document.body&&returnFocus.getClientRects().length)returnFocus.focus();
      returnFocus=null;
    },
    // controller: hit(button) is true on the press
    pad(hit,axes){
      if(!open)return;
      hint();
      if(['journalClose','journalTabPrev','journalTabNext','journalPrev','journalNext'].some(a=>padMatch(a,hit)))uncover(true);
      if(padMatch('journalClose',hit))api.close();
      else if(padMatch('journalTabPrev',hit))step(-1);
      else if(padMatch('journalTabNext',hit))step(1);
      else if(full)full.view.pad(hit,axes);
      else if(padMatch('journalPrev',hit))turn(-1);
      else if(padMatch('journalNext',hit))turn(1);
    },
  };
  return api;
}
