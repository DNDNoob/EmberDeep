// Where a person can stand on the island, inside the volcano as well as on it. Pure math, so it can be tested without a renderer.
import {THROAT,GROTTO,holeAt} from './cave-gen.js';

export const WADE=1.15,STEEP=1.05;   // how deep the water may get and how steep a slope can be climbed
const TALL=1.75,GIRTH=0.40;

export function createFooting(T,cave){
  const boxed=(x,z,y)=>x>-31&&x<41&&z>-74&&z<18&&y>5&&y<THROAT.top+2;
  // in the hollow, with rock (or the crater's rim) overhead rather than open ground underfoot
  const under=(x,z,y)=>{if(!boxed(x,z,y)||cave.d(x,y+0.9,z)>=0)return false;const h=T.heightAt(x,z);return h>y+1||holeAt(x,h,z)};
  const F={under};
  // the floor below feet at height y; null where there is only a drop
  F.floor=(x,z,y)=>under(x,z,y)?cave.floorAt(x,z,y,4):T.heightAt(x,z);
  // may somebody standing at (x0,z0) on a floor of height y step to (x,z)?
  F.allowed=(x,z,y)=>{
    if(under(x,z,y)){if(Math.hypot(x-THROAT.x,z-THROAT.z)<THROAT.ledge+0.45)return false;const f=cave.floorAt(x,z,y,1.6);return f!==null&&f-y<0.62&&y-f<1.2&&!(Math.abs(f-GROTTO.y)<2.2&&GROTTO.lake.y-f>1.0&&Math.hypot(x-GROTTO.lake.x,z-GROTTO.lake.z)<8)}
    const h=T.heightAt(x,z);if(h<-WADE)return false;
    if(boxed(x,z,y)&&h>y+0.6)return false;
    return !(T.slopeAt(x,z,0.45)>STEEP&&h>y+0.012);
  };
  // slide along the rock instead of through it
  F.keepClear=(b,y)=>{
    if(!boxed(b.x,b.z,y)||!under(b.x,b.z,y))return;
    for(let i=0;i<4;i++)for(const h of [0.75,1.25,TALL]){const d=cave.d(b.x,y+h,b.z);if(d<-GIRTH)continue;const e=0.12,gx=cave.d(b.x+e,y+h,b.z)-cave.d(b.x-e,y+h,b.z),gz=cave.d(b.x,y+h,b.z+e)-cave.d(b.x,y+h,b.z-e),l=Math.hypot(gx,gz);if(l<0.02)continue;const k=Math.min(0.25,d+GIRTH);b.x-=gx/l*k;b.z-=gz/l*k}
  };
  return F;
}
