// What the slate in a clothing shop's dressing room offers (docs/aritor.md "Dressing rooms"): the crawler full length in the tall glass, turning
// slowly, wearing whatever is tried on: a figure of their sex, the dyes of its cloth, and the extras over it (wardrobe.js, assets/aritor-wear.js).
// Only the glass shows a try-on. What is owned is worn and taken off for nothing; what is new is paid for (till.js) and is then theirs for good.
// Walking away puts back what was not paid for. A mode of a fitting mirror (fitting.js); node drives it with stand-ins.
//   dressingMode(host) -> the mode      host: {self(), purse(), pay(n)->bool, commit(self), snd, say, idle?}
import * as THREE from 'three';
import {createPicture} from './picture.js';
import {loadBody} from '../../assets/shared-person.js';
import {loadFigureHair} from '../../assets/figure-hair.js';
import {BODIES,DYES,bodiesFor,sexOf,lookOf} from './look.js';
import {extrasFor,cleanWear,wardrobeOf,billFor,wornBy,OUTFIT_PRICE,DYE_PRICE} from './wardrobe.js';
import {cleanSelf} from './self.js';
import {createPen,INK,SOFT,GOLD,DARK,ROW,KEY} from './panel.js';
import {drawTill,settle,SHORT} from './till.js';

export const SLATE_SIZE=[500,660],GLASS_PICTURE=[444,960];
export const PAGES=['Outfit','Colors','Extras'];
export const LINES=['It hangs well on you. Wear it in good health.','A good choice. That cloth will last you years.','There, now you look as if you belong here.',
  'Fine work, if I say so myself. Come back when the seasons turn.','Mind the hem on the wet steps.'];
const bodyOf=id=>BODIES.find(b=>b.id===id);
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const trialOf=self=>{const L=self.look;return {body:L.body,cloth:L.cloth,second:L.second,over:L.over,wear:cleanWear(L.wear,L.body)}};

export const dressingMode=host=>({id:'dressing',glass:'long',title:'the dressing glass',open:ctx=>createDressing(host,ctx)});

