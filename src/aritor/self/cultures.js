// Who a crawler may have been in Ari before Aritor (docs/aritor.md "Who the crawler is"): the peoples, the work they did, and every ready
// line used when the AI helper has nothing to say. Pure data: no THREE, no page. The rules are ./self.js; a people's looks are its row in
// src/assets/aritor-people.js (PEOPLES, the same ids).
// Lore: the homelands and names follow Andrew's book and notes; anything else here is kept small and personal (a street, a parent, a
// trade). Nothing tells of the sky at night or of wet weather, and nobody is royal, one of the Arilon or one of the book's cast.
//   CULTURES [{id,name,blurb,language,treat,work:[background ids that suit],names:{m,f,any,first,last},defaults:{home,family,why,want},ties,secrets}]
//   firstNames(c,sex)                      sex 'm'|'f': its own names and those for either
//   BACKGROUNDS [{id,label,skill (src/market-skills.js),contact:{who,note}}]   cultureOf(id) -> culture or null
//   CAST_NAMES, GOD_NAMES, NAME_BANS: names a crawler and their ties may not take
//   NEWS, NEWCOMER: what the townspeople make of somebody new (people/society.js)
import {PEOPLES} from '../../assets/aritor-people.js';
import {BANNED_NAMES} from '../people/book.js';

const L=s=>s.split('|');
// the people of the book, and the gods: nobody else is called these
export const CAST_NAMES=L('ezonai|aritea|oboras|janadine|barna|teg|vandian|chosk|brosk|sangi|kagunde|fayodan|vania|dantin|yetan|kalri|meris|araln|tifer|yoma|gadfreyl');
export const GOD_NAMES=L('gado|kalon|tega|fraya|tomah|vando|kagasti|jada');
// for names the game makes up: those, and the figures of other stories the townspeople already avoid (people/book.js)
export const NAME_BANS=[...new Set([...BANNED_NAMES,...CAST_NAMES,...GOD_NAMES])];

// the label is the default answer to "what did you do before?"; contact is somebody from that work, a tie when there is no AI
const bg=(id,label,skill,who,note)=>({id,label,skill,contact:{who,note}});
export const BACKGROUNDS=[
  bg('dock','a dock hand','athletics','a foreman at the harbor','Saved them a place on the morning gang.'),
  bg('farm','a farm hand','nature','a neighbor from the next field','Still owes them for a borrowed scythe.'),
  bg('herd','a herder','animalHandling','an old drover','Taught them which calls a herd will answer.'),
  bg('hunt','a hunter','survival','a hunting partner','Shared the last of the food once and never mentions it.'),
  bg('clerk','a copying clerk','investigation','a fellow clerk','Covered for their blots more than once.'),
  bg('student','a student','history','a former teacher','Lent them a book and wants it back.'),
  bg('cook','a cook','medicine','a market seller','Keeps the good onions for them.'),
  bg('weave','a weaver','sleightOfHand','a dyer','Has blue hands and strong opinions.'),
  bg('smith','a smith\'s helper','science','a smith','Says they hold the tongs better than most.'),
  bg('sail','a boat hand','perception','a ferry keeper','Lets them cross for half when the boat is empty.'),
  bg('guard','a caravan guard','intimidation','a caravan master','Would take them on again tomorrow.'),
  bg('tale','a teller of tales','performance','a tavern keeper','Gives them a bowl for a good story.'),
  bg('trade','a peddler','persuasion','a supplier of odds and ends','Sells to them on trust, mostly.'),
  bg('heal','a healer\'s helper','medicine','a healer','Still sends word when the herbs run short.'),
];

const tie=(who,note)=>({who,note});
// first names: m for men, f for women, any for either; first is all of them (for ties, who may be anybody)
const names=(m,f,any,last)=>({m,f,any,first:[...m,...f,...any],last});
/** The first names somebody of that sex may be given. */
export const firstNames=(c,sex)=>[...c.names[sex==='f'?'f':'m'],...c.names.any];
// d: the five defaults of each question. home follows "grew up", why follows "came to Aritor", want starts with "to"
const C=(id,language,treat,work,blurb,men,women,either,last,d,ties,secrets)=>({id,name:PEOPLES[id].name,blurb,language,treat,work,
  names:names(L(men),L(women),either?L(either):[],L(last)),defaults:{home:d[0],family:d[1],why:d[2],want:d[3]},ties,secrets});
