# Made things in Aritor (`src/aritor/items/`)

Weapons, armor, clothing, rings, lamps, charms and keepsakes without end. There is no list of them: each is put together from a shape, what it is made of, up to two marks that set it apart, where it came from, how fine it is and a seed, and gets a name, a story, a price, tags and what it does from those.

| File | What it does |
| --- | --- |
| `parts.js` | The parts and the words: 65 shapes, 62 stuffs, 39 marks, 16 origins, quirks, tales, names. Pure data |
| `make.js` | Rolls one (`roll`), reads one (`madeOf`), and holds the rules for how strong one may be. Pure |
| `stock.js` | Where they turn up: at keepers, with a job's pay, on the beach. Pure |
| `words.js` | The AI's part: a name and a story for the finer ones, checked. The save `ariMade` |
| `visit.js` | All of it in a visit; `../bag/visit.js` shows, buys and sells them |
| `finds.js` | The crates on the shore |

## A thing is its id

`ari1-` + shape + stuff + mark + mark (two letters each, `oo` for none) + rarity (0 to 4) + state (`n` new, `u` used, `d` out of the lake, `h` the crawler's own work, `docs/aritor-craft.md`) + origin + `-` + seed, such as `ari1-swtstgke3ngu-abc`. `madeOf(id)` works the whole item out from that, the same on every machine. So the crawler's save holds only ids, as it does for everything else, nothing can be lost from it, and `itemOf` in `src/market-library.js` (which asks `madeOf` last) makes the desert market, the journal, the arena and a friend's game know every one. An id that breaks the rules below is nothing at all: a changed save cannot make a better sword.

**The two-letter keys are saved. Never rename, reuse or drop one, and never change what `R` is asked for before a name in `nameOf` without thinking: the names of things people own would change.** New parts can be added freely.

They stay in Ari and with the crawler. No loot box or library page of the desert market holds one (`lootTier:'none'`), and the maze never sees them.

## How strong one may be

The game sets every number; no AI does.

- **Points:** Common 0, Uncommon 1, Rare 2, Epic 3, Legendary 4. A shape may cost some (a longbow 1, a maul 2), and so may what it is made of (tomatite takes 1 off each hit, firesteel burns). The rest goes to the marks: a stat +1 a point, one armor, a d4 to hit or to harm (a d6 for two), one resistance, another kind of damage.
- **Plain things** do their own one thing for nothing. A plain coat or ring has +1 of one stat, and that counts from Uncommon on.
- **Caps** (`STATS_AT`, `ARMOR_AT`; the stuffs' own powers stay inside them): +2 of a stat at most, each stat on three of the eight slots only; armor 2 on the head, 3 on the chest, 1 on legs and feet, 2 on a shield; 1 off each hit, on the chest or a shield.
- Measured against the desert market's own things with its own yardstick (`itemScore`), a rarity is worth about the same in both. A crawler dressed at random in Rare things from head to foot has armor 17.5, in Legendary ones 18.6; in the best of the desert market 20. In the Barbitseum that is 32 to 35 a blow (33 for the desert's best).

## Ari's own metals

Iron, copper and bronze make the plain things. From Uncommon on, a weapon or a piece of armor is as often of one of Ari's own metals (`ari:1` in `STUFF`, `ARI` in `make.js`), and each does something of its own, for one point of the rarity:

| Metal (key) | On | What it does | From the books | Made up here |
| --- | --- | --- | --- | --- |
| Trostium (`tt`) | axes, maces, hammers, mauls, spears, broadswords, greaves | +1d4 damage; greaves +1 STR | Tega's metal, gray, durable, shatters easily; "it punches harder than it should", so it is used for warhammers | the STR on greaves; its use on spears, axes and broadswords |
| Festra (`fe`) | knives, daggers, short swords, scimitars, spears | +1 DEX | an alloy of frolt and aluminum; metal dragons are aluminum and frolt | weapons of it, and that they are quick in the hand |
| Firesteel (`fs`) | any metal weapon, from Rare | Fire damage | faddras, tonac and iron; always hot, glows dull red, very costly | nothing |
| Tomatite (`tk`) | mail, scale vests, breastplates, shields, helmets, caps | 1 off each hit; on the head +1 armor | Tomah's metal, the "shield-metal", gray with a hint of purple; takes up vibration and lessens a blow; tomatite mail | the armor on the head |
| Wiver-bound (`wb`) | shields, helmets, caps, breastplates | half harm from Fire | Ari's metal, soft and blue; draws water in on one side and drives it off on the other | armor bound with it, and that fire minds it |
| Gadinium-sighted (`gs`) | bows and crossbows, from Rare | +1d4 to hit | Gado's metal, pale gold; makes far things look near | a sight on a bow |

- `by` says what a metal does by slot, and it is used for no other slot; `for` lists its shapes; `say` is the line told of it.
- **A change to what a metal does needs a new key.** `ts` and `tm` are the first trostium and tomatite: `kept`, so none is made any more, but what people own of them stays exactly as it was. The test holds six of the old ids to that. At the workbench (`docs/aritor-craft.md`) the new ones are what one works in, and `craftOne` falls back on the old one for a shape or a rarity the new one is not for, so a plain trostium knife can still be made.
## What the other stuffs do

Ten stuffs that did nothing a cheaper one could not now each do a small thing of their own, from Uncommon on, for none of the rarity's points (`free` in `STUFF`, by the slot). The thing gets no mark of the same kind (one resistance a piece, one kind of damage), and a stat of its own still counts toward the +2 cap. A plain (Common) one is as before. Each is a new key; the old one is `kept`, so what people own of it is unchanged.

| Stuff (key, was) | What it does | From the books | Made up here |
| --- | --- | --- | --- |
| Copper (`co`, `cp`) | a weapon does Electric damage; anything worn halves Electric | nothing | all of it |
| Bronze (`br`, `bz`) | a weapon does Poison damage; anything worn halves Poison | nothing | all of it |
| Silver (`ag`, `sv`) | halves Spiritual | nothing | all of it |
| Wiver (`wi`, `wv`) | halves Fire | soft and blue; drives water off | that fire minds it |
| Faddras (`fa`, `fd`) | circlets +1 armor; rings and held things +1 INT | warm, and gives light | that it turns a knock, and that its light helps one think |
| Frolt (`fl`, `fr`) | circlets +1 CON, rings +1 DEX, held things +1 CHA | light; comes from Nefar | the stats |
| Codov scale (`cs`, `cv`) | halves Fire | codov come from the Reshav | that the scale turns flame |
| Shoda wool (`dw`, `sd`) | halves Electric | nothing | all of it |
| Shoagt wool (`ow`, `so`) | halves Fire | nothing | all of it |
| Nandooran silk (`ns`, `sk`) | halves Poison | comes from Nandoora | that its close weave turns a sting |

On a head or a hand, which carry two stats only, frolt or faddras can come to the same thing as the other (or add nothing to a Legendary piece whose stats are both full).

- Frolt, faddras, gadinium, wiver and silver by themselves are for jewelry, lamps and keepsakes. The books give no properties for tonac.

No powerstones, and none of the metals the story keeps back (hoviler, gastil).

## Where they turn up

All of it follows from the market's salt and day, so a party sees the same things; each player buys and opens their own.

- **Keepers** (`PIECES`): nine trades have made things out each day. A smith has 6 to 8, an armorer 7 to 9, a seller of arms 5 to 6, always both weapons and armor (`BOTH`) and, where it can be helped, no shape twice; the first weapon and the first piece of armor are of Ari's own metals. The rest have one to six. A bigger counter is no surer way to the finest things: only the first three or four (`FINEST`) are drawn like anybody's, the others are plain good work (`ODDS.more`). Rich streets have finer ones (`STREET`). The best is Epic; Legendary is never for sale. Prices follow the shape, stuff, rarity and what the city thinks of the crawler; a keeper gives 40% back (`SELL`), whoever they are (for the crawler's own work, less the more of it has been sold lately: `docs/aritor-craft.md`).
- **Jobs** (`CHANCE`, `prizeFor`): a job may pay with a thing besides its coin, named on its paper before it is taken. It is settled by the job's id. Gold work always has one, now and then a Legendary.
- **The beach** (`finds.js`): eight small crates a market day along the shore, three of them near the door.
- **Anything else that wants to give one** (a fight, a guild): `S.bag.award(id)` with an id from `roll(rng,{rarity,kind,trade,forms})` puts it in the bag and says its name.

## The bag

A third side beside a keeper, "For sale here" (`side:'buy'` in `../bag/screen.js`), shows each piece with what it does and what is worn now; it is bought with two presses, or bought and put on. Tab (Back) goes round the sides. They sort, filter and sell in bulk by tag with the rest: a thing's tags are its kind, metal, leather or cloth, and at most one each of `blessed`, `old`, `lake find`. Keep it so: every new tag is one more chip on the screen.

## The AI's names

Where the player's local AI answers, it gives the Uncommon and finer things near the player a name and a story of their own (`ariItem` in `src/ai/forge-tasks.json`), one at a time, at most 14 a day, and never the numbers: it is told what a thing does in words. `checkWords` refuses digits, rules, the story's people, powerstones and a name that says it is something else. A name never changes once the player has seen the thing (`seen`). In a party the first AI's name is everyone's (room event `named`, the last 24 kept for late comers). Words are saved only for what is carried. With no AI, or after two asks with no answer, the ready-made words stand, and nothing is missing.

## How to add to it

- A shape: a row in `FORMS` with a free two-letter key, a kind that has a heading in `../bag/tags.js` and a drawing in `../bag/icons.js`, a price and its trades.
- A stuff, mark or origin: a row in its table. A mark's `say` lines are told of it, so they hint at what it does.
- `node tools/aritor_items_test.mjs` makes 20,000 of them and checks every rule here.

## Checks

`node tools/aritor_items_test.mjs` (in `room_check`), and `node tools/aritor_items_page_test.mjs` in a browser: buying and wearing at a stall, a job's paper and pay, a crate on the beach, a party of two, with the AI answering and without.
