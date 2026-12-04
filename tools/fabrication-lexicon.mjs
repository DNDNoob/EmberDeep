import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const nouns=JSON.parse(gunzipSync(readFileSync(new URL('./fabrication-data/physical-nouns.json.gz',import.meta.url))));
const joined=new Map();
for(const key of Object.keys(nouns)){
  if(key.includes('_'))joined.set(key.replaceAll('_',''),key);
}

export function describePropNoun(prompt){
  const terms=prompt.toLowerCase().split(/\b(?:with|holding|without)\b/,1)[0].match(/[a-z]+/g)??[];
  for(let start=Math.max(0,terms.length-4);start<terms.length;start++){
    const key=terms.slice(start).join('_');
    const alternate=joined.get(key.replaceAll('_',''));
    const match=Object.hasOwn(nouns,key)?nouns[key]:nouns[alternate];
    if(match)return match[0];
  }
  return '';
}
