// Notes: the player's own. The one tab that writes, and it writes only the notes key (through api.save).
// Blocks hold empty places; mount() fills them with fields, so note text is only ever set as a field's value or textContent.
import {NOTE_COUNT,NOTE_CHARS} from './data.js';
import {head,empty,day} from './blocks.js';

const make=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label)e.textContent=label;return e};
function field(value,label){
  const t=make('textarea','j-text');t.value=value;t.maxLength=NOTE_CHARS;t.rows=4;t.setAttribute('aria-label',label);t.spellcheck=true;
  return t;
}

export default {
  id:'notes',name:'Notes',order:60,
  visible:()=>true,
  blocks({notes}){
    return [head('Notes'),'<div class="j-compose" data-compose></div>',
      ...(notes.length?notes.map((n,i)=>'<div class="j-note" data-note="'+(n.id|0)+'"></div>'):[empty('Whatever you want to remember, in your own words.')])];
  },
  // api: data, draft (kept while the game is open), save(notes), redraw(focusId)
  mount(el,api){
    const {notes}=api.data;
    const box=el.matches('[data-compose]')?el:null;
    if(box){
      if(notes.length>=NOTE_COUNT){box.append(make('p','j-more','The notes pages are full ('+NOTE_COUNT+'). Delete one to write another.'));return}
      const t=field(api.draft.text,'New note'),add=make('button','j-btn','Add note');
      t.rows=3;t.placeholder='Write a new note…';add.type='button';
      t.addEventListener('input',()=>{api.draft.text=t.value});
      add.addEventListener('click',()=>{if(api.addDraft())api.redraw('[data-compose] textarea');else t.focus()});
      box.append(t,add);return;
    }
    const n=el.matches('[data-note]')?notes.find(x=>x.id===+el.dataset.note):null;
    if(!n)return;
    const t=field(n.text,'Note'),row=make('div','j-noterow'),del=make('button','j-btn j-quiet','Delete');
    del.type='button';
    t.addEventListener('input',()=>{n.text=t.value;api.save(notes)});
    del.addEventListener('click',()=>{
      // two presses, so a slip costs nothing
      if(del.dataset.sure){api.save(notes.filter(x=>x!==n));api.redraw('[data-compose] textarea');return}
      del.dataset.sure='1';del.textContent='Delete for good?';
    });
    del.addEventListener('blur',()=>{delete del.dataset.sure;del.textContent='Delete'});
    row.append(make('small','',day(n.at)),del);el.append(t,row);
  },
};
