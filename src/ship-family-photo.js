import * as THREE from 'three';
import {appearanceChoice,appearanceField as fields} from './player-appearance.js';
import {jacketColorHex} from './jacket.js';

let backdrop;
function café(){
  if(backdrop)return backdrop;
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=120;
  const g=canvas.getContext('2d');
  const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  rect('#512d3d',0,0,192,120);rect('#19374b',7,9,178,64);rect('#4b576b',11,14,170,47);
  let seed=416;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let x=12;x<181;x+=3+Math.floor(rand()*9)){
    const h=7+Math.floor(rand()*33),w=4+Math.floor(rand()*6);
    rect(rand()<.5?'#243c58':'#344758',x,59-h,w,h);
    for(let y=62-h;y<58;y+=4)if(rand()<.65)rect(rand()<.57?'#7c9ea0':'#e8a378',x+2,y,2,1);
  }
  for(let i=0;i<185;i++){const x=11+rand()*167|0,y=14+rand()*45|0;g.globalAlpha=.21;rect((x+y)%2?'#b4b8a7':'#12243e',x,y,2,1)}g.globalAlpha=1;
  for(const x of [7,64,126,181])rect('#dd9c73',x,9,3,64);
  rect('#e8a378',9,9,173,2);rect('#e0936d',9,65,173,3);rect('#723e45',0,73,192,24);
  for(let x=0;x<192;x+=12)rect('#9c5a54',x,77,10,11);
  for(const x of [23,96,165]){rect('#412b38',x,0,2,14);rect('#cd7c5d',x-7,13,16,5);rect('#ffd5a2',x-6,18,14,2)}
  rect('#a05e61',0,97,192,23);rect('#f6b784',0,96,192,3);
  backdrop=canvas;return canvas;
}
const rgb=(c,k=1)=>`rgb(${c.slice(0,3).map(v=>Math.min(255,Math.round(v*k*255))).join(',')})`;

export function createShipFamilyPhoto(parent,box,material){
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=120;
  const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=texture.minFilter=THREE.NearestFilter;texture.generateMipmaps=false;
  const frame=new THREE.Group();frame.name='Family photo from Hodrim';
  frame.position.set(-3.77,1.96,-8.285);frame.scale.setScalar(.84);parent.add(frame);
  box(frame,material(0x493534),0,0,-.035,1.49,.98,.06);
  box(frame,material(0x9a7452),0,0,.003,1.41,.91,.023);
  const print=new THREE.Mesh(new THREE.PlaneGeometry(1.32,.825),new THREE.MeshBasicMaterial({map:texture}));
  print.position.z=.018;frame.add(print);
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const shape=(color,points)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  function person(x,y,size,look,coat){
    g.save();g.translate(x,y);g.scale(size,size);
    const choice=key=>appearanceChoice(look,fields[key]);
    const color=key=>fields[key].colors[choice(key)];
    const skin=color('skin'),hair=color('hairColor'),cut=choice('hair'),face=choice('face');
    const w=[10,12,9,12][face],h=[14,12,16,13][face];
    shape(rgb(coat,.65),[[-24,43],[-21,24],[-14,17],[-7,h-2],[7,h-2],[15,17],[22,24],[25,43]]);
    shape(rgb(coat,1.13),[[-22,40],[-18,25],[-8,19],[7,19],[16,24],[19,42]]);
    const trim=color('trim');
    if(trim){rect(rgb(trim),-8,20,2,18);rect(rgb(trim),7,20,2,18)}
    rect(rgb(skin,.75),-5,h-2,10,9);
    if(cut===0)shape(rgb(coat,.7),[[-16,14],[-15,-8],[-7,-15],[6,-16],[14,-9],[16,15],[8,21],[-9,21]]);
    shape(rgb(skin,.64),[[-w,-7],[-w+3,-11],[w-3,-11],[w,-6],[w,9],[w-5,h],[-w+4,h],[-w,8]]);
    shape(rgb(skin,1.04),[[-w+2,-7],[-4,-11],[w-4,-10],[w-2,8],[w-6,h-2],[-w+4,h-2],[-w+2,7]]);
    if(cut!==0&&cut!==4){
      shape(rgb(hair),[[-w-2,1],[-w-2,-8],[-7,-13],[7,-14],[w+2,-7],[w+1,1],[5,-4],[-5,-3]]);
      rect(rgb(hair,1.28),-6,-11,11,2);
      if(cut===2){rect(rgb(hair),0,-16,9,4);rect(rgb(hair),7,-13,5,5)}
      if(cut===3)for(const s of [-1,1]){rect(rgb(hair),s*12-2,-3,4,21);rect('#daaa71',s*12-2,14,4,1)}
    }
    for(const s of [-1,1]){rect('#efdbc5',s*5-2,1,4,3);rect(rgb(color('eyes'),.78),s*5,1,2,3)}
    rect(rgb(skin,.79),0,4,2,4);rect('#92585a',-3,h-6,6,1);
    const beard=choice('beard');
    if(beard){rect(rgb(hair,beard===1?1.48:1),-4,h-7,8,beard===2?2:3);if(beard>=3)rect(rgb(hair),beard===4?-2:-6,h-5,beard===4?4:12,4)}
    const tattoo=choice('tattoo');if(tattoo){rect('#6b5269',-8,6,2,tattoo===1?4:2);rect('#6b5269',-6,8,1,1)}
    const acc=choice('accessory');
    if(acc===1){g.strokeStyle='#3f3b4b';g.lineWidth=1;g.strokeRect(-8,0,6,5);g.strokeRect(2,0,6,5);rect('#3f3b4b',-2,2,4,1)}
    if(acc===2)rect('#232d3c',2,0,7,6);
    if(acc===3)for(const s of [-1,1])rect('#f4bc70',s*10,6,2,3);
    g.restore();
  }
  const look=(...parts)=>parts.reduce((result,choice,i)=>result+(choice<<(i*3)),0);
  let last;
  function update(appearance,base,jacket,worn){
    const key=[appearance,jacket,worn,...base].join('/');if(last===key)return;last=key;
    g.drawImage(café(),0,0);
    person(49,49,1.06,look(0,2,1,2,2,0,0,2,3,0),[.24,.59,.58]);
    const hex=jacketColorHex(jacket);
    const color=worn?[hex>>16,hex>>8&255,hex&255].map(v=>v/255):fields.cloak.colors[appearanceChoice(appearance,fields.cloak)];
    person(91,45,1.12,appearance,Array.isArray(color)?color:base);
    person(133,59,.83,look(0,2,3,1,1,0,0,4,0,0),[.8,.36,.32]);
    person(157,67,.69,look(0,0,1,3,2,0,0,1,0,0),[.69,.51,.21]);
    for(const [x,c] of [[31,'#adcfbd'],[71,'#ffc791'],[118,'#8cd6d0'],[148,'#f0ca9d']]){
      rect('#573644',x-3,94,13,3);rect(c,x,86,7,8);rect('#fff1ce',x,86,7,1);rect(c,x+7,88,2,4);
    }
    rect('#392d3e',0,102,192,18);g.fillStyle='#f5d1ae';g.font='bold 8px monospace';g.textAlign='center';g.fillText('HODRIM CAFÉ  /  OBERA I',96,114);
    texture.needsUpdate=true;
  }
  return {update};
}
