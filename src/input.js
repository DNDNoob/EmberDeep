// The one place that says which keyboard key, controller button and on-screen touch button
// does what, in which scene, and what each is called on screen.
//
// Every row in ACTIONS is
//   keys    KeyboardEvent.code values
//   pad     standard-mapping gamepad button indices (Xbox names in PAD)
//   touch   id of the on-screen button (or null when touch uses a gesture or nothing)
//   label   what to show the player: [keyboard, controller, touch]
//   scenes  where the row applies: title, play, room, talk, pause, dead, lobbyPause, roomPause, leaveAsk, journal, bag, any
//
// Same key, different scene = different row (Q is pickaxe in the maze, alternate in a room and
// close in a conversation); they are meant to stay separate. Handlers ask the table instead of
// comparing e.code or a button index:
//   actionPressed('pickaxe',e,scene)   keyboard event matches the row (and the scene applies)
//   padMatch('pickaxe',hit)            controller edge/hold test for the row's buttons
//   held('hedgeCurl',keys)             any of the row's keys is down
//   touchButton('pickaxe',down,up)     binds the row's on-screen button
//   controlLabel('use')                what to call it for the device the player is using right now
//
// Rebinding is not built, but the table is the whole story: a rebinding screen only has to edit or
// override rows here (ACTIONS[id].keys / .pad / .label), or call overrideActions({id:{keys:[...]}}).
// Nothing else hard-codes a key or button index. Labels do not follow overrides automatically;
// pass `label` with the override.

export const PAD={A:0,B:1,X:2,Y:3,LB:4,RB:5,LT:6,RT:7,BACK:8,START:9,L3:10,R3:11,UP:12,DOWN:13,LEFT:14,RIGHT:15};

const row=(keys,pad,touch,label,scenes)=>({keys,pad,touch,label,scenes});
const K=(...c)=>c;
const ENTER=['Enter','NumpadEnter'];
const digits=n=>Array.from({length:n},(_,i)=>'Digit'+(i+1));

const use=row(['KeyE'],[PAD.X],'tFlash',['E','X','USE'],['play']);

