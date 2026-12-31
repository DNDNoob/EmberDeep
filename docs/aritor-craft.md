# Making things in Aritor (`src/aritor/craft/`)

The crawler makes their own weapons, armor, clothes and jewelry at the workbenches of the city's shops, out of raw materials that are for sale, and gets better at it.

| File | What it does |
| --- | --- |
| `recipes.js` | The five crafts, their benches and materials, what a piece takes and costs, the odds, what it teaches, the melt. Pure |
| `craft.js` | A visit's part: which bench is in reach, an order's bill, paying, how it came out, learning. No page |
| `screen.js` | The screen at the bench, with the three strokes. It wears the bag's sheet (`sheet()` in `../bag/screen.js`) |

## The crafts

| Craft (a skill in `../skills.js`) | Bench | Works in | Makes | Helped by |
| --- | --- | --- | --- | --- |
| Smithing | smiths, armorers, the Smithing Guild's hearth | iron, copper, bronze, trostium, tomatite, wiver, firesteel | weapons, armor | STR |
| Leatherwork | armorers | bruskav hides, codov scales | armor, boots, belts, coats | CON |
| Tailoring | clothiers | shoda and shoagt wool, sailcloth, Nandooran silk | clothing | DEX |
| Woodwork | rope and timber shops | timber | bows, staffs, clubs, shields, small things | DEX |
| Fine work | jewelers, lantern makers | the metals, silver, faddras, frolt, wiver, glass | rings, circlets, charms, lamps | INT |

A shape belongs to a craft by its kind and by the group of its stuff (`shapes`, `stuffsFor`), so a new shape or stuff in `../items/parts.js` is made here as soon as its stuff has a row in `SOURCE`. Only things that are worn are made.

`benchAt` finds the bench: a piece of the shop's workroom (`BENCHES`, names from `WORK` in `../stores.js`), or of a hall (`HALLS`), within 1.15 m and before one's face. Anybody or anything else that wants the press there comes first (`atBench` in `room.js`).

## A piece is a made thing

What comes off the bench is an id like every other made thing (`docs/aritor-items.md`), from `craftOne` in `../items/make.js`: state `h`, origin `me`, tag `own work`. Its shapes, powers and caps are the made things' own, so nothing stronger can be made than can be found. It is told of in its own words (`OWN` in `parts.js`), it carries no priest's blessing, and a keeper pays a fifth less for it. `roll` never makes one, and an id cannot claim it.

Ari's metals do at the bench what they do on a keeper's counter (`docs/aritor-items.md`). Festra and gadinium-sighted bows have no raw material for sale yet, so they cannot be made. Ten other stuffs do a small thing of their own from Uncommon on (`docs/aritor-items.md` "What the other stuffs do"); a piece of one is not offered the same kind of thing again under "Good for".

## An order

Shape, stuff, how fine (Common to Legendary) and what it should be good for (`wants`: a stat, a true aim, a burning edge). The bill is measures of the stuff's good (1 to 3 by the shape's price, and 1, 2 or 3 more for Rare, Epic, Legendary) and a fee for the bench (4, 8, 20, 60, 140 setil). Measures come out of the pack first and the rest are bought on the spot at the market's price, each dearer than the last (`costOf` in `../trade/account.js`).

- **Ranks:** Uncommon wants rank 1, Rare 2, Epic 4, Legendary 5. Trostium, silver, faddras, frolt, codov scales and silk want 1, tomatite and wiver 2, firesteel 3.
- **The roll:** d20 + rank + the stat's modifier + 1 for each good stroke, against 6, 11, 15, 19 or 23 (and 1 or 2 more for a hard stuff). A miss by 5 or less gives the next plainer thing; by more, or a 1, it is spoiled and half the material comes back. A 20 is one rarity finer than was meant.
- **The strokes:** a mark swings over a bar and is stopped three times over the bright part, which is wider for a better hand and narrower for finer work. Leaving in the middle finishes with the good strokes so far. It is paid for before the first.
- **Learning:** 8, 16, 28, 42 or 60 skill XP, half for a plainer thing, 3 for a spoiled one, and less for work below one's rank. About 45 pieces make a master.
- **Melting:** at rank 3 a smith makes firesteel: faddras, tonac and iron give 3 bars (`MELTS`). A melt is refused, and nothing paid, unless all 3 will fit once the carried ingredients are used.

**Money:** below rank 4 the best order loses a little when it is sold, so learning costs coin and what one makes is worth wearing. A master earns up to about a sixth on Epic work before the price of iron climbs. `tools/aritor_craft_test.mjs --tables` prints it; keep it under 1.35.

## Raw materials

Goods of the market like the rest (`../trade/goods.js`), at the end of the list so that the other goods keep their luck: tonac at smiths, trostium and tomatite at armorers (trostium at tool stalls too), silver and wiver at jewelers. A bench sells every material of its craft, whatever is on the shop's slate, on the screen's Materials page.

## The screen

Opened by the press at a bench (`S.craft.ask()`, watched by `bagWatch` in `game.js`), held as the bag is: alone the city waits, a shared game goes on. Bindings are the `craft…` rows in `src/input.js`, scene `craft`; there is no double use of a key. In a party everybody has their own purse, skill and luck; friends see who is at work (room event `work`, `{act:'hammer'|'mend'}` or null, passed on and never kept).

## Not here

A smith who makes a thing to order for coin. It would be the same order and bill with the smith's rank in place of the crawler's.

## Checks

`node tools/aritor_craft_test.mjs` (in `room_check`): every order there is, the odds, the money, a visit, and that every bench can be walked up to in the real plan. `node tools/aritor_craft_page_test.mjs` in a browser: keyboard, controller, touch, all five crafts, the guild, and two players.
