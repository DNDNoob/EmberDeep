import {RESEARCH_CATEGORIES,RESEARCH_UNLOCKS,RESEARCH_MOBS,ROOM_RESEARCH,researchMob,researchTarget,researchPercent,
  recordingProgress,researchEventName,researchBoss,trialMob} from './mob-research.js';

export function createPhone(root,openButton,{canUse,onOpen,onClose,onCapture,onRecord,onPlaySound,onTab,onChat,onTrial,onCall,onRoomAct=()=>{}}){
  const tabs=[...root.querySelectorAll('[data-phone-tab]')];
  const panels=[...root.querySelectorAll('[data-phone-panel]')];
  const find=name=>root.querySelector('[data-phone-'+name+']');
  const status=find('status'),capture=find('capture'),gallery=find('gallery'),record=find('record'),assist=find('assist');
  const selectors=[...root.querySelectorAll('[data-phone-mob]')].map(el=>({el,rooms:el.closest('[data-phone-panel]').dataset.phonePanel==='archive'}));
  const categories=RESEARCH_CATEGORIES.map(({id,label,target})=>{
    const row=document.createElement('li');
    row.innerHTML='<div><strong></strong><small></small></div><span></span>';
    row.querySelector('strong').textContent=label;
    find('categories').append(row);
    return {id,row,target};
  });
  const unlocks=RESEARCH_UNLOCKS.map(({at,label,detail})=>{
    const row=document.createElement('li');
    row.innerHTML='<span></span><div><strong></strong><small></small></div>';
    row.querySelector('strong').textContent=label;
    row.querySelector('small').textContent=detail;
    find('unlocks').append(row);
    return {at,row,label,detail};
  });
  let last=null,shared=false,open=false,selected=0,fieldSpecies=0,session=null,arena=null;
  for(const {el,rooms} of selectors){
    el.replaceChildren(...RESEARCH_MOBS.map(({type,name})=>new Option(name,type)));
    if(rooms){
      const group=document.createElement('optgroup');group.label='Strange-door encounters';
      group.append(...ROOM_RESEARCH.map(({type},i)=>new Option('Unidentified creature '+(i+1),type)));
      el.append(group);
    }
    el.addEventListener('change',()=>{
      selected=Number(el.value);
      if(researchMob(selected).profile!=='sighting')fieldSpecies=selected;
      status.textContent='';draw();
    });
  }

  function select(name){
    if(name==='camera'&&selected!==fieldSpecies){selected=fieldSpecies;status.textContent='';draw()}
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.phoneTab===name));
    for(const panel of panels)panel.hidden=panel.dataset.phonePanel!==name;
    if(name==='room')drawRoom();
    if(open)onTab(name);
  }
  function draw(){
    if(!open||!last)return;
    const entry=last[selected],mob=researchMob(selected),sighting=mob.profile==='sighting';
    const name=sighting&&!entry.counts[0]?'Unidentified creature':mob.name;
    const percent=researchPercent(entry,mob),recordings=recordingProgress(entry),defense=mob.profile==='defense';
    for(const {el,rooms} of selectors){
      RESEARCH_MOBS.forEach((species,i)=>{
        el.options[i].textContent=species.name+' · '+researchPercent(last[species.type],species)+'%';
      });
      if(rooms)ROOM_RESEARCH.forEach(({type,name},i)=>{
        el.options[RESEARCH_MOBS.length+i].textContent=last[type].counts[0]?name+' · 100%':'Unidentified creature '+(i+1)+' · 0%';
      });
      el.value=rooms?selected:fieldSpecies;
    }
    find('species').textContent=name;
    find('scope').textContent=shared?'Shared with this maze run':'Solo maze run';
    find('percent').textContent=percent+'%';
    find('meter').value=percent;
    for(const [i,{id,row}] of categories.entries()){
      const target=researchTarget(mob,i);
      row.hidden=!target;
      const count=entry.counts[i];
      row.classList.toggle('done',count===target);
      row.querySelector('span').textContent=count+' / '+target;
      row.querySelector('strong').textContent=id==='take'&&mob.profile==='drain'?'Torch drains':RESEARCH_CATEGORIES[i].label;
      row.querySelector('small').textContent={
        discover:sighting?'Spot this creature during a live room visit':'Spot this creature in the maze',deal:'Land hits in combat',
        take:mob.profile==='drain'?'Let a Wisp drain your torch':'Take wounds'+(selected===0?' below Depth 1':''),
        kill:'Defeat this creature',death:'Fall to this creature’s wounds',loot:'Pick up gems dropped by this creature',
        record:'Field captures '+recordings.field+'/2'+(defense?' · Defense '+(recordings.defense?'recorded':'required'):'')
      }[id];
    }
    for(const {at,row,label,detail} of unlocks){
      row.hidden=sighting||!defense&&at<99;
      if(sighting)continue;
      row.querySelector('strong').textContent=at===100&&!defense?'Research complete':label;
      row.querySelector('small').textContent=at===100&&!defense?
        entry.trial?.won?'Trial victory recorded.':'Defeat '+researchBoss(mob).name+' to complete this entry.':detail;
      row.classList.toggle('done',percent>=at);
      row.querySelector('span').textContent=percent>=at?'✓ '+at+'%':at+'%';
    }
    capture.disabled=entry.photos.length>=2;
    gallery.replaceChildren(...entry.photos.map(({image,depth},i)=>{
      const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');
      img.src=image;img.alt=name+' evidence photo '+(i+1);
      caption.textContent=name+' · Depth '+depth;
      figure.append(img,caption);
      return figure;
    }));
    find('events').replaceChildren(...entry.events.map(event=>{
      const row=document.createElement('li'),details=document.createElement('div');
      const title=document.createElement('strong'),meta=document.createElement('small');
      title.textContent=researchEventName(mob,event.kind);
      const seconds=String(event.time%60).padStart(2,'0');
      meta.textContent='Depth '+event.depth+' · '+Math.floor(event.time/60)+':'+seconds+(event.target?' · Target: '+event.target:'');
      details.append(title,meta);row.append(details);
      if(event.kind==='sound'){
        const play=document.createElement('button');play.type='button';play.textContent='Play '+mob.soundLabel.toLowerCase();
        play.addEventListener('click',()=>onPlaySound(selected));row.append(play);
      }
      return row;
    }));
    find('empty').hidden=entry.photos.length+entry.events.length>0;
    assist.hidden=!defense||percent<75||percent>=100;
    assist.disabled=session?.help&&session.type===selected;
    record.textContent=session?(session.type===selected?'Stop recording':'Stop '+researchMob(session.type).name+' recording'):'Start recording';
    const locked=trialMob(arena)||RESEARCH_MOBS.find(({type})=>last[type].trial&&!last[type].trial.won);
    const other=locked&&locked.type!==selected;
    find('trial').hidden=percent!==99||!!entry.trial;
    find('trial').disabled=!!other;
    const trialNote=find('trial-note');
    trialNote.hidden=!entry.trial&&!(other&&percent===99);
    trialNote.textContent=entry.trial?.won?researchBoss(mob).name+' defeated.':
      entry.trial||other?'The elevator is locked to '+researchBoss(locked||mob).arena+'.':'';
    find('chat-form').hidden=!shared;
    find('chat-off').hidden=shared;
  }
  function show(){
    if(open||!canUse())return;
    open=true;root.hidden=false;openButton.setAttribute('aria-expanded','true');
    status.textContent='';draw();onOpen();onTab(tabs.find(tab=>tab.getAttribute('aria-pressed')==='true').dataset.phoneTab);
    root.querySelector('[data-phone-close]').focus();
  }
  function close(restore=false){
    if(!open)return;
    open=false;root.hidden=true;openButton.setAttribute('aria-expanded','false');onClose(restore);
  }
  openButton.addEventListener('click',()=>open?close(true):show());
  root.querySelector('[data-phone-close]').addEventListener('click',()=>close(true));
  for(const tab of tabs)tab.addEventListener('click',()=>select(tab.dataset.phoneTab));
  capture.addEventListener('click',()=>onCapture(selected));
  record.addEventListener('click',()=>onRecord(false,selected));
  assist.addEventListener('click',()=>onRecord(true,selected));
  find('trial').addEventListener('click',()=>onTrial(selected));
  find('chat-form').addEventListener('submit',event=>{
    event.preventDefault();
    const input=find('chat-input');
    if(onChat(input.value))input.value='';
  });
  let callKey='';
  // a room's own app: one extra tab, shown only while a room has one ({label, render() -> html}); its buttons carry data-act
  const roomTab=tabs.find(tab=>tab.dataset.phoneTab==='room'),roomPanel=find('room');
  let roomApp=null;
  roomPanel?.addEventListener('click',event=>{
    const b=event.target.closest?.('[data-act]');
    if(b&&roomApp&&!b.disabled){onRoomAct(b.dataset.act);drawRoom()}
  });
  function drawRoom(){if(roomApp&&roomPanel&&!roomPanel.hidden)roomPanel.innerHTML=roomApp.render()}
  select('archive');
  return {get open(){return open},show,close,select,
    sync(research,multiplayer,activeArena){last=research;shared=multiplayer;arena=activeArena;draw()},
    available(value){openButton.hidden=!value;if(!value)close()},
    recording(next){session=next;draw()},
    calls({status,peers,actions}){
      const key=JSON.stringify([status,peers,actions]);
      if(key===callKey)return;
      callKey=key;
      find('call-status').textContent=status;
      const button=(label,action,id)=>{
        const el=document.createElement('button');el.type='button';el.textContent=label;
        el.addEventListener('click',()=>onCall(action,id));return el;
      };
      find('call-peers').replaceChildren(...peers.map(({id,name})=>{
        const row=document.createElement('li'),title=document.createElement('strong');
        title.textContent=name;row.append(title,button('Call','dial',id));return row;
      }));
      find('call-actions').replaceChildren(...actions.map(([label,action])=>button(label,action)));
    },
    notice(message){status.textContent=message},
    // set or clear the room's app; the tab shows only while there is one
    room(app){
      if(app===roomApp)return;
      roomApp=app||null;
      if(roomTab){roomTab.hidden=!roomApp;if(roomApp)roomTab.textContent=roomApp.label}
      if(!roomApp&&roomTab?.getAttribute('aria-pressed')==='true')select('archive');
      drawRoom();
    },
    redrawRoom:drawRoom,
    get roomApp(){return roomApp}
  };
}
