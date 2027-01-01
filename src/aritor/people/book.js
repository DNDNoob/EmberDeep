// Who lives in Aritor: the one book that both Gossip (src/gossip.js) and Reputation (src/reputation.js) read for the city.
// cityBook(P) walks the plan (P.props, P.stores, P.markets, P.beats, P.places) and gives everybody who keeps a counter or a stall,
// stands a post, leads a patrol, plays in a square or has a seat of their own (./seats.js) a person of their own: some three dozen by hand, the rest made from
// a hash of their spot's id, so they are the same people on every visit. Pure: no THREE, no page, no clock and no Math.random.
//   cityBook(P) -> {people, ties, factions, habits, rumors, at (life id -> person id), posts:{guard:[{x,z,yaw,captain}]}}
//   nearestPerson(book,x,z,{faction,kind,not}) -> [id, distance] or null
//   saveBook(book,G) -> the small copy that goes in the save: the people met and those tied to them
//   savedBook(saved) -> a full, safe book from that copy (for the journal), whatever the copy holds
//   heir(book,id,n) -> the n-th person to take over a dead one's place (../street/): a new name under the same id, trade and home
// The wording of what people say is in ./lines.js.
import {mulberry32} from '../../lib/rng.js';
import {SHOPS,TAVERNS} from '../signs.js';

export const CITY_FACTIONS={
  guard:{name:'The City Guard',law:true,friends:['royal']},
  royal:{name:'The King\'s Guard',law:true,friends:['guard']},
  market:{name:'The Market Keepers',friends:['taverns']},
  taverns:{name:'The Tavern Keepers',friends:['market','harbor']},
  harbor:{name:'The Harbor Folk',friends:['taverns']},
  college:{name:'The College Quarter',friends:['noble']},
  smiths:{name:'The Smiths',friends:['harbor','market']},
  noble:{name:'The Noble Quarter',friends:['college','royal']},
  low:{name:'The Lower Quarter',friends:['kids'],rivals:['guard']},
  kids:{name:'The Street Children',friends:['low','market']},
  temple:{name:'The Celestion Priesthood',friends:['noble','scholars']},
  scholars:{name:'The Scholars Guild',friends:['college','temple']},
  sercies:{name:'The Sercies',friends:['scholars','royal']},
};
export const KINDS=['keeper','stall','guard','royal','child','carter','priest','scholar','sercie','worker'];

// the same id the townspeople are drawn under (life.js)
const idAt=p=>`at${p.x.toFixed(1)},${p.z.toFixed(1)}`;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const diceFor=s=>mulberry32(hash('aritor:'+s));
const pick=(R,list)=>list[(R()*list.length)|0];
const d2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

/* ---------- words ---------- */
export const WHERE={isle:'on the farm islands',old:'in the Old Town',market:'in the Market Quarter',college:'in the College Quarter',smith:'in the Smiths\' Quarter',harbor:'by the harbor',
  shipyard:'at the shipyards',arena:'in the Arena Quarter',noble:'in the Noble Quarter',villa:'among the villas',south:'on the Southside',slum:'in the Lower Quarter',
  gate:'by the West Gate',common:'in the back streets',village:'in the village by the southwest cove'};
const TRADE_WORD={baker:'a baker',butcher:'a butcher',fish:'a fishmonger',cloth:'a cloth seller',potter:'a potter',books:'a bookbinder',smith:'a smith',lanterns:'a lantern maker',
  apothecary:'an apothecary',wine:'a vintner',jewels:'a jeweler',armor:'an armorer',rope:'a ropemaker',secondhand:'a secondhand dealer',flowers:'a flower seller',barber:'a barber',general:'a storekeeper',
  veg:'a greengrocer',arms:'an arms seller',tools:'a tool seller',food:'a food seller'};

