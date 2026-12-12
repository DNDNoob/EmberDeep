# Fabricator planner data

The game loads the WordNet noun definitions from `physical-nouns.json.gz`. The corresponding license is in `WORDNET-LICENSE.txt`. The build embeds the two small learned files below. Training runs offline.

## Physical attributes

Run `node tools/fabrication-train-cues.mjs` to regenerate `cue-weights.json`. This fits a sparse set of text features to independently sampled attributes. The planner scores these attributes on a definition and the part names returned by the model.

## Language model

Use a local copy of Qwen2.5-Coder-1.5B-Instruct containing the original single safetensors file and tokenizer. The trainer verifies the model file against its SHA-256 digest. The environment used for training had Python 3.12, PyTorch 2.8 with CUDA, Transformers 4.55, Accelerate and safetensors.

From the repository root, run the following command with the local model directory.

```sh
python tools/fabrication-train-language.py PATH_TO_MODEL tools/fabrication-data/inventory-gains.json
npm run build
```

The script samples four independent part descriptions, their geometry, a color and three placements. It uses the game's inventory instructions and vocabulary. It fits 1,536 relative gains in the final RMS normalization layer. The validation phrases come from separate synonyms within each shape family. The loss measures the first token of each constrained choice given the correct preceding text. It cannot measure recognition of a completed object.

The worker checks the model ID, parameter name, dimensions and original tensor digest before applying the gains. It blends half of the change into the in-memory layer while Qwen chooses the four primitives. It restores the original bytes before color and placement, and also on interruption. Other planner formats and the general chat model keep their original weights. A runtime without compatible tensor access keeps the stock model.

## Validation

Run `node tools/fabricator_local_check.mjs` and `node tools/fabrication-inventory-test.mjs`. For a browser comparison set `FABRICATION_TEST_BROWSER_MODEL=1`, set `FABRICATION_TEST_SURVEY` to prompts separated by vertical bars, set `SHOTS` to an output directory, and run `node tools/fabrication_test.mjs`. The resulting `game-comparison.json` records the model response, number of generation attempts, use of the adjustment, and elapsed time after warmup.
