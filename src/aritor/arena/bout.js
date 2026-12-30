// A sparring bout in the Tega School's ring (docs/aritor.md "The Tega School"): the desert market's turn-based rules (src/bazaar-rules.js) with a wooden
// sword, on the small list one talks with (src/talk-list.js), so the player still walks and looks about. The crawler's sheet is only copied for it:
// training costs nothing and counts for nothing but a place in the yard (school-script.js LADDER).
//   createBout({c,foe,rng,onLine(kind,line),onOver(how)}) -> {B,on,sel,busy,rows(),move(d),choose(i),pick(),key(e),update(dt),html(hint),draw(o,prefix),line,close()}
//     onLine: what has just happened, for the two of them to play: 'mine'|'missed'|'tell'|'hit'|'dodged'|'down'|'fell'|'say'
//     onOver: 'won' | 'lost' | 'yielded'. No THREE; no page unless one is there
import {startBout,boutAction,jobOf,maxHp} from '../../bazaar-rules.js';
import {talkListHtml,createTypingHud} from '../../talk-list.js';
import {actionPressed,actionIndex,controlLabel} from '../../input.js';

const PAUSE={mine:1.15,missed:1.05,tell:0.75,hit:1.1,dodged:1.0,down:1.2,fell:1.2,say:0.7};
export function createBout({c:sheet,foe,rng=Math.random,onLine=()=>{},onOver=()=>{}}){
  const c=structuredClone(sheet);c.pack=[];
  let on=true,sel=0,read=0,wait=0,line='',over=false,hud=null,room=null,hpShown=[maxHp(c),foe.hp];const queue=[];
  const B=startBout(c,rng,{foe,ask:true}),F=B.foe,me=()=>B.you;
  const kindOf=l=>/^You roll \d+.*and hit/.test(l)?'mine':/^You roll \d+.*and miss/.test(l)?'missed':/to dodge against.*slip the blow/.test(l)?'dodged':/to hit\. Dodge, or take it/.test(l)?'tell':
    l.startsWith(F.name)&&/hits you|crushing blow/.test(l)?'hit':l.startsWith(F.name)&&/swings and misses/.test(l)?'dodged':/goes down\.$/.test(l)?'down':/^You go down/.test(l)?'fell':'say';
  const words=l=>l.replace(/^Initiative: you/,'You roll').replace('The crowd boos, kindly.','That is enough for today.').replace(' in the sand','').replace(F.name+' goes down.',F.name+' sits down in the dirt.').replace('You win.','The bout is yours.');
  const take=()=>{for(;read<B.log.length;read++)queue.push({l:B.log[read],hp:[me().hp,F.hp]})};take();
  const special=()=>jobOf(c.job).special;
  const rows=()=>{if(!on||over)return [];if(queue.length||wait>0)return [{k:null,label:'…',dim:true}];
    if(B.turn==='react')return [{k:'react:dodge',label:'Dodge it'},{k:'react:take',label:'Take it on the arm'}];
    return [{k:'attack',label:'Strike'},...(B.special?[{k:'special',label:special().name}]:[]),{k:'dodge',label:'Keep your guard up'},{k:'yield',label:'Give best'}]};
  const api={
    B,c,get on(){return on},get sel(){return sel},get id(){return on?foe.id:''},get busy(){return queue.length>0||wait>0},get line(){return line},rows,
    move(d){const n=rows().length;if(n)sel=(sel+d+n)%n},
    choose(i){const r=rows()[i];if(!r?.k)return false;sel=0;boutAction(B,c,r.k,rng);take();return true},
    pick(){return api.choose(Math.min(sel,rows().length-1))},
    key(e){if(!on)return false;const i=actionIndex('replyChoose',e,'room');if(i>=0){api.choose(i);return true}if(actionPressed('replyClose',e,'room')){if(!api.busy&&!over){boutAction(B,c,'yield',rng);take()}return true}return false},
    // what was rolled is told a line at a time, each with its blow
    update(dt){
      if(!on)return;if((wait-=dt)>0)return;wait=0;
      if(queue.length){const {l}=queue.shift(),k=kindOf(l);line=words(l);wait=PAUSE[k]??0.7;hpShown=k==='tell'?hpShown:k==='mine'||k==='down'?[hpShown[0],F.hp]:[me().hp,F.hp];onLine(k,line);return}
      if(B.over&&!over){over=true;wait=0.4;return}
      if(over){on=false;hud?.reset();onOver(B.over)}
    },
    close(){if(on){on=false;hud?.reset()}},
    html(hint=''){const h=(v,m)=>'<i class="ari-life"><u style="width:'+Math.round(Math.max(0,v)/m*100)+'%"></u></i>';
      return talkListHtml({name:'You '+hpShown[0]+' of '+me().max+' · '+F.name+' '+hpShown[1]+' of '+F.max,line,rows:rows(),sel:Math.min(sel,Math.max(0,rows().length-1)),hint}).replace('<div class="tl-rows">','<div class="ari-spar">'+h(hpShown[0],me().max)+h(hpShown[1],F.max)+'</div><div class="tl-rows">')},
    draw(o,prefix=''){if(!on){hud?.reset();return false}if(room!==o){room=o;hud=createTypingHud(o,{id:'ariSpar',onSend(){},onLeave(){}})}const device=o.inputDevice?.(),label=a=>o.control?.(a)||controlLabel(a,device);
      hud.flush(prefix+api.html(device==='touch'?'Tap a choice':label('navUp')+' / '+label('navDown')+' · '+label('press')+' pick'));return true},
  };
  return api;
}
