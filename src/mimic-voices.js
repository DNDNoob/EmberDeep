// The mimic in solo play: with no friend to copy, it wears a stranger's face and calls out in one of these voices
// (catalog speakers mimic_1 to mimic_4 in tools/voice/voice-lines.json; their voices are described in tools/voice/voices.json).
// Each appearance picks one voice and keeps it. The lines play from their clips, or the live voice server, or show as a caption.
import {VOICE_LINES} from './voice-lines.js';

export const STRANGER_VOICES=['mimic_1','mimic_2','mimic_3','mimic_4'];
const byVoice=new Map();
export function strangerLines(voice){
  if(!byVoice.has(voice))byVoice.set(voice,Object.keys(VOICE_LINES).filter(id=>VOICE_LINES[id][0]===voice));
  return byVoice.get(voice);
}
// a line for this voice, never the one it just said
export function strangerPick(voice,last,rand=Math.random){
  const all=strangerLines(voice),L=all.filter(id=>id!==last);
  return L.length?L[(rand()*L.length)|0]:all[0]||null;
}
export const strangerText=id=>VOICE_LINES[id]?.[1]||'';
