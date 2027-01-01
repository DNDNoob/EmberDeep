// What a person on the shared skeleton (shared-person.js) does with their body besides walking and talking: sitting, the trades of a street,
// and how a load is carried. Each act turns some bones over the base motion, so breathing and a glance go on underneath; crowd-person.js
// bakes the same acts for its light copies. To add one: a row in PERSON_ACTS.
//
//   PERSON_ACTS[name] = {span, n, pose(t,A), carry?, gait?, hold?}   span: seconds one turn takes; n: frames baked for it; carry: it can be walked
//                                                            with (gait: how, a name of person-gait.js); hold: what is in the hand meanwhile (held things, crowd-person.js)
//   createActor(rig,hips,skirt,limbsOf) -> act(name,t,weight)   limbsOf(): the person's createLimbs, or null. rig: rigOf() of shared-person.js; weight 0..1 eases into the act
//
// In pose(t,A): arm(side,raise,elbow,out,in) (side 1 left, -1 right; radians, forward and bent are positive), lean(forward,twist),
// fists() shuts the hands. limbs(P) puts hands and feet where they are to be (person-limbs.js), only: the bodies it is baked for (left out: every one), exact: the clip
// is not drawn round into its start, same: drawn from that other act's pictures. head(down,turn,tilt), leg(side,hip,knee,out), sit(seat) on a seat that high, astride(y) with the hips at y, kneel() on one knee, kneels() on both, knees(bend).
import * as THREE from 'three';
import {smoothstep as ss,clamp,TAU} from '../lib/math.js';
import {sway} from '../lib/anim.js';
import {STYLES,poseOf} from './fight-moves.js';

