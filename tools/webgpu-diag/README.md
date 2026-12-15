# WebGPU / WebLLM diagnostic (Windows, Chrome)
1. Install Python 3 (python.exe on PATH) and Chrome. Close nothing: the script only touches its own Chrome profile.
2. Open PowerShell in this folder (right-click the folder, "Open in Terminal", or `cd` to it).
3. Run all configs: `powershell -ExecutionPolicy Bypass -File run.ps1`
4. Config set: `-Set bisect` (default: web-llm version bisect, model-lib overrides, JSON grammar test) or `-Set first` (the original table). Subset: `powershell -ExecutionPolicy Bypass -File run.ps1 -Only wgsl-default,a-089-05b-f16,b-089-05b-f32`
5. Options: `-Chrome <path>  -Port 8765  -Profile <dir>  -TimeoutSec 420` (the profile is reused so model downloads are cached; first runs download ~0.3-1 GB each).
6. Each config opens a fresh Chrome window, waits for the result, then closes only Chrome processes using the diag profile.
7. Results: `results.jsonl` (one JSON line per run, plus "partial" lines with the WGSL results) in this folder; a summary table prints at the end.
8. Manual: `python server.py` then open `http://127.0.0.1:8765/diag.html?label=x&wl=0.2.86&model=Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (add `wgslOnly=1` or `nosub=1`).
9. Server log (when run.ps1 starts it): `%TEMP%\webllm-diag-server.log`.
10. Send back results.jsonl (or the final table).
11. URL params (manual): `lib=<model_lib .wasm URL>` overrides the model library; `json=1` adds the JSON-grammar request as a 4th test (summary.jsonOk); Qwen3 models get enable_thinking=false.

## Findings 2026-12-15

Tested on an RTX 5070 Ti (Blackwell), Chrome 158, Windows (D3D12 and Vulkan, q4f16 and q4f32 alike):

| @mlc-ai/web-llm | Output | Speed |
| --- | --- | --- |
| 0.2.80, 0.2.82 | correct | about 20 tok/s |
| 0.2.84, 0.2.85, 0.2.86 | correct, JSON grammar request parses | 0.2.86: about 100-120 tok/s |
| 0.2.87, 0.2.88, 0.2.89 | garbled ("Theal of is."), grammar matcher rejects tokens | n/a |

The break comes with the v0_2_87/base model libraries; libs and runtimes can't be mixed across versions. With Chrome's `--enable-dawn-features=disable_robustness` 0.2.89 is correct, so a 0.2.87 kernel most likely goes out of bounds. Hand-written WGSL tests (matmul, softmax, subgroups, q4 gemv, 32 KB workgroup memory) all pass. The game is pinned to 0.2.86 (`WEBLLM_VERSION` in `src/ai/webllm-chat.js`); re-run this diagnostic before moving the pin.
