// What the people of Aritor say about their own lives when asked (the EVERYDAY categories of src/conversation.js), in the first person.
// The model is given them as facts, and with no AI they are the answer. Who gets which is picked by ./talk.js. Pure data.
const L=s=>s.split('|');

export const EVERYDAY_PLAIN={
  food:L('A ripe gobum, eaten over the sink so the juice has somewhere to go.|Lake fish fried in a flat pan, with plenty of salt.|Flat bread from the market while it is still too hot to hold.|A thick bean stew that has sat on the fire all afternoon.|Sweet buns. I buy two and tell myself one is for later.|Pickled greens with everything. My neighbors think I overdo it.|Soup from the tavern on the corner, when I cannot face cooking.|Stewed gobum with a spoon of something sour. It is better than it sounds.'),
  fear:L('The eclipse, a little. I know it passes. I still shut the door.|A bruskav that has decided it is not stopping.|Deep water. I like the lake from the shore.|Losing a week of takings. I check the knot on the cloth twice.|The stairs by the cliff on a windy day.|A lamp burning in an empty room. Fire frightens me more than the dark.'),
  home:L('A couple of rooms with shutters that bang when the lake wind gets up.|Up an outside stair. Nobody visits who is not serious about it.|A narrow house with one good window, and I sit by it.|Close enough to hear the bell towers, which is very close at dawn.|Somewhere with a stool by the door. That is where you will find me after closing.|Small and warm. There is a pot on the step where something green keeps trying.|Two rooms and a run of nimroot along the ceiling. My grandmother planted the seed, and it still fills the jug.'),
  family:L('We are spread across the city. It takes an occasion to get us all in one room.|A sister in another quarter who says she will visit, and says it very well.|Loud people. You could find our door by ear.|My mother taught me to count change before I could read.|There are cousins. There are always more cousins than I remember.|I have who I have, and the neighbors make up the rest.'),
  work:L('I am up before the lamps are down, and there is always one more thing.|It is honest work. My feet would tell you it is too much of it.|Good days and slow days. The slow ones are longer.|Mostly I answer the same three questions and smile each time.|I like it best first thing, before the crowd finds us.|Fetching, mending, counting. Then somebody wants a bargain and I count again.'),
  rest:L('I sit where I can see the lake and do nothing on purpose.|Dice for dried beans at the tavern. I am not lucky.|A slow walk after closing, the long way home.|I listen to whoever is playing outside the tavern and pretend I know the tune.|A nap with a cloth over my eyes. Midday here is bright.|On a rest day I go and look at things in markets I cannot afford.'),
  weather:L('The wind off the lake is the best part of the day.|Midday cooks the paving. I keep to the shady side.|I always know an eclipse is near when the lamplighter comes round with the pole.|A long sunset like we get here, I never tire of.|Mist off the water in the cool hours. Everything goes soft.|Windy days are hard on awnings, and on my temper.'),
  dreams:L('A little boat, and a day with nowhere to take it.|A bigger counter and someone else standing behind it.|To go all the way round the ring road once without an errand.|New boots. You may laugh, but I have been saving.|A house with a yard and a gobum tree in it.|One full market day where everybody pays the first price I say.'),
  dislikes:L('People who squeeze the fruit and then walk off.|Carts that stop right in the middle of the way.|A padayipm that looks at me while it takes my crust.|Haggling before I have had anything to drink.|The squeak of a wheel nobody will grease.|Being told tomorrow will be quieter. It never is.'),
  friends:L('The neighbors, mostly. We watch each other\'s doors.|There is a tavern keeper who knows my cup. That counts for a lot.|A few. We share the noon meal and argue about soup.|I know half the street by their footsteps.|One old friend I see every market day and never anywhere else.|The one next door. We borrow things and forget whose they were.'),
  past:L('I came up through the same streets. Ran errands before I had shoes worth the name.|I tried another trade once. It did not care for me.|As a child I was forever down at the shore chasing tidewalkers.|I learned from someone older who never once said well done, and I miss them.|I counted carts from a doorstep and thought that was a fine way to live.|I nearly went to work on the boats. My stomach decided otherwise.'),
  howareyou:L('Well enough. The takings are in the cloth and my feet are still attached.|Tired in the good way. It was a busy one.|Not bad. The wind is off the water and I cannot complain.|Better for a sit and a drink, when I get them.|I am all right. Somebody paid an old debt today and I am still surprised.|Middling. Ask me again after supper.'),
  likes:L('The first smell of bread in the street.|Lamps coming up one after another at dusk.|The bell towers, when they are not right over my head.|A customer who says thank you and means it.|Gobum season, when the whole market smells sweet.|The hour after closing, when the paving is still warm.'),
};
export const EVERYDAY_CHILD={
  food:L('Sweet buns! And crusts, if the baker is not looking.|Gobum. You get sticky all up your arms.|Not greens. I hide the greens.|Fried bread with the salt still on it.'),
  fear:L('The eclipse. I am not scared. I just hold on to the door.|Bruskav feet. They are very big.|Washing day.|Walking past the dark doorway at the end of our lane.'),
  home:L('Up the stairs, past the washing. You have to duck.|A house with a loud door. Everybody knows when I come in late.|Near the fountain. Only I am not allowed in the fountain.|Our place has one window that is mine.'),
  family:L('My mam calls my whole name when it is bad.|There are a lot of us and one good blanket.|My grown-ups say I talk too much. They talk more.|I have a cousin who cheats at marbles.'),
  work:L('I run errands. One for a coin and one for nothing.|My job is finding the ball.|I am learning letters. The curly ones are the worst.|I carry things, and then I am allowed to go.'),
  rest:L('Ball! And marbles when somebody has stolen the ball.|I draw boats on walls with charcoal.|Racing. I am the fastest and you can ask me.|I watch the lamplighter lift the shades with the long pole.'),
  weather:L('I like when it is windy and the awnings flap.|Midday is too hot for running. I run anyway.|At the eclipse everybody goes inside and the grown-ups whisper.|I like the mist. You can hide in it.'),
  dreams:L('A lantern of my own, with a shade I can pull.|To ride up on a bruskav and not get told off.|To go on a boat all the way past the harbor.|A real ball that does not go flat.'),
  dislikes:L('Being told to come in when it is still a good game.|Padayipms that take the crust right out of your hand.|Having my face washed by somebody else.|Big ones who take the ball.'),
  friends:L('The others from the square. We have a sign and you do not know it.|Anybody who will go in goal.|My best friend this week is the one with marbles.|The baker, a bit. The baker saves me ends.'),
  past:L('When I was little I could not even reach the latch.|I got lost in the market once. I was not crying, it was the onions.|Before, I was the smallest. Now somebody else is.|I used to think the bell towers talked to each other.'),
  howareyou:L('Good! I found a smooth stone.|Fine. I am not in trouble yet.|My knee has a scab. Do you want to see?|Bored. Are you bored too?'),
  likes:L('When the lamps go on and nobody has called me in.|Gobum day, when carts drop one.|Splashing at the shore where the tidewalkers are.|Winning. Winning is best.'),
};
export const EVERYDAY_GUARD={
  food:L('Whatever is hot when the watch ends. Usually stew.|Dried fruit in the pouch. It lasts a round.|Flat bread from the market, eaten standing, like most things.|A gobum on the night watch. It keeps me awake.'),
  fear:L('A crowd that goes quiet all at once.|A loose cart on a steep street. I have seen one.|Falling asleep on my feet where the sergeant can see.|Eclipse duty. People do foolish things in the dark.'),
  home:L('A bunk near the guardhouse when I am on, a small room when I am not.|Far enough from my post that nobody knocks about a lost goose.|A plain room. There is a chair and a hook for the cloak, and I want for nothing else.|Up a stair I resent after a long round.'),
  family:L('They worry about the night watch. I tell them it is mostly lamps.|I send word home every few days, or they come looking.|The guardhouse is a sort of family. The snoring sort.|Good people. They still think I will take up a quieter trade.'),
  work:L('Stand, walk the round, stand again. It is the quarrels that fill the day.|Mostly I give directions and break up arguments about awnings.|Keeping the peace. The peace does not always want keeping.|Long hours. I like it when nothing happens, and I am good at it.'),
  rest:L('Boots off, feet up. That is the whole plan.|A game of stones, if somebody patient will play.|I sleep when the town is loudest. A skill, that.|A warm cup somewhere nobody calls me by rank.'),
  weather:L('Midday in this kit is a punishment.|The lake wind goes straight through the tabard at night.|An eclipse means shades down, doors shut and extra rounds.|A mild sunset is the best watch there is.'),
  dreams:L('A post with a seat.|A whole round where nobody asks me to settle anything.|One day I would like to train the recruits and do the shouting.|Boots that fit. I am not a greedy person.'),
  dislikes:L('People who run when they have done nothing. Then I have to run.|Climbing after anybody.|Being asked the way while I am plainly busy.|Carters who leave the cart and the bruskav across the lane.'),
  friends:L('Whoever shares my watch had better be.|A tavern keeper who keeps the kettle on for us.|The others on the round. You learn each other\'s coughs.|I am friendly with most. It makes the job easier.'),
  past:L('I hauled sacks before this. The pay was worse and the sacks did not argue.|I was the child who broke up the fights, or started them. Accounts differ.|I joined young. Somebody said the boots were good.|I grew up on these streets, so I know which alleys go nowhere.'),
  howareyou:L('Quiet watch so far. Do not spoil it.|Sore feet. Otherwise sound.|Well enough, thank you. Not many ask.|Ready for the end of the round.'),
  likes:L('A quiet street with the lamps lit.|When a lost child gets found and it is me that found them.|The bell that ends the watch.|Dawn, before the carts start.'),
};
// what somebody at a counter says about their own work, ahead of the general lines
export const TRADE_WORK={
  baker:'I bake. The ovens are lit before the lamps are down and I smell of bread all day.',
  butcher:'I cut meat and scrub the block. More scrubbing than you would think.',
  fish:'I sell the catch. It has to go while it is fresh, so I shout.',
  cloth:'I sell cloth. Measuring, folding, and telling people the color suits them.',
  potter:'I throw pots and jars. The wheel is the easy part, the carrying is not.',
  books:'I stitch and bind books. Slow work, and I like it slow.',
  smith:'Hinges, nails, wheel irons. If it is bent, somebody brings it to me.',
  lanterns:'I make and mend lanterns. A shade that sticks at an eclipse is no good to anybody.',
  apothecary:'Remedies. Dried leaf, bitter tea, and telling people to rest.',
  wine:'I keep a cellar and sell from it. Barrels need turning and buyers need patience.',
  jewels:'Rings and clasps. Fine work, close to the lamp.',
  armor:'Plates and straps. I mend more old ones than I sell new.',
  rope:'I lay rope. A lot of walking backward.',
  secondhand:'I buy old things and sell them to people who did not know they wanted them.',
  flowers:'I sell flowers. They wilt while you watch, so I talk fast.',
  barber:'I cut hair and trim beards. Sit a while and you will hear the whole street.',
  veg:'Gobum, roots and greens. I am at the carts before dawn choosing.',
  arms:'Blades and staffs. I spend the day oiling them and saying do not swing that in here.',
  tools:'Saws, awls, hammers. I rehandle the old ones when it is slow.',
  food:'Hot food from the stall. If you can smell it, I am doing it right.',
  tavern:'I keep the house. Pouring, stirring, and hearing everybody\'s troubles twice.',
};
// the same for those with a seat of their own, by kind (priest, scholar, sercie) or by id (the hand-written workers)
// the farm islands' own (isle-homes.js)
export const EVERYDAY_ISLE={
  food:L('Fish, beans, and an egg if the hens are in the mood.|Jecooth over the coals, with the skin left on.|Ordus porridge. It is purple. You get used to it.|Flat bread from the hearth, and we all burn our fingers on it.'),
  fear:L('A long storm out of the east. The whole island lifts and settles.|A hole in the mat nobody has marked. I walk the paths every morning.|Fire. We are reed and thatch out here, and the lake is on the wrong side of the floor.|The eclipse, when the children are not home yet. Then they are, and it is only dark.'),
  home:L('One room, one hearth, and everybody in it. You are welcome to look in.|Reed walls and a good roof. When the wind drops you can hear the lake under the floor.|My people wove this island before there was a pier to row to.|We have a door that does not shut. Nobody out here has ever asked for one that does.'),
  family:L('We all sleep under one roof. You learn who talks in the night.|Everybody here is somebody\'s cousin. Mind what you say.|The children belong to the whole island when they are hungry, and to their own house when they are muddy.|Supper is at dusk, round one table. That is the rule, and it is the only one.'),
  work:L('There is the field, the net and the roof, and one of them always wants doing.|We cut, we carry, and the ferry takes the best of it.|You work with the light out here and stop when it does.|The roots need weaving in along the rim, or the lake takes a bite.'),
  rest:L('We sit by the fire when the pots are done, and somebody starts a song.|I put my feet through the rim and let the lake have them.|I watch the lamps come on over in the city. From here it is pretty.|I lie down. The island does the rocking.'),
  weather:L('In a west wind we drift a hand or two, then the roots hold.|You feel the tide in your knees. Up we go, down we go.|Mist sits on us till mid-morning. You find the hens by ear.|After rain the whole island smells of roots.'),
  dreams:L('A new boat, a dry one.|To see the children learn their letters, and then come home again.|A goat. My house says no.|A second window, on the side where the sun goes down.'),
  dislikes:L('People who step off the planks and ask why their boots are wet.|Being called a floater, over on the quay.|Padayipms in the seed beds.|A net put away with the knots still in it.'),
};
export const EVERYDAY_ISLE_CHILD={
  food:L('Fish. Fish again. Then an egg!|I pick the crispy bits off the pot.|Ordus, the purple ones. It makes your tongue purple too. Look!'),
  fear:L('The big holes. I am not scared, I only go round them.|When the island creaks at night. Gran says it is only stretching.|The eclipse. We all sit round the table and hold hands.'),
  home:L('That one, with the hens in front. The brown hen is mine.|We have one room and I know every bit of it.|Under the floor there is roots, and under the roots there is lake!'),
  family:L('We all eat together and I sit by the bread.|My grown-ups say I was born wet.|I share a mat. I get the side with the window.'),
  work:L('I feed the hens and I look for eggs. That is two jobs.|I carry little baskets. The big ones are for bigger.|I am in charge of waving at the ferry.'),
  rest:L('Jumping where it is bouncy!|I lie on the planks and look for fish in the gaps.|Stories, by the fire. I always ask for the one with the two islands.'),
  weather:L('When it is windy we go up and down and it tickles.|In the mist we play at being lost.|Sun is good for swimming. Rain is good for swimming too.'),
  dreams:L('A boat of my own with a red sail.|To ride the ferry all the way round without getting off.|A hen that knows its name.'),
  dislikes:L('Shoes.|Washing. I was in the lake already!|When the ferry goes and nobody waved.'),
};
export const SEAT_WORK={
  priest:'I serve Gado. I say the morning greeting, sit with the sick and sweep the shrine step.',
  scholar:'I study, mostly. I read, I write things down, and I argue about what I wrote.',
  sercie:'I am a sercie. I handle powerstones and help with healing, and it is tiring work.',
  harbormaster:'I am the harbor master. I write every boat into the ledger and settle where it ties up.',
  ferryman:'I run a ferry. I row people across and take coin, fish or a decent song.',
  trader:'I trade. I came over from Sobel with two chests, and now I have five to look after.',
  farmer:'I grow ordus on a floating island out in the bay, and I bring the sacks ashore to sell.',
  laborer:'I row in with the ordus and hire out until dusk. Mostly I carry sacks.',
  fan:'Work? What I care about is the bouts at the Barbitseum. I see them and I argue about them.',
  fruitseller:'I sell fruit from a basket at the Public Square. I stack the gobum and cut tasters.',
};
