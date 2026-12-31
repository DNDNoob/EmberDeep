# Reputation

The crawler and every person in a place have a **reputation**: a score from -100 to 100. Stealing and hurting lower it,
charity and jobs raise it. Each **faction** also keeps its own score of each of them, so a crawler can become an enemy of the
state: the law puts a bounty on them, guards may know their face and wanted posters can go up.

The engine is `src/reputation.js`: plain rules and data, no THREE, no page and no clock of its own, so any scene can use it
and node can test it (`tools/reputation_test.mjs`). It works with [Gossip](gossip.md): a deed is news, and a score only moves
as far as people know. Each place has a book of its own, as it does for gossip: the desert market now, a city later.

## A book

```js
{people:{dorn:{faction:'watch'},pip:{faction:'kids',base:20},hermit:{}},
 factions:{watch:{name:'Market Watch',law:true},guild:{name:'Traders',friends:['kids'],rivals:['thieves']},
   kids:{name:'Kids'},thieves:{name:'Thieves'}},
 habits:[{by:'pip',kind:'help',to:'ossi',text:'Pip swept Ossi\'s step'}]}
```

- An **actor** is `'crawler'` (the player) or a person id of the book. Person ids should match the place's gossip book.
- **base** is where a person's score starts and drifts back to (0 when left out). The crawler starts at 0 and does not drift.
- A **law** faction books crimes. **friends** and **rivals** are read from the faction of whoever a deed was done to.
- **habits** are things the people do on their own.

## Deeds

| kind | weight | bounty |
|---|---|---|
| `steal` | -10 | 5 |
| `rob` | -18 | 10 |
| `hurt` | -14 | 8 |
| `kill` | -45 | 40 |
| `threaten` | -6 | 2 |
| `lie` | -4 | |
| `rude` | -2 | |
| `kind` | +2 | |
| `play` | +2 | |
| `help` | +4 | |
| `charity` | +6 | |
| `return` | +7 | |
| `quest` | +8 | |
| `amends` | +5 | |

The deeds with a bounty are **crimes**. A good deed of the same kind, by the same actor to the same person, within 12 rounds
counts less each time (a half, a third...), so charity can't be farmed. Crimes never count for less.

A place can stop a kind of deed from lifting the crawler past a score: `reputation(book,R,{caps:{charity:20}})` (Aritor's
alms). Under it they count as ever; at or above it they add nothing to the score or the factions, and lower nothing.

`deed({mine})` is what the one it was done to says of it to the crawler; left out, a plain line for the kind ("You stole
from me. I have not forgotten.").

## How far a deed reaches

A deed moves a score only as far as people know of it: `reachOf(n)` is nothing for nobody, then `0.4 + 0.1 n`, up to all of
it at six people. Witnesses learn it as gossip; as it passes on, the difference is added. Forgetting takes nothing back, and
neither does a deed dropping off the list (the last 40 are kept). With no gossip web (`web:null`), reach is the number of
witnesses.

- A **good deed nobody saw** does nothing. So does an unseen lie or rudeness.
- A **crime nobody saw** is *open*: the person it was done to knows only that someone did it ("Someone stole from Ossi").
  Each round for a while they have a chance of working out who (`FOUND_OUT`, `FOUND_ROUNDS`). Then they learn the true news,
  and it spreads from there.

## Factions

With the same reach, the faction of whoever it was done to moves by the deed's full weight, its friends by half, and its
rivals the other way by a quarter. A law faction also minds every crime in full and notices good deeds a little (0.3), except
that when its own member is the target the deed counts with it once.

## Wanted

A crime is **booked** once, when someone of a law faction sees it or hears of it: its bounty is added (up to 99).

| level | `WANTED` | when |
|---|---|---|
| 0 | clear | bounty under 4 |
| 1 | watched | bounty 4 or more |
| 2 | wanted | bounty 10 or more |
| 3 | enemy of the state | bounty 30 or more, or 10 or more while a law faction's score is -60 or worse |

The crawler's bounty falls by 1 every five rounds, but never while they are an enemy of the state. `payFine(actor)` clears
it, settles those crimes and earns a little back with the law; the scene takes the money. `payFine(actor,{left})` is for a
fine that could not all be paid: the crimes are settled just the same and `left`, 9 at most (`OWED_MAX`), stays as bounty. `crimesOf(actor)` with
`CRIME_NAMES` gives the words for a wanted poster.

The level is the law's; it does not say who else knows. In Aritor a townsperson treats a wanted crawler as wanted only if they
have a reason to know (`aware` in `src/aritor/people/society.js`, `docs/aritor.md` "Gossip and reputation").

A guard asks `recognizeChance(level,{dist,range,cover})`, the chance **per second** of recognizing someone: nothing at level 0,
higher with the level and closeness, lower with cover (0 bare-faced, 1 fully hidden). The scene rolls it, as
`rng() < chance*dt`, and decides what a guard does next.

## What a score changes

`tierOf(score)` gives the tier, and `TIERS` holds what goes with it.

| tier | score | price | first feeling |
|---|---|---|---|
| hated (no trade) | -60 and under | 1.5 | -3 |
| disliked | -25 and under | 1.25 | -1 |
| little known (`unknown`) | under 10 | 1 | 0 |
| well liked (`liked`) | under 35 | 0.95 | 1 |
| respected | under 70 | 0.9 | 1 |
| beloved | 70 and up | 0.8 | 2 |

Use `priceFactor`, `firstFeeling` and `willTrade`. `say(actor)` gives one sentence for the local AI or a profile, such as
"Zed is well liked here; the Market Watch is watching Zed."

## Adding it to a place

Give it the place's book, a saved state, dice, the gossip web and names:

```js
const R=cleanReputation(saved.rep,book);
const rep=reputation(book,R,{rng,web,name:id=>id==='crawler'?crawlerName():web.nameOf(id)});
```

Call `deed` when something happens, with whoever could see it:

```js
rep.deed({kind:'steal',to:'<kid id>',text:'Zed ran off with the children\'s ball',witnesses:[...]});
```

It returns the deed and `delta`, the change to the doer's score right now (or null for a kind or doer it doesn't know). A
`key` can name the news when the scene wants to; give each happening its own.

