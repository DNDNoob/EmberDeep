// The writing on the threshold's slab: five chapters in which a crawler says who they were before Aritor, drawn on a 500 by 660 canvas and
// pressed by aim or touch. No THREE and no page of its own (node drives it with a stand-in 2D context); threshold.js hangs it on the marble,
// takes typed answers and saves. The rules of what may be written are ./self.js.
//   createSlab({self,ask,rng,faceTab,changed,write,step,now}) -> {draw(ctx,hot), hit(px,py) -> {id,label}|null, use(hit), written(key,text),
//     page, go(page), busy, waking, cancel(), dispose()}
//   changed(): the self was altered (save it, redraw)   write({key,label,question,max,value}): ask the player to type   step(self): through
import {CULTURES,cultureOf} from './cultures.js';
import {QUESTIONS,presetsFor,setPeople,setSex,cycleAnswer,writeAnswer,writeName,ready,fillIn,surprise} from './self.js';
import {DYES,BODIES,bodiesFor} from './look.js';
import {clamp} from '../../lib/math.js';

export const SLAB_SIZE=[500,660];
export const CHAPTERS=['People','Story','Face','Clothes','Name'];
const TOP=66,NAV=596,INK='#f2e8d5',SOFT='#b9aecb',GOLD='#e2bc79',DARK='#17121f',ROW='#241d31',KEY='#43365c';
const HEADS=['Who are you?','Your story','Your face','Your clothes','Your name and the rest'];
const copy=v=>JSON.parse(JSON.stringify(v));
/** The lines a text takes at this width, with the context's current font. */
export function wrap(ctx,text,width){
  const out=[];let line='';
  for(const word of String(text??'').split(/\s+/).filter(Boolean)){
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue}
    if(line)out.push(line);line=word;
    while(ctx.measureText(line).width>width&&line.length>1){let n=line.length-1;while(n>1&&ctx.measureText(line.slice(0,n)).width>width)n--;out.push(line.slice(0,n));line=line.slice(n)}
  }
  if(line)out.push(line);return out;
}

