// What is said round the two later battles of the book (docs/aritor.md "Made to Suffer", "The Fourth Battle"): before, during and after them.
// games.js speaks the ones of the cells and the trainer, later.js those of the sand, lounge.js the lounge's, school.js what comes after.
export const SUFFER={
  title:'a game without a name',
  offer:['Midday. Kosh military armor for all of us, so it is another old battle. Which one, they will not say, and I have asked twice. I do not like it when they will not say.'],
  signed:['It goes on until there is nobody left of one side. And whoever kills one of his own with the horn on him earns double. Those are the rules I was given.','You will get a bow up on the boards. That is all I know.'],
  roll:'You are on the roll of the Tega School. Nobody knows what the game is. When the horn goes, line up behind Barna and Ezonai.',
  over:'It is over. By the reckoning of the Barbitseum it was a very short one.',
  mark:'The horn of the coward. The red light is on you: they want to see you shoot. Let two arrows go, anywhere.',
  bonus:{},
  cells:{
    ezonai:['Eleven, twelve, thirteen. I am counting how many I can feel at once. Do not tell anybody.','They have kept this one a secret. That is never good.'],
    barna:['Kosh does love to glorify itself. Which victory shall we be today, I wonder.','Stay between us. Whatever it is.'],
    teg:['Hm.'],
    vandian:['Decorated armor. We look like somebody\'s table silver.','I asked one of the guards what the game is, and he looked at his feet.'],
  },
  // the visit to Ezonai's cell before the horn
  visit:[['kalri','Imagine my surprise when I was enjoying a game two weeks ago, and what did I see? The slave boy I sold in Aritor several months back.'],['ezonai','Kalri. You.'],
    ['kalri','Did slavery teach you nothing, boy? When you address me you will use my proper title. The cause of civilizing the savages marches ever onward.'],['ezonai','And which element of civilization was it that burned down my village?'],
    ['kalri','Discipline.'],['kalri','Well, it has been lovely catching up. I hope you enjoy this one. I am sure you will recognize it. I recommended it to the game masters.'],['barna','Ezonai. Listen to me. He is trying to unsettle you. Stay between us out there, and we will keep you safe.']],
  after:n=>'Nobody says a word on the way down. '+(n>1?n+' of those who lay still were breathing when they were carried in.':n===1?'One of those who lay still was breathing when they were carried in.':'The healer has nobody to wait for.'),
  sercie:['They came in with the dead, and they opened their eyes when the door was shut. I have written them down as dead. You did not hear that.'],
  says:{what:'Ezonai, what was he saying about the battle? You need to tell us all you know.',valley:'It will not be much of a battle, Barna. The one that ended our resistance took place in a valley. Cliffs on three sides. Look at those walls.',close:'Stay close to us.',
    people:'They are no fighters. Stones. They are only people.',convincing:'Here, a bow. Make it look convincing.',cannot:'I cannot. I cannot do it.',wide:'Wide, and often. The tower watches for idle hands.',stillyou:'You below! Lie down! Lie down and lie still!',
    sangi:'They are climbing. What do we do when they climb?',scream:'I can feel them. All of them!',stay:'Stay with me, boy. Ezonai!',soon:'It is nearly done. Keep your eyes on the sand.'},
  lounge:{before:[['kalri','You will like this one, gentlemen. It was my own suggestion.'],['lordA','And they really do not know what it is?'],['kalri','Not one of them. That is the beauty of it.']],
    start:[['lordB','Where is the other army?'],['kalri','You are looking at it.']],
    boast:[['kalri','Yes, yes, not too much sport, but I simply could not pass up the opportunity. You see the slave there, on the boards? He is from the Maja Mountains. I captured him myself.'],['kalri','He is about as disrespectful as could be, so I figured I could teach him a lesson.']],
    faint:[['lordA','Well, I believe he has learned his lesson. Look at him, he has practically fainted!'],['aritea','Which one did you say he was, Kalri?'],['kalri','That one.']],
    done:[['lordB','Is that all of it? One has hardly sat down.']],
    cells:{aritea:['Please. Not now.','Why can I not simply get up and walk out?'],kalri:['It is only history. We are allowed to look at history.'],lordA:['Lord Valar has such original ideas.'],lordB:['I had money on the uniforms.']}},
  // the bench outside, when it is over
  bench:[['vania','Arisvan, is everything all right?'],['aritea','Vania, do you remember the boy who won the last game?'],['vania','Ezonai was his name, was it not?'],['aritea','Yes. I want to sponsor him. And nobody is to know that it is me.']],
  // two days on, in the barracks
  wake:[['ezonai','How long?'],['barna','You fell asleep just after blashkana yesterday. A day and a half.'],['ezonai','I felt them, Barna. All of them. Every one of them who was down there.'],
    ['ezonai','I am the fourth son of the Tamak Maja, the head of our village. My brothers went to the war, and I stayed. One day fifty of them came up the valley, with him in front. I cannot speak of the rest.'],
    // (from here on word for word as in the book, by Andrew's wish: what Vandian says is an answer to it)
    ['ezonai','You want to know what happened? I\'ll tell you what happened. He killed my dad, butchered half my village, and—and it\'s all my fault.'],
    ['ezonai','What\'s the point of this existence? I don\'t want to go on anymore, Barna.'],
    ['vandian','Then don\'t. Don\'t go on anymore, Ezonai. Don\'t let them win. Don\'t let them have the last word, the last say.']],
};
export const ECLIPSE={
  title:'the Fourth Battle',
  offer:['The day of the eclipse. Five schools, everybody for himself, and a tower. Whoever has the tower when the light comes back has won. Are you standing for Tega?'],
  signed:['Do not go up it first. The first ones up are the first ones down.','It will be as dark as night out there. Look for black cloth, and stay near it.'],
  roll:'You are on the roll of the Tega School for the Fourth Battle. The school that holds the timber tower when Gado comes out again has won.',
  over:'The light comes back on black cloth. The horns. Tega School has won.',
  bonus:{steady:'You hold the rope, and it holds still. # points!',warn:'They heard you, and they jump. # points!',hold:'Ten seconds up here with your own. # point!'},
  when:d=>'And '+(d<1?'today':d===1?'tomorrow':'in '+d+' days')+' Kalon goes before Gado. There is always a big one on the day of the eclipse. They call it the Fourth Battle.',
  cells:{
    ezonai:['I always sleep badly before one. It is as if somebody were humming in the next room.','Everybody seems louder today. I do not mean their voices.'],
    barna:['In the dark, stand still and listen. The ones who run about are the ones who get hurt.','If it goes badly, get your back to me.'],
    teg:['I have won two of these. Stay out from under my hammer.'],
    vandian:['Skotters. I heard skotters behind the third door. Why would anybody bring skotters?','A tower. How original. There is one here already.'],
  },
  says:{sky:'There she goes. Look up. No, do not look up!',feel:'Barna. I can feel everyone. The seats, the city. All of it.',still:'Stand still, everybody. Backs together until you can see.',skotters:'Skotters! They have let skotters loose!',behind:'There are eight of them. I know where every one is.',
    move:'Ezonai, move! It is coming straight at you!',easy:'Easy. Easy, now. You do not want to be here any more than I do.',tower:'The tower. It is only four legs, Barna.',off:'Get off the thing! Off, off!',flag:'It is ours. Come and stand round it!',round:'Black to me! Nobody gets past!',smile:'Put it down, lad. Now. Smile, and wave.'},
  box:[{on:'dark',who:'yetan',line:'In Nandoora we stay indoors for this.'},{on:'loose',who:'vania',line:'Are those skotters? In the dark?'},{on:'calm',who:'dantin',line:'It has stopped. It has stopped right in front of him!'},{on:'fallen',who:'dantin',line:'By Kalon\'s fire! The whole tower!'},{on:'after',who:'aritea',line:'Listen. They are calling his name.'},{on:'point',who:'kalri',line:'The insolence of it.'}],
  chant:'Ezonai! Ezonai! Ezonai!',
  after:[['sangi','You knocked down a tower. With a skotter!'],['brosk','Chosk says he once did that.'],['chosk','It was a smaller tower.'],['vandian','A word, Ezonai. Next time a thing like that happens to you, let it happen a little less where people can see.'],['ezonai','What do you mean, a thing like that?'],['vandian','Eat your bread.']],
};