// {n} is the person's short name. No he or she: nobody here has been told which.
const L=s=>s.split('|');
const BY_TRADE={
  baker:L('{n} is up before the lamps to get the first loaves in.|{n} saves the burnt ends for whoever asks nicely.|{n} can tell the hour by the smell of the oven.|{n} will not sell yesterday\'s bread without saying so.|{n} has flour in places flour should not reach.|{n} argues that salt is the whole secret.|{n} has tried three times to teach a neighbor to knead.|{n} keeps one loaf back for the night watch.|{n} scores a little star on every round loaf.'),
  butcher:L('{n} keeps the cleanest block in the street and says so often.|{n} saves bones for a dog that belongs to nobody.|{n} weighs everything twice.|{n} sharpens knives when nervous.|{n} makes sausages from a recipe nobody else has seen.|{n} will not cut meat angry.|{n} knows every household\'s supper.|{n} hums while scrubbing the floor at closing.|{n} grows herbs in a cracked trough out back.'),
  fish:L('{n} can tell the morning catch from the night catch by the eye.|{n} smells of the lake and does not apologize.|{n} shouts the prices loudly enough to be heard across the water.|{n} wraps every fish in a broad leaf, tied just so.|{n} has never once learned to swim.|{n} keeps a bucket of the small ones for the cats.|{n} mends the awning with old net.|{n} swears the fish bite better in wind.|{n} takes salt trade more seriously than marriage.'),
  cloth:L('{n} can name a dye by rubbing it between two fingers.|{n} hangs the brightest bolt where the evening sun finds it.|{n} measures from nose to fingertip and is never short.|{n} has stained blue hands since spring.|{n} refuses to sell the last length of the green.|{n} folds the same bolt again and again while thinking.|{n} hems for neighbors and forgets to charge.|{n} can spot a cheap weave across a crowd.|{n} keeps scraps for the children\'s flags.'),
  potter:L('{n} has clay under every fingernail.|{n} keeps the first crooked pot on a high shelf.|{n} taps each jar and listens before selling it.|{n} glazes in one color only, a deep brown.|{n} blames every crack on the weather.|{n} gives chipped cups to whoever has none.|{n} stacks pots higher than seems wise.|{n} works the wheel late when sleep will not come.|{n} can tell who broke a jug from the pieces.'),
  books:L('{n} stitches spines with waxed thread and great patience.|{n} reads the last page first and is ashamed of it.|{n} smells every new hide before buying.|{n} keeps a box of pages that belong to no book anyone can find.|{n} licks a thumb to turn pages and then scolds others for it.|{n} presses flowers in unsold volumes.|{n} will rebind a child\'s copybook for nothing.|{n} squints at everything farther than an arm away.|{n} hates candle wax with a passion.'),
  smith:L('{n} has a burn for every year at the anvil.|{n} sings badly so the hammer covers it.|{n} will not shoe a bruskav that kicks.|{n} straightens neighbors\' hinges unasked.|{n} drinks a whole jar of water at a time.|{n} keeps the first nail ever made on a cord.|{n} can judge heat by color alone.|{n} goes a little deaf on the left side.|{n} quenches in a barrel older than the shop.'),
  lanterns:L('{n} polishes each pane with a soft rag and breath.|{n} is particular about how faddras is shaded.|{n} can spot a smoky wick from across the street.|{n} leaves one lamp burning for late walkers.|{n} cuts little moons into the tin tops.|{n} has strong opinions about the lamplighter\'s route.|{n} mends shades while chatting and never drops a stitch.|{n} sleeps badly in full dark.|{n} keeps a lamp from the first week of the shop.'),
  apothecary:L('{n} labels every jar in tiny careful letters.|{n} prescribes rest before anything with a price.|{n} dries herbs from every rafter.|{n} can guess an ailment from the way somebody walks in.|{n} will not discuss a neighbor\'s cough.|{n} brews a bitter tea and drinks it smiling.|{n} trades remedies for soup when coin is short.|{n} sneezes at the yellow powder every time.|{n} keeps honey back for children\'s medicine.'),
  wine:L('{n} tastes, spits and frowns before naming a price.|{n} rolls every barrel a quarter turn each week.|{n} claims the lake air improves the cellar.|{n} waters nothing and resents the suggestion.|{n} writes the year on each cask in chalk.|{n} keeps the good cups for people who sit down.|{n} can carry three jugs in one hand.|{n} goes red in the face when haggling.|{n} has a bad knee from the cellar steps.'),
  jewels:L('{n} polishes stones on a sleeve that has worn through.|{n} counts the trays aloud at closing.|{n} mends a poor neighbor\'s clasp for free and denies it.|{n} weighs silver on a scale older than anyone present.|{n} looks at hands before faces.|{n} never wears anything from the shop.|{n} has an eye for glass passed off as stone.|{n} sets each ring so it catches the lamp.|{n} hates to sell a piece that took all winter.'),
  armor:L('{n} oils every strap before it leaves the shop.|{n} tests a helm by knocking on it.|{n} can size a chest at a glance.|{n} would rather mend old plate than sell new.|{n} has pinched fingers from the rivets.|{n} buffs a shield until it shows the street.|{n} disapproves of plumes on principle.|{n} keeps a dented cap that once saved a friend.|{n} talks to the leather while working it.'),
  rope:L('{n} has palms as hard as a boot sole.|{n} walks backward all day laying twine.|{n} can tie a knot one-handed in the dark.|{n} tests every coil with a full weight.|{n} trips over other people\'s loose ends and mutters.|{n} saves offcuts for skipping ropes.|{n} smells rain in the hemp before it falls.|{n} never sells a frayed length, not even cheap.|{n} splices for sailors in exchange for stories.'),
  secondhand:L('{n} knows where everything is and will not explain the system.|{n} buys by the basket and sorts by lamplight.|{n} has one of every button ever made.|{n} can make anything sound like a bargain.|{n} keeps a drawer of single gloves, waiting.|{n} never asks where a thing came from twice.|{n} mends broken chairs badly and sells them anyway.|{n} talks to a stuffed tidewalker by the till.|{n} weeps over chipped crockery when tired.'),
  barber:L('{n} hears everybody\'s troubles and repeats about half.|{n} strops the razor before starting and again in the middle.|{n} cuts the night watch\'s hair for nothing.|{n} will not let anybody leave with one side longer.|{n} trims the whole street before a feast day and sleeps after.|{n} keeps a jar of comb teeth, for luck.|{n} talks to the back of your head.|{n} has never once cut an ear and mentions it daily.|{n} sweeps between customers and between sentences.'),
  general:L('{n} knows which shelf everything is on and which shelf it was on last year.|{n} sells by the piece to whoever cannot pay for the dozen.|{n} writes debts on the wall behind the coats.|{n} counts candles aloud and starts again when spoken to.|{n} keeps the last jar of anything back for an emergency.|{n} has never been asked for a thing without knowing somebody who has one.|{n} rides to the city for goods and complains about the road for a week.|{n} wraps everything in the same brown cloth and asks for the cloth back.|{n} will not say what is in the back room.'),
  flowers:L('{n} is stung by something at least once a week.|{n} sprinkles the blooms so they look like morning.|{n} gives the wilting ones to the shrines.|{n} knows who is courting whom from the orders.|{n} braids stems while talking.|{n} sneezes through the whole of spring.|{n} will not mix red with yellow.|{n} has green thumbs, quite literally, by noon.|{n} carries water from the fountain twice an hour.'),
  veg:L('{n} polishes gobum fruit until it shines.|{n} can thump a gourd and know.|{n} puts the bruised ones in a basket for whoever needs it.|{n} argues with farmers at dawn and loses politely.|{n} knows forty ways to cook a root.|{n} keeps the scales honest and the gossip fresh.|{n} covers the greens with wet sacking against the sun.|{n} talks to the froughter baskets.|{n} has a cough from the cold mornings.'),
  arms:L('{n} will not sell a blade to anyone who swings it in the stall.|{n} wraps every edge in oiled cloth.|{n} has a story for each notch, and half are true.|{n} has never drawn steel on anyone.|{n} rubs rust away as others crack nuts.|{n} counts the spears every hour.|{n} prefers a good staff to anything sharp.|{n} cuts bread with the cheapest knife on the table.|{n} glares at anyone who tests a point with a thumb.'),
  tools:L('{n} lends a saw and keeps a mental list.|{n} can name a tool from the sound it makes dropped.|{n} rehandles old hammers on slow days.|{n} has a plank of chisels sorted by size.|{n} thinks most things can be fixed with a wedge.|{n} smells of linseed oil.|{n} shows you how to hold it before selling it.|{n} has lost the same fingernail twice.|{n} keeps a whetstone in every pocket.'),
  food:L('{n} fries something that can be smelled two streets off.|{n} salts by feel and never misses.|{n} feeds the porters first because they are quick.|{n} burns one finger daily.|{n} sells out by midafternoon and acts surprised.|{n} keeps the pot going through the noon heat.|{n} folds flat bread faster than the eye follows.|{n} will trade a bowl for a good story.|{n} scrapes the pan and calls it the best part.'),
  tavern:L('{n} can count a full room without moving their lips.|{n} puts the noisy table nearest the door.|{n} remembers what everyone drank and what they owe.|{n} waters the stew, never the drink.|{n} stops a quarrel by refilling both cups.|{n} sleeps in snatches between the last guest and the first.|{n} keeps a blanket for whoever cannot find the way home.|{n} wipes the same cup while listening.|{n} knows every song and joins none of them.|{n} saves a stool by the fire for the oldest regular.'),
};
export const BY_DISTRICT={
  old:L('{n} was born three doors from where they work.|{n} remembers when the corner well had a different rope.|{n} thinks the Old Town is the only town.|{n} knows which stair creaks on the whole street.|{n} sweeps the step before sunrise.|{n} keeps a cutting in a pot from a parent\'s window.|{n} naps upright after the midday meal.|{n} will give directions that include every neighbor.'),
  market:L('{n} can hear a dropped coin through any noise.|{n} eats standing up.|{n} has a voice made for calling prices.|{n} knows which porters can be trusted with glass.|{n} moves the awning pole as the sun goes round.|{n} counts the takings in a whisper.|{n} is on first names with every carter.|{n} complains about the crowds and misses them at night.'),
  college:L('{n} has picked up long words from the scholars.|{n} lets students pay at the end of the month.|{n} has heard every argument in the quarter twice.|{n} pretends to follow talk of the orbits.|{n} dates receipts very carefully.|{n} finds lost notes and pins them up.|{n} wishes scholars would look where they walk.|{n} goes to bed early to spite the night readers.'),
  smith:L('{n} shouts even when it is quiet.|{n} has soot in the creases that no washing shifts.|{n} trusts anyone with callused hands.|{n} dreams of one day without hammering.|{n} knows each forge by its ring.|{n} carries burn salve for strangers.|{n} likes the quarter best when the fires are banked.|{n} keeps a bucket by the door out of habit.'),
  harbor:L('{n} watches the water before answering anything.|{n} knows the boats by their creak.|{n} has a brother out on the lake, and checks.|{n} mends things with tarred twine.|{n} says the wind is wrong more often than not.|{n} trades news for dried fish.|{n} will not whistle on the quay.|{n} keeps a lamp lit until the last boat is in.'),
  shipyard:L('{n} has sawdust in their hair.|{n} can judge a plank by its smell.|{n} counts the days between launches.|{n} shares a noon loaf with the caulkers.|{n} has splinters and a needle for them.|{n} carries pitch stains on every shirt.|{n} likes a keel better than any statue.|{n} sleeps through mallets and wakes at silence.'),
  arena:L('{n} can tell how a bout went from the noise of the crowd.|{n} has a favorite fighter and will not be argued with.|{n} sells twice as much on horn days.|{n} has patched up more than one bruised regular.|{n} dislikes a bragger.|{n} keeps a lucky token under the counter.|{n} was nearly talked into the ring once.|{n} shutters early when tempers run hot.'),
  noble:L('{n} keeps a second apron for important customers.|{n} knows which households pay late.|{n} lowers their voice when a carriage stops.|{n} has practiced a bow and hates it.|{n} sends the bill folded in thirds.|{n} hears plenty from servants and repeats a little.|{n} brushes the doorstep twice a day.|{n} would trade the whole quarter for one honest haggle.'),
  villa:L('{n} likes the quiet and the smell of wet gardens.|{n} buys eggs over the wall from a neighbor.|{n} walks into the city once a week and comes back tired.|{n} knows every gardener by name.|{n} waters the pots at dusk.|{n} grumbles about the climb.|{n} feeds the birds and then complains about them.|{n} naps in the shade of the same tree.'),
  south:L('{n} can stretch one pot of broth over three days.|{n} keeps chickens nobody is meant to know about.|{n} walks an hour for good water on washdays.|{n} mends before buying, always.|{n} knows the farmers by their carts.|{n} has strong forearms and a soft heart.|{n} sits out on an upturned tub in the evenings.|{n} saves twine, jars and corks.'),
  slum:L('{n} shares what there is and counts it later.|{n} has moved house four times and unpacked twice.|{n} knows which roofs leak.|{n} does not talk to guards if it can be helped.|{n} can spot trouble a street away.|{n} has a patch on every knee and elbow.|{n} takes in a neighbor\'s children without asking why.|{n} keeps one good shirt folded away.'),
  gate:L('{n} sees everyone who comes and goes.|{n} asks travelers for news before their names.|{n} has dust on everything by noon.|{n} waters strangers\' bruskav for a small coin.|{n} can guess a load from the groan of an axle.|{n} has never gone farther than the second milestone.|{n} closes the shutter against cart grit.|{n} wakes with the first wheels.'),
  village:L('{n} knows every boat in the cove by its patches.|{n} has been to the city four times and came home early from three of them.|{n} looks at the water before saying good morning.|{n} can walk from the green to the jetties with both eyes shut.|{n} waves at every cart that comes down the road.|{n} was born two doors from the green and moved one door closer.|{n} leaves a lamp lit for whoever is still out on the lake.|{n} dries fish on the same rack as the washing.|{n} thinks the village has grown too big lately.|{n} keeps a net to mend by the door for slow days.'),
  common:L('{n} likes a quiet street and a loud supper.|{n} keeps a stool outside for whoever passes.|{n} hangs washing across the lane.|{n} borrows sugar and returns salt.|{n} knows the sound of every neighbor\'s door.|{n} takes a long way home to look at the lake.|{n} has a cat that pays no rent.|{n} goes to bed when the padayipms settle.'),
};
// for anybody at a counter, once a market has used up its trade's and quarter's
export const ANYONE=L('{n} keeps a stool that nobody else may use.|{n} drinks tea gone cold and does not notice.|{n} is saving for new boots.|{n} never forgets a face but loses every name.|{n} whistles one tune, and only the first half.|{n} has a lucky coin with a hole in it.|{n} ties up the day\'s takings in a knotted cloth.|{n} takes the shady side of every street.|{n} has an opinion on how soup should be made.|{n} feeds crumbs to the padayipms and denies it.|{n} can nap through any noise but their own name.|{n} borrows a neighbor\'s broom and keeps it too long.|{n} wears the same scarf in all weathers.|{n} counts on their fingers and is rarely wrong.|{n} laughs before the end of their own jokes.|{n} has a sister in another quarter who never visits.|{n} puts by dried fruit for winter.|{n} chews a sprig of something all day.|{n} cannot pass a stray without speaking to it.|{n} is teaching themselves to read the notice boards.|{n} has very cold hands and warns people.|{n} knows the bell towers by their voices.|{n} says tomorrow will be busier, every day.|{n} takes a slow walk after closing.|{n} mislays the same key each morning.|{n} is fonder of the neighbors than they let on.|{n} grows one stubborn herb in a cracked jar.|{n} hates to be hurried and shows it.|{n} hoards good paper.|{n} gets up early and resents anyone else who does.');
export const GUARD_WORDS=L('{n} walks the same round and still looks down every side lane.|{n} polishes the spear head when bored.|{n} has sore feet and will say how sore.|{n} knows which tavern gives the watch a warm cup.|{n} joined for the boots and stayed for the company.|{n} writes a letter home every eighth day.|{n} carries dried fruit for lost children.|{n} is teaching a new recruit to stand without leaning.|{n} can sleep on their feet and denies it.|{n} remembers faces better than names.|{n} dislikes chasing anyone uphill.|{n} settles more quarrels with a look than a word.|{n} has a shield strap mended with blue thread.|{n} counts the lamps on the night round.|{n} likes the dawn shift best.|{n} hums marching tunes out of step.|{n} once spent a whole watch returning a goat.|{n} says the gray in the tabard shows every stain.|{n} oils their boots on rest days.|{n} will take a report seriously, even about laundry.|{n} never sits with their back to a door.|{n} grows onions behind the guardhouse.');
export const ROYAL_WORDS=L('{n} can stand a whole watch without shifting a foot.|{n} spends an hour a day on the gold of the breastplate.|{n} misses the noise of the lower streets.|{n} has been told not to smile on duty and mostly manages.|{n} brushes the plume with a horse comb.|{n} knows every step of the palace front by its wear.|{n} sends half the pay to family.|{n} is warm in summer and says nothing about it.|{n} practices the halberd salute in an empty yard.|{n} buys sweets on rest days and eats them alone.|{n} dreads the windy side of the forecourt.|{n} reads cheap tales off duty.|{n} is very particular about the hang of the blue cloak.|{n} can spot a scuffed buckle at twenty paces.');
export const CHILD_WORDS=L('{n} knows every shortcut in the quarter.|{n} has a pocket full of smooth stones.|{n} is not allowed near the fountain again.|{n} can whistle through a gap in their teeth.|{n} says they are the fastest and will race anyone.|{n} has a scab on each knee at all times.|{n} is learning letters and hates the curly ones.|{n} feeds crusts to the padayipms.|{n} claims to have seen a tidewalker dance.|{n} trades marbles with very hard bargaining.|{n} wants a lantern of their own.|{n} sleeps with a wooden boat.|{n} can copy any hawker\'s cry.|{n} tells on others and is told on in turn.|{n} counts carts from a doorstep.|{n} has lost one shoe more than once.|{n} hides when it is washing day.|{n} is saving for a spinning top.|{n} draws boats on walls with charcoal.|{n} will not eat greens without a fight.');

