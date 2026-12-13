# Fabricator planner data

The game loads the WordNet noun definitions from `physical-nouns.json.gz`. The corresponding license is in `WORDNET-LICENSE.txt`. The build embeds the learned weights below. Training runs offline.

## Physical attributes

Run `node tools/fabrication-train-cues.mjs` to regenerate `cue-weights.json`. This fits a sparse set of text features to independently sampled attributes. The planner scores these attributes on a definition and the part names returned by the model.

## Language model

Use a local copy of Qwen2.5-Coder-1.5B-Instruct containing the original single safetensors file and tokenizer. The trainer verifies the model file against its SHA-256 digest. The environment used for training had Python 3.12, PyTorch 2.8 with CUDA, Transformers 4.55, Accelerate and safetensors.

From the repository root, run the following command with the local model directory.

```sh
python tools/fabrication-train-language.py PATH_TO_MODEL tools/fabrication-data/profile-gains.json --profiles --train 416 --test 96 --batch 8
npm run build
```

The script samples four independent part descriptions and their shapes. Each of the 21 labels specifies a geometric form and standard proportions. For instance, a vertical panel and a horizontal slab both use the box primitive. The trainer reuses the shared chat prefix and fits 1,536 relative gains in the final RMS normalization layer. The validation phrases come from separate synonyms within each shape family. The loss measures the first token of each constrained shape choice given the correct preceding text. It cannot measure recognition of a completed object.

The worker checks the model ID, parameter name, dimensions and original tensor digest before applying the gains. It scales each final RMSNorm weight by `1 + delta / 240` in memory while Qwen chooses the four geometric forms. It restores the original bytes before color and placement, and also on interruption. Other planner formats and the general chat model keep their original weights. A runtime without compatible tensor access keeps the stock model.

To isolate this change in a browser comparison, use the same build and survey twice, with different output directories. Set `FABRICATION_TEST_STOCK_WEIGHTS=1` for the control and leave it unset for the tuned run. Check that part names match and the `adjusted` field is false for controls and true for tuned inventories. Shape choices can also affect the color and placement tokens that follow them.

## Local part fitting

The short inventory planner can fit parts with a small quantized network. Rebuild its weights from the repository root with Python and PyTorch.

```sh
python tools/fabrication-train-spatial.py tools/fabrication-data/spatial-weights.json
npm run build
```

Training uses synthetic examples of isolated parts with randomized parent dimensions, modifiers, material cues and noisy hints. The network receives a local part word, the root or child role, optional descriptors, shape and placement hints, and three relative parent extents. It predicts a primitive, mounting face or repeat pattern, color class, three dimensions and three face offsets. The shared layout solver orients the part using its mounting face. Explicit geometry requests and existing constraints for more complex assemblies retain their original paths.

The browser evaluates these weights locally while decoding the existing inventory response. This adds no text generation or service call. Unsupported terms or invalid assemblies fall back to the inventory solver. Synthetic validation measures interpolation on familiar part vocabulary. Use a separate set of unseen prop prompts and inspect rendered previews to assess recognition.

## Joint assembly completion

Run the following commands from the repository root with Python and PyTorch installed.

```sh
python tools/fabrication-train-assembly.py tools/fabrication-data/assembly-weights.json
npm run build
```

The trainer samples compatible surfaces, attached parts, supports and dimensions as a complete assembly. It masks some parts, introduces distractors and varies the descriptions. It holds out whole combinations of parts before fitting. Validation scores the quantized weights on the held-out combinations. These scores describe the synthetic generator and cannot establish how well players will recognize a prop.

The short inventory planner evaluates the new weights locally on the same four part names and dictionary gloss. Repeated terms count once. The decoder estimates one of four supporting geometries, the presence of related parts and five dimensions. Geometry constraints fit attachments to their parent surfaces and cap the resulting plan at 24 parts. When supporting evidence is weak the original inventory and detail solvers take over. Explicit layout prompts continue through their original route.

## Validation

Run `node tools/fabricator_local_check.mjs` and `node tools/fabrication-inventory-test.mjs`. For a browser comparison set `FABRICATION_TEST_BROWSER_MODEL=1`, set `FABRICATION_TEST_SURVEY` to prompts separated by vertical bars, set `SHOTS` to an output directory, and run `node tools/fabrication_test.mjs`. The resulting `game-comparison.json` records the model response, number of generation attempts, use of the adjustment, and elapsed time after warmup.
