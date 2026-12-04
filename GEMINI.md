Read and follow AGENTS.md at the repo root.

Update Log rule: every player-visible change adds a spoiler-free post at the top of `src/news.js` (see AGENTS.md), then rebuild index.html.

Before finishing, run `node tools/room_check.mjs` (covers duplicate, door-room, floor and creature checks), and `node tools/controls_test.mjs` if input changed. Reuse shared modules per AGENTS.md "Reuse, don't copy".