const PRIEST_WORDS=L('{n} brushes the black stripes of the yellow robe every morning.|{n} turns to face Gado before speaking of anything that matters.|{n} keeps dried fruit in a sleeve for whoever looks faint.|{n} has a singing voice and uses it less than asked.|{n} sweeps the step of a little shrine nobody else tends.|{n} is patient with questions and impatient with queues.|{n} airs the spare robe on a line and guards it from padayipms.|{n} knows most of the children on the street by name.|{n} sits with the sick and talks about ordinary things.|{n} drinks water warm, even at noon.|{n} mends sandals badly and wears them anyway.|{n} counts breaths when the crowd gets loud.|{n} has ink on one cuff from writing letters for neighbors.|{n} takes the long way round to greet the lamplighter.');
const SCHOLAR_WORDS=L('{n} walks into people while looking up.|{n} has chalk dust on the green sleeve.|{n} keeps a tally on the back of an old receipt.|{n} forgets to eat until somebody sets a bowl down.|{n} will argue a point long after winning it.|{n} has worn a shiny patch on one elbow of the robe.|{n} borrows ink and returns an empty pot.|{n} sleeps in the afternoon to be awake for the sky.|{n} draws little circles in the margin of everything.|{n} squints at the clouds as if they were being rude.|{n} carries a stub of charcoal behind one ear.|{n} apologizes to doorframes.|{n} saves the clear nights in a notebook.|{n} mislays one sandal a month.');
const SERCIE_WORDS=L('{n} folds the sleeves of the dark blue robe so the white stripes line up.|{n} takes tea without anything in it.|{n} walks at the same pace uphill and down.|{n} pulls on gloves before handling a powerstone, every time.|{n} is fond of fried dough and will not admit how fond.|{n} waters a potted herb on a windowsill.|{n} listens longer than most people talk.|{n} resoles a pair of boots worn thin on the long walk in from Sercie Tower.|{n} hums one low tune while thinking.|{n} is quiet and very hungry after a day of helping with the healing.|{n} writes to a friend at the northern front on thin paper.|{n} sits where the door can be seen and the sun cannot.|{n} mends a favorite cup with resin, again.|{n} always has exact coin.');
export const SEAT_KINDS={priest:{faction:'temple',role:'a priest of Gado',pool:PRIEST_WORDS,tie:['shares a shrine bench with']},
  scholar:{faction:'scholars',role:'a scholar',pool:SCHOLAR_WORDS,tie:['compares notes with']},
  sercie:{faction:'sercies',role:'a sercie',pool:SERCIE_WORDS,tie:['takes supper with']}};

// the families of the farm islands (isle-homes.js): what each part of a household is called there, what they do, what is said of them
export const KIN={
  father:{role:L('a net mender|an ordus grower|a boatwright|a fisher'),work:L('I mend nets, and I row out before it is light.|I grow ordus. We walk to work, and work is right outside.|I keep the boats sound. Trestocur wood wants tar, and then it wants more tar.|I fish off the rim. The jecooth come in under the roots at dusk.'),
    pool:L('{n} was born on this island and says the city sits too still.|{n} can tie nine knots and only ever uses two.|{n} walks the rim after every storm and tucks the roots back in.|{n} carries the little ones home from the fire, one on each arm.|{n} keeps one oar by the door, just in case.|{n} knows by the creak of the mat which way the wind has gone.')},
  mother:{role:L('a grower with a kitchen garden|a basket weaver|an ordus picker|a net maker'),work:L('Garden first, then washing, then whatever has fallen in the lake.|I weave baskets from the reeds at the rim. The city never has enough of them.|I pick ordus in season and mend in between.|I knot nets. My hands do it while I think of something else.'),
    pool:L('{n} grows beans in a hand of soil over a whole lake.|{n} trades greens for thread when the ferry is in.|{n} has the only sharp scissors on this side of the island.|{n} counts heads at supper, every supper.|{n} hangs the washing where the lake wind does the work.|{n} knows which hens are laying and which are pretending.')},
  elder:{role:L('a grandparent who has never lived ashore|the oldest at the fire|a grandparent with a bench of their own'),work:L('I have done my hauling. Now I watch the pot and tell people they are doing it wrong.|I knit, I nod, and I keep an eye on the children.|I sit where I can see the ferry. Somebody has to know who comes.'),
    pool:L('{n} remembers when this island lay on the other side of the bay.|{n} tells the one about the two islands that grew together, and the ending changes.|{n} planted the tree by the house and will tell you so.|{n} has slept ashore once and did not care for it.|{n} saves the warm end of the bench for whoever is cold.')},
  child:{role:L('a child of the islands|one of the island children'),
    pool:L('{n} can swim better than walk, by most accounts.|{n} has named every hen.|{n} drops crumbs through the holes in the island to see who takes them.|{n} waves at the ferry until somebody waves back.|{n} knows where the ground is bouncy.|{n} has been to the city twice and counts it as three.|{n} keeps a jar of lake snails.')},
};
const ISLE_TIES=[['shares a boat with'],['lends nets to','borrows nets from'],['swaps eggs for greens with','swaps greens for eggs with'],['sits at the evening fire with']];

// role lines for guards and children
export const GUARD_ROLE=L('a guard of the City Guard|a spear of the City Guard|a watch guard of the City Guard');
export const CHILD_ROLE=L('a child who plays|one of the children|a young tearaway who plays');

/* ---------- names ---------- */
// Koshan names. Holy Names, after the gods, are common: about a third of the people carry one. The rest have first names of a like
// sound. What follows is a family's name, a trade, a place they come from or a byname (lastName)
export const HOLY_NAMES=L('Gadrian|Gadessa|Gadorin|Gadimar|Gadelle|Tegason|Tegaline|Tegorin|Tegarra|Vandri|Vandessa|Vandimar|Vandora|Freyan|Freyessa|Freymar|Eloyra|Eloyric|Eloyas');
export const FIRST_A=L('Av|Bes|Caz|Ebr|Hes|Isk|Jaz|Kov|Lum|Mav|Ob|Orr|Pel|Quor|Dov|Sav|Tav|Ul|Vor|Yar|Zel|Ash|Bril|Cer|Drav|Ost|Sel|Tuv|Ysk|Pruv|Ket|Nim');
export const FIRST_ISLE=L('Jor|Mel|Nal|Rin|Tes|Fen|Lir|Hal|Bel|Dun|Pol|Wes|Kir|Sorr');   // (heard on the farm islands)
export const FIRST_B=L('an|eth|ari|ori|iel|em|ik|una|essa|ira|o|ue|im|asin|ovar|uin');
// (the names families hand down: houses, trades and landmarks; one in eight or so still ends the old way, in -son)
export const SURNAMES=L('Farmerson|Netterson|Reedson|Millson|Tanson|Wellson|Marovar|Ondrel|Halivar|Corovane|Veshtar|Tessarin|Pellamar|Ruvane|Istrel|Dovarin|Kalveth|Morrow|Sarrick|Ustane|Bravik|Jorvane|Threll|Orsamy|Lazare|Quenby|Ferrane|Ashkell|Olmarin|Vantreve|Dask|Imbry|Netter|Lampwright|Bellfounder|Quayhand|Stonecutter|Ropewalk|Tidewater|Saltmarsh|Longoar|Millrace|Highstair|Lanternhill|Orchard|Reedbank|Goldloom|Underwall|Greenslate|Brightwater|Wickman|Oldbridge');
// what somebody at a trade is called for it, where they come from, and names the neighbors gave
const TRADE_TITLE={baker:'the Baker',butcher:'the Butcher',fish:'the Fishmonger',cloth:'the Draper',potter:'the Potter',books:'the Binder',smith:'the Smith',lanterns:'the Lampmaker',wine:'the Vintner',jewels:'the Goldsmith',
  armor:'the Armorer',rope:'the Roper',flowers:'the Florist',barber:'the Barber',general:'the Storekeeper',veg:'the Greengrocer',arms:'the Bladeseller',tools:'the Toolmonger',food:'the Cook',tavern:'the Tapster',carter:'the Carter',priest:'the Devout',scholar:'the Learned'};
const HOMES=L('of Attaria|of Spadilla|of Braskil|of Maradell|of Nandoora|of Kosha|of the Maja Hills|of the Western Woods|of the Eastern Plains|of the Northern Frontier|of the Unending Springs|of Gavadel|of Narabal|of Basket Farm|of Little Raft|of Long Rows|of Purple Hill|of Lantern Isle|of Weaver\'s Isle|of the Old Island');
const QUARTERS={old:'of the Old Town',harbor:'of the Harbor',shipyard:'of the Shipyards',arena:'of Arena Hill',south:'of Southside',noble:'of the Noble Gate',college:'of the College Gate',market:'of the Market Gate',smith:'of Smiths\' Row',gate:'of the West Gate'};
const BYNAMES=L('Halfcup|Quickstep|Longlamp|Threefingers|Lightpurse|Softshoe|Earlybell|Nightowl|Redsleeve|Barefoot|Loudlaugh|Sharpknee|Goodmorning|Twohats|Slowtide|Whistler|Saltbeard|Stillwater|Graycoat|Lefthand');
const CHILDISH=new Set(['Halfcup','Lightpurse','Saltbeard','Graycoat']);
// the second half of somebody's name. n: 0..1 for them alone; c: {kind,trade,tavern,district}. Never the quarter they live in
export function lastName(n,c={}){
  const k=(n*7919)%1,of=L=>L[Math.floor(k*L.length)],title=TRADE_TITLE[c.tavern?'tavern':TRADE_TITLE[c.trade]?c.trade:c.kind],child=c.kind==='child';
  if(title&&!child&&n<0.16)return title;
  if(n<0.24)return of(HOMES);
  if(n<0.32)return of(Object.entries(QUARTERS).filter(([d])=>d!==c.district).map(q=>q[1]));
  if(n<0.43)return of(BYNAMES.filter(b=>!child||!CHILDISH.has(b)));
  return of(SURNAMES);
}
// nobody is named after a figure of another story (checked by tools/aritor_people_test.mjs too)
export const BANNED_NAMES=L('aritea|ezonai|oboras|janadine|celestion|gado|barbar|arya|aragorn|arwen|frodo|bilbo|gandalf|merlin|geralt|zelda|link|elsa|anna|harry|ron|luke|leia|tyrion|sansa|katniss|bella|edward|thor|loki|yoda|mario|sabra|dorrin|ossi|teb|bram|vando|tega|freya|eloyan|kalon|tomah|agravosk|nimue|ebro');
// the family over a shop's door (signs.js SHOPS), for the keeper's surname
const FAMILY={baker:'Orrin',butcher:'Haddo',fish:'Sela',cloth:'Dorvan',potter:'Vesh',books:'Amarel',smith:'Brakka',lanterns:'Iloro',wine:'Castavel',jewels:'Tamsin',armor:'Korr',rope:'Nyland',flowers:'Liriel',barber:'Ilvane'};
const OWN_NAME={apothecary:'Mother Quill',secondhand:'Old Pim'};

