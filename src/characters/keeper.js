// The Keeper: an old man in a robe with a staff and lantern, the safe room's shopkeeper. The sculpted body is the recipe KEEPER (src/npc_recipes.js,
// baked by the NPC kit, drawn through ctx.drawRecipe); the staff, lantern and belt gem are primitives. Until the bake is done (or with ?npc=classic)
// the old all-primitive Keeper is drawn instead. The idle (breathing, blinking, turning to look at you) comes from index.js; this file holds the pose.
import {KEEPER,bakeRecipe} from '../assets/characters.js';
import {sway} from '../lib/anim.js';
import {humanoidFrames} from './frames.js';

let GRIP_DBG=null;
/** Where the staff hand and sleeve mouth ended up in the last sculpted draw (tools/npc_grip.mjs reads it through window.__game.gripProbe). */
export const gripDebug=()=>GRIP_DBG;

// The sculpted Keeper: recipe KEEPER in src/npc_recipes.js, posed here; the staff and lantern stay primitive.
function sculpt(n,B,t,ph,breath,br,blink,jaw,nod,out,lod,ctx){
  const {seg,ball,slab,subF,fpt,m3}=ctx;
  const K=bakeRecipe(KEEPER),A=K.anchors,fr=humanoidFrames(KEEPER,n,B,t,ph,breath,nod,jaw,ctx),U=fr.U0;
  const S=KEEPER.proportions.height||1,q3=(x,y,z)=>[x*S,y*S,z*S]; // props are authored at 1:1 and scaled with the figure
  const wood=[0.3,0.2,0.12,6];
  // The grip is locked: the staff stands on the floor and the hand sits at a fixed point of the figure's base frame (U0 has no breathing),
  // so the hand never slides along the rod. The arm absorbs the torso's breathing instead: the sleeve/arm frame 'arm0' is U turned about
  // the shoulder so the wrist stays on the hand (one-bone aim, an error of a mm or two at the cuff).
  const g=A.gripAt,hw=fpt(U,q3(g[0],g[1],g[2]));
  fr.grip={p:hw,R:m3(B.R,A.gripR)};
  {const s0=fpt(fr.U,q3(...A.shoulder0)),w0=fpt(fr.U,q3(g[0],g[1],g[2])),a=[w0[0]-s0[0],w0[1]-s0[1],w0[2]-s0[2]],b=[hw[0]-s0[0],hw[1]-s0[1],hw[2]-s0[2]],la=Math.hypot(...a),lb=Math.hypot(...b);
    const ax=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sn=Math.hypot(...ax)/(la*lb),cs=(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/(la*lb);
    let Q=ctx.ID3;if(sn>1e-9){const k=[ax[0]/(sn*la*lb),ax[1]/(sn*la*lb),ax[2]/(sn*la*lb)],C=1-cs;
      Q=[cs+k[0]*k[0]*C,k[0]*k[1]*C-k[2]*sn,k[0]*k[2]*C+k[1]*sn,k[1]*k[0]*C+k[2]*sn,cs+k[1]*k[1]*C,k[1]*k[2]*C-k[0]*sn,k[2]*k[0]*C-k[1]*sn,k[2]*k[1]*C+k[0]*sn,cs+k[2]*k[2]*C]}
    const d=[fr.U.p[0]-s0[0],fr.U.p[1]-s0[1],fr.U.p[2]-s0[2]];
    fr.arm0={p:[s0[0]+Q[0]*d[0]+Q[1]*d[1]+Q[2]*d[2],s0[1]+Q[3]*d[0]+Q[4]*d[1]+Q[5]*d[2],s0[2]+Q[6]*d[0]+Q[7]*d[1]+Q[8]*d[2]],R:m3(Q,fr.U.R)};
    // wrist drift of the sleeve mouth relative to the hand, for tools/npc_grip.mjs
    const wc=fpt(fr.arm0,q3(g[0],g[1],g[2]));GRIP_DBG={hand:hw,wrist:wc,staffY:0,cuffErr:Math.hypot(wc[0]-hw[0],wc[1]-hw[1],wc[2]-hw[2])}}
  fr.rest=subF(fr.U,q3(...A.restAt),A.restR);
  ctx.drawRecipe(K,lod,fr,blink,n);
  ball(fr.U,q3(...A.gem),0.012*S,[0.7,0.28,0.08,7],true); // belt gem: a faint warm glint, no light of its own
  const sp=fpt(fr.grip,[A.gripAxis[0]*S,A.gripAxis[1]*S,(A.gripAxis[2]||0)*S]),SB={p:[sp[0],0,sp[2]],R:B.R};GRIP_DBG.rodPoint=sp;GRIP_DBG.rodBase=SB.p;
  const sg=(a,b,r0,r1,col)=>seg(SB,q3(...a),q3(...b),r0*S,r1*S,col),sb=(c,r,col)=>ball(SB,q3(...c),typeof r==='number'?r*S:r.map(v=>v*S),col,true),sl=(c,z,col)=>slab(SB,q3(...c),q3(...z),col);
  sg([0,0,0],[0.003,0.34,-0.002],0.0092,0.0086,wood);sg([0.003,0.34,-0.002],[-0.002,0.68,0.003],0.0086,0.0079,wood);sg([-0.002,0.68,0.003],[0,1.0,0],0.0079,0.0075,wood);   // staff radius = KEEPER grip hand gripR
  sb([0.003,0.34,-0.002],[0.011,0.02,0.011],wood);sb([-0.002,0.68,0.003],[0.0098,0.018,0.0098],wood);
  sg([0,1.0,0],[0.07,1.06,0],0.0095,0.008,wood);
  sg([0.07,1.06,0],[0.07,1.0,0],0.004,0.004,[0.15,0.14,0.13,4]);
  sl([0.07,0.955,0],[0.05,0.012,0.05],[0.16,0.15,0.14,4]);sl([0.07,0.885,0],[0.05,0.012,0.05],[0.16,0.15,0.14,4]);
  for(const q of[[-1,-1],[1,-1],[-1,1],[1,1]])sl([0.07+q[0]*0.021,0.92,q[1]*0.021],[0.006,0.07,0.006],[0.16,0.15,0.14,4]);
  sb([0.07,0.918,0],0.018,[3.0,1.5,0.4,7]);
  out.lantern=fpt(SB,q3(0.07,0.918,0));
  out.top=1.05*S;
}

// The old all-primitive Keeper: the fallback while the sculpt bakes, and what ?npc=classic draws.
function classic(n,B,s,out,ctx){
  const {t,ph,breath,br,blink,jaw,nod}=s,{seg,ball,slab,limb,subF,fpt,rYaw,rX,rZ,m3,face}=ctx;
  const robe=[0.36,0.1,0.07,2],robeD=[0.24,0.07,0.06,2],gold=[0.8,0.58,0.18,2],skin=[0.8,0.6,0.47,1],white=[0.9,0.9,0.86,5],wood=[0.3,0.2,0.12,6];
  seg(B,[0,0,0],[0,0.05,0],0.178,0.172,gold);
  seg(B,[0,0.05,0],[0,0.5,0],0.172,0.092,robe);
  const U=subF(B,[0,0.48,0],rZ(-0.15));
  seg(U,[0,-0.01,0],[0,0.045,0],0.1,0.098,gold);
  ball(U,[0.1,0.02,0],0.02,[2.2,0.9,0.25,7],true);
  ball(U,[0,0.14+breath,0],[0.08,0.14,0.108],robe);
  ball(U,[-0.035,0.245+breath,0],[0.085,0.04,0.115],robeD);
  // staff arm
  const sw=br*0.01;
  const S1=[0,0.215+breath,0.118],E1=[0.07,0.11+breath,0.16],W1=[0.19,0.17+sw,0.17];
  limb(U,S1,E1,W1,0.04,0.045,0.062,robe,robe,skin,0.028);
  seg(U,[W1[0]-0.03,W1[1]-0.008,W1[2]-0.002],[W1[0]-0.02,W1[1]-0.005,W1[2]-0.001],0.064,0.065,gold);
  const hw=fpt(U,W1),SB={p:[hw[0],0,hw[2]],R:B.R};
  seg(SB,[0,0,0],[0,1.0,0],0.013,0.011,wood);
  seg(SB,[0,1.0,0],[0.07,1.06,0],0.011,0.009,wood);
  seg(SB,[0.07,1.06,0],[0.07,1.0,0],0.004,0.004,[0.15,0.14,0.13,4]);
  slab(SB,[0.07,0.955,0],[0.05,0.012,0.05],[0.16,0.15,0.14,4]);slab(SB,[0.07,0.885,0],[0.05,0.012,0.05],[0.16,0.15,0.14,4]);
  for(const q of[[-1,-1],[1,-1],[-1,1],[1,1]])slab(SB,[0.07+q[0]*0.021,0.92,q[1]*0.021],[0.006,0.07,0.006],[0.16,0.15,0.14,4]);
  ball(SB,[0.07,0.918,0],0.018,[3.0,1.5,0.4,7],true);
  out.lantern=fpt(SB,[0.07,0.918,0]);
  // resting arm, hand tucked at the sash
  limb(U,[0,0.215+breath,-0.118],[0.03,0.09+breath,-0.15],[0.1,0.06,-0.06],0.04,0.045,0.06,robe,robe,skin,0.028);
  seg(U,[0,0.25+breath,0],[0.005,0.3+breath,0],0.032,0.03,skin);
  const H=subF(U,[0.005,0.295+breath,0],m3(m3(rYaw(n.hy),rZ(n.hp+0.12+nod)),rX(sway(t,0.03,0.5,ph))));
  face(H,{skin,blink,iris:[0.55,0.3,0.1],brow:white,browH:0.012,browTilt:0.25,browOut:0.004,eyeS:0.85,nose:[0.02,0.022,0.016],talk:jaw});
  ball(H,[-0.03,0.07,0],[0.075,0.088,0.089],white);
  ball(H,[0,0.08,0.083],[0.016,0.026,0.011],skin,true);ball(H,[0,0.08,-0.083],[0.016,0.026,0.011],skin,true);
  ball(H,[0.06,0.03,0.022],[0.022,0.012,0.026],white,true);ball(H,[0.06,0.03,-0.022],[0.022,0.012,0.026],white,true);
  ball(H,[0.045,0.0,0],[0.045,0.045,0.062],white);
  seg(H,[0.05,-0.01-jaw,0],[0.085,-0.21-jaw,0],0.048,0.01,white);
  out.top=1.0;
}

const HEIGHT=KEEPER.proportions.height||1;
export default {
  id:'keeper',
  persona:{
    name:'The Keeper',short:'Keeper',role:'the old man who keeps the sanctuary fire and sells supplies',place:'the sanctuary, a safe room in the maze',talk:2,aliases:['old man','shopkeeper'],
    story:'You have kept the sanctuary fire for longer than you can count, and you feed it gems. You sell flash bombs, lamp oil and ward stones to people going down. You remember the ones who did not come back up.',
    manner:'Slow, dry and plain. Short sentences. Gruff, but you care.',
    opinions:'You think people rush. A full torch is worth more than a brave face. That spinning wheel is too loud.',
    knows:'Three blue shards open the seal on a floor. Nothing hunts you inside the sanctuary. Gorrum forges weapons, Fennick brews potions, and lasting upgrades stay with you even past death.',
    secret:'You nod off in the middle of the night and let the fire get low, then act as if it was on purpose.',
    everyday:{
      food:'Barley porridge with too much salt. I make it on the edge of the fire.',
      fear:'Waking up and finding the fire gone out. I check it twice.',
      home:'This is home. The warm side of the fire is mine, and you may borrow it.',
      family:'I had a brother who whistled all day. I miss the noise more than I thought I would.',
      work:'I feed the fire, I sell what keeps people alive, and I count who comes back.',
      rest:'I sit on my stool with the lantern turned low. That counts as sleep down here.',
      joke:'A man asked me for a discount on oil. I gave him a very dim answer.',
      weather:'No weather down here. There is warm by the fire and cold everywhere else.',
      dreams:'I would like to see one morning with a real sun in it.',
      dislikes:'People who leave their torch burning and then ask why it is empty.',
      friends:'Gorrum and Fennick. We do not say so out loud.',
      past:'I came down these stairs young, like you. I stopped going down and started keeping the fire.',
      howareyou:'My knees complain. The fire is good. So, well enough.',
      bored:'I count my flasks. Then I count them again.',
      likes:'When somebody I sold oil to comes walking back in.',
      bye:'Keep your flame high. Come back up.',
    },
    about:[
      ['gorrum|smith|blacksmith','Gorrum is a good man. Loud at his anvil, but I sleep better for hearing it.'],
      ['fennick|brewer','Fennick borrows my fire without asking. One day his pot will go up and take my eyebrows.'],
      ['ilse|mapmaker|map','Ilse draws every hall. Ask for a mark on your map if you meet Ilse, it costs nothing.'],
      ['brakk','Brakk took a claw to the leg. I told Brakk to watch the low corners. Well. Brakk knows now.'],
      ['pat|wheel|host','The wheel costs ten gems and you live with what it lands on. I would rather buy oil.'],
      ['gem|gems','Gems feed the fire. Spend them on staying alive first.'],
      ['weapon|weapons|sword|hammer|spear|crossbow','Gorrum makes the steel. Carry something, even if you mostly run.'],
      ['dark|torch|oil|flame','When your torch dies they smell you from much farther off. Fill it before that.'],
      ['shade|shades','Break a shade’s line of sight twice and it loses interest. Corners are your friends.'],
      ['stairs|seal|shard|shards','Find three blue shards and the seal breaks. Then listen for the chime.'],
    ],
  },
  headY:0.968*HEIGHT,          // where the Keeper's eyes are: what he looks up or down at you from
  faceSafe:true,               // before anyone talks to him he faces the room's safe, not the player
  warm:30,                     // starts baking the sculpt when you come within this many meters
  draw(n,B,s,out,ctx){
    if(!ctx.classic&&s.dist<14&&ctx.keeperReady()){
      const st=ctx.studio,q=ctx.Q,d=s.dist;
      sculpt(n,B,s.t,s.ph,s.breath,s.br,s.blink,s.jaw,s.nod,out,st&&st.lod!=null?st.lod:q>=1?(d<6?0:d<9.5?1:2):(d<8?1:2),ctx); // near / mid / far; low quality never uses the near LOD
    }else classic(n,B,s,out,ctx);
  }
};
