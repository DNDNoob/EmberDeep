// A poor excuse for a warrior (docs/aritor.md "The Tega School"): the morning Teg "trains" Ezonai in the courtyard, move for move as the book has it.
// Told as beats: where each of the two goes, what they do with sword and rope, what is heard, and when a crawler standing by can help. Everything
// follows from the beat, the time in it and who has helped so far, so a party sees the same from four numbers. Pure numbers, in the school's own
// frame (civic/tegaschool.js): the poles, the rope lying by one of them.
//   createDuel() -> D: {b,t,helps,step(dt),jump(b,t,helps),ask -> {k,left}|null, help(k) -> taken, ev, over, ez, teg, rope, id}
//     ez, teg: {x,z,yaw,act,at,walk,arm}; act and at as a guest of life.js has them. ev: [name,data] since last read
//     rope: {lie:[x,z]|null (the coil), pts:[[x,y,z]..]|null (paid out), loop: [x,y,z,r]|null}, sword: [x,z]|null (his, on the ground)
//   ask.k: 'warn' (a pulse before each of Teg's moves), 'rope' (throw it to him), 'pull' (haul on it with him), 'behind' (the blow from behind)
import {momentOf,STYLES} from '../../assets/fight-moves.js';
import {POLES,ROPE} from '../civic/tegaschool.js';
import {clamp,lerp,smoothstep as ss} from '../../lib/math.js';