/* ---------- the people written by hand ---------- */
const N=(talk,tight,memory,wits,charm)=>({talk,tight,memory,wits,charm});
// spot: {store:trade | tavern:1 | stall:trade | seat:tag | post:n | captain | royal | child:n | carter}; extra: {faction} over the usual one
const H=(id,name,short,role,spot,traits,base,details,extra={})=>({id,name,short,role,spot,traits,base,details,...extra});
export const HAND=[
  H('mika','Mika Fenn','Mika','a girl who runs the ball game',{child:0},N(5,1,3,4,4),10,[
    'Mika decides the rules of the ball game and changes them when losing.','Mika can kick a ball over a market awning and has done so twice.',
    'Mika tells everyone what she saw before anyone asks.','Mika is saving crusts for a padayipm she calls Captain.']),
  H('tolo','Tolo Brisk','Tolo','a boy from the ball game',{child:1},N(3,3,4,3,3),8,[
    'Tolo keeps score on his fingers and runs out of fingers.','Tolo is the only one who will fetch the ball from under a cart.',
    'Tolo wants to be a lamplighter because of the long pole.','Tolo pretends not to be scared of the dark and walks fast in it.']),
  H('dask','Dask Umber','Dask','a carter',{carter:1},N(4,2,2,2,3),2,[
    'Dask has driven the same cart so long that it pulls to the left, and so does Dask.','Dask talks to every bruskav on the road as if they were cousins.',
    'Dask swears the next wheel will be a good one.','Dask delivers gobum fruit and eats a tithe of it on the way.']),
  H('captain','Captain Oren Thale','Captain Thale','head of the City Guard',{captain:1},N(2,4,5,5,3),20,[
    'Captain Thale reads every report, even the ones about laundry.','Captain Thale walks the Public Square at dusk to be seen doing it.',
    'Captain Thale would rather settle a thing with a fine than a cell.','Captain Thale keeps a jar of boiled sweets and denies it.']),
  H('royalcaptain','Captain Yselle Marrin','Captain Marrin','head of the King\'s Guard',{royal:1},N(1,5,5,4,2),10,[
    'Captain Marrin can tell which guard polished in a hurry.','Captain Marrin came up from the lower streets and does not mention it.',
    'Captain Marrin writes the duty roll out by hand, twice.','Captain Marrin unbends only over a game of stones with Captain Thale.']),
  H('post0','Sergeant Hollis Pike','Sergeant Pike','sergeant of a guardhouse',{post:0},N(3,3,4,3,3),12,[
    'Sergeant Pike has a kettle that has not been cold in years.','Sergeant Pike calls every recruit "lamb" until they earn a name.','Sergeant Pike keeps a tally of carts that block the road.']),
  H('post1','Sergeant Ona Vell','Sergeant Vell','sergeant of a guardhouse',{post:1},N(4,2,4,4,4),14,[
    'Sergeant Vell knows half the street by their mothers.','Sergeant Vell laughs like a slammed shutter.','Sergeant Vell settles quarrels by making both parties carry water.']),
  H('post2','Sergeant Kesh Dunmore','Sergeant Dunmore','sergeant of a guardhouse',{post:2},N(2,4,5,4,2),6,[
    'Sergeant Dunmore never forgets a face that ran from him.','Sergeant Dunmore mends his own cloak with very small stitches.','Sergeant Dunmore grows beans against the guardhouse wall.']),
  H('post3','Sergeant Petra Sallow','Sergeant Sallow','sergeant of a guardhouse',{post:3},N(3,3,3,5,3),12,[
    'Sergeant Sallow hears a lie by where it pauses.','Sergeant Sallow is studying for a post nearer the palace and hoping not to get it.','Sergeant Sallow feeds a stray cat from her own ration.']),
  H('post4','Sergeant Ruvo Aster','Sergeant Aster','sergeant of a guardhouse',{post:4},N(5,1,2,2,4),8,[
    'Sergeant Aster tells long stories and loses the middle of them.','Sergeant Aster has twice locked himself in his own guardhouse.','Sergeant Aster will let a small thing go for a good apology.']),
  H('borrick','Borrick Hale','Borrick','a tavern keeper near the Barbitseum',{tavern:'arena'},N(5,2,4,3,4),15,[
    'Borrick was a fair wrestler once and tells it better every year.','Borrick closes late on horn days and sleeps through the next morning.',
    'Borrick will not have a blade on the table.','Borrick lends to fighters and rarely writes it down.']),
  H('maren','Maren Oakes','Maren','a tavern keeper by the harbor',{tavern:'harbor'},N(4,3,5,4,4),18,[
    'Maren knows which boats are late before the harbor does.','Maren keeps soup hot for crews coming in after dark.',
    'Maren once rowed out alone to fetch a regular home.','Maren is Dorit Sela\'s oldest friend and worst critic.']),
  H('ilvan','Ilvan Roe','Ilvan','a tavern keeper in the College Quarter',{tavern:'college'},N(3,2,3,5,3),10,[
    'Ilvan left the College with no robe and a lot of opinions.','Ilvan chalks sums on the wall to settle scholars\' bets.',
    'Ilvan charges more for an argument after midnight.','Ilvan reads other people\'s forgotten notes and feels bad about it.']),
  H('hedda','Hedda Cole','Hedda','a tavern keeper in the Smiths\' Quarter',{tavern:'smith'},N(3,4,4,3,2),8,[
    'Hedda serves water first, because smiths forget.','Hedda can lift a full cask and likes to be watched doing it.',
    'Hedda has not laughed on a working day in living memory.','Hedda holds spare keys for half the quarter.']),
  H('nan','Widow Nan Cotter','Nan','a tavern keeper in the Lower Quarter',{tavern:'slum'},N(4,4,5,5,4),16,[
    'Nan feeds anyone who sits down and asks about money later.','Nan has a ladle that has ended three fights.',
    'Nan does not see anything when a guard asks.','Nan raised two children of her own and about nine of other people\'s.']),
  H('jory','Jory Fenwick','Jory','a tavern keeper in the Market Quarter',{tavern:'market'},N(5,1,3,2,5),6,[
    'Jory cannot hold a secret longer than a cup takes to fill.','Jory names each new barrel after somebody who owes him.',
    'Jory sings with his eyes shut and is often robbed of a bun.','Jory wants to hire a bard and cannot agree a price.']),
  H('amabel','Amabel Thorne','Amabel','a tavern keeper in the Old Town',{tavern:'old'},N(2,3,5,4,3),20,[
    'Amabel remembers the grandparents of most of her regulars.','Amabel plays dice for dried beans and never loses a bean.',
    'Amabel shuts the door at the eclipse and lets nobody out until it passes.','Amabel puts a cloth over the lamp when she has had enough company.']),
  H('vessa','Vessa Tamsin','Vessa','a jeweler',{store:'jewels',family:true},N(2,4,4,5,4),5,[
    'Vessa is the elder of the Tamsin sisters and reminds the other one.','Vessa can set a stone without looking and often does, to show off.',
    'Vessa dislikes being paid in small coin.','Vessa once mended a fishwife\'s ring and refused anything but supper.']),
  H('corin','Corin Amarel','Corin','a bookbinder at the College',{store:'books',family:true},N(1,4,5,5,2),12,[
    'Corin binds the College\'s ledgers and is paid late for all of them.','Corin will talk about glue for an hour if not stopped.',
    'Corin keeps a shelf of books left by scholars who never came back for them.','Corin is the "Son" on the sign and has a gray beard now.']),
  H('dorit','Dorit Sela','Dorit','a fishwife',{store:'fish',family:true},N(5,1,4,3,3),14,[
    'Dorit can gut a fish while looking you in the eye.','Dorit has the loudest voice on the water and knows it.',
    'Dorit taught her daughter Linny the trade and still corrects her.','Dorit sends a fish round to Maren when the news is good.']),
  H('ebba','Ebba Nyland','Ebba','a ropemaker',{store:'rope',family:true},N(2,3,4,4,2),10,[
    'Ebba lays rope from before dawn and counts her paces.','Ebba tests every coil by hanging from it, at her age.',
    'Ebba has made every rope on the harbor bell, she says.','Ebba has four daughters and one of them likes rope.']),
  H('rusk','Rusk Brakka','Rusk','a smith',{store:'smith',family:true},N(2,2,3,3,2),8,[
    'Rusk shouts over the hammer and then keeps shouting at supper.','Rusk makes better hinges than blades and prefers it that way.',
    'Rusk lets his daughter do the fine work and takes the praise for the heavy.','Rusk mends the armorer\'s rivets and grumbles about the fit.']),
  H('quill','Mother Quill','Mother Quill','an apothecary',{store:'apothecary',family:true},N(3,4,5,5,5),25,[
    'Mother Quill has delivered more babies than anyone will count.','Mother Quill takes eggs, thread or a swept floor as payment.',
    'Mother Quill never says where a person got their bruise.','Mother Quill grows her own bitter leaf in a row of broken jugs.']),
  H('pim','Old Pim','Pim','a secondhand dealer who asks no questions',{store:'secondhand',family:true},N(3,5,5,5,4),-10,[
    'Pim buys things after dark at a very fair dark price.','Pim has a back shelf that is not for browsing.',
    'Pim gives back a keepsake at cost if somebody cries convincingly.','Pim has never once been caught holding anything, only near it.']),
  H('anso','Anso Orrin','Anso','a baker in the Old Town',{store:'baker',family:true},N(4,2,3,3,4),18,[
    'Anso is the softer of the Orrin brothers and bakes the softer bread.','Anso lets children think they are stealing the end crusts.',
    'Anso wakes before the lamps and is asleep by the second cup.','Anso has a long quarrel with his brother about caraway.']),
  H('linny','Linny Sela','Linny','a fish seller with a stall of her own',{stall:'fish'},N(4,2,3,4,4),8,[
    'Linny took a stall to get out from under her mother\'s eye, forty paces of it.','Linny undercuts her mother by one coin and hears about it.',
    'Linny wants a boat and is saving in a jar.','Linny hums to keep the cold off.']),
  H('wenna','Wenna Liriel','Wenna','a flower seller',{stall:'flowers'},N(4,2,4,3,5),15,[
    'Wenna is the youngest Liriel sister and gets the outdoor pitch.','Wenna tucks a spare bloom behind the ear of anyone looking glum.',
    'Wenna buys her stems before dawn from the villa gardens.','Wenna writes down who ordered flowers, then loses the list.']),
  H('harbormaster','Vandri Quayhand','Vandri','the harbor master',{seat:'harbormaster'},N(3,4,5,5,3),12,[
    'Vandri writes every boat into a ledger with a waxed cover.','Vandri measures the day in cups of tea gone cold.',
    'Vandri has never raised a voice on the quay and has never had to.','Vandri keeps a drawer of mooring tags that match no boat.'],{faction:'harbor'}),
  H('ferryman','Ostrem Longoar','Ostrem','a ferryman',{seat:'ferryman'},N(2,3,4,3,3),10,[
    'Ostrem pats the gunwale before stepping in, every time.','Ostrem takes payment in coin, fish or a decent song.',
    'Ostrem has one good oar and one that is nearly as good.','Ostrem naps in the bottom of the boat with a hat on.'],{faction:'harbor'}),
  H('trader','Ikka Dosumi','Ikka','a trader from Sobel, an island of Nefar',{seat:'trader'},N(4,3,4,4,4),2,[
    'Ikka came from Sobel with two chests and has since filled five.','Ikka still finds the bread here too sweet and says so politely.',
    'Ikka counts change in one tongue and grumbles in another.','Ikka keeps a shell from home in a coat pocket.'],{faction:'harbor'}),
  H('farmer','Gadrian Farmerson','Gadrian','a farmer from the farm islands',{seat:'farmer'},N(3,2,3,3,3),12,[
    'Gadrian grows ordus on a floating trestocur island out in the bay.','Gadrian walks on the quay as if it ought to be bobbing.',
    'Gadrian brings ashore one sack more than was ordered and sells it anyway.','Gadrian names the island\'s ducks and pretends not to.'],{faction:'harbor'}),
  H('laborer','Hesten of Little Raft','Hesten','a day laborer from the farm islands',{seat:'laborer'},N(3,2,2,2,4),6,[
    'Hesten rows in with the ordus and hires out until dusk.','Hesten can carry a full sack and finish a story at the same time.',
    'Hesten is saving for a pair of boots that do not leak.','Hesten sends half the day\'s coin home on the evening boat.'],{faction:'harbor'}),
  H('fan','Brilla Loudlaugh','Brilla','a follower of the Barbitseum bouts',{seat:'fan'},N(5,1,4,2,4),4,[
    'Brilla remembers every bout and most of them wrong.','Brilla has lost a voice on horn days more than once.',
    'Brilla wears a ribbon for a favorite who stopped fighting years ago.','Brilla will explain a throw using whoever is standing nearest.'],{faction:'market'}),
  H('foodseller','Savira of Kosha','Savira','a food seller at the food market',{stall:'food'},N(4,2,3,3,4),14,[
    'Savira starts the fire before the gate carts begin to roll.','Savira wraps hot dumplings in a leaf and warns about the first bite.',
    'Savira has a ladle older than the stall.','Savira never tells what is in the brown sauce.']),
  H('fruitseller','Nimmet Orchard','Nimmet','a fruit seller with a basket at the Public Square',{seat:'fruitseller'},N(4,2,4,3,4),10,[
    'Nimmet stacks gobum in a pyramid in the basket and dares anyone to take the bottom one.','Nimmet cuts a taster slice for anyone who looks doubtful.',
    'Nimmet keeps a damp cloth over the best ones.','Nimmet can tell a ripe one by the smell from two paces.'],{faction:'market'}),
  H('priest','Eloyra Lampwright','Eloyra','a priest of Gado',{seat:'priest'},N(3,3,4,4,5),18,[
    'Eloyra wears the yellow robe with its black stripe pressed flat.','Eloyra greets Gado each morning and the neighbors right after.',
    'Eloyra is teaching a stray to wait politely for crusts.','Eloyra cannot walk past a crying child or an unswept step.']),
  H('scholar','Tegason Ondrel','Tegason','a scholar who watches the sky',{seat:'scholar'},N(3,2,4,5,2),8,[
    'Tegason wears the green robe with its blue and yellow stripes buttoned wrong.','Tegason watches the sky and writes down what it does.',
    'Tegason has a crick in the neck from looking up.','Tegason trades explanations for hot food.']),
  H('sercie','Freyan of the Maja Hills','Freyan','a sercie who heals',{seat:'sercie'},N(2,4,4,4,3),8,[
    'Freyan keeps the dark blue robe with white stripes very clean.','Freyan is a healer and is bone tired after a hard morning of it.',
    'Freyan has a weakness for candied peel.','Freyan plays stones slowly and does not mind losing.']),
];
const T=(a,b,label,back,strength,note)=>({a,b,label,back:back||label,strength,note});
export const HAND_TIES=[
  T('mika','tolo','plays ball with','',3,'Mika and Tolo have been arguing about the same goal since last winter.'),
  T('mika','anso','begs crusts from','saves crusts for',2,'Anso pretends not to see Mika coming.'),
  T('tolo','wenna','runs errands for','sends errands with',2,'Wenna pays Tolo in flowers, which he gives to his mother.'),
  T('mika','quill','is patched up by','patches the knees of',1,'Mother Quill has bandaged Mika more often than anyone.'),
  T('dask','jory','drinks at the house of','keeps a slate for',2,'Dask owes Jory for a barrel that rolled away.'),
  T('dask','rusk','gets wheel irons from','repairs the wheels of',1,'Rusk says Dask\'s cart is held together by habit.'),
  T('captain','royalcaptain','plays stones with','',2,'The two captains play stones and neither will say who is ahead.'),
  T('post0','captain','reports to','has the reports of',3,'Sergeant Pike sends the Captain a report on carts nobody asked for.'),
  T('post1','captain','reports to','has the reports of',3,'The Captain sends Sergeant Vell the hard cases.'),
  T('post2','captain','reports to','has the reports of',3,'Sergeant Dunmore and the Captain trained under the same old guard.'),
  T('post3','captain','reports to','has the reports of',3,'The Captain keeps meaning to promote Sergeant Sallow.'),
  T('post4','captain','reports to','has the reports of',3,'The Captain reads Sergeant Aster\'s reports aloud for cheer.'),
  T('maren','dorit','trades insults with','',3,'Maren and Dorit have been insulting each other fondly for twenty years.'),
  T('dorit','linny','is mother to','is daughter to',3,'Linny moved her stall as far from her mother as the trade allows.'),
  T('maren','ebba','buys mooring rope from','sells mooring rope to',2,'Ebba gives Maren a fair price and drinks the difference.'),
  T('vessa','dorit','mends rings for','gets suppers from',1,'Dorit still sends Vessa a fish at midwinter.'),
  T('corin','ilvan','takes supper with','gives supper to',3,'Corin and Ilvan argue about books until the fire is out.'),
  T('nan','pim','plays dice with','',3,'Nan and Pim know too much about each other to quarrel.'),
  T('nan','quill','sends for','is sent for by',2,'When somebody is ill in Nan\'s street, Mother Quill comes without being paid.'),
  T('borrick','hedda','is cousin to','',2,'Borrick and Hedda are cousins and compete over everything liquid.'),
  T('borrick','quill','buys bruise salve from','sells bruise salve to',1,'Borrick buys salve by the crock in bout season.'),
  T('rusk','hedda','drinks water at the house of','waters',2,'Hedda makes Rusk finish a jug before he gets ale.'),
  T('anso','amabel','sells bread to','buys bread from',2,'Amabel has had the same order since Anso\'s father baked.'),
  T('wenna','anso','is sweet on','is puzzled by the flowers of',1,'Somebody keeps leaving flowers at the bakery, and it is not a mystery to anyone but Anso.'),
  T('pim','post2','stays out of the way of','keeps an eye on',1,'Sergeant Dunmore has searched Pim\'s shop twice and found buttons.'),
  T('harbormaster','maren','takes a bowl at the house of','keeps a bowl warm for',2,'Maren asks about the late boats and Vandri pretends it is not allowed.'),
  T('harbormaster','ferryman','keeps the mooring book for','ties up under the eye of',2),
  T('harbormaster','trader','stamps the chests of','argues landing fees with',1,'Vandri and Ikka have the same quarrel about fees each season.'),
  T('ferryman','ebba','buys mooring line from','sells mooring line to',1),
  T('trader','dorit','buys salt fish from','sells salt fish to',1),
  T('farmer','laborer','shares a boat with','',3,'Gadrian and Hesten row in together and split the noon loaf.'),
  T('farmer','fruitseller','sells to','buys from',2),
  T('laborer','dask','loads carts beside','has carts loaded by',1),
  T('fan','borrick','argues bouts at the house of','argues bouts with',2,'Borrick says Brilla has never been right about a bout.'),
  T('foodseller','anso','buys flour ends from','saves flour ends for',1),
  T('foodseller','dask','feeds','is fed by',2),
  T('priest','quill','sits with the sick beside','',2,'Mother Quill brings the salve and Eloyra brings the patience.'),
  T('priest','scholar','argues gently with','',2,'Eloyra and Tegason have been disagreeing politely for years.'),
  T('scholar','ilvan','settles a slate at the house of','chalks bets for',2),
  T('sercie','scholar','plays stones with','',2),
  T('sercie','royalcaptain','exchanges bows with','',1),
  T('jory','amabel','buys old casks from','sells old casks to',1,'Amabel drives a hard bargain for an empty barrel.'),
];

