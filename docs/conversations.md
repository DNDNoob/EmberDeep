# Talking with characters

Players pick a reply, type, or just speak, and characters answer in their own words and remember what they were told.
All the rules live in `src/conversation.js` (no THREE, page, clock or game.js); hearing is `src/ai/listen.js`. A scene
never writes its own talk loop or prompt. Its header lists the exported functions and the shapes.

## How a turn goes

1. The player's words are cleaned (one line, no quotes, 240 characters).
2. `planReplies` picks who answers and in what order.
3. For each speaker in turn, `talkRequest` builds the `/talk` ask: who they are, what they remember, the last few turns,
   and up to two of their own true lines that bear on the words (`factsFor`). The second and third speaker also get what
   the one before just said. The last message is the player's bare words, a blank line, then one instruction in
   parentheses (what was overheard, "About you", up to two remembered things that match the words as
   `<name> told you before: "..."`, how to answer, "Write only the spoken words"). `talkAsk` and `talk()` in
   `tools/mimic_brain.py` must build it the same way.
4. `converse` asks the AI (twice at most, when the first line repeats an earlier one), tidies the reply (`cleanReply`: labels,
   even a misspelled own name, and narration are removed) and drops sentences that repeat them or the player. With
   no AI, answers with the character's own line (`fallbackLine`). A statement gets a reaction, not an answer.
5. The line is shown and spoken. If the player said four words or more, `/notes` then runs in the background and may
   keep one fact about the player, and how kind they were. The small model often returns neither, and the AI may be
   off, so plain word rules back it up, also for short lines: `selfStatements` keeps what the player said about
   themself (`Andy said: my sister Mia is a baker`), and `wordWarmth` gives -1 for an insult and +1 for an apology,
   thanks or a compliment.

When the AI isn't ready (downloading, off, failed) the ask resolves to null at once and the character answers with their
own line, so the player never waits. The browser model, the host's AI and the AI helper are described in
`docs/local-ai.md`; the two endpoints in `docs/mimic-brain.md`.

## What the player can say

A place that talks shows three replies, then a **Speak** row, then the type box.

- **Ready replies at once.** `suggest(persona, memory)` gives three after every line, without waiting for anything. When the
  line ends in a question, answers come first ("Yes, I think so." / "Not really." / "Why do you ask?"), then something
  more to talk about. Nothing said lately is offered again.
- **With no AI** (`{offline:true}`, or `memory.ai===false`, which the exchange sets from who wrote its last line) only what the
  ready lines can answer is offered: no question back, no "Tell me more about that.", and of the follow-ups only those in a
  category's `plain` list. The ordinary topics fill the rest.
- **Then the AI's.** Give `createExchange` `choices(body, {signal})` (the `/choices` ask) and `onChoices({id, list})`: once
  every line of the turn has been fetched it asks what the player could say back to the first answer (while it is still
  being spoken, ahead of `/notes`). `cleanChoices` keeps up to 3. New words, `leave` and `cancel` abort it; no answer
  changes nothing. `o.exchange` wires `choices` for any room that passes `onChoices`; pass `wantChoices()` returning false
  while there is nowhere to show them.
- **Swapping them in.** `mergeChoices(shown, list, {keep})`: theirs replace the ready ones, topped up to three. Pass
  `keep` = the highlighted row when the player has moved the selection since the list appeared, so its words don't change
  under them. Model text is untrusted: escape it in HTML.
- **Speak.** `o.speakRow?.()` gives `{label, off}` for the row and `o.listenOnce?.()` does one hands-free listen (turning
  the voice on as push to talk if it was off, until they stop or about 10 seconds), delivered to `o.onVoice`'s `hear`.
  Show the row dimmed when `off`; picking it then says why. Call `o.cancelListen?.()` when the list shuts.