// language: what they spoke at home. The living tongues are Koshan, Nandooran, Sobellian, Majan and Scaba. Majan and Nandooran are sure;
// Sobellian for Nefar is a guess from Sobel being one of its islands; everyone else is given Koshan, which the street speaks anyway.
export const CULTURES=[
  C('koshan','koshan',0.5,['clerk','student','dock','cook'],'Children of the empire, quick of tongue and sure of their place in it.',
    'Gadrian|Tegason|Jadrel|Frayan|Tomel|Gadric|Kalvin|Vandor',
    'Kalina|Gadelle|Vandra|Teganne|Jadine|Tomara',
    'Vandri|Frayel',
    'Farmerson|Netterson|Marovar|Halivar|Lampwright|Orchard|Tidewater|Corovane|Brightwater|Quayhand|Stonecutter|Ondrel|Oldbridge|Longoar|Sarrick|Millrace',
    [['on a lane behind the Old Town wells','on a farm island on Koran Lake','over a chandler\'s shop by the harbor','in a mill town down the lake road','in two rented rooms near the college'],
     ['a mother who mends nets and talks while she does it','a father who drives a bruskav cart','two older sisters with opinions','an uncle who took them in, and his noisy household','nobody close, only a landlady who fusses'],
     ['to find steadier pay than home could give','to study, or at least to stand near people who do','because a letter offered work that has since gone elsewhere','to get out from under a family trade','to look after a relative who then got better and moved away'],
     ['to rent a room with a window on the lake','to earn a place in a good workshop','to pay off an old family debt','to be somebody the neighbors greet by name','to see a bout at the Barbitseum from a proper seat']],
    [tie('a childhood friend','Still calls them by a nickname nobody explains.'),tie('a cousin in the city','Has a spare blanket and a long list of advice.'),tie('an old landlady','Keeps a box of their things, for now.')],
    ['They left home without saying goodbye to one person, and it still bothers them.','They cannot swim, and they grew up in sight of the lake.','The letter of introduction they carry was written for somebody else.','They have been sending home less money than they could.']),
  C('attarian','koshan',0.3,['farm','sail','trade','clerk'],'Grain growers and sailors whose ships reach Aritor every day.',
    'Arel|Bennet|Elio|Joren|Marek|Orin|Ruel|Tovan',
    'Coral|Dessa|Ilaria|Liva|Nessa|Pavia|Sanna',
    'Fabi',
    'Sheaf|Oatley|Sackett|Ropewell|Furrow|Binder|Winnow|Keel|Tallow|Stook|Barge|Chaff',
    [['on a grain farm a day\'s walk from the Attarian coast','in a port town that smells of sacks and tar','on the deck of a grain barge, more or less','in a village with one very good bakery','above a counting house on the quay'],
     ['parents who grow grain and argue about prices','a mother who keeps tallies for a grain ship','a brother who sails and sends back bad drawings','grandparents who still think of them as small','a large family that all talk at once'],
     ['on a grain ship, working for the passage','to sell the family\'s grain without a middleman','because the farm could feed only so many','to follow a friend who never wrote back','to see whether the stories of the city were true'],
     ['to buy a share in a boat','to send home a good cloak for each of the family','to learn to keep books properly','to open a shop that sells bread worth the price','to travel farther than the last person in the family did']],
    [tie('a ship\'s cook','Fed them on the crossing and expects news in return.'),tie('a sibling back home','Writes badly and often.'),tie('a grain factor','Remembers their family\'s name, and its bills.')],
    ['They are seasick every single time and have never admitted it.','They sold a keepsake to pay for the crossing and told the family it was lost.','They cannot read as well as they let people believe.','They promised to be home by harvest and do not think they will be.']),
  C('reshavi','koshan',0,['herd','tale','guard','smith'],'Desert folk of the codov herds and Vrak-tree villages, and fine tellers of tales.',
    'Darro|Oshan|Rafi|Sarun|Yasen|Balim|Jessem|Ludan|Qadan',
    'Nira|Tamira|Kesra|Imra|Mehri',
    'Hamsa|Zuri',
    'Vrakwell|Sandmarch|Deepwell|Longwalk|Palmshade|Dunebrook|Saltpan|Herdwise|Pumpwright|Emberwell|Drywater|Farwell',
    [['in a Vrak-tree village beside the water pump','with a codov herd, moving when the grazing did','in a mud-walled house where the evenings were for stories','near a caravan road where strangers stopped to drink','at the edge of the skizat country'],
     ['a mother who minds the village pump','a father who herds codov and names every one','a grandmother whose tales run past bedtime','two brothers who practice sword forms badly','a whole village that considers them its own'],
     ['with a caravan that needed one more pair of hands','to trade codov wool for better than caravan prices','because the well ran low and there were too many mouths','to hear new tales and carry them home','to learn a craft the village has nobody for'],
     ['to buy a new pump for the village','to tell one tale in a full tavern','to own a sword worth practicing with','to sleep somewhere with water always in reach','to go home with more than they left with']],
    [tie('a caravan master','Would take them back on the return road.'),tie('a grandmother far off','Expects a tale for every one she gave.'),tie('a fellow traveler','Shared a water skin with them on the worst day.')],
    ['The best tale they tell as their own was their grandmother\'s.','They are afraid of skizats far more than they say.','They left the herd in the care of someone who did not really agree to it.','They have never won a single bout of sword practice.']),
  C('braskite','koshan',-0.1,['dock','farm','smith','cook'],'Plain-spoken folk from Braska who work hard and remember everything.',
    'Tavo|Mirko|Radek|Bogdan|Jarek|Stane|Ludvik|Pavo',
    'Vesna|Ilka|Danka|Milena|Zofka|Nadja|Rusa|Borka',
    '',
    'Merrin|Kovach|Dunay|Oster|Pelin|Varga|Hollen|Brisk|Stanek|Orlo|Vidmar|Tolan',
    [['in a Braskan river village with more geese than people','on a turnip farm at the end of a bad road','in a timber town where everyone was somebody\'s cousin','behind a smithy that never let the house cool','in a market town that froze hard every winter'],
     ['a mother who can fix anything with twine','a father of few words and many tools','a younger sister they half raised','three brothers, all louder than they are','an old aunt and her very old dog'],
     ['to earn wages that are paid on the day promised','because the village had no work left to give','to find a brother who went ahead and stopped writing','after a quarrel that nobody would take back','to make money enough to roof the family house'],
     ['to put a new roof on the old house','to be master of a small workshop','to keep a garden that feeds a household','to be left in peace with a good supper','to bring the family over, one at a time']],
    [tie('a work gang mate','Lends them a coin and keeps a careful count.'),tie('a sister back home','Asks in every letter whether they are eating.'),tie('a neighbor from the village','Knows exactly why they left.')],
    ['They left after a quarrel that was mostly their own fault.','They tell home they have a fine room, and it is a shared loft.','They kept the money from a sale that was supposed to be split.','They miss the geese.']),
  C('majan','majan',-0.5,['hunt','herd','guard','heal'],'Hunters and herders of the Maja Mountains, many of whom were once held by Kosh.',
    'Kavani|Suvan|Darai|Luvan|Torai|Ravani',
    'Amarai|Ilonei|Tesari|Imarai|Sehani|Melisai',
    'Oriel|Nahari|Veshai|Ayen',
    'Highfold|Ashridge|Snowrun|Goatpath|Redpine|Cragwell|Farsight|Deertrack|Coldspring|Windgap|Stonecairn|Longshadow',
    [['in a high valley in the Maja Mountains','in a hunting camp that moved with the deer','with a goat herd above the tree line','in a household far from the mountains their parents spoke of','in a stone hut by a cold spring'],
     ['a mother who can read a trail in bare rock','a father they have not heard from in years','a younger brother still in the mountains','the friends who got free alongside them','a foster family that shared what little it had'],
     ['with freedom papers and nowhere yet to be','on the run, and hoping the city is big enough','to look for family who were taken away','to sell hides and herbs at a fair price','because a freed friend said there was work here'],
     ['to find their family again','to go home to the mountains a free person, with stores for winter','to sleep without keeping one eye open','to earn their own coin and spend it as they like','to teach a child the mountain calls someday']],
    [tie('a freed friend','Knows what the road out was like and does not speak of it.'),tie('a tanner','Buys their hides and asks no questions.'),tie('a kinswoman in the hills','Keeps a fire and waits for word.')],
    ['They still wake at the sound of keys.','The name they give is not the one they were born with.','They have heard where one of their family may be, and are afraid to go and look.','They keep a packed bag under the bed.']),
  C('spadillite','koshan',0.1,['sail','trade','farm','weave'],'Lively folk from Spadilla, where the grain ships and good arguments come from.',
    'Lucan|Dorin|Ramiro|Teodo|Nuno|Fermin|Mateu',
    'Rosel|Ines|Solana|Belisa|Alondra|Leonor|Pilar',
    'Marin|Caro',
    'Cordova|Almendro|Brasa|Ribero|Olivar|Salcedo|Vela|Romero|Cabrel|Escobar|Lozano|Miralle',
    [['in a Spadillan village that danced at any excuse','on a terraced farm above the sea road','in a dyers\' street where every gutter ran a different color','in a noisy house over a cooper\'s yard','beside the docks where the grain is loaded'],
     ['a mother who sings while she shouts','a father who makes barrels and terrible jokes','a twin who stayed behind','a grandmother who runs the whole household','cousins past counting'],
     ['with a grain ship, and simply did not get back on','to sell cloth the family wove','to get away from a match the family was arranging','because an old friend promised a partnership','to make a fortune, or a modest part of one'],
     ['to have a stall of their own under a bright awning','to go home dressed well enough to be stared at','to learn the city\'s way of cooking fish','to have their own name painted over a door','to dance in the Public Square on a feast day']],
    [tie('an old friend','Promised a partnership and has so far produced a handcart.'),tie('a twin back home','Sends scolding and dried fruit.'),tie('a ship\'s mate','Holds a letter they have not yet asked for.')],
    ['The fine story about why they left is mostly invented.','They have already spent the money meant for the passage home.','They write to the family that the business is thriving. There is no business.','They cannot stand olives and have hidden it for years.']),
  C('nandooran','nandooran',0,['clerk','student','heal','weave'],'People of long robes and old sayings, patient and exact.',
    'Welan|Haotan|Taishan|Weiro|Yunfa|Chenmai',
    'Meilin|Peisha|Ruomei|Suyin|Baoru',
    'Shiru|Jinay|Liuwen|Xiaolu|Zhenli',
    'Longsleeve|Inkwell|Quietbrook|Reedscreen|Teagarden|Lanternby|Stillpond|Paperfold|Jadegate|Plumcourt|Bambray|Silkmere',
    [['in a Nandooran town of narrow courtyards','beside a tea terrace their family tended','in a house where every supper ended with a saying','near a paper maker\'s drying racks','in a quiet quarter of a large Nandooran city'],
     ['parents who have a saying for everything','a grandfather who taught them their letters','a mother who sews long robes to order','an elder brother who did everything first','a small household that keeps its own counsel'],
     ['to study with the scholars of the college','to sell remedies the family has long made','because an elder said one road teaches more than ten books','to copy old writings for a patron','to begin again where nobody knows the family'],
     ['to finish a book of their own sayings','to open a quiet shop that smells of tea','to earn a scholar\'s respect','to send home enough for an elder\'s comfort','to master one thing completely']],
    [tie('a former teacher','Sends one line of advice at a time.'),tie('a tea seller','Lets them sit longer than one cup buys.'),tie('a countryman in the city','Helps with forms and corrects their manners.')],
    ['They failed an examination and told the family they chose to leave.','The saying they quote most often is one they made up.','They carry a letter from an elder that they have never opened.','They are far less patient than they appear.']),
  C('yorida','koshan',-0.1,['herd','weave','heal','smith'],'Mountain people of the south, whose chanting the peaks are said to answer.',
    'Amaru|Norbu|Rimac|Yangri|Dawen',
    'Dolma|Killa|Sumaq|Lhamo|Chaska|Urpi',
    'Tenza|Pema|Kusi|Illari|Sonam',
    'Highstair|Peakchant|Terrace|Cloudledge|Ropebridge|Snowbell|Quillan|Stonestep|Echofold|Llamaway|Summerpass|Deepvale',
    [['on a terraced slope in the Yoridan mountains','in a village reached by a rope bridge','near a hall where the chanting began each morning','in a high town where the air is thin and the soup is thick','with a family of weavers in a narrow valley'],
     ['parents who farm a terrace no wider than a cart','an aunt who leads the village chant','a brother who carries loads across the passes','a great many relatives up and down one long stair','a grandmother who says the mountains never forget a voice'],
     ['to trade weaving for things the mountains lack','to see a lake, after a life of looking at peaks','because a slide took the family terrace','to earn a brother\'s way out of debt','to find out whether their chant sounds the same down here'],
     ['to buy a new terrace for the family','to weave something that hangs in a great house','to go home over the passes with a full pack','to find others who know the morning chant','to stop being short of breath on the stairs of palaces']],
    [tie('a pack carrier','Brought their bundle down the passes and wants it mentioned.'),tie('an aunt at home','Still saves them a place in the morning chant.'),tie('a wool buyer','Pays fairly and talks endlessly.')],
    ['When they chant alone here, nothing answers, and it frightens them a little.','They never learned the last part of the family chant.','They crossed the rope bridge with their eyes shut, both times.','They do not intend to go back, and have not told anyone at home.']),
  C('grooda','koshan',-0.2,['farm','cook','sail','tale'],'Warm folk from the Land of Unending Springs, where water is never far.',
    'Imaru|Oru|Ande|Lusoro|Tayo|Bako|Sanu',
    'Sefa|Kemi|Mabel|Adaeze|Yewande|Zola',
    'Nuru|Chidi|Femi',
    'Springside|Clearpool|Reedbank|Brightwater|Ferndell|Wellsong|Mossford|Rillby|Lilymere|Coolstone|Seepwell|Freshet',
    [['beside one of the springs of Grooda','in a village of round houses and clay jars','where the gardens never needed carrying water to them','in a fishing hamlet on a clear pool','in a household that fed every passing guest'],
     ['a mother who keeps the spring garden','a father who sings to the water jars','a little sister who wants to come next','an enormous family of good cooks','an old neighbor who raised them like a grandchild'],
     ['to cook home dishes for people who have never had them','to earn what the family\'s new house will cost','because curiosity would not let them stay','to sell dried fruit and spring herbs','after a healer\'s bill that home could not pay'],
     ['to run a cookshop with a line out the door','to plant a garden that reminds them of home','to bring their little sister to see the city','to learn the names of everything here','to go home with a story nobody will believe']],
    [tie('a cook from home','Trades them spices for gossip.'),tie('a little sister','Is waiting to be sent for.'),tie('a boat hand','Showed them the ferries and still laughs about it.')],
    ['They are homesick enough to talk to the fountains.','Their famous family dish is really a neighbor\'s.','They left a day before they were meant to, so nobody could talk them out of it.','They have never liked swimming, whatever people assume.']),
  C('geim','koshan',-0.3,['student','clerk','smith','heal'],'Pale folk with pointed ears and bright hair, keepers of very old books of the sky.',
    'Caelin|Vireth|Aubrin|Quilan|Teren|Corwyn',
    'Seraith|Elowen|Thessaly|Liraen|Maelis|Sylvaine|Ysolde|Nerys',
    'Ilvane|Vaelith',
    'Bindweed|Vellum|Glasswright|Amberquill|Silverleaf|Oldpage|Mothwing|Foxglove|Lampblack|Ashenvale|Greenmantle|Thistledown',
    [['in a tall Geim house full of old books','in a quiet town of lens grinders','near a school that copied astrological tables','in a woodland village where children were counted as old at forty','in a bindery, learning the smell of glue early'],
     ['parents who are very patient and a little distant','a mother who copies old tables of the sky','a great-grandmother whose eyes have long since turned gold','one sibling, much older, who still calls them the baby','a guardian who kept more books than food'],
     ['to compare an old book with one the college holds','to see how fast people live here','because home had grown too still','to mend and sell old bindings','to get an answer the elders would not give'],
     ['to find the missing volume of a family set','to make one friend who does not stare at their ears','to be trusted in the college reading rooms','to see something happen that no book predicted','to have rooms of their own with decent shelves']],
    [tie('a bookbinder','Lends them a bench in exchange for fine stitching.'),tie('a much older sibling','Sends worried letters at a very leisurely pace.'),tie('a college porter','Pretends not to see them staying late.')],
    ['They took a book from home without asking.','They are older than they look, and older than they say.','They do not believe half of what the old sky books claim.','They dye one lock of their hair, and will not say what color it was.']),
  C('nefarian','sobellian',0.1,['sail','trade','cook','weave'],'Islanders of Nefar, at home on any deck and clever traders of frolt beads.',
    'Keoni|Tavita|Ariki|Sione|Kaleo|Rangi|Waru',
    'Leilani|Hina|Talia|Lani|Ahora',
    'Manoa|Nalu|Peni|Tui',
    'Tidewell|Outrigger|Shellby|Breakwater|Coralstep|Longboat|Saltnet|Beadwright|Palmroof|Seawall|Driftmark|Sandspit',
    [['on Sobel, one of the islands of Nefar','in a stilt house over a green lagoon','on a small island with one long roof for feasts','aboard the family boat as often as ashore','in a port where frolt beads are strung by the basket'],
     ['a mother who strings frolt beads faster than the eye','a father who builds boats and naps in them','a crew of cousins who are as good as siblings','grandparents who keep the family songs','an island that all claims a share in raising them'],
     ['to trade frolt beads without a middleman','to see a city that does not move underfoot','because the family boat had one hand too many','to learn how the stone builders do it','to find a cousin who married into the city'],
     ['to own a boat on Koran Lake','to get a good price for the family\'s beads','to build a house with a proper sweeping roof','to cook a feast for new friends','to return with tools the island has never had']],
    [tie('a bead buyer','Drives a hard bargain and then buys them supper.'),tie('a cousin in the city','Has gone very Koshan and denies it.'),tie('a ferry hand','Lets them take the oar when nobody is looking.')],
    ['They think the lake is a poor excuse for water, and try not to say so.','Part of the bead stock they brought is not the family\'s to sell.','They ran aground on their first day of minding the family boat.','They are lonely in a room with no one else breathing in it.']),
  C('maradell','koshan',0.2,['student','sail','clerk','tale'],'Island scholars who would sooner win an argument than lose a supper.',
    'Nikos|Demos|Leander|Philon|Xeno|Stavros|Theron',
    'Thalia|Eleni|Kassia|Myrto|Sophra|Ione|Daphne|Phoebe',
    'Callis',
    'Olivant|Kalamis|Petrakis|Marinos|Doukas|Lemonides|Halcyon|Vassos|Thymelis|Orlandis|Kymaris|Seliotis',
    [['in a white house on a Maradell island','in a fishing village with a famous arguer at every table','beside a small school where lessons ran into supper','on an olive slope above a blue bay','in a port town that traded as much talk as fish'],
     ['a mother who teaches and cannot stop','a father who fishes and quotes things while he does it','two sisters who take opposite sides of everything','a grandfather who claims to have been a great scholar','a friendly crowd of relations on three islands'],
     ['to study at the college','to argue with somebody who had not heard it all before','to copy a text and take it home','because the island had only so many pupils to teach','to see the library with their own eyes'],
     ['to have something of theirs read in the library','to teach a small school of their own','to win one good argument with a college master','to bring home books by the crate','to find the best supper in Aritor and defend the choice']],
    [tie('a former pupil','Now thinks they know better.'),tie('a sister at home','Disagrees with every letter.'),tie('a library porter','Saves them the chair near the window.')],
    ['They have quoted books they never finished.','Their place at the college is not as settled as they told the family.','They lost an argument before leaving and have been preparing the answer ever since.','They would much rather fish than study.']),
];
export const cultureOf=id=>typeof id==='string'?CULTURES.find(c=>c.id===id)||null:null;

/* ---------- what the city makes of somebody new ---------- */
// news a few neighbors get once; {who} is selfLine's clause
export const NEWS=['There is somebody new about: {who}','A newcomer has been seen around: {who}','New face in the city: {who}'];
// said in passing, by how their people are first taken. Nobody is ever turned away for it.
export const NEWCOMER={
  warm:['"New in the city? You will do well here."','"Welcome to Aritor. Mind the carts."','"One of ours, by the look of you. Welcome."'],
  plain:['"New here, are you? Keep your purse close and you will be fine."','"Another newcomer. The city takes all sorts."','"You have the look of someone who just arrived."'],
  wary:['"You are a long way from home. Well, step carefully."','"New, are you? We will see how you get on."','"Not from around here. No harm in that, I suppose."'],
};
export const treatBand=t=>t>0.2?'warm':t<-0.15?'wary':'plain';
