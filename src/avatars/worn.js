// What a player can wear from the carnival's prize shelf (src/prizes/index.js, WEAR), drawn on the Delver with the avatar primitives: the clown nose, the
// boater, the ringmaster's coat and top hat, the glow necklace, a balloon on a string and a goldfish on the belt. ctx is AVATAR_CTX.
import {wearing} from '../prizes/index.js';

const RED=[0.85,0.07,0.09,3],STRAW=[0.9,0.8,0.52,2],GOLD=[0.95,0.72,0.24,4],INK=[0.07,0.06,0.07,3],WHITE=[0.94,0.92,0.86,2];
/** On the head: H is the head's frame (faces +x). */
export function wornHat(ctx,H,wear){
  const {ball,seg}=ctx;
  if(wearing(wear,'nose')){ball(H,[0.108,0.066,0],0.0245,[1.0,0.05,0.07,4]);ball(H,[0.124,0.076,-0.006],0.005,[1,0.75,0.7,1],true)}
  if(wearing(wear,'boater')){
    seg(H,[-0.012,0.176,0],[-0.012,0.186,0],0.148,0.148,STRAW);seg(H,[-0.012,0.186,0],[-0.012,0.246,0],0.093,0.089,STRAW);ball(H,[-0.012,0.246,0],[0.089,0.004,0.089],STRAW);
    seg(H,[-0.012,0.187,0],[-0.012,0.211,0],0.0955,0.095,RED);
  }else if(wearing(wear,'coat')){
    seg(H,[-0.012,0.178,0],[-0.012,0.187,0],0.134,0.134,INK);seg(H,[-0.012,0.187,0],[-0.012,0.325,0],0.084,0.093,INK);ball(H,[-0.012,0.325,0],[0.093,0.004,0.093],INK);
    seg(H,[-0.012,0.188,0],[-0.012,0.214,0],0.0865,0.087,RED);
  }
}
/** On the body: U is the chest's frame, v scales a point to the player. */
export function wornBody(ctx,U,v,wear,t,ph,sw){
  const {ball,seg,slab,rZ}=ctx,k=v(1,0,0)[0];
  if(wearing(wear,'coat')){
    for(const s of [-1,1]){
      ball(U,v(0,0.246,s*0.1),v(0.046,0.017,0.044),GOLD);
      for(let i=0;i<4;i++){const a=v(-0.03+i*0.02,0.236,s*0.137);seg(U,a,[a[0],a[1]-0.026*k,a[2]],0.0045*k,0.003*k,GOLD)}
      for(let i=0;i<3;i++)ball(U,v(0.079+i*0.007,0.19-i*0.05,s*0.03),0.0085*k,GOLD,true);
      seg(U,v(0.058,0.25,s*0.036),v(0.09,0.12,s*0.014),0.016*k,0.007*k,INK);
      slab(U,v(-0.105-0.02*Math.abs(sw),-0.13,s*0.045),v(0.008,0.13,0.036),RED,rZ(-0.22-0.12*Math.abs(sw)));   // the tails
    }
    ball(U,v(0.066,0.24,0),v(0.017,0.022,0.022),WHITE,true);
  }
  if(wearing(wear,'glow'))for(let i=0;i<14;i++){const a=i*Math.PI/7;ball(U,v(0.012+Math.cos(a)*0.066,0.262-0.034*Math.cos(a),Math.sin(a)*0.072),0.0085*k,[0.5,2.4,0.85,7],true)}
  if(wearing(wear,'balloon')){
    const x=-0.05+Math.sin(t*1.3+ph)*0.02,z=-0.17+Math.cos(t*1.05+ph)*0.025,top=v(x,0.66,z);seg(U,v(-0.02,0.21,-0.1),top,0.0018*k,0.0018*k,WHITE);
    ball(U,[top[0],top[1]+0.068*k,top[2]],[0.058*k,0.069*k,0.058*k],RED);
  }
  if(wearing(wear,'fish')){
    const q=v(0.045,-0.035+Math.sin(t*3+ph)*0.004,-0.118);seg(U,v(0.03,0.06,-0.085),q,0.0025*k,0.0025*k,WHITE);
    ball(U,q,[0.036*k,0.042*k,0.03*k],[0.5,0.78,0.92,4]);ball(U,[q[0]+0.024*k,q[1]+0.002*k,q[2]-0.021*k],[0.016*k,0.011*k,0.008*k],[1.5,0.6,0.08,7],true);
  }
}
