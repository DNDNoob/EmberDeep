// The Delver: the humanoid avatar every player is drawn with in the maze, the lobby, door rooms and the ship, built from the same jointed parts as everyone
// else. draw(p,t,rev,et,ctx) emits the body into the character buffer and returns {torch}. p is the pose {id,col,look,rx,ry,rz,ryaw,rpitch,spd,walk,
// crouchBlend,emote,dz,ko,weapon,fat,pox,bob,mirror,baby,hedge,form}; rev 0..1 and et are the Mimic's turn (rev) and the seconds since. A player
// who is a pug, rat, hedgehog or baby is drawn by src/forms/ instead. Emotes (src/emotes.js) pose the body here through emotePose, so everyone sees
// the same dance. Moved here unchanged from buildPlayer in src/game.js; ctx is AVATAR_CTX.
// A room can hold them in a pose (p.act) and put a tracksuit on them (p.suit {a,b,pattern}: two [r,g,b] colors and an index into SUITS in src/kart/look.js); the head stays their own.
// p.inside: seen from their own eyes, so only arms and legs.
import {emotePose} from '../emotes.js';
import {drawForm,formOf} from '../forms/index.js';
import {hashStr} from '../lib/rng.js';
import {clamp} from '../lib/math.js';
import {wearing} from '../prizes/index.js';
import {blink,bob as bounce,hop,mixArr,stride,sway} from '../lib/anim.js';
import {appearanceField} from '../player-appearance.js';
import {appearanceColor,playerCloakTrim,playerHead} from './head.js';
import {mimicMaw} from './maw.js';
import {wornHat,wornBody} from './worn.js';
import {placeHand,handShape} from '../assets/classic-hand.js';

