// The reply list beside somebody in Aritor (docs/aritor.md "Talking"): what the player can say to them while still walking and looking about.
// The state and the picking are here, the picture src/talk-list.js; what a row does is society.js's. No THREE and no page, so node can live it.
//   createReplies({suggest(id,line) -> [sentence], topics(id) -> [{key,label}], say(sentence), type(text), topic(key,label), speakRow() -> {label,off}|null,
//     listen(), closed()}) -> {id, person, typing,
//     open(person,{o,name,sub,line}), close(), take(id,line,you,sub) -> true when the panel shows that line, you(words), thinking(id),
//     choices(id,list), menu(rows) (the topics of a list within the list, with a way back; [] goes back), move(d), choose(i), pick(), key(e) -> used, draw(room,prefix) -> drawn, rows(), html(hint)}
import {mergeChoices,cleanWords,WORDS_MAX} from '../../conversation.js';
import {talkListHtml,createTypingHud} from '../../talk-list.js';
import {actionPressed,actionIndex,controlLabel} from '../../input.js';

const INPUT='ariSay';

export function createReplies({suggest,topics,say,type,topic,speakRow=()=>null,listen=()=>{},closed=()=>{}}){
  let S=null,hud=null,room=null,focus=false;
  const rows=()=>{
    if(!S)return [];
    if(S.menu)return [...S.menu.map(t=>({kind:'topic',...t})),{kind:'back',label:'Never mind'}];
    const sp=speakRow();
    return [...S.replies.map(label=>({kind:'reply',label,wide:true})),...S.topics.map(t=>({kind:'topic',...t})),
      ...(sp?[{kind:'speak',label:sp.label,dim:sp.off}]:[]),{kind:'type',label:'Say something…'},{kind:'bye',label:'Goodbye'}];
  };
  // a new line: new replies and topics; a selection resting on a topic or a button stays on it
  function refresh(){
    const was=S.replies.length&&!S.menu?rows()[S.sel]:null;
    S.menu=null;S.replies=suggest(S.id,S.line);S.topics=topics(S.id);S.moved=false;
    if(was&&was.kind!=='reply'){const at=rows().findIndex(r=>r.kind===was.kind&&r.key===was.key);if(at>=0)S.sel=at}
    S.sel=Math.min(S.sel,rows().length-1);
  }
  function close(){
    if(!S)return;
    S=null;focus=false;closed();
  }
  function choose(i){
    const row=rows()[i];if(!row)return false;
    S.sel=i;
    if(row.kind==='reply'){S.typing=false;say(row.label)}
    else if(row.kind==='topic'){S.typing=false;topic(row.key,row.label)}
    else if(row.kind==='back')api.menu([]);
    else if(row.kind==='speak')listen();
    else if(row.kind==='type'){S.typing=true;focus=true}
    else close();
    return true;
  }
  function send(text){
    const words=cleanWords(text);
    if(!S)return;
    if(words)type(words);else S.typing=false;
  }
  const api={
    get id(){return S?.id??''},
    get person(){return S?.o??null},
    get typing(){return !!S?.typing},
    get name(){return S?.name??''},
    get sub(){return S?.sub??''},
    get line(){return S?.line??''},
    get sel(){return S?S.sel:-1},
    open(id,{o,name,sub='',line=''}){
      S={id,o,name,sub,line,you:'',thinking:false,sel:0,moved:false,typing:false,replies:[],topics:[],menu:null};refresh();
    },
    close,
    take(id,line,you='',sub){
      if(S?.id!==id)return false;
      S.line=line;S.you=you||'';S.thinking=false;if(sub!==undefined)S.sub=sub;
      refresh();return true;
    },
    you(words){if(S){S.you=words;S.line='';S.sub=''}},
    thinking(id){if(S)S.thinking=S.id===id},
    choices(id,list){
      if(S?.id!==id)return;
      if(S.menu)return;
      S.replies=mergeChoices(S.replies,list,{keep:S.moved&&S.sel<S.replies.length?S.sel:-1});
    },
    menu(list){if(!S)return;S.menu=list.length?list:null;S.typing=false;S.sel=0;S.moved=false},
    get inMenu(){return !!S?.menu},
    move(d){if(!S||S.typing)return;const n=rows().length;S.sel=(S.sel+d+n)%n;S.moved=true},
    choose,
    pick(){return !!S&&!S.typing&&choose(S.sel)},
    // number keys pick; T goes to the text box; Q shuts it
    key(e){
      if(!S)return false;
      if(actionPressed('replyClose',e,'room')){close();return true}
      const i=actionIndex('replyChoose',e,'room');
      if(i>=0)return choose(i)||true;
      if(actionPressed('replyType',e,'room')){S.typing=true;focus=true;return true}
      return false;
    },
    rows,
    html(hint=''){
      return S?talkListHtml({name:S.name,sub:S.sub,you:S.you,line:S.line,thinking:S.thinking,rows:rows(),sel:S.sel,
        typing:S.typing?{id:INPUT,max:WORDS_MAX}:null,hint}):'';
    },
    // on the room's HUD under prefix; false when the list is shut and the room draws its own
    draw(o,prefix=''){
      if(!S){hud?.reset();return false}
      if(room!==o){room=o;hud=createTypingHud(o,{id:INPUT,onSend:send,onLeave:()=>{if(S)S.typing=false}})}
      const device=o.inputDevice?.(),label=a=>o.control?.(a)||controlLabel(a,device);
      const hint=device==='touch'?'Tap a choice · walk away to leave':device==='controller'?label('navUp')+' / '+label('navDown')+' · '+label('press')+' pick · '+label('back')+' close':
        '1-9 or '+label('navUp')+'/'+label('navDown')+' + '+label('press')+' pick · '+controlLabel('replyType','keyboard')+' type · '+controlLabel('replyClose','keyboard')+' close';
      const f=focus;focus=false;
      hud.flush(prefix+api.html(hint),f);
      return true;
    },
  };
  return api;
}
