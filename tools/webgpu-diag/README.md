# WebGPU / WebLLM diagnostic (Windows, Chrome)
1. Install Python 3 (python.exe on PATH) and Chrome. Close nothing: the script only touches its own Chrome profile.
2. Open PowerShell in this folder (right-click the folder, "Open in Terminal", or `cd` to it).
3. Run all configs: `powershell -ExecutionPolicy Bypass -File run.ps1`
4. Config set: `-Set bisect` (default: web-llm version bisect, model-lib overrides, JSON grammar test) or `-Set first` (the original table). Subset: `powershell -ExecutionPolicy Bypass -File run.ps1 -Only wgsl-default,a-089-05b-f16,b-089-05b-f32`
5. Options: `-Chrome <path>  -Port 8765  -Profile <dir>  -TimeoutSec 420` (the profile is reused so model downloads are cached; first runs download ~0.3-1 GB each).
6. Each config opens a fresh Chrome window, waits for the result, then closes only Chrome processes using the diag profile.
7. Results: `results.jsonl` (one JSON line per run, plus "partial" lines with the WGSL results) in this folder; a summary table prints at the end.
8. Manual: `python server.py` then open `http://127.0.0.1:8765/diag.html?label=x&wl=0.2.89&model=Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (add `wgslOnly=1` or `nosub=1`).
9. Server log (when run.ps1 starts it): `%TEMP%\webllm-diag-server.log`.
10. Send back results.jsonl (or the final table).
11. URL params (manual): `lib=<model_lib .wasm URL>` overrides the model library; `json=1` adds the JSON-grammar request as a 4th test (summary.jsonOk); Qwen3 models get enable_thinking=false.
