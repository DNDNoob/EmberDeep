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
  aritorAnvil:(p,o={})=>{const v=o.vol??1,f=1180+Math.random()*60;p.tone(f,0.45,'sine',0.05*v);p.tone(f*2.76,0.22,'sine',0.025*v);p.noise(0.03,0.09*v,3400,1.4)},
  aritorBoots:(p,o={})=>{const v=o.vol??1;p.noise(0.07,0.07*v,380,1);p.noise(0.05,0.035*v,1900,0.8,0.01);for(let i=0;i<3;i++)p.tone(3100+Math.random()*1800,0.03,'triangle',0.007*v,0.02+i*0.025)},
  aritorLute:(p,o={})=>{const v=o.vol??1,S=[220,247,294,330,370,440,494],k=Math.random()*3|0;[0,2,4,3,5,4,2,1].forEach((d,i)=>{const f=S[(d+k)%S.length];p.tone(f,0.55,'triangle',0.04*v,i*0.26);p.tone(f*2,0.25,'sine',0.012*v,i*0.26);if(!(i%4))p.tone(f/2,0.9,'sine',0.028*v,i*0.26)})},
  aritorLaugh:(p,o={})=>{const v=o.vol??1,f=220+Math.random()*240;for(let i=0;i<4+(Math.random()*3|0);i++)p.tone(f*(1-i*0.035),0.09,'sawtooth',0.012*v,i*0.14,-50)},
  aritorHawker:(p,o={})=>{const v=o.vol??1,f=300+Math.random()*180;p.tone(f,0.5,'triangle',0.03*v,0,f*0.35);p.tone(f*1.5,0.7,'triangle',0.028*v,0.5,-f*0.5)},
  islandCluck:(p,o={})=>{const v=o.vol??1,f=560+Math.random()*160;for(let i=0;i<2+(Math.random()*3|0);i++)p.tone(f*(1+0.1*Math.random()),0.06,'triangle',0.030*v,i*0.17,-160)},
  islandLatch:[t(210,0.05,'triangle',0.10,0,-60),n(0.05,0.14,1500,1.6),n(0.12,0.12,260,0.8,0.03)],
  islandDial:p=>{for(let i=0;i<7;i++){p.noise(0.16,0.05+0.02*Math.random(),220+30*i+Math.random()*60,1.4,i*0.13);p.tone(58+Math.random()*8,0.12,'triangle',0.05,i*0.13)}p.tone(523,2.4,'sine',0.055,1.0);p.tone(784,2.0,'sine',0.035,1.06);p.tone(1318,1.6,'sine',0.018,1.12)},
  // Aritor: a bronze bell (o.n strokes, o.vol for distance), the Tryst dial's three rings, the marble door, a cart's iron wheels, a padayipm
  aritorBell:(p,o={})=>{const v=o.vol??1;for(let i=0;i<(o.n||1);i++){const w=i*1.7;p.tone(196,3.2,'sine',0.085*v,w);p.tone(392,2.4,'sine',0.040*v,w);p.tone(470,1.8,'sine',0.022*v,w);p.tone(587,1.2,'sine',0.014*v,w);p.noise(0.05,0.03*v,2600,1.5,w)}},
  // the metal dragon (src/aritor/dragon-ride.js): stepping on its plates, the stone waking as it lifts, one stroke of the wings, air going by, setting down, a scrape, and no
  aritorDragonOn:[t(170,0.16,'triangle',0.06,0,-30),n(0.06,0.09,1500,1.4,0.02),t(1240,0.5,'sine',0.012,0.05),n(0.08,0.07,700,1,0.22)],
  aritorDragonUp:p=>{p.tone(74,2.0,'sine',0.10,0,70);p.tone(148,2.2,'sine',0.045,0.05,150);p.tone(444,2.4,'sine',0.012,0.2,220);p.noise(0.9,0.12,320,0.6);for(let i=0;i<7;i++)p.tone(1500+Math.random()*900,0.05,'triangle',0.012,0.05+i*0.06)},
  aritorDragonWing:(p,o={})=>{const v=o.vol??1;p.noise(0.42,0.13*v,230+Math.random()*50,0.7);p.noise(0.30,0.05*v,900,0.6,0.05);p.tone(66,0.5,'sine',0.05*v,0,-14);p.tone(1850+Math.random()*500,0.05,'triangle',0.007*v,0.12)},
  aritorDragonWind:(p,o={})=>{const v=o.vol??1;p.noise(1.1,0.075*v,520+500*v+Math.random()*120,0.5)},
  aritorDragonLand:p=>{p.tone(210,1.5,'sine',0.045,0,-110);p.tone(105,1.7,'sine',0.06,0,-40)},
  aritorDragonDown:p=>{for(let i=0;i<4;i++){p.noise(0.10,0.13,260+i*40,0.9,i*0.075);p.tone(118-i*8,0.16,'triangle',0.07,i*0.075,-30)}p.tone(1320,0.4,'sine',0.010,0.1);p.noise(0.6,0.05,420,0.5,0.25);p.tone(70,0.9,'sine',0.05,0.1,-25)},
  aritorDragonBump:(p,o={})=>{const v=o.vol??1;p.noise(0.28,0.20*v,900,0.8);p.tone(140,0.35,'sawtooth',0.035*v,0,-60);p.tone(980,0.7,'triangle',0.02*v,0.02);p.tone(1470,0.5,'triangle',0.012*v,0.03)},
  aritorDragonNo:[t(150,0.22,'triangle',0.06,0,-30),t(112,0.35,'triangle',0.06,0.16,-20)],
  aritorHouseDoor:(p,o={})=>{const v=o.vol??1;p.noise(0.22,0.035*v,520,0.8);p.tone(150,0.28,'triangle',0.022*v,0.02,-40);p.noise(0.05,0.03*v,1700,1.5,0.3)},
  aritorDial:p=>{for(let i=0;i<6;i++){p.noise(0.03,0.11,2400+i*130,3,i*0.11);p.tone(150+i*14,0.06,'triangle',0.05,i*0.11)}p.tone(660,1.6,'sine',0.045,0.72);p.tone(990,1.2,'sine',0.022,0.76)},
  aritorDoor:[n(0.9,0.12,220,0.7),t(98,0.9,'triangle',0.08,0,-30),t(740,1.6,'sine',0.028,0.25),t(1108,1.3,'sine',0.014,0.32),n(0.06,0.14,900,1.4,0.75)],
  aritorCart:(p,o={})=>{const v=o.vol??1;p.noise(0.4,0.05*v,140+Math.random()*60,0.8);p.noise(0.06,0.04*v,700+Math.random()*500,2,Math.random()*0.3);if(Math.random()<0.3)p.tone(330+Math.random()*90,0.14,'sawtooth',0.008*v,0.1,60)},
  // a bruskav's broad feet on the paving
  aritorHooves:(p,o={})=>{const v=o.vol??1;for(const [w,k] of [[0,1],[0.09,0.7]]){p.noise(0.07,0.11*v*k,240+Math.random()*80,1.4,w);p.noise(0.02,0.035*v*k,1500+Math.random()*400,2,w)}},
  // a shod horse: a sharper knock than the bruskav's, two beats close together at the trot
  aritorTrot:(p,o={})=>{const v=o.vol??1;for(const w of o.fast?[0,0.31]:[0,0.24]){p.noise(0.03,0.06*v,1150+Math.random()*350,3,w);p.tone(420+Math.random()*60,0.045,'triangle',0.016*v,w,-120)}},
  aritorChirp:(p,o={})=>{const v=o.vol??1,f=1900+Math.random()*700;for(let i=0;i<2+(Math.random()*3|0);i++)p.tone(f*(1+0.08*i),0.07,'triangle',0.028*v,i*0.1,500)},
  // the animals of Setil (src/aritor/fauna/)
  aritorBleat:(p,o={})=>{const v=o.vol??1,f=430+Math.random()*170;for(let i=0;i<5;i++)p.tone(f*(1-0.02*i),0.09,'sawtooth',0.016*v,i*0.075,i&1?-26:22)},
  aritorGrunt:(p,o={})=>{const v=o.vol??1;for(let i=0;i<1+(Math.random()*3|0);i++){p.tone(105+Math.random()*30,0.10,'sawtooth',0.030*v,i*0.17,-28);p.noise(0.09,0.030*v,420,1.4,i*0.17)}},
  aritorSnort:(p,o={})=>{const v=o.vol??1;p.noise(0.34,0.06*v,620+Math.random()*200,0.8);p.noise(0.22,0.03*v,1700,1.2,0.05)},
  // two fingers in the mouth: up, a dip, and up again
  aritorWhistle:p=>{for(const [f,g] of [[1,0.05],[2.01,0.008]]){p.tone(1500*f,0.20,'sine',g,0,900*f);p.tone(2350*f,0.10,'sine',g,0.19,-620*f);p.tone(1800*f,0.42,'sine',g,0.30,1050*f)}p.noise(0.6,0.010,5200,2.5)},
  // leather, a buckle, and a weight that settles
  aritorSaddle:p=>{p.tone(150,0.16,'triangle',0.05,0,-40);p.noise(0.14,0.07,760,1.1,0.02);p.noise(0.03,0.05,2900,3,0.16);p.tone(1450,0.09,'sine',0.012,0.17);p.noise(0.2,0.05,320,0.8,0.2)},
  aritorBray:(p,o={})=>{const v=o.vol??1;for(let i=0;i<4;i++){p.tone(620-i*30,0.26,'sawtooth',0.018*v,i*0.62,-90);p.tone(240-i*12,0.30,'sawtooth',0.026*v,0.28+i*0.62,-50)}},
  aritorBark:(p,o={})=>{const v=o.vol??1,f=330+Math.random()*110;for(let i=0;i<1+(Math.random()*3|0);i++){p.tone(f*1.2,0.10,'sawtooth',0.030*v,i*0.26,-f*0.5);p.noise(0.07,0.035*v,900,1.2,i*0.26)}},
  // a flomgogem's or a tree osk's long call through the woods
  aritorHowl:(p,o={})=>{const v=o.vol??1,f=190+Math.random()*40;p.tone(f,0.7,'triangle',0.045*v,0,90);p.tone(f*1.45,1.5,'triangle',0.050*v,0.6,-60);p.tone(f*2.9,1.3,'sine',0.010*v,0.65,-110)},
  aritorFlutter:(p,o={})=>{const v=o.vol??1;for(let i=0;i<7;i++)p.noise(0.045,0.020*v,2600+Math.random()*1400,1.6,i*0.055)},
  // a small wild dragon: a rising rasp and a click of the throat
  aritorDragon:(p,o={})=>{const v=o.vol??1,f=560+Math.random()*180;p.tone(f,0.32,'sawtooth',0.022*v,0,260);p.tone(f*1.6,0.42,'triangle',0.020*v,0.22,-320);p.noise(0.5,0.030*v,1900,1.1,0.08);for(let i=0;i<3;i++)p.noise(0.02,0.030*v,1300,3,0.62+i*0.07)},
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
  // Aritor's street events (src/aritor/events/): wordless voices, the ball, the arena from far off
  aritorBall:(p,o={})=>{const v=o.vol??1;p.tone(130,0.12,'sine',0.14*v,0,-50);p.noise(0.05,0.08*v,600,1)},
  aritorKick:(p,o={})=>{const v=o.vol??1;p.tone(170,0.1,'triangle',0.16*v,0,-90);p.noise(0.06,0.14*v,900,1.2)},
  aritorKidLaugh:(p,o={})=>{const v=o.vol??1,f=520+Math.random()*260;for(let i=0;i<4;i++)p.tone(f*(1+(i&1)*0.08),0.08,'triangle',0.04*v,i*0.11,-90)},
  aritorCheer:(p,o={})=>{const v=o.vol??1;for(let k=0;k<3;k++){const f=480+k*110+Math.random()*60;p.tone(f,0.45,'triangle',0.035*v,k*0.07,f*0.35)}},
  aritorKidShout:(p,o={})=>{const v=o.vol??1,f=560+Math.random()*180;p.tone(f,0.22,'sawtooth',0.022*v,0,f*0.3);p.tone(f*0.9,0.3,'sawtooth',0.02*v,0.26,-f*0.3)},
  aritorPlank:p=>{p.tone(150+Math.random()*50,0.07,'triangle',0.05,0,-60);p.noise(0.06,0.055,620+Math.random()*260,0.9);p.noise(0.05,0.018,2100,0.7,0.02)},
  aritorShout:(p,o={})=>{const v=o.vol??1,f=200+Math.random()*90;p.tone(f,0.28,'sawtooth',0.05*v,0,f*0.3);p.noise(0.18,0.03*v,900,1.5)},
  aritorCrash:(p,o={})=>{const v=o.vol??1;p.noise(0.5,0.3*v,320,0.8);p.tone(90,0.4,'triangle',0.14*v,0,-30);for(let i=0;i<7;i++)p.noise(0.05,0.07*v,500+Math.random()*700,2,0.2+i*0.07)},
  aritorChime:(p,o={})=>{const v=o.vol??1;p.tone(880,1.4,'sine',0.035*v);p.tone(1320,0.9,'sine',0.016*v,0.02)},
  aritorShade:(p,o={})=>{const v=o.vol??1;p.noise(0.25,0.06*v,1500,2);p.tone(240,0.12,'square',0.025*v,0.22)},
  aritorStory:(p,o={})=>{const v=o.vol??1,S=[196,233,262,311,349];const k=Math.random()*3|0;[0,1,2].forEach(i=>{p.tone(S[(k+i*2)%5],1.3,'sine',0.035*v,i*0.45);p.tone(S[(k+i*2)%5]*2,0.8,'triangle',0.008*v,i*0.45)})},
  // the Bard's three strings (n: which phrase), his powder in the fire (kind: which), how he comes and how he goes, and the people round him
  aritorThreeString:(p,o={})=>{const v=o.vol??1,A=[220,293.7,329.6],D=[1,1.125,1.2,1.335,1.5,1.782,2],P=[[0,4,6,4,3,2],[4,6,5,4,2,0],[2,3,4,6,4,3],[0,2,4,3,2,0]][(o.n||0)%4];P.forEach((d,i)=>{const f=A[0]*D[d],w=i*0.4+(i>3?0.12:0);for(const [m,g,l] of [[1,0.05,1.3],[2.003,0.02,0.7],[3.01,0.009,0.4]])p.tone(f*m,l,'triangle',g*v,w);p.noise(0.02,0.02*v,2600,2,w);if(i%2===0){p.tone(A[0]/2,1.6,'triangle',0.03*v,w);p.tone(A[i%4?1:2]/2,1.4,'sine',0.02*v,w+0.03)}});p.tone(A[0]*D[P.at(-1)]*2,2.6,'sine',0.012*v,2.3)},
  aritorPowder:(p,o={})=>{const v=o.vol??1,k=o.kind||0;p.noise(0.12,0.2*v,900,0.7);p.noise(1.5,0.16*v,k===2||k===3?260:520,0.5,0.04);p.tone(k===3?70:96,1.1,'sine',0.13*v,0.02,-40);for(let i=0;i<12;i++)p.noise(0.03,0.06*v,2200+Math.random()*2600,3,0.1+Math.random()*1.1);if(k<2)[660,990,1320].forEach((f,i)=>p.tone(f,1.8,'sine',0.014*v,0.12+i*0.09))},
  aritorFlash:(p,o={})=>{const v=o.vol??1;p.noise(0.5,0.16*v,1600,0.6);p.tone(196,1.6,'sine',0.06*v,0,196);[784,1176,1568].forEach((f,i)=>p.tone(f,1.9,'sine',0.018*v,0.05+i*0.05))},
  aritorFire:(p,o={})=>{const v=o.vol??1;p.noise(1.3,0.045*v,300,0.6);for(let i=0;i<5;i++)p.noise(0.02,0.05*v,1500+Math.random()*2200,3,Math.random()*1.2)},
  // a duel's swords and staves (hard: both lean on it), and knuckles on a street door
  aritorBlades:(p,o={})=>{const v=o.vol??1,f=1500+Math.random()*500;p.noise(0.05,0.12*v,5200,2.5);p.tone(f,0.34,'triangle',0.05*v);p.tone(f*1.52,0.26,'sine',0.03*v,0.005);if(o.hard){p.noise(0.5,0.05*v,3600,3,0.06);p.tone(f*0.8,0.5,'triangle',0.02*v,0.08,-120)}},
  aritorStaves:(p,o={})=>{const v=o.vol??1,f=300+Math.random()*90;p.tone(f,0.09,'triangle',0.15*v,0,-90);p.tone(f*2.3,0.05,'square',0.025*v,0,-160);p.noise(0.05,0.16*v,1300,1.8);if(o.hard)p.noise(0.4,0.05*v,520,1.2,0.05)},
  aritorDoorKnock:(p,o={})=>{const v=o.vol??1;for(let i=0;i<3;i++){p.tone(135,0.08,'triangle',0.12*v,i*0.3,-40);p.noise(0.035,0.10*v,620,1.4,i*0.3)}},
  aritorGasp:(p,o={})=>{const v=o.vol??1;for(let k=0;k<5;k++){const f=230+k*55+Math.random()*50;p.tone(f,0.5,'triangle',0.016*v,k*0.05+Math.random()*0.1,f*0.25);p.noise(0.3,0.012*v,1300+k*200,1.5,k*0.05)}},
  aritorClap:(p,o={})=>{const v=o.vol??1;p.noise(0.05,0.22*v,1500,1);p.noise(1.8,0.09*v,420,0.5,0.05);for(let i=0;i<34;i++)p.noise(0.028,(0.03+Math.random()*0.03)*v,1200+Math.random()*900,1.6,0.9+Math.random()*2.6)},
  aritorLeaves:(p,o={})=>{const v=o.vol??1;p.noise(2.6,0.06*v,2600,0.5);for(let i=0;i<16;i++)p.noise(0.05,0.025*v,3000+Math.random()*2500,2,0.2+Math.random()*2.6);p.tone(440,2.4,'sine',0.02*v,0.1,-150)},
  aritorDice:(p,o={})=>{const v=o.vol??1;for(let i=0;i<6;i++)p.noise(0.025,0.09*v,2200+Math.random()*1400,3,i*0.06+Math.random()*0.02)},
  aritorCoin:(p,o={})=>{const v=o.vol??1;p.noise(0.3,0.1*v,1400,0.8);p.tone(2100,0.25,'sine',0.04*v,0,-300);p.tone(520,0.2,'sine',0.05*v,0.05,400)},
  // the Kirodon (src/aritor/arena/): bellows and the great horns (o.n: which of them; the last is long), the three notes sung after, the horn of the
  // coward, the pulleys that free the cells, a blow that lands, and all the people in the seats
  aritorBellows:(p,o={})=>{const v=o.vol??1;for(let i=0;i<3;i++){p.noise(1.1,0.10*v,240,0.6,i*1.25);p.noise(0.5,0.05*v,700,0.7,i*1.25+0.9)}},
  aritorArenaHorn:(p,o={})=>{const v=o.vol??1,L=o.n===4?4.6:o.n===3?3.2:2.2;for(let r=0;r<(o.n===2?2:1);r++)for(const [f,g] of [[82,0.15],[123,0.10],[164,0.07],[246,0.03]])p.tone(f*0.98,L,'sawtooth',g*v,r*2.0,f*0.03)},
  aritorAnthem:(p,o={})=>{const v=o.vol??1;[[196,0],[262,1.5],[220,3.0]].forEach(([f,w])=>{for(let k=0;k<5;k++)p.tone(f*(k%2?0.5:1)*(0.99+Math.random()*0.02),1.7,'sawtooth',0.017*v,w+Math.random()*0.09,0);p.tone(f*1.5,1.5,'triangle',0.012*v,w+0.05)})},
  aritorCoward:(p,o={})=>{const v=o.vol??1;for(let i=0;i<3;i++){p.tone(311,0.62,'sawtooth',0.075*v,i*0.72,-95);p.tone(208,0.62,'square',0.03*v,i*0.72,-64)}},
  aritorPulleys:(p,o={})=>{const v=o.vol??1;for(let i=0;i<9;i++){p.noise(0.06,0.11*v,1500+Math.random()*900,1.6,i*0.13);p.tone(150+Math.random()*40,0.08,'triangle',0.05*v,i*0.13,-40)}for(let i=0;i<7;i++){p.noise(0.05,0.16*v,2300+Math.random()*900,1.8,1.25+i*0.05);p.tone(520+Math.random()*200,0.12,'triangle',0.05*v,1.25+i*0.05,-180)}p.tone(330,0.9,'sawtooth',0.012*v,1.6,-120)},
  aritorStrike:(p,o={})=>{const v=o.vol??1;p.noise(0.07,0.20*v,520,0.9);p.tone(120,0.12,'triangle',0.14*v,0,-60);p.noise(0.05,0.07*v,2200,1.2,0.01);if(o.hard)p.tone(66,0.22,'sine',0.14*v,0.01,-24)},
  // Vreh's Valley: a bow let go, an arrow in the sand, the hatch flung open, and the panther (o.low: only a growl)
  aritorBow:(p,o={})=>{const v=o.vol??1;p.tone(210,0.12,'triangle',0.10*v,0,-90);p.noise(0.10,0.10*v,1900,1.4,0.01)},
  aritorArrow:(p,o={})=>{const v=o.vol??1;p.noise(0.05,0.14*v,900,1);p.tone(300,0.09,'triangle',0.05*v,0,-120)},
  aritorSkotter:(p,o={})=>{const v=o.vol??1,L=o.low?0.7:0.9;for(const [f,g] of [[84,0.13],[127,0.07]])p.tone(f*(0.96+Math.random()*0.08),L,'sawtooth',g*v*(o.low?0.45:1),0,o.low?-18:26);p.noise(L*0.8,(o.low?0.16:0.12)*v,o.low?700:480,0.7,0.02);if(!o.low)p.noise(0.4,0.10*v,900,0.8,0.55)},
  aritorTimber:(p,o={})=>{const v=o.vol??1;for(let i=0;i<7;i++){p.noise(0.07,0.20*v,1300+Math.random()*900,1.1,i*0.17+Math.random()*0.08);p.tone(150+Math.random()*90,0.14,'triangle',0.09*v,i*0.18,-60)}p.noise(0.8,0.34*v,260,0.6,1.75);p.tone(58,0.9,'sine',0.30*v,1.75,-24);for(let i=0;i<8;i++)p.noise(0.08,0.12*v,600+Math.random()*900,0.9,1.9+i*0.09)},
  aritorFlood:(p,o={})=>{const v=o.vol??1;for(const [f,d] of [[196,0],[207.6,0.1],[311,0.25],[293.7,0.4],[415,0.6],[98,0]])p.tone(f*(0.99+Math.random()*0.02),4.2,'sine',0.045*v,d,f*0.12);p.noise(4.6,0.10*v,520,0.5);p.noise(3.2,0.07*v,1700,0.8,0.5);p.tone(61,4.4,'sine',0.16*v,0,-14)},
  aritorHatch:(p,o={})=>{const v=o.vol??1;p.noise(0.25,0.26*v,300,0.6);p.tone(74,0.4,'sine',0.26*v,0,-30);p.noise(0.9,0.09*v,1500,0.5,0.12);p.noise(0.18,0.18*v,420,0.8,0.42);p.tone(90,0.3,'triangle',0.12*v,0.42,-30)},
  aritorPanther:(p,o={})=>{const v=o.vol??1,L=o.low?1.1:1.5;for(const [f,g] of [[68,0.13],[91,0.10],[139,0.05]])p.tone(f*(0.97+Math.random()*0.06),L,'sawtooth',g*v*(o.low?0.7:1),0,o.low?-14:-32);p.noise(L,0.12*v,420,0.6);for(let i=0;i<(o.low?16:9);i++)p.noise(0.05,0.07*v,260,0.9,i*L/(o.low?17:10));if(!o.low)p.noise(0.8,0.10*v,1300,0.6,0.12)},
  // the Tega School: somebody's heart before a blow, wood through the air, a big man coming down, and the well while the arispring fills it
  aritorHeart:(p,o={})=>{const v=o.vol??1;for(const [w,g] of [[0,1],[0.19,0.7]]){p.tone(58,0.16,'sine',0.34*g*v,w,-18);p.noise(0.05,0.06*g*v,140,0.8,w)}},
  aritorWhoosh:(p,o={})=>{const v=o.vol??1;p.noise(0.22,0.16*v,1500,0.9);p.noise(0.14,0.08*v,700,0.8,0.05)},
  aritorThud:(p,o={})=>{const v=o.vol??1;p.tone(62,0.30,'sine',0.30*v,0,-26);p.noise(0.18,0.20*v,260,0.7);p.noise(0.35,0.05*v,1100,0.6,0.06)},
  aritorSkizat:(p,o={})=>{const v=o.vol??1;p.tone(190,0.5,'sawtooth',0.05*v,0,140);p.tone(330,0.7,'triangle',0.09*v,0.32,-190);p.noise(0.6,0.05*v,900,0.7,0.3)},
  aritorWell:(p,o={})=>{const v=o.vol??1;p.noise(2.7,0.10*v,900,0.45);p.noise(2.7,0.06*v,2600,0.7);for(let i=0;i<8;i++)p.tone(520+Math.random()*700,0.07,'sine',0.012*v,Math.random()*2.4,180)},
  aritorSeats:(p,o={})=>{const v=o.vol??1;p.noise(4.2,0.10*v,520,0.45);p.noise(4.2,0.05*v,1150,0.6,0.2);for(let i=0;i<10*v;i++)p.tone(170+Math.random()*260,0.7+Math.random()*0.9,'sawtooth',0.006*v,Math.random()*3,(Math.random()-0.3)*80)},
  aritorHorn:(p,o={})=>{const v=o.vol??1,a=o.pan||0;for(const [f,g] of [[73,0.16],[110,0.1],[147,0.05]])p.tone(f,2.4,'sawtooth',g*v,0,4,a)},
  aritorRoar:(p,o={})=>{const v=o.vol??1,a=o.pan||0;for(let i=0;i<14;i++)p.tone(150+Math.random()*260,1.1+Math.random(),'sawtooth',0.012*v,Math.random()*0.7,(Math.random()-0.35)*90,a);p.noise(1.8,0.07*v,520,0.5)},
};