- **A list the player can walk away from** (`src/talk-list.js`, used by `src/aritor/people/replies.js`): the room sets
  `S.listOpen` while it is up, so the up and down arrows and d-pad pick rows instead of walking or crouching, and
  `S.listKey(e)` takes the number keys, T and Q (close; Esc can't be relied on while the mouse is captured, so the hint names Q). Its buttons carry `data-room-choice` (`S.choose(i)`).

## Persona

Only `id` and `name` are needed. Put it on the character's descriptor.

```js
{id:'smith', name:'Gorrum Ironhand', short:'Gorrum', role:'the smith', place:'the lower hall',
 story:'...', manner:'Blunt and warm.', opinions:'...', knows:'...', secret:'...', talk:2, aliases:['smith'],
 everyday:{food:'I like onion soup with burnt cheese.'},          // a line or [lines] per category in CATEGORIES
 about:[['fennick|brewer','He melted my best ladle.']]}           // words (| between them) -> a line
```

- `everyday` and `about` lines are first-person spoken lines. The model gets them as facts, and without AI they are the
  answer. Concrete lines are what make a character sound like somebody.
- Write `manner` plainly. With metaphors in it, the small model turns every line into one.
- `talk` (1 to 5) is how likely they are to chime in. `secret` is only given to the model once the character likes the
  player enough.
- American spelling, all ages, never "boy", "girl", "sir" and the like.

## Adding talk to a place

`game.js` gives every room two things on `o`:

- `o.exchange(opts)` returns `createExchange(opts)` with `ask` (`/talk`), `notes` (`/notes`), `choices` (`/choices`, when `onChoices` is passed), `speak` and `hush` already
  wired. The room passes the other options (`memory`, `player`, `scene`, `extra`, `onLine`, `onState`, `onNotes`) and
  `voiceOf(id) -> {speaker, pos:{x,z}}` (a missing or empty speaker means captions only). Then `hear(words, people)`,
  `leave(id)` and `cancel()`.
- `o.onVoice({near, hear, saying})` returns `off()`. `near()` returns the people within earshot (`{id, name, short?,
  aliases?, dist (feet), facing, talk?, persona?}`) and is called a few times a second; `hear(words)` gets what the player
  said aloud; `saying()` returns the lines being said right now, so a character's voice coming out of the speakers isn't
  taken for the player's.

Call both on the room's first live update, never in `build()` (door preloading), and call `off()` when the room is
disposed. Watching guests don't register. Call them as `o.exchange?.(...)` and `o.onVoice?.(...)`; where `o.exchange` is
missing (node tests) use `createExchange` with `ask:async()=>null`.

Save each character's memory (`newMemory()`, read back through `cleanMemory`) and return the same object each time from
`memory(id)`: the exchange writes into it. `suggest(persona, memory)` gives three things the player could say, and
`greeting(persona, memory, {now, player})` an opener that remembers them.

## Earshot

- Only characters within 5 feet (`EARSHOT_FT`) hear, and at most the 3 closest (`HEARERS`). Never through walls.
- Rooms are in meters: feet = meters / 0.3048. In the maze one unit is 2.58 m (8.47 ft).
- Distance is between the bodies, not their centers: take 0.3 m off for the character and 0.2 m for the player (never
  below 0).
- Someone whose counter the player is standing at (at their talk spot, where the talk prompt shows) counts as in earshot.

## Turns

- A character who is named answers, alone unless another is named too.
- "Everyone", "you all", "you two", "anybody", "guys": all who hear, nearest first.
- Otherwise the one the player was just talking with (within about 20 seconds), or is facing, or is nearest, answers;
  each of the others may chime in, more often if they are talkative or know about the subject.
- Exactly one voice at a time. The next line may be fetched while one is spoken, but it is spoken only after that one
  ends (or its reading time, when silent).
- New words from the player drop whatever is queued and stop the current speaker. Someone who walks off is dropped.

## The microphone

- The mic is only listened to while `near()` returns somebody, and the mic is live. Otherwise nothing is analyzed.
- Speech is written out on this computer: by Whisper in the browser, or else by the AI helper at the address in Settings.
- The sound is never stored. The written words are kept in that character's memory and go into the AI ask like typed
  words do (for a guest whose own computer can't answer, to the host's AI).
- `createListener` handles open mic and push to talk, throws away coughs, the phrases Whisper invents for silence and
  echoes of a character's own line.

## Checks

`node tools/conversation_test.mjs` and `node tools/listen_test.mjs` (both run by `room_check`), and
`python3 tools/ai_prompt_check.py` after changing a prompt.
