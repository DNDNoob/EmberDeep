// Door room: a zero-gravity scene with no floor. The scene itself is built inside createRooms (src/rooms.js, `galaxy`).
export default {
  id:'galaxy',name:'a door full of stars',look:'galaxy',mode:'look',
  party:'once',shareFrames:true,warps:true,   // the leader can be thrown down floors by a collapsing star
  
  achievements:[],
  hint:({control})=>control('look'),
};