export const ACTIONS={
  // ---- anywhere -------------------------------------------------------------------------------
  fullscreen:row(K('KeyF'),[],null,['F','',''],['any']),
  mute:row(K('KeyV'),[],null,['V','',''],['any']),
  brightUp:row(K('BracketRight'),[],null,['] ','',''],['any']),
  brightDown:row(K('BracketLeft'),[],null,['[ ','',''],['any']),
  camera:row(K('KeyJ'),[],null,['J','',''],['title','play','room']),
  phone:row(K('KeyO'),[],null,['O','',''],['any']),
  doorParty:row(K('KeyN'),[],null,['N','',''],['any']),
  sprint:row(K('ShiftLeft','ShiftRight'),[],null,['Shift','LT','Push the stick fully'],['title','play','room']),
  sprintHold:row([],[PAD.LT],null,['','LT',''],['play','room']),
  sprintLatch:row([],[PAD.L3],null,['','L3',''],['play','room']),
  titleSprint:row([],[PAD.LB,PAD.LT],null,['','LB',''],['title']),
  walkForward:row(K('KeyW','ArrowUp'),[],null,['W','',''],['play','room']),
  walkBack:row(K('KeyS','ArrowDown'),[],null,['S','',''],['play','room']),
  walkLeft:row(K('KeyA','ArrowLeft'),[],null,['A','',''],['play','room']),
  walkRight:row(K('KeyD','ArrowRight'),[],null,['D','',''],['play','room']),
  // pad Start pauses in every walking scene; the lobby opens ship settings first when it can
  pause:row(K('Escape','KeyP'),[PAD.START],'tPause',['Esc','Menu','Pause'],['title','play','room']),
  // rooms and the maze share one crouch; X rolls instead while a hedgehog
  crouch:row(K('KeyX','ControlLeft','ControlRight'),[PAD.DOWN],'tCrouch',['X','D-pad ↓','Crouch'],['play','room']),
  jump:row(K('Space'),[PAD.A],'tJump',['Space','A','Jump'],['play','room']),

  // ---- the journal (src/journal/). Back opens it in the lobby only; in the maze and rooms it is a button on the pause panel ----
  journal:row(K('KeyL'),[PAD.BACK],'tJournal',['L','Back','Journal'],['title','play','room']),
  journalClose:row(K('KeyL','Escape'),[PAD.B],null,['L','B','Close'],['journal']),
  journalTabPrev:row(K('KeyQ'),[PAD.LB],null,['Q','LB',''],['journal']),
  journalTabNext:row(K('KeyE'),[PAD.RB],null,['E','RB',''],['journal']),
  journalPrev:row(K('ArrowLeft','KeyA'),[PAD.LEFT],null,['←','D-pad ←',''],['journal']),
  journalNext:row(K('ArrowRight','KeyD'),[PAD.RIGHT],null,['→','D-pad →',''],['journal']),
  // the journal's map (src/journal/maps/): a door room that offers one opens straight on it; on the map, the arrows move it
  journalMapKey:row(K('KeyM'),[],'tRoomMap',['M','','MAP'],['room','journal']),
  journalPanUp:row(K('ArrowUp','KeyW'),[PAD.UP],null,['↑','D-pad ↑',''],['journal']),
  journalPanDown:row(K('ArrowDown','KeyS'),[PAD.DOWN],null,['↓','D-pad ↓',''],['journal']),
  journalZoomIn:row(K('Equal','NumpadAdd'),[PAD.RT],null,['+','RT',''],['journal']),
  journalZoomOut:row(K('Minus','NumpadSubtract'),[PAD.LT],null,['−','LT',''],['journal']),
  journalFind:row(K('Home'),[PAD.A],null,['Home','A',''],['journal']),

  // ---- the bag in Aritor (src/aritor/bag/screen.js): one press opens it in a room that has one, and the rest work inside it ----
  bag:row(K('KeyI'),[PAD.R3],'tInv',['I','R3','BAG'],['room']),
  bagClose:row(K('KeyI','Escape'),[PAD.B,PAD.R3,PAD.START],null,['I','B','Close'],['bag']),
  bagUp:row(K('ArrowUp','KeyW'),[PAD.UP],null,['↑','D-pad ↑',''],['bag']),
  bagDown:row(K('ArrowDown','KeyS'),[PAD.DOWN],null,['↓','D-pad ↓',''],['bag']),
  bagLeft:row(K('ArrowLeft','KeyA'),[PAD.LEFT],null,['←','D-pad ←',''],['bag']),
  bagRight:row(K('ArrowRight','KeyD'),[PAD.RIGHT],null,['→','D-pad →',''],['bag']),
  bagTagPrev:row(K('KeyQ'),[PAD.LB],null,['Q','LB',''],['bag']),
  bagTagNext:row(K('KeyE'),[PAD.RB],null,['E','RB',''],['bag']),
  bagPick:row(K('Enter','NumpadEnter','Space'),[PAD.A],null,['Enter','A',''],['bag']),   // wear it, take it off, or sell one
  bagKeep:row(K('KeyK'),[PAD.X],null,['K','X',''],['bag']),
  bagSort:row(K('KeyR'),[PAD.Y],null,['R','Y',''],['bag']),
  bagStack:row(K('KeyG'),[PAD.LT],null,['G','LT',''],['bag']),
  bagAll:row(K('KeyF'),[PAD.RT],null,['F','RT',''],['bag']),
  bagSide:row(K('Tab'),[PAD.BACK],null,['Tab','Back',''],['bag']),

  // ---- a mount of one's own in Aritor (src/aritor/mounts/): the whistle that brings it ----
  mount:row(K('KeyR'),[PAD.UP],'tMount',['R','D-pad ↑','CALL'],['room']),

  // ---- a blow, a hunting arrow (src/aritor/street/) ----
  strike:row(K('KeyG'),[PAD.RT],'tStrike',['G','RT','HIT'],['room']),

  // ---- the workbench in Aritor (src/aritor/craft/screen.js): the press opens it at a bench, and these work inside it ----
  craftClose:row(K('Escape','KeyI'),[PAD.B,PAD.START],null,['Esc','B','Close'],['craft']),
  craftUp:row(K('ArrowUp','KeyW'),[PAD.UP],null,['↑','D-pad ↑',''],['craft']),
  craftDown:row(K('ArrowDown','KeyS'),[PAD.DOWN],null,['↓','D-pad ↓',''],['craft']),
  craftPlainer:row(K('ArrowLeft','KeyA'),[PAD.LEFT],null,['←','D-pad ←',''],['craft']),
  craftFiner:row(K('ArrowRight','KeyD'),[PAD.RIGHT],null,['→','D-pad →',''],['craft']),
  craftTagPrev:row(K('KeyQ'),[PAD.LB],null,['Q','LB',''],['craft']),
  craftTagNext:row(K('KeyE'),[PAD.RB],null,['E','RB',''],['craft']),
  craftDo:row(K('Enter','NumpadEnter','Space'),[PAD.A],null,['Enter','A',''],['craft']),   // make it, buy one, and each stroke
  craftStuff:row(K('KeyR'),[PAD.Y],null,['R','Y',''],['craft']),
  craftWant:row(K('KeyG'),[PAD.X],null,['G','X',''],['craft']),
  craftWear:row(K('KeyF'),[PAD.RT],null,['F','RT',''],['craft']),
  craftSide:row(K('Tab'),[PAD.BACK],null,['Tab','Back',''],['craft']),

  // ---- lobby ----------------------------------------------------------------------------------
  titleUse:row(K('KeyE','Enter'),[PAD.X,PAD.RT],'tFlash',['E','X','USE'],['title']),
  studyExit:row(K('KeyQ','Escape','Backspace'),[],null,['Q','',''],['title']),   // leave the planet/orrery study view
  titleCamera:row([],[PAD.R3],null,['J','R3',''],['title']),

  // ---- maze -----------------------------------------------------------------------------------
  use,
  talk:row(use.keys,use.pad,use.touch,['E','X','TALK'],['play']),
  open:row(use.keys,use.pad,use.touch,['E','X','OPEN'],['play']),
  help:row(use.keys,use.pad,use.touch,['E','X','HELP'],['play']),
  useAlt:row([],[PAD.B],null,['','B',''],['play']),     // B acts as Use only while the belt is empty
  grannyMash:row(K('Space','KeyE','Enter'),[PAD.A,PAD.X,PAD.RT],null,['Space','A','Tap'],['play']),
  weaponCycle:row(K('KeyY'),[],null,['Y','',''],['play']),
  slugPeel:row(K('KeyU'),[PAD.Y],'tPeel',['U','Y','PEEL'],['play']),
  map:row(K('KeyM','Tab'),[PAD.Y],'tMap',['M','Y','Map'],['play']),
  pickaxe:row(K('KeyQ'),[PAD.RB],'tPick',['Q','RB','PICK'],['play']),
  ride:row(K('KeyR'),[PAD.UP],'tMoose',['R','D-pad ↑','RIDE'],['play']),
  shipRide:row(K('KeyR'),[PAD.UP],null,['R','D-pad ↑','RIDE'],['title']),
  lure:row(K('KeyG'),[PAD.DOWN],'tLure',['G','D-pad ↓','LURE'],['play']),
  beltSlot:row(digits(6),[],null,['1-6','',''],['play']),
  beltPrev:row([],[PAD.LEFT],null,['','D-pad ←',''],['play']),
  beltNext:row([],[PAD.RIGHT],null,['','D-pad →',''],['play']),
  drink:row(K('KeyH'),[PAD.BACK],'tDrink',['H','Back','DRINK'],['play']),
  inventory:row(K('KeyI'),[PAD.R3],'tInv',['I','R3','BAG'],['play']),
  prize:row(K('KeyK'),[],'tPrize',['K','','PRIZE'],['play']),        // the carnival prize on top of the pocket
  prizeNext:row(K('KeyL'),[],null,['L','',''],['play']),
  throw:row(K('KeyB'),[PAD.B],'tThrow',['B','B','THROW'],['play']),
  flash:row([],[PAD.LB],'tFlash',['Click','LB','FLASH'],['play']),
  attack:row([],[PAD.RT],'tAtk',['Click','RT','ATTACK'],['play']),
  emote:row(K('KeyT'),[],'tDance',['T','T','DANCE'],['play']),
  chat:row(ENTER,[],'tChat',['Enter','','CHAT'],['play']),
  hedgeCurl:row(K('KeyZ'),[PAD.LB],'tCurl',['Z','LB','CURL'],['play']),
  hedgeRoll:row(K('KeyX'),[PAD.R3],'tRoll',['X','R3','ROLL'],['play']),
  voice:row(K('KeyC'),[],'tTalk',['C','','TALK'],['play','room']),
  finishArchive:row(K('KeyT'),[PAD.BACK],null,['T','Back','Finish'],['play','room']),
  finishArchiveEsc:row(K('Escape'),[],null,['Esc','',''],['room']),

  // ---- talk -----------------------------------------------------------------------------------
  talkClose:row(K('Escape','KeyQ'),[PAD.B,PAD.START],null,['Esc','B','Close'],['talk']),
  talkUp:row(K('ArrowUp','KeyW'),[PAD.UP],null,['↑','D-pad ↑',''],['talk']),
  talkDown:row(K('ArrowDown','KeyS'),[PAD.DOWN],null,['↓','D-pad ↓',''],['talk']),
  talkPick:row(K('Enter','KeyE','Space'),[PAD.A,PAD.X],null,['Enter','A','Pick'],['talk']),
  talkChoose:row(digits(9),[],null,['1-9','',''],['talk']),
  talkType:row(K('KeyT'),[],null,['T','',''],['talk']),   // into the "Say something..." box

  // ---- a reply list open in a room (src/talk-list.js): the player walks on; up and down (navUp, navDown) pick a row instead ----
  replyChoose:row(digits(9),[],null,['1-9','',''],['room']),
  replyType:row(K('KeyT'),[],null,['T','',''],['room']),   // the list wins over room chat while it is open
  replyClose:row(K('KeyQ'),[],null,['Q','',''],['room']),   // Esc frees a captured mouse (and pauses) before the page sees it; pad and Esc still close by `back`

  // ---- pause, lobby and room overlays, death --------------------------------------------------
  pauseResume:row(K('Enter','KeyP'),[PAD.A,PAD.START],null,['Enter','Menu','Resume'],['pause']),
  pauseBack:row(K('Escape'),[],null,['Esc','',''],['pause']),
  overlayResume:row(K('Enter','NumpadEnter','KeyP'),[PAD.A,PAD.START],null,['Enter','Menu','Resume'],['lobbyPause','roomPause']),
  overlayBack:row(K('Escape'),[],null,['Esc','',''],['lobbyPause','roomPause']),
  lobbyResumeAlt:row(K('Space'),[PAD.B],null,['Space','B',''],['lobbyPause']),
  quitToTitle:row(K('KeyT'),[PAD.BACK],null,['T','Back','Quit'],['pause','roomPause','dead']),
  // the "leave the game?" window (src/leave-ask.js): Esc, B and the Back press that opened it all mean keep playing
  leaveStay:row(K('Escape'),[PAD.B,PAD.BACK,PAD.START],null,['Esc','B','Keep playing'],['leaveAsk']),
  leaveMove:row(K('ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Tab'),[PAD.LEFT,PAD.RIGHT,PAD.UP,PAD.DOWN],null,['Arrow keys','D-pad',''],['leaveAsk']),
  leavePick:row(K('Enter','NumpadEnter','Space'),[PAD.A],null,['Enter','A',''],['leaveAsk']),
  stationClose:row(K('Escape'),[PAD.B,PAD.BACK],null,['Esc','B','Close'],['station']),
  stationActivate:row([],[PAD.A,PAD.X],null,['','A','Select'],['station']),
  stationUp:row([],[PAD.UP],null,['','D-pad ↑',''],['station']),
  stationDown:row([],[PAD.DOWN],null,['','D-pad ↓',''],['station']),
  stationLeft:row([],[PAD.LEFT],null,['','D-pad ←',''],['station']),
  stationRight:row([],[PAD.RIGHT],null,['','D-pad →',''],['station']),
  deadRestart:row(K('Enter'),[PAD.A,PAD.START],null,['Enter','Menu','New run'],['dead']),
  deadRetry:row(K('KeyR'),[PAD.X],null,['R','X','Retry'],['dead']),
  deadTitle:row([],[PAD.B],null,['','B',''],['dead']),

  // ---- door rooms (src/room-controls.js reads these) ------------------------------------------
  press:row(K('KeyE'),[PAD.X],'tFlash',['E','X','Use'],['room']),
  back:row(K('Escape'),[PAD.B],null,['Esc','B','Back'],['room']),
  alternate:row(K('KeyQ'),[PAD.Y],null,['Q','Y','Alternate'],['room']),
  mash:row(K('KeyF'),[PAD.A],'tFlash',['F','A','Tap Use'],['room']),   // a carnival game that counts presses (fullscreen waits while one is up)
  tool:row(K('KeyZ'),[PAD.RB],null,['Z','RB','Tool'],['room']),
  // Start used to be Menu; Menu now pauses everywhere. RT is free in rooms (nothing else reads it).
  start:row(ENTER,[PAD.RT],null,['Enter','RT','Start round'],['room']),
  roomChat:row(K('KeyT'),[],'tChat',['T','','CHAT'],['room']),
  roomChatEnter:row(ENTER,[],null,['Enter','',''],['room']),
  navUp:row(K('ArrowUp'),[PAD.UP],null,['↑','D-pad ↑',''],['room']),
  navDown:row(K('ArrowDown'),[PAD.DOWN],null,['↓','D-pad ↓',''],['room']),
  navLeft:row(K('ArrowLeft'),[PAD.LEFT],null,['←','D-pad ←',''],['room']),
  navRight:row(K('ArrowRight'),[PAD.RIGHT],null,['→','D-pad →',''],['room']),
  navigate:row([],[],null,['Arrow keys','D-pad','Tap an option'],['room']),
  navigateHorizontal:row([],[],null,['←/→','D-pad ←/→','Tap an option'],['room']),
  look:row([],[],null,['Mouse or ←/→','Right stick','Drag to look'],['room']),
  fly:row(K('KeyH'),[],null,['H','',''],['room']),   // temporary: src/aritor/fly.js
};