const [A,B,C,,E]=POLES,RUN=4.7,HEAVY=3.7;
// go: [start, meters a second, [points]] from wherever they stand; mv: [start, move of fight-moves.js]; hold: [from,to,act,at] an act of
// person-acts.js for that long; say: [when, who, line]; ev: [when, name]; ask: [from, to, kind]. A row may be a function of what was helped with.
export const BEATS=[
  {id:'call',dur:9,ez:{at:[15.4,6.8],go:[[1.6,2.3,[[9,2.9],[4.6,-0.8],[1.4,-1.0]]]]},teg:{at:[-9.4,-9.2],go:[[0.6,1.5,[[-4.6,-6.4],[-0.9,-1.5]]]],hold:[[0,2.2,'point']]},
    say:[[0.1,'teg','call'],[1.4,'barna','watch'],[4.6,'teg','again']]},
  {id:'words',dur:14.5,ez:{mv:[[12.2,'retreat']]},teg:{mv:[[12.2,'advance']]},say:[[0.3,'teg','grateful'],[4.9,'ezonai','want'],[7.7,'teg','teach']],ev:[[10.8,'pulse'],[12.1,'pulse'],[12.1,'crowd']]},
  {id:'charge',dur:4,ez:{go:[[0.95,RUN,[[3.3,-2.3],[3.5,-3.9]]]]},teg:{go:[[1.05,HEAVY,[[1.5,-2.1]]]],mv:[[1.55,'cutHigh']]},ask:[0.05,1.5,'warn'],ev:[[0.05,'pulse'],[2.07,'wood',C]],say:[[2.6,'teg','away']]},
  {id:'round',dur:4.4,ez:{go:[[0.95,RUN,[[5.2,-5.0],[7.3,-5.8],[7.6,-7.7]]]]},teg:{go:[[0.9,HEAVY,[[1.3,-3.9],[3.0,-4.9],[5.4,-6.1]]]],mv:[[2.75,'cutLow']]},ask:[0.05,1.5,'warn'],ev:[[0.05,'pulse'],[3.27,'wood',POLES[6]]],say:[[1.4,'teg','escape']]},
  // the pile of rope: he runs for it, or somebody throws it to him
  {id:'rope',dur:5.9,ez:h=>h.rope?{go:[[0.4,RUN,[[8.7,-4.4],[7.6,-0.4],[7.0,2.7]]]]}:{go:[[0.4,RUN,[[8.7,-4.4],[7.6,-0.4],[6.9,2.8],[2.1,3.4]]]],hold:[[3.95,5.2,'crouch']]},
    teg:h=>h.rope?{go:[[1.3,HEAVY,[[5.0,-2.4],[6.2,-0.4]]]]}:{go:[[1.3,HEAVY,[[5.0,-2.4],[3.6,1.9]]]],mv:[[4.0,'cutHigh']]},
    ask:[0.3,2.3,'rope'],ev:h=>h.rope?[[h.rope+0.85,'catch'],[3.3,'crowd']]:[[3.7,'pulse'],[4.5,'miss']]},
  {id:'far',dur:7,ez:{go:[[0.2,RUN,[[1.6,4.9],[-2.4,4.6],[-7.4,2.7]]]],hold:[[3.7,6.4,'crouch']]},teg:{go:[[0.7,2.0,[[0.6,4.3],[-2.6,3.4]]]]},say:[[1.6,'teg','foolish']]},
  {id:'duck',dur:5,ez:{go:[[0.95,RUN,[[-7.0,0.4],[-5.2,0.2],[-4.1,1.7]]]],mv:[[2.3,'cutHigh']]},teg:{go:[[0.8,HEAVY,[[-6.1,2.7]]]],mv:[[1.4,'cutLow']]},ask:[0.05,1.45,'warn'],ev:[[0.05,'pulse'],[1.92,'miss'],[2.82,'thwack'],[3.0,'clap'],[3.3,'roar']]},
  {id:'lasso',dur:7.6,ez:{go:[[0.1,RUN,[[-2.5,1.9],[-1.4,-1.4],[0.6,-4.6]]]],hold:[[2.1,3.3,'cheer'],[3.3,4.4,'throw',0.62]],mv:[[5.3,'parryHigh']]},teg:{go:[[0.9,HEAVY,[[-2.9,-1.3]]],[3.4,HEAVY,[[-0.9,-3.1]]]],mv:[[5.3,'cutHigh']]},
    ev:[[3.45,'cast'],[4.1,'groan'],[5.82,'clack'],[6.05,'dropped']],say:[[4.3,'teg','told']]},
  {id:'head',dur:4.2,ez:{go:[[0.85,RUN,[[1.9,-5.9],[3.7,-4.7],[3.7,-2.6],[1.7,-1.1]]]]},teg:{mv:[[0.9,'cutBack']],go:[[2.0,HEAVY,[[0.6,-5.6],[0.2,-7.7]]]]},ask:[0.05,1.3,'warn'],ev:[[0.05,'pulse'],[1.42,'miss']]},
  {id:'trip',dur:4.6,ez:{hold:[[0,1.7,'crouch'],[1.7,3.0,'draw']]},teg:{go:[[1.35,4.3,[[0.74,-4.35]]],[2.15,1.2,[[0.86,-3.95]]]],hold:[[2.15,99,'drop']]},ask:[0.25,2.05,'pull'],ev:[[1.2,'pulse'],[1.75,'taut'],[2.2,'trip'],[2.75,'thud'],[3.0,'roarCrowd']]},
  {id:'tie',dur:8,ez:{go:[[0.1,RUN,[[-0.4,-2.4],[-0.1,-4.3]]],[2.6,RUN,[[1.3,-5.3]]],[3.5,2.4,[[0.95,-5.95]]]],hold:[[1.0,2.5,'crouch'],[3.1,3.45,'crouch']],mv:[[4.0,'raise']]},teg:{hold:[[0,3.0,'drop',1.35],[3.0,99,'floor']]},
    ev:[[1.2,'tied'],[3.2,'armed'],[4.2,'roarCrowd'],[6.3,'thrown'],[6.4,'hush']],say:[[6.6,'ezonai','done']]},
  {id:'leave',dur:6.4,ez:h=>({go:[[0.3,1.55,[[-0.7,-4.5],[-4.7,-4.7]]]],...(h.behind?{}:{hold:[[5.12,99,'drop']]})}),teg:{hold:[[0,1.5,'floor'],[1.5,2.3,'crouch']],go:[[2.5,3.5,[[-1.0,-4.4],[-2.6,-4.65]]]],mv:[[4.6,'cutHigh']]},ask:[2.2,4.6,'behind'],
    ev:h=>[[2.4,'pulse'],[2.7,'gasp'],[3.3,'roar'],[5.12,h.behind?'took':'struck']]},
  // pulled off him
  {id:'off',dur:11,ez:h=>h.behind?{}:{hold:[[0,99,'drop',1.35]]},teg:{go:[[2.0,0.8,[[-0.5,-5.1]]]],hold:[[2.0,99,'sulk']],mv:[[0,'raise']],back:true},say:[[0.7,'barna','enough'],[4.2,'vandian','easy'],[7.2,'fayodan','cell']],ev:[[1.5,'held']]},
];
const POSE={raise:{mv:'cutHigh',t:0.30}},CLOSED=['drop'],END={drop:1.35};
const row=(v,h)=>typeof v==='function'?v(h):v;

