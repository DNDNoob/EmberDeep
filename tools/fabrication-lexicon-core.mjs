// The noun meanings behind the planner's "Meaning:" line, from the WordNet word list in fabrication-data.
// The server reads the file from disk (fabrication-lexicon.mjs); the browser downloads it (src/ai/fabricate-local.js).
export function createPropNounDescriber(nouns){
  const joined=new Map();
  for(const key of Object.keys(nouns)){
    if(key.includes('_'))joined.set(key.replaceAll('_',''),key);
  }
  return function describePropNoun(prompt){
    const terms=prompt.toLowerCase().split(/\b(?:with|holding|without)\b/,1)[0].match(/[a-z]+/g)??[];
    for(let start=Math.max(0,terms.length-4);start<terms.length;start++){
      const key=terms.slice(start).join('_');
      const compact=key.replaceAll('_','');
      const alternate=joined.get(compact);
      const singular=key.replace(/ies$/,'y').replace(/(?<!s)s$/,'');
      const match=[key,compact,alternate,singular].find(k=>k&&Object.hasOwn(nouns,k));
      if(match){
        const [first,other]=nouns[match];
        // Prefer a whole physical object over a subcomponent or a comparison to a different object.
        if(other&&/\b(?:part of a|resembling a)\b/.test(first)&&!/\bpart of\b/.test(other))return other;
        // Location-only senses anchor the model to some other object.
        if(/\b(?:mounted|fitted) on the side of\b/.test(first))return '';
        const gloss=other&&/\b(?:natural hill|landform|geological formation)\b/.test(first)&&
          /\b(?:made|canvas|constructed|wooden|metal)\b/.test(other)?other:first;
        // Short use-only definitions often name a parent with a description of the actual geometry.
        const parent=/^an? (\w+) used (?:to|for)\b/.exec(gloss)?.[1];
        const parentGloss=parent&&parent!==match&&Object.hasOwn(nouns,parent)?nouns[parent][0]:'';
        return parentGloss&&parentGloss.length>gloss.length?gloss+'. '+parentGloss:gloss;
      }
    }
    return '';
  };
}