// Rebinding hook: replace fields of rows. Unknown ids are ignored.
export function overrideActions(overrides){
  for(const [id,patch] of Object.entries(overrides||{}))if(ACTIONS[id])Object.assign(ACTIONS[id],patch);
}

const sceneOk=(r,scene)=>!scene||r.scenes.includes('any')||r.scenes.includes(scene);

/** Does this keyboard event belong to the action (in this scene)? */
export function actionPressed(id,e,scene){
  const r=ACTIONS[id];
  return !!r&&r.keys.includes(e.code)&&sceneOk(r,scene);
}
/** Index of the event's key within the action's key list (digit rows), or -1. */
export function actionIndex(id,e,scene){
  const r=ACTIONS[id];
  return r&&sceneOk(r,scene)?r.keys.indexOf(e.code):-1;
}
/** Is any of the action's keys held in a `keys` map? */
export const held=(id,keys)=>ACTIONS[id].keys.some(code=>!!keys[code]);
/** Run a per-button test (`hit` or `down`) over the action's controller buttons. */
export const padMatch=(id,test)=>ACTIONS[id].pad.some(test);
/** Is any of the action's controller buttons down in a raw buttons array? */
export const padHeld=(id,buttons)=>ACTIONS[id].pad.some(i=>!!buttons[i]);

