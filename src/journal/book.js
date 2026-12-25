// The journal itself: a leather book open at a two-page spread (one page on a narrow screen), bookmark tabs down the side and pages
// that turn. It knows nothing of the game: game.js hands it a way to read the store and write the notes, says when it may open,
// and holds or releases the world in onOpen and onClose. Tabs are in index.js; the data they draw is data.js.
//
// createJournal(root,{tabs, read(key), write(key,value), live(), canUse(), onOpen(), onClose(why), sfx(name)})
//   why is 'user' (the player closed it) or whatever the caller passed to close()
import {actionPressed,padMatch,isTypingTarget,controlLabel,currentDevice,noteDevice} from '../input.js';
import {journalData,NOTES_KEY,NOTE_COUNT,NOTE_CHARS,cleanNotes} from './data.js';
import {CSS} from './style.js';
import {paperArt,leatherArt} from './art.js';

const TAB_COLORS={you:'#7a2b24',quests:'#46592a',people:'#2f4a62',reputation:'#7d5418',trade:'#1f5752',discoveries:'#5a3366',notes:'#5d442f'};
const el=(tag,cls,attrs={})=>{const e=document.createElement(tag);if(cls)e.className=cls;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};

export function createJournal(root,{tabs,read,write,live=()=>null,canUse=()=>true,onOpen=()=>{},onClose=()=>{},sfx=()=>{}}){
  let dom=null,open=false,data=null,shown=[],tabId=tabs[0].id,spreadAt=0,pages=[],returnFocus=null,stale=false,leafTimer=0,resizeTimer=0;
  const draft={text:''};

  function build(){
    if(dom)return dom;
    const style=el('style');style.textContent=CSS;document.head.append(style);
    const wrap=el('div','journal',{role:'dialog','aria-modal':'true','aria-label':'Journal',id:'journal'});wrap.hidden=true;
    wrap.style.setProperty('--paper','url('+paperArt()+')');wrap.style.setProperty('--leather','url('+leatherArt()+')');
    const frame=el('div','j-wrap'),book=el('div','j-book'),spread=el('div','j-spread');
    for(const c of ['tl','tr','bl','br'])book.append(el('i','j-corner '+c,{'aria-hidden':'true'}));
    const page=side=>{
      const p=el('section','j-page '+side),running=el('div','j-running',{'aria-hidden':'true'}),body=el('div','j-body'),foot=el('div','j-foot');
      p.append(running,body,foot);spread.append(p);return {p,running,body,foot};
    };
    const left=page('left'),right=page('right');
    spread.append(el('div','j-stitch',{'aria-hidden':'true'}));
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
    dom={wrap,frame,book,spread,left,right,prev,next,measure,rail,close,hint};
    return dom;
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
    dom.book.style.width=bw+'px';dom.book.style.height=bh+'px';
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
    const cells=tab.blocks(data).map(html=>{
      const cell=el('div','j-cell');cell.innerHTML=html;
      if(tab.mount)for(const node of cell.children)tab.mount(node,mountApi);
      return cell;
    });
    dom.measure.replaceChildren(...cells);
    const heights=cells.map(c=>c.getBoundingClientRect().height);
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
    });
    dom.prev.disabled=spreadAt<=0;dom.next.disabled=spreadAt>=max;
  }
  function drawTabs(){
    const had=dom.rail.contains(document.activeElement);
    dom.rail.replaceChildren(...shown.map(t=>{
      const b=el('button','j-tab',{type:'button',role:'tab',id:'journal-tab-'+t.id,'aria-controls':'journalPages','aria-selected':String(t.id===tabId),tabindex:t.id===tabId?'0':'-1'});
      b.style.setProperty('--tab',TAB_COLORS[t.id]||'#5d442f');b.textContent=t.name;
      b.addEventListener('click',()=>pick(t.id));
      return b;
    }));
    dom.spread.setAttribute('aria-labelledby','journal-tab-'+tabId);
    if(had)dom.rail.querySelector('[aria-selected="true"]')?.focus();
  }
  function render(){
    stale=false;size();
    shown=tabs.filter(t=>t.visible(data));
    if(!shown.some(t=>t.id===tabId))tabId=shown[0].id;
    drawTabs();paginate();show();
    hint();
  }
  // the keys or buttons of the device in use; a touch screen has the bookmarks, corners and ✕ instead
  function hint(){
    const touch=currentDevice()==='touch',pair=(a,b)=>controlLabel(a)+' and '+controlLabel(b);
    const text=touch?'':controlLabel('journalClose')+' to close  ·  '+pair('journalTabPrev','journalTabNext')+' change section  ·  '+
      pair('journalPrev','journalNext')+' turn pages';
    dom.hint.hidden=touch;
    if(dom.hint.textContent!==text)dom.hint.textContent=text;
  }
  function leaf(back){
    clearTimeout(leafTimer);dom.spread.querySelector('.j-leaf')?.remove();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const l=el('div','j-leaf'+(back?' back':''),{'aria-hidden':'true'});dom.spread.append(l);
    leafTimer=setTimeout(()=>l.remove(),320);
  }
  function turn(d){
    const at=spreadAt,had=document.activeElement;
    spreadAt+=d;show();
    if(spreadAt===at)return;
    leaf(d<0);sfx('voxelLeaf');
    if(had===dom.prev||had===dom.next)(had.disabled?dom.rail.querySelector('[aria-selected="true"]'):had).focus();
  }
  function pick(id){
    if(id===tabId||!shown.some(t=>t.id===id))return;
    const back=shown.findIndex(t=>t.id===id)<shown.findIndex(t=>t.id===tabId);
    tabId=id;spreadAt=0;drawTabs();paginate();show();leaf(back);sfx('voxelLeaf');
  }
  const step=d=>{const i=shown.findIndex(t=>t.id===tabId);pick(shown[(i+d+shown.length)%shown.length].id)};

  // While open the journal takes every key press before the game, a room or the phone can see it.
  function onKey(e){
    e.stopImmediatePropagation();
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
    if(dom.rail.contains(e.target)&&(e.code==='ArrowUp'||e.code==='ArrowDown')){e.preventDefault();step(e.code==='ArrowUp'?-1:1);dom.rail.querySelector('[aria-selected="true"]').focus();return}
    for(const [id,fn] of [['journalTabPrev',()=>step(-1)],['journalTabNext',()=>step(1)],['journalPrev',()=>turn(-1)],['journalNext',()=>turn(1)]])
      if(is(id)){e.preventDefault();fn();return}
  }
  const onResize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!open)return;if(typing()){stale=true;return}render()},120)};

  const api={
    build,
    get isOpen(){return open},
    get tab(){return tabId},
    get page(){return spreadAt},
    open(){
      if(open||!canUse())return false;
      build();
      returnFocus=document.activeElement;
      open=true;onOpen();
      data=journalData(read,live());
      dom.wrap.hidden=false;spreadAt=0;render();
      addEventListener('keydown',onKey,true);addEventListener('resize',onResize);
      dom.rail.querySelector('[aria-selected="true"]')?.focus();
      sfx('voxelPouch');
      return true;
    },
    close(why='user'){
      if(!open)return;
      addDraft();   // a note left in the box is kept, not lost
      open=false;
      removeEventListener('keydown',onKey,true);removeEventListener('resize',onResize);
      if(dom.wrap.contains(document.activeElement))document.activeElement.blur();
      dom.wrap.hidden=true;
      sfx('voxelPouch');
      onClose(why);
      if(returnFocus?.isConnected&&returnFocus!==document.body&&returnFocus.getClientRects().length)returnFocus.focus();
      returnFocus=null;
    },
    // controller: hit(button) is true on the press
    pad(hit){
      if(!open)return;
      hint();
      if(padMatch('journalClose',hit))api.close();
      else if(padMatch('journalTabPrev',hit))step(-1);
      else if(padMatch('journalTabNext',hit))step(1);
      else if(padMatch('journalPrev',hit))turn(-1);
      else if(padMatch('journalNext',hit))turn(1);
    },
  };
  return api;
}
