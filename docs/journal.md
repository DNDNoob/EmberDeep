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
- Aritor's townspeople: `aritor/life.js` `lookOf` gives the few numbers a person is made from (`folk.from`), `aritor/people/society.js` saves them for those met (`aritorFaces`, `faces-data.js`), and the sketcher builds the same `aritor-person`. Someone with nothing saved (met before this) has no portrait until seen again; never draw a stand-in for one of them.

`game.js` only wires it: when it may open, holding the world as the pause panel does (solo stops, a shared game goes on), and closing it when what it was opened over is gone.

## What is shown

`scope.js` is the one switch. `SHOWN=SCOPES.ari` makes the journal all about Ari, the world whose city is Aritor; `SHOWN=SCOPES.all` brings back the rest. With `ari`, `journalData` reads nothing of the maze or the desert market (run, level, gems, crawler sheet, market quests, people, web and reputation, strange doors, floors, trophies, maze creatures), shows only achievements that belong to the city's room, and keeps reputation and maps to the listed places. Nothing saved is deleted or changed. Quests and Discoveries have no bookmark until they have something of Ari's. Before a first visit there are only You and Notes, and nothing names the city.

A new section that isn't Ari's goes behind `data.scope` (`maze`, `market`, `places`) in the same way, and `tools/journal_test.mjs` checks both settings.

The player's Ari identity (`data.you.ari`, read from `ariCrawler` in either setting, once made) is drawn on the You page by `identity` in `you.js`; with `ari` it sits under their Ari name, above what the city says of them.

## Nature

The plants and animals of the city, each sketched the first time the player finds it. No count of what is left is ever shown.

- `nature-species.js`: the list (`id` is saved, never rename one), each with its note, the catalog model that is sketched and how it is posed (`view`). Notes say only what can be seen or is stated in the repo.
- `src/aritor/nature.js`: finding. A thing within its `REACH`, roughly on screen and not behind a building, held for about a second, is found. It reads what the city really places, so anything removed is simply not found. Never the dragon, curios, events or people.
- `nature-data.js`: the save `aritorNature`, `{v:1,seen:{id:{where,at}}}`; the first sighting is kept. `where` comes from the map's `locate`, so secret places are never named.
- `botany.js`: lets the studio draw the leaf cards cut out. `sketch.js` paints plants and animals with their own colors and a light pen.

A new species: add its catalog model to `src/assets/`, a row to `nature-species.js` and a reach in `REACH`. Trees of the plan (`TREES`) and the greenery's shrubs (`SHRUBS`) are already listed in `src/aritor/nature.js`, and a row is passed over until it exists; anything else needs a line in `scan` or `filing`.

## News

What the player has heard of the city's doings (`news.js`, the save `ariNews`, `src/aritor/news-book.js`; see "Word of mouth" in `docs/aritor-trade.md`): current stories newest first, older ones, and the talk of the town exactly as told, each with who told it (and who they had it from, when they did) and the market day. Only what was heard is there. The bookmark shows once the city has been visited.

## Conversations

The last talks with the people of the city and the ways they told (`talks.js`, the save `ariTalks`, `src/aritor/people/talk-book.js`). "The way there" comes first, because that is what the book is opened for halfway down a street: where to, the words as told, where it was asked from, who told it and the day. "What was said" follows, newest first, a line for each thing said, by the player ("You:") or by them; what the player was only told about somebody is in italics.

- `src/aritor/people/society.js` writes it down as it is said, whether the player picked a line, typed it or spoke it, and as they heard it (words in a language they lack stay as they sounded). A hello is kept only once the player has answered. The same person within four minutes is the same talk. Nothing is written while watching somebody else's visit.
- `LIMITS`: 25 talks of up to 14 lines, and 12 ways, so that the talks begin a few pages in; the oldest go first. The same place asked again from the same spot takes the old answer's place.
- Of somebody passing by only the talk is kept, with a name and a trade. They have no entry under People and are otherwise forgotten (`passers.js`).
- Everything in it is text: control characters go when it is written, and it is escaped when it is drawn.

## Trade

Drawn from `data.trade` (`city-trade.js`, the saves `aritorTrade` and `ariSkills`; see `docs/aritor-trade.md`); no bookmark until there is a purse, goods, a seen price, a place named by news or some merchant XP. It lists the merchant rank and what the next one shows, the purse, the pack, prices seen by trade, and "Where goods come from".

## Adding a tab

1. Add `src/journal/<id>.js` exporting `{id, name, order, visible(data), blocks(data)}` (and `mark`, a shorter word for the bookmark, where the name is longer than "Discoveries"), and `mount(el, api)` only if it needs fields or buttons.
2. Append it to `JOURNAL_TABS` in `index.js`, and give its bookmark a color in `TAB_COLORS` and a stitched mark in `MARKS` (both in `ornament.js`; `journal_test` fails a tab without them).
3. Read anything new in `data.js`, from a save, inside `safe(...)`.
4. Give it a painting under its id in `PLATES` (`plates.js`); without one the chapter opens on its title alone.
5. Add cases to `tools/journal_test.mjs` (also run by `room_check`).

`blocks` returns small HTML strings, one per entry; the book flows them into pages and never cuts one (an over-tall block scrolls). Escape every dynamic string with `esc` (`blocks.js`). Give a heading the class `j-keep` so it stays with what follows. An empty tab shows one line saying what will appear there. No spoilers: nothing is named or counted until the player has found it.

## Maps

The Map tab (`map.js`) is one sheet over both pages. `maps/index.js` registers one descriptor a place (the fields are listed at its head); the tab shows only when `mapsFor` finds a place the player has visited, or is in now. A room says where the player is with `journalMap()` (`{id,x,z,yaw,plan}`); inside such a room M (MAP on a touch screen) opens the journal at the map.

- `maps/view.js`: pan and zoom (drag, arrows, right stick; wheel, +/-, pinch, triggers), Home finds the player. The whole place is painted once a session in idle slices. Up close, tiles are painted at the view's own scale when the motion stops, kept, and faded in. Nothing runs while the map is shut.
- On a tall page (a phone upright) the whole-city view opens on the descriptor's `home(aspect)`: the city fills the width, the lake fills above and below, and the rest of the sheet is a drag away.
- `maps/setil.js`: the whole of Setil Island, read from the plan of the country (`docs/aritor.md`, "The country"). The room asks for it while the player is well out beyond the West Wall, and for Aritor's own sheet in and near the city.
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
