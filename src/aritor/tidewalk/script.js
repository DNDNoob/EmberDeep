// The words of Oboras's tide walk, the chapter's own lines cut short enough to be heard on the move (Andrew's novel, "Just an Old Scholar").
// Pure data. A beat: {w:'o'|'j' who speaks, t: the line (none: a silent moment of `d` seconds), at: not before they are on the 'sand' or at
// the 'rocks', stop: they halt for it, acts:{o,j} what each does meanwhile, ask: the question, sees: the point the crawler has seen it,
// tomah: waits for the purple moon}.
const o=(t,more)=>({w:'o',t,...more}),j=(t,more)=>({w:'j',t,...more});
export const BEATS=[
  o('For the past, well, three decades now, I\'ve been working on a unified theory of creation.'),
  o('Did you know the solar eclipse comes a few minutes later in the day than the year before?'),
  j('Kalon\'s Reluctance, right?'),
  o('Yes. But do you know why?'),
  j('...No. Why is it later every year?'),
  o('I haven\'t the slightest clue, but I intend to find out.'),
  j('Where are we going, Oboras?'),
  o('Have you been to the Maja Mountains? Two peaks there are so tall that no one has ever climbed them.',{stop:true,acts:{o:'staffpoint'}}),
  o('The pillars which hold the sky. Each winter month, on the 13th day, Kalon rests between them, and he overlaps them.'),
  o('Are you familiar with Tifer the Explorer?'),
  j('A fifth century Attarian who traveled across Ari and wrote down what he found.'),
  o('Tifer saw Kalon pass through the sky pillar peaks. He claimed Kalon did not touch them.'),
  j('Mountains can grow. Mount Narabal showed that when it erupted in 3753.',{acts:{j:'ponder'}}),
  o('True. But neither sky pillar has erupted since Tifer, so far as the records show.'),
  j('The records may be incomplete. The Majans were never known for scholarly work.'),
  o('I agree. Which is why I have continued to hunt for evidence.'),
  j('Evidence of what?'),
  o('Evidence our world is changing.',{stop:true,face:true}),
  j('But what would that mean?',{stop:true,face:true}),
  o('I\'m not entirely sure yet. We need to prove if I\'m insane or right. The latter being ideal, of course.'),
  o('Koran Lake is freshwater, but if I try hard enough, I can almost smell the salt air of my home.',{at:'sand',stop:true,acts:{o:'breathe'}}),
  j('Where are you from?',{at:'sand'}),
  o('Maradell Isle, on the edge of the Stabrill Sea. That is home.',{at:'sand'}),
  j('I have a friend that lives there. He\'s a merchant. Have you ever been back?',{at:'sand'}),
  o('No. I have never had the opportunity to make a pilgrimage home.',{at:'sand'}),
  o('Are you familiar with tidewalkers?',{at:'sand'}),
  j('Shellfish, but poisonous, right?',{at:'sand'}),
  o('Oh, yes. You wouldn\'t want to eat one. The toxins could kill an Attarian skotter.',{at:'sand'}),
  o('They are exceptionally sensitive to tidal forces. Always at the very edge of the tide: up as it comes in, down as it goes out.',{at:'sand'}),
  o('Do you know the difference between high and low tide on this beach?',{at:'rocks'}),
  j(null,{at:'rocks',d:2.2,acts:{j:'shake'}}),
  o('About four feet. Now, tidewalkers produce a very unusual excrement. It dyes the rocks a deep brown and keeps the water from wearing them.',{at:'rocks',acts:{o:'staffpoint'}}),
  o('Over the centuries, it makes a band that marks high tide from low. Now, look here.',{at:'rocks',acts:{o:'stoop',j:'kneel'}}),
  o('What would you say the tidewalkers are telling us about the tidal forces in Koran Lake?',{at:'rocks',ask:true,acts:{o:'stoop',j:'kneel'}}),
  j('The tidal forces... are growing stronger?',{at:'rocks',acts:{o:'stoop',j:'kneel'}}),
  o('Yes! Exactly!',{at:'rocks',yes:true,acts:{j:'kneel'}}),
  o('Had the lake only risen, the darker shade would be toward the water, and the lighter away from it.',{at:'rocks',acts:{o:'stoop',j:'kneel'}}),
  o('Instead we see it in the middle. The water level has stayed much the same, while the tidal forces have grown.',{at:'rocks',acts:{o:'staffpoint'}}),
  o('Janadine, what do we know about the cause of tidal forces?',{at:'rocks',sees:true}),
  j('The positions of Tomah and Kalon. So if the tides have changed, it\'s related to Kalon and Tomah?',{at:'rocks',acts:{j:'ponder'}}),
  o('Correct.',{at:'rocks'}),
  j(null,{at:'rocks',tomah:true,d:5}),
  j('That\'s amazing. What does it all mean?',{at:'rocks'}),
  o('It\'s our job to find out.',{at:'rocks'}),
];
export const ASK=BEATS.findIndex(b=>b.ask),YES=BEATS.findIndex(b=>b.yes),TOMAH=BEATS.findIndex(b=>b.tomah);
export const LOOK_AGAIN='Hmm. Look again. See where it is darkest.';

// what the crawler may say with the talk button when asked
export const CHOICES=['The lake is rising?','The tides are growing stronger.','The tidewalkers have moved higher up?'];
// an answer in the player's own words: 'right' when it says the tides, or their pull, are getting stronger
const TIDE=/\b(tides?|tidal|pull|forces?)\b/i,MORE=/\b(strong(?:er)?|grow\w*|increas\w*|bigger|greater|larger|more powerful|higher and lower|rising higher)\b/i,NOT=/\b(not|no longer|never|weak\w*|less|shrink\w*|smaller|decreas\w*)\b|n't\b/i;
export const judge=words=>TIDE.test(words)&&MORE.test(words)&&!NOT.test(words)?'right':'wrong';
