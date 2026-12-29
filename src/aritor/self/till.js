// What the slates beside the fitting mirrors share about money (docs/aritor.md "Barbers and the fitting mirror", "Dressing rooms"): the foot
// of the slate (purse, what it comes to, the button that pays and the one that puts it back) and paying itself. A change is kept only through
// settle(): coin first, then saved and shown to the party (host.commit), a sound and a word from the shopkeeper.
//   host: {self(), purse(), pay(n)->bool, commit(self), snd, say}
import {INK,SOFT,GOLD,ROW,KEY} from './panel.js';
import {coinWords} from '../trade/coins.js';

export const SHORT='You have not enough coin.';

/** n: what it comes to; changed: something is tried on; label: what the sum is for; pay, back: the buttons' acts; note: a word to show. */
export function drawTill(pen,{have,n,changed=n>0,label='',pay,back,note='',idle='You pay only for what you keep.'}){
  const {rect,text,button,para}=pen;
  rect(12,512,476,2,KEY);
  text('Purse: '+coinWords(have),14,532,{size:17,align:'left',max:300,color:SOFT});
  text(n?label+': '+n+' setil':changed?'Nothing to pay':'Nothing changed',486,532,{size:17,align:'right',max:170,color:n?GOLD:SOFT});
  if(changed){
    button('pay',n?'Pay '+n+' setil':'Wear it',14,550,300,56,pay,{size:24,face:'#7a5a2a'});
    button('back','Put it back',324,550,162,56,back,{size:20});
  }else{
    rect(14,550,472,56,ROW);text('Try anything: looking is free',250,579,{size:19,color:SOFT,max:450});
  }
  para(note||(changed?'Walk away and it is put back.':idle),14,614,472,44,{size:17,color:note?GOLD:INK,align:'center'});
}

/** -> 'paid', or 'short' (the purse does not hold it), or '' (nothing to save). line: what the shopkeeper says. */
export function settle(host,n,next,line){
  if(!next)return '';
  if(n&&!((host.purse()|0)>=n&&host.pay(n))){host.snd('seal');return 'short'}
  host.commit(next);host.snd('ding');if(line)host.say?.(line,4);
  return 'paid';
}
