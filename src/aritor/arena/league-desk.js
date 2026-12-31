// The money of the league (docs/aritor.md "The league"): the official window at the gates, a lord in the lounge who takes wagers and throws dice, the man a
// crawler keeps, and what all of it comes to when a round is over. It keeps the crawler's own book in the arena's save (rec.league). No page, no THREE.
//   createDesk({book,keep,purse,menu,say,snd,now,law,rng}) -> {window(at), lord(at), settle(n), look(n) how the season stands for them, name(me)}
//     book: rec.league, or a fresh one (freshBook); now(): {n: rounds over, open: may one still bet on the next, signed: on the roll for it}; law(): somebody has seen it
import {SCHOOLS,FORMS,STAKES,BACKING,fixture,legOf,seasonOf,season,ranked,roster,rateOn,rateMan,worthOf,backingCost,backingPays,placeOf,ROUNDS} from './league.js';
import {CLERK,SPONSOR,LORD,CAUGHT} from './league-lines.js';
import {coinWords} from '../trade/coins.js';

export const LORD_RATE=1.3,LORD_STAKES=[8,32,64,128],DICE=8,SEEN={wager:0.16,dice:0.05},SLIPS=3;
export const freshBook=b=>({v:1,res:{},mine:{},slips:[],back:null,owed:0,lord:0,upto:0,titles:[],...(b&&typeof b==='object'&&b.v===1?structuredClone(b):{})});
const cap=s=>s[0].toUpperCase()+s.slice(1),plain=i=>SCHOOLS[i].name;
export function createDesk({book:B,keep=()=>{},purse=()=>null,menu,say=()=>{},snd=()=>{},now,law=()=>{},rng=Math.random}){
  const steel=()=>B.back?.k==='steel'?[{id:B.back.id,from:B.back.from}]:[],o=()=>({results:B.res,mine:B.mine,steel:steel()});
  const pay=n=>!!purse()?.pay(n),earn=n=>{purse()?.earn(n);snd('aritorCoin')};
  const back=go=>({label:'Something else',go}),bye={label:'That is all',go:()=>menu.close()};
  const what=(on,id)=>on==='s'?plain(id):roster(seasonOf(now().n)).find(m=>m.id===id)?.name||'';
  const mine=where=>B.slips.filter(s=>s.r===now().n&&s.where===where);

  /* ---------- a wager, at the window or with the lord ---------- */
  function stakes(where,on,id,home){
    const N=now(),lord=where==='lounge',rate0=on==='s'?rateOn(N.n,id,0):rateMan(N.n,id,steel()),W=lord?LORD:CLERK;
    if(!lord&&on==='s'&&N.signed&&id!==4)return home(CLERK.own);if(!rate0)return home(CLERK.none);if(mine(where).length>=SLIPS)return home(lord?'Three is enough for one day. Even for me.':CLERK.full);
    const rate=n=>Math.floor((on==='s'?rateOn(N.n,id,n):rate0)*(lord?LORD_RATE:1)*10+1e-6)/10;
    menu.show([...(lord?LORD_STAKES:STAKES).map(n=>({label:cap(coinWords(n))+', to win '+coinWords(Math.floor(n*rate(n))),go:()=>{
      if(!now().open||now().n!==N.n)return home(CLERK.late);if(!pay(n))return home(lord?LORD.poor:CLERK.poor);snd('aritorCoin');
      if(lord&&rng()<SEEN.wager){law();menu.close();say(CAUGHT[Math.floor(rng()*CAUGHT.length)],7);return}
      B.slips.push({r:N.n,on,id,stake:n,rate:rate(n),where});keep();home(W.taken(coinWords(n)+' on '+what(on,id)+(on==='m'?', to be on his feet at the end':''),coinWords(Math.floor(n*rate(n)))))}})),back(()=>home())],
      what(on,id)+(on==='s'?': '+SCHOOLS[id].trait+'.':', on his feet when the horns go.'))}
  function schools(where,home){const N=now(),F=fixture(N.n);menu.show([...F.five.map(s=>({label:plain(s)+' · '+(Math.floor(rateOn(N.n,s)*(where==='lounge'?LORD_RATE:1)*10)/10)+' for 1',go:()=>stakes(where,'s',s,home)})),back(()=>home())],FORMS[F.form].name+'. Who has the most points when it ends?')}
  function men(where,home){const N=now(),F=fixture(N.n),L=roster(seasonOf(N.n)).filter(m=>F.five.includes(m.school)).map(m=>({m,q:rateMan(N.n,m.id,steel())})).filter(x=>x.q).sort((a,b)=>a.q-b.q).slice(0,7);if(!L.length)return home('Nobody bets on that today. They will nearly all be standing.');
    menu.show([...L.map(({m,q})=>({label:m.name+' of '+plain(m.school).replace(' School','')+' · '+(Math.floor(q*(where==='lounge'?LORD_RATE:1)*10)/10)+' for 1',go:()=>stakes(where,'m',m.id,home)})),back(()=>home())],'Who is on his feet when the horns end it?')}

  /* ---------- the window ---------- */
  function window(at){
    menu.open({id:'window',name:CLERK.name,at});
    const home=line=>{const N=now(),n=mine('window').length;menu.show([
      ...(B.owed>0?[{label:'What is mine: '+coinWords(B.owed),go:()=>{const n=B.owed;B.owed=0;keep();earn(n);home(CLERK.paid(coinWords(n)))}}]:[]),
      {label:'Bet on a school'+(n?' ('+n+' of '+SLIPS+')':''),dim:!N.open,go:()=>schools('window',home)},{label:'Bet on a man',dim:!N.open,go:()=>men('window',home)},
      {label:'Sponsor a fighter',go:()=>sponsor(home)},{label:'How does the league stand?',go:()=>home(standing())},{label:'Who is on the wall?',go:()=>home(wall())},bye],line??(N.open?CLERK.hello:CLERK.late))};
    home();
  }
  function standing(){const T=season(now().n,o());return (T.over?'The season is over. ':'After '+(T.rounds||'no')+(T.rounds===1?' round: ':' rounds: '))+T.table.map((q,i)=>(i+1)+'. '+plain(q.s).replace(' School','')+' '+q.points).join(', ')+'.'}
  function wall(){return 'The ten: '+ranked(now().n,o()).map((m,i)=>(i+1)+'. '+(m.id==='me'?'you':m.name)+' of '+plain(m.school).replace(' School','')).join(', ')+'.'}
  function sponsor(home){
    const n=now().n,S=seasonOf(n);if(B.back&&B.back.season===S)return home(SPONSOR.has(what('m',B.back.id)));if(legOf(n)===ROUNDS-1&&!now().open)return home(SPONSOR.late);
    const T=season(n,{...o(),of:S}),ten=ranked(n,o()).slice(0,5).map(m=>m.id),L=T.men.filter(m=>!ten.includes(m.id)).slice(0,7);
    menu.show([...L.map(m=>({label:m.name+' of '+plain(m.school).replace(' School','')+' · '+(m.points===1?'1 point':m.points+' points'),go:()=>tier(m,home)})),back(()=>home())],SPONSOR.hello)}
  function tier(m,home){const n=now().n,from=now().open?n:n+1;menu.show([...BACKING.map(b=>({label:cap(b.label)+' till the season ends: '+coinWords(backingCost(b.k,from)),go:()=>{if(!pay(backingCost(b.k,from)))return home(CLERK.poor);snd('aritorCoin');B.back={id:m.id,name:m.name,season:seasonOf(n),from,k:b.k};keep();home(SPONSOR.done(m.name))}})),back(()=>sponsor(home))],m.name+' of '+plain(m.school)+'. You get '+BACKING.map(b=>Math.round(b.share*100)).join(' or ')+' of every hundred he is paid.')}

  /* ---------- the lord ---------- */
  function lord(at){
    menu.open({id:'lord',name:LORD.name,at});let said=0;
    const home=line=>{const N=now();menu.show([...(B.lord>0?[{label:'You owe me '+coinWords(B.lord),go:()=>{const n=B.lord;B.lord=0;keep();earn(n);home(LORD.owes(cap(coinWords(n))))}}]:[]),
      {label:'A wager on the next round',dim:!N.open,go:()=>menu.show([{label:'On a school',go:()=>schools('lounge',home)},{label:'On a man',go:()=>men('lounge',home)},back(()=>home())],LORD.wager)},
      {label:'Throw dice',go:()=>dice(home)},{label:'Is that allowed?',go:()=>home(LORD.about[said++%LORD.about.length])},bye],line??LORD.hello)};
    home();
  }
  const roll=()=>1+Math.floor(rng()*DICE);
  function dice(home,line=LORD.dice){menu.show([...[4,8,32,64].map(n=>({label:'For '+coinWords(n),go:()=>{if(!pay(n))return home(LORD.poor);snd('aritorCoin');throw_(n,home)}})),back(()=>home())],line)}
  function throw_(n,home){
    if(rng()<SEEN.dice){law();menu.close();say(CAUGHT[Math.floor(rng()*CAUGHT.length)],7);return}
    let a=roll(),b=roll();snd('aritorDice');if(a>b)[a,b]=[b,a];
    const end=(x,y,again)=>{let c=roll(),d=roll();if(c>d)[c,d]=[d,c];snd('aritorDice');const first=c+' and '+d;let how='He throws '+first;if(c<=4&&c+d<=x+y){c=roll();how+=', and the '+first.split(' ')[0]+' again: '+c}const u=x+y,v=c+d,won=u>v;if(won)earn(n*2);dice(home,(again?'A '+again+'. ':'')+'You have '+u+'. '+how+'. That is '+v+'. '+(won?LORD.won:u===v?LORD.level:LORD.lost))};
    menu.show([{label:'Keep them',go:()=>end(a,b)},{label:'Throw the '+a+' again',go:()=>{const c=roll();snd('aritorDice');end(c,b,c)}}],'You throw '+a+' and '+b+'.')}

  /* ---------- when a round is over ---------- */
  // n: how many rounds are over in all. What was staked on them is settled, and the crawler's man is paid. -> what there is to say about it, or ''
  function settle(n){
    if(!(n>B.upto))return '';const L=[];let win=0,own=0,void_=false;
    for(const s of B.slips)if(s.r<n){let w=worthOf(s,B.res,steel());if(s.where==='window'&&s.on==='s'&&s.id!==4&&B.mine[s.r]!==undefined){w=s.stake;void_=true}if(s.where==='lounge')B.lord+=w;else B.owed+=w;win+=w;if(!w)L.push(what_(s))}
    const had=B.slips.some(s=>s.r<n);B.slips=B.slips.filter(s=>s.r>=n);if(B.back)for(let r=Math.max(B.upto,B.back.from);r<n;r++)own+=backingPays(B.back,r,B.res);B.owed+=own;
    B.upto=n;for(const r in B.res)if(+r<n-ROUNDS*2)delete B.res[r];for(const r in B.mine)if(+r<n-ROUNDS*2)delete B.mine[r];const ended=B.back&&seasonOf(n)>B.back.season?B.back:null;if(ended)B.back=null;keep();
    return [void_?CLERK.void:win?'You were right. '+(B.lord&&!(B.owed-own)?LORD.name+' owes you ':'There is ')+coinWords(win)+(B.lord&&!(B.owed-own)?'.':' for you at the window.'):had?'Your coin is gone: it went to whoever was right.':'',own?(ended||B.back).name+' has earned you '+coinWords(own)+'. It is at the window.':''].filter(Boolean).join(' ')}
  const what_=s=>s.on+s.id;
  return {window,lord,settle,steel,look:n=>({T:season(n,o()),ten:ranked(n,o()),place:placeOf(season(n,o()),4)}),get book(){return B}};
}
