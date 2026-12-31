# Gossip

Every person in a place has a **character profile** that grows as the crawler meets them, a **web of ties** to the others
(married to, works with, brings tea to...), and a head full of **news** that they pass along those ties. News comes from the
world (what someone saw: a bout won, a lamp given back) and from crawlers (what a crawler told someone, through the local AI).
Quests hook in through **leads**.

The engine is `src/gossip.js`: plain rules and data, no THREE, no page and no clock of its own, so any scene can use it and
node can test it (`tools/gossip_test.mjs`, run by `room_check`). It is on in the desert market (`src/bazaar.js`, book in
`src/market-gossip.js`) and in Aritor, which has a book of its own (see "In Aritor").

## A book

```js
{people:{bram:{name:'Bram',role:'a baker',details:['Bram bakes before dawn.', ...],traits:{talk:5,tight:1,memory:3,wits:3,charm:4}}, ...},
 ties:[{a:'bram',b:'yori',label:'is married to',back:'is married to',strength:3,note:'Bram and Yori married last spring.'}, ...],
 rumors:[{key:'lead-lamp',quest:'lamp',lead:true,who:['teb'],text:'Teb has lost his brass lamp again'}]}
```

- **details** are told in order, one more each time the crawler meets them (the scene decides what a meeting is: the market
  counts one per visit). A simple person can have none.
- **ties** read "a label b" and, from the other end, "b back a". Strength 1 to 3: a closer tie passes more news. A tie becomes
  known to the crawler one per meeting (strongest first, from the second meeting), when they ask someone about the others,
  and when someone passes on news and says who told them.
- **traits**, each 1 to 5 (3 when left out):
  - `talk` shy .. chatterbox: how often they pass news on, and how readily they tell a crawler
  - `tight` blabs anything .. tight-lipped: how much they hold back, from contacts and from crawlers
  - `memory` forgetful .. never forgets: how many rounds news stays in their head (`remembers`)
  - `wits` and `charm`: how well they fish news out of a contact who isn't sharing

## How news moves

Gossip moves in **rounds**. Each round, everyone with fresh news may pass each piece to each contact with
`shareChance(from, to, strength)`: the holder's talk and tight decide how much they share, the contact's wits and charm how much
they fish out. News passes on at most three times (`MAX_HOPS`), only while fresh, and slips out of a head after
`remembers(traits)` rounds. A lead someone saw first hand is never forgotten.

The market runs a round every 40 seconds while the crawler is there, and catches up one round for every ten minutes away
(at most six) when they come back. So news is cheap to keep: only people with fresh news roll, and nothing runs while nobody
is in the place.
When a new crawler is started, the news about the old one is forgotten.

When a crawler asks someone for gossip (`tell`), they pass on the next piece the crawler hasn't heard, leads first. Someone
tight-lipped or shy has to be coaxed: the market rolls d20 + Charisma against `coaxDc`, which drops the more they like you.

Nobody tells news about themselves as news: an item that names the teller (or is `about` them) is skipped, unless it has a
line of theirs in `mine: {personId: line}`, which is then what they say. Give a rumor one where its subject is the only one
who knows it, or a lead would never be told.

Kind or unkind news about the crawler (`tone` 1 or -1) nudges how each person who hears it later feels about them.

## Quests

- A rumor with `quest` and `lead:true` is a lead. Hearing one tells the crawler about a job on the board, or, once the job is
  taken, files it under that quest (`leadsFor`), which the Quests page on the P.H.O.N.E. shows.
- A quest step can wait for a lead: `when:{kind:'hear', what:'<the rumor key>'}`. The market sends `{kind:'hear', what:key}`
  whenever the crawler hears a piece of news.
- A scene can start rumors any time with `learn(person, {key, text, quest, lead})`: the market tells whoever stands nearest
  the brass lamp's hiding spot where it is, and an episode's cast knows where its trouble is.

## The local AI

When the market asks the local AI for a line (`/npc`), it sends the person's nature, what they have heard lately and what came
out about them before, and, when asked for gossip, the news to pass on. The reply may carry `news` (something the crawler told
them, which goes round as news from the crawler) and `fact` (a new detail about themselves, kept on their profile). See
`docs/mimic-brain.md`. Without the local AI, gossip is passed on in fixed lines.

## Reputation

[Reputation](reputation.md) rides on the same web: a deed is news, and its score moves as far as the news gets. The market
runs a reputation round with every gossip round. Deeds that count for or against the crawler go through `rep.deed`, which
tells the witnesses itself, so don't also call `learn` for them.

## In Aritor

`cityBook(P)` (`src/aritor/people/book.js`) is the city's book: `people`, `ties` and opening `rumors`, and the factions and habits
reputation reads. Every record also has where the person stands (`x`, `z`, `district`), their `kind` and, for keepers, `trade` and
`store`. Neighbors are tied, tavern keepers know the whole street, suppliers cross the quarters and the guards report up to their
captain, so news can get from anywhere to anywhere. `nearestPerson(book,x,z,filter)` finds who was close by, and `eventNews` in
`lines.js` is what a street event leaves them saying. The save keeps only the people met and their ties (`saveBook`). Details are
third-person sentences, as the market's are. The journal's People tab lists the city's people after the market's
(`src/journal/city-people.js`), and its drawn web holds the 24 best-connected of them at most.

## Saved state

`newGossip()` is the saved shape; `cleanGossip(saved, book)` tidies it on load and drops people the book no longer has.
The market keeps it with its own save (`D.gossip`).
