// What the journal shows. One switch: SHOWN at the foot of this file.
//
// Nothing here touches a save. A section or place left out is only left unread by data.js and unbookmarked; set SHOWN to SCOPES.all and
// every old record is back, exactly as it was kept. tools/journal_test.mjs checks both settings.
//
//   places  the door rooms whose maps, reputation and achievements are shown (null: all of them)
//   market  the desert market: the crawler sheet, its quests, its people and their web
//   maze    the maze run and what it leaves: level, gems, best runs, floors, trophies, strange doors, creatures, every other achievement
export const SCOPES={
  all:{id:'all',places:null,market:true,maze:true},
  // Ari, the world whose city is Aritor
  ari:{id:'ari',places:['aritor','setil'],market:false,maze:false},
};
export const SHOWN=SCOPES.ari;
export const hasPlace=(scope,id)=>!scope.places||scope.places.includes(id);
