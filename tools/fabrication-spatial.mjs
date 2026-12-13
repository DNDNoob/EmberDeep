// Decode local geometry from the one inventory answer. The weights never
// receive an object name or ID. A part may be a support or a supported part.
import weights from './fabrication-data/spatial-weights.json' with {type:'json'};
import {fabricationColors,readFabricationLayout} from './fabrication-layout.mjs';

const tokens=text=>text.toLowerCase().match(/[a-z]+/g)??[];
const roleWord=(role,word)=>[word,word.replace(/s$/,''),word+'s'].find(w=>weights.roles[role].includes(w));
const modifiers=/^(?:tall|wide|long|short|low|deep|shallow|narrow|round)$/;
const paint={silver:'silver',steel:'silver',metal:'silver',metallic:'silver',wood:'wood',wooden:'wood',black:'black'};
const bounded=(n,limit)=>Math.min(limit,Math.max(1,Math.round(n)));

export function predictPart(word,attributes,parent,shapeHint,faceHint){
  const role=parent?'child':'root';
  if(!weights.roles[role].includes(word))return null;
  const span=parent?Math.max(...parent):20;
  const keys=[role,word,'hint:'+shapeHint,'hint:'+faceHint];
  for(const a of attributes){
    if(modifiers.test(a))keys.push(a);
    if(Object.hasOwn(paint,a))keys.push('mat:'+paint[a]);
  }
  const width=Object.keys(weights.vocab).length;
  let state=new Float32Array(width+3);
  for(const key of keys)if(Object.hasOwn(weights.vocab,key))state[weights.vocab[key]]=1;
  state.set(parent?parent.map(v=>v/span):[.75,1,.75],width);
  for(const [i,[scale,matrix]] of weights.layers.entries()){
    state=matrix.map(row=>{
      let value=row.at(-1);
      for(let i=0;i<state.length;i++)value+=row[i]*state[i];
      return scale*(i===0?Math.max(value,0):value);
    });
  }
  const [shape,face,material]=weights.labels.map(names=>{
    const logits=state.splice(0,names.length);
    return names[logits.indexOf(Math.max(...logits))];
  });
  if((face==='base')!==!parent)return null;
  const size=state.slice(0,3).map(n=>bounded(n*span,34));
  const offsets=state.slice(3).map(n=>Math.max(-9,Math.min(9,Math.round(n*10))));
  if(shape==='sphere')size.fill(size[0]);
  if(['cylinder','torus','cone'].includes(shape)){
    const axis=/^(?:left|right|sides|axles)$/.test(face)?0:/^(?:front|back|row-)/.test(face)?2:1;
    size[(axis+2)%3]=size[(axis+1)%3];
  }
  return {shape,face,material,size,offsets};
}

