# Aritor's market: live prices, wars and Kosh's coins (`src/aritor/trade/`)

What a thing costs in the city comes from how much of it the city has. Every good has a stock that fills (harvests, caravans, ships) and
empties (what the city eats, wears and burns) day by day. Seasons and events push those two; the price only ever follows the stock.
Nothing raises a price directly.

## Files

| File | What it does |
| --- | --- |
| `goods.js` | The goods, as data, with where each comes from and what it is made of. Pure |
| `regions.js` | The fourteen places that send goods, and the words for how much is arriving. Pure |
| `world-events.js` | Wars, harvests, closed roads, feasts: what happens in the world, as data, and the calendar that picks them. Pure |
| `market.js` | `createMarket({salt})`: stock and price of every good on any day. Pure |
| `coins.js` | Setil, duoa, gado: words for a sum. Pure |
| `account.js` | One player's purse, goods, market and mark on it, and how much of their own work they have sold lately; buying, selling, changing gems; the XP each teaches; the save. Pure |
| `stories.js` | The day's stories: news, rumors true and false, small city stories, each with its thread. Pure |
| `word.js` | Who can tell which story, how they say it, and which few the board carries. Pure |
| `forecast.js` | What a story will do to prices: a chance, a range of days and a size. Pure |
| `views.js` | What the slates and boards say to one reader, by merchant rank. Pure |
| `slates.js` | The price slates at stalls and counters and the price and news boards at the markets: drawing, aiming |
| `trade.js` | Puts it together for the room: the market day, a press on a slate, and the news as the player hears it |
| `titles.js` | What the slates and the journal call a trade and a district. Pure |

Outside the folder: `src/aritor/skills.js` (Ari's skills), `src/aritor/clock.js` (the city's saved day), `src/aritor/news-book.js` (what the player has heard), the slate and board models (`src/assets/aritor-trade.js`), where the boards stand (`town.js`, `P.priceBoards` and `P.shipBoards`) and the
journal's tabs (`src/journal/news.js`; `trade.js`, `city-trade.js`).

## The market (`market.js`)

`createMarket({salt=0}) -> {at(day), events(day), price(id,day,{district,pressure,standing}), sellPrice(same), trend(id,day), movers(day,n), shipments(day)}`

- `day` is the Ari day number (`Math.floor(skyState(step).t)`). Everything is a pure function of `(salt, day)`: the same for every player in a
  party, and ready for a clock that runs.
- `events` can be `false` (nothing happens) or a function `day -> records`, for tests.
- `at(day)` runs the stock forward from 80 days earlier, starting at normal. The past fades with a time constant near 8 days, so the starting
  point no longer shows. Results are cached by day (small LRU). It costs well under 5 ms.
- Each day, for each good, with stock 1 = normal: `inflow = season * luck * city events * R * N`, `use = season * events * stock^0.5` (dear things
  are used less), `stock += (inflow - use) / days`, where `days` is how many days' worth the city keeps (bread 2, jewels 30).
- `R` is what arrives from outside: the sum over the good's sources of `share * output(region, day - travel days) * road(region, day)`. A good with
  more than one source has a quarter of any shortfall made up (`FILL`) by the other places and the city's buyers; a single-source good has none. So
  a harvest that fails far away reaches the shelves only after the travel time, while a closed road bites at once. The news comes before the
  price: a player who hears it can buy ahead.
- `N` is what the makers can turn out: the product of `stock[input]` (held to 0.15 to 1.3) `^ share` over the good's `needs`. Inputs are worked out
  first on the same day.
- `price = base * district * stock^-elastic`, times the reputation tier's factor for the player's own prices, clamped to 0.4 to 4 times base,
  whole setil, at least 1.
- `sellPrice` is what a keeper pays: 85% of the price before the reputation factor (never above 92% of what the same keeper asks this player), rounded
  down. A sale is priced at the stock as it will stand once the keeper has the item. The same place never pays what it asks, so buying and selling
  on the spot always loses.
