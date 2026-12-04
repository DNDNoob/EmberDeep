// Door room: the glass kiln, a falling-stones puzzle. The scene is built inside createRooms (src/rooms.js, `kiln`).
export default {
  id:'kiln',name:'the glass kiln',look:'kiln',action:'PRESS',css:'kilnroom',
  party:'turn',shareFrames:true,
  boardState:true,   // the board is carried across turns and between members through the party record
  ownHud:true,       // draws its own label, so a spectator's "Watching ..." HUD is skipped
  achievements:[],
  fieldwork:{name:'Glass Kiln',photo:'Active kiln board',recording:'Row burning',
    note:'Full rows burn away. The ash keeps rising while you work.',
    objective:'Burn four rows and return to the maze.',
    challenge:'Careful Firing',seed:72401,moves:36,reward:'Ember wallpaper unlocked.',
    rules:'Burn four rows in 36 shifts or rotations. Drops are free. Ash still rises.',
    sign:['Burn four rows in 36 moves','Drops are free. Ash still rises.'],
    board:true,range:15,cue:'chord',wallpaper:true},
};
