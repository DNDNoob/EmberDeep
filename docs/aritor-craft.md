# Making things in Aritor (`src/aritor/craft/`)

The crawler makes their own weapons, armor, clothes and jewelry at the workbenches of the city's shops, out of raw materials that are for sale, and gets better at it.

| File | What it does |
| --- | --- |
| `recipes.js` | The five crafts, their benches and materials, what a piece takes and costs, the odds, what it teaches, the melt. Pure |
| `resale.js` | What a keeper gives for own work: the counts, the drops and the floor. Pure |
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

What comes off the bench is an id like every other made thing (`docs/aritor-items.md`), from `craftOne` in `../items/make.js`: state `h`, origin `me`, tag `own work`. Its shapes, powers and caps are the made things' own, so nothing stronger can be made than can be found. It is told of in its own words (`OWN` in `parts.js`), it carries no priest's blessing, and a keeper pays a fifth less for it, and less again the more of it they have had lately ("Money" below). `roll` never makes one, and an id cannot claim it.

Ari's metals do at the bench what they do on a keeper's counter (`docs/aritor-items.md`). Festra and gadinium-sighted bows have no raw material for sale yet, so they cannot be made. Ten other stuffs do a small thing of their own from Uncommon on (`docs/aritor-items.md` "What the other stuffs do"); a piece of one is not offered the same kind of thing again under "Good for".

## An order

Shape, stuff, how fine (Common to Legendary) and what it should be good for (`wants`: a stat, a true aim, a burning edge). The bill is measures of the stuff's good (1 to 3 by the shape's price, and 1, 2 or 3 more for Rare, Epic, Legendary) and a fee for the bench (4, 8, 20, 60, 140 setil). Measures come out of the pack first and the rest are bought on the spot at the market's price, each dearer than the last (`costOf` in `../trade/account.js`).

- **Ranks:** Uncommon wants rank 1, Rare 2, Epic 4, Legendary 5. Trostium, silver, faddras, frolt, codov scales and silk want 1, tomatite and wiver 2, firesteel 3.
- **The roll:** d20 + rank + the stat's modifier + 1 for each good stroke, against 6, 11, 15, 19 or 23 (and 1 or 2 more for a hard stuff). A miss by 5 or less gives the next plainer thing; by more, or a 1, it is spoiled and half the material comes back. A 20 is one rarity finer than was meant.
- **The strokes:** a mark swings over a bar and is stopped three times over the bright part, which is wider for a better hand and narrower for finer work. Leaving in the middle finishes with the good strokes so far. It is paid for before the first.
- **Learning:** 8, 16, 28, 42 or 60 skill XP, half for a plainer thing, 3 for a spoiled one, and less for work below one's rank. About 45 pieces make a master.
- **Melting:** at rank 3 a smith makes firesteel: faddras, tonac and iron give 3 bars (`MELTS`). A melt is refused, and nothing paid, unless all 3 will fit once the carried ingredients are used.

**Money** (`resale.js`): a keeper gives 40% of what a piece of own work is worth (`sellPrice`), and less the more of it has been sold. Every piece sold adds to a count for its shape and to one count for all own work, by rarity: 0.25, 0.5, 1, 1, 1 to the shape's and 0.1, 0.25, 0.75, 1.5, 2 to the common one (Common to Legendary). Past the first 4 of either, each further point of the shape's count takes 15% off that shape, and each of the common one 5% off everything the crawler makes (so a further Legendary takes about 10%, a Rare about 4%; changing shapes or crafts does not dodge it). The price never goes under 0.4 of what the materials and bench come to at usual prices, which no order costs less than. Both counts are saved in the trade account (`work`) and fade by city day like the market's marks (to 37% in 6 days), except that one leap or return (the dial, a ride, coming back another day) counts as one day at most, however many it crosses; days that run count one by one. A full turn of the dial (six presses, some 60 to 260 days, two of the presses crossing a day) is so two days of forgetting: a beloved master with the best stat who keeps turning it earns about 650 setil a turn, and about 375 at standing 1 with +3 (when the counts went by every day crossed: about 6,000 and 1,700). The bag quotes a pile exactly as it pays it. Found and bought things are not counted and sell as before.

Measured (rank 5, all three strokes good, cheapest materials, any shape of any craft, the best of several ways of holding back): beloved with the best stat, the first day of fresh counts brings about 2,200 setil from a dozen pieces and after that about 200 to 240 a city day; standing 1 with +3, about 450 and then 45. Five pieces of one shape up to Rare sell as they did before the counts. Buying faddras, tonac and iron, melting and selling the bars the same day averages about 40 to 60 setil a day at standing 1 (the fee is 30). `tools/aritor_craft_test.mjs` holds these (`--tables` prints them).

## Raw materials

Goods of the market like the rest (`../trade/goods.js`), at the end of the list so that the other goods keep their luck: tonac at smiths, trostium and tomatite at armorers (trostium at tool stalls too), silver and wiver at jewelers. A bench sells every material of its craft, whatever is on the shop's slate, on the screen's Materials page.

## The screen

Opened by the press at a bench (`S.craft.ask()`, watched by `bagWatch` in `game.js`), held as the bag is: alone the city waits, a shared game goes on. Bindings are the `craft…` rows in `src/input.js`, scene `craft`; there is no double use of a key. In a party everybody has their own purse, skill and luck; friends see who is at work (room event `work`, `{act:'hammer'|'mend'}` or null, passed on and never kept).

## Not here

A smith who makes a thing to order for coin. It would be the same order and bill with the smith's rank in place of the crawler's.

## Checks

`node tools/aritor_craft_test.mjs` (in `room_check`): every order there is, the odds, the money, a visit, and that every bench can be walked up to in the real plan. `node tools/aritor_craft_page_test.mjs` in a browser: keyboard, controller, touch, all five crafts, the guild, and two players.