When the place's gossip spreads, call `web.spread(1)` and then `rep.tick(1)`. It works out unseen crimes, lets people do their
habits, slips their standing back toward their base, cools the crawler's bounty and applies what has spread
(`{found, habits, changed}`). Call `rep.refresh()` after news moves some other way, such as a crawler telling a guard.

Read `standing(actor)`, `faction(actor,id)`, `factionsOf(actor)`, `bounty(actor)` and `wanted(actor)` as needed.

## Showing it elsewhere

`reputationView(saved, book, {met, name, place})` turns a saved state into plain data for a journal or profile: the
crawler's `standing`, every `factions` entry (with a `note` on the law when it matters), the `people` they have met, their own
`deeds` newest first and any `wanted` notice. It never throws and never changes the save. Text is not escaped.
`reputationPlaces(load)` in `src/reputation-places.js` returns `[{id,name,view}]` for every place with a saved reputation,
where `load(key, default)` reads the save.

## In the desert market

- The book is `src/market-reputation.js`: the factions (the Stallholders, Vernon's Library, the Caravans, the Pit and the
  Market Watch), where each person starts, and their habits. The state is `D.rep` in the market's save.
- The Watch is Captain Sabra at her post in the plaza and Dorrin on patrol (`src/market-watch.js`, which also has the
  posters). At level 1 they keep an eye on you; from level 2 posters go up and Dorrin walks after you. A catch takes the
  fine from the purse, never below nothing. No chase runs over an open panel or a bout, inside an episode's place, or in the
  first seconds after arriving.
- Deeds: gifts, theft and roughing up at the three stalls (once per person per ten minutes), the alms bowl, jobs paid at the
  board, the lamp, the water, a friendly bout with Gravel, and kind or rude talk. The captain takes fines and amends.
- Starting a new crawler ends the old one's standing, bounty and deeds (`forgetCrawler`), and the gossip about them.
- A score changes box and tome prices (`priceFactor`), turns away the hated (`willTrade`), sets how a stranger first feels
  (`firstFeeling`) and draws remarks in passing. The local AI gets `say('crawler')` first in `heard`.

## In Aritor

- The book is `cityBook(P)` in `src/aritor/people/book.js`: the same object serves gossip and reputation. It is built from the
  city's plan, so it has a person for every store and stall counter, guard post, patrol's first pair and child at play (some 560),
  two dozen or so written by hand and the rest made from their spot's id. `at` maps a townsperson's life id (`at...`, `beat...`) to
  a person; `mika`, `tolo`, `dask`, `captain`, `royalcaptain` and `post0`..`post4` are fixed ids, and `posts.guard` the guardhouses.
- Two factions are the law, the City Guard and the King's Guard. The others are the market and tavern keepers, the harbor, college,
  smiths, noble and lower quarters, and the street children.
- The save is `'aritor'`: `{v:1, gossip, rep, book}`. `book` is `saveBook(book,G)`, a copy of the people met and those tied to them,
  so a journal or profile can show them without the plan; `savedBook` reads it back safely. `reputationPlaces` shows the city once
  somebody has been met or something done.
- What people say about a standing is in `src/aritor/people/lines.js`. `node tools/aritor_people_test.mjs` checks both.

## Saved state

`newReputation()` is the saved shape; `cleanReputation(saved, book)` tidies it on load and drops people, factions and kinds
the book or the rules no longer have.