- A district makes a thing cheaper where it lands or is made (fish at the harbor) and dearer far from it (`DISTRICT` in `goods.js`), so carrying goods
  across the city can pay.
- `trend(id,day)`: -2..2 against 6 days before.
- `shipments(day)`: for every place, `{id,name,by,pct,state,cause,short,sends}`: what lands today against the usual (100), from events only, the
  mean over what it sends weighted by share. `state` is `none`, `few`, `fewer`, `usual` or `more`.

## Regions (`regions.js`, `goods.js`)

The hunter's goods (venison, deerskin, rabbits, goat, pork) come mostly from the street's hunt (`docs/aritor.md` "Crime and hunting") and are sold
like any other. A slate holds six, so the joints of goat and pork are on the vintners' slates, rabbits on the food stalls' and deerskin with the
cloth; the hunting bow is with the arms. Append new goods at the end of `GOODS`, so older ones keep their dice.

`goods.js` holds `from:{region:share}` (shares sum to 1; `city` is the city's own part; a good with none is made in Aritor) and `needs:{good:share}`
(never in a circle; the test checks). `REGIONS[id].sends` is read off `from`. The place words among a good's tags (`attaria`, `orchard`...) only
price it by district (`DISTRICT`); they do not say where supply comes from.

What is from the world notes and what was guessed. **Correct the GUESS column**: nothing in it is shown as fact to anyone but by what the place
sends.

| id | Name | Days | Travels | From the NOTES | GUESS |
| --- | --- | --- | --- | --- | --- |
| lake | Koran Lake | 0 | boats | jecooth; floating farm islands (ordus, gaton) | |
| kosha | Kosha | 1 | wagons and ferry | orchards round the city (gobum), tapas root (Farmer's Almanac of Kosha), farming villages | clay, gadinium, silver, a share of herbs |
| attaria | Attaria | 2 | road and canal | grain and livestock, bruskav (west), skotter | ski and deram fruit, froughter leaf |
| spadilla | Spadilla | 4 | road | plains with few springs, bruskav herds, skotter | chedam |
| braskil | Braskil | 4 | road | a southern region of Kosh with a volcano (Mount Narabal) | iron, copper, tomatite, tonac, firesteel, glazes, ash falls |
| maja | Maja Mountains | 7 | passes and Lake Gavadel | shoagt wool and cream cheese, pine | |
| woods | Western Woodlands | 6 | barges | logging colonies ship wood | potted saplings, froughter leaf |
| plains | Eastern Plains | 6 | drovers | herdsmen under treaty | shoda wool, hides, rope fiber |
| reshav | Reshav Desert | 9 | caravans | faddras, iron, copper, wiver, codov | |
| maradell | Maradell | 8 | ships | padorak | cider |
| nefar | Nefar | 12 | tombships | frolt on its coasts, faddras plentiful | |
| nandoora | Nandoora | 11 | Snake Sea crossing | normal trade by treaty | silk, tea, paper, glass |
| north | Northern Frontier | 5 | army road | trostium in the northern plains' soil | hammers forged there |
| springs | Unending Springs | 10 | river boats | swamp country (Grooda) | marsh herbs for medicine |

The travel times are all guesses.

**Adding a place:** a row in `REGIONS` (name, how it travels, what one load is called, days, one sentence about the land, what it is known for),
then give at least one good a `from` share in it, and add it to the table above. Check the shipments board still reads: it has two columns of
seven, so a fifteenth place needs a smaller row in `drawShips`.

**Adding a famine or a war:** one `F(...)` or `W(...)` entry in `world-events.js` with `regions:{id:{output,road}}` and two lines of talk per part.
Famines and wars are each one series, dealt like cards, so each comes round before long; `node tools/aritor_trade_test.mjs` checks it is felt.

## World events (`world-events.js`)

`{id, kind:'war'|'famine'|'harvest'|'road'|'feast'|'craze'|'luck', name, cause, short, weight, days:[min,max], lead:[min,max], season?, yields?, supply:{tag|good:factor}, demand:{...}, regions:{...}, talk:{lead,on,over}}`

- Demand factors are by good id or by tag (`food`, `arms`...), and multiply. So does `supply`, which is only for what the city and the lake do
  themselves (the forge fire, the jecooth run).
- `regions:{id:{output:{good|tag:factor, all:factor}, road:factor}}` is what an event does to a place. `output` is what it grows, mines or makes (a
  good takes its own factor, else its tags', else `all`); `road` is how much of what it sends gets through. `short` is the word the shipments board
  prints.
- **Wars** (`kind:'war'`, one at a time) cut a region's output and its road. **Famines** (`kind:'famine'`, one at a time, about once in 220 to 250
  days, 24 to 44 days long) cut its food to about 0.35 and its other output to 0.75, and the city buys up grain to send relief.
- Bread is a staple: it is made of wheat (`needs` 0.7) and follows the stock gently (`elastic` 0.3), so it rises less than wheat does. In a famine in
  Attaria alone wheat peaks about 2x its usual price and bread about 1.8x; over years bread varies about 17%. The test holds wheat at 1.9 to 2.6x,
  bread at 1.7 to 2.2x and never above wheat, and bread's spread at 12 to 25%.
- An event has three parts: talk of it (`lead`: demand already moves a little, because people stock up), the thing itself (ramps in and out over a
  few days), and its end (stocks take their time to recover).
- The calendar is drawn from `salt` in windows of days, so any day can be asked for directly. One war at most at a time, and no opposite events
  at once: an event with `yields` (a poor harvest, thin nets; a rich harvest, a caravan or a fleet when there is famine or war there) is left out
  if it would share a day with one it names.
- The world is Andrew's. Events use its places and peoples (Attaria and Spadilla send grain and livestock, the Reshav Desert faddras, iron and copper,
  the Maja Mountains wool and cheese, Nandoora across the Snake Sea, Nefar and its frolt), never the book's characters or story:
  no king, no succession, no slave revolt, no ending of anything. It never rains and there are no stars.

## Coins

1 gado = 8 duoa = 64 setil. The purse is one whole number of setil. A gem changes to `GEM_SETIL` (config.js) setil; getting a gem back costs
`GEM_BACK` setil, and at most `GEMS_A_VISIT` a visit, so trading cannot flood the rest of the game with gems.

## Playing it

- **Slates:** every keeper of a stall, and the one behind the counter of every shop and tavern (for a bar, the vintner's goods), has a chalk
  slate beside them on the customer's side, never before their face: name, price, an arrow, what the keeper pays, how many you carry (six
  goods at most). It stands on the side farther from where townsfolk stop to browse or watch, and moves along the counter until none of those
  spots is between it and a reader 1.8 m before it. In a shop it keeps to the front room, out of doorways and the ways through; at a full
  counter something may stand before it, or its edge may lie along the end of the way in from the door. The cells for buying, selling and changing gems are aimed at by
  looking (a ray from the eye to the slate, 2.6 m) and worked with Use. The camera and the feet stay free; walking off or looking away ends
  it. Crouching leaves the press to the stall itself. Eight slates are reused for the nearest keepers. Stalls take theirs in for the night;
  shops keep trading. The door, the dial, a curio and a street event take the press first; a slate takes it before the townsfolk.
- **Boards:** each market square has a price board (see "What each rank shows"). They are placed last in the plan, so nothing else moves, on
  ground with a clear strip in front to read them from.
- **News of the Day:** beside each price board stands a second, larger one (kind `shipboard`, `P.shipBoards`: the names are older than what is
  on it). It carries only two or three of the day's stories (`boardStories`), in one column in large type, and ends "Ask around for the rest."
  Faced from within 5 m it is read, and what it carries counts as heard, told by "the news board". One canvas and one mesh serve every square.
- **Food:** fresh food spoils in your pack after a few market days, and the mark your trades left on the market fades with them. A pack holds
  24 measures.
- **Standing:** a keeper who will not talk to you will not trade. Reputation sets your price (`priceFactor`).
- **One market, and the day goes on:** each player has one lasting market, `world:{salt,day,first}` in `'aritorTrade'`: the salt fixed at the
  first visit (an older save: its count of visits), the last market day the pack was aged to and the first one. The market day is the city's
  day: the city's clock runs (`docs/aritor.md` "The running clock"), saved as `'ariDay'` (`../clock.js`, never written smaller than it stands),
  one market day a city day. A new visit opens on the morning after the last one ended, or after `world.day` where that is later, so the market
  never goes back and no day ages a pack twice. A party's market from an older client stands off the city's day by its own amount (`marketDay`
  in `trade.js`). The boards and the journal print no calendar date, only "Market day N", counted from the player's first. Seasons in prices
  follow the market day. Spectators save neither.
- **Parties:** the first one's salt and day hold for all (message `kind:'market'` `{salt,day}`, `room.shared.market` and `marketDay`).
  `day` is the market day as it stood on the sky's first day, so it stays right however far the dial has been turned. An older client sends
  the salt alone. N in "Market day N" counts from each player's own first day. Purse, goods, skills and saved days are each player's own (a
  party on an earlier day turns nobody's back), and each client draws its own boards by its own rank. Spectators have no market.
- **Journal:** the News tab shows what has been heard (below). The Trade tab shows the merchant rank, progress and what the next rank shows,
  the purse, what you carry and how long it keeps, and the prices you have seen, by trade, with where and when. A price counts as seen when you
  look at its slate, or face it from within 4 m. "Where goods come from" lists each place that news you have heard names: its land, what it
  sends, and from rank 1 how it stood and when.

## Merchant skill (`../skills.js`, `account.js`)

Skill XP by skill, a rank from it on the desert market's curve (`rankXp` in `src/lib/math.js`: 50, 150, 300, 500, 750), five ranks at most. Saved as
`'ariSkills'` `{v:1,xp:{merchant:n}}`. A head start is a floor under the XP, never added on top (`headStart` in `../skills.js`):
a crawler whose starting skill is `persuasion` (a peddler's past) starts at rank 1, anyone else at 0. The room reads it from the crawler's saved
identity when the market opens, and the journal reads the same rule.

| Teaches (`XP` in `account.js`) | XP |
| --- | --- |
| Selling for more than was paid | 1 a setil of profit, at most 12 a sale |
| A good bought for the first time ever | 4 |
| Each story first heard, from anybody or the board (a city bit: 1). At most 10 a market day, and only on a day no earlier than the last that taught (a party can turn the day back; the journal still notes what was heard) | 2 |

Each lot keeps what was paid (`[id,n,age,paid]`; older lots earn nothing). Profit is measured against the dearest of that good still carried,
so buying a run and selling it back teaches nothing: the pack gives up the oldest (cheapest) first. A rise is told once. A sensible trader in
the test who also hears all a day can teach reaches rank 1 after 3 good sales, 2 after about 11, 3 after about 23, 4 after about 50 and 5 after about 90.

### What each rank shows

| Rank | Slates | News (board and journal) | Price board |
| --- | --- | --- | --- |
| 0 Newcomer | name, buy, sell, have | the stories | 8 plain prices |
| 1 Peddler | arrows | | up to 7 dear and 7 cheap, against the usual price |
| 2 Trader | dear, cheap or usual | "Wheat will go up" | |
| 3 Merchant | for the good looked at: "70% chance: up in 3 to 6 days." | "Wheat up in 3 to 6 days (70%)" | |
| 4 Master merchant | "75% chance: up 40% in about 5 days." | "Wheat +40% in 5 days (75%)" | |
| 5 Guild master | where that good sells best today, among the districts with a keeper who takes it (nothing if none does) | how far to trust each source | |

A forecast on a slate is made only from the stories of the day the player has heard; with none that bears on the good it says "You have
heard nothing that would move it." From rank 3 the news board adds "In brackets: how likely it is.", and the journal says it once over
entries that have chances. A view that may not show a thing does not hold it.

A fall that comes of an event already going on or ending, in a good now above its usual price, is worded as the price easing back ("Leather
jerkin will ease", "Leather jerkin easing in 5 to 7 days (90%)", on a rank 3 slate "90% chance: easing in 5 to 7 days."), so that it does not
seem to argue with the story. With a figure ("-10%") no such word is needed.

## News and rumors (`stories.js`)

`stories(market,day)`: 4 to 6 stories, the same for the same salt and day. **News** is certain: things going on or ending, places badly short,
and denials. **Rumors** are talk of what is to come: every real event's talk (the eclipse keeps the calendar, so it is news), and false ones
about things that never come, never while anything like it is going on. Each rumor has a source:

| Source | Right |
| --- | --- |
| a harbor pilot | 85% |
| a caravan guard | 70% |
| a tavern regular | 50% |
| a street singer | 30% |

Real talk picks its source by hash; false talk is dealt to each source at the rate that makes P(true | source) come out at its figure
(`BOOST` makes up for the tales turned away). A false rumor lasts as long as real talk of the same kind would (`lead`), then stops or is
denied, so its age gives nothing away. One or two small city stories (more on a very quiet day, to make four) move no price.
`truthOf(story)` is for tests; it is not enumerable and nothing a player sees reads it.

Every story has a `thread`: one name for one matter, the same for the talk of an event, the event and its end, and for a false rumor and its
denial, with the market's salt in it. All threads look alike, so a saved one tells nothing of what is true. `stage` (0 talk, 1 here, 2 ending
or denied) says which part it is, and `regions` which places it names.

## Word of mouth (`word.js`, `../news-book.js`)

Most news travels from mouth to mouth, and nobody knows a thing for no reason. Everything comes from hashes of the thread, the person and the
day, so a whole party gets the same answer.

**First hand.** `reason(story,person)` says why somebody could know a story themselves, from the book's own facts; null means they cannot.

| reason | who |
|---|---|
| `goods` | they deal in a good the matter clearly moves (`goodsMoved`: its supply and demand, what is made from what, and where goods come from; a move of `MOVED` or more) |
| `work` | their work puts them by it: guards at a war, carters on the roads, priests and sercies at a sickness, the harbor master at the water, a few hand-written ones |
| `place` | it happens where they are (`HERE`: a fever in the Lower Quarter, the canal lock at the harbor and shipyards), or is felt there first (the gate for roads, the harbor for water) |
| `company` | they meet the source at work (`AMONG`): a harbor pilot's word goes to harbor folk, a caravan guard's to guards, carters and gate folk, a tavern regular's to tavern keepers, a street singer's to children and the Lower Quarter, the market crier's to those with a counter or stall on a market square |
| `city` | a bit of city life that concerns their district, trade, kind or faction (the third field of each `CITY` row in `stories.js`) |

Of those with a reason only some have it on a given day (`CHANCE`), more as the days pass; talkers and people with a good memory more, the shy,
the tight-lipped and the forgetful less. At least one of them always has it.

**By a tie.** From there a story passes along the book's ties, a round a day up to `ROUNDS`, by `shareChance` (`../../gossip.js`: tie strength,
talk, tight, wits, charm), at most `MAX_HOPS` from somebody who had it first hand. What somebody holds is `{story, via, hops}`; `via` is who they
had it from. A day's answer is worked out once and cached; `prepare(market,day)` does it in small steps on a new market day.

**Saying it.** Each person tells at most 2 (`knows`), first hand before hearsay. First hand they say it by their reason ("I sell the stuff, so I
know.", "It is on my own street."); by a tie they name who told them ("Hedda told me this.", "My mother Dorit ..." only where the tie's label says
so), and a rumor still names its source. Children speak more simply. A story had by a tie makes that tie known to the player (`revealTie`), so the
People tab's web grows.

Measured over the real city (588 people, 6 salts, 60 days, about 5 stories a day): 3 people in a market square give 1.7 of the day's stories
between them, 1 person 0.6, 10 picked at random 3.0, 20 picked at random 3.8, and no story goes unknown. Somebody with a reason has a given story
about 33% of the time against 13% for anybody (a rumor 2 to 3 times as likely, a city bit nearly 6 times). Working a whole day out takes about
1 ms (8 ms at most); in steps, no step is over 2 ms.

A story reaches the player (only one not heard before):

- by the talk button, after the greeting and the detail: one a press, then the town's own gossip;
- in passing, when somebody near says one aloud (at most one in 35 s, never in talk or a chase);
- by asking out loud after the news (`ASKS_NEWS` in `people/chat.js`);
- from the board in a square.

Nobody who thinks little of the player (disliked or worse, or refusing to talk) tells any. An unheard story is never given to the talk AI,
which could not record what it said of it. The first three times ever, "(Added to your journal.)" follows the line.

**The book** (save `'ariNews'`, `{v:1,stories,town,xpDay,xpGot,notes}`): one entry a thread with the latest part heard, who told it (and who they had
it from) and up to 3 others, the market days of first hearing and of the latest part, a word for a later part ("it has begun", "it is easing", "came to
nothing") only once it has been heard, and the forecast lines. A matter is current while the day's paper has the part that was heard; one that
has run out, or has moved to a part nobody has told, is older news with no forecast. Lines are renewed on each new market day and rise in rank.
40 stories and 30 pieces of town talk are kept. A city bit counts as new again after 5 days, anything else after 20 days out of the paper.
Spectators save nothing. In a party the first one's market holds, and each keeps their own book.

## Forecasts (`forecast.js`)

Each event is run once alone in a quiet world, giving a table of what every good does day by day. A forecast reads the table from where the
story stands: the goods it will move by 10% or more, which way, how much, and in how many days. The chance is
`r * P(move | it comes) + (1 - r) * P(move | it does not)`, `r` the source's figure (1 for news). The two curves (`MODEL`) are logistic fits to
the market itself over public things only: the table, the horizon, the season ahead, how far the price stands from usual and the good's
steadiness. "Moves" means 8% the way said, at some time up to two days after the range. A forecast never reads whether a rumor is true, nor
when something going on will end.

The tables take about a second in all and are worked out in slices of 1.5 ms a frame, today's first; until then a slate says it is still
weighing the talk. **If the market's rules or the events change, refit `MODEL`** until `aritor_merchant_test` passes: over many salts and
days collect each forecast's `x` and whether the price moved, and fit one logistic curve to the true stories and one to the false.

## Street skills

`sleight` (a hand in a pocket: 8 XP for what is lifted, 2 for being caught) and `survival` (8 for a deer, 4 for a rabbit, once taken) are earned in
the street (`docs/aritor.md` "Crime and hunting").

## How to add a skill

1. A row in `SKILLS` (`../skills.js`): `name`, six `ranks` titles, six `shows` lines (each reads after "You can now see ").
2. Say what teaches it, with constants beside the rules it belongs to, and call `skills.earn(id,n)` where it happens; tell a rise once.
3. Gate the views that the rank opens: hand a view nothing it may not show.
4. Show it in the journal (`journal/city-trade.js`), and test the XP rules and the gating.

## Checks

`node tools/aritor_trade_test.mjs` checks the market's rules, `node tools/aritor_merchant_test.mjs` the skill, the stories, word of mouth, the book of news and the
honesty of rumors and forecasts, and `node tools/aritor_slates_test.mjs` the slates and boards in the city, headless with the real plan. All run in
`room_check`.
