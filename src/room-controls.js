// Door-room actions. The bindings live in the shared table in src/input.js; this file only turns
// the pressed keys, controller buttons and touch flags into the room action names.
import {ACTIONS,PAD,held,padHeld,controlLabel} from './input.js';

// list: a reply list is open (src/talk-list.js): up and down pick a row, so the d-pad does not crouch or ride meanwhile
export function roomActions(keys,buttons,{mode,list=false,mouse=false,touchPress=false,touchJump=false,touchCrouch=false,touchMount=false,touchStrike=false,keyboardSprint=!!(keys.ShiftLeft||keys.ShiftRight)}){
  const action=name=>held(name,keys)||padHeld(name,buttons);
  const free=list?Array.from(buttons,(v,i)=>i===PAD.UP||i===PAD.DOWN?false:v):buttons,move=name=>held(name,keys)||padHeld(name,free);
  const table=mode==='table',choice=mode==='choice';
  return {
    press:action('press')||mouse||touchPress,
    crouch:!table&&!choice&&(move('crouch')||touchCrouch),
    jump:!table&&(action('jump')||touchJump),
    back:action('back')||(table&&!!keys.Backspace),
    alternate:action('alternate'),
    tool:action('tool'),
    start:table&&action('start'),
    navUp:(table||choice||list)&&action('navUp'),navDown:(table||choice||list)&&action('navDown'),
    navLeft:(table||choice)&&action('navLeft'),navRight:(table||choice)&&action('navRight'),
    sprint:!!(keyboardSprint||padHeld('sprintHold',buttons)||padHeld('sprintLatch',buttons)),
    ride:move('shipRide')||move('ride'),
    mount:!table&&!choice&&(move('mount')||touchMount),   // call one's own mount (src/aritor/mounts/)
    strike:!table&&!choice&&(action('strike')||touchStrike),   // src/aritor/street/
    fly:!table&&!choice&&action('fly'),   // temporary: src/aritor/fly.js
  };
}

export function roomControlLabel(action,device){
  return ACTIONS[action]?controlLabel(action,device):action;
}