// opening news: small, harmless, and nothing that gives a secret of the city away
export const RUMORS=[
  {key:'ar-gladiator',who:['fan','borrick'],text:'There is a new gladiator at the Barbitseum and no two people agree about the footwork'},
  {key:'ar-betrothal',who:['vessa'],text:'Talk is that the princess is to be betrothed, and nobody knows to whom'},
  {key:'ar-tides',who:['harbormaster','ferryman'],text:'The tide marks on the harbor stones stand higher than they did last year'},
  {key:'ar-kalon',who:['scholar','priest'],text:'The scholars are grumbling that Kalon is rising a little late'},
  {key:'ar-ball',who:['mika','anso'],text:'The ball went over an awning again and landed in somebody\'s flour'},
  {key:'ar-wheel',who:['dask','rusk'],text:'Dask says one more wheel like the last and he will carry the fruit on his back'},
  {key:'ar-fish',who:['dorit','maren'],text:'The catch was so big this week that Dorit ran out of leaves to wrap it'},
  {key:'ar-roof',who:['nan','pim'],text:'The roof by Nan\'s back door has started leaking right over the good chair'},
  {key:'ar-ledger',who:['corin','ilvan'],text:'The College still has not paid for last season\'s ledgers'},
  {key:'ar-kettle',who:['post0','captain'],text:'Sergeant Pike\'s kettle finally sprang a leak and the whole guardhouse is in mourning'},
  {key:'ar-flowers',who:['wenna','tolo'],text:'Someone has been leaving flowers on the bakery step'},
  {key:'ar-salve',who:['quill','borrick'],text:'Mother Quill is running low on bruise salve and fighters are being careful'},
  {key:'ar-cask',who:['jory','amabel'],text:'Jory swears a cask got lighter overnight and suspects the cat'},
  {key:'ar-boots',who:['royalcaptain','captain'],text:'The new palace boots squeak and nobody is allowed to mention it'},
  {key:'ar-beans',who:['amabel','anso'],text:'Amabel won another night of dice and now owns more beans than the market'},
];
const W=(by,kind,to,text)=>({by,kind,to,text});
export const HABITS=[
  W('mika','play','tolo','Mika let Tolo score, and told him so'),W('mika','rude','tolo','Mika told Tolo he kicks like a wet loaf'),
  W('tolo','help','wenna','Tolo carried water for Wenna without spilling much'),W('anso','charity','mika','Anso slipped Mika a warm crust'),
  W('anso','kind','amabel','Anso sent Amabel the first loaf of the morning'),W('dask','help','rusk','Dask carried iron for Rusk to make up for the wheel'),
  W('dask','lie','jory','Dask told Jory the coins were coming on the eighth day'),W('rusk','help','dask','Rusk fixed Dask\'s axle and took only a fruit for it'),
  W('captain','kind','royalcaptain','Captain Thale let Captain Marrin win at stones'),W('post0','kind','captain','Sergeant Pike brought the Captain tea from the famous kettle'),
  W('post1','help','quill','Sergeant Vell walked Mother Quill home late'),W('post3','charity','nan','Sergeant Sallow left half her ration at Nan\'s door'),
  W('post4','rude','post3','Sergeant Aster told Sergeant Sallow she reads too much'),W('borrick','charity','hedda','Borrick sent Hedda a keg he said was spoiled and was not'),
  W('hedda','rude','borrick','Hedda told Borrick his wrestling stories are getting longer'),W('maren','charity','ebba','Maren fed Ebba a supper and would not be paid'),
  W('dorit','kind','maren','Dorit sent Maren a fine fish'),W('dorit','rude','linny','Dorit told Linny in front of customers that her knots are wrong'),
  W('linny','help','dorit','Linny carried her mother\'s baskets and complained all the way'),W('ebba','help','maren','Ebba spliced Maren\'s sign rope for nothing'),
  W('vessa','charity','wenna','Vessa fixed Wenna\'s clasp and called it practice'),W('corin','help','ilvan','Corin rebound Ilvan\'s slate book'),
  W('ilvan','lie','corin','Ilvan told Corin the glue talk was fascinating'),W('nan','charity','mika','Nan filled Mika\'s bowl twice'),
  W('quill','help','nan','Mother Quill sat up with Nan\'s sick neighbor'),W('pim','kind','nan','Pim found Nan a chair with all its legs'),
  W('jory','lie','dask','Jory told Dask the slate had been wiped, and it had not'),W('amabel','charity','jory','Amabel lent Jory a cask and forgot to ask for it'),
  W('harbormaster','help','ferryman','Vandri held the rope while Ostrem bailed'),W('ferryman','charity','harbormaster','Ostrem left a fish on the harbor master\'s step'),
  W('trader','kind','dorit','Ikka brought Dorit a pinch of spice from home'),W('farmer','charity','laborer','Gadrian gave Hesten the bruised ordus to take home'),
  W('laborer','help','dask','Hesten put a shoulder to Dask\'s stuck wheel'),W('fan','rude','borrick','Brilla told Borrick he never could have won that bout'),
  W('foodseller','charity','mika','Savira handed Mika the broken dumplings'),W('fruitseller','kind','wenna','Nimmet swapped Wenna a ripe gobum for a posy'),
  W('priest','help','nan','Eloyra carried water to Nan\'s back door'),W('scholar','lie','ilvan','Tegason told Ilvan the slate would be paid on the eighth day'),
  W('sercie','kind','scholar','Freyan let Tegason take back a move at stones'),W('priest','charity','tolo','Eloyra gave Tolo a heel of bread and a button'),
  W('wenna','charity','quill','Wenna brought Mother Quill the flowers that would not sell'),W('wenna','kind','anso','Wenna left a flower on the bakery step'),
];

