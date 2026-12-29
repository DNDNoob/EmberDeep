// "Leave the game?": the window that stands between a key press and the lobby.
//
// game.js opens it where a single press used to end the visit or the run (Esc, T and controller Back; see askLeave there)
// and holds the world underneath the way the pause panel does. This file is only the window: its words, which
// button is marked, and the presses it takes while it is up. The markup is #leaveAsk in src/shell.html.
//
//   const ask=createLeaveAsk(document,{onStay(by),onLeave(by),onShow(),label})     by: 'key' | 'pad' | 'mouse'
//   ask.open(text)      ask.close()      ask.isOpen      ask.pad(hit,axes)
//
// Keep playing is marked first, and every "back" press means it, so mashing a button never ends a game.
import {actionPressed,controlLabel,currentDevice,noteDevice} from './input.js';

export function createLeaveAsk(doc,{onStay,onLeave,onShow=()=>{}}){
  const $=id=>doc.getElementById(id),wrap=$('leaveAsk'),stay=$('leaveStay'),leave=$('leaveGo'),hint=$('leaveHint');
  const win=doc.defaultView;
  let open=false,shownAt=0,back=null,stick=0,labeled='';
  const marked=()=>doc.activeElement===leave?leave:stay;
  const move=()=>(marked()===stay?leave:stay).focus();
  function done(fn,by){if(!open)return;api.close();fn(by)}
  const pick=by=>marked()===leave?done(onLeave,by):done(onStay,by);
  function hints(){
    const d=currentDevice();if(d===labeled)return;labeled=d;
    hint.hidden=d==='touch';
    hint.textContent=controlLabel('leaveMove',d)+' to choose  ·  '+controlLabel('leavePick',d)+' to pick  ·  '+controlLabel('leaveStay',d)+' to keep playing';
  }
  // First in line for every key press while it is up (it listens from the start, ahead of any room's own listener).
  win.addEventListener('keydown',e=>{
    if(!open)return;
    e.stopImmediatePropagation();
    const is=id=>actionPressed(id,e,'leaveAsk');
    if(e.ctrlKey||e.metaKey||e.altKey||!['leaveStay','leaveMove','leavePick'].some(is))return;   // the browser keeps its own keys
    e.preventDefault();
    if(e.repeat)return;
    noteDevice('keyboard');hints();
    // the Esc that let go of the mouse opened this; some browsers also send it as a key press
    if(is('leaveStay')){if(win.performance.now()-shownAt>300)done(onStay,'key')}
    else if(is('leaveMove'))move();
    else if(is('leavePick'))pick('key');
  },true);
  stay.addEventListener('click',()=>done(onStay,'mouse'));
  leave.addEventListener('click',()=>done(onLeave,'mouse'));
  const api={
    get isOpen(){return open},
    open(text){
      if(open)return;
      open=true;shownAt=win.performance.now();stick=1;labeled='';
      back=doc.activeElement;
      $('leaveText').textContent=text;hints();
      wrap.classList.remove('hidden');stay.focus();
      onShow();
    },
    close(){
      if(!open)return;
      open=false;
      if(wrap.contains(doc.activeElement))doc.activeElement.blur();
      wrap.classList.add('hidden');
      if(back&&back!==doc.body&&back.isConnected&&back.getClientRects().length)back.focus();
      back=null;
    },
    // controller: hit(action) is true on the press; the left stick moves the mark once per push
    pad(hit,x,y){
      if(!open)return;
      hints();
      const pushed=Math.max(Math.abs(x),Math.abs(y))>0.6;
      if(hit('leaveStay')){done(onStay,'pad');return}
      if(hit('leavePick')){pick('pad');return}
      if(hit('leaveMove')||pushed&&!stick)move();
      stick=pushed;
    },
  };
  return api;
}
