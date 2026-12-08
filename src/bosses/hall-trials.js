// The ten Mob Archive hall trials (one per researched creature): a fight against that creature's own model, in one of four modes. The
// ten share one brain and one look and differ in data: which creature (mobType), how it fights (mode) and its color.
// Modes: volley (shots, then a pause), rush (a charge), pounce (a leap), gaze (keep it in torchlight to expose it).
// States: 1 hunting, 2 winding up, 3 lunging or charging, 4 open (recovering, or caught in the light).
import {bSet,bDist,bAim} from './kit.js';
import {mobDef} from '../mobs/index.js';
import {turnToward as turnTo} from '../lib/anim.js';

function hallTrialTick(s,dt,targets,nearest,ctx){const {BOSSES,bHit,bMove,bShot,bToward,bWho,hex3,mpWatched}=ctx;
  const boss=BOSSES[s.boss],{mode,mobType}=boss,volley=mode==='volley';
  if(s.state===4){if(s.t<=0)bSet(s,1,.8);return}
  if(mode==='gaze'&&s.c3<=0&&mpWatched(targets,s,true)){
    s.c3=6;bSet(s,4,2.4);s.vulnK=2.2;s.vt=2.4;return;
  }
  if(s.state===1){
    if(bToward(s,nearest,volley?1.4:2,dt,volley?4:1.25)<(volley?8:5.5)&&s.t<=0)
      bSet(s,2,mode==='rush'?.95:.8);
  }else if(s.state===2){
    if(s.t>.24)s.face=turnTo(s.face,bAim(s,nearest),2.8*dt);
    if(s.t>0)return;
    if(volley){
      const count=mobType===2?5:3,color=hex3(boss.col);
      for(let i=0;i<count;i++){
        const center=i===(count-1)/2;
        bShot(s,s.face+(i-(count-1)/2)*.25,{sp:mobType===2?5.1:4.35,r:.13,c:color,
          fx:mobType===2&&!center?'fuel':mobType===8?'chill':'',y:mobType===8?.32:.58});
      }
      bSet(s,4,2.1);s.vulnK=2;s.vt=2.1;
    }else{bSet(s,3,mode==='pounce'?.58:.85);s.hitSet=new Set()}
  }else if(s.state===3){
    const speed=mode==='pounce'?8:5.8;
    const hit=bMove(s,Math.cos(s.face)*speed,Math.sin(s.face)*speed,dt);
    for(const t of targets)if(bDist(s,t)<s.rad+.35&&!s.hitSet.has(bWho(t))&&bHit(t))s.hitSet.add(bWho(t));
    if(hit||s.t<=0){bSet(s,4,2);s.vulnK=2;s.vt=2}
  }
}
const tick=hallTrialTick;
function drawHallTrial(s,t,ex,ez,boss,ctx){const {MOB_CTX,fr,hex3,rZ,seg,slab,spr,subF}=ctx;
  const color=hex3(boss.col),model={...s,type:boss.mobType,lv:10};
  switch(boss.mobType){
    case 2:{
      const y=.84+Math.sin(t*2.7)*.12;
      spr(s.x,y,s.z,.59,.86,11,.53,.82,1.5,1,1);
      for(let i=0;i<5;i++){
        const a=t*(s.state===2?4:2)+i*Math.PI*2/5;
        spr(s.x+Math.cos(a)*.55,y+Math.sin(2*a)*.14,s.z+Math.sin(a)*.55,.16,.21,11,.45,.73,1.4,.9,1);
      }
      break;}
    case 3:mobDef(3).model(model,t,ex,ez,MOB_CTX);break;
    case 4:mobDef(4).draw(model,t,ex,ez,MOB_CTX);break;
    case 5:mobDef(5).draw(model,t,ex,ez,MOB_CTX);break;
    case 7:mobDef(7).draw(model,t,ex,ez,MOB_CTX,{exhibit:true});break;
    case 8:mobDef(8).draw(model,t,ex,ez,MOB_CTX,{scale:3.8});break;
    case 9:mobDef(9).draw(model,t,ex,ez,MOB_CTX);break;
    case 10:mobDef(10).draw(model,t,ex,ez,MOB_CTX,{scale:2});break;
    case 11:{
      const box=fr(s,.24),gold=[.86,.64,.29,6],wood=[.44,.24,.14,2],inner=[.09,.025,.02,2];
      slab(box,[0,.14,0],[.36,.23,.33],wood);
      slab(box,[.02,.36,0],[.36,.055,.33],inner);
      const lid=subF(box,[-.32,.39,0],rZ(s.state===2||s.state===3?.64:.26));
      slab(lid,[.34,0,0],[.37,.07,.34],wood);
      for(const z of[-.25,.25]){
        slab(box,[.37,.18,z],[.025,.22,.027],gold,true);
        for(let i=0;i<4;i++)seg(box,[.34,.39,z*.8-i*.043],[.41,.28,z*.8-i*.043],.024,.005,[.91,.84,.71,4]);
      }
      spr(s.x,.72,s.z,.23,.13,7,1,.29,.07,.9,1);
      break;}
    case 12:{
      const shape=mobDef(0).model({...model,state:s.state===3?1:0},t,ex,ez,MOB_CTX,{scale:1.35});
      for(const [x,y,z] of shape.eyes)spr(x,y,z,.11,.11,7,.62,.49,1.2,1,1);
      break;}
  }
  const vulnerable=s.state===4;
  spr(s.x,.12,s.z,vulnerable?1.65:1.3,.29,7,color[0],color[1],color[2],vulnerable?.45:.24,1);
}
const draw=(s,t,ag,hpF,ex,ez,ctx)=>{const {BOSSES}=ctx;drawHallTrial(s,t,ex,ez,BOSSES[s.boss],ctx)};
const cue=(s,from,to,k,d,ctx)=>{const {BOSSES,researchMob,sfx,tone}=ctx;
  if(to===2)sfx(researchMob(BOSSES[s.boss].mobType).sound);
  if(to===4)tone(260,.3,'triangle',.13*k,0,-80);
};
const hallTrials=[
  [2,'wisp','The Lantern Wisp','volley',1,'#68b7ff'],
  [3,'watcher','The Blackout Watcher','gaze',4,'#b8adc6'],
  [4,'fizz','Dr. Fizz Uncorked','volley',3,'#f08b4e'],
  [5,'granny','Grandmother of the Maze','rush',5,'#a4ca84'],
  [7,'librarian','The Head Librarian','gaze',6,'#e5c68a'],
  [8,'slug','The Slug Matriarch','volley',1,'#8bdd97'],
  [9,'troll','The Hallbreaker','rush',0,'#bba16b'],
  [10,'spider','The Brood Spider','pounce',2,'#ce8bd7'],
  [11,'mimic','The False Delver','pounce',6,'#eaae71'],
  [12,'lurk','The Long Shadow','gaze',5,'#918ae1']
];
export const HALL_TRIAL_DEFS=hallTrials.map(([type,id,name,mode,bi,col])=>{
  const hint={volley:'Dodge the volley, then strike during the pause',rush:'Sidestep the charge, then close in',
    pounce:'Move as it winds up its leap, then counter',gaze:'Keep it in torchlight to expose it'}[mode];
  return {id:id+'Trial',name,title:'Mob Archive trial',arena:'The '+(id==='fizz'?'Fizz':id==='lurk'?'Wrong Shadow':id[0].toUpperCase()+id.slice(1))+' Trial',
    research:true,mobType:type,mode,bi,col,hp:mode==='rush'?38:32,armor:.65,rad:.55,gems:24,
    hint,intro:'Your fieldwork led you here. Now face what waits in the hall.',taunt:'The trial begins.',
    tick,draw,cue};
});