const sat=(t,k,a=0,b=1)=>ss(a,b,Math.sin(t*k));
const FIGHTERS=['carter','merchant','fighter','brute'],ARENA=['fighter','brute'],FALLERS=['fighter','brute','carter','weaver','boy','girl'],GROWN=['carter','merchant','weaver','matron','robe','gown','guard','royal','sage','fighter','brute'],CALLERS=['merchant','carter','robe'];
const NURSED={hold:{p:[0.09,1.00,0.27]},off:{p:[-0.005,1.115,0.33],wrist:0.1}};
const fighting=style=>({span:STYLES[style].span,n:Math.round(STYLES[style].span*30),hold:style==='staff'?'quarterstaff':'sword',only:FIGHTERS,exact:true,pose(t,A){A.limbs(poseOf(style,t))}});
export const PERSON_ACTS={
  // children's play (and anyone's). run and skip: one turn is two steps
  run:{span:0.7,n:16,pose(t,A){const p=t/0.7*TAU;A.lean(0.24);A.head(-0.14,0,0);A.hop(Math.abs(Math.sin(p))*0.06-0.03);
    for(const s of [1,-1]){const u=Math.sin(p)*s;A.leg(s,0.15+u*0.75,0.35+Math.max(0,Math.cos(p)*s)*1.25);A.arm(s,-u*0.85,1.5,0.1)}}},
  skip:{span:1,n:20,pose(t,A){const p=t*TAU,hop=Math.abs(Math.sin(p));A.hop(hop*0.14-0.02);A.head(-0.08,0,Math.sin(p)*0.08);
    for(const s of [1,-1]){const u=Math.sin(p)*s;A.leg(s,Math.max(-0.2,u)*0.9,Math.max(0,u)*1.5+0.1);A.arm(s,-u*0.6,0.55,0.25)}}},
  kick:{span:1.4,n:20,pose(t,A){const u=(t/1.4)%1,back=ss(0,0.35,u)*(1-ss(0.35,0.5,u)),out=ss(0.38,0.5,u)*(1-ss(0.65,0.95,u));
    A.leg(-1,-back*0.7+out*1.15,back*1.2+out*0.15);A.lean(0.08+back*0.1-out*0.16);A.arm(1,out*0.9+0.1,0.5,0.45);A.arm(-1,back*0.7-out*0.4,0.4,0.4);A.head(0.18,0,0)}},
  throw:{span:1.6,n:20,pose(t,A){const u=(t/1.6)%1,back=ss(0,0.45,u)*(1-ss(0.45,0.6,u)),go=ss(0.48,0.6,u)*(1-ss(0.75,1,u));
    A.arm(-1,-back*0.9+go*1.7+0.15,1.0+back*0.9-go*0.7,0.5*back+0.12);A.arm(1,back*1.2+0.1,0.6,0.15);A.lean(go*0.24-back*0.14,go*0.35-back*0.4);A.leg(1,go*0.35+back*0.1,go*0.25)}},
  catch:{span:2,n:16,pose(t,A){const u=(t/2)%1,in_=ss(0.45,0.6,u)*(1-ss(0.8,1,u));for(const s of [1,-1])A.arm(s,1.25-in_*0.65,0.55+in_*1.1,0.1,-0.28);A.knees(0.12+in_*0.15);A.head(-0.16+in_*0.4,0,0)}},
  cheer:{span:1.2,n:16,pose(t,A){const p=t/1.2*TAU,u=Math.abs(Math.sin(p));A.hop(u*0.11);for(const s of [1,-1])A.arm(s,2.55+Math.sin(p*2+s)*0.25,0.55+u*0.3,0.32);A.head(-0.2,0,0);for(const s of [1,-1])A.leg(s,0,u*0.3)}},
  clap:{span:0.5,n:12,pose(t,A){const u=(1+Math.cos(t/0.5*TAU))/2;for(const s of [1,-1])A.arm(s,0.95+u*0.1,0.95-u*0.15,-0.12+u*0.3,-0.55+u*0.35);A.head(-0.08,0,0)}},
  sulk:{span:6,n:12,pose(t,A){A.lean(0.14);A.head(0.5,sway(t,0.1,1.05),0);for(const s of [1,-1])A.arm(s,0.42,1.75,0.02,-1.15);A.leg(-1,0.12+sat(t,TAU/6*2,0.6,0.9)*0.2,0.25)}},
  point:{span:4,n:12,pose(t,A){A.arm(-1,1.45+sway(t,0.05,TAU/4*2),0.24,0.06,0.05);A.arm(1,0.05,0.35,0.08);A.head(-0.04,0,0);A.lean(0.04,0.12)}},
  crouch:{span:4,n:12,pose(t,A){A.knees(1.15);A.lean(0.42);A.head(-0.05,sway(t,0.3,TAU/4),0);for(const s of [1,-1])A.arm(s,0.55,0.75,0.08,-0.2)}},
  // carried: these go with walking as well as standing
  crate:{span:8,n:16,carry:true,gait:'load',pose(t,A){for(const s of [1,-1])A.arm(s,0.3,1.45,0.14,-0.06);A.lean(-0.04)}},
  tray:{span:8,n:16,carry:true,pose(t,A){for(const s of [1,-1])A.arm(s,0.1,1.5,0.1,0.06)}},
  jar:{span:8,n:16,carry:true,gait:'load',pose(t,A){A.arm(-1,1.25,2.0,0.5,-0.35);A.lean(0.05)}},
  book:{span:8,n:16,carry:true,pose(t,A){A.arm(1,0.22,1.55,0.08,-0.55)}},
  lantern:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,0.4,0.9,0.16)}},
  spear:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,0.16,1.15,0.2,0.06)}},
  halberd:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,0.16,1.15,0.2,0.06)}},
  basket:{span:8,n:16,carry:true,pose(t,A){A.arm(1,0.12,1.45,0.14)}},
  sack:{span:8,n:16,carry:true,gait:'load',pose(t,A){A.arm(-1,1.0,2.05,0.42,-0.25);A.lean(0.1)}},
  bread:{span:8,n:16,carry:true,pose(t,A){for(const s of [1,-1])A.arm(s,0.22,1.4,0.04,-0.35)}},
  // (the arm that holds a stick or a staff is posed by person-gait.js, which sets its tip on the ground)
  stick:{span:8,n:16,carry:true,gait:'old',pose(t,A){A.lean(0.12,-0.05);A.head(-0.08,0,0)}},
  // a drover's or carter's goad: a light rod carried low and forward, never leaned on
  goad:{span:8,n:16,carry:true,pose(t,A){A.arm(-1,0.2,0.75,0.12)}},
  // Oboras and Janadine (aritor/tidewalk/): a walking staff carried, pointed with and leaned on; a hand to the chin, a shake of the head, a
  // deep breath of the lake air
  staff:{span:8,n:16,carry:true,gait:'stroll',pose(t,A){A.lean(0.03,0)}},
  staffpoint:{span:4,n:12,hold:'staff',pose(t,A){A.arm(-1,1.2+sway(t,0.04,TAU/4*2),0.3,0.1,0.02);A.arm(1,0.08,0.4,0.1);A.lean(0.1,0.1);A.head(0.06,0,0)}},
  // bent over the staff with the legs nearly straight, so a robe still hangs as a robe; and down on both knees in a long skirt
  stoop:{span:6,n:16,hold:'staff',pose(t,A){A.leg(1,0.22,0.1);A.leg(-1,-0.12,0.05);A.lean(0.82,-0.12);A.arm(-1,1.42,0.52,0.2,0.05);A.arm(1,1.15+sway(t,0.07,TAU/6*2),0.42,0.0,-0.12);A.head(-0.28,0.1,0)}},
  kneel:{span:8,n:16,pose(t,A){A.kneels();A.lean(0.26,0.05);A.arm(-1,0.75+sway(t,0.04,TAU/4),0.6,0.02,-0.12);A.arm(1,0.3,1.0,0.02,-0.55);A.head(0.12,sway(t,0.08,TAU/8),0)}},
  ponder:{span:8,n:16,pose(t,A){A.arm(1,0.5,2.25,0.02,-0.55);A.arm(-1,0.25,1.6,0.02,-1.0);A.head(0.14,0,sway(t,0.06,TAU/8)+0.1)}},
  shake:{span:2,n:16,pose(t,A){A.head(0.04,Math.sin(t*TAU*1.0)*0.3*(1-ss(1.2,1.9,t%2)),0)}},
  breathe:{span:5,n:16,hold:'staff',pose(t,A){const u=ss(0,0.5,Math.sin(t*TAU/5));A.lean(-0.1*u);A.head(-0.25*u,0,0);A.arm(-1,0.24,1.0,0.2)}},
  // at home: asleep on a bed (its cover is drawn over them), a child at play on the floor, needles going by the fire
  lie:{span:8,n:16,pose(t,A){A.lie(0.55+Math.sin(t*TAU/4)*0.006);for(const s of [1,-1]){A.arm(s,0.08,0.3,0.12);A.leg(s,0.02,0.05,0.03)}A.head(0.1,0.3,0)}},
  floor:{span:6,n:24,pose(t,A){const u=Math.sin(t*TAU/3),v=Math.sin(t*TAU/2);A.sit(0.02);A.lean(0.22+u*0.06,v*0.15);A.arm(1,0.55+u*0.3,0.7-v*0.3,0.1,-0.2);A.arm(-1,0.6-u*0.25,0.8+v*0.3,0.1,-0.2);A.head(0.36,v*0.2,0)}},
  knit:{span:8,n:32,pose(t,A){const u=Math.sin(t*TAU*1.5)*0.07;A.sit(0.47);A.arm(1,0.32+u,1.5,0.02,-0.5);A.arm(-1,0.32-u,1.5+u,0.02,-0.5);A.head(0.32,Math.sin(t*TAU/8)*0.12,0)}},
  // at the harvest, a basket of fruit on the back: up into the leaves with one hand and the other, and over the shoulder into the basket
  pick:{span:6,n:32,hold:'pannier',pose(t,A){const u=t/6,one=ss(0,0.1,u)*(1-ss(0.26,0.34,u)),two=ss(0.48,0.58,u)*(1-ss(0.74,0.82,u)),in1=ss(0.28,0.36,u)*(1-ss(0.44,0.5,u)),in2=ss(0.76,0.84,u)*(1-ss(0.92,1,u)),tug=Math.sin(t*9)*0.07;
    A.lean(0.12+0.1*(one+two)-0.06*(in1+in2),0.16*(one-two));A.arm(-1,0.45+one*(1.35+tug)+in1*1.7,0.9-one*0.5+in1*1.2,0.06+in1*0.15,-0.1);A.arm(1,0.45+two*(1.15+tug)+in2*1.7,0.9-two*0.45+in2*1.2,0.06+in2*0.15,-0.1);A.head(0.16-0.42*(one+two),0.22*(two-one)+0.4*(in2-in1),0)}},
  // seated
  sit:{span:8,n:24,pose(t,A){A.sit(0.47);for(const s of [1,-1])A.arm(s,0.34,0.8,0.02,-0.12)}},
  // sitting and telling something: one hand draws it in the air, then both open; a look to the neighbor on each side
  gossip:{span:9,n:36,pose(t,A){const u=t/9,a=ss(0.04,0.12,u)*(1-ss(0.36,0.44,u)),b=ss(0.52,0.6,u)*(1-ss(0.80,0.90,u)),w=Math.sin(t*5.6);A.sit(0.47);A.lean(0.05+0.09*a+0.05*b,0.14*a-0.12*b);
    A.arm(-1,0.34+a*(0.42+0.12*w)+b*0.34,0.8+a*(0.55-0.2*w)+b*0.45,0.03+a*0.10+b*0.20,-0.12);A.arm(1,0.34+b*(0.36+0.08*w),0.8+b*0.45,0.03+b*0.20,-0.12);A.head(0.05*w*(a+b)-0.05*b,0.62*a-0.62*b,0.05*Math.sin(t*2.8)*(a+b))}},
  bench:{span:8,n:24,pose(t,A){PERSON_ACTS.sit.pose(t,A);A.sit(0.56)}},   // a street bench stands higher than a tavern's
  drink:{span:7,n:32,hold:'mug',pose(t,A){const u=sat(t,0.9,0.55,0.95);A.sit(0.47);A.arm(1,0.5,1.05,0.05,-0.25);
    A.arm(-1,0.42+u*0.5,1.15+u*1.15,0.08,-0.1-u*0.28);A.head(-u*0.2+sway(t,0.05,1.4),sway(t,0.3,0.9),0)}},
  // on a horse: the hips a meter over the ground they are given, knees to the saddle flaps, the reins in both hands (aritor/herd.js); and on a
  // cart's or a coach's box with the reins
  ride:{span:6,n:12,pose(t,A){A.astride(1.0);A.lean(0.05,sway(t,0.03,TAU/6));for(const s of [1,-1])A.arm(s,0.30,0.88,0.08,-0.34);A.head(0.02,sway(t,0.32,TAU/6),0)}},
  drive:{span:8,n:16,pose(t,A){A.sit(0.47);A.lean(0.16);for(const s of [1,-1])A.arm(s,0.52+sway(t,0.05,TAU/4,s),0.92,0.04,-0.2);A.head(0.02,sway(t,0.22,TAU/8),0)}},
  // asking: on both knees with the bowl held up; on the ground, the bowl before them, one hand open; the same with a bandaged foot stretched
  // out; standing on a crutch; and a child's two cupped hands
  beg:{span:8,n:16,hold:'bowl',pose(t,A){const u=sat(t,TAU/8*1,0.3,0.9);A.kneels();A.lean(0.20+u*0.08);for(const s of [1,-1])A.arm(s,0.72+u*0.16,1.0-u*0.1,0.02,-0.36);A.head(0.30-u*0.42,sway(t,0.12,TAU/8),0)}},
  begsit:{span:12,n:20,pose(t,A){const u=sat(t,TAU/6,0.2,0.8);A.sit(0.05);A.leg(1,1.15,2.05,0.42);A.leg(-1,1.2,2.1,0.42);A.lean(0.24);A.arm(1,0.55,1.25,0.10,-0.25);A.arm(-1,0.62+u*0.3,0.85-u*0.25,0.12,0.05);A.head(0.26-u*0.36,sway(t,0.2,TAU/12),0)}},
  begwrap:{span:12,n:20,hold:'wrap',pose(t,A){const u=sat(t,TAU/6,0.4,0.9);A.sit(0.05);A.leg(1,1.52,0.02,0.10);A.leg(-1,1.2,2.1,0.40);A.lean(0.14);A.arm(1,0.10,0.35,0.30);A.arm(-1,0.66+u*0.25,0.8-u*0.2,0.10,0.05);A.head(0.22-u*0.3,sway(t,0.18,TAU/12),0)}},
  crutch:{span:9,n:16,hold:'crutch',pose(t,A){const u=sat(t,TAU/9,0.2,0.8);A.lean(0.16,0.06);A.leg(1,0.22,0.55);A.leg(-1,0,0.04);A.arm(-1,0.05,0.34,0.07);A.arm(1,0.55+u*0.3,0.95-u*0.2,0.05,-0.05);A.head(0.16-u*0.2,sway(t,0.18,TAU/9),0)}},
  plead:{span:3,n:16,pose(t,A){const u=(1+Math.sin(t*TAU/1.5))/2;for(const s of [1,-1])A.arm(s,0.80+u*0.12,0.72-u*0.08,0.02,-0.30);A.lean(0.08);A.head(-0.26,sway(t,0.10,TAU/3),sway(t,0.10,TAU/3))}},
  // two at odds, sword or staff in hand: one clip of all their moves, `at` says where in it (fight-moves.js momentOf). The hurt one goes off
  // with a cloth round the arm and a hand over it; somebody else has carried the weapons there
  sword:fighting('sword'),quarterstaff:fighting('staff'),
  armband:{span:6,n:12,carry:true,gait:'stroll',only:FIGHTERS,pose(t,A){A.lean(0.06);A.head(0.16,0,0.03);A.limbs(NURSED)}},
  // the arena's (aritor/arena/): struck down onto the back or the face, and lying there (the clip's last picture); carried by two; the left arm
  // up behind its bracer or shield; and the blade held high when it is over
  fall:{span:1.2,n:30,only:[...GROWN,'boy','girl'],exact:true,pose(t,A){const u=ss(0.05,0.62,t),give=ss(0,0.25,t)*(1-u);A.tip(-1,u*u*(1.6-0.6*u),0.13);A.lean(-0.35*give+0.02);for(const s of [1,-1]){A.arm(s,0.15+give*1.3+u*0.25,0.6+give*0.5-u*0.35,0.25+u*0.75);A.leg(s,0.5*give+0.12*u*(s>0?1:0.3),0.9*give+0.25*u*(s>0?1:0.4),0.12*u)}A.head(0.2*give-0.1*u,0.4*u,0)}},
  // a quarrel in the street (aritor/street/): fists up and weight on the toes; the right one thrown, landing at 0.3 s; and a blow taken
  fists:{span:2,n:16,only:GROWN,pose(t,A){const u=Math.sin(t*TAU),v=Math.sin(t*TAU/2);A.knees(0.24+0.05*u);A.leg(1,0.42+0.03*u,0.50+0.05*u);A.leg(-1,-0.02+0.03*u,0.48+0.05*u);A.lean(0.16+0.02*u,-0.30+0.05*v);A.arm(1,0.98+0.05*u,1.72,0.06,-0.22);A.arm(-1,0.72+0.05*v,2.02,0.08,-0.22);A.fists();A.head(0.12,0.24,0)}},
  punch:{span:0.8,n:26,only:GROWN,exact:true,pose(t,A){const b=ss(0,0.14,t)*(1-ss(0.15,0.26,t)),o=ss(0.16,0.30,t)*(1-ss(0.40,0.78,t));A.knees(0.24+0.08*o);A.leg(1,0.42+0.24*o,0.50+0.10*o);A.leg(-1,-0.02-0.30*o,0.48-0.16*o);A.lean(0.16+0.20*o-0.05*b,-0.30-0.24*b+0.95*o);
    A.arm(1,0.98-0.12*o,1.72+0.15*o,0.06,-0.22);A.arm(-1,0.72-0.45*b+0.86*o,2.02+0.10*b-1.80*o,0.08+0.12*b-0.04*o,-0.22+0.18*o);A.fists();A.head(0.10,0.24-0.62*o+0.15*b,0)}},
  struck:{span:0.6,n:20,only:[...GROWN,'boy','girl'],exact:true,pose(t,A){const k=ss(0,0.09,t)*(1-ss(0.22,0.58,t)),r=ss(0.02,0.15,t)*(1-ss(0.30,0.60,t));A.knees(0.20*r);A.leg(-1,-0.42*r,0.42*r+0.1*k);A.leg(1,0.20*r,0.30*r);A.lean(-0.36*k,0.42*k);A.head(-0.30*k,0.55*k,0.22*k);A.arm(1,0.55*k+0.45*r,0.6+0.9*r,0.10+0.42*k,-0.3*r);A.arm(-1,0.15+0.35*k+0.5*r,0.5+1.0*r,0.10+0.50*k,-0.3*r)}},
  // a hand in somebody's pocket: bent low, the right one out and feeling about; and a bow raised, drawn and loosed at 0.66 s
  pocket:{span:1.2,n:24,only:GROWN,exact:true,pose(t,A){const u=ss(0,0.28,t)*(1-ss(0.95,1.2,t)),f=Math.sin(t*17)*0.05*u;A.knees(0.75);A.leg(1,0.85,1.15);A.leg(-1,0.45,1.25);A.lean(0.40+0.10*u,0.10+0.38*u);A.arm(-1,0.45+0.75*u+f,1.15-0.85*u,0.06,-0.12);A.arm(1,0.35,1.25,0.08,-0.30);A.head(-0.30,0.12*Math.sin(t*5),0)}},
  shoot:{span:1.5,n:36,hold:'bow',only:GROWN,exact:true,pose(t,A){const up=ss(0,0.26,t)*(1-ss(1.05,1.48,t)),d=ss(0.16,0.58,t)*(1-ss(0.66,0.71,t)),back=ss(0.66,0.74,t)*(1-ss(0.95,1.35,t));A.knees(0.10);A.leg(1,0.16*up,0.12);A.leg(-1,-0.16*up,0.10);A.lean(0.06-0.10*up,-0.2-0.75*up);A.arm(1,0.62+1.10*up,0.45-0.40*up,0.10+0.62*up);A.arm(-1,0.30+1.22*up+0.05*back,0.9+0.55*up+0.85*d,0.10+0.10*up+0.25*back,-0.2-0.55*up+0.45*d);A.head(-0.06*up,0.62*up,0)}},
  // anybody's blow with what is in their hand (the arena's fighters have a style of their own): a cut from the right shoulder down across, landing
  // at 0.32 s; and both hands on a shaft, brought over and down
  cut:{span:0.8,n:26,hold:'sword',only:GROWN,exact:true,pose(t,A){const b=ss(0,0.20,t)*(1-ss(0.22,0.36,t)),o=ss(0.22,0.36,t)*(1-ss(0.50,0.80,t));A.knees(0.16+0.12*o);A.leg(-1,-0.10*b+0.42*o,0.22+0.20*o);A.leg(1,0.10-0.38*o,0.24);A.lean(-0.10*b+0.26*o,-0.50*b+0.62*o);
    A.arm(-1,0.35+1.95*b+0.75*o,0.9+0.75*b-0.72*o,0.14+0.42*b-0.10*o,-0.30*o);A.arm(1,0.25+0.45*b-0.55*o,0.85+0.3*b,0.20+0.15*o);A.head(0.06-0.06*b,0.35*b-0.40*o,0)}},
  swing:{span:1,n:30,hold:'quarterstaff',only:GROWN,exact:true,pose(t,A){const b=ss(0,0.28,t)*(1-ss(0.30,0.46,t)),o=ss(0.30,0.46,t)*(1-ss(0.64,1,t));A.knees(0.16+0.16*o);A.leg(-1,0.10+0.34*o,0.22+0.16*o);A.leg(1,-0.06-0.30*o,0.22);A.lean(-0.14*b+0.38*o,-0.18*b+0.22*o);
    A.arm(-1,0.60+1.95*b+0.35*o,1.05+0.45*b-0.75*o,0.08,-0.20);A.arm(1,0.60+1.75*b+0.30*o,1.15+0.60*b-0.65*o,0.04,-0.50);A.head(0.06-0.16*b+0.10*o,0.1*b,0)}},
  drop:{span:1.4,n:32,only:FALLERS,exact:true,pose(t,A){const k=ss(0,0.35,t),u=ss(0.4,0.85,t);A.tip(1,u,0.12,k);A.lean(0.4*k*(1-u));for(const s of [1,-1]){A.arm(s,0.4*k+u*1.6,0.9*k*(1-u*0.4),0.2+u*0.45);A.leg(s,0.7*k*(1-u),1.7*k*(1-u)+0.12*u,0.10*u)}A.head(0.35*k-0.3*u,0.5*u,0)}},
  borne:{span:4,n:8,only:ARENA,pose(t,A){A.tip(-1,1,0.92+Math.sin(t*TAU/2)*0.012);for(const s of [1,-1]){A.arm(s,0.25,0.4,0.35);A.leg(s,0.18,0.5,0.06)}A.head(-0.25,0.3,0)}},
  bear:{span:8,n:16,carry:true,gait:'load',only:ARENA,pose(t,A){for(const s of [1,-1])A.arm(s,0.22,0.95,0.12);A.lean(-0.05)}},
  shielded:{span:3,n:16,only:ARENA,hold:'sword',pose(t,A){A.knees(0.22);A.lean(0.12,-0.28);A.arm(1,1.25+sway(t,0.04,TAU/3),1.75,0.05,-0.45);A.arm(-1,0.35,1.15,0.25);A.head(0.1,0.1,0)}},
  victor:{span:4,n:24,only:ARENA,hold:'sword',pose(t,A){const u=0.5+0.5*Math.sin(t*TAU/2);A.arm(-1,2.75+0.12*u,0.12,0.1);A.arm(1,0.2,0.5,0.14);A.head(-0.22,0,0);A.lean(-0.05)}},
  // the battle of the shield walls (aritor/arena/vreh.js MOVE says when): on guard behind the shield with the spear level (2.4 s), a thrust over its rim
  // (1.0), a blow taken on it (0.7), one that got through (0.7); the same shield carried; a bow held low (2.4) and drawn and loosed (1.9); up on a
  // skizat, one hand on its yacaks; calling through both hands; and on hands and knees, sick
  spearwall:{span:4.8,n:96,hold:'longspear',only:ARENA,exact:true,pose(t,A){
    if(t<2.4){const u=Math.sin(t*TAU/2.4);A.knees(0.24+0.02*u);A.lean(0.14,-0.30);A.arm(1,0.84+0.02*u,1.42,0.10,-0.42);A.arm(-1,-0.10+0.03*u,1.42,0.22);A.head(0.06,0.12,0)}
    else if(t<3.4){const v=t-2.4,b=ss(0,0.24,v)*(1-ss(0.24,0.38,v)),o=ss(0.26,0.40,v)*(1-ss(0.55,0.95,v));A.knees(0.24+0.10*o);A.lean(0.14+0.20*o-0.06*b,-0.30-0.16*b+0.62*o);A.arm(1,0.84-0.20*o,1.42,0.10+0.18*o,-0.42);A.arm(-1,-0.10-0.42*b+1.30*o,1.42+0.14*b-1.16*o,0.22-0.12*o);A.leg(1,0.30*o,0.35*o);A.leg(-1,-0.22*o,0.18*o);A.head(0.06,0.12-0.2*o,0)}
    else if(t<4.1){const v=t-3.4,k=ss(0,0.10,v)*(1-ss(0.30,0.68,v));A.knees(0.24+0.34*k);A.lean(0.14-0.10*k,-0.30-0.12*k);A.arm(1,0.84+0.42*k,1.42+0.30*k,0.10,-0.42);A.arm(-1,-0.10-0.12*k,1.42,0.22);A.head(0.06+0.22*k,0.12,0)}
    else{const v=t-4.1,k=ss(0,0.12,v)*(1-ss(0.32,0.68,v));A.knees(0.24);A.lean(0.14-0.44*k,-0.30+0.5*k);A.arm(1,0.84-0.35*k,1.42-0.5*k,0.10+0.5*k,-0.42);A.arm(-1,-0.10,1.42,0.22+0.3*k);A.leg(-1,-0.5*k,0.35*k);A.head(0.06-0.3*k,0.12,0.15*k)}}},
  wallwalk:{span:8,n:16,carry:true,hold:'longspear',gait:'walk',only:ARENA,pose(t,A){A.arm(1,0.70,1.45,0.10,-0.42);A.arm(-1,-0.05,1.40,0.20);A.lean(0.08)}},
  archer:{span:4.3,n:86,hold:'bow',only:ARENA,exact:true,pose(t,A){
    if(t<2.4){const u=Math.sin(t*TAU/2.4);A.knees(0.10);A.lean(0.06,-0.2);A.arm(1,0.62+0.03*u,0.45,0.10);A.arm(-1,0.30,0.9,0.10,-0.2);A.head(0.02,sway(t,0.12,TAU/2.4),0)}
    else{const v=t-2.4,up=ss(0,0.45,v)*(1-ss(1.45,1.9,v)),d=ss(0.35,0.95,v)*(1-ss(1.25,1.31,v)),back=ss(1.25,1.33,v)*(1-ss(1.5,1.9,v));A.knees(0.10);A.lean(0.06-0.10*up,-0.2-0.75*up);A.arm(1,0.62+1.10*up,0.45-0.40*up,0.10+0.62*up);A.arm(-1,0.30+1.22*up+0.05*back,0.9+0.55*up+0.85*d,0.10+0.10*up+0.25*back,-0.2-0.55*up+0.45*d);A.head(-0.06*up,0.62*up,0)}}},
  saddle:{span:2,n:12,hold:'longspear',only:ARENA,pose(t,A){const u=Math.sin(t*TAU/1);A.astride(1.0);A.lean(0.26+0.03*u,0.05);A.arm(1,0.62+0.03*u,0.62,0.04,-0.34);A.arm(-1,0.95+0.05*u,0.95,0.34,0.05);A.head(-0.20,0,0)}},
  callout:{span:3,n:20,only:ARENA,pose(t,A){const u=ss(0.2,0.6,t)*(1-ss(2.2,2.7,t));for(const s of [1,-1])A.arm(s,0.9+0.30*u,1.95,0.16,-0.62);A.lean(-0.10*u);A.head(-0.32*u,0,0)}},
  sick:{span:5,n:30,only:ARENA,pose(t,A){const u=ss(0.4,0.7,t)*(1-ss(0.9,1.3,t))+0.7*ss(2.0,2.3,t)*(1-ss(2.6,3.0,t));A.kneels();A.lean(0.98+0.14*u);for(const s of [1,-1])A.arm(s,1.02+0.06*u,0.22,0.12);A.head(0.42+0.22*u,0,0)}},
  // the people in the pen (aritor/arena/suffer.js): up a wall of planks hand over hand, and low with both arms over the head; and somebody on their
  // knees with their hands to their head
  climb:{span:1.2,n:20,only:['carter','weaver'],pose(t,A){const u=Math.sin(t*TAU/1.2);for(const s of [1,-1]){A.arm(s,2.35+0.45*u*s,0.75-0.45*u*s,0.10,-0.05);A.leg(s,0.65-0.45*u*s,1.05-0.45*u*s,0.12)}A.lean(0.06);A.head(-0.42,0,0)}},
  cower:{span:3,n:20,only:['carter','weaver','boy','girl'],pose(t,A){const u=Math.sin(t*TAU/0.75)*0.03,v=Math.sin(t*TAU/3);A.knees(1.05+0.05*v);A.lean(0.55+u);for(const s of [1,-1])A.arm(s,2.05+0.05*v*s,1.95,0.05,-0.35);A.head(0.45,0.25*v,0)}},
  // both fists round the bars of a cell door
  bars:{span:6,n:12,only:ARENA,pose(t,A){for(const s of [1,-1])A.arm(s,1.02+sway(t,0.02,TAU/3),1.05,0.06,-0.22);A.lean(0.10);A.head(0.02,sway(t,0.05,TAU/3),0)}},
  // a sword drawn and brought down flat on something at the height of the chest, and then held low (the clip's last picture)
  slap:{span:1.2,n:30,hold:'firesteel',only:CALLERS,exact:true,pose(t,A){const u=ss(0.02,0.26,t)*(1-ss(0.28,0.40,t)),k=ss(0.26,0.40,t),d=ss(0.66,1.05,t),q=1-u;
    A.arm(-1,1.55*u+q*(0.75*k*(1-d)+0.30*Math.max(d,0)),1.35*u+q*(0.70*k*(1-d)+0.75*d),0.34*u+0.03*q+0.08*d);A.arm(1,0.05,0.35,0.10);A.lean(0.16*k*(1-d)-0.06*u,0.30*u-0.22*k*(1-d));A.head(0.10*k,0,0)}},
  clutch:{span:3,n:30,only:ARENA,pose(t,A){const u=Math.sin(t*TAU/0.6)*0.035,v=Math.sin(t*TAU/3);A.kneels();A.lean(0.42+0.16*v+u);for(const s of [1,-1])A.arm(s,1.55+0.08*v,2.15,0.12,-0.42);A.head(0.35-0.5*Math.max(0,v),u*3,0)}},
  // at a stranger's door: three knocks; and written down in the book on the arm, with a look up now and then
  knock:{span:2.4,n:36,hold:'book',only:CALLERS,pose(t,A){A.arm(1,0.22,1.55,0.08,-0.55);const u=t%2.4,up=ss(0,0.35,u)*(1-ss(1.5,2.0,u)),k=u>0.4&&u<1.3?Math.max(0,Math.sin((u-0.4)/0.3*TAU))**2:0;A.arm(-1,0.12+up*1.22-k*0.12,0.3+up*1.0-k*0.32,0.06,-0.1*up);A.lean(0.02+up*0.05);A.head(-0.02,0,0.03)}},
  write:{span:6,n:48,hold:'ledger',only:CALLERS,pose(t,A){const u=t%6,look=ss(4.2,4.6,u)*(1-ss(5.4,5.9,u)),w=(1-look)*(0.6+0.4*Math.sin(u*1.7)),x=u%2.1/2.1;
    A.arm(1,0.34,1.42,0.10,-0.46);A.arm(-1,0.52-look*0.12+Math.sin(u*TAU*3)*0.012*w,1.30+Math.sin(u*TAU*4)*0.02*w,0.06,-0.62+x*0.14*w);A.head(0.40-look*0.42,-0.06,0);A.lean(0.05)}},
  // a seller whose loaf has just gone up a wall
  scold:{span:1.8,n:20,pose(t,A){const u=Math.sin(t/1.8*TAU*3),v=(1+Math.sin(t/1.8*TAU))/2;A.arm(-1,1.75+u*0.16,1.35-u*0.25,0.10,-0.15);A.arm(1,0.30+v*0.2,1.2,0.35,-0.2);A.lean(0.10+v*0.05,u*0.03);A.head(-0.22,sway(t,0.08,TAU/1.8),0)}},
  // at work
  hammer:{span:1.6,n:24,hold:'hammer',pose(t,A){const u=(t/1.6)%1,lift=u<0.6?ss(0,0.6,u):1-ss(0.6,0.72,u);
    A.arm(-1,0.35+lift*1.35,0.7+lift*0.8,0.14);A.arm(1,0.55,0.9,0.05,-0.2);A.lean(0.3-lift*0.14,-lift*0.16);A.head(0.2,0,0)}},
  sweep:{span:2.62,n:16,hold:'broom',pose(t,A){const u=Math.sin(t*2.4);A.lean(0.22,u*0.28);A.arm(-1,0.42+u*0.14,0.75,0.04,-0.45);A.arm(1,0.8-u*0.1,0.85,0.02,-0.55);A.head(0.25,0,0)}},
  draw:{span:3.31,n:16,hold:'bucket',pose(t,A){const u=(Math.sin(t*1.9)+1)/2;A.lean(0.36-u*0.22);A.knees(0.2-u*0.15);
    A.arm(-1,0.55+u*0.65,0.85-u*0.1,0.06,-0.3);A.arm(1,0.9-u*0.55,0.55+u*0.4,0.06,-0.3);A.head(0.2,0,0)}},
  perform:{span:1.57,n:16,hold:'lute',pose(t,A){const u=Math.sin(t*8)*0.12;A.arm(-1,0.22+u*0.3,1.35+u,0.2,-0.6);A.arm(1,0.5,1.35,0.3,0.35);A.head(0.08,sway(t,0.15,4),0.12)}},
  // the three-stringed instrument: one hand strikes over the belly, the other goes up and down the neck
  strum:{span:3.2,n:24,hold:'threestring',pose(t,A){const u=Math.sin(t/0.4*TAU),v=ss(0.8,1.1,t)*(1-ss(1.9,2.2,t));A.arm(-1,0.36+u*0.05,1.28+u*0.09,0.16,-0.55);A.arm(1,0.62-v*0.1,1.5+v*0.12,0.1,-0.12+v*0.1);A.lean(0.06+0.03*Math.sin(t/3.2*TAU),0.06);A.head(0.16,-0.22+sway(t,0.1,TAU/3.2),0.08)}},
  load:{span:4.19,n:20,pose(t,A){const u=(Math.sin(t*1.5)+1)/2;A.lean(0.2+u*0.7);A.knees(u*0.55);for(const s of [1,-1])A.arm(s,0.4+u*0.55,0.9-u*0.5,0.05,-0.2);A.head(-u*0.2,0,0)}},
  mend:{span:1.96,n:12,hold:'net',pose(t,A){const u=Math.sin(t*3.2);A.kneel();A.lean(0.42);A.arm(-1,0.62+u*0.14,0.75-u*0.2,0.06+u*0.08,-0.28);A.arm(1,0.6,0.8,0.03,-0.3);A.head(0.3,sway(t,0.1,3.2),0)}},
  read:{span:12,n:16,hold:'book',pose(t,A){A.arm(1,0.3,1.5,0.06,-0.42);A.arm(-1,0.28,1.45,0.04,-0.45);A.head(0.34,sway(t,0.08,0.52),0)}},
  keep:{span:7.85,n:24,pose(t,A){const g=Math.sin(t*0.8);A.lean(0.08);A.arm(-1,0.45+(g>0.6?Math.sin(t*4)*0.2:0),0.95,0.1);A.arm(1,0.4,0.9,0.1)}},
  browse:{span:10.5,n:24,pose(t,A){const g=sat(t,0.6,0.1,0.6);A.lean(0.16+g*0.1);A.arm(-1,0.12+g*0.75,0.25+g*0.5,0.06);A.head(0.3,sway(t,0.4,0.6),0)}},
  watch:{span:8,n:32,pose(t,A){const c=ss(0,0.25,Math.sin(t*0.785)),u=Math.abs(Math.sin(t*6.3));
    for(const s of [1,-1])A.arm(s,0.02+c*0.5,0.25+c*1.2,0.04,c*(-0.3-u*0.34));A.head(sway(t,0.06,3.1),sway(t,0.14,0.8),sway(t,0.08,1.55))}},
  lean:{span:9,n:12,pose(t,A){A.arm(-1,0.2,1.55,0.1,-0.95);A.arm(1,0.3,1.5,0.1,-1.0);A.leg(-1,0.22,0.45);A.lean(-0.06,sway(t,0.04,0.7))}},
  pray:{span:11.4,n:16,pose(t,A){const u=sat(t,0.55,0.2,0.9);A.lean(0.08+u*0.36);A.head(0.3+u*0.15,0,0);for(const s of [1,-1])A.arm(s,0.42,1.55,0.02,-0.55)}},
};

