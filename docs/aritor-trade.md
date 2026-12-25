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
| `account.js` | One player's purse, goods and mark on the market; buying, selling, changing gems; the save. Pure |
| `slates.js` | The price slates at stalls and counters and the price and shipments boards at the markets: drawing, aiming |
| `trade.js` | Puts it together for the room: day changes, a press on a slate, news for the gossip |
| `titles.js` | What the slates and the journal call a trade and a district. Pure |

Outside the folder: the slate and board models (`src/assets/aritor-trade.js`), where the boards stand (`town.js`, `P.priceBoards` and `P.shipBoards`) and the
journal's tab (`src/journal/trade.js`, `city-trade.js`).

## The market (`market.js`)

`createMarket({salt=0}) -> {at(day), events(day), price(id,day,{district,pressure,standing}), sellPrice(same), trend(id,day), why(id,day), news(day), movers(day,n), shipments(day)}`; also exported: `newsLines(market,day)`, the day's wars, other events and shortages as plain sentences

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
  price: a player who reads it can buy ahead.
- `N` is what the makers can turn out: the product of `stock[input]` (held to 0.15 to 1.3) `^ share` over the good's `needs`. Inputs are worked out
  first on the same day.
- `price = base * district * stock^-elastic`, times the reputation tier's factor for the player's own prices, clamped to 0.4 to 4 times base,
  whole setil, at least 1.
- `sellPrice` is what a keeper pays: 70% of the price before the reputation factor (never above 80% of what the same keeper asks this player), rounded
  down. A sale is priced at the stock as it will stand once the keeper has the item. The same place never pays what it asks, so buying and selling
  on the spot always loses.
- A district makes a thing cheaper where it lands or is made (fish at the harbor) and dearer far from it (`DISTRICT` in `goods.js`), so carrying goods
  across the city can pay.
- `trend(id,day)`: -2..2 against 6 days before. `why(id,day)`: the strongest cause in a few words ("the war in the Reshav", "winter", or one step
  back, "the war in the Reshav keeping iron short"), or ''. It is always a phrase that reads after "It is" and "what with". A
  famine's relief buying makes grain dear in places that lost no crop: where an event has `relief`, raises the good's demand, and the good (and all
  it is made from) comes from none of its places, `why` says `relief` ("the grain going to Maradell"), never the event's own cause.
- `shipments(day)`: for every place, `{id,name,by,pct,state,cause,short,sends}`: what lands today against the usual (100), from events only, the
  mean over what it sends weighted by share. `state` is `none`, `few`, `fewer`, `usual` or `more`.
- News: the events, up to three prices far out of line and up to two places sending under 60%.

## Regions (`regions.js`, `goods.js`)

`goods.js` holds `from:{region:share}` (shares sum to 1; `city` is the city's own part; a good with none is made in Aritor) and `needs:{good:share}`
(never in a circle; the test checks). `REGIONS[id].sends` is read off `from`. The place words among a good's tags (`attaria`, `orchard`...) only
price it by district (`DISTRICT`); they do not say where supply comes from.

What is from the world notes and what was guessed. **Correct the GUESS column**: nothing in it is shown as fact to anyone but by what the place
sends.

| id | Name | Days | Travels | From the NOTES | GUESS |
| --- | --- | --- | --- | --- | --- |
| lake | Koran Lake | 0 | boats | jecooth; floating farm islands (ordus, gaton) | |
| kosha | Kosha | 1 | wagons and ferry | orchards round the city (gobum), tapas root (Farmer's Almanac of Kosha), farming villages | clay, gadinium, a share of herbs |
| attaria | Attaria | 2 | road and canal | grain and livestock, bruskav (west), skotter | ski and deram fruit, froughter leaf |
| spadilla | Spadilla | 4 | road | plains with few springs, bruskav herds, skotter | chedam |
| braskil | Braskil | 4 | road | a southern region of Kosh with a volcano (Mount Narabal) | iron, copper, tomatite, firesteel, glazes, ash falls |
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
  days, 24 to 44 days long) cut its food to about 0.35 and its other output to 0.75, and the city buys up grain to send relief: every famine has `relief`, "the grain going to <place>", for `why`.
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
- **Boards:** each market square has a big board: the day, what has risen and fallen most in the city, and what the world is doing. They are
  placed last in the plan, so nothing else moves, on ground with a clear strip in front to read them from.
- **Shipments:** beside each price board stands a second, larger one, "Shipments to Aritor": every place, boxes filled for how much is arriving
  (four is more than usual, three usual), what is wrong, and what it sends. Faced from within 5 m it is read: the account keeps
  `regions:{id:{state,title}}`. One canvas and one mesh serve every square. A square with no clear room for it would go without.
- **Food:** fresh food spoils in your pack after a few days. A new visit is one day later for your pack and for the mark your trades left on
  the market. A pack holds 24 measures.
- **Standing:** a keeper who will not talk to you will not trade. Reputation sets your price (`priceFactor`).
- **Gossip:** news of wars and shortages goes to keepers near you (`society.hear`), one key an event and part.
- **Parties:** each visit has its own `salt` (the count of visits) until the city keeps its date between visits. In a party the first one's
  holds for all (message `kind:'market'`, `room.shared.market`). Purse and goods are each player's own, saved under `'aritorTrade'`.
  Spectators have no market.
- **Journal:** the Trade tab shows the purse, what you carry and how long it keeps, and the prices you have seen, by trade, with where and
  when. A price counts as seen when you look at its slate, or face it from within 4 m. Once a shipments board is read, "Where goods come from" lists
  each place: its land, what it sends, how it stood and when.

`node tools/aritor_trade_test.mjs` checks the rules; `node tools/aritor_slates_test.mjs` checks the slates and boards in the city, headless
with the real plan. Both run in `room_check`.
