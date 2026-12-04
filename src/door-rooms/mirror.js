// Door room: the room behind a mirror. The scene is built inside createRooms (src/rooms.js, `mirror`).
export default {
  id:'mirror',name:'a room behind a mirror',look:'mirror',action:'USE',css:'mirroom',fadeIn:1.4,
  party:'once',shareFrames:true,reportFrame:true,
  mobs:['guest'],
  achievements:[],
  hint:({device,control,press})=>device==='touch'?'Tap an option':control('navigateHorizontal')+' choose · '+press+' confirm',
};
