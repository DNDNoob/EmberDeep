// Two int8 affine layers with a hidden ReLU. Binary words are followed
// by any continuous inputs. The last column stores the bias.
export function decodeGeometry({vocab,layers},keys,continuous=[]){
  let state=new Float32Array(layers[0][1][0].length-1);
  for(const key of keys)if(Object.hasOwn(vocab,key))state[vocab[key]]=1;
  state.set(continuous,state.length-continuous.length);
  for(const [i,[scale,matrix]] of layers.entries()){
    state=matrix.map(row=>{
      let value=row.at(-1);
      for(let j=0;j<state.length;j++)value+=row[j]*state[j];
      return scale*(i===0?Math.max(value,0):value);
    });
  }
  return state;
}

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
