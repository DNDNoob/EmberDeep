# Aritor (door room `aritor`)

The full-size city of Aritor on Koran Lake: a strange-door room with a renderer of its own in `src/aritor/`, built from the island's pieces
(`docs/island.md`) and streamed around the player. No bitmaps, no model files: the city is one seeded plan, and everything drawn comes from it.

## World frame

Meters. x east, y up, **z south** (north is -z), as on the island: azimuth 0 = -z, 90 = +x. y 0 is the lake at mean level.
The traced map is 4 m a pixel, 1850 x 1725: `x=(px-1070)*4`, `z=(py-760)*4`. So x runs -4280..3120 and z -3040..3860.
The plan's grid covers a square: `WORLD={x0:-4352,z0:-3584,size:7680}` (60 x 60 chunks of 128 m, 1920 x 1920 cells of 4 m).
Round and beyond the square lies the rest of Setil Island (see "The country"): `LAND` in `config.js`, cells of 16 m, x -19456..-2048 and z -5248..13952. All else is lake or backdrop.

## Files
- `src/aritor/jobs/`: the job engine and board (see "Jobs").

| File | What it does |
| --- | --- |
| `config.js` | Every number somebody may want to change: world frame, quality table, palette, opening date, hours |
| `agravosk-system.js` | The orbits: `skyAt(t)`, dates, eclipses, tide. Pure |
| `hours.js` | The dial: turns a step count into a date and the state of the sky (`skyState(step)`) |
| `map.js` | The traced map: coast, ring road, avenues, stream, wall, landmarks, districts. Data only |
| `plan.js` | Heights, distance to shore, streets, squares, building lots, lanterns, trees, colliders, all from `map.js` and a seed. Pure |
| `plan-worker.js`, `plan-load.js` | Runs the plan in a worker (inlined by `build.mjs`), or in slices on the page |
| `ground.js` | The land: the island's clip grid over the plan's height map, with paving, grass, sand, cliffs |
| `material.js` | The one material every building, landmark and prop is drawn with, its instanced version and its shadow version |
| `roomlight.js` | The room boxes, windows, furniture and people the indoor light reads (see "Indoor light") |
| `nimroot.js`, `nimroot-houses.js`, `nimroot-rooms.js` | Where the living pipes run: in public buildings, down house walls to street taps, and indoors ("Nimroot") |
| `infill.js`, `wash.js` | Small civic buildings put in a house's place without moving anything else; washing hands at a basin ("Public restrooms") |
| `sacred.js` | The art of the temples, painted at load time in slices: the gods' windows, the sky vault and dome, the Origin relief, the Koshid friezes. Two atlases |
| `palace-front.js` | The palace's stair, terrace and doors as something to walk on; the rest of the palace stays solid |
| `indoors.js` | What is left out while the eye is inside a store or home: the city but for what shows through the front openings, people out there, most shadow redraws |
| `shade.js` | Before each shadow map is drawn, hides the instanced trees and people that have nobody within it |
| `houses.js` | Ordinary buildings: detailed ones for near chunks, instanced ones for everything farther. In a near chunk the small things are drawn within 33 m and the middling ones (`k.mid`) within 96 m (High). `sideWorks` dresses the side and back walls by quarter, `TRADES` says what a quarter's shops deal in |
| `stream.js` | Which chunk is at which level, what to build next, within a time budget. Pure logic plus callbacks |
| `land.js` | The hills, and how the city is cut into them: graded streets, level lots, stair lanes, terraces. Pure |
| `links.js`, `links-build.js` | What closes the streets: slits walled up, buttress arches, rooms over a covered way, yard walls with a gateway (`P.links`, laid by the plan, built into the near chunks) |
| `courts.js` | The courtyard houses of the noble and villa quarters: their ground, three houses round a garden, gate, beds and solids (`P.courts`). Drawn by `assets/aritor-courts.js` |
| `stonework.js` | The dry-stone terraces and the stair lanes with side walls, rails and plants, built into the near chunks by `houses.js` |
| `town.js` `harborGoods` | Cranes, cargo, net racks and upturned skiffs along the quays and piers, each with its solid |
| `places.js` | Puts landmarks, squares, bridges, quays, boats and farm islands from `src/assets/aritor-*.js` where the plan says |
| `life.js` | People, carts, animals, boats: what moves. The plain townspeople are lifelike and swap detail by distance (`LIFELIKE`; `docs/npc-base.md`, "Aritor's crowd") |
| `street-life.js` | Where the street's life belongs: rides, hitching rails, who asks where, the children's grounds. Pure |
| `herd.js` | Horses, bruskav, carts and carriages: riders, drivers, drovers, tied beasts, and `team()` for events |
| `urchins.js`, `padayipm.js` | The packs of street children and the padayipms of the roofs: a small brain each, no THREE |
| `world.js` | `createAritor()` prepares it all step by step; `render()` draws a frame |
| `city.js` | `createCity()`: plan, world, houses, trees, stream, places and life as one object; `build` in slices, `update`, `render`, `warm`, `setHour`/`goHour`, `dispose` |
| `sercie.js` | Sercie Tower's ground plan: crag, terrace, bridge, stairs, decks, solids, people's spots; the plan, the model and the journal's map all read it. Pure |
| `hamlet.js` | The hamlet on the Old Island: huts, paths, gardens, gear and people, planned before the ground is |
| `isles.js`, `isle-view.js` | The farm islands: where everything on them is (pure), and how they are drawn (see "The farm islands") |
| `ferry.js`, `afloat.js`, `ferry-ride.js`, `ferry-view.js` | The lake ferries: line and timetable, standing on what floats, riding, drawing (see "The ferries") |
| `village-cart.js`, `village-ferry.js`, `village-ride.js`, `wayline.js`, `carriage-looks.js` | The cart and the ferry to the village: their ways and timetables, the doze and the words on the screen (see "The way to the village") |
| `carriages.js`, `carriage-ride.js`, `carriage-view.js`, `timetable.js`, `fare.js`, `aboard.js` | The carriage service on the ring (see "The carriages"); the last three are shared with the ferries |
| `mounts/kinds.js`, `mounts/yards.js`, `mounts/move.js`, `mounts/mounts.js` | Animals to buy, ride and whistle for (see "Mounts"); the first three pure |
| `post/routes.js`, `post/post.js` | The Dragon Post's offices and flights by the city's clock (pure), and the dragons drawn (see "Dragon Post") |
| `merge.js` | Many small meshes into one, in slices |
| `walk.js` | Where one may walk (`createWalk(P)`) and the ring-road tally (`createRing(P)`). Pure |
| `events/` | Street events and curiosities (see "Street events") |
| `country/` | The rest of the island beyond the West Wall (see "The country") |
| `people/book.js`, `people/lines.js` | Who the townspeople are (names, ties, factions, habits) and what they say. Pure |
| `people/society.js` | Gossip and reputation at work: talk, remarks, alms, stall theft, event news, the law's notices. No THREE |
| `people/talk.js`, `people/chat.js`, `people/everyday.js` | Open talk: personas, who hears the player, memories, everyday lines. Pure |
| `ways.js` | A way on foot from anywhere in the city to a door, over the plan's street stretches and the walker's own rule. Pure |
| `people/where.js`, `people/directions.js`, `people/asking.js` | What one can ask the way to, how it is told, and who tells or will not. Pure |
| `people/guide.js` | A street child who leads the player somewhere for a coin. No THREE |
| `people/oaths.js` | The curses and sayings of the books, laid over what everybody says. Pure |
| `people/passers.js` | A name, a trade and a nature for whoever has no entry in the book, so anybody can be talked to. Pure |
| `people/watch.js`, `people/posters.js` | The guards' minds (recognize, chase, catch) and the WANTED posters on the notice boards |
| `street/rules.js`, `street/crime.js`, `street/hunt.js` | Pockets, blows, those struck, the player's health and the hunt ("Crime and hunting"). No THREE |
| `street/party.js` | What friends see of it all, and the animals shared ("In a party"). No THREE |
| `street/view.js` | The arrow in flight (it stays a while in a wall or the ground) and the puff where a blow lands |
| `bits.js` | Dust and blood, for the street and the arena's sand |
| `room.js` | The visit: walking, door, dial, date, sounds, Mob Archive |

Models: `src/assets/aritor-kit.js` (the mesh builder), `aritor-landmarks.js`, `aritor-sercie.js`, `aritor-props.js`, `aritor-boats.js`, `aritor-isles.js`, `aritor-life.js`.

### Sercie Tower

The seat of the stone wielders stands on a crag in the bay (`SERCIE` in `map.js`), its middle 138 m off the cliff, midway between the palace and the
tip of the peninsula. `ROADS` has the avenue from Gado's Thoroughfare to the forecourt at the bridge head. `sercie.js` is the one source of its
shape, in the tower's own frame (y 0 the terrace, -z toward the city): the plan lifts the lake bed inside `foot(a)` into rock, so shore, foam and
boats keep off it, and lays the decks and solids; `src/assets/aritor-sercie.js` draws the same numbers in four sections (`rock`, `bridge`,
`halls`, `tower`), each with three levels; `LANDMARKS.sercie` is the whole, which `air.js` flies round. The tower is shut inside.
Move or reshape it there and nowhere else. `node tools/aritor_sercie_test.mjs` walks it.

### The farm islands