// ---- which device the player is using --------------------------------------------------------
// One tracker for every prompt. Input events call noteDevice(); before any input the fallback
// (configured by game.js) is a touch screen, else a connected controller, else the keyboard.
let last='',fallback=()=>'keyboard',hasPad=()=>false;
export function configureInput(o){fallback=o.fallback||fallback;hasPad=o.hasPad||hasPad}
export function noteDevice(device){last=device}
export function currentDevice(){
  if(last==='controller'&&!hasPad())return fallback();
  return last||fallback();
}
const DEVICE_INDEX={keyboard:0,controller:1,touch:2};
/** Pick one of three values by the device in use. */
export const devicePick=(keyboard,controller,touch,device=currentDevice())=>device==='touch'?touch:device==='controller'?controller:keyboard;
/** The on-screen name of an action for a device (default: the one in use). */
export function controlLabel(id,device=currentDevice()){
  const r=ACTIONS[id];
  return r?r.label[DEVICE_INDEX[device]??0]:id;
}

// ---- typing in a field -----------------------------------------------------------------------
const TYPING='input,select,textarea,[contenteditable]:not([contenteditable="false"])';
const TEXTUAL='input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],input[type=number],input[type=password],textarea,[contenteditable]:not([contenteditable="false"])';
/** True when the key event target is a form field the player is using (input, select, textarea, contenteditable). */
export const isTypingTarget=t=>!!t?.matches?.(TYPING);
/** True when that field takes text (so even WASD belongs to it). */
export const isTextEntry=t=>!!t?.matches?.(TEXTUAL)&&!t.readOnly;

// ---- on-screen touch buttons -----------------------------------------------------------------
/** Bind an on-screen button (an action id with a `touch` button, an element id, or an element). */
export function touchButton(target,down,up,doc=document){
  const el=typeof target==='string'?doc.getElementById(ACTIONS[target]?.touch||target):target;
  if(!el)return null;
  el.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();el.classList.add('on');down(e)},{passive:false});
  const end=e=>{e.preventDefault();e.stopPropagation();el.classList.remove('on');if(up)up(e)};
  el.addEventListener('touchend',end);el.addEventListener('touchcancel',end);
  el.addEventListener('touchmove',e=>{e.preventDefault();e.stopPropagation()},{passive:false});
  return el;
}
