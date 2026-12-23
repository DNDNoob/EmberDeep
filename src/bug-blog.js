// The Bug Blog: a notebook on the lobby computers where players write down bugs they find and send them to the developer.
//
// Notes live on this device (store key "bugBlog") until they are sent. Sending needs a signed-in account (src/account.js):
// each report is one Firestore document in bugReports/, readable only by the player who wrote it and by the developer in the
// Firebase console (see firebase/firestore.rules). A note sent while signed out waits as "queued" and goes out by itself the
// next time the player is signed in and opens the blog.
//
// The panel is the same for every lobby computer: game.js shows it in place of the computer's own panel (openBugBlog).
export const BUG_LIMITS={title:80,text:1000,where:80,notes:40};
const STATES={draft:'Saved on this computer',queued:'Waiting to send (sign in at the Settings computer)',sending:'Sending...',sent:'Sent to the developer',failed:'Could not send yet'};

const clean=(value,max)=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,max);
const stamp=at=>{const d=new Date(at);return Number.isFinite(d.getTime())?d.toISOString().slice(0,16).replace('T',' '):''};

// The notes as stored, with anything malformed dropped, so an old or edited save cannot break the panel.
export function readBugNotes(raw){
  const list=Array.isArray(raw?.notes)?raw.notes:[];
  const notes=[];
  for(const n of list){
    if(!n||typeof n!=='object')continue;
    const title=clean(n.title,BUG_LIMITS.title),text=clean(n.text,BUG_LIMITS.text);
    if(!title&&!text)continue;
    const state=Object.hasOwn(STATES,n.state)&&n.state!=='sending'?n.state:'draft';
    notes.push({id:clean(n.id,24)||Math.random().toString(36).slice(2,10),title,text,where:clean(n.where,BUG_LIMITS.where),
      at:Number.isFinite(n.at)?n.at:0,state,...(Number.isFinite(n.sentAt)?{sentAt:n.sentAt}:{})});
  }
  return notes.slice(0,BUG_LIMITS.notes);
}

// The document a note becomes in bugReports/. Keep its keys in step with firebase/firestore.rules.
export function bugReport(note,{uid,name,build,device,depth},now){
  return {uid,name:clean(name,16),title:clean(note.title,BUG_LIMITS.title)||'(no title)',text:clean(note.text,BUG_LIMITS.text),
    where:clean(note.where,BUG_LIMITS.where),build:clean(build,40),device:clean(device,16),depth:Math.max(0,Math.min(999,depth|0)),at:now};
}

// $: element lookup. store: {get,set}. account: src/account.js (user, warm(), report(data)).
// context(): {name, build, device, depth} for the report.
export function createBugBlog({$,store,account,context=()=>({}),now=()=>Date.now()}){
  let notes=readBugNotes(store.get('bugBlog',null));
  let editing=null;
  const form=$('bugForm'),titleIn=$('bugTitle'),textIn=$('bugText'),whereIn=$('bugWhere'),list=$('bugList'),status=$('bugStatus');
  const save=()=>store.set('bugBlog',{notes:notes.map(({state,...n})=>({...n,state:state==='sending'?'queued':state}))});
  const say=text=>{status.textContent=text};
  const signedIn=()=>!!account.user;

  function render(){
    const items=notes.map(note=>{
      const item=document.createElement('li'),head=document.createElement('h2'),meta=document.createElement('time'),body=document.createElement('p'),
        state=document.createElement('p'),row=document.createElement('div');
      item.dataset.state=note.state;
      head.textContent=note.title||'(no title)';
      meta.textContent=[stamp(note.at),note.where].filter(Boolean).join('  ·  ');
      body.textContent=note.text;
      state.className='bug-state';state.textContent=STATES[note.state];
      row.className='bug-actions';
      const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);row.append(b);return b};
      if(note.state!=='sent'&&note.state!=='sending'){
        button('Edit',()=>edit(note.id));
        button('Send',()=>send(note.id));
      }
      button(note.state==='sent'?'Remove from list':'Delete',()=>remove(note.id));
      item.append(meta,head);
      if(note.text)item.append(body);
      item.append(state,row);
      return item;
    });
    if(!items.length){
      const empty=document.createElement('li');empty.className='bug-empty';
      empty.textContent='No notes yet. When something looks broken, write down what happened and where.';
      items.push(empty);
    }
    list.replaceChildren(...items);
  }
  function edit(id){
    const note=notes.find(n=>n.id===id);if(!note)return;
    editing=id;titleIn.value=note.title;textIn.value=note.text;whereIn.value=note.where;
    say('Editing your note. Save it again when you are done.');titleIn.focus();
  }
  function remove(id){
    notes=notes.filter(n=>n.id!==id);
    if(editing===id){editing=null;form.reset()}
    save();render();say('Note removed.');
  }
  function keep(){
    const title=clean(titleIn.value,BUG_LIMITS.title),text=clean(textIn.value,BUG_LIMITS.text),where=clean(whereIn.value,BUG_LIMITS.where);
    if(!title&&!text){say('Write what went wrong first.');titleIn.focus();return null}
    let note=editing&&notes.find(n=>n.id===editing);
    if(note)Object.assign(note,{title,text,where,state:note.state==='failed'?'draft':note.state});
    else{
      if(notes.length>=BUG_LIMITS.notes){say('The blog is full. Delete an old note to make room.');return null}
      note={id:now().toString(36)+Math.random().toString(36).slice(2,6),title,text,where,at:now(),state:'draft'};
      notes.unshift(note);
    }
    editing=null;form.reset();
    save();render();
    return note;
  }
  async function send(id){
    const note=notes.find(n=>n.id===id);
    if(!note||note.state==='sent'||note.state==='sending')return;
    if(!signedIn()){
      note.state='queued';save();render();
      say('Sign in with Google at the Settings computer to send notes. This one waits here and sends itself once you are signed in.');
      account.warm?.();
      return;
    }
    note.state='sending';render();
    try{
      const c=context();
      await account.report(bugReport(note,{...c,uid:account.user.uid},now()));
      note.state='sent';note.sentAt=now();
      say('Thanks! Your note went to the developer.');
    }catch(e){
      console.warn('bug blog:',e);
      note.state='failed';
      say('That note did not send. Check your connection and press Send again.');
    }
    save();render();
  }
  // queued notes go out by themselves once the player is signed in
  async function flush(){
    if(!signedIn())return;
    for(const note of notes.filter(n=>n.state==='queued'))await send(note.id);
  }

  form.addEventListener('submit',e=>{
    e.preventDefault();
    const note=keep();
    if(note&&e.submitter?.id==='bugSend')send(note.id);
    else if(note)say('Saved. Press Send when you want the developer to see it.');
  });
  render();
  return {
    open(){
      notes=readBugNotes(store.get('bugBlog',null));
      say(signedIn()?'':'Notes stay on this computer. Sign in at the Settings computer to send them.');
      render();account.warm?.();flush();
    },
    flush,
    get notes(){return notes.map(n=>({...n}))},
  };
}
