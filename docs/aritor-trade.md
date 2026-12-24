# Aritor's market: live prices, wars and Kosh's coins (`src/aritor/trade/`)

What a thing costs in the city comes from how much of it the city has. Every good has a stock that fills (harvests, caravans, ships) and
empties (what the city eats, wears and burns) day by day. Seasons and events push those two; the price only ever follows the stock.
Nothing raises a price directly.

## Files

| File | What it does |
| --- | --- |
| `goods.js` | The goods, as data. Pure |
| `world-events.js` | Wars, harvests, closed roads, feasts: what happens in the world, as data, and the calendar that picks them. Pure |
| `market.js` | `createMarket({salt})`: stock and price of every good on any day. Pure |
| `coins.js` | Setil, duoa, gado: words for a sum. Pure |
| `account.js` | One player's purse, goods and mark on the market; buying, selling, changing gems; the save. Pure |
| `slates.js` | The price slates at stalls and counters and the big boards at the markets: drawing, aiming |
| `trade.js` | Puts it together for the room: day changes, a press on a slate, news for the gossip |
| `titles.js` | What the slates and the journal call a trade and a district. Pure |

Outside the folder: the slate and board models (`src/assets/aritor-trade.js`), where the boards stand (`town.js`, `P.priceBoards`) and the
journal's tab (`src/journal/trade.js`, `city-trade.js`).

## The market (`market.js`)

`createMarket({salt=0}) -> {at(day), events(day), price(id,day,{district,pressure,standing}), sellPrice(same), trend(id,day), why(id,day), news(day), movers(day,n)}`; also exported: `newsLines(market,day)`, the day's wars, other events and shortages as plain sentences

- `day` is the Ari day number (`Math.floor(skyState(step).t)`). Everything is a pure function of `(salt, day)`: the same for every player in a
  party, and ready for a clock that runs.
- `at(day)` runs the stock forward from 80 days earlier, starting at normal. The past fades with a time constant near 8 days, so the starting
  point no longer shows. Results are cached by day (small LRU). It costs well under 5 ms.
- Each day, for each good, with stock 1 = normal: `inflow = season * events * luck`, `use = season * events * stock^0.5` (dear things are used
  less), `stock += (inflow - use) / days`, where `days` is how many days' worth the city keeps (bread 2, jewels 30).
- `price = base * district * stock^-elastic`, times the reputation tier's factor for the player's own prices, clamped to 0.4 to 4 times base,
  whole setil, at least 1.
- `sellPrice` is what a keeper pays: 70% of the price before the reputation factor (never above 80% of what the same keeper asks this player), rounded
  down. A sale is priced at the stock as it will stand once the keeper has the item. The same place never pays what it asks, so buying and selling
  on the spot always loses.
- A district makes a thing cheaper where it lands or is made (fish at the harbor) and dearer far from it (`DISTRICT` in `goods.js`), so carrying goods
  across the city can pay.
- `trend(id,day)`: -2..2 against 6 days before. `why(id,day)`: the strongest cause in a few words ("the war in the Reshav", "winter"), or ''.

## World events (`world-events.js`)

`{id, kind:'war'|'harvest'|'road'|'feast'|'craze'|'luck', name, weight, days:[min,max], lead:[min,max], season?, supply:{tag|good:factor}, demand:{...}, talk:{lead,on,over}}`

- Supply and demand factors are by good id or by tag (`food`, `arms`, `reshav`...), and multiply.
- An event has three parts: talk of it (`lead`: demand already moves a little, because people stock up), the thing itself (ramps in and out over a
  few days), and its end (stocks take their time to recover).
- The calendar is drawn from `salt` in windows of days, so any day can be asked for directly. One war at most at a time, and no opposite events
  at once: an event with `yields` (a poor harvest, thin nets) is left out if it would share a day with the one it names.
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
- **Food:** fresh food spoils in your pack after a few days. A new visit is one day later for your pack and for the mark your trades left on
  the market. A pack holds 24 measures.
- **Standing:** a keeper who will not talk to you will not trade. Reputation sets your price (`priceFactor`).
- **Gossip:** news of wars and shortages goes to keepers near you (`society.hear`), one key an event and part.
- **Parties:** each visit has its own `salt` (the count of visits) until the city keeps its date between visits. In a party the first one's
  holds for all (message `kind:'market'`, `room.shared.market`). Purse and goods are each player's own, saved under `'aritorTrade'`.
  Spectators have no market.
- **Journal:** the Trade tab shows the purse, what you carry and how long it keeps, and the prices you have seen, by trade, with where and
  when. A price counts as seen when you look at its slate, or face it from within 4 m.

`node tools/aritor_trade_test.mjs` checks the rules; `node tools/aritor_slates_test.mjs` checks the slates and boards in the city, headless
with the real plan. Both run in `room_check`.
