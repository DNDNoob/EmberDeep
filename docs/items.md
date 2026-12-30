# Items: potions and weapons

Every potion and every Blacksmith weapon is one descriptor file in `src/items/`, collected by `src/items/index.js`.
`game.js` asks `itemDef(id)` (or the arrays behind it) for what an item does instead of chaining `if(id===14)` or
`id==='hammer'`, so a new potion or weapon is one new file and one import line. `node tools/item_check.mjs` (run by
`tools/room_check.mjs` and the CI checks) enforces it.

```
src/items/
  index.js          POTION_DEFS (by id), WEAPON_DEFS, itemDef(id), allItems()
  ingredients.js    the 14 ingredients (id, name, col, where)
  define.js         small helpers for descriptors (lv)
  potions/NNN-name.js   one file per potion, 1-124
  weapons/<id>.js       one file per weapon
src/potions.js      the recipe book and the blends, built from the descriptors (brew, brewAny, potInfo, scaleText, TIER_K/TIER_M)
src/weapons.js      WEAPONS / WEAPON in the shape the Blacksmith and the HUD read, built from the descriptors
```

What stays in `game.js` is the generic flow: the belt and bag, the brewing menu, thrown flasks in flight, the status table that
the effects set (`psSet('quick', 45)` and the `potSpeed`, `potMon`, `potTick` code that reads it), weapon XP, ranks and levels,
`wAttack` / `wHit` / `wApply` / `wKill`. An effect that only one item has lives in that item's file.

## The item context

Descriptors never import `game.js`. Every hook gets `X` as its last argument, the item context (`ITEM_CTX` in `src/game.js`): getters for
the game things a hook may touch (`P`, `F`, `R`, `POT`, `say`, `sfx`, `tone`, `psSet`, `pe`, `potPlace`, `potMons`...). Let-variables
(`F`, `state`, `flashT`, `pkShake`, `lowFuelSaid`) are live through `X.name`. Pull what you need with
`const {P, say, psSet} = X;` at the top of the hook. If a hook needs a game function that is not in the context, add a getter to
`ITEM_CTX`; `item_check` fails when a descriptor uses a name the context does not have.

## Adding a potion or weapon

### A potion

1. Copy a neighbor in `src/items/potions/` (for a buff, `003-quickstep.js`; for an area potion, `057-web-bomb.js`) to
   `NNN-name.js`, where NNN is the next id (raise `MAX_ID` in `src/potions.js`; ids are saved in the recipe book and must never be
   reused or renumbered).
2. Fill in the data: `id`, `kind: 'potion'`, `name`, `tier` (1-4), `col` (`#rrggbb`), `recipe` (tier 1: two ingredient ids; tiers 2-4: two
   potions of the tier below), `debuff: true` for a potion that is bad to drink, and the two description lines `you` (what drinking it
   does) and `mon` (what it does to a monster). Seconds and minutes in the text are scaled by tier for you.
3. Fill in the hooks (all optional, but at least one is needed):
   - `drink(c, X)`: the effect on a player it lands on, or who drinks it. `c` is `{id, x, z, by, mine, host, drink, yaw, m}`: `c.drink`
     when it was drunk, `c.mine` when the user is this player.
   - `splash(s, c, X)`: the effect on a monster `s` in the splash (the host runs it).
   - `area(c, X)`: an area potion that replaces the plain splash (zones, shockwaves, floor-wide effects). `areaOnly: true` skips `drink` for
     the user. `gems: n` is loot the user sees per monster splashed.
   - `preLand(m, c, mine, X)`: runs before anything else when it lands; return `true` to stop (Smelling Salts use it to get a downed friend up).
   - `throwMsg(m, X)`: add fields to the `pt` message when the user throws it (the Swap Draught names the creature so everyone agrees).
   - Durations go through `psSet(key, seconds)` (player) and `pe(s, key, seconds)` (monster) so they stretch with the tier. A new status key needs
     its behavior in the status code in `game.js` (`potSpeed`, `potMon`, `potTick`, `POT_NAMES`), like Quickstep's `quick`.
4. Import it in `src/items/index.js` and add it to `POTION_DEFS`.
5. `node tools/item_check.mjs`, then the potion tests (`node tools/potion_test.mjs`) and a player-facing post in `src/news.js`.

### A weapon

1. Copy `src/items/weapons/sword.js` (melee) or `crossbow.js` (shot) to `<id>.js`.
2. Data: `id`, `kind: 'weapon'`, `style: 'melee' | 'shot'`, `name`, `cost` (gems), `col`, `blurb`, five `paths` (`name`, `per`, and an `aug`
   borrowed from another weapon: `{name, from, text}`), and `stats(L, A)`, which turns the five path levels and the five bought augments
   into numbers (the fields are listed at the top of `src/weapons.js`). Ids are saved in the smith save and must never change.
   `prize: true` keeps it out of the Blacksmith's shop until the player owns it (the rubber mallet comes from the carnival).
3. Hooks: `onSwing(st, X)` and `onHit(hits, X)` for a melee weapon (the whoosh and the thud, a screen shake); `onShoot(X)` for a shot weapon;
   `hold(D)` for the point on the model the fist closes round and the way the shaft runs (`{p,d}` in the frame `f`; without it, the first
   `dir` that `draw` asks for; `docs/hands.md`), `draw(D)` for the model in the left hand. `D` has the hand frame `f` and point `h`, the swing pose (`p`, the eased `e`, `up`, `sw`),
   `dir`/`at` helpers, the drawing primitives (`seg`, `slab`, `ball`, `fpt`), the weapon state `W` and the palette. Return `null`, or
   for a glowing tip the point from `fpt`.
4. Import it in `src/items/index.js` and add it to `WEAPON_DEFS`. A new field that `stats()` returns needs the code in `wAttack` / `wHit` /
   `wApply` that reads it.

## Ingredients

`src/items/ingredients.js` lists them; the tier-1 recipes on the potion descriptors name them by id, and `AFFINITY` in `src/potions.js` says
which effect an ingredient adds to a blend. A new ingredient needs an `AFFINITY` row (the check fails without it) and a place in
`potSeedIngredients` in `game.js` to turn up in the maze. The bag is saved by ingredient index, so append, never insert.

## Saves and the network

- Potion ids (the recipe book, `brewBook`) and weapon ids (the smith save) are persisted; `item_check` keeps the ones old saves hold alive.
  The belt and status effects are not saved.
- A thrown flask is `{k:'pt'}` / `{k:'pth'}` (`src/mp/potions.js`), a weapon hit `{k:'wh'}`, a kill reward `{k:'wk'}` (`src/mp/weapons.js`).
  The wire format did not change when the items moved; keep it that way, old clients are still out there.
