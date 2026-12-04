// Door room: the picture house. The scene is built from createTheater inside createRooms (src/rooms.js, `theater`).
export default {
  id:'theater',name:'the picture house',look:'theater',action:'TALK',
  shareFrames:true,reportFrame:true,ownLeave:true,
  voiceKey:true,   // V is the player's voice here when there is no microphone
  hostEvent:(m,id,room,io)=>{
    if(m.kind==='voice'&&Array.isArray(m.data)&&m.data.length===2&&m.data.every(Number.isFinite))io.publish('input',{i:m.i,id,kind:m.kind,data:m.data},io.leader(room));
  },
  mobs:['teens'],
  achievements:[{id:'knowledge',title:'Knowledge is power',desc:'Silence the peasants of the picture house'}],
};
