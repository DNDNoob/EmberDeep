// Door-room actions. The bindings live in the shared table in src/input.js; this file only turns
// the pressed keys, controller buttons and touch flags into the room action names.
import {ACTIONS,held,padHeld,controlLabel} from './input.js';

export function roomActions(keys,buttons,{mode,mouse=false,touchPress=false,touchJump=false,touchCrouch=false,keyboardSprint=!!(keys.ShiftLeft||keys.ShiftRight)}){
  const action=name=>held(name,keys)||padHeld(name,buttons);
  const table=mode==='table',choice=mode==='choice';
  return {
    press:action('press')||mouse||touchPress,
    crouch:!table&&!choice&&(action('crouch')||touchCrouch),
    jump:!table&&(action('jump')||touchJump),
    back:action('back')||(table&&!!keys.Backspace),
    alternate:action('alternate'),
    tool:action('tool'),
    start:table&&action('start'),
    navUp:(table||choice)&&action('navUp'),navDown:(table||choice)&&action('navDown'),
    navLeft:(table||choice)&&action('navLeft'),navRight:(table||choice)&&action('navRight'),
    sprint:!!(keyboardSprint||padHeld('sprintHold',buttons)||padHeld('sprintLatch',buttons)),
    ride:action('shipRide')||action('ride'),
    fly:!table&&!choice&&action('fly'),   // temporary: src/aritor/fly.js
  };
}

export function roomControlLabel(action,device){
  return ACTIONS[action]?controlLabel(action,device):action;
}