// where one of them is at a moment of a beat, having begun it at `from`
function walkOf(R,from,t){
  let x=from[0],z=from[1],yaw=from[2]??0,v=0;
  for(const [t0,speed,pts] of R.go||[]){if(t<=t0)break;let left=(t-t0)*speed;v=0;for(const p of pts){const dx=p[0]-x,dz=p[1]-z,l=Math.hypot(dx,dz);if(l>1e-3)yaw=Math.atan2(-dx,-dz);if(left<l){x+=dx/l*left;z+=dz/l*left;v=speed;break}x=p[0];z=p[1];left-=l}if(v)break}
  return [x,z,yaw,v];
}

export function createDuel(){
  const helps={},starts=new Map(),ev=[];let b=0,t=0,over=false;
  // helps: beat+kind -> when in that beat it was given
  const given=(i,k)=>helps[i+k]!==undefined,H=()=>({rope:helps['4rope'],behind:given(11,'behind')});
  function begin(i,who){const k=i+who;let s=starts.get(k);if(s)return s;const R=row(BEATS[i][who],H(i));if(R.at)s=[...R.at,0];else{const p=begin(i-1,who),Q=row(BEATS[i-1][who],H(i-1));s=walkOf(Q,p,1e6).slice(0,3)}starts.set(k,s);return s}
  function one(who,other){
    const R=row(BEATS[b][who],H(b)),[x,z,yaw,v]=walkOf(R,begin(b,who),t),o={x,z,yaw,act:null,at:undefined,walk:0,arm:'woodsword',moving:v};
    const held=(R.hold||[]).find(h=>t>=h[0]&&t<h[1]),mv=(R.mv||[]).filter(m=>t>=m[0]).pop(),P=mv&&POSE[mv[1]],D=mv&&(P?1e9:STYLES.sword.moves[mv[1]].dur);
    if(v){if(v>2.6)o.act='run';else o.walk=v}
    if(held&&!(v&&held[2]!=='drop'&&held[2]!=='sulk')){o.act=held[2];o.walk=0;o.at=CLOSED.includes(held[2])?Math.min(END[held[2]],held[3]??t-held[0]):held[3]!==undefined?held[3]*(t-held[0])/(held[1]-held[0])*2.2:undefined}
    else if(!v&&mv&&t-mv[0]<D){o.act='sword';o.at=momentOf('sword',P?P.mv:mv[1],P?Math.min(P.t,(t-mv[0])*0.8):t-mv[0]);o.struck=true}
    if(who==='teg'&&R.back&&v)o.walk=0.8;
    return o;
  }
  const face=(a,q)=>Math.atan2(-(q.x-a.x),-(q.z-a.z));
  const D={
    helps,ev,ez:null,teg:null,
    get b(){return b},get t(){return t},get over(){return over},get id(){return BEATS[b].id},
    // what could be done to help just now, and for how much longer
    get ask(){const a=BEATS[b].ask;return !over&&a&&t>=a[0]&&t<a[1]&&!given(b,a[2])?{k:a[2],left:a[1]-t,of:a[1]-a[0]}:null},
    help(k){const a=D.ask;if(!a||a.k!==k)return false;helps[b+k]=Math.max(0.01,+t.toFixed(2));starts.clear();ev.push(['helped',k]);return true},
    get count(){return Object.keys(helps).length},
    step(dt){
      if(over)return;let left=dt;
      while(left>1e-6&&!over){const W=BEATS[b],d=Math.min(left,W.dur-t),t1=t+d;
        for(const [at,name,data] of row(W.ev,H(b))||[])if(at>=t&&at<t1)ev.push([name,data]);for(const [at,who,line] of W.say||[])if(at>=t&&at<t1)ev.push(['say',who,line]);
        // a pulse nobody warned him of: he is late, and it costs him a bruise
        if(W.ask&&W.ask[2]==='warn'&&!given(b,'warn')&&t<=W.ask[1]&&t1>W.ask[1])ev.push(['late']);
        t=t1;left-=d;if(t>=W.dur-1e-6){if(b>=BEATS.length-1){over=true;break}b++;t=0}}
      D.look();
    },
    jump(nb,nt,h){b=clamp(nb|0,0,BEATS.length-1);t=clamp(+nt||0,0,BEATS[b].dur);for(const k in helps)delete helps[k];for(const q of h||[])if(Array.isArray(q)&&/^\d{1,2}(warn|rope|pull|behind)$/.test(q[0])&&Number.isFinite(q[1]))helps[q[0]]=q[1];starts.clear();D.look()},
    look(){
      const z=D.ez=one('ez'),g=D.teg=one('teg'),I=BEATS[b].id;
      if(!z.moving&&!(z.act==='drop'))z.yaw=face(z,g);if(!g.moving&&g.act!=='drop'&&!(I==='tie'||I==='leave'&&t<2.3))g.yaw=face(g,z);
      if(I==='leave'&&!z.moving&&z.act!=='drop'&&t<5.1)z.yaw=begin(b,'ez')[2];if(I==='leave'&&t>4.7&&given(11,'behind'))z.yaw=face(z,g);
      if(I==='lasso'&&t>2.1&&t<4.4)z.yaw=face(z,{x:lerp(B[0],g.x,0.4),z:lerp(B[1],g.z,0.4)});if(I==='trip'&&g.act==='drop'||I==='tie')g.yaw=Math.PI+0.18;if(BEATS[b].teg.back)g.yaw=face(g,z);
      // nothing doing with their hands: on guard, once it has begun
      const on=b>1||b===1&&t>8;for(const q of [z,g])if(on&&!q.act&&!q.moving&&!(I==='leave'&&q===z)&&!(I==='off'))Object.assign(q,{act:'sword',at:momentOf('sword','guard',(t+(q===g?0.7:0))%2.4)});
      if(I==='trip'&&t<1.7&&z.act==='crouch')z.arm=null;
      // his sword: knocked out of his hands at the lasso, picked up again to stand over Teg, thrown down
      const lost=b===7&&t>6.05||b===8||b===9||b===10&&t<3.2,gone=b===10&&t>6.3||b>10;if(lost||gone||b===4&&!given(4,'rope')&&t>3.9||b===5&&t>3.6&&t<6.4||b===7&&t<4.4&&t>2)z.arm=null;
      if(!z.arm&&z.act==='sword')z.act=null;   // (empty hands do not fence)
      D.sword=lost?[1.45,-5.0]:gone?[0.2,-3.4]:null;if(g.act==='floor'||g.act==='drop'||I==='off'&&t>1.5||I==='tie')g.arm=null;D.dropped=I==='trip'&&t>2.2||I==='tie'||I==='leave'&&t<2.2?[1.5,-2.6]:null;
      D.rope=rope(z,g,I);
    },
  };
  // the rope: a coil by its pole, in his hands, thrown and caught on the wrong pole, along the ground to a second one, taut, and round Teg's feet
  const R={lie:null,pts:null,loop:null,hands:false},N=22;
  function rope(z,g,I){
    R.lie=R.pts=R.loop=null;R.hands=false;const i=b;if(i<4){R.lie=ROPE;return R}
    if(i===4){const thrown=given(4,'rope');if(!thrown){if(t<4.3)R.lie=ROPE;else R.hands=true;return R}const t0=helps['4rope'],u=ss(t0,t0+0.85,t);if(t<t0+0.85){R.lie=[lerp(ROPE[0],z.x,u),lerp(ROPE[1],z.z,u),2.2*Math.sin(Math.PI*u)+0.9*u]}else R.hands=true;return R}
    if(i===5||i===6){R.hands=true;return R}
    const hand=[z.x-Math.sin(z.yaw+0.5)*0.35,1.15,z.z-Math.cos(z.yaw+0.5)*0.35],line=(a,c,sag,lift=0)=>{const L=[];for(let k=0;k<=N;k++){const u=k/N;L.push([lerp(a[0],c[0],u)+Math.sin(u*9)*sag*0.12,Math.max(0.03,lerp(a[1],c[1],u)-Math.sin(Math.PI*u)*sag),lerp(a[2],c[2],u)+Math.cos(u*7)*sag*0.12])}return L};
    const onB=[B[0],0.12,B[1]];
    if(i===7){
      if(t<2.1){R.hands=true;return R}
      if(t<3.45){const a=t*9;R.loop=[z.x+Math.cos(a)*0.32,2.15,z.z+Math.sin(a)*0.32,0.42];R.pts=line([hand[0],1.9,hand[2]],[R.loop[0],2.12,R.loop[2]],0.05);return R}
      const u=ss(3.45,4.1,t),y=t<4.1?2.1+0.9*Math.sin(Math.PI*u)*(1-u*0.4):2.0*(1-ss(4.1,4.45,t))+0.12;R.loop=[lerp(z.x,B[0],u),y,lerp(z.z,B[1],u),lerp(0.42,t>4.4?0.26:0.42,u)];const h=t<4.5?1.3*(1-ss(4.0,4.5,t))+0.04:0.04;R.pts=t<4.5?line([hand[0],h,hand[2]],[...R.loop],0.5):trail();return R}
    if(i===8){R.loop=[...onB,0.26];R.pts=trail();return R}
    if(i===9){R.loop=[...onB,0.26];const k=ss(1.6,1.9,t)*(1-ss(2.6,3.2,t)),y=lerp(0.03,0.26,k),c=[C[0]+0.12,y,C[1]-0.24],d=[C[0]+0.28,y,C[1]+0.12],L=line([B[0]+0.2,y+0.03,B[1]+0.1],c,0.4*(1-k)).slice(0,17);L.push(c,d);for(let q=1;q<=5;q++)L.push([lerp(d[0],hand[0],q/5),lerp(d[1],0.75,q/5),lerp(d[2],hand[2],q/5)]);R.pts=L;return R}
    // round his feet, a few turns of it, until he has it off
    if(i===10&&t<1.2){R.loop=[...onB,0.26];R.pts=trail();return R}
    if(i===10||i===11&&t<1.5){const f=[g.x+0.05,0,g.z-0.12],L=[];for(let k=0;k<=N;k++){const a=k*0.95;L.push([f[0]+Math.cos(a)*0.15,0.10+k*0.004,f[2]+Math.sin(a)*0.11])}L.push([f[0]+0.5,0.03,f[2]-0.3],[f[0]+0.9,0.03,f[2]+0.1]);R.pts=L;return R}
    R.lie=[1.2,-4.5];return R;
  }
  // (as it fell: from the pole it caught past where he stood, to the next)
  let fallen=null;const trail=()=>{if(fallen)return fallen;const L=[],P=[[B[0]+0.2,0.03,B[1]+0.1],[-0.9,0.03,-5.5],[0.5,0.03,-4.7],[1.4,0.03,-4.5],[2.6,0.03,-3.7],[3.1,0.03,-2.6],[2.4,0.03,-1.9],[1.9,0.03,-1.4]];for(let i=0;i<P.length-1;i++)for(let k=0;k<3;k++){const u=k/3,q=P[i],r=P[i+1];L.push([lerp(q[0],r[0],u),0.03,lerp(q[2],r[2],u)+Math.sin((i+u)*2.2)*0.12])}L.push(P[P.length-1]);return fallen=L};
  D.look();
  return D;
}