`P.isles` (the traced map's, 68, and the great old one, `GREAT_ISLE` in `map.js`, 1.86 km across) are floating mats of trestocur root. `isles.js`
turns a circle `{x,z,r}` into a place: `isleOf(I)` (or `prepareIsle(I)`, the same in slices) gives edge, hills, holes, landings, plank ways, huts,
yards, woven branches (`domes`), square plots of ordus (`PLOT`, `ripe(h)`), trees, solids, people's spots and lamps, all in the island's own frame
and a pure function of its number. The plan's queries, the walker, the drawing, the air and the map read the same layout, so change it there only.
The great island's root hills rise 6 to 20 m and the mat between them swells; `hamlet.js` lays out its hamlet before the ground is made, since each
house and garden has a small level of its own (`pads`), then furnishes it. Its paths and dug beds are ribbons of the same ground (`pathGeo`); within
`PLANKLESS` of its middle the plank ways are earth. Field hands stand facing a row and pick (`pick`, a basket of fruit on the back).
`layoutIsles(P)` adds the people and lamps to the plan; half the field hands are slaves of the city, dressed and spoken of as elsewhere.

`isle-homes.js` settles families on every island the ferry calls at (47 huts, about 170 people), after everything else and from dice of its own, so
nothing older moves. The islands without huts get one to three; every hut is walked into (`insideOf(long)`: mats, hearth, table, cradle; its walls are
solids round a doorway, its floor a deck). Each person has one `spot` for each part of the day, with `chance` 1 or 0 by the hour: work (an older spot is
taken over where one fits), the evening (cook, play, sit by the fire, talk), supper and the dark hour at the table, asleep. All of them carry `kin:{id,...}`:
`cityBook` makes one person of an id, with a family name, kin ties and island lines (`KIN`, `EVERYDAY_ISLE`). `within` hides those behind walls from afar;
blankets are drawn while `isles.night`. The small farm of the quests keeps its closed hut.

`isle-view.js` draws them in four steps: beyond 950 m a part of the skyline mesh (`isleFar`); nearer, one plain mesh an island; within 130 m
instanced rings of trees, rim, plants, planks and gear, taken out of the plain mesh as they come (`thin`); and the ground's fine tiles and the full
branches near the eye. Everything sits under one matrix an island, moved by `P.float`, so the ground rocks as it is walked on.

### The ferries

Six broad boats pulled by basodors go round eight stops (`CALLS` in `ferry.js`: the harbor, six farm islands and the great one), 8.2 km in two
thirds of a day. `ferryAt(P,k,t)` says where boat k is at time t of the city's clock and nothing else does: no messages, no state, the same for a
whole party. `layoutFerry(P)` finds the stops and bends the line clear of islands, shore, piers and the Tower's rock; boats lie 26 s at each stop.

`P.float` (`afloat.js`) is every moving floor: call `set(t,tide)` once a frame before anyone walks. `walk.js` asks it before the land.
`ferry-ride.js` keeps whoever is aboard in the boat's own frame (`carry` before walking, `settle` after), takes the fare of one setil once a
boarding through the trade account, makes the benches seats (`sit.js`, `afloat`), and tells the party `aboard {k,lx,lz,y}`, so that a friend is drawn
where the boat is and not where they last were (`S.peerPlace`). A snapshot carries `fb`; an older client ignores both. No coin: the first ride is
free, and nobody is ever left on an island. `ferry-view.js` draws boats, basodors (each part of all of them one draw), traces, planks, wakes, spray,
passengers, the harbor's stage, two Koshan patrol boats on the same round, and jecooth by the islands' edges.
`node tools/aritor_ferry_test.mjs` rides the whole loop, walks every landing and the great island, and keeps the line clear; `node tools/aritor_isle_homes_test.mjs` follows the families.

### The carriages

Sixteen carriages go round Gado's Thoroughfare, eight each way (red the ring's own way, blue against it), 2.4 m off its middle line, calling at
eleven stops (`CALLS` in `carriages.js`, named on a plate and on the journal's map). `coachAt(P,k,t)` is where carriage k is by the city's clock
alone, as the ferries' `ferryAt` is (both use `timetable.js`). All are out by day, four in the evening's edges, four at night. While an eclipse
is total they pull over and stand (`coachClock`), then catch up.

`P.coaches` is what is on the road: `set(t,dt,{eye,people,jumps})` once a frame before anyone walks. A carriage stops short of anyone in its way
and hangs behind its timetable (`lag`) until it has made it up; out of sight and far behind, it is simply put right. Walkers get off the road ahead
(`aside`), `walk.js` treats carriage and beast as solids (`near`), and the plan keeps the lanes clear (`clearLanes`). The street's own bruskav
carts keep to the middle of the ring, one way, the street event's carriage keeps off it, and riders wait for a carriage before crossing it.

`carriage-ride.js`: the use key by one that stands or goes slowly takes a seat (one setil a ride, the first free without a coin, `fare.js`);
by one going faster it hails it. Moving or the use key asks to get down: it slows and the rider is set on clear pavement. The party hears
`aboard {c,lx,lz}` (the ferries' message; an older client ignores it) and a snapshot carries `cb`. `node tools/aritor_carriage_test.mjs`.

### The way to the village

The village on the southwest cove (see "The country") is reached by an open bruskav cart and by a ferry, each about half an hour each way by the clock
on the wall, one from each end every five minutes, day and night, for one setil. Both are what the carriages and the ferries are, on lines of their own:

- **The cart** (`village-cart.js`, `layoutCart(P)` -> `P.cart`): twelve carts on one closed line of 45 km, out on the right-hand side and back on the
  other: Harbor Road just off Gado's Thoroughfare, Gate Road, the West Gate, the country's west and south roads and round the green. `around` bends the
  lanes round whatever stands in the street. The carts are the last twelve of `P.coaches.list` (`c.cart`, `c.line`), so `carriage-ride.js` and
  `carriage-view.js` do for them what they do for the ring's carriages; `carriage-looks.js` says how the two differ (seats, lamps, who sits on the box).
  They stand still in the dark hour as the carriages do. Harbor Road and Gate Road keep their sides free for them: street carts go down the middle one
  way, riders single file at the edges, no noble's carriage (`CART_ROADS`, `inLanes`).
- **The ferry** (`village-ferry.js`, `layoutCove(P)` -> `P.cove`): twelve boats between the pier at the foot of Harbor Road and a long jetty at the
  end of the village's way along the water (`JETTY`, built at the end of `layVillage`). They are boats 6 to 17 of `P.float`; `lineOf(P,k)` is a boat's line.
- **The stops** have the hanging signs (`v.city`, `v.green`, `y.cove`, `y.city` in `signs.js`): a cart or a boat below, a cottage or the city's tower above.
  The village has no name, so they say Village Cart, City Cart, Village Ferry and City Ferry. They are on the journal's maps, which draw both ways dotted.
- **The doze** (`village-ride.js`): aboard, the `alternate` control sleeps till shortly before the other end. The city's clock leaps, as the dial's
  does, so in a party it can be had only while everybody in Aritor rides the same cart or boat; a place that is still being built stays dark until it stands.
- **A mount** left standing in the road walks out of the way, and carts and carriages wait for it (`mounts.js` `giveWay`, `road`).
- **From his books:** carters and the carts towed by bruskav with somebody directing them; a setil for "a ferry seat". **Ours:** both routes and
  timetables, the benches and lanterns, the jetty, the village's ferry and everything the drivers say.

`node tools/aritor_village_travel_test.mjs` rides both both ways.

### Mounts (`src/aritor/mounts/`)

Somebody can buy an animal, ride it anywhere outdoors on foot could go, leave it, and whistle for it. From the author's books: people ride horses
(Aritea races hers along the beaches of Setil), officers sit on "a large warhorse", and in Reshav skizats, "exceptionally fast", are used "in place
of horses" and steered by the yacaks on their skull, so a skizat has no saddle here. Ours: the donkey, every price and speed, the two yards and
the two people who sell from them (`DEALERS`).

| | price | walking on / running | leaps |
|---|---|---|---|
| donkey | 5 duoa (40 setil) | 8.6 / 12.5 m/s | no |
| horse | 2 gado (128) | 10.5 / 17.5 | yes |
| warhorse | 4 gado (256) | 11.5 / 20.5 | yes |
| skizat | 6 gado (384) | 13 / 26 | yes, furthest |

(On foot it is 7, and 11 for the three seconds one can sprint.) A good or bad name moves the price as it moves every other (`trade.standing`).

- **Where** (`yards.js`): two yards, each with a hanging board ("Stables", a horse in a horseshoe) on a post and an iron horseshoe on its roof (`src/assets/aritor-stables.js`), one where the road from the beach enters the city, one by
  the Barbitseum's stables. They are looked for on the finished plan, the nearest clear ground that faces a road, so nothing in the plan moves;
  they are on the journal's map (`places()`) and people can be asked the way (`where.js`, `stables`).
- **Buying**: the use key at a stall names the price, a second press pays it. One of each kind; at the stall of a kind one owns, the press takes one's
  own out, and the one that was out goes back in. Kept under `ariMounts`: `{v,own:{kind:tint},out,at:[x,y,z,heading]}`.
- **Riding** (`move.js`): it goes the way one looks, the turn keys turn both, the sprint gallops for as long as it is held, the jump leaps what is
  lower than its feet get, the camera key changes from behind to the saddle, and the use key stops it and gets down. It stands only where the walker's
  own rule lets somebody stand (`walk.js`, with more room about it), feels its way round posts and people, and slows for a crowd it cannot pass. Never
  indoors, on the arena's sand or stands, under the ground or on what floats (`barred`). `P.mounts` is a solid while it stands (`near`) and has
  passers step out of its way at a gallop (`aside`); carriages stop for the rider as for anybody.
- **The whistle** (action `mount`): from where it stands if the way is open, else into sight along the longest clear way there is (`comingFrom`).
- **Drawn** by the city's own batches: `herd.guests` (saddled horses) and `fauna.guests` (donkeys, skizats). The rider sits as the crowd's `ride`
  act. Legs never go faster than `CADENCE` strides a second, or they would only blur.
- **Party**: everyone moves their own. Event `mount`: `{k,c,r:1}` ridden, `{k,c,at}` standing, null none, on every change and every 3 s, passed on
  and not kept; a rider's mount follows the pose they send. A snapshot for a watcher carries `mt`.

`node tools/aritor_mounts_test.mjs` rides all four over the real plan, buys, whistles, and plays a friend.

## The plan object

`buildPlan(seed,{tick}) -> P` (pure, no THREE, no DOM; typed arrays transferable from the worker; `planQueries(P)` adds the functions back).

- Grids, 1920 x 1920, index `j*N+i`, sample at the cell center (`x=x0+(i+0.5)*4`):
  `height` Float32 (m; lake bed negative, at least -30 offshore), `shore` Float32 (signed distance to the waterline, land positive, m),
  `cover` Uint8 x4 (r paving kind weight: 0 none .. 255 paved; g garden/grass; b woods floor; a cliff rock),
  `road` Uint8 x2 (r closeness to a main road: 255 on it, falling to 0 over 24 m past its edge; g 255 marble plaza), `glow` Uint8 (faddras light pooled on the ground, from every lantern).
- `heightAt(x,z)`, `shoreAt(x,z)`, `coverAt(x,z)`: bilinear, exactly as the GPU filters the same texture. **What is walked on is what is drawn.**
- `lots`: Float32Array, stride 12: `x,z,y(ground, lowest corner),w(along the street),d(depth),yaw,floors,style,seed(0..1),district,chunk,flags`.
  The front (door) faces local -z turned by yaw. `style` 0 common plaster, 1 stone, 2 noble marble, 3 slum timber, 4 warehouse, 5 villa, 6 ministry tower, 7 workshop.
  `lotsOf[chunk] = [start,count]`: lots are sorted by chunk. chunk = `cj*60+ci`.
- `places`: named landmarks `{id,x,z,y,yaw,...}`: palace, barbitseum, library, college buildings, tega, oboras, gate, wall towers and segments, bell towers, square, mosaic, door, dial, spring, waterfall, bridges, quays, wells, fountains, markets, schools.
- `lanterns` (Float32 x,y,z,yaw), `trees` (x,y,z,scale,kind,seed), `props` per chunk (`{kind,x,y,z,yaw,seed}`), `isles` (farm islands), `boats` (routes).
- `decks`: walkable tops above the ground: `{x,z,yaw,w,d,y0,y1,rail}`, y0 at local -z and y1 at +z (a ramp or stairs when they differ).
- `solids`: `{x,z,yaw,w,d,top}` oriented boxes, or `{x,z,r,top}` posts, hashed by chunk in `solidsOf(chunk)`; lots are solids too.
- `ring`: the center line of Gado's Thoroughfare as points with cumulated length, for the achievement and the carts.

## Town life (`town.js`)

- `P.districtAt(x,z)` is the one definition of the quarter. Each quarter has its own washes, roofs, shutters and awning cloth (`DISTRICT_LOOK`
  in `material.js`; a window `kind` carries `8*(district+1)`), paving (`PAVING` in `ground.js`), a landmark (a `townmark` place, drawn as a
  `mark` prop) and gateways (`gateway` props) where a main road enters it.
- `P.markets` `{x,z,y,yaw,w,d,trade,district,nook?}`: squares reserved before the streets are laid; stalls stand in clusters and are
  covered at night (`places.js`).
- `P.stores`: the walk-in shops and taverns (`stores.js`). Their lot has `FLAG.store`, no lot solid, and `houses.near` builds it only from
  `storeTop(s)` up, calling `storeGround(kit,store)` for the ground floor.
- `spot` props `{act,x,y,z,yaw,who?}`: where somebody stands or sits (facing -z turned by yaw); drawn by nobody, peopled by `life.js`.
- `P.beats` `[{pts:[x,z,...],kind:'city'|'royal'}]`: closed patrol walks.
- Irregularity: setbacks and small turns (plan), `FLAG.stair` outside stairs (plan solid, `houses.js`), jutting upper floors (`houses.js`),
  trees and ruins in the odd corners.

## Stores: shops and taverns one walks into

`plan.js` picks them (`P.stores`, `town.js`); `stores.js` (pure) is the one floor plan each is drawn, walked and lit from: `storePlan(s)`,
`layoutStores` (thin wall solids with a door gap, furniture solids, floor and doorstep decks, `spot` props), `storeTop(s)`, `P.storeAt(x,z)`.
`src/assets/aritor-interiors.js` builds them: `storeGround(kit,store)` (front, sign, walls, floor, ceiling; merged into the house chunk) and
`storeFurniture` (streamed by `interiors.js` within 45 m, in slices). Indoor faces carry `mt.w = 2*room + shade`: `material.js` lights them
with daylight through the shadow maps and only their own room's lamps (`uRoomLamp`), with no street glow or haze, so nothing leaks through a
wall; `uRoomBox` treats people in the nearest store the same way. `node tools/aritor_store_test.mjs` walks into every store and every room.

A store is not one hall: `p.rooms` (front at most 8 x 7 m in a shop, 10 x 9 in a tavern; workroom or kitchen behind; office, bed corner or snug
beside; storeroom or barrels behind that) joined by `p.doors` in real inner walls; `storeBlocks(p)` is everything else, solid. Front openings
exist only where a room is behind them (`p.blind` is shuttered). Items are placed by `stores.js` so that the ways between doors stay clear:
`{k,x,z,L,D,yaw,side,solid}`, drawn in their own frame by `DRAW[k]` in `aritor-interiors.js`. `p.arr` (0-2) is the arrangement; a tavern's wall
pieces come from its sign's picture (`tavernTheme`). A spot may carry `carry` (the barmaid's tray).

The `barber` trade is not dealt with the others: after the stores are named, `barbers.js` turns one existing shop in each of six quarters
into a barber's (a trade its quarter has another of, near a market, far from the next barber, with room for the fittings), so no lot, seed or
other sign moves. A barber sells nothing (`goodsFor('barber')` is empty), so no price slate hangs there; a striped pole marks the door.

## Barbers and the fitting mirror

A barber's front room (`stores.js`, `assets/aritor-barber.js`) has two chairs facing tall glasses over a marble shelf, a waiting bench,
washstand, towels and clippings; the keeper works behind the first chair on a seated customer, and the other chair is free to sit in (`sit.js`).
`storePlan(s).fit` is the wall unit with a live glass and a slate: `{x,z,yaw,side,panel,glass}` (store frame; `panel` is the slate's offset
along the unit's own x; `glass` is `'face'` or `'long'`, sized by `FIT.glass`).

`self/fitting.js` hangs the live glass and slate on the nearest such unit: found within `NEAR` m, built in an idle moment, compiled with the
city's `compile` before it is shown, taken down past `FAR`. It never takes over the screen or the camera: look at the slate and press, or tap
it; walking out of the shop or past `AWAY` m from the glass drops whatever was only tried on. What it offers is a mode per trade:
`{id,glass,title,open(ctx)}`, where `ctx` is `{renderer,glass,size,changed}` and `open` returns `{size,draw(ctx2d,hot),hit(px,py),use(hit),
prepare(),ready,update(dt,{on,near,side,hot}),leave(),dispose()}`. `self/panel.js` has the slate's drawing and pointing, `self/picture.js` the
full-length picture of the crawler (shared with the threshold's mirror), which the dressing rooms' long glass uses.

`self/barber.js` is the barber's mode: the threshold's face page, hair first. A change shows only in the glass until it is paid for: 3 setil
for hair, hair color, beard and brows, 8 where the face itself changed. Paying saves the crawler as the threshold does (`cleanSelf`), and
their figure is redrawn for them and their friends. People, sex, name and story are not changed there.
`node tools/aritor_barber_test.mjs` (`--node` in `room_check`; without it, also in the built game, `--shots DIR` for pictures).

## Dressing rooms

Every `cloth` shop has a dressing room: its side room (`use:'dressing'`), behind a drawn-back curtain, with a long glass and slate on the
outer wall, a bench, a stool, garments on hooks, folded cloth, a rug and curtains over the windows. A shop with no side room would get a
curtained corner of the front room instead (none of the city's needs it today). The front room has a rail of made clothes and two dressed
forms. Other trades' floor plans are untouched. A unit in a room of its own (`fit.room`) works only for somebody in that room.

`self/dressing.js` is the mode: the crawler full length in the glass, turning (or turned with the slate's arrows), and three pages:
**Outfit** (the three figures of their sex), **Colors** (the threshold's dyes, a part each) and **Extras** (`self/extras.js`: hood, felt
cap, straw hat, head scarf (hers only), cloak, neck scarf, jewels, satchel, under-robe (the tunic and jerkin only); one to a place). Only the glass shows a try-on.

| | setil |
|---|---|
| Outfit: tunic and jerkin / blouse and laced vest / long gown / coat and sash / long robe / festival gown | 24 / 28 / 32 / 40 / 44 / 48 |
| Dyeing a part of an outfit one owns, each | 6 |
| Neck scarf, head scarf, felt cap, straw hat, hood, satchel, under-robe, cloak, jewels | 6, 7, 8, 10, 12, 16, 18, 30, 60 |

A new outfit is sold in the colors picked. What is bought is saved in the crawler's `wardrobe` (`{outfits:{body:{cloth,second,over}},items}`)
and worn and taken off for nothing in any dressing room; what is worn is `look.wear`. Both are optional and cleaned by `cleanSelf`
(`self/wardrobe.js`, `cleanWear`: unknown items and items not for the figure are dropped), so older saves and clients stay valid. The
threshold offers none of it and keeps it. `lookOf` passes what is worn on as `items`.

The extras are player-only. `assets/aritor-wear.js` measures each body at load time and builds each item to fit it (`wearMeshes` on the full
figure, `wearGeometry` as one instanced batch a body for the light copies friends see at middle distance), so townspeople cost what they did.
`figure-hair.js` presses a picked hairstyle down under a hat and keeps it clear of a cloak; a hood hides it.

Building a body's extras is about a quarter of a second of work, so it is never done in one go: the builders are generators run a few ms at a
time by `lib/slices.js` (`prepareWear`, `wearGeometrySteps`), and a full figure with extras or a shaved head is put together the same way
(`shared-person.js`). Until it is whole the person's simple look, the light copy or (in a glass) whoever stood there stays. A shaved head's
open crown is closed with skin (`scalpSteps`). The long robe's under-robe lies inside the coat on the coat's own bones, and the trousers and
tunic skirt under it are not drawn, so nothing comes through the coat in a stride.

Paying is shared with the barber (`self/till.js`: the slate's foot, coin, save, tell the party, a word from the keeper).
`node tools/aritor_dressing_test.mjs` (`--node` in `room_check`; without it, also in the built game, `--shots DIR` for pictures).

## Homes: the ordinary houses one walks into

Every other lot whose ground allows it (about 96%) can be entered; its door stays in the street picture, shut. `homes.js` (pure) holds
`frontOf(lot)` (the bays the facade draws, shared with `houses.js`), the cheap per-lot test `homeOf` (floor above the land inside, a step of
at most 1.05 m from the street, 2.5 m of headroom), ten layouts as data (`LAYOUTS`, chosen by style and district) and `homePhysics`. A layout takes a footprint of its
lot (the rest stays the neighbor's, solid) and cuts it into two to five rooms with inner walls and doorways (open, curtained, or with a
door standing open). `ROOMS` says what stands in each kind of room and who is at it; `householdFor` picks who lives there and `BRINGS`
what they add. A piece with a solid is only placed if every doorway of its room can still be reached. Small things (crockery, food, linen,
tools, toys, wall hangings) are `assets/aritor-housewares.js`: `thing(B,name,R,x,y,z,s,yaw)` on the brush of `aritor-interiors.js`.
Residents are lifelike people: acts `lie` (asleep, the cover is drawn in the night mesh), `floor` and `knit` are in `person-acts.js`. `home-stream.js` builds a house (`assets/aritor-homes.js`) within 40 m of its door, a slice a frame,
then swaps the lot's one solid box (`P.lotSolid`) for its walls in one step, and drops it past 70 m, never while you are inside. A door
swings open as you walk up: the merged house's leaves (marked `fc.x<0`) are hidden through `uGone` and two hung leaves are drawn instead,
so the near chunk is never rebuilt. Rooms are drawn, lit and lived in only while the door is open or you are inside. Windows indoors are
`GLASS` with `mt.y<0`. Upstairs is a shut door. `node tools/aritor_homes_test.mjs`.

## Civic buildings (`src/aritor/civic/`)

The plan reserves level ground for each entry of `civic-sites.js` and lists it in `P.places` as `{id:'civic',site,x,z,y,yaw,w,d}`
(`town.js reserveCivic`). A building is one descriptor whose `id` is that site's id. To add one: copy `_template.js`, fill it in, and add it
to the list in `civic/index.js`. Nothing else changes. `layout.js` (pure) turns it into solids, floors, people's spots and seats; `places.js`
draws the outside at three distances; `stream.js` builds the inside as one comes near; `roomlight.js` and `indoors.js` light and cull it.
`node tools/aritor_civic_test.mjs` walks into every room from the street and out again.

- Frame: x along the street, z into the site, the front toward -z, y over the floor. Keep inside `size`.
- Two levels: a room, door or window takes `y` (its floor). Under 2.5 it is a split level reached by `steps` (the dungeon's lodge over its
  cells, which is also how to make a cellar). From 2.5 up it is a true upstairs, over other rooms:
  give the flight a `steps` entry from 0 to that height, and mark upstairs items and spots `lv:<height>`. The floor and ceiling open over the flight.
- A tall hall: a high block and a room with a high `h`; `dome:<rise>` swells its ceiling. Outside, `X.dome` in `exterior`.
- An open yard: `walls` (a wall may run at a slant; `bare:true` is solid but not drawn), `out:true` items and spots, `yard:true` if it has fewer than
  four rooms. A yard keeps the sky's light. `screen:{poly,h,gap}` names a high ring of wall round it: `indoors.js` then leaves out what stands
  behind it for whoever is inside. `turf:true` on the site (`civic-sites.js`) gives grass instead of paving.
- `yardlamps:[[x,y,z,strength]]` light the ground outside after dark like the street's lanterns; `perches:[{x,z,yaw,y,seat}]` are seats of the
  yard that no item makes (the playhouse's tiers).
- Water one can wade in: `pools:[{x0,x1,z0,z1,color,bed,band,rim,steam,glow,stairs}]`. The floor is cut, a tiled bed lies 0.5 m down, `water.js` draws
  the surface and the steam (two draws a building). `steams` is steam without water. People stand in it with `y:-0.5`.
- `bare:{mat,color}` on a room leaves its vault or dome unpainted.
- Its own furniture, without touching shared files: `furniture:{name:{size:[w,d,h],seats:[..],draw(B,it,H)}}`; `H` is `furnitureHelpers`.
- Shared furniture: `DRAW` (and `ITEMS` for footprints). Outside helpers, `X` in `exterior(X,lod)`, from `exteriorKit` in
  `assets/aritor-civic.js`: `buttress, tower, gateArch, arch, crenels, colonnade, dome, stairs, bars, banner, lantern, sign, chimney, hill`.
  `X.hill` is a generator: `*exterior` and `yield*X.hill(...)`. Do long work in pieces so no build slice passes 8 ms.
- People keep their hours by `chance`. Doors do not close by the hour.
- The jail: `P.jail={cells:[{x,y,z,yaw,door,empty}],release,openCell(i),shutCell(i)}`, the empty open cell first.

### Street walls, doorsteps and courts

- Houses are widened to their neighbors after `front()` (`knitSome` in `plan.js`; `KINDS[k].knit` is how far, `alley` how often a way is left), so
  tight quarters are closed walls. What is left between two houses is wide enough to walk or a link closes it.
- Every front door is a step or a short flight (1.2 m at most) from the street. `homes.js` `doorstep` measures it; the plan moves a door to the
  better end of its front (`FLAG.doorA`, `doorB`) or drops the house. `doorM` puts it in the middle, for houses on a court.
- `P.lanes` holds every street's stretches; the ground shader lays courses across them (`ground.js` `laneGrid`), with gutters and ruts.
- A court is `{kind:'noble'|'villa',form:'fountain'|'pool'|'pergola',open,x,z,y,yaw,w,d,lane}`; its frame has the street at -z. A shut one has its
  grille closed and can only be looked into. Hedges, beds, benches and urns are `P.garden` entries.
- The farm islands draw from their own random numbers, so a change to the streets does not move them (saved jobs know them by place).
- `node tools/aritor_doors_test.mjs` (all doors, all street walls) and `node tools/aritor_courts_test.mjs` (walks every court).

### Public restrooms (`civic/latrines.js`)

Seven, after the public latrines of Greece and Rome: `grand` (portico, court with a basin, a hall each side: Public Square, Barbitseum), `street` (lobby and two
halls: market, bathhouse, college) and `small` (two halves under one lean roof: harbor, West Gate). Dignified: robes stay down, nothing crude.

- **Sites**: `I(...)` rows of `civic-sites.js` (`infill:true`). `infill.js` puts each in the place of a house or two once the whole plan stands. It draws no
  random numbers and moves nothing else, so saved homes, jobs and islands keep their places. Use it for any small building that comes later.
- **Pieces**: `assets/aritor-latrine-kit.js` (catalog: `aritor-restroom-furniture`): keyhole bench, channel, painted walls, basins, sponges, lamps, niche. A
  `scrawl` moves to the nearest wall panel and takes its picture's place (`written`). Mosaics are `bath-kit`'s, drawn with paint and `mt.y` 1.
- **Descriptor fields**: `rooms[].open` (holes in the roof: real sky, sunlight and rim), `see:'open'` (looked out of on every side, `indoors.js`), `runs` (running
  water), `basins` (`P.basins`: washing hands, `wash.js`), `perches` (every keyhole is a seat, `sit.js`), `words` (what is said there: `placeTalk` in
  `people/passers.js`; `say:'wait'` for those waiting). A spot's `as.body` keeps each hall to its own.
- By night only the attendant is there. The map names them like any civic building; the sign is `PLACE_SIGNS.restroom`.

### Dragon Post (`civic/posts.js`, `post/`)

Seven offices where dragons carry letters: the Dragon Post by the Public Square, and the Harbor, West Gate, College, Noble, Southside and Arena Dragon
Posts. **Ours:** the whole service (the offices, the aeries, the scribes, the dragons' names, the prices, how the dragons work) is ours; the books say nothing of a
dragon post. **From the books:** dragons are small, eagle or hawk size and too small to ride, of every color, the cleverest of animals, trained, long-lived
and very rare; they spit a liquid that burns, and only very old ones flame. Setil's own dragon died out long ago, so these come from elsewhere. So an
office has only a few (four at the main one, two at each other), never a flock, and there are no birds. Most townspeople cannot read, so the sign is a
picture and a scribe reads and writes for them.

- **Buildings**: `infill` rows after the restrooms in `civic-sites.js`. A descriptor whose `id` starts `post-` has `aerie:{perches,ledges,dragons}` in the
  site's own frame: perches are where a dragon sits (y under its feet, facing -z at yaw 0), ledges where one lands and takes off, facing clear air.
- **Heights**: the aeries stand over the roofs. `high:[n,H]` gives a tower `n` flights of `H` m, so its deck is at `n*H`: square 24.4 m, harbor and
  arena 22.4, west gate 21.6, college 20.8, southside 16.2, noble 14.4, each over every roof within 25 m (the test measures it with `air.js`) and about 2.5 m or
  more over most of those within 40. The numbers are fixed; if a site moves or its neighbors grow, choose again. `climb(...)` in `posts.js` makes the
  way up: flights and landings, a well with railings, and on each level a small room (`kinds`: satchel racks, a mural, the keeper's sleeping mat). Outside, `shaft` and
  `roundel` in `assets/aritor-post-kit.js` give string courses, bands in the quarter's color, corbels and the painted sign. Flights above
  `UPPER` go to the building's `upper` decks (`layout.js`), so they stack.
- **Flights** (`post/routes.js`, pure): where each dragon is, is a function of the city's clock alone (as the ferries are), so a party sees the same
  dragon in the same place with no messages. A day's flights come from that day's number. A dragon hops from its perch round to the ledge nearest it,
  flies over the roofs to another office, hops to a spare perch, rests, and comes back. The line is straight out over the lip, a wide turn (`TURN`), straight
  across, a wide turn and straight in; it dips as the wings take hold, beats on the climb, beats and glides by turns on the level, sails down and rears to land (`FLY`, `leave`,
  `arrive`). From the Public Square one is in the air within 220 m about half of the daytime. One to a perch and to a ledge. None before morning, after nightfall or in the dark
  hour of an eclipse. Heights to fly over are a coarse grid from the lots, trees, solids, civic buildings and a table of the great buildings (`TALL`);
  the test flies every route over `air.js`'s true heights, so a new tall building needs a row there.
- **Drawing** (`post/post.js`): those within sight are `guests` of the animals (`fauna/index.js`), in their `dragon` batch: no model, material or draw
  of their own, so **they carry no letter tube or satchel**, which would be one more draw. The batch's shader has no roll, so the bank in `mailAt` is
  not drawn. Heard with `aritorDragon` and `aritorDragonWing`. They count for the Mob Archive and journal like any dragon.
- **Finding one**: ask anybody for the post office, the post, mail, letters, the dragon post, an aerie or a scribe. The journal's map names all seven
  (the one exception to its hiding of anything that says "dragon"; the metal dragon stays hidden).

`node tools/aritor_post_test.mjs`: the offices and aeries, their decks over the neighbors; the same place at the same time; no jumps, no roofs or towers in the way, one to a perch, rest by night and in
the dark hour; the way there and the map.

### Nimroot, the living pipes (`nimroot.js`, `nimroot-houses.js`, `nimroot-rooms.js`)

Aritor's plumbing is a plant, **nimroot** (tapas root is another plant, the pudding one). From Andrew's notes: it is almost all root, long hollow
tubes that are easily trained along a path, their ends bent by metal rings; roots graft together readily. It grows very fast, needs little light
(indoor daylight will do) and much water, and muddy water once a month to feed it. It grows from a seed that works like a heart. A metal spike
in the seed keeps the plant alive and stops it growing, which is done when a building is finished. Great heat or cold kills the seed, so it sits
somewhere sheltered; so kept, it lives for hundreds of years. Water that has run through it is clean and tastes sweeter. Wiver stones help pump it.

Chosen by us, since no look is written: pale woody root from honey to cream, a hint of green, soft knuckles, thin roots wound round it and
rootlets that hold the wall, few small leaves; bronze rings at the bends, bronze brackets, grafts swollen and bound with cord, bronze taps in the cut
ends; a dark glossy seed as large as a melon in a stone cupboard with a glowing wiver stone; muddy water is given by the attendant. It must
read as a tended plant used as neat plumbing: straight runs, square corners, nothing hanging. It never heals, and nobody hints at anything about it.

- **Kit**: `assets/aritor-nimroot.js` (catalog: `aritor-nimroot`), pure and seeded, on the brush of the furniture kits and into the batch of
  whatever it is part of, so it costs no draw. `root` is the tube; `lod` 1 is plain and light.
- **Public buildings**: `nimroot(def,{seed,runs})` turns a list of runs into furniture, cut at each wall with a collar on both sides. Restrooms: over
  the painted walls to the benches' channel, sponge troughs and basin. Bathhouse: from the quiet room (not by the furnace) to every spout.
- **Houses**: `rootOf(P,i)`: about one in five has a run from the gutter (or out of the wall, from a roof cistern) to a tap over a basin or a pail, at a
  seam between two windows on the front or an open side wall. Dice of its own from the lot's seed; no solids, and the plan does not know of it.
- **Indoors**: `homeTap` (a washstand, water jar or kitchen table in about a third of the homes), `tavernTap` (behind the bar). Shops have none.
- **Wells**: the ones with a wall of their own (`trough`) are fed by a root out of the paving. Free-standing fountains keep their pipes out of sight.
- **Use**: a street tap is drunk from with the key that washes hands at a basin (`wash.js`); it only sounds and splashes. In a quiet street it is heard.

`node tools/aritor_nimroot_test.mjs`: every run has a source and a use and crosses no door, window, sign or painting; taps can be reached; the
lots are unchanged.

### Temples (`civic/temples.js`, `temple-*.js`)

Seven houses, one for each god: `temples.js` has old (Tega: a stone square under a dome with an open eye), market (Vando: striped brick, aisles,
bell tower), noble (Gado: white marble, gilt, two needles) and south (Ari: small, limewashed); `temple-kalon.js` (smiths' quarter),
`temple-tomah.js` (harbor) and `temple-fraya.js` (by the slum) have one each; `temple-parts.js` holds what they share. A descriptor says `god`.
All seven gods and Eloyan are honored in every one: their figured windows and a shelf of the six others in little (`kindred`). The house's own god
has the emphasis: the largest window, over the altar, the main statue, the altar, gifts, colors and lamps (`six(own,...)` in `temple-parts.js` lays
out the others, each under three quarters of its height). The seven-windows job finds each window in that god's temple (`quest-places.js` `SEVEN`).

- A window with `pane:'tega'` is stained glass (`sacred.js` `PANES`; three times as high as wide, round for `eloyan`; `plain`, `plain2` for side
  rooms). `roomlight.js` hands the pane on with the opening, and the sun lays its picture on the floor, moving with the hour. A `skylights` entry
  `{x,z,y,r,pane}` does it from above. At most 14 openings are lit at once.
- Overhead: `vault:<rise>` with `ribs:[z..]`, or `paint:'dome'|'tinted'` with `drum`, `dome`, `eye`, `domeRibs`. A block whose flat roof would cut
  through a dome takes `eye:{x,z,r}`; nothing in `exterior` may cross the inside either. `still:true` dims the plain daylight so the glass tells.
- `arch:true` rounds a door's head; `platforms` are raised floors; furniture is in `assets/aritor-temple-kit.js` (`sacredKit`).
- Lettering is Koshid from the texts only (`hymn`, `hymn2`, `glory` in `sacred.js`). Do not make up more.

### The council (`civic/council.js`)

`HALL_DEFS` in `civic/index.js` are rooms inside a landmark (`at:'palace'`): no site and no outside. `palace-front.js` swaps the palace's one solid for
its stair, terrace, columns and doors and leaves a hole for these rooms; all else stays shut, and nothing in the game speaks of what is behind it.
The way: bronze doors (`gate`, which swing as one comes near), great hall, crossing, passage, then the round chamber (`round:true`) under tinted glass.
The nine sit on the back half, three of each house, by day only. The test walks it from the forecourt.

### Bathhouse, playhouse, cemetery

Furniture is in `assets/aritor-bath-kit.js`, `aritor-stage-kit.js` and `aritor-grave-kit.js`. Bathers are adults, all of them in linen (`OUTFITS.bather`).
The actors rehearse in plain clothes at midday and in the afternoon and play at sunset and dusk (`chance` by the hour). Names on graves are drawn
from the city's name lists; none is a character of the texts. The texts do not say how the dead are treated: graves in the earth and a resting
room are a guess.

### Rooms under the ground (`civic/under.js`, `DEEP_DEFS`)

A descriptor with `at:<site>`, `deep:true` and `down:<m>` is a floor of its own below that site: `P.deep`, `P.under(x,z,foot)` and `P.civicAt(x,z,y)`
answer only for feet that are down there, so nobody above meets it. The building over it lists `holes`, each in a windowless room, and the one
below the same rectangles as `mouths`, with `steps` between. Rooms take `light:2.5` (no day at all) or `3` (cold light of its own); `cave:true` is rock
(`caveSkin` in `assets/aritor-deep-kit.js`). Keep every ceiling under the land; the test checks it. It is found, never told: no sign, map entry,
journal line, Update Log post or remark may speak of it.

## Indoor light (material.js, roomlight.js)

- **Room ids.** A building has a base id 1..8 (`roomId`/`homeRoom`; 5..8 taverns): builders mark faces `mt.w = 2*base + shade` and lamps
  `w = base*16 + strength` (strength below 8). Inner room k of `rooms` is id `base+8*k`; `roomlight.js` and the shader work it out from
  where a lamp or a face is. A lamp lights only its own inner room, so give every inner room a lamp.
- **Room boxes.** `storePlan(s).rooms` / `homePlan(h).rooms` = `[{x0,x1,z0,z1,h}]` in the building's frame, index k, `h` the ceiling
  (optional). The corners, the floor edge and the ceiling edge are shaded from these; without them the whole footprint is one room.
- Windows and the door of the front (k = 0) give the daylight: sun patches, sky fill and shafts. Furniture in `items` with a footprint
  gets a contact shadow on the floor, people too. Nothing else is needed from the builders.

## Signs, notice boards, curiosities

Most people in the city cannot read, so everything with a name also has a picture of its own, and the picture is the same wherever the thing is
named. (The books say nothing about signs: the pictures are made up here, apart from the gods' marks, which follow the temple windows, and the
king's scepter.) No sign is set in a typeface.

- `src/aritor/signs.js` (pure but for the painting) holds every name and its picture, and lays them all on one canvas atlas painted at load: flat
  lettering on the left half, hanging boards on the right. `material.js` draws a face with material id `SIGN` (16) from it, so a sign is just a quad
  in whatever mesh it belongs to (`signFace(kit,key,x,y,z,w,h)`, facing -z). `hangKey(key)` is the board for a name (`h.baker`), `tellSign(key)` what
  somebody giving directions says to look for ("a pretzel").
- `sign-art.js` draws the pictures, `sign-hand.js` the lettering, stroke by stroke. A new trade or house needs a row in `signs.js` with a picture, and a
  few words in `TOLD`. The atlas is a `willReadFrequently` canvas on purpose: thousands of small strokes are far slower on the accelerated one.
- `src/assets/aritor-signs.js` `hangingSign` builds a board on its iron arm, the same on both faces, into any kit. `street-signs.js` says where they go once
  every house, tree, lamp and board stands: `hangStores` gives each store `s.hang {x,w}` (`storeGround` builds it), `streetSigns` puts a board at the
  corners where named roads meet lanes and where a quarter begins. Both keep off doors, lamps, awnings and the wall across a narrow lane, and leave
  2.35 m or more under a board. Sizes are in `HANG`. Neither draws from the plan's random stream, so the city stays as it was.
- The open shop fronts of ordinary houses (about 1,950, nobody's in particular) hang out a small round board with a picture and no name (`roundSign`), one
  for each trade on their shelves, `WARES` in `houses.js`. Houses leave off the door hood or the lowest balcony that would hide a board, and no street's board
  hangs on a house whose upper floors jut out (`juts` in `links.js`).
- Public houses hang theirs with `X.hang` or a `hang` row in their descriptor (`aritor-civic.js`), guardhouses and market posts in their models.
- `nameStores` gives each store its `sign` key (taverns by quarter, no name twice). Nothing is lettered over a door: the hanging board is the only sign a house has. Everything else is
  a `sign` prop placed by `signsAndCurios` (`town.js`), which also fills `P.boards [{id,x,y,z,yaw,w,h}]` (blank notice boards; y the panel's middle) and
  `P.curios [{id,kind,x,y,z,yaw}]`.

## The climb, the cliffs and the gardens

- The palace stands at y 80 on the bay cliffs. `map.js` `RISE` gives the climb: the ground falls from the forecourt (y 70) and from every high cliff top
  inland at `grade`, capped near the harbor (`quay`). Main roads stay under 7%. Banks steeper than about 18% near the palace get trees, not streets or lots.
- A cliff face is a ramp across the exact shore distance with noise on it, so it follows the coast, not the 4 m grid. `ground.js` pushes
  buttresses out of it (outward only; the material is still read at the unmoved place) and paints the beds, which fade out before they could
  draw as stripes. Steep rock takes no shadow-map shadow (the map's unbroken face cuts teeth into it).
- **The view from the door:** `plan.js` `over(x,z,r)` is the height a thing may reach inside the opening from the arrival beach, as wide at
  every distance as the palace's 400 m looks from there (6.2 degrees). Inside it unbuilt ground is turf, lots lose floors or are left out,
  trees are kept small and no lantern stands in front of the palace from the door; the woods path runs beside the line of sight. A new tall
  thing must stay out of it (the plan test casts rays across the whole width).

## The hills

`HILLS` in `map.js`: each has a long side for streets and a steep green flank (`face`, `short`), and a `crown` radius nobody builds on. On top stands
a grove, a bell tower (`BELLS`) or a `mark`: `rotunda`, `citadel`, `beacon` (`CROWNS` in `aritor-monuments.js`, place id `hillmark`, seen from
everywhere). Slopes over 27% get no streets or lots; `SCARPS` are bluffs of 10-20 m. Nothing may stand higher than the palace's ground (80 m).
`ground.js` paints a bank by where it is: turf with treads and scars, rock ledges on open hills, a dry-stone wall in the town.
Statues are one-piece stone or metal: `mt.y` below zero on marble, stone, gadinium or wiver faces is `carved()` in `material.js` (streaks, lichen, patina).

## The country (`src/aritor/country/`)

The rest of Setil Island, about 190 square km, walked into through the West Wall's gate and flown over by the dragon: 16 estates, about 100 farms, a
village on the southwest cove, woods, vineyards, orchards and a knot of hills in the middle. The coast and the woods are traced from the
author's map; roads, hills and sites are ours, and **nothing out there has a name yet** (the map writes "village", "hills").

- **`map.js`**: coast, woods, `SUMMITS`, `ROADS`, where the estates and the village stand. To move or add something, change it here.
- **`plan.js`** `addCountry(P)` runs last of all in `buildPlan` and only appends, so nobody and nothing in the city moves and saves keep their
  meaning. It makes grids of `LAND` (height, shore, cover, fields), roads cut into the land, and the sites. `countryQueries(P)` makes
  `P.heightAt`, `shoreAt`, `coverAt`, `roadAt` answer over the whole island. City cells are 4 m, country cells 16 m; they meet without a step.
- **`sites.js`**: an estate, a farm and the village, each laid out in its own frame. Houses are ordinary lots (`P.lots` from `P.country.firstLot`), so
  they are drawn, lit, entered and lived in as the city's are. Chunks for them are numbered from `CITY_CHUNKS` (`chunkAt(x,z)`).
- **The village's tavern and shops** (`K.stores`; chosen at the end of `layVillage`): five of its houses are stores like the city's, the tavern on the green
  and, on the lane from the green to the water, `VILLAGE_SHOPS` (general store, baker, fishmonger, ropemaker). They are chosen after all else in the village
  and appended to `P.stores`, `district:'village'`, `village:true`, `look` the quarter their colors come from. The tavern takes a name the city left
  over (`spareTavern`), the shops their trade's word. The trade `general` is only here: six everyday goods (`goods.js`). Prices: `DISTRICT.village`.
  Keepers come last in `people/book.js`, so no name in the city changed. `P.districtAt` says 'village' there; `ways.js` `villageWays` is a street net of its
  own for asking the way, and the village's shops are lettered on the island's sheet (`journal/maps/setil.js`), not the city's.
- **`growth.js`** (`P.growth`): near a million trees and all vines, hedges, walls and fences, worked out a 64 m square at a time, always the same.
  Drawing, walking (`near`) and flying (`crowns`, `low`) all ask here. Never keep the lot.
- **`ground.js`**: a second clip grid with a lighter shader, left out where all is city or all is lake. `glsl.js` and `maps.js` hold the pictures.
- **`trees.js`**: whole trees close by, lighter ones, then leaf cards in 256 m tiles, then the ground's own raised canopy. **`crops.js`**: what stands in rows.
- **Fields** are found by arithmetic (`fieldAt`, `fieldSpot`): a turned grid of parcels per neighborhood, each with a crop (`CROP`).
- Models: `src/assets/setil-plants.js`, `src/assets/setil-buildings.js`. The journal's sheet: `src/journal/maps/setil.js`.

`node tools/aritor_country_test.mjs` checks land, fields, buildings, every road on foot both ways, growth, the draw and the dragon; with a file name it
also paints the whole island from above (PPM, a pixel a cell).

## The animals (`src/aritor/fauna/`)

What lives on Setil and in Aritor's back streets, besides the beasts in harness (`herd.js`), the padayipms and the tidewalkers. **There are no birds on
Setil, by the author's word**: only dragons and vine bugs fly there. (`plan.js` still draws the places of the old flocks, so nothing after them moves, and
then takes them out.) Setil's own small dragon died out long ago, so the wild ones are strays from elsewhere, in every color.

- **`places.js`** (pure): who lives where. A *haunt* is `{id,kind,x,z,r,reach,beasts}`; `around(x,z,out)` lists those near enough to be awake. They
  come from what is already there (pasture parcels, farm yards and pens, estate paddocks, the village, beaches, the city's lots by district, single tree
  trunks in the woods) or from a hashed grid (`wild`: deer glades, rabbit warrens, dragon roosts). Always the same; nothing is sent, so in a party
  each player sees their own animals about the same places. Only what a player has killed or taken is saved, until the next day ("Crime and hunting").
- **`minds.js`** (pure): `KINDS` has a row a kind: clips, speeds, how near one may come at a stand, a walk and a run (`shy`), what it does by day and by
  night. `onFoot` walks, grazes and bolts; `race` runs a band of horses along the beach; `roost` flies the dragons; `climber` and `bugs` live on trunks.
- **`index.js`** draws them in life.js's batches, a near and a far shape a kind (`DRAW`: how many, how far). A kind is sculpted the first time one is
  near, a couple of milliseconds a frame, so nobody waits for it and an idle kind costs nothing.
- **Models**: `src/assets/aritor-fauna.js` (goat, dog, cat, skotter, flomgogem, tree osk, vine bug, hive) and `aritor-fauna-wild.js` (pig, rabbit, deer,
  donkey, dragon), on the workshop of `aritor-beasts.js`. Colors are rows of `PELTS` there; `PELT[kind]` says which are whose.
- **Regions**: when the lands around Koran Lake are built, each gets **subspecies of its own**, at the author's wish: variants of these animals that fit
  the region. Give one its rows in `PELTS`, an option to the maker for a different shape (as `antlers` makes a stag), a row in `KINDS` and `DRAW`, and
  its haunts. The kinds here are Setil's.
- A new kind also needs: a row in `street/quarry.js` (what the hunt gets of it) and a `dead` clip and pose, `ASSETS`, a Mob Archive case (`src/room-mob-exhibits.js`), `SIGHT` in life.js, `SEEN` in room.js, a row in
  `src/journal/nature-species.js` with its `REACH` and `WILD` in nature.js, and its call in `VOICES` and `src/sfx/rooms.js`.

`node tools/aritor_fauna_test.mjs` checks who there is, that they keep to open ground and out of the lake, who runs from whom, the dragons' flights and
what a frame costs.

## Crime and hunting (`src/aritor/street/`)

`rules.js` holds the numbers, `crime.js` pockets, blows, those struck and the dead, `purses.js` what pockets hold, `perks.js` what the stealth and
hunting ranks do, `hunt.js` the animals; `room.js` builds them for whoever is not watching.
`node tools/aritor_crime_test.mjs` plays it through.

- **Who is never touched:** anybody staged or moved by an event, a job, the arena or the school, a street child guiding, other players and
  guests. Only the street's own walkers, people at their places, street children and guards can be (`life.own`, `life.borrow`).
- **Children** (`isChild`) can be picked, struck (25 hit points, they never fight) and searched, and die as anybody does, at the same odds, though
  no blood is ever shown of one. Up to two of the tough trades within 8 m who see a child struck turn on whoever did it. A street child struck leaves
  its pack (`urchins.hire`) and is gone once out of the player's sight.
- **Pockets:** crouch beside a person (1.6 m) and Use. It takes 1.2 s, staying crouched and within 1.9 m. The chance of being felt (`noticeOdds`):
  0.42 from behind, 0.68 the side, 0.95 the front, times the dark, a crowd (0.75), a guard (1.4), asleep (0.45); +0.08 for merchants and nobles,
  minus stealth, `sleight` and DEX, +0.2 for three minutes within 60 m of where somebody has shouted thief; 0.06 to 0.97. There is no cap: each
  person once a day, and what they hold varies widely (`loot`: about one in five empty, mostly a few setil, now and then much more, or a small good
  of the market into the pack). Felt: they shout, and it is a `steal`. Unfelt: whoever is turned your way may still see; a theft nobody sees is an
  open crime. A stall's goods keep the press first.
- **Blows:** `strike` (G, RT, HIT) with the worn weapon (the arena's `ARMS`, a bow, or fists), on foot anywhere in the city. A felled one lies 40 s,
  can be searched (`rob`) and gets up. The first blow is a `hurt` deed; a blow from behind that fells at once has no witness in its victim. Those
  struck run or fight back (the tough trades, and one in four of others); walkers who see it run; a borrowed walker goes on their way afterwards.
  `o.busy` in `life.near` keeps talk and jobs off them meanwhile.
- **Death** (`deathOdds`): whenever a blow fells somebody they may die of it: fists 0.05, blunt (warhammer, staffs, clubs) 0.25, bow 0.5, anything
  edged 0.6. A blow aimed at somebody already lying rolls again, 0.25 likelier. It is a `kill` deed (witnesses as for the blow, never the victim).
  The dead do not rise; the body can be searched, and is cleared once out of sight (45 m, or unseen 60 s) or the city's day ends. Whoever first
  sees it within 8 m cries out. A passer-by is just gone; the place of one of the book's people, or anybody at a plan spot or a beat, stands empty
  (`life.absent`) that day and the next. Then somebody else has it: another look (`life.lineage`), and for the book's people a new name under the
  same id, trade and home (`heir` in `people/book.js`), who knows nothing of the player (`society.forget`). A dead keeper's slate still trades.
- **How it looks:** `fists`, `punch`, `struck`, `fall`, `pocket`, `shoot`, `cut` and `swing` (and the gait `creep`) in `src/assets/person-acts.js` (every grown body), `dead` in `poseWalker` (deer, rabbit, goat,
  pig). One's own fists are `arenaThings.arm('fists')`, closed by `gripOf(...,{fist:true})` in `src/assets/own-arms.js`.
- **Guards:** one struck, or one who sees a blow or a theft that was noticed, gives chase whatever the wanted level (`watch.provoke`); a blow
  staggers a chaser, and a felled one is out of it. Caught with nothing owed, one is let off with a warning.
- **Health** is the player's `strengthOf` hit points, back at 12 a second after 6 s of peace. At none they wake before the healer's door, up to
  6 setil poorer.
- **Stealth** (`STEALTH`, `SKILLS.stealth`): learned by lifting, being felt, creeping past somebody who does not see (once a person a day), felling
  from behind unseen and shaking off a chase. Every rank: pockets 0.06 safer, onlookers and guards 10% and beasts 7% less likely to notice. Rank 1
  shows `hidden` or `watched` while crouching, 2 how a pocket looks, 3 a quicker hand, 4 twice the harm from behind, 5 the day's first felt hand
  passed off. The skills with `street:true` have their own heading on the journal's You page.
- **The hunt** (`street/hunt.js`, the list in `street/quarry.js`): every animal can be hurt and killed: those of the haunts (in the trees, on the hills,
  in the stalls), padayipms, tidewalkers, the bruskavs of carts, carriages and the village's carts, riders' horses and those tied at rails. Not the ferries'
  basodors and the fish, the post's and the metal dragon, the arena's beasts, or what a player or a friend rides. Deer, rabbits, dragons, flomgogems, tree
  osks, vine bugs, tidewalkers and padayipms are game; a back-street cat is nobody's; killing any other is a `steal`. One hit but not felled gets away (a
  beast in harness pulls on faster, a tied horse tosses its head). A felled one falls to the ground under it and lies until it is taken (Use) or left
  behind: a dead cart beast's driver gets down, a rider stands by their horse, a carriage stands where it is (others go round, whoever was aboard is put
  down) and is off the road until the next city day once nobody is near. Dogs, cats and vine bugs have nothing to take. What is killed or taken stays gone
  until the next city day (those of the padayipms, tidewalkers and carts are any one of many, so just gone). Crouching lets a player come more than twice
  as close (`fauna.hush`: true, or how much of the distance is left). The `hunting` skill (`street/perks.js`, `skills.js`): harder hits, the trail of a
  wounded one, a second hide, double harm to one that has not noticed, a quicker bow (`drawWait`), a trophy. `keyOf`, `find` and `apply` of
  `createHunt` name an animal and set it as told, for sharing it later. `node tools/aritor_hunt_test.mjs` hunts every kind.
- **In a party** (`street/party.js`, the room event `street`, docs/multiplayer.md) everybody sees what everybody else does: friends' blows, shots,
  pockets and searching as acts of their bodies (`actOf`, for `self/bodies.js`) with the sounds; arrows; puffs (red only with your own gore on);
  a shouted thief or cry of pain within 25 m. Those one player has hold of, and the guards after them, stand in the others' streets as the same
  somebody (their own of that id borrowed, or a body made from the same drawing seed), never two: the one who took hold first keeps them. A friend's
  blow on such a one is applied by the owner, who rolls the death, and the deed is the striker's. Picked pockets, taken animals and the places
  standing empty are shared (a friend's dead are not written into your save; their successor stays in the book until the city is left). Animals
  haunting within 150 m of two players are moved by the one with the smaller id, and a blow at one goes to them; a beast elsewhere shows as it is
  while hurt or down. Purse, skills, reputation, being wanted and the chase stay each player's own. A visitor who only watches is shown it all
  and tells nothing. `node tools/aritor_street_party_test.mjs` joins two worlds by a wire.
- **Save** `ariStreet`: `{v:2,day,picked,gone,crept,slip,dead:{place:{d,n,c}}}`: the day's parts are emptied on a new city day, the dead (200 at
  most) are kept; `d` the day of the death, `n` how many have died there, `c` how many successors have been settled. A v1 save still reads. Never
  written while watching.

## Greenery (trees.js, greenery.js)

`createTrees` also plants a small tree in every planter and market ring (the props draw only the stone) and owns
`createGreenery`: the island's grass (`grassField` in `island/plants.js`, with its own site shader) over a 128 m map of where
grass may stand, rebuilt a few rows a frame as the player walks and blank under every solid, lot, deck, stall, bed and stream;
and the island's plants (`islandPlant` in `assets/aritor-plants.js`) with reeds, ivy, weeds, pots, roots and a few palms
(the palace gardens and, rarely, a great house). Placement is by hashing, the same every time, and nothing has a solid.

## The mesh format

Everything solid, from a palace to a bucket, is a `BufferGeometry` with an index and:
`position` (3), `normal` (3), `uv` (2, **meters** along the surface), `color` (3, linear albedo),
`mt` (4): x material id, y parameter, z seed 0..1, w ambient shade 0..1;
`fc` (4): windows: x bay width in m (0 = none), y floor height, z wall height, w kind (0 plain, 1 shuttered, 2 arched, 3 tall palace, 4 slit, 5 shopfront below).
On a windowed wall uv starts at the wall's lower left corner seen from outside.

Material ids: 0 plaster, 1 cut stone, 2 marble, 3 roof tile, 4 timber, 5 gadinium (pale gold metal), 6 cloth (y = how far wind moves it), 7 dark glass,
8 faddras (glows red), 9 still or circling water, 10 leaves (y = wind), 11 lead or slate roof, 12 rough rock, 13 wiver (bluish metal), 14 skin/hide, 15 painted,
17 stained glass and 18 painted or carved murals (uv into the atlases of `sacred.js`; 18 reads `mt.y`: 0 paint and gold leaf, 1 relief, 2 a picture of light).

Marble (id 2) reads `mt.y`: 0 blocks on walls and floors and one piece elsewhere, 0..1 a fluted shaft (the width of a flute, 2πr/count), 2 a carved
frieze with gadinium behind it, 3 inlaid floors and coffered ceilings, below 0 a weathered statue. Fluted shafts and coffers glow warm at night, as if from braziers.

## Distance

- **Near** (chunk level 2): `houses.near(chunk)` builds one merged mesh; props, people, colliders live here.
- **Mid and far** (levels 1 and 0): every lot is an instance in a tile mesh, always loaded. The vertex shader reads the chunk's level from a 60 x 60 texture and
  collapses instances whose chunk is drawn nearer, so nothing can overlap, vanish or pop in at the horizon.
- Only near chunks and landmarks cast shadows. Farther streets are shaded by a rule: the lower part of a wall darkens as the sun sinks.

## Light at night

Lantern light on ground and walls comes from the plan's `glow` texture (fading with height above ground), scaled by `uGlowK`; the twelve nearest lanterns are real lamps.
Lanterns have pull-down shades: `shade` 0..1 lowers the shade and dims that light near an eclipse, when faddras burns too bright.

## Hours and dates

`skyAtTime(t)` (`hours.js`) is everything about a moment, `t` in Ari days; `skyState(step)` is the sky at each step of the dial from the
opening: step 0 = Sunset, the 17th of Sufin, 3853, the day after that month's eclipse (so Oboras's tide
walk, on the 18th at sunset, falls on the second evening; Kalon still glows, and the lantern shades hang about three quarters down). Steps go Sunset, Dusk, Night, Eclipse, Midday, Late afternoon, then around again.
Eclipse moves the calendar to the 16th of the next winter month whose eclipse is seen by day; Midday after it is the 16th of the next summer month.
There are no stars: the system sits behind a black veil.

Gado and Kalon are drawn by one enlargement at every hour (`drawnSizes` in `hours.js`, about 2.5x; a low sun swells and Kalon with it, and in the dark hour both are about 4x), so Kalon
always stands about 1.6 times as wide. In the dark hour it covers Gado wholly: a dark ember disc, a thin uneven red ring, and Gado's pale corona
about the sun behind it. Under the floating date stands `quarterLine` (`agravosk-system.js`), and the eclipse of mid Son is named the Wedan Eclipse.

### The running clock

One Ari day (23.42 hours) passes in `DAY_MINUTES` (30) real minutes spent in the city (`config.js`). A first visit opens at `skyState(0)`; a
later one on the morning after the last one ended (`visitStart`, `clock.js`). The room writes `'ariDay'` every minute and on leaving; watching
never writes.

- **What the rest of the game asks** (both on the room's state):
  - `S.time()` -> `{t, day, hour, frac, name}`. `day` is `floor(t)` (also the market's day), `frac` the share of it since midnight, `hour`
    the nearest named hour: 0 Sunset, 1 Dusk, 2 Night (until sunrise), 3 Eclipse (Kalon over more than half of a risen Gado), 4 Midday,
    5 Late afternoon, 6 Morning, and `name` its name.
  - `S.onDay(fn)` -> `off()`. `fn(S.time())` is called each time a new day starts, whether it ran there or the clock leapt.
- **Inside the city** a `skyAtTime` state is passed round every frame (`W.state`): `hour` for whatever keeps hours, and continuous `night`,
  `lamp`, `crowd`, `mist`, `gush`, `shade`, `tide`, `eclipse` for what should ease. `total` is the total dark: walkers, guards and carts stop and
  people look up. `jumps` counts leaps, after which the street may change at once; otherwise nobody appears or vanishes in view.
- **As night falls:** stall covers are drawn over one by one between `night` 0.64 and 0.94 (`drawCover` in `aritor-props.js`, run by `places.js`); a stall's
  price slate is laid down and taken in (`slates.js`); guards fetch and put away their lanterns out of view, and the light at their feet follows `lamp`.
- **The dial** (`nextHour`): on to the next named hour, never back; its Eclipse step goes to the next winter month's eclipse, and Midday after it
  to the 16th of the next summer month. While a job waits for a quarter, the Eclipse step goes to midday on its first day instead (see Jobs). Time runs on from there. It never stops at Morning.
- **The sky** (`world.js`): numbers follow every frame. The painted panorama is repainted a few tiles a frame for about 9 seconds ahead and
  melts in; the sun's and dome's light eases from one painting to the next, and the shadows' direction moves in steps of about a third of a
  degree. A leap freezes the old look until the new sky is painted, then changes over five seconds.
- **Parties:** the leader sends `kind:'time'` `{t,step}` every two seconds and whoever turns the dial sends `{t,step,jump:true}` after the old
  `'hour'` message; the host keeps `room.shared.t`, never an earlier one. A joiner takes it as it stands; after that a client behind hurries and
  one ahead dawdles, and only a gap of over 3 seconds is leapt. After a job's leap to its quarter the `time` is sent before the `'hour'`, so that
  nobody's own dial takes them past it. Poses carry `ct`. Older clients send and read only the dial's count.
  The first word of the leader's time after coming in is gone to outright (two who walk in together have no kept time to join by).

`node tools/aritor_clock_test.mjs`.

## Oboras's tide walk (`src/aritor/tidewalk/`)

A scene from the novel, played once per crawler (save `ariTideWalk`): at sunset on the 18th of Sufin, or the first later evening they are in the city at sunset. `tidewalk.js` is the pure logic (`room.js` only wires it), `script.js` the lines and how an answer is judged, `talk.js` the two persona sheets for open talk afterwards, `site.js` where the rocks stand and the way down (called by the plan). The rocks are `aritor-tide-rocks` (`src/assets/aritor-tiderocks.js`), always there.

Oboras and Janadine walk down from the lantern path, wait a while for a crawler who lags, and go on if ignored. At the rocks the crawler may answer aloud or with the talk button (the choices come round every few seconds); silent, Janadine answers. In a party the host runs it (`tide` room events). Tomah is waited for where it is rising; on a later evening when it is not up, that beat is passed over. The entry is written when the crawler hears them out at the rocks.

## The Bard's first appearance (`src/aritor/bardshow/`)

The novel's prologue, played once per crawler in the Public Square (save `ariBard`: `visits`, `on` the visit it waits for, one of the first three,
and `day` once it has been seen). From `WINDOW` (dusk) on, a fire burns there with a few people round it, put there while nobody looks (`unseen`).
When somebody comes within 22 m the Bard is there in a flash, and 157 seconds later he is gone in yellow and red leaves. Nobody came, or everybody
left before the Tryst: it is due again the next evening. It waits while Oboras walks. The small bard event (`events/bard.js`) is the same man on later
evenings and is held back until this has been seen (`allow` of `createEvents`).

- `script.js` is the telling: `BEATS` (lines, his gestures, what the crowd does), `THROWS`, `MUSIC`, and pure functions of the second: `stageAt(t)`
  (every body's place, size, form, arms, brightness), `fireAt(t)`, `bardAt(t)`. The words and the order of things follow the book; add nothing to them.
- `show.js` runs it: when it is due, people, lines, sounds, the light on them (one of `W.movingLamps`), the cake (`trade.gift('padorak_cake')`), the save.
- `site.js` finds the open paving nearest the middle of the square, clear of whoever always stands there.
- `src/assets/aritor-fireshow.js` draws it in three calls: flames, about 14,000 motes that each belong to a body (a ball of smoke at `f` 0, a figure at 1,
  loose dust at `d` 1), and the leaves. All shapes are made from a seed, nothing is loaded.
- A party (`bard` room events): the first `start` of a day wins, the leader tells the second it stands at, and the cake goes to whoever takes it first.
- `node tools/aritor_bard_test.mjs`.

## The author's words
Aritor is the world of Andrew's novel. His rule (Dec 30, his words): "don't soften anything from my books/notes without my express permission." So where a scene plays one of the book's:
- What the book has people say is said word for word. Fix a plain typo, and tell him which. A line too long for one caption is cut into two, not shortened.
- What the book has them do is done, as the book has it, down to a blow, a threat or a death. Names stay the book's.
- If something cannot be shown, or you think it should not be, leave it out of the build, say so and ask him. Never put something milder in its place on your own.
- What is added so that a crawler has a part in it is said to be an addition, here and to him.

- The live scenes were gone over against the book on Dec 30, and twenty-four places that had been made milder were put back on his word ("Restore all 24 in the next update").

## The Barbitseum (`src/aritor/arena/`)
The arena is walked into, and on game days there is a fight in it. The first is a Kirodon: a hundred fighters of five schools until half are down. Everything is in the arena's own frame (`shape.js`): the middle at 0,0, the chief gate toward local -z, angles as cos a on x and sin a on z.
- `shape.js` (pure): the numbers of the place, and `openArena(P)` -> `P.arena`, which takes the plan's one solid disc away and puts in walls, five gates with a flight each up into the seats, aisles, the nobles' box, the wall round the sand with ten mouths and their bars, four hills with one ramp each and the hundred stone circles. `walk.js` asks it first for ground and solids inside the outer wall. Townsfolk stay out (`off` boxes in the gateways).
- `kirodon.js` (pure): the fight as numbers. The leader steps it at 20 Hz; `K.ev` says what happened, `K.pack()` is about 1.1 kB and goes to the party four times a second. The story Kirodon (the first one anybody sees) also plays the book's own turn on the hill (`HILL`, `AFTER`: what happens by the second; `K.scene(q)` how the three of them are drawn, from that second alone, so everybody in a party sees the same): the hammer, the sword that breaks, the thrown spear, the boy who twists it, and only the horns end it. Those it names do not go down before it is over; the bookkeeper does.
- The first Kirodon's morning (`MORNING` in `script.js`, `morning()` in `games.js`): once, when a crawler walks in among the cells before `0.39` of that day, the first chapter is played there, from the bookkeeper at his bars to Barna's advice, about five minutes. It goes on without whoever leaves, and Ezonai is behind the bars afterwards either way. Each crawler sees their own.
- `script.js` (pure): days (`FIRST_DAY` the 18th of Sufin at midday; after the first has been seen, every other day), weapons (`ARMS`), a crawler's strength from their sheet and what they wear (`strengthOf`, read from the bag until the horn sounds; docs/aritor-bag.md), prize, the school's cut, the healer's bill, everybody's lines and looks.
- `games.js`: puts it together: the trainer, the cells and who is in them, names and weapons, the horn that frees the cells (`civic/arenacells.js` is the building), one's own fighting, what is heard and shown, being carried out or standing to the end, the stretcher bearers, the box, and the wait for the next game. Save key `ariKirodon`.
- `crowd.js` (thousands of seated people in two draws; the seats nearest the eye go to the lifelike crowd), `things.js` (bars, flags, the red light, the rolls, dust, stretchers, the weapon in one's hand; the hands on it are `held-hands.js`, `docs/hands.md`), models in `src/assets/aritor-arena.js`.
- Points: one for each fighter put down, three for whoever the tower's red light is on, two if they are of one's own school. Whoever keeps out of the fighting for some twenty seconds is named by the tower. Press strikes, Alternate blocks (it stops nearly all of a blow from the front).
- A crawler never dies here: they wake in the sick bay and Fayodan pays the healer from their purse, or writes it down (`debt`).
- Blood is off unless the player turns on "Blood in fights" in Settings (save key `gore`): dust otherwise. The setting holds for every game in the arena.
- A party: kind `games` in `door-rooms/aritor.js`. Only the leader may start it and say how it stands; the others send that they have put their name down, their guard and their blows. The leader's client finds everybody's place from their poses.
- Every other day has a game (`GAMES`, `kindOn(day)` in `games.js`). In a week of eight days: a Kirodon, a round of the league, the Battle of Vreh's Valley (a Kirodon until the game masters' letter has come to Tega), and another round of the league. The book's games come first on the days they need. Two more are held on days of their own (below). A new one is a pure module with the same face as `kirodon.js` (`F`, `ev`, `pack`, `place`, `strike`, `pose`), a line in `GAMES`, and its own lines.
- `node tools/aritor_kirodon_test.mjs` walks the building, runs the fights, and plays a whole day alone, watching, and as two.

### The Battle of Vreh's Valley
Three schools of forty play an old battle over again: Kalon as the militia, Fraya as bandits with bows, Tega as the rebels; it is over when one has lost twenty-four. It goes as in the book each time, whoever watches.
- `vreh.js` (pure): the battle in parts (`TALE`: march, clash, pact, twist, push, three, panther, head, call, ride, through, end). Two shield walls that turn round each other, Fraya's walk to Tega's back, volleys, the hatch in the sand with a herd of skizats and the Majan panther, Ezonai and Barna against the panther, and the stampede along a road round the sand (`roadAt`) that ends in Fraya's lines. `steps.js` is the walking it shares with `kirodon.js` (hills, ramps, people in the way).
- A crawler signs on with Fayodan as for the Kirodon, gets a long spear and a small shield, and has a place in the wall (`K.spot`, a ring on the sand). Two deeds of their own: `warn` (call out Fraya's turn) and `mount` (a skizat of the herd, then `steer` left and right). `carry` in `games.js` moves whoever rides. Points: 3 for the warning, 3 for drawing the panther's blood, 2 for getting up, and one for each fighter put down.
- Nobody is carried off while it lasts: they lie where they fell till the horns. `TELLS` in `valley.js` are captions for whoever stands near enough to see one killed.
- `valley.js` draws it: beasts are `fauna.guests` (animals somebody else moves), fighters are acts of `person-acts.js` (`spearwall`, `wallwalk`, `archer`, `saddle`), `valley-things.js` has the hatch, arrows and feather. Lines in `valley-lines.js`.
- The panther is `src/assets/aritor-panther.js`, fifteenth of the animals; it lives nowhere on Setil.
- `node tools/aritor_vreh_test.mjs` plays it for several seeds, with a crawler, and packed and unpacked.

### The game without a name (`suffer.js`)
Held once, on the first game day after Vreh's Valley, two days later (`rec.suffer`). The master of the games wants one battle shown the way the masters tell it: 110 people of the mountains in a wooden valley, and three schools with bows above them. Its name is the book's, The Rape of the Maja Mountains (`SUFFER.name`). There are children among the 110, as in the book (Andrew's word, Dec 30): every eighth, by a grown-up of theirs (`f.child`, `f.by_`), treated as everybody there is and given no moment of their own. It is no fight, and the game never treats it as one: no points, no prize, and nobody has a word of praise for a hit. Blood goes by the setting, as in every other game there; whoever only lies still leaves none.
- Parts (`TALE`): stand, up, bows, press, climb, eyes, flood, end, after. Fifty soldiers live, in every telling; it lasts about 104 seconds.
- A crawler has a bow, and an arrow goes where they aim it (`K.strike(id,{pitch})`), at whoever stands there, with no exceptions (Andrew's word). Shooting wide is the crawler's own choice, as it is Vandian's. They must be seen to shoot now and then (the tower's red light; any arrow will do), and they can do two more things, both additions to the book: `still` (look down and call to somebody by the wall to lie down and lie still: those are carried in alive, `K.spared`) and `push` (send whoever climbs back down before Kalon's officers see them).
- Of the fighters only Vandian, Barna, Sangi and Chosk shoot wide; the rest of Tega does not.
- That morning Kalri visits Ezonai's cell (`visits()` in `games.js`; the third word of a line in `SUFFER.visit` is what is done as it is said: the flat of his firesteel sword on Ezonai's fingers, the horn, turning back once), Vania and Aritea are outside on the benches, and the lounge has its own talk. `flood` (0 to 1) is the moment Ezonai feels all of them at once; `room.js` dims the screen by it. At the school he sleeps through the next day and wakes when somebody comes to his cell after noon (`aftermath()` in `school.js`). The visit and the whole waking talk (`SUFFER.visit`, `SUFFER.wake`) are word for word the book's, by Andrew's wish: leave them so.

### The Fourth Battle (`eclipse.js`)
The day of the total eclipse has a game of its own, once the one above is over: `eclipseOn(day)` and `eclipseDay(t)` in `hours.js` say which (day 312 is the first). Fayodan offers to let the days go by until that morning.
- It is a Kirodon (`createKirodon` with `cast`, `left`, `floor`, `think`, `spare`, `mark`) with a timber tower on the sand: whoever holds the tower at first light has won. Parts (`PART`): rush, hold, dark, loose, ring, calm, charge, fallen, flag, light, after. The dark lasts as long as the sky says; `games.gloom` is how little one sees at first.
- Three skotters are let out in the dark. A crawler can hold the rope of the one Ezonai calms (`steady`), and shout to the people on the tower (`warn`) before it comes down. 3 points each, and 1 for every ten seconds on the tower while Tega holds it.
- `node tools/aritor_later_test.mjs [suffer|eclipse|party]` plays both, for several seeds, with a crawler, packed and unpacked, and as a party of two.

Both stand on something built for the day: `stage.js` (pure: decks, ramps and rails as numbers; `A.setStage(kind)`, `A.stage`, `A.floor(x,z)`) and `stage-things.js` (what it looks like, the tower's fall and the flag). `later.js` draws what is special to either, `later-lines.js` has all their words.

### The league (`league*.js`)
What the arena lives on between the book's games: eight schools, two rounds in a week of eight days, eight rounds to a season, five schools in each round. The books give five schools and say there are others; Gado, Vando, Kagasti and Jada are the names Andrew settled on for four of the eight, and how each fights is in his plan. **Nearly every line, the men's names (all but Teg and Kagunde) and the patrons' are this game's, not the books'**, and `league-lines.js` says so at each place. What is his is Aritea's gift (below), from his outline, word for word.
- `league.js` (pure, all of it from the day alone, so that everybody in a party and every later visit agrees): `SCHOOLS`, `roundOn(day)` and `dayOf(r)`, `fixture(r)` (form, twist and the five), `roster(season)` (three men of each school that the city knows by name), `reckon(r)` (how a round went that no crawler saw; `outcome` puts what they did see in its place), `season(n)`, `ranked(n)` (the ten), the pool at the window (`rateOn`, `rateMan`) and what a man who is kept earns (`backingPays`). Before the first round the table stands as the book has it: Tega third, Kalon pushed out to fourth.
- The five schools with a gate of their own always come in by it, when they fight; the others get the gates that are free. Nobody rests twice running. On a day Tega rests nobody can sign on, and Fayodan says so.
- `league-game.js` (pure): a `createKirodon` with one of four forms. `half`: a hundred until half are down. `pairs`: eight of each, one against one, whoever is over gets the next; hitting another's man does nothing. `hills`: two and a half minutes, a point for each hill held every five seconds. `beasts`: twelve of each and skotters, until those are down. Twists: the tower's white light (whoever it is on is worth more), something let out of the floor halfway, a hill that counts double. And each school has its own way: Kalon throws oil, Gado nets, Tomah takes hills, Fraya shoots, Tega makes a wall, Vando gives ground and comes back, Kagasti comes up through the floor in smoke, Jada rides skizats. `MIGHT` in `league.js` is tuned so that rounds that are fought come out about as the reckoned ones do; if a school's way changes, count again how often each wins over a few hundred seeds.
- `league-show.js` and `league-things.js` draw it (fire, smoke, nets, flags on the hills, the light, a mark over the crawler's own opponent in pairs).
- `league-desk.js` keeps the crawler's book (`ariKirodon.league`): slips, the man they keep, their own points, what is owed them. **The window** in each gate (`WINDOW` in `shape.js`) pays from a pool and keeps an eighth, on schools and on men; whoever has signed on may bet on Tega or not at all. **Lord Ostrey** in the lounge pays better, throws dice, and it is against the rule: a guard who sees it costs one's name with the City Guard (`law` in `room.js`, a deed of the kind `lie` to Captain Thale). `menu.js` is the list all of it is chosen from.
- **Keeping a man**: food and the healer, or those and better steel, till the season ends, for a share of what he wins. It comes out about even on the average.
- **The ten**: whoever is among them has a patron's banner on the arena wall (`league-boards.js`, which also paints the slates at the windows and the table). A crawler who is one of them has their healer's bill paid and gets a little for standing. First of all the fighters at the end of a season: 512 setil, and Fayodan on what freedom is.
- **What the Veiled Mistress sends** (`VEIL`): two mornings after a crawler overheard Aritea and Vania, Vania asks them to carry a sealed purse to Fayodan. At the school he calls Ezonai over and tells him he has a sponsor (`SENT` in `school-script.js`), with the message and the better sword and coat he wears from then on (`GIFTED`, `patronsword`). His answer goes back to Vania, and in the box Kalri cannot believe anybody would, and Aritea smirks. The words in quotation marks there are his outline's: leave them so.
- `node tools/aritor_league_test.mjs [numbers|rounds|desk|day|gift|party]`.

### The lounge
Behind the nobles' gate (`GATES[1]`), under their seats: `civic/arenalounge.js`, dark and red (`light:2.24` in `material.js`), with dice, a bar, and Gado mirrors in the tables and on the wall.
- `gado.js`: all the mirrors show one picture, painted from one scope after another (the rim, over the walls, beside Ezonai, beside the panther) fifteen times a second, and only while the eye is in the lounge. `W.glass` in `world.js` paints it before the main pass; `life.js` then also gathers people the eye itself cannot see. The glass is brightened by the light on the sand.
- `lounge.js`: on the day of Vreh's Valley Aritea, Vania, Dantin, Yetan and Kalri stand at the middle table, talk before the horn and about what the mirror shows, and one of them leaves early. Up close Aritea is the shared model made of her (`npc-aritea.glb`), farther off a person of the crowd.

## The Tega School (`src/aritor/arena/school.js`)
The home of the Tega fighters, a walled yard off the great road (`civic/tegaschool.js` is the building: office, barracks with fourteen cells, mess, kitchen, armory, skizat stable, sauna, seven poles, the sparring ring, a well and Barna's corner). Everything is in the building's own frame.
- `school-script.js` (pure): who lives there (`NAMED`, looks and voices as in `script.js`), where each is at each part of the day (`PARTS`, `placeFor`), their sheets for open talk (`SHEETS`), the ladder (`LADDER`, `foeOf`), what a place on it is worth (`TERMS`), every line. `join` puts them in the city's book, so gossip, talk and the journal treat them as anybody; Ezonai only once a first Kirodon has been seen.
- `school.js`: the controller. Its people are guests of the crowd with a `person`, walk between their places over a grid of the yard's own solids (`way`), and are gone on the morning of a game. `topics`/`pick` add to the talk list (`more` of `createSociety`). Save key `ariTega`.
- **The lesson** (once a day, dawn until the late morning, in the corner by the skideram tree): stand, guard, strike, both. The first three each add a little to one's blows in a Kirodon.
- **The duel** (`duel.js`, pure): the first morning after the story Kirodon that is not a game day, after the lesson or once somebody is about later in the morning. `BEATS` is the whole fight as walks, holds and moves with times, so a place in it is (beat, seconds, what has been helped) and any client can stand anywhere in it. `ask` is what a crawler could do just now: call a warning, throw the rope (only from beside it), haul on it or call when, or step into the last blow. It ends the same way whatever they do. Afterwards Ezonai lies in his cell till the meal, and Fayodan reads the letter at the table.
- **Scenes played through** (`play(list,span)` and `acts` in `school.js`; the lists are `EVENING`, `WOKE` and `NIGHT` in `school-script.js`): a line, then the next, people sent places, a wait until somebody is there to see it. The evening after the first Kirodon in the barracks (Barna, Vandian, the twins, Teg), Ezonai waking after the duel, and the night of the feast: Ezonai leaves the table with a plate, talks with Teg at his cell, and then with Barna under the skideram tree. Each crawler's own; a scene waits for whoever wanders off, and is dropped when the clock leaps.
- **The feast** (`FEAST`, the evening after a Battle of Vreh's Valley the crawler was at; `vrehAt` and `rode` in the arena's save): every seat at the long table is taken, they toast Ezonai, tell tall tales, and Teg stands in the doorway for a moment.
- **The ring** (`bout.js`): the desert market's turn-based rules with a copy of the crawler's sheet, on the talk list. One bout a day with each. It costs and pays nothing but a place on the ladder, which lowers the school's cut and pays the healer (`games.js` `terms`).
- `yard.js` draws the rope, the swords on the ground and the well's jets. `aritor-skizat` is the animal (`src/assets/aritor-skizat.js`); the stable is a haunt whose beasts never leave their pens (`fauna/places.js` `stall`).
- A party: kind `tega` in `door-rooms/aritor.js`. The leader runs the duel and tells the rest where it is twice a second; the others send how they helped. Lessons, bouts and places are each crawler's own.
- `node tools/aritor_tega_test.mjs` plays a day at the school from the lesson to the top of the ladder, and the duel as two.

## The places of the side quests (`quest-places.js`)

There for everybody at any time; a job only changes a state. `P.quest = questPlaces(P)` (also `C.quest`) is the one table, pure, in world
meters; `quest-view.js` draws what it says and `version` counts the changes. `quest-ground.js` holds the numbers the plan itself needs.

- `windows[7]` `{god,temple,x,y,z,yaw,w,h,stand,strip,line,text}`: one window for each god, in that god's own temple, `stand` where one reads its
  strip. `inscribe(god,text)` writes other letters on it (drawn at load, `quest-view.js`); `null` puts the Koshid back.
- `roof` `{stairs[3],scope,desk,seat,center,y}`: the flat roof of the college's long hall (`college-roof.js`, `aritor-college.js`).
- `blossoms` `{beds[2],covers[6],cloths,gaton[],bench}`: the public garden by the palace. A cover follows the hour (drawn over the bed while
  the eclipse lasts); `cover(i,0..1)` holds one. Gaton flowers glow in the eclipse.
- `faddras[]`: stands in gardens and squares; `gather(i,on)` leaves the stubs, `ignite(0..1)` holds the glow the eclipse otherwise gives.
- `island` `{baskets[18],load(v),roots(v),pods.set(n),young(v),youngAt,landing()}`: the small farm, hung from its host by a rope bridge.
  `load` 1 is heaped, low and tilted, 0 spread, lifted and level; `roots` grow out of the rim; six pods go in the bed; `young` 1 is the new
  island beside it, with a plank. `P.float` carries whoever stands there, so it is walkable in every state.
- `reset()` gives everything back to the hour.

Models: `aritor-quest.js`, `aritor-college.js` and `ordusBasket`. Test: `tools/aritor_questplaces_test.mjs`. While somebody rides a carriage,
nobody on the street is drawn in full (`levels.options.most`, `carriage-view.js`): that view holds the whole city.

## Sitting (`sit.js`)

Benches (plan, gardens, the statue's ring), curio stools, and the stools, benches, settles, booths and chairs of stores and open homes.
Press by one looked at to sit (the room's `press` action), press or move to get up. The eye sits 1.15 m over the floor. A new kind of outdoor
seat can be a plan prop `{kind:'seat',x,y,z,yaw,h}`. Claims are sent to the party as `seat` room events; others are shown crouched on the seat.
`node tools/aritor_sit_test.mjs`.

## The visit

The room is `aritor` (`src/door-rooms/aritor.js`, the marble door with three rings; in the world it is the Door Between). `loads:true`,
`preload:false`; `warm` builds the plan while the door sits on a floor. The crawler arrives on the north beach beside the door, facing west into
the sunset, and leaves by walking back through it. The line in `FOREWORD` shows while the dark lifts, then the date floats up
(`announce(..., {drift,hold,fade})`), and again whenever the dial turns the day over.

- **Walking** (`walk.js`): ground is the higher of the land and any deck. A step is allowed only if the ground changes by at most 0.55 m, the spot
  is a deck or gentle land no deeper than 0.9 m, nothing solid holds you, and it is on the island. The West Wall is solid for all its length; its gate stands open. The rule reads the same both ways, so
  the way you came is always open. The jambs, dial, statue and boulders get colliders here.
- **The dial:** each use goes on to the next named hour. Its count of uses is kept with the party's time (`hostEvent`, `room.shared`).
- **Achievement** `aritorRing`: every 50 m stretch of Gado's Thoroughfare visited on foot, within the road, in one visit.
- **Metal dragon:** see the end of this page.
- **Sound:** `aritor-*` soundscapes in `src/ambience.js`, `aritor*` one-shots in `src/sfx/rooms.js`.
- **On the screen** (`words` in `room.js`): a line near the bottom names what use would do just now ("E talk to Maren", "E sit"), and the bottom
  left corner keeps the keys of the journal and the map in view (touch has its own buttons; a controller finds both on the pause panel). These
  only name controls. What a stall's goods, a street event or a curio is about stays for the player to find ("No hints", `docs/strange-doors.md`).
  While the reply list is open nobody else is offered a word ("talk to …" is hidden), and on a narrow screen (900 px or less) the keys give way to it.
- **The journal and its map** open here on every kind of visit, the Door Archive's too (elsewhere an archive replay has no journal).

Check it with `node tools/aritor_room_test.mjs` (`--node` for the walking half alone, a few seconds; the browser half needs a built `index.html`).

## The people (life.js, aritor-life.js)

Who each of them is, and what they make of the player, is under "Gossip and reputation" below.

- **Kinds** (`CITIZEN_ROLES`): 23 kinds of person with their own clothes, hats and tools; append new ones at the end (the index seeds each look).
  Far bodies are welded eight to a batch. Skin and hair are marked `mt.y` 1 and 2 (tinted per person, drawn smooth); uniforms and faction robes
  use `NODYE` so the per-person cloth dye leaves their colors alone. Tools are parts scaled to nothing except in the clip that uses them.
- **Lifelike**: every kind is in `LIFELIKE` (life.js) and drawn with the crowd's people (`docs/npc-base.md`), seated, at work, at play and
  carrying; the figures above show until its files have loaded. `life.actor({id,kind,...})` is a person an event moves, `life.near(x,z,r)` who is
  about (ids from the plan's spots and beats; guards carry `faction`).
- **City guard**: quartered tabard of deep red and gray, spear and round shield; after dusk one of a pair carries a faddras lantern that lays a
  pool of light. **King's Guard**: white and gold plate, plume, blue cloak, halberd. Patrols of two to four walk `P.beats` in step; posted ones stand at
  `guard`/`royal` spots.
- **Who is where**: by `P.districtAt`, markets and the palace; how full each `spot` is goes by act and hour (`BUSY`). Shops keep only their keeper
  at night, taverns fill, stalls close.
- **Walkers** have errands (beside a customer, into a shop or tavern through its door and out again), some go in company (children, servants).
- **Beasts** (`herd.js`, `src/assets/aritor-beasts.js`): horses in several coats and the bruskav, each one skinned coat with hair cards, a far shape
  and gaits timed by the ground they cover (`HERD_CLIPS`; a new kind needs a row there, caps, and `herdJobs`). Nothing on wheels goes alone: a cart
  has a driver on its box or a drover at the beast's head (`LED`: no reins drawn), a parked one a carter or a rein tied to a rail. Mounted guards
  ride `streets.rides` in twos, private riders alone.
- **Those who ask** (`streets.asking`) sit by temples, gates, markets and the harbor with a bowl; **street children** (`urchins.js`) keep to their
  ground in packs: `run`, `stall`, `game`, `hide`, `ask`. None are out at night.
- **Padayipms** (`padayipm.js`): each has a list of legs (`go`, `floor`, `climb`, `leap`, `rest`), and `think()` adds the next when it runs out: along a
  ridge, down a wall head first and up another, a leap or a glide to the next roof, lamp or tree, a squabble. By day, every half minute or more
  near a food stall, `raid()` drops one on the awning and the counter; the keeper turns on it (`onTheft`, act `scold`) and it eats its loot up high.
  Poses are in `POSE.padayipm`, their clips in `PADY_CLIPS`; `STRIDE` ties a clip to the ground covered.
- **Jobs**: everything that has to be sculpted, welded or baked is a generator in `jobs`, a few milliseconds at a time.
- Check: `node tools/aritor_street_test.mjs`, `node tools/aritor_beast_test.mjs` (the beasts' feet), `node tools/aritor_walk_test.mjs` (the people's).
- **Sound**: `aritor-market/college/villa/tavern/shop` soundscapes; anvils, boots, lute, laughter and hawkers come from where the people are.

## Street events (`src/aritor/events/`)

One descriptor a file (`_template.js`), listed in `index.js`: the ball game, a padayipm with a baker's loaf, a spilled cart, the priests of Gado,
the lamplighter, the bard's lights, a thief and the guard, a noble's carriage, the Barbitseum's horns, dice in a tavern, a duel, the census. The director starts one
every 1-3 minutes of walking, never the same twice running nor within 80 m of the last, out of sight, and ends it quietly once the player has gone.
People are `life.actor`; props and animals are `stage.js` (models in `src/assets/aritor-events.js`), drawn in the city's material. A party shares
one event through the room's messages (`kind:'ev'`; the host keeps the last in `room.shared.ev`): the start and seed, what a player does to it,
and where things stand according to whoever acted last. What the player does in one is a deed (`onDeed`, third person with `{name}`), and each
start is news for the neighbors (`onStart`). Fruit put back on the spilled cart stays there, and each cart is one good deed per player, at the
first fruit put back. The ball game always has the same two children, and the spilled cart the same carter. `curios.js` works the
gadoscope (hold use), flipper books and wishing basin of `P.curios`. `node tools/aritor_events_test.mjs` runs them all headless.

People of an event can speak (`ctx.say(name,line,actor)`: a caption within earshot, and a voice), say who they are (`actor({as})`, merged by
`people/passers.js`, so they can be talked with afterwards), be dressed (`actor({dress})`), put words to the press (`ctx.label`), leave news of how
it came out (`ctx.news(text)`, `@` for where) and help a job along (`ctx.lead(name)`, a step's `ways`, `jobs/rules.js`). `ctx.act(name,true)` tells
the party without taking over the clock.

**The duel** (`duel.js`) is the Law of Duel: two men of age quarrel, both consent aloud, a lord of law hears it and says the terms, people
make a ring, and they fight with swords or staves to first blood, or until one yields. Mortal combat is only ever a word of the law. The whole
of it is a timeline made by `duel-script.js` from what is sent to the party (quarrel, arms, end, number, the lord's way), so only its clock is shared; add a quarrel as a row
of `QUARRELS`. It wants a level place out of the way of `P.coach` and `P.beats` (`offRoads`). The player may ask and cheer; neither changes how
it ends. The moves are `src/assets/fight-moves.js` (pure: stances, footwork, strikes and what meets them; `PAIRS` share the moment they meet),
posed with hands and feet put where they belong by `src/assets/person-limbs.js`, and baked for the two bodies that fight as the acts `sword` and `quarterstaff`.

**The census** (`census.js`, `census-script.js`) goes to three to five doors of the common, old and slum quarters by day. `P.answering` (a set of
lots) opens a house's door for somebody else than the player (`home-stream.js`). A household is a row of `DOORS`. While a job step has
`ways.census`, the census taker's word finishes that step. `node tools/aritor_duel_test.mjs` plays both to every end.

## The metal dragon

One flying machine, hidden in a clearing of the woods west of the path from the beach (`P.den` in `plan.js`: the spot, its trees, a half grown-over
trail). Walk up to it to climb on; it stays wherever it is set down, and a new visit finds it back in the woods.

- **`src/flight.js`** is flying for any room: a profile of numbers (`METAL_DRAGON`: speeds, turning, climb, a ceiling of a thousand feet) and an
  `air` of four questions about the world. Another flier is another profile, another room another `air`. No three.js, no DOM.
- **`src/aritor/air.js`** is the city as that `air`: how high everything stands (houses from their lots, the great buildings read off their own
  models), where it is level enough to set down on ground or roof, how a rider stands beside it, walking about on a roof (never off its edge).
  `prepare()` is stepped behind the loading screen. Under a bridge or an arch is not somewhere to fly.
- **`src/aritor/dragon-ride.js`** is getting on and off, the camera from behind (`S.placeCamera`, asked by `rooms.js`; the camera key swaps it for
  the saddle through `S.cycleView`), sounds, drawing, and the party.
- **`src/assets/metal-dragon.js`** is the model (`dragonParts`, `dragonPose`).
- **Rules:** forward goes where the rider looks, back brakes, nothing held comes to a hover. Use lands at the nearest good spot, and any push of the
  stick takes over again. No landing on water or on boats. Low things are hopped over and walls slid along, so there is no
  crash. The lake wind turns it back `EDGE` meters past the island. Over the hills it may climb higher than the thousand feet (`air.ceiling(x,z)`). A dragon left on a roof with nobody near goes back to the woods.
- **Party:** one dragon, one rider. Room event kind `'dragon'` (`on`, `at`, `off`; the host answers a second rider `no`), kept in
  `room.shared.dragon`; everyone else works out where it is from the rider's own pose.
- The picture's temporal smoothing follows it (`post.follow` in `src/island/post.js`), or it would smear at speed.

`node tools/aritor_flight_test.mjs` finds it, flies it at random over the town, lands it, walks a roof and plays the party's two sides.

## The market (`src/aritor/trade/`)

Prices move with seasons, wars and shortages; goods are bought and sold at chalk slates by every stall and shop counter, and each market
square has a price board. See `docs/aritor-trade.md`.

## Gossip and reputation (`src/aritor/people/`)

The city uses the same engines as the desert market (`docs/gossip.md`, `docs/reputation.md`) on one book, `cityBook(P)`: everyone at a keep
spot, the guards, the first pair of each beat, the sergeants and captains, and a few children and a carter. Ordinary passers-by are nobody in
particular until the player turns to them (`passers.js`, "Talk" below). `society.js` runs it; `room.js` only builds it, hands it the press and shows its fade. Saved under `'aritor'` as
`{v:1,gossip,rep,book}` (`book` is the small copy of the people met, for the journal).

Besides the counters and posts there are **seats** (`people/seats.js`, `seatPeople(P)`, the last step of `buildPlan`): outdoor spots that get
`who` and `named:true`, so `life.js` always peoples them by day. Priests pray (one by the Public Square), scholars read in the College Quarter,
sercies stand about there, a fruit seller keeps a basket by the Public Square (on the
guardhouse's leaning spot), and the harbor master, ferryman, Sobellian trader, farmer, laborer and a follower of the bouts have theirs. It uses no
dice and moves nothing. New kinds `priest`, `scholar`, `sercie`, `worker`; new factions `temple`, `scholars`, `sercies` (none is law). Priests
have their own voice; sercies have their own hellos and otherwise talk as scholars do. Sercies are the kingdom's stone wielders: they use
powerstones, guiding the stone's power and having none of their own (a stone can be taken from one), some are healers, they wear dark blue
robes with white stripes, they serve on the northern front, where acolytes also go, and their seat is Sercie Tower, on its rock in the bay
("Sercie Tower" below). Lines touch on this lightly and claim nothing more.
Generated names are Koshan: about a third carry a Holy Name (`HOLY_NAMES`, shared, never by neighbors), and last names
(`lastName` in `people/book.js`) come from a place, a trade or a byname; at most one in eight ends in -son, and somebody already met keeps theirs
(`keepNames`).
Person ids are spot ids and stay; a save made earlier keeps its old names in its journal copy until the next visit.

- **Talk:** use while looking at anybody (2.3 m; 3.2 m across a market stall), in the same room and on the same floor. They greet and the reply
  list opens ("Open talk" below); walking away ends it. Everybody refuses the hated, and somebody asleep is left to sleep.
  From wanted level 2 whoever has a reason to know the player is wanted sends them away: they say so (an enemy of the state is refused
  outright) and there the talk ends, with no list and no news. Everybody else treats them as anybody not wanted. A reason is any of:
  being the City Guard or King's Guard; having seen, suffered or heard of one of the crimes not yet paid for (so it spreads with the
  gossip; "someone robbed me" names nobody and does not count); or standing within 12 m of a poster that is still up (`POSTER_NEAR`),
  so tearing one down helps. Whoever has sent the player away knows them for the rest of the visit; a paid fine clears it. A guard at a
  post can still be paid the fine, paupers take alms (the use key), and a street child who sends the player away still takes a gem by
  the same key. Keepers go on trading until the player is an enemy of the state or hated.
  The door, the dial, a curio and a street event's target take the press first.
- **Passers-by:** a grown passer-by becomes a lasting person on the first press (`made.js`, "The crowd" under Jobs). Everybody else, and
  everybody once that list is full or when spoken to aloud (`passers.js`; the reply list opens on them too), is given an entry in the book for the visit: a Koshan name, a role
  and a line about their work by kind (`WALKS`; add a row for a new kind), traits and one detail, from the hash of who they are. The same body is
  the same person while it is about; whoever stands at a spot of the plan is the same on every visit. They have no ties and no news, they are
  hidden from anything that lists `book.people`, and nothing of theirs is saved or put in the journal. `node tools/aritor_passers_test.mjs`.
- **Remarks:** now and then someone close says something: more often a piece of the day's news, which counts as heard, else something about
  the player from what they have heard and how the player stands.
- **Alms:** use on a pauper or a beggar gives one gem, once a person a visit; after that, or with an empty purse, one talks with them. A street
  child is talked with: with a hand out, "Give them a gem" is the list's first row. Alms lift the city's regard (and each faction's) to 20
  at most (`ALMS_MOST`, well liked); past that it takes jobs and help: about 9 jobs to be respected and 18 to be beloved from nothing, 4 and
  13 after alms.
- **Stalls:** crouch at the customer's side of a stall and use it: something small, 3 setil into the city purse (`STALL_PAY`; never a gem).
  A robbed stall stays robbed for that city day (saved as `stalls`). The keeper and
  whoever is near may see (not if turned away; night and a tight crowd help). Unseen, it is a crime with no name until someone works it out.
- **Their own news:** nobody passes on news that names them. Whoever the player did something to says it in the first person ("You took a
  fish from my stall. I have not forgotten.").
- **Witnesses:** an unnamed City Guard counts as the nearest post sergeant, an unnamed King's Guard as the royal captain, and passers-by
  together as one nearby shopkeeper.
- **News:** a street event that starts near named people becomes something two or three of them talk about; told to the player, it goes in
  the journal as "Talk of the town". The market's news is not in the gossip web: it travels by word of mouth (`docs/aritor-trade.md`).
- **The law** (`watch.js`): at level 1 guards keep an eye on you. From level 2 posters go up on the notice boards and one City Guard
  (two at level 3) runs after you: faster than a walk, slower than a sprint. Get 45 m away or out of sight for 10 s and they give up. Caught,
  the fine is taken from your gems, then from the city purse at 8 setil a gem (`GEM_SETIL`), and you are set down before a guardhouse; what
  neither covers stays on the books, 9 at most (watched, so it cools off). At a guard's post you can pay the bounty yourself, with setil for
  what the gems do not cover. The King's Guard
  warns at levels 1 and 2 and joins only at level 3. No chase in the first 8 s, while flying, watching or leaving. A blow, or a theft a
  guard sees noticed, starts one at any level and at once ("Crime and hunting").
- **Posters** (`posters.js`): one merged mesh over `P.boards`, drawn with the sign material and the poster's own texture (same program, so
  nothing compiles during play). Use reads one; use again soon after tears it down for the visit.

**Parties:** each player has their own reputation, saved on their own machine; the guards chasing one are seen by the others ("In a party" above).
Spectators have none.

### Asking the way (`where.js`, `directions.js`, `asking.js`, `guide.js`, `ways.js`)

Anybody in the city can be asked where something is: "Where can I find…?" in the reply list (a list within the list, `replies.js` `menu`), or any
sentence spoken or typed that asks the way ("where is the nearest barber?", "how do I get to the Temple of Kalon?"). It needs no AI: `chat.js`
`answerWay` takes such a sentence before the exchange does, when it names something `where.js` knows. Anything else is ordinary talk.

- **What there is** (`where.js` `createPlaces(P)`): every trade, the taverns and family shops by the name on their sign, the markets, the seven
  temples, restrooms, bathhouse, healer, inn, guardhouses, carriage stops, the ferry, wells, the great buildings, the schools and the quarters.
  Names come from the signs and from what the journal's map may show, so nobody tells of anything hidden. A new kind of place is a row there.
- **The way** (`ways.js`): over `P.lanes`, the points of the streets joined where streets meet, great roads counted shorter because they are easy to
  find; then walked in half meters with `createWalk`'s own rule, round what stands in it, striking out a stretch that cannot be walked. It
  keeps to the side of the great roads. The network is made the first time anybody asks (about a quarter of a second, in slices), an answer then
  takes some 40 ms, and `asking.js` gives it 4 ms a frame.
- **The words** (`directions.js`): of the three nearest as the crow flies, the one nearest on foot. The way becomes a few straight stretches; each
  is told by the side it starts on, the compass, what stands at the corner (or paces, 0.8 m each) and the turn; at the end which side it is on and
  what is next to it. After three turns, or over 1300 m, they tell the first part, where it lies and to ask again, and a carriage where one
  calls near both ends. They point the way (`life.js` `show`), and the words stay up for a while when the player walks off.
- **Who will not** (`asking.js` `wont`): somebody the player was rude to (their own feeling below 0), anybody when the city thinks badly of the
  player (disliked or worse; wanted, where they know it; a guard already at level 1), the King's Guard on duty, and the **gruff** (`lines.js` `gruff`: about one
  grown person in six, by their nature; never a tavern's host, a priest or a child). The last two help somebody they like, the gruff in as few words as
  possible. Gruff people also greet gruffly and their persona says so.
- **A street child leads there** (`guide.js`): "Take me somewhere, for a coin" on any of them. 2 setil up to 300 m, 3 up to 700 m, 5 up to 1500 m, and no
  farther; half when they shake on it, half at the door. The child leaves its pack (`urchins.js` `hire`), runs ahead at the player's pace, waits,
  calls, says a word about what they pass, and holds out a hand at the end: use pays. Walk off without paying and it is shouted down the
  street: a `lie` deed, seen by whoever is near. Lose them on the way and they go home with the first half. Friends in a party see the child stay
  with its pack.

`node tools/aritor_directions_test.mjs` asks for everything, walks the ways and follows a child there.

What is said, and every way told, goes into the journal's Conversations (`talk-book.js`; `docs/journal.md`). The first three times, the words that stay with the player as they set off say so.

### Curses and sayings (`oaths.js`)

What people of Ari say in the books when something falls on their foot, laid over the hellos, remarks, reactions and everyday lines
(`lay(table,more)`), about one line in three. "Stones!" and "Kalon's fire!" are anybody's (children keep to "Stones!"), "mucking" is rough company's, and
priests say "Praise Gado" and never curse. Personas are told how they swear, so the AI does too. Only what the books say goes in here.

### Open talk (`chat.js`, `talk.js`, `everyday.js`)

Everybody can be talked with, through `src/conversation.js` (`docs/conversations.md`).

- **Personas:** `createPersonas(book)` makes each one from the book and their id: place, story (their details), a plain manner (by kind and
  traits), opinions, what they know (their ties' notes), two everyday lines a category (`everyday.js`: grown people, children and guards have
  their own; counters add a line about the trade, priests, scholars, sercies and workers one about their work) and an `about` row for each tie, in the first person. With no AI those lines are the answers.
- **Out loud:** with the microphone on, people within 5 feet hear the player (the 3 nearest at most; across a stall's counter counts),
  not through the wall of a store or a home, not a guard giving chase, nobody while flying. They stop, face the player and answer in turn. A question after news ("any news?", "heard anything?", "any rumors?") put to someone with an unheard story gets that story,
  and it goes in the journal. When whoever was spoken to will not talk (the player is hated, or they know the player is wanted), they say so
  and nobody answers for them; others who know it keep quiet. Children are captions only.
- **The talk button** (`replies.js`): they greet (the first time with their name and role; someone talked with on an earlier visit greets from
  what they remember) and a reply list opens low on the screen: three replies (`docs/conversations.md`), then the topics that still have
  something behind them ("Heard any news?": a story first, then the town's talk; "Tell me about yourself"; "Who do you know around here?") and
  "Where can I find…?" (above),
  Speak, Say something… and Goodbye. The player keeps looking and walking: number keys, or arrows / d-pad and Use, or a tap; T types. Use picks a row only while the player is turned to whoever the list is open on; turned to anything else, it shuts the list and does that. It
  shuts on Goodbye, Q / B (Esc too when the page gets it: with the mouse captured it pauses instead), walking off, a press toward something else, a chase or taking flight. The panel shows their latest line, so it
  is not captioned too; others chiming in are. Nobody who refuses to talk gets a list. Remarks in passing wait while anybody is talking.
- **Memory:** saved as `talk` beside gossip and reputation, the 60 most recent people actually talked with. What `/notes` finds goes the
  market's way: news into the web, facts onto the profile, and kind or rude words as a deed, once a person a visit.

`node tools/aritor_talk_test.mjs` checks the personas and a talk headless.

`life.js` gives this `near(x,z,r)` (with `person` and `yaw`), `borrow(id)` / `giveBack()` (a guard taken out of the drawing and given back),
`attend(id,x,z,seconds)` (turn to whoever is talking), `show(id,x,z,seconds)` (point somewhere) and `personOf`. `node tools/aritor_society_test.mjs` lives a visit headless.

## Jobs (`src/aritor/jobs/`)
Work for a visitor, apart from the desert market's quests (nothing calls `useQuests`; of the desert crawler only the gear is shared, see
`docs/aritor-bag.md`).

- **A job is data.** `ready/<id>.js` (14, in the Dirt, Copper, Silver and Gold tiers) and `quests/<id>.js` (the six side quests): `{id,title,tier,giver,paper,steps,rewards,lang?,note?,folk?}`; register it in that folder's `index.js`. The step kinds and fields are listed at the top of `rules.js`. The game sets pay: setil through `trade/account.js`, XP to a skill in `../skills.js` (XP by tier, `PAY`).
- `rules.js` (pure: state, checks, deadlines), `engine.js` (actors, things, presses, pay; no THREE, no page), `places.js` (names to spots), `spots.js` (the side quests' places, read from `quest-places.js`), `places-state.js` (below).
- **Pay** is the tier's setil (Dirt 16, Copper 32, Silver 60, Gold 104) plus about 2 setil for each estimated minute of travel, at most 80 more (`pay.js`, `MOST_EXTRA`). The estimate takes the job's own places in the order written, starting at the job board: straight lines x 1.3 at 7 m/s, and 210 s for every ferry crossing. It is fixed when the job is taken and saved; the board's paper and the journal show the same number, and a save cannot raise it above what the city reckons.
- **Checks:** a check on a person or a thing can be tried once per city day (a turn of the dial counts as a new one); each earlier try adds +2. A failed lift (`from`) can be tried again after 60 seconds. The failure line says when, and pressing sooner says so without a roll. What was failed is kept by job, step and part (`tried` in the save), so giving up and retaking brings no fresh try. A passed check's 4 XP is banked in the job (`bank`) and paid with it, in the one "Job done" message; giving up loses it. Science (Kalon), religion (the windows), survival (the sparks' third stalk) and perception (the lost parcel, the crown mark) each have a check, DC 9-10.
- **Waiting for a quarter or an hour:** a `reach` or `hour` step that cannot be done yet says why once, on getting there. While a taken job's open step waits for a quarter (The day nobody signs: Wedan), the Tryst dial's step to the dark hour goes to midday on that quarter's first day instead (`nextHour(t,wanted)`), and on as usual from there.
- **What a job changes** at its place (the windows' lines clear to a reader of Koshid, stalks cut, beds covered, baskets moved, roots, pods, the young island) is worked out each frame by `placeState` from the jobs' saved state alone, so it is back after a load and gone for a crawler without the job. A finished island keeps its roots and the young one. A step a change hangs on has a `tag`. A party hears it every couple of seconds (room message `quest`) and each sees the most anyone there has done. A step with `from` is a carry: press there, then at `at`.
- **The board** is the `P.boards` board nearest the Public Square (the wanted posters take the others). `board.js` draws it and the paper taken down; `visit.js` aims and presses. Use a paper, use it again to take it; twice to give one up; walking off puts it back. Progress shows on the journal's Quests tab (`journal.js`). Save key `ariJobs`.
- **A made thing with the pay**: some papers (all of Gold's, fewer below) name a thing made for that job, handed over as `award(job)` when it is paid (`items/stock.js` `prizeFor`, `docs/aritor-items.md`). A job that pays in goods has none.
- **The day's troubles** (`made.js`): on each new day up to three, from four kinds, ready-made at once and rewritten by the AI in idle time (forge task `ariJob`). `cleanJob` checks everything from the AI, a save or the party: a `reach` of a person becomes a `talk`, Silver and Gold need at least three steps (one already under way in a save is kept), and an AI answer cut to its first four steps must still end with the giver. Each starts as a lead in its giver's head and reaches the board the next day, or as soon as the lead is heard. In a party the leader's list is everybody's (room message `jobs`).
- **The storyteller** (`story.js`, `visit.js`) sits in the harbor tavern nearest the fish market. Tales are made by `market-episodes.js` with `setting` (tasks `ariPremise`, `ariEpisode`, `ariJob`); without the AI, a ready-made one. A tale told again after it was finished is a new job (`tale-x-2`, ...), and the teller does not offer the last one told over again.
- **Languages** (`tongues.js`): Koshan, Worldspeech and one's own people's tongue are understood; the rest read scrambled (the market's `seen` with `ARITOR_SETTING`). Primers and grammars are sold at a stand by the book market and one by the library. Save key `ariLanguages`.
- **The crowd** (`../people/made.js`): use a passer-by and they become a person (name, trade, district, family, a tie, a secret; forge task `ariPerson`, ready lines without the AI), kept for this crawler (`ariFolk`, up to 40).
- Check: `node tools/aritor_jobs_test.mjs` (in `room_check`).

## Who the crawler is (`src/aritor/self/`)

Who one was in Ari before Aritor, saved under `ariCrawler` (`SELF_KEY`, in the save slot like other progress). It is not the desert market's
crawler: no stats and no gear (what one wears and carries is `docs/aritor-bag.md`). `{v:1, made, at, name, people, sex, answers:{home,work,family,why,want}, language, skill, history,
ties:[{name,who,note}], secret, by:'ai'|'lines', look}` (plus `seed`, its own starting look, and `own`, the name was typed). A draft is the
same with `made:false`. `cleanSelf` is the only way in: whatever a save holds comes out safe or not at all.

`sex` (`'m'`|`'f'`, `setSex`) decides what is offered: the figures (`bodiesFor`, from `BODIES[].sex`), the hairstyles and facial hair
(`NOT_OFFERED` in `self/look.js`: no top bun for a man; no shaved head and no facial hair row for a woman), and the first names (`firstNames`:
each people has names for men, for women and for either; ties may be anybody). The AI helper is told "a man" or "a woman". A save from before
the choice takes the sex of its figure, and a crawler already made then is otherwise left exactly as they were.

A look dealt for a sex reads as it (`defaultLook`): a woman's features are soft and her jaw, chin, brow ridge and brows at most about the
middle, a man's features strong. A woman's figure follows her age (`femaleBody`: the apron dress, or for a face past the middle of the age
slider the shawl, an older figure) and her hair is mostly long. Every slider and figure can still be changed freely.

- `cultures.js`: twelve peoples (`CULTURES`, the ids of `PEOPLES` in `assets/aritor-people.js`, which holds their looks), each with its
  home language, how townsfolk first take it (`treat`), name parts, five ready answers a question, and the ties and secrets used without
  the AI; `BACKGROUNDS`, the kinds of work, each with a skill and a contact. Lines here never speak of the night sky or wet weather.
- `self.js`: the draft and its changes, the limits and the filling in. **Nobody is royalty, one of the Arilon or one of the book's cast**:
  such claims are refused in words from inside the world (`refusal`), while honest work near them ("cook in the king's kitchen") passes.
  Names the game makes up also avoid `NAME_BANS` (the townspeople's `BANNED_NAMES`, the cast and the gods).
- `fillIn` asks the AI helper (task `ariSelf` in `src/ai/forge-tasks.json`, player text quoted as data), checks every field and mixes in
  ready lines for whatever is missing or unfit. It never fails and never waits more than half a minute.
- In the city (`people/society.js`, option `self`): the crawler goes by this name, two or three neighbors hear once that somebody new is
  about (`selfLine`, never the secret), a people is first taken a little more or less warmly (what someone will tell, and a remark or two).
  Reputation is untouched and nobody is turned away for it.
- **How they look to others** (`bodies.js`): friends, and the player in the J views and from the dragon's back, see the person made in the
  threshold, drawn by the city's crowd (`life.guests`), not the crawler's old figure. A party is told each one's people and look once (room event
  `self`, kept by the host in `room.shared.selves` for late comers). The old figure shows until the crowd's models are in, and for a friend
  whose game does not say.
- The journal's You tab has it all under "In Aritor", the secret too: it is the player's own book.

`node tools/aritor_self_test.mjs`.

## The threshold

A crawler's first visit (no made `ariCrawler` in the save) does not open on the beach. It opens on still black water under a violet-black
distance, the marble door behind, a tall mirror and a marble slab ahead (`self/threshold.js`; what stands there is `self/place.js`, the
writing on the slab `self/slab.js`). The player walks and looks as anywhere else (AGENTS.md "Shared-world interaction"): aim at the slab and
use it, or tap it. Walking back through the door leaves; the draft is saved as it goes.

- **Pages:** People (Male or Female at the top, then the twelve peoples with arrows or by name, and "Choose for me", which keeps the sex if
  one of the two was pressed this visit and otherwise picks either. Changing sex keeps written answers, a typed name, coloring, age, dyes and
  height; the look shaped for each people and sex comes back), Story (the five questions: arrows go through the ready answers,
  use writes one's own), Face (the mirror's Lifelike sliders, `createFaceTab`), Clothes (figure, dyes, height), Name ("Let the water tell it",
  then "Step through"). Every page works by aim and press alone, and what is not typed keeps its ready answer.
- **Typing** is one box in the HUD (`bzSay`, as in the market): Enter keeps, Escape drops, and so do its two buttons. A press or tap while it
  is open keeps the words first, so a pointer-locked mouse and a controller need no buttons. No key pressed in it reaches the game.
- **The mirror** shows the person full length, drawn to a picture (the market's simple figure until their files are in). On the Face page the
  lifelike head and shoulders fill the glass instead.
- **The look** (`self/look.js`, pure): each people's row in `PEOPLES` makes a starting face, and `lookOf` turns that same face into the tint,
  hair and face morphs of the body, so both pictures are one person.
  The figure wears the hairstyle picked, with the face page's own locks (`src/assets/figure-hair.js`; the buzz cut is the crop cut to a
  fuzz), in the mirror and in the city; far off, only long hair is drawn differently (a plain curtain). A dealt look still takes the figure
  whose own hair suits it (curls go with the merchant). Townspeople keep one head of hair a body.
- **In talk** the AI hears the crawler's name, people and work (`selfWhat`, "a Koshan dock hand"), never the secret (`people/chat.js`).
- **What "Choose for me" keeps:** answers and a name the player wrote. A telling still under way is dropped if the draft changes under it.
- **Loading:** `S.ready` resolves as soon as the threshold can be drawn, and the city builds behind it in small slices. "Step through" opens at
  once if the city is up; if not, the slab says it is still waking and it opens by itself. A made crawler, and a watcher, never see any of it.
- **In a party** the others see somebody still in the threshold as standing by the door.

`node tools/aritor_threshold_test.mjs` (`--node` for the slab alone, which `room_check` runs; the rest needs a built `index.html`; `--shots DIR`
takes the pictures).