function draw(p,t,rev,et,ctx){
  const {seg,ball,limb,subF,fpt,rYaw,rX,rZ,m3}=ctx;
  if(!rev&&formOf(p))return drawForm(p,t,formOf(p),false,ctx.forms);   // a pug, rat, hedgehog or baby (src/forms/)
  rev=rev||0;et=et||0;
  const suit=rev?null:p.suit||null,look=p.look||0,wear=rev?0:suit?(p.wear|0)&~(260|(suit.hat?2:0)):p.wear|0,own=wearing(wear,'coat')?[0.84,0.06,0.09]:appearanceColor(look,appearanceField.cloak)||p.col,c=suit?suit.a:own;
  const cloak=[c[0]*0.72,c[1]*0.72,c[2]*0.72,2],cloakD=[c[0]*0.42,c[1]*0.42,c[2]*0.42,2],hood=[own[0]*0.72,own[1]*0.72,own[2]*0.72,2],hoodD=[own[0]*0.42,own[1]*0.42,own[2]*0.42,2],second=suit?[suit.b[0]*0.8,suit.b[1]*0.8,suit.b[2]*0.8,2]:null,way=suit?suit.pattern|0:0;
  const leg=suit?[c[0]*0.6,c[1]*0.6,c[2]*0.6,2]:[0.22,0.17,0.13,2],boot=[0.3,0.19,0.1,3],belt=[0.3,0.17,0.08,3],skin=appearanceColor(look,appearanceField.skin),wood=[0.36,0.23,0.12,6],rag=[0.13,0.1,0.08,2];
  const S=ctx.AV,v=(x,y,z)=>[x*S,y*S,z*S],ph=hashStr(p.id)%100;
  const em=rev?null:p.act||(p.emote&&!(p.ko>0)&&!(p.spd>0.6)?emotePose(p.emote.id,ctx.time()-p.emote.t0):null);   // dancing (src/emotes.js), or a pose a room holds them in (act: the same fields, and bare for no torch)
  const crouch=rev?0:Math.max(p.crouchBlend||0,em?em.crouch:0),hipY=.45-.31*crouch;
  const mv=Math.min(1,p.spd/2.7),w=p.walk,sw=stride(w,1,mv),bob=hop(w,0.018,mv),breath=sway(t,0.004,1.7,ph);
  const B={p:[p.rx,Math.max(0,p.ry),p.rz],R:rYaw(p.ryaw)};
  if(p.ko>0&&!rev){B.p[1]=0.06;B.R=m3(B.R,rZ(1.45))}   // down: flat on their back
  if(em){B.p[1]+=em.lift;B.R=m3(B.R,m3(rYaw(em.turn),m3(rX(em.lean),rZ(-em.bend))))}
  // the dance-off: a groove while the round lasts, and a move for each arrow hit (lane 0 left, 1 down, 2 up, 3 right)
  const now=ctx.time(),dz=p.dz&&now-p.dz.t<0.55?p.dz:null,dk=dz?Math.sin(Math.min(1,(now-dz.t)/0.55)*Math.PI)**0.6:0,dl=dz?dz.lane:-1,dancing=p.dz&&now-p.dz.t<3;
  if(dancing){B.p[1]+=bounce(now,0.02,7,ph)+(dl===2?0.07*dk:dl===1?-0.05*dk:0);B.R=m3(B.R,rX((dl===0?-0.22:dl===3?0.22:0)*dk+sway(now,0.06,3.5,ph)))}
  for(const z of[-1,1]){
    const st=em?em.legs[z>0?1:0]:sw*z;
    const hip=v(0,hipY,z*.052),knee=v(.012+.09*st+.125*crouch,.25+.03*Math.max(0,st)-.11*crouch,z*.058),ank=v(.17*st,.05+.06*Math.max(0,-st),z*.062);
    const cloth=way===4&&z>0?second:leg;seg(B,hip,knee,0.047*S,0.038*S,cloth);ball(B,knee,0.04*S,cloth,true);seg(B,knee,ank,0.04*S,0.03*S,suit?cloth:boot);
    if(way===1){const o=z*0.036*S;seg(B,[hip[0],hip[1],hip[2]+o],[knee[0],knee[1],knee[2]+o],0.013*S,0.012*S,second);seg(B,[knee[0],knee[1],knee[2]+o],[ank[0],ank[1],ank[2]+o*0.8],0.012*S,0.01*S,second)}
    ball(B,[ank[0]+0.03,ank[1]-0.02,ank[2]],[0.062*S,0.03*S,0.036*S],boot,true);
  }
  const U=subF(B,v(0,hipY+bob,0),m3(rYaw(sw*0.12),rZ(-0.06*mv-.23*crouch)));
  if(p.inside)rev=0;else{
  ball(U,v(0,0.02,0),[0.075*S,0.06*S,0.09*S],cloakD);
  seg(U,v(0,-0.1,0),v(0,0.07,0),0.12*S,0.078*S,cloak);
  seg(U,v(0,0.045,0),v(0,0.075,0),0.083*S,0.081*S,belt);
  if(rev<=0)ball(U,v(0,0.17+breath,0),[0.066*S,0.115*S,0.09*S],cloak);
  if(rev<=0&&!suit)playerCloakTrim(ctx,U,v,look);
  if(suit){seg(U,v(0.064,0.25,0),v(0.071,0.1,0),0.0055*S,0.0055*S,second);if(way===2)ball(U,v(0,0.175+breath,0),[0.0685*S,0.026*S,0.0925*S],second)}
  if(p.fat&&rev<=0){ball(U,v(0.05,0.05,0),[0.15*S,0.15*S,0.17*S],cloak);ball(U,v(0.0,0.19+breath,0),[0.11*S,0.12*S,0.15*S],cloak);for(const z of[-1,1])ball(B,v(0,0.36,z*0.07),[0.08*S,0.1*S,0.07*S],cloakD)}   // 200 extra pounds
  else mimicMaw(ctx,U,v,S,rev,t,et,cloak);
  ball(U,v(-0.035,0.2+breath,0),[0.055*S,0.12*S,0.095*S],cloakD);
  }
  const la=-sw*0.09;
  let LH=v(0.02+la,0.01,-0.115),LE=v(-0.01+la*0.6,0.11+breath,-0.135),W1=v(0.16,0.17+breath,0.12),RE=v(0.05,0.11+breath,0.15);
  if(p.weapon&&!p.inside){LH=v(0.115+la,0.075,-0.12);LE=v(-0.045+la*0.6,0.085+breath,-0.145)}   // a weapon is carried in front, the elbow bent
  if(em){const elb=(sh,h,zs)=>[(sh[0]+h[0])/2+0.03*S,(sh[1]+h[1])/2-0.03*S,(sh[2]+h[2])/2+zs*0.04*S];LH=v(...em.L);W1=v(...em.R);LE=elb(v(0,0.225,-0.1),LH,-1);RE=elb(v(0,0.225,0.1),W1,1)}
  if(dz){
    const L2=dl===0?v(0.02,0.4,-0.34):dl===2?v(0.03,0.52,-0.12):dl===1?v(0.16,0.12,-0.1):v(0.04,0.2,-0.2);
    const R2=dl===3?v(0.02,0.4,0.34):dl===2?v(0.03,0.52,0.12):dl===1?v(0.18,0.12,0.1):v(0.04,0.2,0.2);
    LH=mixArr(LH,L2,dk);W1=mixArr(W1,R2,dk);LE=mixArr(LE,[(0+LH[0])/2,(0.225*S+LH[1])/2,(-0.1*S+LH[2])/2-0.03*S],dk);RE=mixArr(RE,[(0+W1[0])/2,(0.225*S+W1[1])/2,(0.1*S+W1[2])/2+0.03*S],dk);
  }
  if(wearing(wear,'heave')){LH=v(0.2,0.3,-0.11);W1=v(0.2,0.3,0.11);LE=v(0.1,0.2,-0.15);RE=v(0.1,0.2,0.15)}   // both hands full of monster
  const armL=way===3?second:cloak,armR=way>=3?second:cloak;
  // the hands: the right round the torch, the left round a weapon or hanging loose, each on the end of its own forearm
  const lod=p.inside?0:1,to=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],size=0.94*S,tb=[W1[0]+0.004,W1[1]-0.05,W1[2]],tt=[W1[0]+0.03,W1[1]+0.13,W1[2]],torch=!p.act?.bare,wf=p.weapon&&!p.inside?subF(U,[LH[0]-0.2,LH[1]+0.16,LH[2]+0.16]):null;
  const held=wf?ctx.heldWeapon(t,p.weapon,wf,[0.2,-0.16,-0.16]):null,wheel=p.act?.grip;   // (a room that has them hold a bar or a wheel says so)
  for(const [side,sh,el,h,arm,on] of [[1,v(0,0.225+breath,-0.1),LE,LH,armL,held?{at:[held.p[0]+LH[0]-0.2,held.p[1]+LH[1]+0.16,held.p[2]+LH[2]+0.16],dir:held.d}:wheel?{at:LH,dir:wheel}:null],[-1,v(0,0.225+breath,0.1),RE,W1,armR,torch?{at:[W1[0]+0.012*S,W1[1],W1[2]],dir:to(tb,tt)}:wheel?{at:W1,dir:wheel}:null]]){
    const along=to(el,h),pose=on?'grip':'rest',q=placeHand({pose,side,size,along,at:h,back:[0.15,0.25,-side],...(on||{})});
    limb(U,sh,el,q.c,0.03*S,0.027*S,0.022*S,arm,arm);ctx.hand(handShape(pose,side,lod),U,q.c,q.R,size,skin);
  }
  if(way===1)for(const [a,m,h,z] of [[v(0,0.225+breath,-0.1),LE,LH,-1],[v(0,0.225+breath,0.1),RE,W1,1]]){const o=z*0.02*S;seg(U,[a[0],a[1],a[2]+o],[m[0],m[1],m[2]+o],0.013*S,0.012*S,second);seg(U,[m[0],m[1],m[2]+o],[h[0],h[1],h[2]+o],0.012*S,0.01*S,second)}
  if(p.inside)return {torch:fpt(U,v(0.1,0.1,0)),head:null,chest:U};
  if(wear)wornBody(ctx,U,v,wear,t,ph,sw);
  if(torch){seg(U,tb,tt,0.011,0.013,wood);ball(U,tt,[0.02,0.018,0.02],rag,true)}
  seg(U,v(0,0.27+breath,0),v(0.003,0.31+breath,0),0.027*S,0.026*S,skin);
  const H=subF(U,v(0.003-0.03*rev,0.305+breath+0.02*rev,0),rev?m3(rZ(rev*1.05),rX(rev*0.35+Math.sin(t*23)*0.04*rev)):m3(rZ(clamp(p.rpitch,-0.6,0.6)*0.7),rYaw(em&&em.head||0)));
  const bk=p.bob?3:1,HS={p:H.p,R:H.R.map(q=>q*S*bk)};   // Bobblehead: the head grows from the neck and wobbles
  if(p.bob){const w=m3(rZ(sway(t,0.25,6,ph)),rX(sway(t,0.2,4.3,ph)));HS.R=m3(HS.R,w)}
  playerHead(ctx,HS,look,skin,suit?hood:cloak,suit?hoodD:cloakD,blink(t,0.23,ph*0.01,0.035,0.12));
  if(wear)wornHat(ctx,HS,wear);
  if(p.pox)for(let i=0;i<7;i++)ball(HS,[0.075+((i*3)%4)*0.004,0.03+((i*7)%9)*0.011,((i*5)%11-5)*0.011],0.007,[0.82,0.12,0.1,1],true);   // smallpox
  if(p.mirror)ball(HS,[-0.098,0.085,0],[0.012,0.046,0.046],[0.78,0.9,0.96,1],true);   // a small round mirror on the back of the head
  return {torch:fpt(U,[tt[0],tt[1]+0.035,tt[2]]),head:HS,chest:U};   // the frames things are worn on (dress in src/kart/driver.js)
}

export default {id:'player',draw};
