import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createPropNounDescriber} from './fabrication-lexicon-core.mjs';

export const describePropNoun=createPropNounDescriber(JSON.parse(gunzipSync(readFileSync(new URL('./fabrication-data/physical-nouns.json.gz',import.meta.url)))));
