// node tools/leave_ask_test.mjs  -- the "Leave the game?" window (src/leave-ask.js), in node with a pretend page: what each key,
// controller button and click answers, that Keep playing is what a mashed button means, and that game.js sends no key press or
// controller button straight to the lobby. Run by tools/room_check.mjs.
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {createLeaveAsk}=await import(pathToFileURL(resolve(root,'src/leave-ask.js')).href);
const {ACTIONS,PAD,padMatch}=await import(pathToFileURL(resolve(root,'src/input.js')).href);
const fails=[];const ok=(c,m)=>{if(!c)fails.push(m)};

// ---- a page just big enough ----
let clock=1000,keydown=null;const els={};
const doc={body:{},activeElement:null,defaultView:{performance:{now:()=>clock},addEventListener:(t,f,capture)=>{ok(t==='keydown'&&capture===true,'it listens ahead of the page');keydown=f}},getElementById:id=>els[id]};
for(const id of ['leaveAsk','leaveStay','leaveGo','leaveHint','leaveText']){
  const cls=new Set(id==='leaveAsk'?['hidden']:[]),on={};
  els[id]={id,isConnected:true,textContent:'',hidden:false,classList:{add:c=>cls.add(c),remove:c=>cls.delete(c),contains:c=>cls.has(c)},
    addEventListener:(t,f)=>{on[t]=f},click:()=>on.click?.(),focus(){doc.activeElement=this},blur(){doc.activeElement=doc.body},getClientRects:()=>[1],
    contains:e=>id==='leaveAsk'&&(e===els.leaveStay||e===els.leaveGo)};
}
doc.activeElement=doc.body;
const said=[];
const ask=createLeaveAsk(doc,{onStay:by=>said.push('stay:'+by),onLeave:by=>said.push('leave:'+by)});
const key=(code,more={})=>{const e={code,stopped:false,prevented:false,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...more};keydown(e);return e};
const pad=(b,x=0,y=0)=>ask.pad(id=>padMatch(id,i=>i===b),x,y);
const fresh=()=>{if(ask.isOpen)ask.close();said.length=0;ask.open('text');ask.pad(()=>false,0,0);clock+=1000};
const answer=(what,f,want)=>{fresh();f();ok((said.join()||'open')===want,`${what}: ${said.join()||'open'}, wanted ${want}`);ok(ask.isOpen===(want==='open'),what+': the window is '+(ask.isOpen?'still up':'gone'))};

ok(!key('Escape').stopped,'shut, it leaves every key alone');
fresh();ok(!els.leaveAsk.classList.contains('hidden')&&doc.activeElement===els.leaveStay&&els.leaveText.textContent==='text','it shows its words with Keep playing marked');
for(const code of ['KeyT','KeyW','F5','KeyE'])ok(key(code).stopped,code+' does not reach the game');
ok(!key('KeyR',{ctrlKey:true}).prevented&&!key('F5').prevented,"the browser's own shortcuts still work");
answer('Esc',()=>key('Escape'),'stay:key');
answer('Enter',()=>key('Enter'),'stay:key');
answer('Space',()=>key('Space'),'stay:key');
answer('T again',()=>key('KeyT'),'open');
answer('a held key',()=>key('Enter',{repeat:true}),'open');
for(const code of ACTIONS.leaveMove.keys)answer(code+', Enter',()=>{key(code);key('Enter')},'leave:key');
answer('right, left, Enter',()=>{key('ArrowRight');key('ArrowLeft');key('Enter')},'stay:key');
answer('Back',()=>pad(PAD.BACK),'stay:pad');
answer('B',()=>pad(PAD.B),'stay:pad');
answer('Start',()=>pad(PAD.START),'stay:pad');
answer('A',()=>pad(PAD.A),'stay:pad');
answer('X',()=>pad(PAD.X),'open');
answer('D-pad, A',()=>{pad(PAD.RIGHT);pad(PAD.A)},'leave:pad');
answer('stick, A',()=>{pad(-1,1);pad(-1,1);pad(PAD.A,1)},'leave:pad');
answer('stick twice, A',()=>{pad(-1,1);pad(-1,0);pad(-1,-1);pad(PAD.A,-1)},'stay:pad');
answer('Keep playing',()=>els.leaveStay.click(),'stay:mouse');
answer('Exit to lobby',()=>els.leaveGo.click(),'leave:mouse');
ask.close();said.length=0;ask.open('text');key('Escape');ok(ask.isOpen,'the Esc that opened it does not also shut it');
ask.pad(()=>false,1,0);ok(doc.activeElement===els.leaveStay,'a stick still pushed from walking does not move the mark');

// ---- game.js: no press goes straight to the lobby; the end of a run is the one exception, there is nothing left to lose ----
const game=readFileSync(resolve(root,'src/game.js'),'utf8').split('\n');
game.forEach((line,i)=>{
  if(/\b(ap|ph|actionPressed)\('(quitToTitle|finishArchive\w*)'/.test(line)&&/\b(toTitle|finishArchive)\(\)/.test(line)&&!line.includes("state==='dead'")&&!(line.includes('toTitle()')&&/state==='dead'/.test(game.slice(i-4,i).join())))
    fails.push(`src/game.js:${i+1} sends a press straight to the lobby: call askLeave() instead`);
});
if(fails.length){console.error(fails.map(f=>'FAIL '+f).join('\n'));process.exit(1)}
console.log('leave_ask_test: ok');
