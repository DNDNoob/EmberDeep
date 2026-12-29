// What the slate beside a barber's glass offers (docs/aritor.md "Barbers and the fitting mirror"): the crawler's own face in the glass
// (the mirror's Lifelike sliders, ../../face-tab.js, hair first), every change a try-on that only the glass shows, one flat price to keep it
// (a small one for hair, beard and brows, a larger one where the face itself changed) and nothing where nothing changed. Walking away puts
// it back. People, sex, name and story are not changed here. A mode of a fitting mirror (fitting.js); node drives it with stand-ins.
//   priceOf(from,to) -> setil          (two face codes)
//   barberMode(host) -> the mode        host: {self(), purse(), pay(n)->bool, commit(self), snd, say}
import {createFaceTab} from '../../face-tab.js';
import {readFace,faceCode,faceField,FACE_FIELDS} from '../../player-face.js';
import {defaultLook,offers,cleanLook,DYES} from './look.js';
import {cleanSelf} from './self.js';
import {createPen,INK,SOFT,GOLD,DARK,ROW,KEY} from './panel.js';
import {coinWords} from '../trade/coins.js';

export const PRICE={hair:3,face:8};
export const HAIR_KEYS=['hair','hairColor','beard','brows'];
export const SLATE_SIZE=[500,660];
export const SHORT='You have not enough coin.';
export const LINES=['There. Better than you came in.','Hold still... done. Look at that.','That suits you. Do not let anybody tell you different.',
  'A fine choice. I would have done it myself.','Off with the old. Mind the clippings on your way out.'];
export const PAGES=[
  ['Hair and skin',['hair','hairColor','beard','brows','skin','freckles','ears']],
  ['Face',['start','masculine','age','build','faceLength','jaw','chin','cheekbones']],
  ['Eyes',['eyeColor','eyeSize','eyeSpacing','eyeTilt','brow','browRidge','cheeks']],
  ['Nose and mouth',['noseWidth','noseLength','noseBridge','noseTip','mouthWidth','lips']],
].map(([title,keys])=>({title,fields:keys.map(k=>faceField[k])}));

export function priceOf(from,to){
  const a=readFace(from),b=readFace(to);let hair=false;
  for(const f of FACE_FIELDS){
    if(faceCode({...a,[f.key]:b[f.key]})===faceCode(a))continue;
    if(!HAIR_KEYS.includes(f.key))return PRICE.face;hair=true;
  }
  return hair?PRICE.hair:0;
}

export const barberMode=host=>({id:'barber',glass:'face',title:'the glass',open:ctx=>createBarber(host,ctx)});

// ctx: {renderer, glass (a group at the middle of the glass, its local -z out of the wall), size:{w,h}, changed()}
export function createBarber(host,{renderer,glass,size,changed=()=>{}}){
  const pen=createPen();
  let saved=null,trial=null,note='',said=0,dead=false;
  const self=()=>host.self(),made=()=>!!self()?.made;
  const codeOf=s=>cleanLook(s?.look,s?.people,s?.sex).face;
  // what is saved is read afresh: a try-on stands until it is paid for or put back
  function sync(){const s=self();if(!s)return;const c=codeOf(s);if(c!==saved){saved=c;trial=c}}
  sync();
  const touched=()=>{note='';changed()};
  const tab=createFaceTab(glass,{x:0,y:0,z:0,width:size.w,height:size.h},{renderer,picture:[560,Math.round(560*size.h/size.w)],view:{fov:13.4,at:0.263},pages:PAGES,
    getFace:()=>readFace(trial||codeOf(self())),saveFace:f=>{trial=cleanLook({...self().look,face:faceCode(f)},self().people,self().sex).face;touched()},
    clothes:()=>DYES[cleanLook(self()?.look,self()?.people).cloth].color,jacket:{field:{key:'jacket',label:'',choices:[]},get:()=>0,set(){},worn:()=>false},
    title:'BARBER\'S GLASS',note:'Only the glass shows this yet',offers:key=>offers(self()?.sex,key),
    random:()=>readFace(defaultLook(self().people,Math.floor(Math.random()*1e6),self().sex).face),fresh:()=>readFace(saved)},n=>host.snd(n));
  tab.onChange(changed);
  const price=()=>saved&&trial?priceOf(saved,trial):0;
  function putBack(){if(trial===saved&&!note)return;trial=saved;note='';changed()}
  function pay(){
    sync();const n=price();if(!n||!made())return false;
    const s=self(),next=cleanSelf({...JSON.parse(JSON.stringify(s)),look:{...s.look,face:trial}});
    if(!next)return false;
    if(!((host.purse()|0)>=n&&host.pay(n))){note=SHORT;host.snd('seal');changed();return false}
    host.commit(next);saved=trial=codeOf(next);note='Done. It is yours.';
    host.snd('ding');host.say?.('The barber: “'+LINES[said++%LINES.length]+'”',4);changed();return true;
  }

  function draw(ctx,hot=null){
    pen.begin(ctx,hot);const {rect,text,button,para}=pen;
    rect(0,0,...SLATE_SIZE,DARK);
    if(!made()){para('This glass shows only those the water has named. There is nothing here for you to change.',40,200,420,200,{size:24,align:'center'});return}
    ctx.save();ctx.textAlign='left';tab.draw(ctx,self().name||'',hot?.face?hot:null);ctx.restore();
    const n=price(),have=host.purse()|0;
    rect(12,512,476,2,KEY);
    text('Purse: '+coinWords(have),14,532,{size:17,align:'left',max:300,color:SOFT});
    text(n?(n===PRICE.face?'Face and hair':'Hair')+': '+n+' setil':'Nothing changed',486,532,{size:17,align:'right',max:170,color:n?GOLD:SOFT});
    if(n){
      button('pay','Pay '+n+' setil',14,550,300,56,pay,{size:24,face:'#7a5a2a'});
      button('back','Put it back',324,550,162,56,()=>{putBack();host.snd('pick')},{size:20});
    }else{
      rect(14,550,472,56,ROW);text('Try anything: looking is free',250,579,{size:19,color:SOFT,max:450});
    }
    para(note||(n?'Walk away and it is put back.':'You pay only for what you keep.'),14,614,472,44,{size:17,color:note?GOLD:INK,align:'center'});
  }
  function hit(px,py){
    if(!made())return null;
    if(py<510){const h=tab.hit(px,py);return h}
    return pen.hit(px,py);
  }
  function use(h){
    if(!h||dead||!made())return false;
    sync();if(h.face){note='';tab.use(h)}else h.act?.();changed();return true;
  }
  return {size:SLATE_SIZE,draw,hit,use,pay,
    /** Once the head's files and shaders are in (the glass may be shown). */
    prepare(){tab.load()},get ready(){return tab.ready},
    // the glass is drawn while somebody is by it
    update(dt,{on=true,near=true,side=0,hot=null}={}){sync();tab.look(hot,side,near);tab.update(dt,on)},
    // walked away: the try-on is dropped and the slate turns back to hair
    leave(){putBack();tab.turnTo(0)},
    get trying(){return trial!==saved},get price(){return price()},get trial(){return trial},get saved(){return saved},get note(){return note},get regions(){return pen.regions},tab,
    dispose(){dead=true;tab.dispose()}};
}
