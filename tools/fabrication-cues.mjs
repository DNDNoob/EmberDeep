// Binary features: a model repeating a word four times supplies one observation.
export function cueFeatures(text){
  const features=new Set();
  for(const phrase of text.toLowerCase().split(/[.,;:|]/)){
    const words=phrase.match(/[a-z]+/g)??[];
    for(let i=0;i<words.length;i++){
      if(!/^(?:an?|the|to|in|on|of|for|and|or|at|with|by|it|has)$/.test(words[i]))features.add(words[i]);
      if(i)features.add(words[i-1]+' '+words[i]);
    }
  }
  return features;
}

export function rankCues(text,{labels,bias,terms}){
  const scores=bias.slice();
  for(const key of cueFeatures(text)){
    if(!Object.hasOwn(terms,key))continue;
    const row=terms[key];
    for(let j=0;j<row.length;j+=2)scores[row[j]]+=row[j+1];
  }
  return Object.fromEntries(labels.map((label,i)=>[label,1/(1+Math.exp(-scores[i]/32))]));
}
