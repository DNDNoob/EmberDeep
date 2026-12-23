// Keep Siege's painted things: the scoreboard, pad and hut signs, the Hall of Ranks, the map table and the small card over whatever you
// are about to use. Canvas textures only; src/keep-siege.js decides what they say. draw(key,fn) repaints only when the key changes.
import * as THREE from 'three';
import {siegeCardModel} from './assets/siege.js';
import * as K from './keep-siege-rules.js';

export const SIDE_HEX={def:'#8fc0ff',atk:'#ff8a6a'};
const GOLD='#ffd27a',CREAM='#f6e8c8';
export function text(g,s,x,y,size,color=CREAM,max,align){
  g.font='700 '+size+'px Georgia, serif';g.fillStyle=color;g.textAlign=align||'center';g.textBaseline='middle';g.fillText(s,x,y,max);
}
// a name in gold trim (Siege Rank 10)
export function trimmed(g,s,x,y,size,max){
  g.font='700 '+size+'px Georgia, serif';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=Math.max(4,size/6);g.strokeStyle='#8a5a08';g.lineJoin='round';g.strokeText(s,x,y,max);g.fillStyle='#ffe58a';g.fillText(s,x,y,max);
}
function frame(g,w,h,line){
  g.fillStyle='#24180f';g.fillRect(0,0,w,h);
  g.strokeStyle='#b78a4a';g.lineWidth=line;g.strokeRect(line,line,w-2*line,h-2*line);
}
function painted(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  let key=null;
  return {tex,draw(k,fn){
    if(k===key)return;key=k;
    const g=c.getContext('2d');g.clearRect(0,0,w,h);fn(g,w,h);tex.needsUpdate=true;
  }};
}
/** A framed sign in the world, w by h meters and px canvas pixels wide. */
export function makeSign(add,w,h,px,x,y,z,ry=0){
  const art=painted(px,Math.round(px*h/w));
  const mesh=add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:art.tex})),x,y,z,ry);
  return {mesh,draw:(k,fn)=>art.draw(k,(g,cw,ch)=>{frame(g,cw,ch,Math.max(6,px/90));fn(g,cw,ch)})};
}

/** The card over a target. show({title,cost,poor,line,keys}, point, viewer) or hide(). */
export function makeCard(group){
  const root=siegeCardModel(),face=root.userData.face,art=painted(588,308);
  face.material.map=art.tex;face.material.color.set(0xffffff);
  root.traverse(part=>{
    if(!part.isMesh)return;
    // it stays readable in front of whatever it floats over
    if(part!==face)part.material=part.material.clone();
    Object.assign(part.material,{transparent:true,depthTest:false,depthWrite:false});
    part.renderOrder=part===face?31:30;
  });
  root.visible=false;group.add(root);
  return {root,
    show(info,at,viewer){
      art.draw([info.title,info.cost,info.poor,info.line,info.keys].join('|'),(g,w,h)=>{
        g.fillStyle=info.poor?'#3a0f0c':'#1d1a24';g.fillRect(0,0,w,h);
        if(info.poor){g.strokeStyle='#ff5a46';g.lineWidth=10;g.strokeRect(5,5,w-10,h-10)}
        text(g,info.title,w/2,48,50,'#fff1cc',w-30);
        if(info.cost)text(g,info.cost,w/2,110,44,info.poor?'#ff7a66':GOLD,w-30);
        // the blurb, on as many as two lines
        const lines=[''];g.font='700 38px Georgia, serif';
        for(const word of String(info.line||'').split(' ')){
          const last=lines[lines.length-1],next=last?last+' '+word:word;
          if(g.measureText(next).width>w-40&&last&&lines.length<2)lines.push(word);else lines[lines.length-1]=next;
        }
        lines.forEach((l,i)=>text(g,l,w/2,(info.cost?170:126)+i*44,38,CREAM,w-24));
        text(g,info.keys||'',w/2,h-34,36,'#9fe6a0',w-24);
      });
      const dist=Math.hypot(at.x-viewer.x,at.z-viewer.z);
      root.position.set(at.x,at.y,at.z);
      root.rotation.set(-Math.atan2(viewer.y-at.y,Math.max(0.6,dist)),Math.atan2(viewer.x-at.x,viewer.z-at.z),0,'YXZ');
      root.scale.setScalar(Math.max(0.75,Math.min(1.45,dist*0.5)));
      root.visible=true;
    },
    hide(){root.visible=false},
  };
}

/** The face of the map table: the map's name, its roads and plots from above, the computer's difficulty and your stars. */
export function mapTableArt(top){
  const art=painted(1050,600);
  top.material.map=art.tex;top.material.color.set(0xffffff);
  return (mapId,diffId,stars)=>art.draw(mapId+diffId+JSON.stringify(stars),(g,w,h)=>{
    const map=K.MAPS[mapId],ink={meadow:'#6d8a44',snow:'#cfdcea',desert:'#c98a50',marsh:'#4a5038'}[map.theme];
    g.fillStyle='#d8c494';g.fillRect(0,0,w,h);
    g.textBaseline='middle';
    text(g,map.name,w/2,46,58,'#3a2410',w-240);
    text(g,(K.MAP_IDS.indexOf(mapId)+1)+' / '+K.MAP_IDS.length,w-70,46,34,'#6a4a28');
    const mw=w-60,mh=390,sx=mw/(2*K.FIELD.hw),sz=mh/(2*K.FIELD.hd),X=x=>30+(x+K.FIELD.hw)*sx,Z=z=>88+(z+K.FIELD.hd)*sz;
    g.fillStyle=ink;g.fillRect(30,88,mw,mh);g.strokeStyle='#5a3a1c';g.lineWidth=6;g.strokeRect(30,88,mw,mh);
    g.lineCap=g.lineJoin='round';
    for(const [color,width] of [['#4a3016',30],['#e8cf98',18]])for(const road of map.roads){
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();
      road.pts.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke();
    }
    const dot=(x,z,r,color)=>{g.fillStyle=color;g.strokeStyle='#201408';g.lineWidth=4;g.beginPath();g.arc(X(x),Z(z),r,0,Math.PI*2);g.fill();g.stroke()};
    for(const p of map.plots)dot(p.x,p.z,13,'#f0ece0');
    for(const gate of map.gates)dot(gate.x,gate.z,17,'#d8482c');
    g.fillStyle='#3d74c4';g.fillRect(X(18),Z(-3.4),4*sx,6.8*sz);
    text(g,K.DIFF[diffId].name,190,520,50,'#7a2014',320);
    text(g,K.DIFF[diffId].blurb,190,566,28,'#4a3018',330);
    for(const [i,side] of ['def','atk'].entries()){
      const x=545+i*300;
      text(g,side==='def'?'Defender':'Attacker',x,520,34,side==='def'?'#1c4a8a':'#8a2a14');
      text(g,'★'.repeat(stars[side])+'☆'.repeat(3-stars[side]),x,564,48,'#8a5a08');
    }
  });
}