/* ---------- the book ---------- */
const SQUARE=45;
// everybody who stands somewhere, in the plan's own order
function spots(P){
  const stall=[],keep=[],out=[],guard=[],royal=[],play=[],named=[],kin=[];
  for(const list of P.props||[])for(const p of list||[]){
    if(p.kind==='stall'){stall.push(p);continue}
    if(p.kind!=='spot')continue;
    if(p.kin)kin.push(p);else if(p.named)named.push(p);else if(p.act==='keep'){if(!p.who)(P.storeAt?.(p.x,p.z)?.village?out:keep).push(p)}else if(p.act==='royal')royal.push(p);else if(p.act==='play')play.push(p);
    else if(p.act==='guard'||p.who==='guard')guard.push(p);
  }
  return {stall,keep,out,guard,royal,play,named,kin};
}
const nearest=(list,o,ok)=>{let best=null,bd=Infinity;for(const q of list){if(ok&&!ok(q))continue;const d=d2(q,o);if(d<bd){bd=d;best=q}}return best};
const byPlace=(a,b)=>a.x-b.x||a.z-b.z;
const districtOf=(P,x,z)=>P.districtAt?.(x,z)||'common';
// what a store's sign calls it, when it has a name of its own
const storeName=s=>s.sign?.startsWith('t')?TAVERNS[+s.sign.slice(1)]?.[0]:s.sign?.startsWith('f.')?SHOPS[s.trade]?.[1]:undefined;
const factionFor=(kind,district,trade,tavern)=>{
  if(tavern)return district==='slum'?'low':'taverns';
  if(district==='village')return trade==='fish'||trade==='rope'?'harbor':'market';
  if(district==='harbor'||district==='shipyard')return 'harbor';
  if(district==='slum'||district==='south')return 'low';
  if(district==='college')return 'college';
  if(district==='noble'||district==='villa')return 'noble';
  if(trade==='smith'||trade==='armor'||district==='smith')return 'smiths';
  return 'market';
};

