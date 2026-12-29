# AI on the player's computer

Settings → **Run AI on this computer** (off until the player turns it on). With it on, the game runs small models in
the browser first and only asks the AI helper (Settings → the mimic's AI address, `tools/mimic_brain.py`) or the voice
server when the browser can't keep up. With both unavailable, the built-in lines and riddles are used, as before.

| Job | Model in the browser | Download | License | Falls back to |
|---|---|---|---|---|
| Merchants' lines, riddles, judging answers, the mimic's pick | Qwen3 1.7B (WebLLM, `Qwen3-1.7B-q4f16_1-MLC`, or `q4f32_1` without `shader-f16`) | about 1 GB, about 2 GB of graphics memory | Apache-2.0 | the AI helper, then built-in lines |
| System AI answers (the lobby's fourth computer) | Qwen3 1.7B (same model as above) | the same download | Apache-2.0 | the AI helper (`/system`), then the archives only (the best matching facts, read aloud) |
| Open talk with a character, and what is worth remembering from it (`/talk`, `/notes`) | Qwen3 1.7B (same model as above) | the same download | Apache-2.0 | the host's AI, the AI helper, then the character's own lines (and no notes) |
| Follow-up replies the player can pick (`/choices`) | Qwen3 1.7B (same model as above); waits behind any `/talk` | the same download | Apache-2.0 | the host's AI, the AI helper, then the ready replies stay |
| Speech to text, for talking out loud to characters | Whisper base.en (transformers.js; WebGPU fp32 encoder with a q4 decoder, otherwise WebAssembly q8), loaded only once the player's mic is on | about 80 to 200 MB (not measured) | MIT code, Apache-2.0 original weights; the ONNX copy is marked "verify" in `docs/licenses.md` | the AI helper's `/transcribe`, then nothing is heard |
| Live NPC voices | Kokoro 82M v1.0 (kokoro-js; WebGPU fp32, otherwise WebAssembly q8) | about 330 MB on WebGPU, about 90 MB without | Apache-2.0 | the voice server, then captions |
| The Fabricator's text props | Qwen2.5 Coder 1.5B (WebLLM, `Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC`), only once the Fabricator is opened | about 0.9 GB | Apache-2.0 | the fabrication service |

The runtimes come from jsDelivr (`@mlc-ai/web-llm@0.2.86`, `kokoro-js@1.2.1`, `@huggingface/transformers@3.8.1`, all Apache-2.0) and the weights from
Hugging Face. The browser caches all of it, so only the first use waits. The models can't live inside `index.html`:
they're about 2 GB together, GitHub Pages refuses files over 100 MB, and every visit would download them again.
kokoro-js turns text into sounds with the `phonemizer` package, which is published as Apache-2.0 but is built from
eSpeak NG, which is GPL-3.0. The game loads it from the CDN at run time rather than shipping it.

Qwen3 runs with thinking off but still starts each reply with an empty `<think></think>` block, which `stripThink` in
`src/ai/webllm-chat.js` removes; a reply that still isn't JSON is dropped with one console warning per model.

## When the browser hands off

Each model is timed much like `tools/mimic_brain.py`, with more room because the game draws on the same graphics card:
first words after more than 2.5 seconds, or under 12 tokens a second, is slow; for speech, a line that takes longer to
make than to play, or more than 6 seconds, is slow. The first answer after loading doesn't count (it compiles the
shaders), and neither does the first answer to each kind of ask (its JSON shape is compiled then). Two slow answers out
of the last three, a failed answer, or a Fabricator plan that runs out of time send that job to the helper first for
30 minutes, then the browser tries again; a quick answer in the meantime brings it back sooner.

Handing off never leaves the player with less: when the helper (and the voice server, for speech) doesn't answer, the
slow model in the browser still answers, because a slow line beats a stock one. A model that won't load at all (no
WebGPU, too little graphics memory) rests until the player turns the setting off and on. Settings says which model
stepped aside and why: the error for one that won't load, the timing that counted for one that was slow.

