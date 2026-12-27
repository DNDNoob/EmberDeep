// Who can hear the player: one small line while a character is in earshot and the microphone is on (src/npc-talk.js).
export default {
  id:'ears',order:105,
  visible:()=>true,
  draw(g,c){g.setText('earLine',c.earLine())}
};
