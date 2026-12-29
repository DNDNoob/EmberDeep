# Mimic brain: local AI picks what the mimic says

Optional. When the host turns on **Local AI picks the mimic's lines** (pause menu, host only), the host's browser talks to a small HTTP service on the host's own computer. If the service is missing or slow, the mimic falls back to its built-in choice (longer, louder clips, never the same one twice in a row).

Default address: `http://127.0.0.1:7794/emberdeep`. It can be changed in the pause menu.

## Running it

`tools/mimic_brain.py` is a ready-made service (Python standard library plus faster-whisper):

```
uv run --with faster-whisper --with av==18.0.0 python tools/mimic_brain.py
```

av is pinned to 18 because av 19 breaks faster-whisper's audio decoding.

It transcribes with faster-whisper `small.en` on the CPU, so the graphics card stays free for the game, and writes lines with Ollama (through AI-Router's queue at `127.0.0.1:7790/ollama`, or straight to `127.0.0.1:11434` if the queue is not running). `GET /emberdeep/health` shows it is up, which model it is using and how fast the last reply was. Settings are environment variables listed at the top of the file.

### Which chat model

The service tries chat models biggest first: `gpt-oss:20b`, then `qwen3:8b`, then `qwen3:4b-instruct-2507` (change the list with `MIMIC_MODELS`). It skips models Ollama doesn't have, so the same service runs on a big desktop and on a laptop. It times every reply from Ollama's own numbers (queue waits don't count):

- **First words:** loading, reading the prompt and any thinking before the answer starts. Slow is over 1 second (`MIMIC_FIRST_WORDS`).
- **Speed:** tokens written per second. Slow is under 12 (`MIMIC_MIN_SPEED`).

If two of the last three replies are slow, or a reply fails (an error, out of memory, or no answer in 20 seconds), the next smaller model takes over, and a failed request gets one more try on it. After 30 minutes (`MIMIC_RETRY_BIGGER`) the bigger model gets another chance. A model's first reply after a switch doesn't count against it if it was only slow from loading.

A whole reply rarely arrives in 1 second, even on a fast card: a merchant's line is 40 to 60 tokens. So the 1-second limit is on the first words, and speed is judged separately.

To pin one model, set `MIMIC_MODELS=qwen3:4b-instruct-2507`. On a laptop CPU, `large-v3` takes about 12 s per clip; `small.en` or `distil-large-v3` are much faster, and transcription is background work, so slow only means fewer clips get text.

## One click on the PC

`tools\npc-voices\start-npc-voices.cmd` (for an AI Hub card, or double-click it) does all of it: pulls Ember Deep
(fast-forward only, never a clone with local changes), makes sure Ollama answers and has a chat model (pulls
`qwen3:8b` if none of the ladder's models is there), starts AI-Router's voice server or restarts it when its code is
newer than the running copy, does the same for this helper, and designs any `doorsim.<speaker>` voice from
`tools/voice/voices.json` the voice server doesn't have yet. It is safe to press again. `stop-npc-voices.cmd` stops the
helper and frees the voice server's model. AI-Router itself is updated by its own job queue, never by this script; set
`AI_ROUTER_DIR` if it isn't in `%USERPROFILE%\AI-Hub\ai-router`. Progress goes to `npc-voices.log` in this folder.

## Endpoints

`POST /emberdeep/transcribe`
Body: the raw clip audio, usually `audio/webm` (Opus), 0.6 to 4.5 seconds.
Reply: `{"text": "over here, I found a shard"}`. faster-whisper is a good fit.

`POST /emberdeep/pick`
Body:
```json
{"as": "Sam", "victim": "Andrew", "depth": 3, "dark": false, "distance": 7.5, "last": "id:4",
 "clips": [{"key": "id:3", "text": "wait for me", "seconds": 1.4}, {"key": "id:4", "text": "over here", "seconds": 0.9}]}
```
`as` is the player the mimic is pretending to be, `victim` is who it is hunting, and `distance` is in tiles.
Reply: `{"key": "id:3"}`, one of the given keys. Pick the line most likely to make `victim` walk toward `as` (calls for help, "come here", "I found it"), and avoid `last`. A small model (qwen3:4b-instruct) is plenty. It is asked a second or two before the line is needed, so a reply within about 1.5 s is used right away and a slower reply is used for the line after.

`POST /emberdeep/riddle`
Body: `{"depth": 3, "salt": "some unique token"}`.
Reply: `{"riddle": "...", "answer": "..."}`. One original riddle. The game asks this when someone walks up to the hooded figure in a stone maze. A reply within about 20 seconds is used. If this fails, the game asks a smaller built-in question instead.

`POST /emberdeep/judge`
Body: `{"riddle": "...", "answer": "a shadow", "guess": "shadow"}`.
Reply: `{"ok": true}` or `{"ok": false}`. The player's words come here. Accept a paraphrase. Do not send the answer back to the page.

`POST /emberdeep/fabricate`
Body: `{"system": "...", "prompt": "...", "options": {"temperature": 0, "seed": 212, "num_predict": 84}, "format": {...}}`, or `{"warm": true}` to load the model only.
One call of the Fabricator's planner (`tools/fabrication-planner.mjs`), sent as it would send it to Ollama, when this browser's own model can't plan: its load check found it gives scrambled answers on this graphics card, or the helper is turned on in Settings. The service asks Ollama's `MIMIC_FABRICATION_MODEL` (default `qwen2.5-coder:1.5b`, the model the planner's prompts are written for) with the given JSON schema.
Reply: `{"text": "..."}`, the model's reply as it wrote it. `{"error": "model", "model": "qwen2.5-coder:1.5b"}` means Ollama doesn't have the model yet (`ollama pull` it; the NPC voices starter does this).

`POST /emberdeep/npc`
Body:
```json
{"speaker": "bazaar_ossi", "name": "Ossi Dunewalk", "role": "a spice seller ...", "story": "...", "manner": "...", "knows": "...",
 "secret": "", "mood": "friendly", "crawler": {"name": "Zed", "race": "Elf", "job": "Rogue", "level": 2},
 "history": [{"who": "crawler", "text": "Tell me about yourself."}, {"who": "npc", "text": "..."}],
 "topic": "market", "say": ""}
```
A merchant in the desert market door talking to the crawler. The back stories live in `src/bazaar-rules.js` (`PERSONAS`). `topic` is `self`, `market` or `others` when the crawler picked a question; `say` is what they typed instead (140 characters at most). `secret` is empty until the merchant likes the crawler enough. `history` is the last few lines between them.
Gossip (src/gossip.js) adds optional fields: `nature`, the merchant's gossip traits in words; `heard`, up to four lines of news they have heard lately ("Teb told you: ..."); `notes`, what came out about them in earlier talks; and, when `topic` is `gossip`, `pass`, the one piece of news to pass on (empty when they have nothing new).

Reply: `{"line": "...", "warmth": 1, "news": "", "fact": ""}`. `news` (optional) is anything new the crawler told them, in the third person, which then goes round the market as gossip from the crawler; `fact` (optional) is a new detail they told about themselves, kept on their profile so later talks stay consistent. `line` is what the merchant says out loud, one to three short sentences; the game speaks it in that merchant's own voice through the live voice server. `warmth` is 1, 0 or -1 for how kindly the crawler spoke, and nudges how the merchant feels about them (at most one step up and two down per visit). A reply within about 20 seconds is used. If this fails, the merchant answers with a fixed line for that topic.

`POST /emberdeep/talk`
Body (built by `talkRequest` in `src/conversation.js`; every field but `name` and `words` is optional):
```json
{"name": "Gorrum Ironhand", "short": "Gorrum", "role": "the smith", "place": "the lower hall", "story": "...", "manner": "...", "opinions": "...", "knows": "...",
 "secret": "", "keeps": true, "mood": "friendly", "scene": "...", "remembered": ["..."], "nature": "...", "heard": ["..."], "language": "",
 "player": {"name": "Zed", "what": "a level 2 Elf Rogue"}, "history": [{"who": "crawler", "text": "..."}, {"who": "npc", "text": "..."}],
 "words": "what do you eat down here", "facts": ["I like onion soup with burnt cheese."], "overheard": {"name": "Ilse", "text": "Bread."}, "askBack": false, "again": false}
```
Open talk with any character, typed or spoken (`docs/conversations.md`). The model gets plain chat turns rather than a JSON ask. `facts` are the character's own true lines that bear on the words, `overheard` is what another character just answered, and `again` asks for a fresher second try. Reply: `{"line": "..."}`, or `{}` when the model gives nothing. The game tidies the line again. `talk` in `tools/mimic_brain.py` and `talkAsk` in `src/ai/brain-prompts.js` must stay word for word alike (`tools/ai_prompt_check.py`).

`POST /emberdeep/notes`
Body: `{"name": "Gorrum Ironhand", "short": "Gorrum", "player": {"name": "Zed"}, "words": "I have a sister who bakes", "line": "Bread!"}`.
Asked in the background after a line is shown, when the player said four words or more. Reply: `{"warmth": 1, "remember": "Zed has a sister who bakes", "news": "", "fact": ""}`, or `{}`. `remember` is one fact the player told about themself; anything the player's words don't back up is dropped. `warmth` is 1, 0 or -1.

`POST /emberdeep/choices`
Body (`choicesRequest` in `src/conversation.js`): `{"name": "Gorrum Ironhand", "short": "Gorrum", "player": {"name": "Zed"}, "line": "Bread! You like bread?", "words": "what do you eat"}`.
Asked once a turn's lines are all in: what the player could say back to the first answer. The model writes plain text, one reply a line.
Reply: `{"text": "..."}`, or `{}`; the game tidies it (`cleanChoices`) and keeps up to 3. A helper without this endpoint is fine: the ready replies stay.
`choices` in `tools/mimic_brain.py` and `choicesAsk` in `src/ai/brain-prompts.js` must stay word for word alike.

`POST /emberdeep/system`
Body: `{"question": "...", "history": [{"who": "player", "text": "..."}, {"who": "ai", "text": "..."}], "facts": [{"title": "...", "text": "..."}], "player": "Zed"}`.
The System AI computer in the lobby. `facts` are the topic chunks the game picked for the question (3,000 characters at most); the model answers only from them. Reply: `{"answer": "..."}`, two to four short plain sentences that the game reads aloud. If this fails, the System AI reads the best matching fact itself.

`POST /emberdeep/transcribe?key=<clip key>&copy=1`
The same clip upload, from a player who ticked **Let the mimic copy my voice** (pause menu, every player chooses for themselves, off by default). The service keeps that clip's audio and words in memory (the newest 12 per player, for at most an hour, `MIMIC_KEEP_MINUTES`) so it can copy the voice. Without `copy=1` nothing is kept.

`POST /emberdeep/mimic_line`
Body:
```json
{"as": "Sam", "victim": "Andrew", "depth": 3, "dark": false, "distance": 7.5, "said": ["wait for me"],
 "clips": [{"key": "id:3", "text": "wait for me"}, {"key": "id:4", "text": "over here"}]}
```
Reply: `{"line": "Andrew, over here, I found the stairs!", "audio": "<base64 16 kHz 16-bit mono WAV>", "seconds": 2.1}`, or `{}`.
The chat model writes one new line (3 to 12 words) that sounds like `as` and would lure `victim`; `said` lists lines it used lately, so it does not repeat them. The voice server (AI-Router's `voice-server`, `MIMIC_VOICE`, default `http://127.0.0.1:7798`) then speaks it in `as`'s voice, copied from up to 10 seconds of their kept clips. A line is at most 4.5 seconds (144 KB). The host shares it with the room, and the mimic says it once, about half the time in place of a real clip. It is never played to the player whose voice it is.

`POST /emberdeep/forget`
Body: `{"player": "<player id>"}`. Drops that player's kept clips at once. The game sends it when a player unticks the box.

## The mimic in solo play

With no friends to copy, the mimic wears a stranger's face and calls out in one of four stranger voices (`mimic_1` to `mimic_4` in `tools/voice/voice-lines.json`, lines in `src/mimic-voices.js`). It still creeps toward you and eats you if it reaches you; a flash still drives it off. The lines play from their prerecorded clips once those are made, or through Live NPC voices, or show as a caption when you are close. **The mimic hunts** turns it off.

## Browser rules the service must follow

The game page is served over https from GitHub Pages and calls `http://127.0.0.1`. Chrome allows this only if the service replies to the `OPTIONS` preflight with:

```
Access-Control-Allow-Origin: https://dndnoob.github.io
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
Access-Control-Allow-Private-Network: true
```

Clips are friends' voices: keep them in memory only, and don't write them to disk or send them anywhere else. The one exception is the local voice server, and only for players who let the mimic copy their voice; it uses the clip for that one line and does not save it either.