## The host's AI for the room

When a player's own computer can't keep up, the next stop is the room's host, not a public address. If the host plays
on the computer that runs the AI helper and the voice server, and "Players in my game use this AI too" is on (it is by
default, in the room settings next to the AI helper), a guest's ask goes over the game's own player-to-player connection
to the host's browser, which asks its helper or voice server on 127.0.0.1 and sends the answer back
(`src/ai/host-relay.js`, messages in `src/mp/ai.js`). Nothing on the host's computer is opened to the internet, and
nobody installs anything.

- Order for a guest: the model in their browser, then the host's AI, then their own helper address (only useful on
  the host's home network). Voices: Kokoro in their browser, then the host's voice server, then their own.
- The host only answers the game's own asks (`/npc`, `/riddle`, `/judge`, `/pick`, `/system`, `/forge`, `/talk`, `/notes`, `/choices`, and a spoken line), checks every
  field, caps the size (16,000 characters of JSON, 400 characters of speech, 4 MB of audio back), and limits each guest
  to 2 asks waiting, 20 asks, 20 follow-up replies (`/choices`) and 40 spoken lines a minute, with 4 at a time for the whole room
  (a `/talk` may go one past the waiting limits, so follow-ups and notes never shut a reply out).
- When someone else hosts, or the host shares nothing, guests use their own computer or the built-in lines.
- The riddler and the mimic already ran on the host; the Fabricator has its own host access (`src/fabrication-access.js`).
- `node tools/host_relay_check.mjs` checks the round trip, the refusals and the limits without a browser.

## The pieces

- `src/ai/worker.js` runs in a worker the game starts from a blob (`build.mjs` bundles it on its own as `__AI_WORKER__`):
  the chat model, Kokoro, Whisper, and the Fabricator's text-prop bake, each in its own worker.
- `src/ai/local-ai.js` loads the models, times them and decides when to hand off.
- `src/ai/brain-prompts.js` asks the same questions as `mimic_brain.py`, word for word. `python3 tools/ai_prompt_check.py`
  checks that they still match.
- `src/ai/listen.js` cuts the mic into utterances and has `ears` in `local-ai.js` write them out (`docs/conversations.md`).
- `src/ai/kokoro-voices.js` picks a Kokoro preset for each speaker in `tools/voice/voices.json`. Kokoro can't design
  or copy a voice, so the characters sound different from the voice server's.
- `src/ai/fabricate-local.js` plans a text prop with `tools/fabrication-planner.mjs` (given the browser's model as its
  `transport`) and bakes it with the server's own recipe code: `node tools/local_ai_check.mjs` checks the bytes match
  the server's. A prop built in the browser is kept in Cache Storage under its SHA-256 and sent to the room as a
  `{c:'prop'}` binary; players check the hash before keeping it. Picture props always go to the fabrication service,
  because their reference sheet comes from OpenAI's paid image model.

The mimic's voice clips are still transcribed by the helper, and copying a player's voice still needs the voice server.
Only talking to characters uses Whisper in the browser.

## The System AI

The fourth lobby computer answers questions about the game. `src/ai/game-knowledge.js` builds short topic chunks from the
game's own registries (controls, Update Log, floors, creatures, bosses, potions, weapons) and `findFacts` picks the best
few for a question. The `/system` ask (`systemAsk` in `src/ai/brain-prompts.js`, `system_answer` in `tools/mimic_brain.py`)
gives them to the model with the last few turns. The order is the browser model, the host's AI, the AI helper; with none
of them the System AI reads the best matching chunk (the status line says "archives only"). Strange doors, glitches, scares,
secrets and easter eggs are never in the facts. Answers are spoken in the `system_ai` voice (a catalog speaker with an
optional digital timbre in `src/npc-voice.js`), even with Live NPC voices off, while the player's own "Speak answers" is on.
`node tools/system_ai_check.mjs` checks the facts and the ask.
