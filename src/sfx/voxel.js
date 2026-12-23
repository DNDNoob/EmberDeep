// Sound table: voxel worlds (src/voxel/): what each kind of material sounds like when it breaks or lands. See docs/sound.md.
import {t,n} from './steps.js';

export const VOXEL={
  voxelStone:[n(0.09,0.28,1400,2),t(150,0.08,'square',0.07,0,-60)],
  voxelWood:[n(0.08,0.2,700,1.5),t(210,0.09,'triangle',0.14,0,-90)],
  voxelDirt:[n(0.12,0.24,320,0.9)],
  voxelSand:[n(0.18,0.16,3200,0.6)],
  voxelLeaf:[n(0.14,0.13,5200,0.8),n(0.08,0.08,2600,1,0.04)],
  voxelSplash:[n(0.25,0.22,1100,0.7),n(0.2,0.12,3400,1,0.05),t(420,0.12,'sine',0.06,0,-250)],
  voxelSplat:[n(0.1,0.26,240,1.2),t(110,0.1,'sine',0.1,0,-40)],
  voxelDrip:({tone},{v=1}={})=>{tone(820+Math.random()*420,0.05,'sine',0.05*v,0,-380)},
  voxelThrow:[n(0.16,0.1,900,0.8)],
  voxelCrackle:({noise},{v=1}={})=>{for(let i=0;i<4;i++)noise(0.03,(0.05+Math.random()*0.09)*v,1800+Math.random()*3000,3,Math.random()*0.45)},
  voxelHiss:[n(0.5,0.18,5600,0.7)],
  voxelCraft:[t(230,0.08,'triangle',0.16,0,-60),t(260,0.08,'triangle',0.16,0.16,-60),t(520,0.16,'triangle',0.12,0.34),n(0.1,0.14,900,1.5,0.34)],
  voxelPlace:[n(0.04,0.12,1500,2),t(330,0.05,'square',0.05,0,-90)],
  voxelPouch:[n(0.12,0.1,600,0.8),n(0.08,0.07,1200,1,0.07)],
  voxelClink:[t(1180,0.14,'triangle',0.09,0,-70),t(1760,0.1,'sine',0.05,0.01),n(0.04,0.14,3200,2)],
  voxelShatter:[n(0.35,0.4,5200,0.9),t(1900,0.12,'triangle',0.09,0.02,-500),t(2600,0.1,'sine',0.06,0.07,-700),n(0.25,0.2,3000,1.2,0.09)],
  voxelKnock:[t(105,0.07,'square',0.09,0,-45),n(0.05,0.14,520,2)],
  voxelFired:[n(0.5,0.16,2600,0.8),t(392,0.14,'triangle',0.1,0.1),t(587,0.2,'triangle',0.09,0.24)],
  voxelSplinter:[n(0.3,0.4,1600,1),t(180,0.25,'sawtooth',0.14,0,-120)],
  // a big piece giving way, and coming down: `v` (0..1) is how heavy it is
  voxelCreak:({tone,noise},{v=0.5}={})=>{
    for(let i=0;i<3+v*5;i++){const at=i*(0.09+Math.random()*0.07);tone(120-v*55+Math.random()*40,0.11,'sawtooth',0.04+v*0.07,at,30);noise(0.04,0.05+v*0.1,900+Math.random()*900,3,at)}
  },
  voxelThud:({tone,noise},{v=0.5}={})=>{
    tone(95-v*50,0.18+v*0.35,'sine',0.12+v*0.3,0,-25);noise(0.12+v*0.35,0.14+v*0.3,260-v*120,0.8);noise(0.1,0.07+v*0.1,1400,1.2,0.04);
  },
};
