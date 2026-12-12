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
        // A compound may only match its last word. A use-specific sense of the
        // modifier supplies a better clue than an unrelated vehicle or location.
        const modifier=start>0?nouns[terms[start-1]]?.[0]:'';
        // A compound referring to an artifact may share a noun with a plant
        // part. Omit unrelated biological context when no artifact sense exists.
        if(modifier&&/\b(?:room|building|workplace|equipment|appliance)\b/.test(modifier)&&
          /\b(?:bract|epidermis|inflorescence|organ of a plant)\b/.test(first))return '';
        if(modifier&&/\b(?:food|bread|fruit|vegetable|dough|cloth|fabric|paper|adhesive|leather)\b/i.test(modifier)&&
          /\b(?:boat|sailing vessel|ship|district|geographical area)\b/.test(first)&&/(?:er|or)$/.test(match)){
          const action=match.replace(/(?:er|or)$/,'').replace(/([b-df-hj-np-tv-z])\1$/,'$1');
          return 'a hand tool used to '+action+' '+terms[start-1];
        }
        // Prefer a whole physical object over a subcomponent or a comparison to a different object.
        if(other&&/\b(?:part of a|resembling a|substance for)\b/.test(first)&&!/\bpart of\b/.test(other))return other;
        // Location-only senses anchor the model to some other object.
        if(/\b(?:mounted|fitted) on the side of\b/.test(first))return '';
        const gloss=other&&/\b(?:natural hill|landform|geological formation)\b/.test(first)&&
          /\b(?:made|canvas|constructed|wooden|metal)\b/.test(other)?other:first;
        // Short use-only definitions often name a parent with a description of the actual geometry.
        const parent=/^(?:an? )?(?:(?:small|large|light|heavy|portable|short|long|wooden|metal|deep|shallow|compound|(?:short|long)-handled) )*(\w+) (?:used (?:to|for|by|in)|intended to|mounted on|that (?:runs|operates|serves|works|holds|is supplied)|for|with a (?:handle|stopper|cap))\b/.exec(gloss)?.[1];
        const parentGloss=parent&&parent!==match&&Object.hasOwn(nouns,parent)?nouns[parent][0]:'';
        const physical=/\b(?:blade|pivoted|vessel|handle|hinged|bundle|rod|cylinder|opening|teeth|rim|shaft|hook|coil|narrow mouth|timepiece|point)\b/.test(parentGloss);
        return parentGloss&&(physical||parentGloss.length>gloss.length&&!/\b(?:plant|buildings|location|place|district)\b/.test(parentGloss))?gloss+'. '+parentGloss:gloss;
      }
    }
    return '';
  };
}