export function createSlab({self,ask=()=>Promise.resolve(null),rng=Math.random,faceTab=null,changed=()=>{},write=()=>{},step=()=>{},now=()=>Date.now()}){
  let page=0,regions=[],busy=false,token=0,note='',waking=null,dead=false,dots=0;
  const looks={};let sexed=false;   // looks: the one shaped for each people and sex; sexed: Male or Female was pressed this visit
  const touched=()=>{changed()};
  // a telling still under way is about what was: drop it, so it cannot lie over the newer draft
  const cancel=()=>{token++;busy=false};

  // another people: their own face and figure, and the one the player shaped for the last is kept for coming back to
  const slot=(people=self.people,sex=self.sex)=>people+' '+sex;
  function people(id){
    if(id===self.people)return;
    looks[slot()]=self.look;cancel();
    setPeople(self,id);if(looks[slot()])self.look=looks[slot()];note='';touched();
  }
  function sex(s){
    sexed=true;if(s===self.sex)return;
    looks[slot()]=self.look;cancel();
    setSex(self,s,looks[slot(self.people,s)]);note='';touched();
  }
  const turn=dir=>{const i=CULTURES.findIndex(c=>c.id===self.people);people(CULTURES[(i+dir+CULTURES.length)%CULTURES.length].id)};
  function tell(){
    if(busy)return;busy=true;note='';const job=++token,draft=copy(self);   // (a name the player wrote is kept: self.own)
    touched();
    fillIn(draft,{ask,rng}).then(r=>{
      if(dead||job!==token)return;busy=false;
      for(const k of ['name','own','history','ties','secret','language','skill','by'])self[k]=r[k];
      touched();
    });
  }
  function choose(){
    const s=surprise(rng,sexed?self.sex:undefined);cancel();
    // what the player wrote themselves stays theirs
    for(const {key} of QUESTIONS){const a=self.answers?.[key];if(a&&!presetsFor(self,key).includes(a))writeAnswer(s,key,a)}
    if(self.own&&self.name)writeName(s,self.name);
    for(const k of Object.keys(self))delete self[k];Object.assign(self,s);
    page=4;tell();
  }
  function through(){
    if(busy||waking!==null||!ready(self)){note=busy?'The water is still thinking.':'The water has not told it yet.';changed();return}
    self.made=true;self.at=now();step(self);
  }
  const go=n=>{page=clamp(n,0,CHAPTERS.length-1);note='';if(page===2)faceTab?.load();changed()};

  /* ---------- drawing ---------- */
  let ctx=null,hot=null;
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  const text=(s,x,y,{size=20,color=INK,bold=false,align='center',max}={})=>{
    ctx.fillStyle=color;ctx.font=(bold?'700 ':'')+size+'px monospace';ctx.textAlign=align;ctx.textBaseline='middle';
    max?ctx.fillText(s,x,y,max):ctx.fillText(s,x,y);
  };
  const region=(id,label,x,y,w,h,act)=>{regions.push({id,label,x,y,w,h,act});return hot?.id===id};
  const button=(id,label,x,y,w,h,act,{size=20,say=label,on=false,face}={})=>{
    const lit=region(id,say,x,y,w,h,act);
    rect(x,y,w,h,lit?GOLD:on?'#6a558c':face||KEY);text(label,x+w/2,y+h/2+1,{size,bold:true,color:lit?DARK:INK,max:w-10});
  };
  const arrows=(id,y,h,fn,what)=>{button(id+'<','‹',14,y,44,h,()=>fn(-1),{size:28,say:'Previous '+what});button(id+'>','›',442,y,44,h,()=>fn(1),{size:28,say:'Next '+what})};
  // a paragraph, shrunk until it fits the room it has; returns where it ended
  function para(s,x,y,width,height,{size=18,color=INK,align='left'}={}){
    let lines,lh;
    for(;;size--){ctx.font=size+'px monospace';lines=wrap(ctx,s,width);lh=Math.round(size*1.25);if(lines.length*lh<=height||size<=11)break}
    lines.forEach((l,i)=>text(l,align==='center'?x+width/2:x,y+lh/2+i*lh,{size,color,align}));
    return y+lines.length*lh;
  }

  function peoplePage(){
    const c=cultureOf(self.people),i=CULTURES.indexOf(c);
    [['m','Male'],['f','Female']].forEach(([s,label],n)=>button('sex:'+s,label,95+n*160,106,150,42,()=>sex(s),{size:20,on:self.sex===s}));
    arrows('people',158,56,turn,'people');
    text(c.name,250,177,{size:36,bold:true,color:GOLD,max:360});text((i+1)+' of '+CULTURES.length,250,205,{size:15,color:SOFT});
    para(c.blurb,30,218,440,76,{size:20,align:'center'});
    CULTURES.forEach((q,n)=>button('p:'+q.id,q.name,14+(n%3)*160,298+Math.floor(n/3)*50,152,42,()=>people(q.id),{size:17,on:q.id===self.people}));
    para('In a hurry? The water can choose all of it, and you can change anything after.',30,498,440,40,{size:14,color:SOFT,align:'center'});
    button('choose','Choose for me',100,540,300,46,choose,{size:22});
  }
  function storyPage(){
    QUESTIONS.forEach((q,n)=>{
      const y=TOP+38+n*97,value=self.answers?.[q.key]||'';
      rect(8,y,484,93,n%2?ROW:'#1f192a');
      text(q.question||q.label,250,y+13,{size:15,color:SOFT,max:470});
      button('a:'+q.key,'',62,y+25,376,64,()=>write({key:q.key,label:q.label,question:q.question||q.label,max:q.max||120,value:''}),{say:'Write your own answer',face:'#31284a'});
      const lit=hot?.id==='a:'+q.key;ctx.font='16px monospace';
      const lines=wrap(ctx,value||'(write your own)',362),size=lines.length>3?13:16;ctx.font=size+'px monospace';
      const shown=wrap(ctx,value||'(write your own)',362);
      shown.slice(0,4).forEach((l,i)=>text(l,250,y+57+(i-(Math.min(shown.length,4)-1)/2)*(size+1),{size,color:lit?DARK:INK}));
      arrows('q:'+q.key,y+25,64,d=>{cancel();cycleAnswer(self,q.key,d);touched()},'answer');
    });
  }
  function clothesPage(){
    const L=self.look,figures=bodiesFor(self.sex),B=BODIES.find(b=>b.id===L.body)||figures[0];
    const row=(n,title,value,id,fn,extra)=>{
      const y=TOP+52+n*96;rect(8,y,484,84,n%2?ROW:'#1f192a');text(title,250,y+18,{size:16,color:SOFT});
      arrows(id,y+20,52,fn,title.toLowerCase());if(value!==null)text(value,250,y+52,{size:21,bold:true,max:370});extra?.(y);
    };
    const wear=patch=>{self.look={...self.look,...patch};touched()};
    row(0,'Figure',B.label,'body',d=>wear({body:figures[(figures.indexOf(B)+d+figures.length)%figures.length].id}));
    B.colors.forEach(([key,title],n)=>row(n+1,title,null,key,d=>wear({[key]:(self.look[key]+d+DYES.length)%DYES.length}),y=>{
      const dye=DYES[L[key]];rect(96,y+32,40,40,'#'+dye.color.toString(16).padStart(6,'0'));text(dye.name,270,y+53,{size:21,bold:true,max:280})}));
    row(B.colors.length+1,'Height',null,'height',d=>wear({height:clamp(Math.round((self.look.height+d*.1)*20)/20,0,1)}),y=>{
      const lit=region('tall','Set your height',100,y+32,300,40,px=>wear({height:clamp(Math.round((px-110)/280*20)/20,0,1)}));
      rect(110,y+48,280,8,DARK);rect(110,y+48,280*L.height,8,'#8f78b8');rect(104+280*L.height,y+38,12,28,lit?GOLD:INK);
      text('short',110,y+76,{size:12,color:SOFT,align:'left'});text('tall',390,y+76,{size:12,color:SOFT,align:'right'});
    });
  }
  function namePage(){
    const typeName=()=>write({key:'name',label:'Your name',question:'What are you called?',max:32,value:self.name||''});
    if(busy){
      text('The water is thinking'+'.'.repeat(1+dots%3),250,300,{size:24,color:GOLD});
      para('It is finding you a name, a past and somebody who knows you.',60,340,380,80,{size:17,color:SOFT,align:'center'});return;
    }
    if(!self.history){
      para('Last, the water gives you a name, a short past, a few people and one thing you do not tell.',40,150,420,130,{size:21,align:'center'});
      if(self.name)text(self.name,250,300,{size:28,bold:true,color:GOLD,max:460});
      button('tell','Let the water tell it',70,340,360,66,tell,{size:23});
      button('name',self.name?'Write a different name':'Write your own name',70,424,360,48,typeName,{size:19});
      return;
    }
    text(self.name,250,118,{size:30,bold:true,color:GOLD,max:470});
    button('name','Write a different name',120,138,260,30,typeName,{size:14});
    let y=para(self.history,20,178,460,168,{size:17});
    y+=8;
    for(const t of self.ties||[]){y=para(t.name+', '+t.who+'. '+(t.note||''),20,y,460,52,{size:14,color:SOFT})+4}
    if(self.secret){y+=4;text('Only you know:',20,y+8,{size:13,color:GOLD,align:'left'});para(self.secret,20,y+18,460,Math.max(30,526-y-18),{size:15})}
    button('tell','Tell it again',20,540,190,46,tell,{size:18});
    button('through','Step through',226,540,254,46,through,{size:22,face:'#7a5a2a'});
  }

  function draw(context,highlight=null){
    ctx=context;hot=highlight;regions=[];dots++;
    rect(0,0,...SLAB_SIZE,DARK);
    CHAPTERS.forEach((c,n)=>{
      const x=4+n*99,on=n===page,lit=region('c'+n,'Chapter: '+c,x,4,97,52,()=>go(n));
      rect(x,4,97,52,lit?GOLD:on?ROW:'#100c16');if(on)rect(x,4,97,4,GOLD);
      text(String(n+1),x+48,19,{size:13,color:lit?DARK:SOFT});text(c,x+48,40,{size:15,bold:on,color:lit?DARK:INK,max:92});
    });
    if(waking!==null){
      text('The city is still waking.',250,270,{size:23,color:GOLD,max:470});
      para('The way will open by itself in a moment. Keep looking about, if you like.',50,305,400,90,{size:17,align:'center',color:SOFT});
      rect(80,430,340,10,ROW);rect(80,430,340*clamp(waking,0,1),10,GOLD);return;
    }
    if(page!==2)text(HEADS[page],250,TOP+19,{size:21,bold:true});
    if(page===2&&faceTab){
      ctx.save();ctx.translate(0,TOP);ctx.textAlign='left';faceTab.draw(ctx,self.name||cultureOf(self.people)?.name||'',hot?.face?hot:null);ctx.restore();
    }else if(page===2)text('The glass is dark.',250,300,{size:20,color:SOFT});
    else [peoplePage,storyPage,null,clothesPage,namePage][page]();
    if(page>0)button('back','‹ Back',8,NAV,130,54,()=>go(page-1));
    if(page<CHAPTERS.length-1)button('next','Next ›',362,NAV,130,54,()=>go(page+1));
    if(note)para(note,146,NAV,208,56,{size:14,color:GOLD,align:'center'});
  }
  function hit(px,py){
    if(waking===null&&page===2&&faceTab&&py>=TOP&&py<NAV-6){const h=faceTab.hit(px,py-TOP);return h}
    for(let i=regions.length-1;i>=0;i--){const r=regions[i];if(px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h)return {id:r.id,label:r.label,act:r.act,px,py}}
    return null;
  }
  function use(h){
    if(!h||waking!==null)return false;
    if(h.face){faceTab.use(h);return true}
    h.act?.(h.px);return true;
  }
  /** What the player typed for write()'s key; '' or nothing typed changes nothing. */
  function written(key,value){
    const s=String(value??'').replace(/\s+/g,' ').trim();if(!s){note='';changed();return ''}
    const no=key==='name'?writeName(self,s):writeAnswer(self,key,s);note=no||'';if(!no)cancel();
    touched();return no||'';
  }
  return {draw,hit,use,written,go,
    get page(){return page},get busy(){return busy},get note(){return note},get regions(){return regions},
    set waking(v){waking=v},get waking(){return waking},
    cancel,dispose(){dead=true;cancel()}};
}