// carried just as something else is (same: whose pictures they use)
PERSON_ACTS.blades={...PERSON_ACTS.bread,same:'bread'};PERSON_ACTS.ledgers={...PERSON_ACTS.crate,same:'crate'};PERSON_ACTS.staves={...PERSON_ACTS.spear,same:'spear'};

// skirt: a long skirt hangs from the hips and does not follow the legs, so seated or kneeling the whole person only sinks, legs and hem into
// the floor (bent legs would come through the cloth)
export function createActor(rig,hips,skirt=false,limbsOf=()=>null){
  const q=new THREE.Quaternion(),e=new THREE.Euler();let w=1;
  // hands and feet by their places: made when first asked for, and eased in from however the body is by then
  let solve,was=null;const from=new THREE.Vector3(),limbs=P=>{
    solve===undefined&&(solve=limbsOf());if(!solve)return;
    if(w>=1)return solve(P);
    was??=Object.values(rig.J).map(j=>[j.b,new THREE.Quaternion()]);for(const [b,o] of was)o.copy(b.quaternion);from.copy(hips.position);
    solve(P);for(const [b,o] of was)b.quaternion.copy(o.slerp(b.quaternion,w));hips.position.lerpVectors(from,hips.position,w);
  };
  let onTop=false;   // a load bends the back over whatever the walk does with it
  const set=(bone,x,y=0,z=0,order='XYZ')=>rig.ease(bone,q.setFromEuler(e.set(x,y,z,order)),w),bend=(bone,x,y=0,z=0)=>onTop?rig.turnOn(bone,q.setFromEuler(e.set(x*w,y*w,z*w))):set(bone,x,y,z);
  // the legs' own lengths, so feet come to the ground however a body is built
  const hip=rig.at('thigh_l'),knee=rig.at('calf_l'),ankle=rig.at('foot_l'),ok=hip&&knee&&ankle;
  const H=ok?hip.y:0.9,T=ok?hip.distanceTo(knee):0.42,S=ok?knee.distanceTo(ankle):0.42,a=ok?ankle.y:0.08;
  const names=n=>({thigh:'thigh_'+n,calf:'calf_'+n,foot:'foot_'+n,upper:'upperarm_'+n,lower:'lowerarm_'+n,hang:'skirtP_'+n,shin:'skirtPK_'+n,shin2:'skirtTK_'+n}),L=names('l'),R=names('r');
  const bends=!!rig.J.skirtP_l;if(bends)skirt=false;   // a skirt with bones of its own sits like anyone (aritor-bodies.js)   // named once, not every frame
  const leg=(s,up,bend,out=0)=>{const n=s>0?L:R;set(n.thigh,-up,out*s,0,'YXZ');set(n.calf,bend);set(n.foot,up-bend);if(bends){set(n.hang,-up,out*s,0,'YXZ');set(n.shin,bend);set(n.shin2,bend)}};
  const sink=m=>{hips.position.y+=(hips.userData.y0-m-hips.position.y)*w};
  const A={limbs,
    arm(s,raise,elbow,out=0,into=0){const n=s>0?L:R;set(n.upper,-raise,0,out*s);set(n.lower,-(elbow-0.22),0,into*s)},
    lean(forward,twist=0){if(onTop){bend('spine_01',forward*0.2);bend('spine_02',forward*0.4,twist*0.5);return bend('spine_03',forward*0.4,twist*0.5)}bend('spine_01',forward*0.5);bend('spine_02',forward*0.5,twist*0.5);bend('spine_03',0,twist*0.5)},
    head(down,turn=0,tilt=0){bend('neck_01',down*0.4,turn*0.4,tilt*0.4);bend('head',down*0.6,turn*0.6,tilt*0.6)},
    leg,
    knees(k){if(k<=0)return;leg(1,k*0.6,k*1.2);leg(-1,k*0.6,k*1.2);sink((T+S)*(1-Math.cos(k*0.6)))},
    sit(seat){
      const y=seat+0.085;   // the hip joint over the seat
      // long shins: the thighs slope down to the feet. Short ones: the feet go forward
      if(skirt)return sink(H-y);
      let up=1.5,fwd=0;if(y-a>S)up=Math.acos(clamp((y-a-S)/T,0,1));else fwd=Math.acos(clamp((y-T*Math.cos(up)-a)/S,0,1));
      leg(1,up,up-fwd,0.09);leg(-1,up,up-fwd,0.09);sink(H-y);
    },
    astride(y){if(skirt)return sink(H-y);leg(1,1.02,0.98,0.40);leg(-1,1.02,0.98,0.40);sink(H-y)},
    kneels(){leg(1,0.06,1.6,0.05);leg(-1,0.1,1.62,0.05);sink(H-(T+0.075))},
    kneel(){if(skirt)return sink(H-0.45);leg(1,1.45,1.45,0.14);leg(-1,0.08,1.66);sink(H-(T+0.09))},
  };
  // flat on the back, head behind where they stood, the hips at height y
  A.lie=y=>{set('pelvis',-Math.PI/2);sink(H-y)};
  // tipped over onto the back (-1) or the face (1), u of the way, the hips going down to height y; knees: how far they have given first
  A.tip=(way,u,y,knees=0)=>{set('pelvis',way*Math.PI/2*u);sink((H-y)*u+(1-u)*knees*(H-T*0.35-S*0.75))};
  // the fingers shut, thumbs over them
  A.fists=(k=1)=>{for(const n of ['l','r']){const s=n==='l'?-1:1;for(const f of ['index','middle','ring','pinky'])[1.25,1.45,0.95].forEach((a,i)=>set(f+'_0'+(i+1)+'_'+n,0,0,s*a*k));set('thumb_02_'+n,0,0,s*0.55*k);set('thumb_03_'+n,0,0,s*0.6*k)}};
  A.hop=h=>{hips.position.y+=h*w};
  return (name,t,weight=1)=>{const act=PERSON_ACTS[name];if(!act||weight<=0)return;w=Math.min(1,weight);onTop=!!act.carry;act.pose(act.exact?(t%act.span+act.span)%act.span:t,A)};
}
