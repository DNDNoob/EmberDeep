import * as THREE from 'three';
import {worldSign} from './archive-hall.js';
import {appearanceChoice,appearanceFields,cycleAppearance} from './player-appearance.js';
import {createJacket,jacketColorHex,jacketColors} from './jacket.js';
import {createFaceTab} from './face-tab.js';

const mirrorX=0.72,controlsX=-0.68,sinkFront=5.65;
const tabHeight=52;   // the strip above the page that picks the style: Classic or Lifelike
const controlsWidth=1.23,controlsHeight=1.26*(590+tabHeight)/590,controlsY=1.835+1.26*tabHeight/590/2;
const rowTop=82,rowHeight=59,screenWidth=500,screenHeight=590+tabHeight;
const styleTabs=[['classic','Classic',6],['lifelike','Lifelike',252]],tabWidth=242;
const pageY=449,nameY=516,buttonHeight=53;
const jacketField={label:'Jacket color',choices:jacketColors};
const fields=[jacketField,...appearanceFields];
const pages=[fields.slice(0,6),fields.slice(6)];
const arrows=[[-1,238],[1,454]];

export function createBunkVanity(group,box,{trim,wood,lockers,lens},back,
  {getLook,setLook,getName,getColor,getJacketColor,setJacketColor,editName,buildPortrait,renderer,getStyle=()=>'classic',setStyle=()=>{},getFace,setFace},sfx,{ship=false}={}){
  const enamel=new THREE.MeshStandardMaterial({color:0xd2d4c4,roughness:0.34});
  const glass=new THREE.MeshStandardMaterial({color:0x365357,roughness:0.45});
  const depth=back-0.13;
  box(group,trim,mirrorX,1.89,depth,1.39,1.24,0.17);
  box(group,wood,mirrorX,1.89,depth-0.075,1.32,1.17,0.09);
  box(group,glass,mirrorX,1.89,depth-0.123,1.24,1.09,0.025);
  box(group,lens,mirrorX,2.45,depth-0.15,1.19,0.037,0.041);
  box(group,trim,controlsX,controlsY,depth,controlsWidth+0.09,controlsHeight+0.09,0.18);

  const portraitMount=new THREE.Group();
  portraitMount.name='Mirror portrait';
  portraitMount.position.set(mirrorX,1.82,depth-0.23);
  group.add(portraitMount);
  const jacket=createJacket(group,mirrorX,1.58,depth-0.31,Math.PI,0.55);
  const mirrorTarget=new THREE.Mesh(new THREE.PlaneGeometry(1.22,1.09),new THREE.MeshBasicMaterial({visible:false}));
  mirrorTarget.position.set(mirrorX,1.89,depth-0.145);mirrorTarget.rotation.y=Math.PI;group.add(mirrorTarget);
  let wearing=!ship,approved=false,shownWearing,shownJacket;
  jacket.group.visible=wearing;
  let portrait,shownLook,shownName,shownColor,highlight,washTime=0,page=0;

  const basinZ=5.91;
  box(group,lockers,mirrorX,0.46,basinZ+0.07,0.75,0.92,0.37);
  box(group,trim,mirrorX,0.08,basinZ+0.06,0.8,0.16,0.39);
  box(group,enamel,mirrorX,0.94,basinZ,1.13,0.09,0.55);
  for(const side of [-1,1]){
    box(group,enamel,mirrorX+side*0.52,1.02,basinZ,0.09,0.11,0.55);
    box(group,enamel,mirrorX,1.02,basinZ+side*0.23,0.96,0.11,0.09);
  }
  box(group,trim,mirrorX,0.993,basinZ,0.14,0.02,0.12);
  box(group,trim,mirrorX,1.17,6.13,0.09,0.23,0.08);
  box(group,trim,mirrorX,1.26,6.02,0.09,0.063,0.24);
  for(const side of [-1,1])box(group,wood,mirrorX+side*0.18,1.105,6.13,0.12,0.058,0.071);
  const sink=worldSign(group,'WASH FACE',mirrorX,0.91,sinkFront-0.027,0.83,0.15,{
    background:'#1b2b2e',border:'#77664c',color:'#f0dfb8',font:'700 102px monospace'
  });
  sink.name='Wash face';sink.rotation.y=Math.PI;
  const stream=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.022,0.24,8),
    new THREE.MeshBasicMaterial({color:0x9ce3f2,transparent:true,opacity:0.7}));
  stream.name='Running water';
  stream.position.set(mirrorX,1.11,5.92);stream.visible=false;group.add(stream);
  const basinTarget=new THREE.Mesh(new THREE.PlaneGeometry(1.13,0.55),new THREE.MeshBasicMaterial({visible:false}));
  basinTarget.name='Sink interaction';
  basinTarget.position.set(mirrorX,1.06,sinkFront-0.03);
  basinTarget.rotation.y=Math.PI;group.add(basinTarget);

  const canvas=document.createElement('canvas');
  canvas.width=screenWidth;canvas.height=screenHeight;
  const ctx=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const controls=new THREE.Mesh(new THREE.PlaneGeometry(controlsWidth,controlsHeight),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
  controls.name='Appearance controls';
  controls.position.set(controlsX,controlsY,depth-0.092);
  controls.rotation.y=Math.PI;group.add(controls);
  // the Lifelike tab draws its own page and its own reflection; this file's look and portrait stay as they are
  const faceTab=getFace?createFaceTab(group,{x:mirrorX,y:1.89,z:depth-0.139,width:1.24,height:1.09},
    {renderer,getFace,saveFace:setFace,jacket:{field:jacketField,get:getJacketColor,set:setJacketColor,worn:()=>wearing},clothes:()=>wearing?jacketColorHex(getJacketColor()):0x4a5052},sfx):null;
  const lifelike=()=>!!faceTab&&getStyle()==='lifelike',reflected=()=>lifelike()&&faceTab.ready;
  let shownReflected;
  // In the lifelike glass only the pocket's bulge and access card still stand out in front; the rest of the plain jacket and head step aside.
  function showReflection(){
    const on=reflected();shownReflected=on;portraitMount.visible=!on;
    jacket.group.visible=wearing&&(!on||jacket.bulge.visible);
    jacket.group.position.x=mirrorX+(on?0.13:0);jacket.group.position.y=on?1.545:1.58;   // over the chest in either picture
    for(const part of jacket.group.children)if(part!==jacket.bulge&&part!==jacket.card)part.visible=!on;
  }
  const labelName=()=>ship&&!approved?'Approve nametag':'Nametag approved';
  const fieldChoice=(look,field)=>field===jacketField?getJacketColor():appearanceChoice(look,field);

  function draw(look,name){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#172528';ctx.fillRect(0,0,screenWidth,screenHeight);
    if(faceTab){
      const open=lifelike()?'lifelike':'classic';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 21px monospace';
      for(const [style,title,x] of styleTabs){
        ctx.fillStyle=highlight?.style===style?'#e2bc79':style===open?'#233538':'#101b1d';ctx.fillRect(x,6,tabWidth,tabHeight-6);
        ctx.fillStyle=highlight?.style===style?'#192627':style===open?'#f6e4bf':'#8fa9a3';ctx.fillText(title,x+tabWidth/2,tabHeight/2+4);
        if(style===open){ctx.fillStyle='#e2bc79';ctx.fillRect(x,6,tabWidth,3)}
      }
      ctx.textAlign='left';ctx.textBaseline='alphabetic';
    }
    ctx.translate(0,tabHeight);
    if(lifelike()){faceTab.draw(ctx,name,highlight);drawNameButtons();texture.needsUpdate=true;return}
    ctx.fillStyle='#233538';ctx.fillRect(0,0,screenWidth,72);
    ctx.fillStyle='#f6e4bf';ctx.font='700 29px monospace';ctx.fillText('APPEARANCE',19,32);
    ctx.font='20px monospace';ctx.fillStyle='#adc9c3';ctx.fillText(name,20,58,screenWidth-40);
    ctx.textBaseline='middle';
    pages[page].forEach((field,index)=>{
      const y=rowTop+index*rowHeight;
      ctx.fillStyle=index%2?'#1b2b2d':'#223335';ctx.fillRect(12,y,476,rowHeight-3);
      ctx.fillStyle='#c9d9d3';ctx.font='21px monospace';ctx.fillText(field.label,23,y+25);
      ctx.fillStyle='#fff0cd';ctx.font='700 21px monospace';ctx.textAlign='center';
      ctx.fillText(field.choices[fieldChoice(look,field)],348,y+25,159);
      for(const [direction,x] of arrows){
        const selected=highlight?.field===field&&highlight.direction===direction;
        ctx.fillStyle=selected?'#e2bc79':'#3b5654';ctx.fillRect(x-19,y+6,38,37);
        ctx.fillStyle=selected?'#192627':'#f6e4bf';ctx.fillText(direction<0?'‹':'›',x,y+25);
      }
      ctx.textAlign='left';
    });
    ctx.fillStyle='#233538';ctx.fillRect(12,pageY,476,58);
    ctx.textAlign='center';ctx.fillStyle='#f6e4bf';ctx.font='700 21px monospace';
    ctx.fillText(page===0?'Style  1 / 2':'Details  2 / 2',250,pageY+29);
    for(const [direction,x] of [[-1,47],[1,453]]){
      const selected=highlight?.page===direction;
      ctx.fillStyle=selected?'#e2bc79':'#3b5654';ctx.fillRect(x-22,pageY+8,44,42);
      ctx.fillStyle=selected?'#192627':'#f6e4bf';ctx.fillText(direction<0?'‹':'›',x,pageY+29);
    }
    drawNameButtons();
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    texture.needsUpdate=true;
  }

  function drawNameButtons(){
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(wearing){
      const buttons=ship?[[12,233,'Edit nametag','edit'],[254,234,labelName(),'approve']]:[[12,476,'Edit nametag','edit']];
      for(const [x,w,title,action] of buttons){
        ctx.fillStyle=highlight?.action===action?'#e2bc79':action==='approve'&&approved?'#375856':'#3b5654';
        ctx.fillRect(x,nameY,w,buttonHeight);
        ctx.fillStyle=highlight?.action===action?'#192627':'#f6e4bf';ctx.font='700 20px monospace';
        ctx.fillText(title,x+w/2,nameY+buttonHeight/2, w-13);
      }
    }
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
  }

  function refresh(){
    const look=getLook(),name=getName(),color=getColor(),jacketColor=getJacketColor();
    if(look!==shownLook||color!==shownColor||wearing!==shownWearing){
      if(portrait){
        portraitMount.remove(portrait);portrait.geometry.dispose();portrait.material.dispose();
      }
      portrait=buildPortrait(look,color,wearing);
      portraitMount.add(portrait);
    }
    if(look!==shownLook||name!==shownName||jacketColor!==shownJacket||wearing!==shownWearing){
      jacket.update(name,jacketColor,look);draw(look,name);
    }
    if(faceTab&&reflected()!==shownReflected)showReflection();
    shownLook=look;shownName=name;shownColor=color;shownJacket=jacketColor;shownWearing=wearing;
  }
  function aim(ray,side,playerDepth,eye=ray.ray.origin){
    const close=playerDepth>=3.7&&Math.abs(side)<=2.02,found=close?aimAt(ray,eye):null;
    faceTab?.look(found,side-mirrorX,playerDepth>1.4);
    return found;
  }
  function aimAt(ray,eye){
    const targets=[controls,basinTarget];
    if(ship)targets.push(mirrorTarget);
    if(jacket.bulge.visible)targets.push(jacket.bulge,jacket.cardFace);
    for(const target of targets)target.updateWorldMatrix(true,false);
    const hit=ray.intersectObjects(targets,false)[0];
    if(!hit||hit.point.distanceTo(eye)>2.5)return null;
    if(hit.object===jacket.bulge||hit.object===jacket.cardFace)return {action:'key',label:approved?'Take the access card':'Inspect the access card'};
    if(hit.object===mirrorTarget)return {action:'mirror',label:'Look in mirror'};
    if(hit.object===basinTarget)return {wash:true,label:ship?'Use sink':'Wash face to restore defaults'};
    const y=(1-hit.uv.y)*screenHeight-tabHeight;
    const x=hit.uv.x*screenWidth;
    if(y<0){
      const tab=faceTab&&styleTabs.find(([,,left])=>x>=left&&x<=left+tabWidth);
      return tab?{style:tab[0],label:tab[1]+' style'}:null;
    }
    if(wearing&&y>=nameY&&y<=nameY+buttonHeight&&x>=12&&x<=488){
      if(!ship||x<=245)return {action:'edit',label:'Edit nametag'};
      if(x>=254&&!approved)return {action:'approve',label:'Approve nametag'};
    }
    if(lifelike())return faceTab.hit(x,y);
    if(y>=pageY&&y<pageY+58){
      const direction=x<80?-1:x>400?1:0;
      return direction?{page:direction,label:'Change appearance page'}:null;
    }
    const field=pages[page][Math.floor((y-rowTop)/rowHeight)];
    if(!field||field===jacketField&&!wearing)return null;
    const direction=arrows.find(([,center])=>Math.abs(x-center)<=25)?.[0];
    if(!direction)return null;
    return {field,direction,label:field.label+' · '+(direction<0?'Previous':'Next')};
  }
  function setHighlight(hit){
    if(hit?.field===highlight?.field&&hit?.direction===highlight?.direction&&hit?.page===highlight?.page&&hit?.action===highlight?.action&&hit?.style===highlight?.style&&hit?.id===highlight?.id)return;
    if(hit?.style==='lifelike')faceTab.load();   // looking at the tab is enough to start fetching it
    highlight=hit;draw(getLook(),getName());
  }
  function use(hit){
    if(hit.style){
      if(hit.style!==getStyle()){setStyle(hit.style);if(hit.style==='lifelike')faceTab.load();highlight=null;draw(getLook(),getName());sfx('pick')}
    }else if(hit.face){
      faceTab.use(hit);
    }else if(hit.action==='edit'){
      editName(saved=>{if(saved){sfx('pick');refresh()}});
    }else if(hit.wash){
      if(!ship){if(lifelike()){faceTab.reset();draw(getLook(),getName())}else{setLook(0);setJacketColor(0)}}
      washTime=0.95;stream.visible=true;sink.setLabel(ship?'WATER RUNNING':'APPEARANCE RESET');sfx('washFace');
    }else if(hit.page){
      page=(page+hit.page+pages.length)%pages.length;
      draw(getLook(),getName());sfx('pick');
    }else if(hit.field===jacketField){
      setJacketColor((getJacketColor()+hit.direction+jacketColors.length)%jacketColors.length);sfx('pick');
    }else{
      setLook(cycleAppearance(getLook(),hit.field,hit.direction));sfx('pick');
    }
    refresh();
  }
  function update(dt){
    refresh();
    if(faceTab){
      if(lifelike()&&faceTab.state==='idle')faceTab.load();
      faceTab.update(dt,lifelike());
    }
    if(washTime<=0)return;
    washTime-=dt;
    stream.material.opacity=0.51+0.15*Math.sin(washTime*68);
    if(washTime<=0){stream.visible=false;sink.setLabel('WASH FACE')}
  }
  function setJacket(on,nameApproved,bulge){
    wearing=on;approved=nameApproved;
    jacket.group.visible=on;jacket.bulge.visible=jacket.card.visible=bulge;
    if(faceTab)showReflection();
    draw(getLook(),getName());
  }
  faceTab?.onChange(()=>draw(getLook(),getName()));
  return {aim,setHighlight,use,update,setJacket,faceTab,sinkFront,sinkMin:mirrorX-0.565,sinkMax:mirrorX+0.565};
}