export function cityBook(P){
  const S=spots(P),people={},at={},ties=[];
  const posts=(P.places||[]).filter(p=>p.id==='townmark'&&p.mark==='guardhouse');
  const square=(P.places||[]).find(p=>p.id==='square')||posts[0]||{x:0,z:0};
  const palace=(P.places||[]).find(p=>p.id==='palace')||square;

  /* the places to be filled: {id (life id), x, z, kind, district, trade?, store?, tavern?, hours?} */
  const seats=[];
  const keeper=(p,s)=>{const tavern=s.kind==='tavern';return {life:idAt(p),x:p.x,z:p.z,kind:'keeper',district:s.district,trade:s.trade,store:storeName(s),tavern,family:!!s.sign?.startsWith('f.'),hours:'day and night'}};
  for(const p of S.keep){
    const s=P.storeAt?.(p.x,p.z);
    if(s){seats.push(keeper(p,s));continue}
    const stall=nearest(S.stall,p),m=nearest(P.markets||[],p),trade=stall&&d2(stall,p)<9?stall.trade:m?.trade||'food';
    seats.push({life:idAt(p),x:p.x,z:p.z,kind:'stall',district:districtOf(P,p.x,p.z),trade,hours:'by day'});
  }
  for(const p of S.named)seats.push({life:idAt(p),x:p.x,z:p.z,kind:SEAT_KINDS[p.who]?p.who:'worker',seat:p.seat||'',district:districtOf(P,p.x,p.z),hours:'by day'});
  for(const p of S.guard)seats.push({life:idAt(p),x:p.x,z:p.z,kind:'guard',district:districtOf(P,p.x,p.z)});
  for(const p of S.royal)seats.push({life:idAt(p),x:p.x,z:p.z,kind:'royal',district:'palace'});
  (P.beats||[]).forEach((b,n)=>{for(const k of [0,1]){const x=b.pts[0],z=b.pts[1];
    seats.push({life:`beat${n}.0.${k}`,x,z,kind:b.kind==='royal'?'royal':'guard',district:b.kind==='royal'?'palace':districtOf(P,x,z),beat:true})}});
  for(const p of S.play)for(let i=0,n=2+(p.seed*5|0)%2;i<n;i++)seats.push({life:idAt(p)+'#'+i,x:p.x,z:p.z,kind:'child',district:districtOf(P,p.x,p.z),hours:'by day'});

  // an islander has several places, one for each part of the day, and is one person at all of them
  const kin=new Map();for(const p of S.kin){const k=p.kin,life=idAt(p)+(p.act==='play'?'#0':'');let c=kin.get(k.id);if(!c){kin.set(k.id,c={life:k.id,lives:[],x:p.x-p.lx+k.home[0],z:p.z-p.lz+k.home[1],kind:k.part==='child'?'child':'worker',district:'isle',kin:k});seats.push(c)}c.lives.push(life)}

  const record=(c,extra)=>({name:'',short:'',role:'',details:[],traits:N(3,3,3,3,3),faction:'market',base:0,x:Math.round(c.x*10)/10,z:Math.round(c.z*10)/10,district:c.district,kind:c.kind,
    ...(c.trade?{trade:c.trade}:{}),...(c.store?{store:c.store}:{}),...(c.hours?{hours:c.hours}:{}),...extra});
  const taken=new Set(),bind=(id,c,h)=>{
    taken.add(c);if(c.lives)for(const l of c.lives)at[l]=id;else if(c.life)at[c.life]=id;
    const faction=h.faction||SEAT_KINDS[c.kind]?.faction||(c.kind==='guard'?'guard':c.kind==='royal'?'royal':c.kind==='child'?'kids':c.kind==='carter'?'market':c.kind==='stall'?(c.district==='slum'?'low':c.district==='harbor'?'harbor':'market'):factionFor(c.kind,c.district,c.trade,c.tavern));
    people[id]=record(c,{...(h.work&&{work:h.work}),...(c.kin&&{isle:c.kin.isle}),name:h.name,short:h.short,role:h.role,details:h.details.slice(),traits:{...h.traits},faction,base:h.base});
  };
  const free=(kind,ok)=>seats.filter(c=>c.kind===kind&&!c.kin&&!taken.has(c)&&!c.beat&&(!ok||ok(c))).sort(byPlace);

  /* the hand-written first, in their own order; one the plan has no place for is left out */
  const cloth=(P.markets||[]).find(m=>m.trade==='cloth')||square,food=(P.markets||[]).find(m=>m.trade==='food')||square;
  for(const h of HAND){
    const s=h.spot;let c=null;
    if(s.child!==undefined)c={x:cloth.x+(s.child?1.5:-1.5),z:cloth.z,kind:'child',district:'market',hours:'by day'};
    else if(s.carter)c={x:food.x,z:food.z,kind:'carter',district:food.district||districtOf(P,food.x,food.z),hours:'by day'};
    else if(s.captain)c=nearest(free('guard'),square);
    else if(s.royal)c=nearest(free('royal'),palace);
    else if(s.post!==undefined){const g=posts[s.post];if(g)c=nearest(free('guard'),g,q=>d2(q,g)<900)}
    else if(s.tavern){const all=free('keeper',q=>q.tavern);c=all.find(q=>q.district===s.tavern)||all[0]}
    else if(s.store){const all=free('keeper',q=>!q.tavern&&q.trade===s.store);c=all.find(q=>q.family)||all[0]}
    else if(s.stall){const all=free('stall');c=all.find(q=>q.trade===s.stall)||all[0]}
    else if(s.seat)c=seats.find(q=>q.seat===s.seat&&!taken.has(q));
    if(c)bind(h.id,c,h);
  }

  /* everybody else, made from the id of their spot */
  const names=new Set(Object.values(people).map(p=>p.name)),shorts=new Set(Object.values(people).map(p=>p.short));
  const banned=new Set(BANNED_NAMES);
  // many share a Holy Name, only never two within a short walk of each other; every other first name is one person's own
  const holy=new Map(HOLY_NAMES.map(n=>[n,Object.values(people).filter(p=>p.short===n)]));
  const fresh=(R,surname,c)=>{
    const blessed=R()<0.36;
    for(let i=0;i<60;i++){
      const isHoly=blessed&&i<12,first=isHoly?pick(R,HOLY_NAMES):pick(R,c.kin?FIRST_ISLE:FIRST_A)+pick(R,FIRST_B);
      if(banned.has(first.toLowerCase())||(isHoly?holy.get(first).some(q=>d2(q,c)<3600):shorts.has(first)))continue;
      const roll=R(),name=first+' '+(surname||lastName((roll*(1+i*0.37))%1,c));
      if(names.has(name))continue;
      names.add(name);if(isHoly)holy.get(first).push(c);else shorts.add(first);
      return [name,first];
    }
    let n=2,first=pick(R,FIRST_A)+pick(R,FIRST_B);while(names.has(first+' '+n))n++;names.add(first+' '+n);return [first+' '+n,first];
  };
  // details already told close by, so neighbors don't say the same thing
  const CELL=28,told=new Map(),key=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
  const used=(c,line)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(told.get(key(c.x+i*CELL,c.z+j*CELL))?.has(line))return true;return false};
  const say=(c,line)=>{const k=key(c.x,c.z);(told.get(k)||told.set(k,new Set()).get(k)).add(line)};
  const detail=(c,R,pool,spare)=>{
    for(const list of spare?[pool,spare]:[pool]){const o=(R()*list.length)|0;for(let i=0;i<list.length;i++){const line=list[(o+i)%list.length];if(!used(c,line)){say(c,line);return line}}}
    return pick(R,pool);
  };

  const houses=new Map();   // family -> {surname, members by part}
  const kinsman=(c,id,R)=>{
    const {family,part,isle,baby}=c.kin,K=KIN[part];let H=houses.get(family);if(!H)houses.set(family,H={surname:pick(diceFor('house:'+family),SURNAMES),ids:[],x:c.x,z:c.z,isle});
    const [name,short]=fresh(R,H.surname,c),n=(R()*K.role.length)|0,details=[detail(c,R,K.pool)];if(baby&&part!=='elder')details.push('{n} has a baby at home and has not slept through since.');else if(R()<0.6){const more=detail(c,R,K.pool);if(more!==details[0])details.push(more)}
    H.ids.push(id);
    bind(id,c,{name,short,role:K.role[n]+' on '+isle,work:K.work?.[n],details:details.map(d=>d.replaceAll('{n}',short)),faction:part==='child'?'kids':'harbor',base:Math.round(2+R()*20),
      traits:N(2+((R()+R())*2|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),2+((R()+R())*2|0))});
  };
  // the village's keepers come after everybody of the city's, so that nobody there is called something else for it (nor is any of them one of the hand-written)
  for(const p of S.out)seats.push(keeper(p,P.storeAt(p.x,p.z)));
  for(const c of seats){
    if(taken.has(c))continue;
    const id=c.life,R=diceFor(id);if(c.kin){kinsman(c,id,R);continue}
    let name,short,role,pools,base=Math.round(-10+R()*35);
    const traits=N(1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0));
    const where=WHERE[c.district]||WHERE.common;
    const family=c.kind==='keeper'&&c.family;
    if(family&&OWN_NAME[c.trade]&&!names.has(OWN_NAME[c.trade])){name=short=OWN_NAME[c.trade];names.add(name)}
    else [name,short]=fresh(R,family?FAMILY[c.trade]:'',c);
    const seat=SEAT_KINDS[c.kind];
    if(seat){role=seat.role+' '+where;pools=[seat.pool,seat.pool]}
    else if(c.kind==='guard'){role=pick(R,GUARD_ROLE);pools=[GUARD_WORDS,GUARD_WORDS]}
    else if(c.kind==='royal'){role='a guard of the King\'s Guard';pools=[ROYAL_WORDS,ROYAL_WORDS]}
    else if(c.kind==='child'){role=pick(R,CHILD_ROLE)+' '+where;pools=[CHILD_WORDS,CHILD_WORDS]}
    else if(c.tavern){role='a tavern keeper '+where;pools=[BY_TRADE.tavern,BY_DISTRICT[c.district]||BY_DISTRICT.common];traits.talk=Math.max(3,traits.talk)}
    else{role=(TRADE_WORD[c.trade]||'a trader')+(c.kind==='stall'?' with a stall ':' ')+where;pools=[BY_TRADE[c.trade]||BY_TRADE.food,BY_DISTRICT[c.district]||BY_DISTRICT.common]}
    const spare=c.kind==='keeper'||c.kind==='stall'?ANYONE:null;
    const details=[detail(c,R,pools[0],spare)];if(R()<0.7){const more=detail(c,R,pools[1],spare);if(more!==details[0])details.push(more)}
    bind(id,c,{name,short,role,details:details.map(d=>d.replaceAll('{n}',short)),traits,base});
  }

  /* ---------- the web ---------- */
  const tied=new Set(),pair=(a,b)=>a<b?a+'|'+b:b+'|'+a;
  const tie=(a,b,label,back,strength,note)=>{
    if(!a||!b||a===b||!people[a]||!people[b]||tied.has(pair(a,b)))return;
    tied.add(pair(a,b));ties.push({a,b,label,back:back||label,strength,...(note?{note}:{})});
  };
  for(const t of HAND_TIES)tie(t.a,t.b,t.label,t.back,t.strength,t.note);
  const ids=Object.keys(people),of=f=>ids.filter(id=>f(people[id]));
  const keepers=of(p=>p.kind==='keeper'||p.kind==='stall'),guards=of(p=>p.kind==='guard');
  // the n of a list nearest somebody: the list sorted west to east once, then looked through outward from them
  const sorted=new Map();
  const near=(id,list,n,ok)=>{
    let L=sorted.get(list);
    if(!L)sorted.set(list,L=list.map((q,i)=>[q,people[q].x,people[q].z,i]).sort((a,b)=>a[1]-b[1]||a[3]-b[3]));
    const {x,z}=people[id],best=[];let lo=0,hi=L.length;while(lo<hi){const m=(lo+hi)>>1;if(L[m][1]<x)lo=m+1;else hi=m}
    let i=lo-1,j=lo;
    while(i>=0||j<L.length){
      const e=j>=L.length||(i>=0&&x-L[i][1]<=L[j][1]-x)?L[i--]:L[j++],dx=e[1]-x,full=best.length===n;
      if(full&&dx*dx>best[n-1][1])break;
      if(e[0]===id||(ok&&!ok(e[0])))continue;
      const d=dx*dx+(e[2]-z)**2,far=full?best[n-1]:null;
      if(far&&(d>far[1]||(d===far[1]&&e[3]>far[2])))continue;
      if(full)best.pop();
      let k=best.length;while(k&&(best[k-1][1]>d||(best[k-1][1]===d&&best[k-1][2]>e[3])))k--;
      best.splice(k,0,[e[0],d,e[3]]);
    }
    return best.map(b=>b[0]);
  };
  const NEIGHBOR=[['works a few doors from'],['swaps news with'],['minds the counter for','leaves the counter with'],['borrows change from','lends change to'],['shares the noon meal with'],['sweeps the step beside','has a step swept by'],['grumbles about the weather with']];
  const PUB=[['pours for','drinks at the house of'],['keeps a slate for','owes a slate to'],['hears the troubles of','takes troubles to'],['plays dice with']];
  for(const id of keepers){const R=diceFor('tie:'+id);
    for(const q of near(id,keepers,2)){const [l,b]=pick(R,NEIGHBOR);tie(id,q,l,b,1+((R()*2)|0))}}
  for(const id of keepers.filter(id=>people[id].kind==='keeper'&&people[id].role.includes('tavern'))){const R=diceFor('pub:'+id);
    for(const q of near(id,keepers,4)){const [l,b]=pick(R,PUB);tie(id,q,l,b,2)}
    if(people[id].district!=='village')for(const q of near(id,guards,1))tie(id,q,'slips a warm cup to','gets a warm cup from',2)}
  // suppliers, across the quarters
  const SUPPLY=[['fish','fish','buys the morning catch from','sells the morning catch to'],['cloth','cloth','buys bolts from','sells bolts to'],['rope','rope','gets coil from','sends coil to'],
    ['flowers','flowers','gets stems from','sends stems to'],['books','books','trades old volumes with'],['armor','smith','gets rivets from','forges rivets for']];
  for(const [shop,from,label,back] of SUPPLY){
    const sellers=of(p=>p.trade===from&&(from==='smith'?p.kind==='keeper':p.kind==='stall'));
    for(const id of of(p=>p.kind==='keeper'&&p.trade===shop&&!(p.district==='village'&&shop==='fish')))for(const q of near(id,sellers,1))tie(id,q,label,back,2);
  }
  // a few families: now and then two who live within a walk of each other
  for(const id of keepers){const R=diceFor('kin:'+id);if(R()<0.07){const [q]=near(id,keepers,1,q=>d2(people[q],people[id])>2500);tie(id,q,'is a cousin of','',3)}}
  const sergeants=['post0','post1','post2','post3','post4'].filter(id=>people[id]);
  for(const id of guards)if(!sergeants.includes(id)&&id!=='captain')for(const q of near(id,sergeants,1))tie(id,q,'takes orders from','gives the rounds to',3);
  for(const id of sergeants)tie(id,'captain','reports to','has the reports of',3);
  tie('captain','royalcaptain','compares notes with','',2);
  for(const id of of(p=>p.kind==='royal'))tie(id,'royalcaptain','stands watch for','sets the watch of',3);
  // island families: who is whose, and the house next door
  {const part=(H,k)=>H.ids.filter(id=>partOf(id)===k),parts=new Map(seats.filter(c=>c.kin).map(c=>[c.life,c.kin.part])),partOf=id=>parts.get(id),all=[...houses.values()];
    for(const [i,H] of all.entries()){const [m]=part(H,'mother'),[f]=part(H,'father'),[e]=part(H,'elder'),kids=part(H,'child');tie(m,f,'is married to','',3);tie(e,m,'is a parent of','is a child of',3);
      for(const k of kids){for(const p of [m,f])tie(p,k,'is a parent of','is a child of',3);tie(e,k,'tells stories to','hears stories from',3)}tie(kids[0],kids[1],'shares a sleeping mat with','',3);
      const next=all.slice(i+1).filter(o=>o.isle===H.isle).sort((a,b)=>d2(a,H)-d2(b,H))[0];if(next){const R=diceFor('next:'+i),[l,b]=pick(R,ISLE_TIES);tie(m,next.ids.at(-1-part(next,'child').length),l,b,2);tie(kids[0],part(next,'child')[0],'plays with','',2)}}}
  const children=of(p=>p.kind==='child'&&p.district!=='isle'),bakers=of(p=>p.trade==='baker');
  for(const id of children){
    for(const q of near(id,children,2))tie(id,q,'plays with','',2);
    for(const q of near(id,bakers,1))tie(id,q,'begs crusts from','saves crusts for',1);
  }
  // the other priests, scholars and sercies know the hand-written one of their kind, and whoever is about
  const grown=of(p=>p.kind!=='child');
  for(const id of of(p=>SEAT_KINDS[p.kind])){
    const k=people[id].kind;if(id===k)continue;
    tie(id,k,SEAT_KINDS[k].tie[0],'',2);
    for(const q of near(id,grown,2))tie(id,q,'stops to chat with','',1);
  }
  join(people,ties,tie);
  // whose counter or stall is on a market square: they hear the crier
  for(const p of Object.values(people))if(p.kind==='stall'||p.kind==='keeper'&&(P.markets||[]).some(m=>d2(m,p)<SQUARE*SQUARE))p.square=true;

  const byId=a=>a.filter(h=>people[h.by]&&people[h.to]);
  return {people,ties,factions:CITY_FACTIONS,habits:byId(HABITS),
    rumors:RUMORS.map(r=>({...r,who:r.who.filter(id=>people[id])})).filter(r=>r.who.length),
    at,posts:{guard:posts.slice(0,5).map((p,i)=>({x:p.x,z:p.z,yaw:p.yaw,captain:'post'+i}))}};
}
// any part of the web left on its own is tied to the nearest person of the main part
function join(people,ties,tie){
  const ids=Object.keys(people);
  for(let guard=0;guard<40;guard++){
    const up=new Map(ids.map(id=>[id,id])),root=a=>{while(up.get(a)!==a){up.set(a,up.get(up.get(a)));a=up.get(a)}return a};
    for(const t of ties)up.set(root(t.a),root(t.b));
    const groups=new Map();for(const id of ids){const r=root(id);(groups.get(r)||groups.set(r,[]).get(r)).push(id)}
    if(groups.size<2)return;
    const [main,...rest]=[...groups.values()].sort((a,b)=>b.length-a.length);
    for(const g of rest){
      let best=null,bd=Infinity;for(const a of g)for(const b of main){const d=d2(people[a],people[b]);if(d<bd){bd=d;best=[a,b]}}
      if(best)tie(best[0],best[1],'trades news with','',2);
    }
  }
}

