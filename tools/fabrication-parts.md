# Fabricator part-name experiment

This experiment changes weights only during an opt-in browser survey. The game build, downloaded model files, prompt and runtime planner stay unchanged. The training captions contain visible nouns and modifiers. There is no per-object geometry or runtime retrieval.

## Train offline

Use the local Qwen2.5-Coder-1.5B-Instruct directory from the existing language trainer, Python 3.11+, CUDA PyTorch, Transformers 4.55, Accelerate, NumPy and Node. Run from the repository root.

```powershell
$dir = '.fabrication-cache/parts-run'
python tools/fabrication-train-parts.py .fabrication-cache/weights-30m/base $dir
node tools/fabrication-parts-test.mjs
```

The trainer captures activations once and fits a rank-16 update to the final MLP down projection on 512 channels chosen from the training split. It learns 32,768 parameters. With 80 training captions and 16 validation captions, selection uses next-token cross-entropy on the validation set. The frozen features are full precision relative to the browser model (FP16). The trainer simulates rounded changes at fixed 4-bit group scales. Only browser trials test the actual packed weights.

Keep the generated files local. `frozen.pt` includes the original output embedding matrix. Use `--reuse` only with identical model, tokenizer, captions, lexicon and system text. `adapter.pt` holds the two factors and channel indices. `parts.json` holds the small compressed 4-bit code changes for the browser experiment.

## Two-layer trial

For the larger experiment use Transformers 4.55 with the same local checkpoint. Keep a separate output directory for each experiment. The example check runs on CPU. Pass a pipe-separated survey file to check for overlapping prompt strings.

```powershell
$dir = '.fabrication-cache/parts-deep'
$base = '.fabrication-cache/weights-30m/base'
python tools/fabrication-part-examples.py $base --survey path/to/test.txt
python tools/fabrication-train-deep.py $base $dir
```

Training uses 80 labeled objects, 240 variations in wording, 352 combinations of parts sampled from objects sharing a body noun, and 352 synthetic prompts listing the visible parts in shuffled order. The last two groups test the model's ability to read context. This gives 1,024 inputs with 593 distinct ordered answers. The 16 validation objects stay separate. The synthetic designs can contain implausible combinations, so measure performance independently on ordinary short prompts.

The trainer caches the frozen input to the final transformer block and the selected activation channels in the preceding block. It learns two rank-16 updates on 384 channels each, totaling 61,440 parameters. It recomputes the final attention block with the lower update active. Alongside token cross-entropy, training discourages continuing an earlier phrase when the target phrase differs at the next token. Selection uses validation cross-entropy plus the fraction of supervised positions where the top prediction would follow a prior phrase instead of the target. Evaluation in the browser separately checks for completed duplicate phrases.

Keep `deep.pt` local and use `--reuse` only with the same inputs and capture settings. The two-layer `parts.json` contains both updates. The browser trial verifies both packed weight hashes before enabling the changes. The game uses its normal shape tuning after it finishes generating the part names.

## Compare in EmberDeep

Use a current game build and a WebGPU browser with the tested WebLLM model. Set the survey to short prompts handled by the four-part planner. Use fresh screenshot directories for each comparison. Each trial asserts that the adapter ran and that every prompt completed in one call under five seconds after warm-up. Failures remain in the results file. Ignore any screenshot whose row reports an error.

```powershell
$env:FABRICATION_TEST_BROWSER_MODEL = '1'
$env:FABRICATION_TEST_ANGLE = 'd3d11'
$env:FABRICATION_TEST_SURVEY = 'park bench|coffee mill'
$env:FABRICATION_TEST_PART_ADAPTER = $null
$env:SHOTS = "$dir/baseline"
node tools/fabrication_test.mjs
$env:FABRICATION_TEST_PART_ADAPTER = "$dir/parts.json"
$env:SHOTS = "$dir/trial"
node tools/fabrication_test.mjs
$env:FABRICATION_TEST_PART_ADAPTER = $null
node tools/fabrication-parts-replay.mjs "$dir/baseline/game-comparison.json" "$dir/trial/game-comparison.json"
```

The replay keeps the baseline color and swaps either the names or the shapes and attachment faces. It compares geometry fields with color excluded. A change can be a small dimension adjustment or a failure. The replay measures how sensitive the decoder is to each field. Before enabling any adapter for players, compare actual previews on new prompts and check the failures and repeated phrases as well as the text metrics.
