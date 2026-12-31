# The bag in Aritor (`src/aritor/bag/`)

What the crawler wears and carries in the city, on one screen: eight gear slots, everything carried, sorted by tags, and selling in bulk to whoever is behind the counter.

| File | What it does |
| --- | --- |
| `wares.js` | The city's goods that can be worn, as items in the desert market's shape. Pure, imports nothing |
| `tags.js` | What a thing is: its tags and the kind it is filed under. Pure |
| `gear.js` | The crawler's worn gear and pack, read from and written to the desert market's own save. Pure |
| `bag.js` | Goods and gear on one list: sorting, tags, putting on, taking off, keeping, and selling many at once. Pure |
| `visit.js` | `bag.js` in a visit, with whoever is close enough to sell to |
| `screen.js`, `icons.js` | The screen and its line drawings |

## One crawler

Gear and the pack live on the save `crawler` (`src/crawler.js`), which the desert market plays with, and are changed only by the market's rules (`wearItem`, `takeOff`, `cleanGear` in `bazaar-rules.js`). So whatever is on the crawler in one place is on them in the other, upgrades and curses included. Somebody who has never been to the market gets the unsigned page its registry would open with; nothing is saved until something is put on. A thing no library knows just now (an ended story's treasure) is kept, and shown as "Something put away".

The market may be built on a floor before the player walks into it, so on its first frame it reads the gear again (`freshCrawler` in `bazaar.js`). Starting a new crawler there (`startOver` in `bazaar-rules.js`) clears every key of the record: quests and their ticks and claims, upgrades, languages, tomes, story, discoveries. Only the city's own wares and made things stay, in the new one's pack, with their upgrades. The market also forgets the old crawler's standing, bounty and talk (`docs/reputation.md`). A save left with a taken job whose steps are all ticked gets it marked done on load, to be collected once (`settleQuests`).

Who they are in Ari (`ariCrawler`) and how their clothes look are something else: slots here are for what a thing does, never for the figure's look.

## Goods and gear

- Goods (`aritorTrade`, `docs/aritor-trade.md`) keep their 24 measures. Gear takes none of that room and has no limit.
- A good with a row in `WARES` can be worn. In the pack it is a good and takes its space; put on, one of it leaves the goods and becomes the item; taken off, it is a good again. With no room for it, it stays on.
- The hunting bow (`ari-bow`) is a ware like the other arms; worn, it is what `strike` shoots with (`docs/aritor.md` "Crime and hunting").
- A new ware: a row in `WARES` for a good in `goods.js`, with the good's name, a slot of `EQUIP_SLOTS`, and `lootTier:'none'` (loot boxes and library pages never hold one). Ids are saved: never rename one.

## Tags

A tag is a plain lowercase word. A good's come from `goods.js` (without the place words), an item's from what it is and from its own `tags` list. The chips on the screen are made from what is carried, so items made later (by a job, a story or the AI) need only bring `tags`, and are sorted, filtered and sold in bulk with the rest. Things made on the fly are `docs/aritor-items.md`: a keeper who has some out today gives the screen a third side, "For sale here". `KINDS` gives the order and the headings; a kind needs a drawing in `icons.js`.

## Selling in bulk

`keeper()` is the keeper whose slate is looked at, else the nearest within 2.8 m in the same room. They buy the goods of their trade and the gear of it (`gearTrades`); second-hand stalls buy any gear. Made things of Ari's (`docs/aritor-items.md`) go by a price of their own (`gearPrice`); the crawler's own work goes for less the more of it has been sold lately (`docs/aritor-craft.md` "Money"), and `sale()` counts that in. Goods go one after another at the falling price the slate would give, and `sale()` tells the exact sum beforehand. Gear from the desert has a fixed price by rarity (`GEAR_PRICE`), and a box never costs less than its floor (below), so a loot box never pays for itself. "Sell all" takes what the chosen tag shows, never what is worn or kept, and asks for a second press; so does any gear, which cannot be bought back. Kept things (save `ariBag`, `{v:1,sort,keep}`) are not sold until they are let go.

## The screen

I, R3, or BAG on a touch screen, in a room that has a `bag` (`S.bag`; null in the threshold, for a watcher and on the way out). `game.js` holds the player as the journal does: alone the city waits, a shared game goes on. Beside a keeper who would buy something it opens on the selling side. Bindings are the `bag…` rows in `src/input.js`, scene `bag`.

## The desert market's gems

- Loot boxes cost 1, 3, 6 and 12 gems. A won haggle takes a coin off the next one (three at most) and standing moves the price, but it never goes under 1, 2, 5 and 10 (`boxPrice`, the box's `floor`).
- Each merchant haggles once in ten minutes (saved as `trouble.<id>.haggle`). The haggling job counts Ossi or Teb.
- Beasts in the pit pay their loot only for a won bout, and at most 8 gems a visit in all (`BEAST_GEMS_A_VISIT`, `takeLoot`), gems from a surplus item such as dates among them. After that the loot line says the purse is dry for today. Gravel's bout and jobs pay as before.
- A job made by the Dungeon AI has at most five steps; trimming never drops the winning step, and a reward listed twice counts once (`cleanQuest`).

## For a fight

`S.bag?.weapon` is null or `{id,name,look,dice,damageType,ranged,item}`: `look` is `sword`, `hammer`, `spear`, `bow`, `staff` or `club`, `dice` the market's `[{count,sides}]`. `S.bag?.crawler` is the crawler for `armorClass`, `armorWorn`, `maxHp` and `statMod` in `bazaar-rules.js`. Read them when a fight starts and when the bag shuts.

## Checks

`node tools/aritor_bag_test.mjs` (in `room_check`), and `node tools/aritor_bag_page_test.mjs` in a browser: keyboard, controller and touch, and two players.
