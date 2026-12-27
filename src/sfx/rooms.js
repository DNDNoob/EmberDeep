// Sound table: the strange-door rooms. A sound is a list of steps t(freq,dur,type,vol,when,slide,pan) / n(dur,vol,freq,q,when), or a function (play,opts) for
// sounds that read parameters. Add yours here or in the file for your feature (docs/sound.md); names are unique across src/sfx/.
import {t,n} from './steps.js';

export const ROOMS={
  islandSand:p=>{p.noise(0.11,0.075,700+Math.random()*500,0.6);p.noise(0.07,0.03,2600+Math.random()*900,0.7,0.03)},
  islandWade:p=>{p.noise(0.22,0.11,900+Math.random()*500,0.7);p.noise(0.30,0.05,2400,0.6,0.08);p.tone(320+Math.random()*160,0.09,'sine',0.03,0.04,180)},
  islandPlank:p=>{p.tone(96+Math.random()*26,0.09,'triangle',0.13,0,-26);p.noise(0.05,0.12,420+Math.random()*160,1.1)},
  islandStone:p=>{p.noise(0.07,0.075,1500+Math.random()*700,0.8);p.noise(0.05,0.05,420,0.8,0.01);p.noise(0.16,0.016,1300,0.6,0.11)},
  islandLaunch:p=>{p.noise(0.10,0.12,300,0.8);p.noise(0.10,0.10,340,0.8,0.22);p.noise(0.5,0.16,240,0.5,0.40);p.noise(1.5,0.10,900,0.5,0.55);p.tone(150,0.10,'triangle',0.05,0.42,-50)},
  islandLand:p=>{p.noise(0.16,0.15,360,0.7);p.noise(0.5,0.09,1100,0.5,0.05);p.noise(0.35,0.08,280,0.6,0.2);p.tone(120,0.12,'triangle',0.06,0.06,-40)},
  islandSplash:p=>{p.noise(0.7,0.22,700,0.5);p.noise(1.4,0.10,2200,0.5,0.1);p.noise(1.6,0.12,220,0.5,0.15)},
  islandBreach:(p,o={})=>{const v=o.vol??1;p.noise(2.6,0.16*v,150,0.5);p.noise(3.0,0.07*v,700,0.4,0.15);p.tone(52,1.1,'sine',0.10*v,0,-18)},
  islandCluck:(p,o={})=>{const v=o.vol??1,f=560+Math.random()*160;for(let i=0;i<2+(Math.random()*3|0);i++)p.tone(f*(1+0.1*Math.random()),0.06,'triangle',0.030*v,i*0.17,-160)},
  islandLatch:[t(210,0.05,'triangle',0.10,0,-60),n(0.05,0.14,1500,1.6),n(0.12,0.12,260,0.8,0.03)],
  islandDial:p=>{for(let i=0;i<7;i++){p.noise(0.16,0.05+0.02*Math.random(),220+30*i+Math.random()*60,1.4,i*0.13);p.tone(58+Math.random()*8,0.12,'triangle',0.05,i*0.13)}p.tone(523,2.4,'sine',0.055,1.0);p.tone(784,2.0,'sine',0.035,1.06);p.tone(1318,1.6,'sine',0.018,1.12)},
  monolithVoice:({tone},{pitch,formant,upper,pan})=>{tone(pitch,.23,'triangle',.074,0,-16,pan);tone(formant,.15,'sine',.025,.018,-formant*.28,pan);tone(upper,.17,'sine',.013,.028,-upper*.13,pan)},
  neonCutout:({noise,tone},{astro})=>{noise(0.08,0.25,1800,1.5);tone(astro?140:520,0.12,astro?'sawtooth':'triangle',0.07,0,astro?-60:200)},
  theaterCry:({tone},{i})=>{tone(360+i*30,0.9,'sawtooth',0.07,i*0.05,-120);tone(420+i*25,0.7,'triangle',0.08,0.5+i*0.06,-100)},
  galaxyDark:[t(55,3.5,'sawtooth',0.2,0,-30),n(2.5,0.25,180,0.7)],
  galaxyEnd:[n(1.4,0.6,900,0.5),t(880,1.2,'sine',0.25,0,-700)],
  fallShove:[n(0.25,0.5,300,0.8),t(70,0.3,'square',0.2,0,-30)],
  fallImpact:[n(0.5,0.9,160,0.9),t(60,0.5,'sawtooth',0.4,0,-40)],
  kilnLine:[
    t(330,0.25,'triangle',0.2),
    t(495,0.3,'triangle',0.18,0.08),
    t(660,0.4,'triangle',0.16,0.16),
    n(0.35,0.25,2400,0.8)
  ],
  kilnWin:[t(392,0.5,'sine',0.2),t(523,0.6,'sine',0.2,0.15),t(784,0.9,'sine',0.2,0.3),n(0.9,0.2,1800,0.6)],
  kilnLose:[t(90,0.9,'sawtooth',0.3,0,-50),n(0.8,0.5,220,0.8)],
  kilnAsh:[n(0.5,0.3,260,0.9),t(80,0.4,'sawtooth',0.15,0,-20)],
  kilnChord:[t(330,0.25,'triangle',0.2),t(495,0.3,'triangle',0.18,0.08),t(660,0.4,'triangle',0.16,0.16)],
  mirrorLand:[n(0.1,0.16,150,0.9),t(58,0.12,'sine',0.12)],
  mirrorKnock:[n(0.08,0.1,220,1.4),t(140,0.12,'sine',0.14,0,-40),t(120,0.1,'sine',0.08,0.02,-30)],
  mirrorToggle:[n(0.2,0.08,2600,1),t(240,0.1,'triangle',0.04)],
  mirrorLamp:[n(0.03,0.2,3200,2),t(1500,0.025,'square',0.05,0,-500),t(90,0.06,'sine',0.1,0.01)],
  mirrorLocked:[n(0.2,0.35,160,0.8),t(70,0.25,'sine',0.22,0.22)],
  mirrorEnter:[n(0.5,0.8,180,0.6),t(55,0.7,'sawtooth',0.35,0,-25)],
  mirrorSlam:[n(0.35,0.7,260,0.7),t(80,0.35,'square',0.3,0,-45),t(45,0.6,'sine',0.35,0.05,-15)],
  mirrorFoot:[t(50,0.14,'sine',0.25),n(0.14,0.25,110,0.8)],
  mirrorCaught:[n(0.6,0.8,300,0.6),t(70,0.6,'sawtooth',0.4,0,-40)],
  mirrorGrab:[t(900,0.05,'triangle',0.08),n(0.08,0.12,2500,1)],
  mirrorSpray:[n(0.6,0.3,4500,0.5),t(260,0.35,'sawtooth',0.04,0,-120)],
  mirrorBloom:[t(140,0.5,'sawtooth',0.25,0.4,160),n(1.3,0.35,4500,0.5)],
  mirrorBreakIn:(p,{})=>{p.tone(62+Math.random()*10,0.28,'sawtooth',0.3,0,-30);p.noise(0.22,0.55,170,0.7);p.noise(0.35,0.3,3600,2);p.tone(2200+Math.random()*900,0.16,'triangle',0.05,0,-1300)},
  mirrorShatter:[
    n(1.0,0.9,2800,0.8),
    n(0.9,0.7,500,0.8),
    t(1700,0.5,'triangle',0.1,0,-1200),
    t(60,0.9,'sawtooth',0.4,0,-30)
  ],
  mirrorThud:[t(60,0.25,'sawtooth',0.28,0,-30),n(0.3,0.5,170,0.7)],
  mirrorHeartbeat:(p,{dist})=>{p.tone(48,0.15,'sine',0.26*dist+0.03);p.noise(0.14,0.22*dist+0.02,110,0.8)},
  mirrorThudEnd:[n(0.3,0.4,200,0.7),t(55,0.4,'sine',0.25)],
  theaterBlip:(p,{f,when})=>{p.tone(f,0.14,'triangle',0.13,when||0,f*0.45);p.tone(f*1.5,0.1,'sine',0.05,when||0)},
  theaterSlam:[n(0.3,0.55,160,0.7),t(70,0.25,'square',0.25,0.02,-30)],
  theaterSwitch:[
    t(1900,0.03,'square',0.2,0.25),
    n(0.04,0.5,3600,3),
    t(820,0.05,'square',0.22,0.36,-200),
    n(0.06,0.5,1800,2)
  ],
  doorRattle:[n(0.12,0.3,260,2),t(110,0.1,'square',0.12)],
  bathTap:[n(0.18,0.12,2600,0.8),n(0.12,0.08,1400,0.6)],
  bathBuzz:[t(392,0.25,'sawtooth',0.06,0,-150),t(330,0.3,'square',0.04,0.08,-120)],
  bathDone:[t(784,0.2,'triangle',0.06),t(1046,0.3,'triangle',0.06,0.12),n(0.1,0.15,1200,2,0.3)],
  bathFlush:[n(1.6,0.22,500,0.5),n(1.2,0.1,2400,0.7),t(180,1.2,'sine',0.05,0.1,-90)],
  bathHandle:[t(110,0.2,'square',0.05),n(0.25,0.12,600,1)],
  bathBolt:[n(0.12,0.2,900,2),t(220,0.08,'square',0.05,0.05)],
  stillwoodChime:[t(494,0.5,'sine',0.03,0,-160),t(740,0.7,'sine',0.014,0.1)],
  stillwoodPing:[t(1750,.15,'sine',.022,0,360),t(2400,.11,'sine',.017,.2,-330)],
  honeyVoice:(p,{angry})=>{p.tone(angry?77:197,0.32,'triangle',angry?0.11:0.08,0,angry?-34:62);
    p.noise(0.26,0.05,angry?230:670,0.95)},
  neonPop:[t(260,0.09,'triangle',0.05,0,420),n(0.05,0.06,1400,1.6)],
  // the Neon Run's music, a sixteenth at a time: kick, bass and a run of notes that changes with the place (0 city, 1 jungle, 2 space, 3 the hall)
  neonGroove:({tone,noise},{i=0,z=0,fight=false,v=1}={})=>{
    const k=i%16,bar=Math.floor(i/16)%4,root=(fight?[41.2,41.2,49,46.25]:[[55,43.65,49,41.2],[49,58.27,43.65,49],[43.65,55,36.71,49],[41.2,41.2,49,46.25]][z])[bar],up=n=>root*Math.pow(2,n/12);
    if(k%4===0){tone(118,0.16,'sine',0.13*v,0,-78);noise(0.02,0.05*v,2600,1.2)}
    if(k%8===4)noise(0.11,0.07*v,1500,0.8);if(k%2===1)noise(0.025,0.022*v,7600,1.6);
    if([0,3,6,8,11,14].includes(k)||fight&&k%2===0)tone(up(k===14?12:k===11?7:0)*2,0.13,'sawtooth',0.036*v,0,-6);
    const run=[[0,7,12,15,12,7,19,15],[0,5,7,12,10,7,5,14],[0,12,7,19,14,24,19,12],[0,1,7,8,12,8,7,1]][fight?3:z];if(k%2===0||z===2)tone(up(run[(i+(z===2?i>>3:0))%8]+36),z===1?0.2:0.1,z===1?'sine':'square',(z===1?0.03:0.0125)*v);
    if(k===0)for(const n of [0,3,7])tone(up(n+24),1.7,'triangle',0.011*v);
  },
  neonFanfare:[t(392,0.15,'square',0.05,0.1),t(523,0.15,'square',0.05,0.25),t(784,0.3,'square',0.05,0.4)],
  neonComet:[n(0.25,0.2,2500,1),t(880,0.12,'triangle',0.06,0,400)],
  neonBossHit:[t(140,0.15,'sawtooth',0.06,0,-60),n(0.1,0.12,1200,1.5)],
  neonBossDown:[
    t(90,1.4,'sawtooth',0.12,0,-60),
    n(1.4,0.3,500,0.5),
    t(392,0.15,'square',0.05,0.5),
    t(523,0.15,'square',0.05,0.65),
    t(784,0.4,'square',0.05,0.8)
  ],
  neonShot:[t(1400,0.09,'square',0.035,0,-1100),n(0.05,0.05,5000,2)],
  neonStart:[
    t(523,0.18,'triangle',0.08),
    t(659,0.18,'triangle',0.08,0.15),
    t(784,0.18,'triangle',0.08,0.3),
    t(1046,0.4,'triangle',0.08,0.45)
  ],
  neonBell:[t(880,0.4,'sine',0.06),t(1320,0.6,'sine',0.04,0.05)],
  neonBoss:[t(70,1.6,'sawtooth',0.1,0,-25),n(1.8,0.2,400,0.5)],
  neonThrow:[n(0.4,0.08,600,1),t(300,0.5,'sawtooth',0.03,0,-200)],
  neonCrash:[n(0.6,0.35,700,0.6),t(60,0.5,'sine',0.25)],
  rangerLaunch:[t(95,0.8,'square',0.095,0,490),n(0.5,0.15,1350,1)],
  rangerBeep:[t(145,0.28,'triangle',0.08),t(205,0.24,'triangle',0.07,0.19)],
  rangerBlast:[n(2.5,0.31,125,0.85),t(48,1.2,'sine',0.17,0,-17)],
  monolithRoar:[
    t(690,1.6,'sawtooth',.105,0,-310,-.64),
    t(926,1.65,'sawtooth',.1,0,-420,.63),
    t(427,1.67,'square',.072,0,-130,0),
    n(1.7,.15,1550,.8)
  ],
  // the riddle floor: a loose stone cracks under a foot, then drops into the dark; an honest stone answers with a low knock
  riddleCrack:[n(0.18,0.32,900,1.2),n(0.3,0.18,240,0.8),t(70,0.2,'square',0.1,0,-20)],
  riddleDrop:[n(0.9,0.4,180,0.7),t(55,1.1,'sawtooth',0.22,0,-30),n(1.4,0.12,90,0.6,0.5)],
  riddleSolid:[t(98,0.16,'sine',0.14),n(0.06,0.08,420,1.4)],
  riddleFall:[n(1.6,0.5,500,0.5),t(320,1.5,'sawtooth',0.12,0,-260)],
  riddleOpen:[n(0.6,0.3,140,0.8),t(196,0.5,'triangle',0.14,0.1),t(294,0.7,'triangle',0.12,0.3)],
  // the lamp works: the Floodwarden's lens heating up as it finds you, the lock, the burn, and its heavy steps
  lampWarm:({tone},{k})=>{tone(160+k*520,0.12,'sawtooth',0.03+0.08*k,0,40)},
  lampLock:[t(880,0.12,'square',0.16),t(660,0.12,'square',0.16,0.13),t(880,0.12,'square',0.16,0.26),n(0.5,0.3,3200,0.8,0.3)],
  lampBurn:[n(1.2,0.9,2600,0.5),n(1.0,0.6,400,0.7),t(140,1.0,'sawtooth',0.4,0,-90)],
  lampStep:({tone,noise},{v})=>{noise(0.12,0.22*v,140,0.9);tone(48,0.18,'sine',0.25*v,0,-12)},
};
