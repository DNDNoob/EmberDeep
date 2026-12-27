// The palace's public front as something to walk on (docs/aritor.md "The council"): up the great stair, over the terrace between the wings and
// through the bronze doors. The plan holds the whole palace as one solid block; this takes that away and puts in what stands there, piece by
// piece, all in the palace's own frame (assets/aritor-palace.js). Everything behind the front but the council's rooms stays solid.
//   openFront(P) -> {p,F} the palace and the height of its hall's floor, or null     DOOR  the bronze doors: half width, height, plane
import {toWorld} from './plan.js';

export const TERRACE=6,HALL=6.66,DOOR={half:3.3,h:11,z:-40.35};
// the ground taken by the council's rooms (civic/council.js), which bring their own walls
export const HEART={x0:-17,x1:17,z0:-40.1,z1:26};
export function openFront(P){
  const p=P.place('palace');if(!p)return null;if(P.palaceFront)return P.palaceFront;
  const y=p.y,yaw=p.yaw,[mx,mz]=toWorld(p,0,20);
  for(let c=0;c<3600;c++)for(const s of [...P.solidsOf(c)])if(s.w>380&&Math.hypot(s.x-mx,s.z-mz)<1)P.removeSolid(s);
  const box=(x0,x1,z0,z1,h=40,bot)=>{const [x,z]=toWorld(p,(x0+x1)/2,(z0+z1)/2);P.addSolid({x,z,yaw,w:x1-x0,d:z1-z0,top:y+h,bot})},pin=(lx,lz,r,h=20)=>{const [x,z]=toWorld(p,lx,lz);P.addSolid({x,z,r,top:y+h})};
  const deck=(x0,x1,z0,z1,a,b=a)=>{const [x,z]=toWorld(p,(x0+x1)/2,(z0+z1)/2);P.addDeck({kind:'palacefloor',x,z,yaw,w:x1-x0,d:z1-z0,y0:y+a,y1:y+b,rail:false})};
  // the stair, the terrace, and the porch up its three steps
  deck(-28,28,-110,-86,0,TERRACE);deck(-200,200,-86,-40,TERRACE);for(const s of [-1,1])deck(s<0?-200:32,s<0?-32:200,-109.6,-86,TERRACE);
  for(let i=0;i<3;i++){const o=(2-i)*0.55;deck(-44.4-o,44.4+o,-58.2-o,-40,TERRACE+0.22*(i+1));deck(-12.6-o,12.6+o,-62.6-o,-58.2,TERRACE+0.22*(i+1))}
  // the podium's face, the cheeks of the stair, the water down its middle
  for(const s of [-1,1]){const at=(a,b,...r)=>box(Math.min(s*a,s*b),Math.max(s*a,s*b),...r);at(32,200,-110,-109.2,TERRACE);at(28,32,-110.6,-86,20);at(34.3,37.7,-113.4,-110,8);
    // the wings and all behind the front
    at(66,200,-83.5,150);at(17,66,-40.4,150);at(3.3,17,-42.4,-40);
    pin(s*26,-84,0.7);at(36.4,40.6,-103.1,-98.9,12);at(49.9,54.1,-102.1,-97.9);for(let i=0;i<13;i++)pin(s*(60+i*11),-105.4,1.05,12);
    // columns, the small temples of the statues, lamps and braziers
    for(const x of [17.2,25.2,33.2,36.7,41])pin(s*x,-56,1.55);for(const x of [6.2,9.8])pin(s*x,-59.9,1.55);pin(s*41,-48,1.55);for(const x of [13.4,21.2,29.2])at(x-2.8,x+2.8,-42.5,-40);
    for(const x of [13,21.2,37.5])pin(s*x,-52.6,0.8,9);pin(s*6.9,-44.2,0.55,12)}
  box(-5.3,5.3,-110.2,-86,TERRACE+1);box(-17,17,26,150);
  P.stale=true;return P.palaceFront={p,F:y+HALL};
}
