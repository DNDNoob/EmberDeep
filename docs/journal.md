# The journal

The player's book (L; Back on a controller in the lobby; "Journal" on the pause panel; LOG on a touch screen in the lobby). Code is in `src/journal/`:

- `index.js`: the tab registry, `JOURNAL_TABS`.
- one file per tab (`you.js`, `quests.js`, ...).
- `data.js`: `journalData(get, live)`, everything the tabs show, read from the saves. No page, no THREE, never writes, never throws on a broken save, and never calls `useQuests`, `useEpisode` or `useLibrary`.
- `book.js`, `style.js`, `art.js`: the book, its pages, keys and look. The paper and leather are painted on canvases; no bitmaps ship.
- `ink.js`: the drawing engine (pressure strokes, hatching, watercolor washes, fades), seeded. `plates.js`: the chapter paintings, one per tab id, as generators painted in idle time. `ornament.js`: initials, margins, rules, seals, door drawings, the web, bookmark marks and the cover.
- `studio.js` and `sketch.js`: portraits and creature studies, rendered from the game's own models and turned into ink and wash. `game.js` passes the book a sketcher (`journalModel` builds the model); only people met and creatures recorded are drawn.
- `fonts.js` and `fonts/`: Homemade Apple (chapter titles) and Satisfy (handwriting), Apache-2.0, inlined by `build.mjs`.
- `src/market-looks.js`: how each named market person is built, shared by `src/bazaar.js` and the portraits. A new named person goes there to get a portrait.

`game.js` only wires it: when it may open, holding the world as the pause panel does (solo stops, a shared game goes on), and closing it when what it was opened over is gone.

## Trade

Drawn from `data.trade` (`city-trade.js`, the saves `aritorTrade` and `ariSkills`; see `docs/aritor-trade.md`); no bookmark until there is a purse, goods, a seen price, a news board read, a place read about or some merchant XP. It lists the merchant rank and what the next one shows, the last news read, the purse, the pack, prices seen by trade, and "Where goods come from".

## Adding a tab

1. Add `src/journal/<id>.js` exporting `{id, name, order, visible(data), blocks(data)}`, and `mount(el, api)` only if it needs fields or buttons.
2. Append it to `JOURNAL_TABS` in `index.js`, and give its bookmark a color in `TAB_COLORS` (`book.js`).
3. Read anything new in `data.js`, from a save, inside `safe(...)`.
4. Give it a painting under its id in `PLATES` (`plates.js`); without one the chapter opens on its title alone.
5. Add cases to `tools/journal_test.mjs` (also run by `room_check`).

`blocks` returns small HTML strings, one per entry; the book flows them into pages and never cuts one (an over-tall block scrolls). Escape every dynamic string with `esc` (`blocks.js`). Give a heading the class `j-keep` so it stays with what follows. An empty tab shows one line saying what will appear there. No spoilers: nothing is named or counted until the player has found it.

## Maps

The Map tab (`map.js`) is one sheet over both pages. `maps/index.js` registers one descriptor a place (the fields are listed at its head); the tab shows only when `mapsFor` finds a place the player has visited, or is in now. A room says where the player is with `journalMap()` (`{id,x,z,yaw,plan}`); inside such a room M (MAP on a touch screen) opens the journal at the map.

- `maps/view.js`: pan and zoom (drag, arrows, right stick; wheel, +/-, pinch, triggers), Home finds the player. The whole place is painted once a session in idle slices. Up close, tiles are painted at the view's own scale when the motion stops, kept, and faded in. Nothing runs while the map is shut.
- On a tall page (a phone upright) the whole-city view opens on the descriptor's `home(aspect)`: the city fills the width, the lake fills above and below, and the rest of the sheet is a drag away.
- `maps/aritor*.js`: Aritor, read from the city's plan, its traced map and its signs. `maps/geom.js`: the arithmetic and the label placing.

A new building only needs an entry in `P.places`. The map draws it and letters its `name` (or `label`, `title`, sign, or else its id) with no change here; give it `w`/`d` or `r`. A burial ground or garden is drawn as open ground (or set `open:true`). A street is lettered when it has a `name` or a `road.<id>` entry in `PLACE_SIGNS` (the ring road has its own).

**Never on the map:** the dragon, its clearing or its name, street events, anything in `P.curios`, catacombs and any way into them, `ARITEA_COURT`, and anything flagged `hidden` or `secret`. `hush` in `maps/aritor-facts.js` drops an entry whose words say any of that, and the painter and the names read only what passes it. `tools/journal_test.mjs` checks it.

## Reputation contract

The Reputation tab draws `data.reputation`, a list with one entry per place that keeps a reputation (`[]` for none):

```js
[{id, name, view: {
  standing: {score, label},
  factions: [{id, name, score, label, note?}],
  people:   [{id, name, place, score, label}],
  deeds:    [{text, tone: -1|0|1, at, place?}],   // newest first; at: a gossip round number, for order only, never a date
  wanted:   [{id, place, by, text, reward?}],     // reward: a number of gems; 0 or none shows nothing
}}]
```

Places are drawn in turn, each under its name; a person's or deed's `place` shows only when it differs from that name. Scores run from -100 to 100. The tab is hidden while no view has anything to show.

The list comes from `reputationPlaces(load)` in `src/reputation-places.js`, where `load(key, default)` reads a save. The one place to call it is marked `REPUTATION` in `data.js`, which holds `[]` until that file is there.