// Use the common surface solver to turn normalized predictions into a
// connected graph. Keep existing specialized geometry if evidence is weak.
export function spatialLayout([names,shapes,color,faces],definition,tint,title=''){
  if(!definition)return null;
  const context=tokens(definition.replace(/\b(?:no|without) [^,;.]+/g,''))
    .map(w=>weights.roles.root.includes(w.replace(/s$/,''))?w.replace(/s$/,''):w);
  const parts=names.map((name,i)=>({words:tokens(name),shape:shapes[i],face:faces[i-1]}));
  // A named secondary part (e.g. a grip) is weak evidence for a root.
  // Prefer a load-bearing surface or housing even when it was omitted
  // from the answer. Give each type of evidence just one vote.
  const roots=parts.map(p=>p.words.map(w=>roleWord('root',w)).filter(Boolean).at(-1));
  const scores=new Map();
  const weak=new Set(['handle','panel','pole','stem','rod','floor','edge','pad']);
  for(const w of new Set([...roots,...context.filter(w=>weights.roles.root.includes(w))])){
    if(!w)continue;
    const secondary=weak.has(w)?(roots[0]===w?1:2.25):0;
    const generic=['body','machine','device'].includes(w)?1:0;
    const score=(roots.includes(w)?2:0)+(context.includes(w)?2:0)+
      (roots[0]===w ? .5 : 0)-secondary-generic;
    scores.set(w,score);
  }
  if([...scores.keys()].some(w=>!weak.has(w)&&w!=='body'))scores.delete('handle');
  const [word]=Array.from(scores.keys()).sort((a,b)=>scores.get(b)-scores.get(a));
  if(!word)return null;
  if(word==='handle'&&roots.indexOf(word)>0&&!context.includes(word))return null;
  const index=roots.indexOf(word);
  const hints=parts[index]??{words:[]};
  const horizontal=/^(?:seat|deck|board|platform|strip)$/.test(word);
  const rootAttributes=[...context,...hints.words,...tokens(title).filter(w=>modifiers.test(w))]
    .map(a=>horizontal&&a==='long'?'wide':a);
  const root=predictPart(word,rootAttributes,null,hints.shape);
  if(!root)return null;
  const main=tint??(root.material==='main'?color:root.material);
  const trim=main==='black'?'silver':'black';
  const rows=[['body',root.shape,main,...root.size,'base'].join(' ')];
  const used=new Set();
  const attachments=[];
  const extras=context.filter(w=>weights.roles.child.includes(w)&&!weights.roles.root.includes(w)&&
    !['controls','arms','back','head','cover','tip'].includes(w));
  for(const [i,p] of parts.concat(extras.map(w=>({words:[w]}))).entries()){
    if(i===index)continue;
    const candidates=p.words.map(w=>roleWord('child',w)).filter(Boolean);
    const part=candidates.find(w=>context.includes(w))??candidates.at(-1);
    if(!part||part===word||used.has(part))continue;
    used.add(part);
    const attrs=p.words.slice();
    if(rootAttributes.includes('low')&&part==='legs')attrs.push('low');
    if(rootAttributes.includes('low')&&/^(?:backrest|back)$/.test(part))continue;
    if(/\b(?:no|without) (?:a |an )?back/.test(definition)&&part.startsWith('back'))continue;
    if(root.shape==='cylinder'&&/^(?:base|bottom|cover|lid|cap)$/.test(part))attrs.push('round');
    const detail=predictPart(part,attrs,root.size,p.shape,p.face);
    if(!detail||root.shape==='roof'&&detail.face!=='below')continue;
    const explicit=attrs.find(a=>Object.hasOwn(fabricationColors,a));
    const ink=explicit??({main,trim}[detail.material]??detail.material);
    attachments.push({...detail,ink});
  }
  // Stack wide caps before narrow projecting parts. Feet and wheels take
  // priority over solid plinths. Reserve each mounting site only once.
  const sites=new Set();
  let top='body';
  for(const a of attachments.sort((a,b)=>b.size[0]-a.size[0])){
    if(rows.length>=6)break;
    const {shape,face,size,offsets,ink}=a;
    if(face==='below'&&attachments.some(p=>p.face==='feet-4'||p.face==='axles'))continue;
    if(shape==='arch'&&face==='above'&&attachments.some(p=>p.face==='above'&&p.offsets[2]<-5))continue;
    if(face.startsWith('row-x-')&&shape==='cylinder'){
      size[0]=size[1]=Math.min(size[0],bounded(root.size[1]*.48,10));
    }
    const site=(face==='above'?top:'body')+' '+face+' '+offsets.map(n=>Math.round(n/3)).join();
    if(sites.has(site))continue;
    sites.add(site);
    const shift=offsets.map((v,i)=>v?'@'+'xyz'[i]+v:'').filter(Boolean);
    const name='detail'+rows.length;
    rows.push([name,shape,ink,...size,face,face==='above'?top:'body',...shift].join(' '));
    if(shape==='arch'&&rows.length<6&&size[0]>=6&&size[1]>=5){
      rows.push('opening box black r6 r7 r9 through-front '+name+' @y-3');
    }
    if(face==='above'&&size[0]>=root.size[0]*.86&&size[1]<root.size[1]*.5)top=name;
  }
  if(rows.length===1&&root.shape!=='sphere')return null;
  try{return readFabricationLayout(rows.join('\n'),'',{graph:true})}
  catch{return null}
}
