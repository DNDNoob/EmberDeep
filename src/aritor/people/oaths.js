// The curses, oaths and sayings of Ari, as the books have them, in the mouths of the people of Aritor (docs/aritor.md "Curses and
// sayings"): lines that ./lines.js, ./everyday.js and ./talk.js add to their own. Pure.
//
// From the books, and nobody says any other: "Stones!" and "Stones of Ari!" (anybody, the young ones too), "Kalon's fire!" and "By Kalon's
// fire" (grown people, the well-born among them), "stoning" (as in "a stoning fool"), "mucking" and "muck" (rough company and fighters),
// "skotterbrain", "stinking skotters", "imbecile", "you old fox", "Praise Gado", "Thank Gado", "Thank Ari" (the pious, who never curse),
// "There is more than one way to milk a skot", "It would be easier for a dragon to lift a skotter", "like a dragon to her brood" and "flew south
// like a newborn dragon on Nayad's wind".
//   HELLO, PASSING: {voice:{band:[line]}}   REACT: {voice:{sort:[line]}}   NO: {voice:[line]}   GRUFF: {voice:[line]} a gruff one's hello
//   EVERYDAY: {plain,guard,child:{topic:[line]}}   SWEARS: {voice: how they swear, for the persona}
const L=s=>s.split('|');
export const HELLO={
  guard:{plain:L('Stones, you startled me. What is it?|What stoning business is it now?'),warm:L('{n}! Stones, it is good to see somebody who is not a complaint.'),dear:L('Kalon\'s fire, it\'s {n}! Now the day looks better.'),watched:L('Kalon\'s fire, you again. Hands where I can see them.')},
  tavern:{plain:L('Stones, you look dry. Sit!|By Kalon\'s fire, another thirsty one!'),warm:L('{n}, you old fox! Where have you been?'),dear:L('Stones of Ari, it\'s {n}! Clear a table!'),wanted:L('Kalon\'s fire! Not in here! They\'ll shut me down!')},
  noble:{plain:L('Kalon\'s fire, is it that hour already?'),warm:L('{n}! Thank Gado, somebody worth talking to.'),wanted:L('Stones! Guard!')},
  low:{plain:L('Stones, you again.|What the muck do you want?|Mucking heat. What is it?'),warm:L('{n}, you old fox. Still breathing?'),dear:L('Stones, it\'s {n}! Somebody find a mucking chair!'),cold:L('Muck off. We have enough bad luck of our own.')},
  scholar:{plain:L('Stones, I have lost my place. No matter. Yes?|By Kalon\'s fire, what time is it?')},
  priest:{plain:L('Praise Gado, a familiar face.'),warm:L('{n}! Thank Gado you are well.')},
  child:{plain:L('Stones! You made me jump!'),dear:L('Stones! It\'s {n}! It\'s really {n}!')},
  plain:{plain:L('Stones, is it you again? Good day.|By Kalon\'s fire, what a day. Well, what is it?|Oh, stones, I forgot the bread. Sorry. Yes?'),warm:L('{n}, you old fox! Good to see you.|Thank Ari, a friendly face.'),
    dear:L('Stones of Ari, it\'s {n}!|Kalon\'s fire, {n}, you are a sight for tired eyes!'),cold:L('Stones. What do you want?'),wanted:L('Kalon\'s fire! It\'s the face from the boards!')},
};
export const PASSING={
  guard:{plain:L('Stones, these boots.|Who left this stoning cart here?|Kalon\'s fire, it is warm in this mail.'),dear:L('Stones, that was well done, {n}.'),wanted:L('Stones! That\'s the one from the poster!')},
  royal:{enemy:L('Kalon\'s fire! To the doors!')},
  tavern:{plain:L('Stones! Who left the tap running?|There is more than one way to milk a skot, I always say. Only one of them gets you milk.|Kalon\'s fire, this barrel is heavy!'),warm:L('{n}, you old fox! Come in!')},
  noble:{plain:L('Kalon\'s fire, the crowds.|Stones. They have delivered the wrong silk.|An imbecile, my dear. A perfect imbecile.')},
  low:{plain:L('Mucking roof. Mucking landlord. Mucking stairs.|Stones, that water is a long way off.|Some skotterbrain left the gate open again.'),watched:L('Stones, the Guard. Heads down.'),hated:L('Muck off, thief.'),wanted:L('Oh, stones. Did not see you. Never did.')},
  scholar:{plain:L('Stones. I have brought the wrong book.|It would be easier for a dragon to lift a skotter than to find a quiet table in there.|By Kalon\'s fire, who writes this small?')},
  priest:{plain:L('Praise Gado for a quiet hour.|Thank Gado, some shade.')},
  child:{plain:L('Stones! I dropped it!|I said stones and Mam heard me.|Stones, stones, stones! Ha!')},
  plain:{plain:L('Oh, stones. I left the pot on.|Stones! Watch your feet!|Kalon\'s fire, have you seen the price of fish?|Some stoning fool has moved my stool again.|The fishmonger watches that stall like a dragon watches her brood.|My cousin heard the news and flew south like a newborn dragon on Nayad\'s wind.|Get off my step, you skotterbrain! Not you. The skot.|That is easier said than done. So is lifting a skotter.'),
    warm:L('Thank Ari, it\'s {n} and not the landlord.'),dear:L('Stones of Ari, there\'s {n}!'),hated:L('Stinking skotter.|Kalon\'s fire, the nerve of that one.'),wanted:L('Stones! It\'s the face on the board.'),enemy:L('Kalon\'s fire! Run!')},
};
export const REACT={
  child:{theft:L('Stones! That\'s stealing!'),violence:L('Stones! Stop it!'),return:L('Stones! You found it!'),charity:L('Stones! A whole one!')},
  guard:{theft:L('Stones! In front of me? Put it back!'),violence:L('Kalon\'s fire! Get back, now!'),slight:L('Say that again, you skotterbrain, and see where you sleep tonight.')},
  low:{theft:L('You mucking thief!|Stones! Give that back!'),violence:L('What the muck is wrong with you?|Stones! Get off!'),slight:L('Muck off, then.|Imbecile.|Stones. Charming.'),nice:L('Stones, a kind word. What do you want?|That is kindly said.'),charity:L('Stones. You mean it?|Not many would.')},
  noble:{theft:L('Kalon\'s fire! A thief!'),slight:L('Imbecile!'),violence:L('Stones of Ari! Guards!')},
  priest:{nice:L('Gado warm you for that.'),help:L('Praise Gado, and thank you.'),charity:L('Praise Gado. That was well done.')},
  plain:{theft:L('Stones! Thief! Stop that one!|You stinking skotter, that is mine!'),violence:L('Kalon\'s fire! Get off!|Stones of Ari! Help!'),slight:L('Stones. Who raised you?|Filthy, stinking skotter.'),nice:L('Stones, that is kind of you.'),
    help:L('Thank Ari for you.|Kalon\'s fire, I would have been here all day.'),return:L('Stones of Ari! I never thought I would see it again!'),charity:L('By Kalon\'s fire, there is some good left in the city.')},
};
export const NO={guard:L('Stones, no. Move.'),tavern:L('Kalon\'s fire, no. Out.'),low:L('Muck off.'),noble:L('Kalon\'s fire, go away.'),plain:L('Stones, no. Go away.|I would sooner serve a skotter.')};
export const GRUFF={
  guard:L('What?|Stones. What now?|I am on my round. Be quick.'),
  noble:L('Kalon\'s fire, what is it?|I was hoping for quiet.'),
  low:L('What the muck do you want?|Stones, can nobody leave me be?|Speak or go.'),
  scholar:L('Stones. And I had almost finished.|Must you?'),
  plain:L('What?|Stones, what is it now?|Kalon\'s fire, can a person not stand still for one minute?|Buy something or move along.|If this is about the noise, it was not me.|You are in my light.'),
};
export const EVERYDAY={
  plain:{howareyou:L('Stones, what a day. Everything that could spill has spilled.|Tired. By Kalon\'s fire, it has been a long one.'),dislikes:L('Any stoning fool who stops a cart in the middle of the street.|Skotters. Filthy, stinking things, and one of them lives under my stairs.'),
    past:L('My father used to say there is more than one way to milk a skot. There is only one, and you get kicked.'),
    family:L('Never get between a dragon and her brood, or my sister and her washing.'),dreams:L('Some quiet. It would be easier for a dragon to lift a skotter.')},
  guard:{howareyou:L('Stones, quiet. Do not say it out loud.'),dislikes:L('Every skotterbrain who thinks a wide street is for racing carts.')},
  child:{howareyou:L('Stones! This is the best day!')},
};
const RUDE='When surprised or annoyed you say "Stones!" or "Kalon\'s fire!"';
export const SWEARS={guard:RUDE,tavern:RUDE,plain:RUDE,low:'You swear with "Stones!" and "mucking".',noble:'When shocked you say "Kalon\'s fire!"',scholar:'When annoyed you say "Stones!"',priest:'You often say "Praise Gado".',child:'When surprised you say "Stones!"'};
// a table with another laid over it, list by list
export const lay=(table,more)=>{const out={...table};for(const [v,t] of Object.entries(more))out[v]=Array.isArray(t)?[...(out[v]||[]),...t]:lay(out[v]||{},t);return out};
