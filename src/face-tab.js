// The mirror's Lifelike tab: pages of sliders for a realistic face on the control screen, and that face in the glass. bunk-vanity.js owns the
// mirror and its Classic page; this file draws and reads only its own page, in the same 500 by 590 screen, and keeps its own save
// (src/player-face.js), so today's look is never touched. Nothing is downloaded until the tab is looked at or was the player's choice before.
import * as THREE from 'three';
import {clamp,mix} from './lib/math.js';
import {FACE_PAGES,STOPS,defaultFace,faceCode,randomFace,HAIR_STYLES,BEARDS} from './player-face.js';
import {canLoadLifelike,loadLifelikeHead,loadLifelikeHair} from './assets/lifelike-head.js';
import {createStudio} from './face-studio.js';

const TOP=80,ROW=45,LEFT=190,RIGHT=469,BAR=[219,440],PAGE=449,STEP=5/STOPS;
const buttons=[['random','Surprise me',262,112],['reset','Start over',382,106]];
// turn the head to show what is being changed
const VIEW={chin:.72,browRidge:.72,noseBridge:.8,noseTip:.8,noseLength:.55,hair:.45,cheekbones:.4,jaw:.25,beard:.35};
const PICTURE=[912,800];

// getFace/saveFace: the player's face (src/player-face.js). clothes(): the color of what they wear. jacket: the jacket color setting.
// Another screen (Aritor's threshold) may give its own title, note line, "Surprise me" face (random) and "Start over" face (fresh), and the size
// of the picture and how it is framed (view, see face-studio.js) for a glass of another shape, and limit what a field offers: offers(key)
// gives the allowed choice indexes, false to leave the row out, or nothing for everything. pages: its own pages in place of FACE_PAGES
// (Aritor's barbers open on hair).
export function createFaceTab(group,{x,y,z,width,height},{renderer,getFace,saveFace,clothes,jacket,title:heading='LIFELIKE',note='Friends still see your Classic look',random=randomFace,fresh=defaultFace,picture=PICTURE,view=null,offers=()=>null,pages=FACE_PAGES},sfx){
  const mirror=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({color:0xffffff}));
  mirror.name='Lifelike reflection';mirror.position.set(x,y,z);mirror.rotation.y=Math.PI;mirror.visible=false;group.add(mirror);
  let gone=false,page=0,state='idle',studio=null,shown='',cloth=-1,time=0,turn=0,wantTurn=0,side=0,near=false,wait=0,changed=()=>{};
  const face=()=>getFace();
  // the jacket keeps its own setting, shared with the Classic page: jacket is {field,get,set,worn}
  const rows=()=>{const fields=pages[page].fields.filter(f=>offers(f.key)!==false);return page===pages.length-1&&jacket.worn()?[...fields,jacket.field]:fields};

  function load(){
    if(state!=='idle'&&state!=='failed')return;
    if(!canLoadLifelike()||!renderer){state='failed';changed();return}
    state='loading';changed();
    loadLifelikeHead().then(async()=>{
      if(gone)return;const f=face();await Promise.all([HAIR_STYLES[f.hair].mesh,BEARDS[f.beard].mesh].filter(Boolean).map(loadLifelikeHair));
      if(gone)return;studio=createStudio(renderer,...picture);if(view)studio.view(view);studio.setFace(face());shown=faceCode(face());
      await studio.prepare();if(gone)return;
      mirror.material.map=studio.texture;mirror.material.needsUpdate=true;state='ready';changed();
      // the other hairstyles arrive quietly, one at a time
      const rest=[...HAIR_STYLES,...BEARDS].map(s=>s.mesh).filter(Boolean),idle=globalThis.requestIdleCallback||(fn=>setTimeout(fn,200));
      const next=()=>{const name=rest.shift();if(name)loadLifelikeHair(name).catch(()=>{}).then(()=>idle(next))};idle(next);
    }).catch(e=>{console.warn('The lifelike mirror did not load:',e?.message||e);state='failed';changed()});
  }
  function set(next){saveFace(next);sfx('pick');changed()}

  function draw(ctx,name,hot){
    const button=(x0,y0,w,h,text,on,size=19)=>{ctx.fillStyle=on?'#e2bc79':'#3b5654';ctx.fillRect(x0,y0,w,h);ctx.fillStyle=on?'#192627':'#f6e4bf';ctx.font=`700 ${size}px monospace`;ctx.textAlign='center';ctx.fillText(text,x0+w/2,y0+h/2+1,w-10);ctx.textAlign='left'};
    ctx.fillStyle='#233538';ctx.fillRect(0,0,500,72);ctx.textBaseline='middle';
    ctx.fillStyle='#f6e4bf';ctx.font='700 25px monospace';ctx.fillText(heading,19,24);ctx.font='19px monospace';ctx.fillStyle='#adc9c3';ctx.fillText(name,20,52,230);
    if(state!=='ready'){
      ctx.textAlign='center';ctx.fillStyle='#c9d9d3';ctx.font='21px monospace';
      const lines=state==='failed'?['The mirror could not fetch','its lifelike glass.','Press here to try again.']:['Polishing the glass...'];
      lines.forEach((l,i)=>ctx.fillText(l,250,235+i*34));ctx.textAlign='left';ctx.textBaseline='alphabetic';return;
    }
    for(const [id,text,x0,w] of buttons)button(x0,16,w,40,text,hot?.id===id,16);
    const f=face(),{title}=pages[page],fields=rows();
    fields.forEach((field,i)=>{
      const y0=TOP+i*ROW,mid=y0+21,value=field===jacket.field?jacket.get():f[field.key],on=d=>hot?.field===field&&hot.direction===d;
      ctx.fillStyle=i%2?'#1b2b2d':'#223335';ctx.fillRect(12,y0,476,ROW-3);
      ctx.fillStyle='#c9d9d3';ctx.font='18px monospace';ctx.fillText(field.label,20,mid,148);
      button(LEFT-16,y0+4,32,34,'‹',on(-1),21);button(RIGHT-16,y0+4,32,34,'›',on(1),21);
      if(field.slider){
        const [a,b]=BAR,knob=mix(a,b,value),from=field.oneWay||!field.shape?a:(a+b)/2,bar=hot?.field===field&&hot.id==='slide';
        ctx.fillStyle='#0f1b1d';ctx.fillRect(a,mid-9,b-a,8);ctx.fillStyle='#7fa39a';ctx.fillRect(Math.min(from,knob),mid-9,Math.abs(knob-from),8);
        ctx.fillStyle=bar?'#e2bc79':'#f6e4bf';ctx.fillRect(knob-6,mid-15,12,20);
        ctx.fillStyle='#8fa9a3';ctx.font='13px monospace';ctx.fillText(field.ends[0],a,mid+13);ctx.textAlign='right';ctx.fillText(field.ends[1],b,mid+13);ctx.textAlign='left';
      }else{
        ctx.fillStyle='#fff0cd';ctx.font='700 18px monospace';ctx.textAlign='center';ctx.fillText(field.choices[value],(BAR[0]+BAR[1])/2,mid,BAR[1]-BAR[0]);ctx.textAlign='left';
      }
    });
    ctx.fillStyle='#233538';ctx.fillRect(12,PAGE,476,58);ctx.textAlign='center';
    ctx.fillStyle='#f6e4bf';ctx.font='700 20px monospace';ctx.fillText(`${title}  ${page+1} / ${pages.length}`,250,PAGE+20);
    ctx.fillStyle='#8fa9a3';ctx.font='14px monospace';ctx.fillText(note,250,PAGE+44);ctx.textAlign='left';
    button(25,PAGE+8,44,42,'‹',hot?.page===-1,21);button(431,PAGE+8,44,42,'›',hot?.page===1,21);
    ctx.textBaseline='alphabetic';
  }
  // what a point on the page does: {face:true, id, label, ...}
  function hit(px,py){
    if(state!=='ready')return state==='failed'&&py>120&&py<440?{face:true,id:'retry',label:'Try again'}:null;
    const b=buttons.find(([,,x0,w])=>px>=x0&&px<=x0+w&&py>=10&&py<=62);
    if(b)return {face:true,id:b[0],label:b[0]==='random'?'Surprise me with a new face':'Start this face over'};
    if(py>=PAGE&&py<PAGE+58){const d=px<80?-1:px>420?1:0;return d?{face:true,id:'page',page:d,label:'Change appearance page'}:null}
    const field=rows()[Math.floor((py-TOP)/ROW)];
    if(!field||py<TOP)return null;
    const direction=Math.abs(px-LEFT)<=20?-1:Math.abs(px-RIGHT)<=20?1:0;
    if(direction)return {face:true,id:'step',field,direction,label:field.label+' · '+(field.slider?field.ends[direction<0?0:1]:direction<0?'Previous':'Next')};
    if(field.slider&&px>=BAR[0]-8&&px<=BAR[1]+8)return {face:true,id:'slide',field,value:clamp((px-BAR[0])/(BAR[1]-BAR[0]),0,1),label:'Set '+field.label.toLowerCase()};
    return null;
  }
  function use(h){
    const f=face();
    if(h.id==='retry'){load();sfx('pick')}
    else if(h.id==='page'){page=(page+h.page+pages.length)%pages.length;sfx('pick');changed()}
    else if(h.id==='random')set(random());
    else if(h.id==='reset')set(fresh());
    else if(h.id==='slide')set({...f,[h.field.key]:Math.round(h.value*STOPS)/STOPS});
    else if(h.id==='step'){
      const {field,direction}=h,v=f[field.key];
      if(field===jacket.field){jacket.set((jacket.get()+direction+field.choices.length)%field.choices.length);sfx('pick');changed();return}
      if(field.slider){set({...f,[field.key]:Math.round(clamp(v+direction*STEP,0,1)*STOPS)/STOPS});return}
      const list=offers(field.key)||field.choices.map((c,i)=>i),at=list.indexOf(v);
      set({...f,[field.key]:list[at<0?(direction>0?0:list.length-1):(at+direction+list.length)%list.length]});
    }
  }
  return {
    load,draw,hit,use,
    reset(){saveFace(defaultFace())},
    onChange(fn){changed=fn},
    turnTo(n){if(page!==n&&pages[n]){page=n;changed()}},
    look(hot,playerSide,close){if(hot?.field)wantTurn=VIEW[hot.field.key]||0;else if(!hot)wantTurn=0;side=playerSide;near=close},
    /** Draws the reflection; on is whether the Lifelike tab is the open one. */
    update(dt,on){
      mirror.visible=on&&state==='ready';
      if(!mirror.visible||!near)return;
      time+=dt;wait-=dt;
      // the reflection turns with where the player stands, and sways a little
      const goal=clamp(-side*.42,-.5,.5)*(wantTurn?.3:1)+wantTurn+Math.sin(time*.31)*.05;
      turn+=(goal-turn)*Math.min(1,dt*4.5);
      if(wait>0)return;wait=1/40;
      const code=faceCode(face()),c=clothes();
      if(code!==shown){shown=code;studio.setFace(face())}
      if(c!==cloth){cloth=c;studio.setCloth(c)}
      studio.render(time,{turn});
    },
    mesh:mirror,
    /** Gives back the picture, the head in the studio and the glass. (The head's files stay, for next time.) */
    dispose(){
      gone=true;group.remove(mirror);mirror.geometry.dispose();mirror.material.dispose();if(!studio)return;
      studio.scene.traverse(q=>{q.geometry?.dispose();for(const m of [].concat(q.material||[]))m.dispose();q.shadow?.dispose?.()});studio.scene.background?.dispose?.();studio.dispose();studio=null;
    },
    get state(){return state},get page(){return page},get ready(){return state==='ready'}
  };
}
