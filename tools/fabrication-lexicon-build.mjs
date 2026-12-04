// Build the English noun definitions from Princeton WordNet 3.0's dict directory.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';

const source=process.argv[2];
if(!source)throw new Error('Pass the WordNet dict directory.');
const data=readFileSync(join(source,'data.noun'));
const index=readFileSync(join(source,'index.noun'),'utf8');
const physical=new Set(['05','06','08','13','17','20','25','27']);
const entries={};
for(const line of index.split('\n')){
  if(!/^[a-z]/.test(line))continue;
  const [name,,,pointerCount]=line.split(' ',4);
  const offsets=line.trim().split(/ +/).slice(6+Number(pointerCount)).map(Number);
  const definitions=[];
  for(const offset of offsets){
    const row=data.subarray(offset,data.indexOf(10,offset)).toString();
    if(!physical.has(row.slice(9,11)))continue;
    const definition=row.split(' | ')[1]?.split('; "')[0].trim();
    if(definition)definitions.push(definition);
    if(definitions.length===2)break;
  }
  if(definitions.length)entries[name]=definitions;
}
writeFileSync(new URL('./fabrication-data/physical-nouns.json.gz',import.meta.url),gzipSync(JSON.stringify(entries),{level:9}));
console.log(Object.keys(entries).length+' physical noun definitions');