export function createDressing(host,{renderer,glass,size,changed=()=>{}}){
  const pen=createPen();
  const picture=createPicture(renderer,{size:GLASS_PICTURE,backdrop:['#2a1a14','#6c503a','#46301f','#160e0a'],floor:true,steady:true});
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(size.w,size.h),new THREE.MeshBasicMaterial({map:picture.texture}));
  plane.rotation.y=Math.PI;glass.add(plane);
  let saved='',trial=null,note='',page=0,said=0,dead=false,up=false;
  const self=()=>host.self(),made=()=>!!self()?.made;
  // what is saved is read afresh (a barber may have been at work): a try-on stands until it is paid for or put back
  function sync(){const s=self();if(!s)return;const k=JSON.stringify(s.look);if(k!==saved){saved=k;trial=trialOf(s)}}
  sync();
  const touched=()=>{note='';changed()};
  // the crawler as the glass shows them
  const shown=()=>{const s=self(),look={...s.look,body:trial.body,cloth:trial.cloth,second:trial.second,over:trial.over},wear=cleanWear(trial.wear,trial.body);
    if(wear.length)look.wear=wear;else delete look.wear;return {...s,look}};
  const dress=()=>{if(self())picture.show(shown())};

  function setOutfit(id){
    const have=wardrobeOf(self()).outfits[id];trial={...trial,body:id,...(have||{})};host.snd('pick');touched();
  }
  function dye(part,dir){trial={...trial,[part]:(trial[part]+dir+DYES.length)%DYES.length};host.snd('pick');touched()}
  function toggle(id){
    const on=cleanWear(trial.wear,trial.body),e=extrasFor(trial.body).find(x=>x.id===id);
    // one thing to a place: a hat takes the place of a hood
    const slotOf=x=>extrasFor(trial.body).find(q=>q.id===x)?.slot;
    trial={...trial,wear:cleanWear(on.includes(id)?on.filter(x=>x!==id):[...on.filter(x=>slotOf(x)!==e.slot),id],trial.body)};
    host.snd('pick');touched();
  }
  function putBack(){
    const s=self();if(!s)return;const t=trialOf(s);if(JSON.stringify(t)===JSON.stringify(trial)&&!note)return;trial=t;note='';changed();
  }
  const bill=()=>made()&&trial?billFor(self(),trial):{total:0,changed:false,outfit:0,dyes:0,items:[]};
  function pay(){
    sync();const b=bill();if(!b.changed||!made())return false;
    const next=cleanSelf(JSON.parse(JSON.stringify(wornBy(self(),trial))));if(!next)return false;
    const got=settle(host,b.total,next,b.total?'The clothier: “'+LINES[said%LINES.length]+'”':'');
    if(got!=='paid'){note=SHORT;changed();return false}
    if(b.total)said++;saved=JSON.stringify(next.look);trial=trialOf(next);note=b.total?'Done. It is yours.':'Done.';changed();return true;
  }

  function draw(ctx,hot=null){
    pen.begin(ctx,hot);const {rect,text,region,button,para}=pen;
    rect(0,0,...SLATE_SIZE,DARK);
    if(!made()){para('This glass shows only those the water has named. There is nothing here for you to try on.',40,200,420,200,{size:24,align:'center'});return}
    const W=wardrobeOf(self());
    text('DRESSING ROOM',14,24,{size:25,bold:true,color:GOLD,align:'left'});
    text(self().name||'',14,48,{size:17,color:SOFT,align:'left',max:230});
    text('Turn',372,35,{size:18,color:SOFT});
    const turn=(id,label,x,dir,say)=>button(id,label,x,12,52,46,()=>{picture.nudge(dir);host.snd('pick')},{size:30,say});
    turn('turn<','‹',282,-1,'Turn left');turn('turn>','›',434,1,'Turn right');
    PAGES.forEach((t,i)=>button('tab'+i,t,14+i*160,66,152,40,()=>{page=i;host.snd('pick');changed()},{size:21,on:page===i,say:t}));
    // a row one presses: its name, and what it costs or that it is theirs
    const row=(id,say,y,h,name,tag,on,act,under)=>{
      const lit=region(id,say,14,y,472,h,act);
      rect(14,y,472,h,lit?GOLD:on?'#5a4578':ROW);if(on)rect(14,y,7,h,GOLD);
      const ink=lit?DARK:INK,mine=tag==='yours';
      text(name,34,y+(under?h*0.36:h/2+1),{size:22,bold:true,color:ink,align:'left',max:290});
      if(under)text(under,34,y+h*0.72,{size:16,color:lit?DARK:SOFT,align:'left',max:330});
      text(tag,474,y+h/2+1,{size:19,bold:!mine,color:lit?DARK:mine?SOFT:GOLD,align:'right',max:120});
    };
    if(page===0){
      bodiesFor(sexOf(trial.body)).forEach((b,i)=>row('outfit:'+b.id,'Try the '+b.label.toLowerCase(),120+i*92,84,b.label,W.outfits[b.id]?'yours':OUTFIT_PRICE[b.id]+' setil',trial.body===b.id,()=>setOutfit(b.id),
        b.colors.map(([k])=>DYES[(W.outfits[b.id]||trial)[k]].name).join(', ')));
      para('A new one is sold in whatever colors you choose.',14,412,472,44,{size:17,color:SOFT,align:'center'});
    }else if(page===1){
      const have=W.outfits[trial.body];
      bodyOf(trial.body).colors.forEach(([k,label],i)=>{
        const y=122+i*96,d=DYES[trial[k]],extra=!!have&&trial[k]!==have[k];
        text(label,14,y+10,{size:19,color:SOFT,align:'left'});
        text(!have?'with the outfit':extra?DYE_PRICE+' setil':'yours',486,y+10,{size:17,color:extra?GOLD:SOFT,align:'right'});
        rect(64,y+26,372,48,ROW);rect(74,y+34,32,32,hex(d.color));text(d.name,266,y+51,{size:21,max:300});
        button('dye<'+k,'‹',14,y+26,46,48,()=>dye(k,-1),{size:28,say:'Previous '+label+' color'});
        button('dye>'+k,'›',440,y+26,46,48,()=>dye(k,1),{size:28,say:'Next '+label+' color'});
      });
      para(have?'Each part dyed a new color is '+DYE_PRICE+' setil.':'A new outfit comes in these colors.',14,420,472,40,{size:17,color:SOFT,align:'center'});
    }else{
      const list=extrasFor(trial.body),on=cleanWear(trial.wear,trial.body),h=Math.min(42,Math.floor(382/list.length)-2);
      list.forEach((e,i)=>row('item:'+e.id,(on.includes(e.id)?'Take off the ':'Try the ')+e.name.toLowerCase(),118+i*(h+2),h,e.name,W.items.includes(e.id)?'yours':e.price+' setil',on.includes(e.id),()=>toggle(e.id)));
    }
    const b=bill();
    drawTill(pen,{have:host.purse()|0,n:b.total,changed:b.changed,label:'Comes to',pay,back:()=>{putBack();host.snd('pick')},note,idle:'What is yours costs nothing to wear.'});
  }

  // the figure's files first, then, in idle moments, their other figures and things, so that a pick shows at once
  const idle=host.idle||(globalThis.requestIdleCallback?fn=>globalThis.requestIdleCallback(fn,{timeout:600}):fn=>setTimeout(fn,60));
  async function prepare(){
    const s=self();if(!s?.made){up=true;return}
    const L=lookOf(s);
    if(L.hairStyle)await loadFigureHair(L.hairStyle).catch(()=>{});
    await loadBody('aritor-'+L.body);if(dead)return;
    dress();await picture.compile().catch(e=>console.warn('A dressing glass was not compiled ahead:',e?.message||e));up=true;changed();
    const mine=trialOf(s).body,sets=[['cloak','hat','scarf','jewels','satchel','underrobe'],['hood'],['cap'],['headscarf']];
    const jobs=[mine,...bodiesFor(sexOf(mine)).map(b=>b.id).filter(id=>id!==mine)].flatMap(body=>sets.map(wear=>({...s,look:{...s.look,body,wear}})));
    const step=()=>{const j=jobs.shift();if(j&&!dead)picture.warm(j).catch(()=>{}).then(()=>idle(step))};idle(step);
  }

  return {size:SLATE_SIZE,draw,pay,prepare,
    hit:(px,py)=>made()?pen.hit(px,py):null,
    use(h){if(!h||dead||!made())return false;sync();h.act?.();changed();return true},
    get ready(){return up},
    update(dt,{on=true,near=true}={}){sync();if(up&&near)dress();picture.turn(dt,on&&near)},
    // walked away: the try-on is dropped and the slate turns back to the outfits
    leave(){putBack();page=0},
    get trying(){return bill().changed},get price(){return bill().total},get trial(){return trial},get note(){return note},get page(){return page},get regions(){return pen.regions},picture,
    dispose(){dead=true;plane.removeFromParent();plane.geometry.dispose();plane.material.dispose();picture.dispose({keepBodies:true})}};
}
