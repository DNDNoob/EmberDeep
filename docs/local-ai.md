# AI on the player's computer

Settings → **Run AI on this computer** (off until the player turns it on). With it on, the game runs small models in
the browser first and only asks the AI helper (Settings → the mimic's AI address, `tools/mimic_brain.py`) or the voice
server when the browser can't keep up. With both unavailable, the built-in lines and riddles are used, as before.

| Job | Model in the browser | Download | License | Falls back to |
|---|---|---|---|---|
| Merchants' lines, riddles, judging answers, the mimic's pick | Qwen3 1.7B (WebLLM, `Qwen3-1.7B-q4f16_1-MLC`, or `q4f32_1` without `shader-f16`) | about 1 GB, about 2 GB of graphics memory | Apache-2.0 | the AI helper, then built-in lines |
| Live NPC voices | Kokoro 82M v1.0 (kokoro-js; WebGPU fp32, otherwise WebAssembly q8) | about 330 MB on WebGPU, about 90 MB without | Apache-2.0 | the voice server, then captions |
| The Fabricator's text props | Qwen2.5 Coder 1.5B (WebLLM, `Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC`), only once the Fabricator is opened | about 0.9 GB | Apache-2.0 | the fabrication service |

The runtimes come from jsDelivr (`@mlc-ai/web-llm@0.2.89`, `kokoro-js@1.2.1`, both Apache-2.0) and the weights from
Hugging Face. The browser caches all of it, so only the first use waits. The models can't live inside `index.html`:
they're about 2 GB together, GitHub Pages refuses files over 100 MB, and every visit would download them again.
kokoro-js turns text into sounds with the `phonemizer` package, which is published as Apache-2.0 but is built from
eSpeak NG, which is GPL-3.0. The game loads it from the CDN at run time rather than shipping it.

## When the browser hands off

Each model is timed with the rules from `tools/mimic_brain.py`: first words after more than 1 second, or under 12
tokens a second, is slow; for speech, a line that takes longer to make than to play, or more than 2.5 seconds, is
slow. The first answer after loading doesn't count (it compiles the shaders). Two slow answers out of the last three,
a failed answer, or a Fabricator plan that runs out of time hand that job to the helper for 30 minutes, then the
browser tries again. A model that won't load at all (no WebGPU, too little graphics memory) rests until the player
turns the setting off and on.

## The pieces

- `src/ai/worker.js` runs in a worker the game starts from a blob (`build.mjs` bundles it on its own as `__AI_WORKER__`):
  the chat model, Kokoro, and the Fabricator's text-prop bake, each in its own worker.
- `src/ai/local-ai.js` loads the models, times them and decides when to hand off.
- `src/ai/brain-prompts.js` asks the same questions as `mimic_brain.py`, word for word. `python3 tools/ai_prompt_check.py`
  checks that they still match.
- `src/ai/kokoro-voices.js` picks a Kokoro preset for each speaker in `tools/voice/voices.json`. Kokoro can't design
  or copy a voice, so the characters sound different from the voice server's.
- `src/ai/fabricate-local.js` plans a text prop with `tools/fabrication-planner.mjs` (given the browser's model as its
  `transport`) and bakes it with the server's own recipe code: `node tools/local_ai_check.mjs` checks the bytes match
  the server's. A prop built in the browser is kept in Cache Storage under its SHA-256 and sent to the room as a
  `{c:'prop'}` binary; players check the hash before keeping it. Picture props always go to the fabrication service,
  because their reference sheet comes from OpenAI's paid image model.

The player's voice clips are still transcribed by the helper (Whisper doesn't run in the browser here), and copying a
player's voice still needs the voice server.
