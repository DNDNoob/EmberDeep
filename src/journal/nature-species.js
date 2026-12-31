// What the journal's Nature chapter can sketch: the plants and animals the city really places (src/aritor/: life.js, trees.js,
// greenery.js, places.js, the farm islands). src/aritor/nature.js finds them; nature.js in this folder draws them.
//   id     kept in saves: never rename one
//   asset  the catalog model that is sketched (src/assets/index.js), with `opts` for its build
//   note   only what can be seen in the game or is said in its code and docs: no uses, origins or legends
// Order here is the order in the book.
//   view   how it is posed for its sketch: {turn, tilt} in radians, and any other studio setting (foot, plant, fill: how much of
//          the page it takes, dim: under 1 keeps a dark leaf dark)
const plant=(id,name,asset,note,opts,view)=>({id,name,kind:'plant',asset,note,opts,view});
const animal=(id,name,asset,note,opts,view)=>({id,name,kind:'animal',asset,note,opts,view});

export const SPECIES=[
  plant('froughter','Froughter tree','aritor-froughter','Its limbs spread low and are heavy with white and pale blue blossom. Petals lie underneath, and seeds sail up out of the boughs.'),
  plant('broadleaf','Broadleaf tree','aritor-broadleaf','A full, round tree with a thick green crown. It grows all over the city, in the gardens and in stone rings in the markets.'),
  plant('pine','Pine','aritor-pine','Some spread wide on top like a parasol. Others climb in ragged tiers of boughs.'),
  plant('cypress','Cypress','aritor-cypress','Tall, dark and narrow. Near the palace they stand in rows.'),
  plant('olive','Olive tree','aritor-olive','A low tree with a leaning, twisted trunk and a soft gray-green crown. Some are planted in stone.'),
  plant('palm','Palm','aritor-palm','Long fronds at the top of a tall trunk, nuts tucked under them and a skirt of dry leaves.',{seed:3}),
  plant('skideram','Skideram tree','aritor-skideram','A straight reddish trunk with boughs in flat shelves that narrow upward. The ones in the schools’ yards are twisted, under wide, flat crowns.'),
  plant('trestocur','Trestocur tree','aritor-bank-trestocur','Trunks that cross and twist up out of tangled roots, under a heavy crown of leaves. It grows on the floating farm islands, and by the stream.'),
  plant('ordus','Ordus','aritor-ordus','Tall green stalks with big white flowers, and fruit that is green, orange and purple. Farmed out on the floating islands.',{},{turn:0.5,tilt:0.38}),
  plant('tomalt','Tomalt vine','aritor-tomalt-vine','Woody stems creep up the stonework, with leaves standing off them in layers.',{wall:true},{turn:3.5,tilt:0.1}),
  plant('ivy','Ivy','aritor-tomalt-vine','It climbs the front corner of some of the older houses and runs along the side.',{variant:1,corner:true},{turn:2.2,tilt:0.12}),
  plant('hibiscus','Hibiscus','island-hibiscus','A low shrub with wide red flowers.'),
  plant('bougainvillea','Bougainvillea','island-bougain','A shrub thick with magenta bloom, now and then grown against the corner of a house.',{seed:3}),
  plant('fern','Fern','island-fern','Soft, arching fronds, under the trees and along the banks of the stream.',{},{turn:0.4,tilt:0.45}),
  plant('taro','Taro','island-taro','A clump of very broad leaves on long stalks, down by the water.'),
  plant('reeds','Lake reeds','aritor-reeds','Tall stems with brown heads, standing at the water’s edge.',{},{foot:0.56}),
  plant('wildflowers','Wildflowers','island-wild','A scatter of small white daisies with yellow hearts, on thin stems.',{},{turn:0.4,tilt:0.8}),
  plant('bed-daisies','Bed daisies','aritor-bed-daisies','Set close together in the flower beds, in drifts of one color at a time: white, blue, violet, lilac and gold.',{},{turn:0.4,tilt:0.45}),
  plant('flower-spikes','Flower spikes','aritor-flower-spikes','Tall spikes of blossom that stand up among the bed flowers, in the deeper blues and violets.',{},{turn:0.4,tilt:0.25}),
  plant('waterlily','Water lily','aritor-water-lily','Round green pads on the still water of the garden pools, with a white flower here and there.',{},{turn:1.2,tilt:0.6}),
  plant('poplar','Poplar','aritor-poplar','A tall, narrow column of leaves, standing along the roads and by the water.'),
  plant('oak','Oak','aritor-oak','A broad old shade tree: a great trunk, heavy limbs, and a crown in masses.'),
  plant('box','Box','aritor-shrub','A small, round, dark shrub, sometimes clipped into a row along a house.',{kind:'box'},{fill:0.62,tilt:0.3,dim:0.8}),
  plant('rose','Rose bush','aritor-shrub','A leafy bush with blooms scattered over it.',{kind:'rose'}),
  plant('oleander','Oleander','aritor-shrub','Tall stems of narrow leaves with clusters of flowers.',{kind:'oleander'}),
  plant('lavender','Lavender','aritor-shrub','A low gray-green cushion standing full of flower spikes.',{kind:'lavender',plate:true},{tilt:0.25}),
  plant('lilac','Lilac','aritor-shrub','A high, full bush heaped with clusters of blossom.',{kind:'lilac'}),
  plant('juniper','Juniper','aritor-shrub','A dense, dark, prickly cone of a shrub.',{kind:'juniper'}),
  plant('laurel','Laurel','aritor-shrub','A thick, dark evergreen mass, taller than it is wide.',{kind:'laurel'},{dim:0.62}),
  plant('berry','Berry bush','aritor-shrub','A spreading bush dotted with small red berries.',{kind:'berry',plate:true}),
  plant('broom','Broom','aritor-shrub','A spray of thin upright stems tipped with yellow.',{kind:'broom',plate:true},{foot:0.56}),
  plant('pampas','Pampas grass','aritor-shrub','A fountain of long blades with pale plumes standing over it.',{kind:'pampas'},{foot:0.56}),
  animal('tidewalker','Tidewalker','aritor-tidewalker','A little shellfish with a domed, ridged shell. It walks sideways along the edge of the tide.',{},{turn:2.7,tilt:0.45}),
  animal('padayipm','Padayipm','aritor-padayipm','Black, with a masked face and a ringed, bushy tail. It sits up on lamp posts and roofs and glides from one to the next.',{},{turn:2.2,tilt:0.15}),
  animal('bruskav','Bruskav','aritor-bruskav','A huge, shaggy draft beast, gentle for its size. It wears a yoke and pulls carts through the streets.',{},{turn:2.1,tilt:0.12}),
  animal('basodor','Basodor','aritor-basodor','An armored swimmer with great rayed fins, far wider than it is thick. It swims in harness under the boats.',{},{turn:2.3,tilt:0.75}),
  animal('jecooth','Jecooth','aritor-jecooth','A lake fish, thick in the shoulder, with far too many teeth. It keeps to the clear water under the edges of the floating islands.',{},{turn:1.35,tilt:0.12}),
  animal('horse','Horse','aritor-horse','Fine-legged and quick-eared, in half a dozen coats. Patrols ride them, others wait at the rails with their reins tied, and wild bands of them race along the beaches.',{},{turn:2.0,tilt:0.12}),
  animal('skotter','Skotter','aritor-skotter','A tall racing beast, all leg and neck, built to run. Estates that breed them keep them in the best paddock.',{},{turn:2.0,tilt:0.12}),
  animal('goat','Goat','aritor-goat','Horned, bearded and never full. Herds of them graze the island\'s pastures, and a few live in the city\'s back lots.',{},{turn:2.0,tilt:0.12}),
  animal('pig','Pig','aritor-pig','Round and busy, with its nose always to the ground. It lives in farm pens, and now and then behind a house in the city.',{},{turn:2.0,tilt:0.12}),
  animal('donkey','Donkey','aritor-donkey','Long-eared, with a pale muzzle and a dark cross over the shoulders. It carries what the bruskav is too big for.',{},{turn:2.0,tilt:0.12}),
  animal('deer','Deer','aritor-deer','Shy and quick. Small herds feed in the glades and at the edge of the woods, most of them with one stag, and all run together.',{},{turn:2.0,tilt:0.12}),
  animal('rabbit','Rabbit','aritor-rabbit','Small, soft and brown or gray, it feeds in the meadows and bolts for cover when anybody comes close.',{},{turn:2.0,tilt:0.12}),
  animal('dog','Dog','aritor-dog','It belongs to a yard, or to a whole street. It will trot over to see who you are if you stand still.',{},{turn:2.0,tilt:0.12}),
  animal('cat','Cat','aritor-cat','It sits on the warm side of the street and moves only when it has to.',{},{turn:2.0,tilt:0.12}),
  animal('dragon','Wild dragon','aritor-dragon','No bigger than an eagle, in every color. It circles over the hills, sleeps on open ground and belongs to nobody. Only the post keeps a few of its own.',{},{turn:2.4,tilt:0.3}),
  animal('flomgogem','Flomgogem','aritor-flomgogem','It clings high on a tree trunk with its long tongue in a hive of vine bugs. The bugs do not seem to bother it.',{},{turn:2.4,tilt:0.12}),
  animal('treeosk','Tree osk','aritor-treeosk','A round-eared climber with enormous eyes. It holds on to its trunk by day and looks about at night.',{},{turn:2.6,tilt:0.12}),
  animal('vinebug','Vine bug','aritor-vinebug','A finger-long bug with clear wings that builds hives like knotted vines in the woods. They come out in a cloud if you go too near.',{},{turn:2.2,tilt:0.35}),
  animal('skizat','Skizat','aritor-skizat','A two-legged, scaly runner from the dry plains of Reshav, with a long, thick tail. One holds on by the two feelers on its head and never pulls them. The bulls are blue and red.',{},{turn:2.0,tilt:0.12}),
  animal('panther','Majan panther','aritor-panther','A black cat from the mountains of Maja, as tall as a man at the ear, with two long teeth that stand out below its jaw. One can take down several men on its own.',{},{turn:2.1,tilt:0.12}),
];
export const speciesById=id=>SPECIES.find(s=>s.id===id)||null;
