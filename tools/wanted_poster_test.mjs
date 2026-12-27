// node tools/wanted_poster_test.mjs  -- the WANTED poster (src/art/wanted-poster.js): junk input, determinism, distinct faces, margins, enemy.
import assert from 'node:assert/strict';
import {posterFace,drawWanted} from '../src/art/wanted-poster.js';
import {appearanceFields} from '../src/player-appearance.js';
import {defaultFace,faceCode} from '../src/player-face.js';

// a canvas that only keeps its pixels
function stubCanvas(){
  const cv={width:300,height:150,pixels:null};
  cv.getContext=()=>({
    createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:image=>{cv.pixels=image.data.slice()}
  });
  return cv;
}
globalThis.document={createElement:tag=>{assert.equal(tag,'canvas');return stubCanvas()}};

const look=o=>appearanceFields.reduce((n,f)=>n+((o[f.key]||0)<<f.shift),0);
const lifelike=o=>({style:'lifelike',face:faceCode({...defaultFace(),...o})});
const render=o=>drawWanted(o,stubCanvas()).pixels;
const same=(a,b)=>Buffer.from(a).equals(Buffer.from(b));
const differing=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};

// junk input never throws, and still makes a full-size poster
const junk=[undefined,null,0,7,-1,'junk',NaN,{},[],true,1e12,{style:'lifelike'},{style:'lifelike',face:'1zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz'},{style:5,face:{}}];
for(const v of junk){
  const face=posterFace({appearance:v,jacketColor:v,face:v});
  posterFace(v);
  for(const input of [{face,name:v,crimes:v,bounty:v,enemy:v},{face:v},{face:{hair:{},clothing:{},proportions:{}}}]){
    const cv=drawWanted(input);
    assert.equal(cv.width,96);assert.equal(cv.height,128);assert.equal(cv.pixels.length,96*128*4);
  }
  drawWanted(v);
}
drawWanted();drawWanted({bounty:10n,crimes:Array(40).fill('THEFT'),name:'~@#$%'});

// the same input gives the same poster, also into a canvas that was used before
const input=()=>({face:posterFace({appearance:look({hair:3,skin:3}),jacketColor:2}),name:'Sable',crimes:'THEFT, ASSAULT',bounty:350});
const first=render(input());
assert(same(first,render(input())),'deterministic');
const reused=stubCanvas();
drawWanted({name:'other'},reused);drawWanted(input(),reused);
assert(same(first,reused.pixels),'a reused canvas is fully redrawn');

// different players look clearly different (same name and crimes, so only the face can differ)
const poster=saved=>render({face:posterFace(saved),name:'A',crimes:'THEFT',bounty:1});
const faces=[
  {appearance:0},
  {appearance:look({hair:1,skin:4,accessory:2,beard:3})},
  {appearance:look({hair:3,skin:2,hairColor:3,accessory:1,cloak:3})},
  {face:lifelike({skin:1,hair:4,hairColor:6})},
  {face:lifelike({skin:8,hair:5,beard:3})}
].map(poster);
faces.forEach((a,i)=>faces.slice(i+1).forEach((b,j)=>assert(differing(a,b)>400,`faces ${i} and ${i+1+j} look alike`)));
assert.equal(posterFace({face:lifelike({hair:6})}).hair.style,'bun');
assert.equal(posterFace({appearance:look({accessory:2}),face:{style:'classic'}}).accessory,'eyepatch');

// long names stay inside the margins: the ink in the name's rows keeps clear of the torn edges
for(const name of ['BRAM','CAPTAIN HOLT','Maximilian von Ambersworth the Third','W'.repeat(80),'A B C D E F G H I J K L M N O P'])for(const enemy of [false,true]){
  const p=render({name,enemy});
  let ink=0;
  for(let y=93;y<=101;y++)for(let x=0;x<96;x++){
    const i=(y*96+x)*4;
    if(p[i+3]&&p[i]*.3+p[i+1]*.59+p[i+2]*.11<45){ink++;assert(x>=6&&x<=89,`${name}: ink at ${x},${y}`)}
  }
  assert(ink>20,`${name}: no name drawn`);
}

// the enemy of the state gets a harsher poster
const plain=render({...input(),enemy:false}),enemy=render({...input(),enemy:true});
assert(differing(plain,enemy)>1500,'enemy differs');
const reds=p=>{let n=0;for(let i=0;i<p.length;i+=4)if(p[i]>110&&p[i+1]<50&&p[i+2]<45)n++;return n};
assert(reds(enemy)>reds(plain)+300,'enemy is red');

console.log('wanted_poster_test ok');
