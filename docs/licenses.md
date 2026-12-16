# Licenses (sellable game)

**The rule.** Andrew wants to be able to sell Door Simulator and earn income from it later. So everything the game
uses or ships, and everything used to make its content (libraries, models, datasets, assets, fonts, services), must
have a license that allows selling the game. A fee or revenue share that only starts after launch (like Unity's) is
fine; an upfront payment before any revenue is not. Non-commercial, research-only, region-restricted and share-alike
(CC-BY-SA, GPL-style copyleft) licenses are not allowed for anything bundled or shipped, unless it is clearly separable
and Andrew has approved it. Credit requirements (CC-BY, MIT/Apache notices) are fine as long as we credit; see
`CREDITS.md`. When unsure, mark the row "verify" and ask rather than ship.

Audit date: 2026-12-16. Npm licenses were read from `node_modules` and the npm registry. Hugging Face and most other
sites were not reachable from the audit container, so model-card licenses are what we believe and are marked "verify".

## What the game uses

| Item | What it's used for | Where | License | Commercial use OK? | Conditions | Status |
|---|---|---|---|---|---|---|
| three 0.170.0 (incl. `three/addons` we import: postprocessing, RoundedBoxGeometry, BufferGeometryUtils, RoomEnvironment, shaders) | 3D rendering | `package.json`, bundled into `index.html` | MIT | Yes | Keep the MIT notice and credit | ok |
| trystero 0.26.0 + `@trystero-p2p/nostr`, `@trystero-p2p/core` 0.26.0 | Peer-to-peer multiplayer | `package.json`, `src/mp/`, bundled | MIT | Yes | MIT notice and credit | ok |
| `@noble/secp256k1` 3.2.0 | Used by trystero's Nostr strategy (signing) | transitive, bundled | MIT | Yes | MIT notice and credit | ok |
| Nostr relays (public) | Trystero signaling for multiplayer | runtime, third-party servers | Third-party service | Yes (no license shipped) | Relays are public and can vanish; plan our own signaling before launch | verify |
| esbuild 0.24.2 | Build tool only; not shipped (its output is our own bundle) | `build.mjs`, devDependency | MIT | Yes | none | ok |
| `@mlc-ai/web-llm` 0.2.86 (and `loglevel`, MIT) | Runs the on-device AI models in the browser (WebGPU) | jsDelivr CDN at run time, `src/ai/worker.js` | Apache-2.0 | Yes | Apache notice and credit | ok |
| WebLLM model libraries (compiled WASM/WebGPU libs) | Run the MLC model builds | GitHub `mlc-ai/binary-mlc-llm-libs`, fetched by WebLLM | Apache-2.0 (believed) | Yes | credit MLC | verify |
| Qwen3-1.7B (MLC build `Qwen3-1.7B-q4f16_1-MLC`) | Mimic picks, riddles, bazaar merchants, System AI answers | Hugging Face `mlc-ai/...`, `src/ai/local-ai.js` | Apache-2.0 (Qwen3 model card) | Yes | credit Qwen / Alibaba Cloud | verify (model card unreachable) |
| Qwen2.5-Coder-1.5B-Instruct (MLC build) | Fabricator text-prop planner | Hugging Face `mlc-ai/...`, `src/ai/local-ai.js` | Apache-2.0 (the 0.5B, 1.5B, 7B, 14B, 32B sizes; the 3B is NOT, see below) | Yes | credit Qwen | verify (model card unreachable) |
| kokoro-js 1.2.1 | Live NPC voices in the browser | jsDelivr CDN, `src/ai/worker.js` | Apache-2.0 | Yes | notice and credit | ok |
| Kokoro-82M v1.0 ONNX (`onnx-community/Kokoro-82M-v1.0-ONNX`) and its voice packs | Text-to-speech weights and voices | Hugging Face, `src/ai/worker.js` | Apache-2.0 (model card) | Yes | credit Kokoro / hexgrad | verify (model card unreachable; confirm each voice pack and its training data statement) |
| `@huggingface/transformers` (transformers.js), `onnxruntime-web` | Runtime under kokoro-js | transitive of kokoro-js, CDN | Apache-2.0 / MIT | Yes | notices | ok |
| `phonemizer` 1.2.1 (bundles eSpeak NG compiled to WASM) | Turns text into phonemes for Kokoro | transitive of kokoro-js, CDN | npm says Apache-2.0, but the WASM is built from eSpeak NG, which is GPL-3.0 | Unclear | Loaded from the CDN at run time, not shipped in our files. GPL could still reach a distributed game that depends on it | problem (see follow-ups) |
| Firebase SDK 13.4.0 (Auth, Firestore) | Optional Google sign-in and cloud save | `https://www.gstatic.com/firebasejs/13.4.0/` in `src/account.js`; rules in `firebase/firestore.rules` | Apache-2.0 SDK; service under Google's Firebase / Cloud terms | Yes | Apache notice; Firebase has a free tier and pay-as-you-go pricing (post-use fees are OK); a privacy policy is needed for sign-in | ok |
| YouTube IFrame API and embeds (theater room) | Plays videos in the theater room | `src/theater.js` (`youtube.com/iframe_api`, `youtube-nocookie.com`) | Not a license: YouTube API Services Terms and YouTube ToS | Allowed use of the official embed | Must keep the embedded player visible and unmodified, no downloading or ad-blocking; the videos belong to their owners; re-read the API terms before charging for the game | verify |
| Fonts | UI and signs | `src/shell.html` | System fonts only (Segoe UI, Georgia, system-ui, serif); nothing is loaded or shipped. No Philosopher or Google Fonts found | n/a | none | ok |
| `music/*.ogg` (26 tracks) | Floor and room music | `music/` | Generated with ACE-Step; ACE-Step v1 is Apache-2.0 (our belief) | Yes | Record the source tool (here); confirm the license text and the model's training-data statement; keep generation prompts/dates | verify (model card unreachable) |
| `voice/<speaker>/*.ogg` (NPC clips) | Prerecorded NPC lines | `voice/`, `tools/voice/` | Generated with Qwen3-TTS (Apache-2.0, our belief). Voices were designed from text descriptions (`tools/voice/voices.json`), not cloned from real people | Yes | credit Qwen; record the tool | verify (model card unreachable) |
| `src/art/ship-voice/*.mp3` (6 ship computer lines) | Ship intro narration | `src/art/ship-voice/` | Origin not recorded in the repo | Unknown | Find out which tool or voice made them and add it here | verify |
| `tools/fabrication-data/cue-weights.json` | Fabricator cue ranker weights | `tools/fabrication-train-cues.mjs` | In-house. Trained by `tools/fabrication-train-cues.mjs` on synthetic examples built from a hand-written vocabulary; no outside dataset | Yes | none | ok |
| `tools/fabrication-data/spatial-weights.json`, `assembly-weights.json` | Fabricator layout and assembly weights | `tools/fabrication-spatial.mjs`, `fabrication-assembly.mjs` | In-house (believed). No trainer or data statement is in the repo | Yes if no outside dataset | Document what they were trained from; confirm none came from Objaverse, ShapeNet, PartNet or similar | verify |
| `tools/image-to-sdf/multiview-weights.json` | Image-to-shape model | `tools/image-to-sdf/` | In-house; trained on procedural props (`prop-data.mjs`) | Yes | none | ok |
| `tools/image-to-sdf/examples/*-sheet.*` | Cached turnaround images for the mug, pine and lantern | `tools/image-to-sdf/examples/` | Made with OpenAI's image API (`tools/fabrication-server.mjs`, optional) | Yes (OpenAI terms assign output to the user) | Developer tool only; check OpenAI terms for any restriction before reuse | verify |
| Princeton WordNet 3.0 (noun definitions, gzipped) | Physical-noun definitions for the Fabricator | `tools/fabrication-data/physical-nouns.json.gz`, `WORDNET-LICENSE.txt` | WordNet license (BSD-like) | Yes | Keep the license text and Princeton's copyright notice with the data | ok |
| `src/ansur2_stats.json` | Body proportions for NPC models (percentiles only) | `src/ansur2_stats.json`, `docs/anthropometry.md` | ANSUR II, a US Army survey (Gordon et al. 2014). Published by the US government as public data; works of US government employees are not copyrighted in the US | Yes | Credit as courtesy. We store only derived percentiles. Confirm the distribution page's wording | verify (page unreachable) |
| `src/art/uncle-sam.js`, `canadian-ranger.js` | Murals in the moose arcade, rebuilt as pixel art at load time | `src/art/`, `tools/pixel-art/` | Generated from reference images that are not in the repo; their source is not recorded | Unknown | Record where the reference images came from (the code is ours; the likeness of the source art matters) | verify |
| Noniv/abyssal-garden | Design reference for procedural art (no code copied) | `docs/procedural-art.md` | MIT | Yes | If any code is copied, keep its notice | ok |
| `src/market-languages.js` | Desert-market language scrambler | `src/market-languages.js` | Ported from Andrew's own DnD app | Yes | Owner's own code | ok |
| `classic.html` and `src/classic.js` | Legacy fallback renderer | repo root | Our code, uses the same libraries as above | Yes | none | ok |
| Ollama (runs on the player's or host's PC) | Serves local models to `tools/mimic_brain.py` | not shipped | MIT | Yes | Not bundled; player installs it | ok |
| `qwen2.5-coder:1.5b` via Ollama | Fabricator planner on the helper | `tools/mimic_brain.py` | Apache-2.0 | Yes | credit Qwen | verify |
| `qwen3:8b`, `qwen3:4b-instruct-2507` via Ollama | AI helper chat | `tools/mimic_brain.py` | Apache-2.0 | Yes | credit Qwen | verify |
| `gpt-oss:20b` via Ollama | AI helper chat (first choice) | `tools/mimic_brain.py` | Apache-2.0 (OpenAI gpt-oss) | Yes | usage policy applies; credit | verify |
| faster-whisper (MIT) with the `small.en` Whisper model (MIT) | Speech-to-text for the mimic helper | `tools/mimic_brain.py` | MIT | Yes | Not bundled. `av` (PyAV, BSD) uses FFmpeg (LGPL); fine as a separate install | ok |
| OpenAI Images API | Optional reference images for the Fabricator service | `tools/fabrication-server.mjs` | Paid third-party service | Yes | Needs the owner's API key; not used by the shipped game | ok |
| GitHub Pages | Hosting the game and the Fabricator pages | `src/fabrication-protocol.js`, README | GitHub terms | Yes for a game; check the soft limits and terms if selling | Likely needs a different host for a paid game | verify |

## Problems and follow-ups

1. **eSpeak NG (GPL-3.0) inside `phonemizer`.** Kokoro's phonemizer carries a GPL-3.0 engine. It is fetched from the CDN
   at run time and not in our files, but copyleft risk is not ruled out. Before launch either get approval after a legal
   look, switch to a phonemizer with a permissive license, or drop live Kokoro voices (prerecorded clips would remain).
2. **Qwen2.5-Coder-3B removed.** It is under the Qwen Research License (non-commercial), so the "Large" planner option
   and its Ollama whitelist were removed from this branch. Only `qwen2.5-coder:1.5b` is allowed.
3. **Model cards unverified.** Hugging Face was unreachable. Confirm the licenses for Qwen3-1.7B, Qwen2.5-Coder-1.5B,
   Kokoro-82M (and each voice pack), ACE-Step and Qwen3-TTS, and save a copy of each license text in the repo.
4. **Audio provenance.** Music: 26 tracks made with ACE-Step. NPC voice clips: made with Qwen3-TTS from text-designed
   voices, no real person was cloned. The six `src/art/ship-voice` MP3s have no recorded source. Add a short note for
   each batch with the tool, model version and date.
5. **Fabricator weights.** `cue-weights` come from in-house synthetic data. Document the data behind `spatial-weights`
   and `assembly-weights` and confirm no ShapeNet, PartNet, Objaverse or similar data was used.
6. **Mural reference images.** Record where the Uncle Sam and Canadian Ranger reference images came from.
7. **YouTube terms.** Re-read the YouTube API Services terms before the game is sold; the theater depends on them.
8. **Multiplayer relays and hosting.** Public Nostr relays and GitHub Pages are third-party services; check their
   terms and plan replacements before launch.
9. **In-game credits screen.** One is needed before launch to show everything in `CREDITS.md`. Not added in this change.
10. **ANSUR II.** Confirm the data page's wording on reuse.
11. **Firebase.** Needs a privacy policy and a check of Google's terms and pricing before launch.

## Not allowed

- **Qwen2.5-Coder-3B** (and any other Qwen model under the Qwen Research License): non-commercial.
- **Hunyuan3D**: its license excludes the EU, UK and South Korea.
- **PartNet and ShapeNet**: research only, and not for training either.
- **Objaverse and Poly Pizza models**, unless each model is individually CC0 or CC-BY (with credit).
- **Any CC-BY-SA, other share-alike, GPL-style copyleft or non-commercial (NC) asset or code** bundled into the game.

## Planned offline tools that are allowed

- **TRELLIS.2** (MIT). It uses DINOv3 under the DINOv3 License: commercial use is OK, it needs a "Built with DINOv3"
  credit, and no military use.
- **Kenney** and **Quaternius** asset packs (CC0).
- **WordNet** (WordNet license, commercial use OK, keep the notice).
