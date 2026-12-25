# The journal

The player's book (L; Back on a controller in the lobby; "Journal" on the pause panel; LOG on a touch screen in the lobby). Code is in `src/journal/`:

- `index.js`: the tab registry, `JOURNAL_TABS`.
- one file per tab (`you.js`, `quests.js`, ...).
- `data.js`: `journalData(get, live)`, everything the tabs show, read from the saves. No page, no THREE, never writes, never throws on a broken save, and never calls `useQuests`, `useEpisode` or `useLibrary`.
- `book.js`, `style.js`, `art.js`: the book, its pages, keys and look. The paper and leather are painted on canvases; no bitmaps or downloaded fonts.

`game.js` only wires it: when it may open, holding the world as the pause panel does (solo stops, a shared game goes on), and closing it when what it was opened over is gone.

## Trade

Drawn from `data.trade` (`city-trade.js`, the save `aritorTrade`; see `docs/aritor-trade.md`); no bookmark until there is a purse, goods, a seen price or a place read about on a shipments board. It lists the purse, the pack, prices seen by trade, and "Where goods come from".

## Adding a tab

1. Add `src/journal/<id>.js` exporting `{id, name, order, visible(data), blocks(data)}`, and `mount(el, api)` only if it needs fields or buttons.
2. Append it to `JOURNAL_TABS` in `index.js`, and give its bookmark a color in `TAB_COLORS` (`book.js`).
3. Read anything new in `data.js`, from a save, inside `safe(...)`.
4. Add cases to `tools/journal_test.mjs` (also run by `room_check`).

`blocks` returns small HTML strings, one per entry; the book flows them into pages and never cuts one (an over-tall block scrolls). Escape every dynamic string with `esc` (`blocks.js`). Give a heading the class `j-keep` so it stays with what follows. An empty tab shows one line saying what will appear there. No spoilers: nothing is named or counted until the player has found it.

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