/* ---------- reading the book ---------- */
const listed=(v,x)=>v===undefined||v===null?false:typeof v==='string'?v===x:v instanceof Set?v.has(x):Array.isArray(v)&&v.includes(x);
// the person nearest a spot: [id, distance], or null. faction and kind: one or a list; not: an id or a list of ids to pass over
export function nearestPerson(book,x,z,{faction,kind,not}={}){
  let best=null,bd=Infinity;
  for(const [id,p] of Object.entries(book?.people||{})){
    if(faction&&!listed(faction,p.faction))continue;
    if(kind&&!listed(kind,p.kind))continue;
    if(listed(not,id))continue;
    const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=id}
  }
  return best===null?null:[best,Math.sqrt(bd)];
}

// somebody already met keeps the name they gave, even when the book has since been rewritten. saved: savedBook()'s input
export function keepNames(book,saved,met){
  const old=savedBook(saved).people,taken=new Set(Object.values(book.people).map(p=>p.name));
  // (a first name nobody here could have is from a book older than these names, and is let go)
  const ours=f=>HOLY_NAMES.includes(f)||[...FIRST_A,...FIRST_ISLE].some(a=>f.startsWith(a)&&FIRST_B.includes(f.slice(a.length)));
  for(const [id,p] of Object.entries(old)){const now=own(book.people,id)?book.people[id]:null;if(!now||now.name===p.name||taken.has(p.name)||met&&!(met[id]>0))continue;
    if(now.short!==p.short){if(!ours(p.short))continue;now.short=p.short;now.details=p.details}
    now.born??=now.name;taken.delete(now.name);taken.add(now.name=p.name)}
  return book;
}

/* ---------- the copy in the save ---------- */
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const str=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const num=(v,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
// somebody else has the place of one who died (../street/crime.js): the same id, kind, trade and home, so whatever goes by the id goes on. A pure
// function of the id and how many have gone before. born: what the city's own book called the first of them
export function heir(book,id,n){
  const p=book?.people?.[id];if(!p||!(n>0))return null;
  p.born??=p.name;
  const named=k=>{
    const R=diceFor('heir:'+id+':'+k),banned=new Set(BANNED_NAMES),kin=p.isle?p.born.split(' ').at(-1):'';
    for(let i=0;;i++){const first=R()<0.3?pick(R,HOLY_NAMES):pick(R,p.isle?FIRST_ISLE:FIRST_A)+pick(R,FIRST_B),name=first+' '+(kin||pick(R,SURNAMES));
      if(i>40||!banned.has(first.toLowerCase())&&name!==p.born)return [name,first,R]}
  };
  const old=n>1?named(n-1)[0]:p.born,[name,short,R]=named(n);
  p.name=name;p.short=short;p.heir=n;delete p.about;delete p.sheet;
  p.details=[short+' took over here after '+old+'.',pick(R,BY_DISTRICT[p.district]||ANYONE).replaceAll('{n}',short)];
  p.traits=N(1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0),1+((R()+R())*2.5|0));p.base=Math.round(-10+R()*35);
  // nothing said of the one before goes with the place
  for(const t of book.ties||[])if(t.a===id||t.b===id){delete t.note;t.plain=true}
  if(book.habits)for(let i=book.habits.length-1;i>=0;i--)if(book.habits[i].by===id||book.habits[i].to===id)book.habits.splice(i,1);
  return {old,name};
}

export const SAVE_PEOPLE=400;
export function saveBook(book,G){
  const P=book?.people||{},met=Object.keys(obj(G?.met)?G.met:{}).filter(id=>own(P,id)&&G.met[id]>0),keep=new Set(met.slice(-SAVE_PEOPLE));
  const ties=book?.ties||[],first=new Set(keep);
  for(const t of ties){if(keep.size>=SAVE_PEOPLE)break;if(first.has(t.a)&&own(P,t.b))keep.add(t.b);if(first.has(t.b)&&own(P,t.a))keep.add(t.a)}
  return {v:1,people:Object.fromEntries([...keep].map(id=>[id,P[id]])),ties:ties.filter(t=>keep.has(t.a)&&keep.has(t.b))};
}
export function savedBook(saved){
  const people={},src=obj(saved)&&obj(saved.people)?saved.people:{};
  for(const [id,p] of Object.entries(src).slice(0,SAVE_PEOPLE*2)){
    if(!obj(p)||id==='__proto__'||!str(p.name,40))continue;
    const t=obj(p.traits)?p.traits:{},clampT=v=>Math.max(1,Math.min(5,Math.round(num(v,3))));
    people[id]={name:str(p.name,40),short:str(p.short,40)||str(p.name,40),role:str(p.role,80),details:(Array.isArray(p.details)?p.details:[]).slice(0,6).map(d=>str(d,160)).filter(Boolean),
      traits:N(clampT(t.talk),clampT(t.tight),clampT(t.memory),clampT(t.wits),clampT(t.charm)),faction:typeof p.faction==='string'&&own(CITY_FACTIONS,p.faction)?p.faction:'market',
      base:Math.max(-100,Math.min(100,num(p.base))),x:num(p.x),z:num(p.z),district:str(p.district,20),kind:KINDS.includes(p.kind)?p.kind:'keeper',
      ...(str(p.trade,20)?{trade:str(p.trade,20)}:{}),...(str(p.store,60)?{store:str(p.store,60)}:{}),...(str(p.hours,30)?{hours:str(p.hours,30)}:{})};
  }
  const ties=(obj(saved)&&Array.isArray(saved.ties)?saved.ties:[]).filter(t=>obj(t)&&typeof t.a==='string'&&typeof t.b==='string'&&own(people,t.a)&&own(people,t.b))
    .map(t=>({a:t.a,b:t.b,label:str(t.label,60)||'knows',back:str(t.back,60)||str(t.label,60)||'knows',strength:Math.max(1,Math.min(3,num(t.strength,1)|0)),...(str(t.note,160)?{note:str(t.note,160)}:{})}));
  return {people,ties,factions:CITY_FACTIONS,habits:[],rumors:[]};
}
