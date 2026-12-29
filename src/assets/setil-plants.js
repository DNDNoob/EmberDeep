// What Setil Island's farms grow and fence their fields with (src/aritor/country/): the gobum and apple trees of the orchards, a length of
// trained vine, of field hedge, dry stone wall and split-rail fence. In the format of Aritor's plants (aritor-plants.js), so the same
// material draws them. lod 0 is for close by, 1 for a field away.
import {mesh,crown,setDense,shaderModel} from './aritor-plants.js';
import {mulberry32} from '../lib/rng.js';
import {TAU} from '../lib/math.js';

export const FRUIT=['gobum','apple'];
const BARK=[.15,.105,.07],WOOD=[.2,.155,.11],STONE=[.3,.27,.22],GOBUM=[.2,.26,.72],APPLE=[.55,.06,.03],GRAPE=[.075,.025,.1];
const tones=(c,k)=>c.map(v=>v*k);
const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
// a small round fruit: an eight-sided bead
const bead=({v,P,I},c,r,col)=>{const b=P.length/3,D=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,1,0],[0,-1,0]];for(const d of D)v(d.map((q,k)=>c[k]+q*r),d,[.5,.5],col,-2,.5);for(let i=0;i<4;i++){const j=(i+1)%4;I.push(b+i,b+4,b+j,b+j,b+5,b+i)}};
// a block with its six corners knocked about, no underside
const block=({v,I,P},x0,y0,z0,x1,y1,z1,col,j,R)=>{const q=()=>(R()-.5)*j,C=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]].map(c=>c.map(w=>w+q()));
  for(const [a,b,c,d,n] of [[1,0,3,2,[0,0,-1]],[4,5,6,7,[0,0,1]],[3,7,6,2,[0,1,0]],[0,4,7,3,[-1,0,0]],[5,1,2,6,[1,0,0]]]){const o=P.length/3,m=norm(n.map(w=>w+q()*3));for(const [k,u] of [[a,[0,0]],[b,[1,0]],[c,[1,1]],[d,[0,1]]])v(C[k],m,u,col,0,0);I.push(o,o+2,o+1,o,o+3,o+2)}};

// an orchard tree, pruned open: a short trunk, four low limbs, and its fruit at a picker's height
export function fruitTree(kind='gobum',lod=0){
  const gob=kind==='gobum',R=mulberry32(gob?4101:4207),ra=(a,b)=>a+(b-a)*R(),leaf=gob?[.05,.105,.045]:[.075,.135,.032];
  return mesh(k=>{const {limb,card}=k;
    limb([[0,-.3,0],[.06,.5,-.04],[0,1.15,0]],gob?.2:.17,.13,lod?4:7,gob?tones(BARK,.8):BARK,.02);
    const n=gob?5:4,balls=[];
    for(let i=0;i<n;i++){const a=i*TAU/n+ra(-.3,.3),c=Math.cos(a),s=Math.sin(a),L=ra(1.05,1.4),y=ra(2,2.5),e=[c*L,y,s*L];limb([[0,1,0],[c*L*.45,1.5,s*L*.45],e],.1,.03,lod?3:5,BARK,.2);balls.push([e[0],y+.25,e[2],gob?.85:.8])}
    balls.push([0,gob?3.05:2.9,0,gob?1.1:1]);
    for(const [x,y,z,r] of balls){crown(card,R,{c:[x,y,z],r:[r,r*.72,r],n:lod?4:26,size:lod?.72:.3,cell:gob?3:0,col:leaf,wind:.6});
      if(!lod)for(let i=0;i<(gob?5:7);i++){const a=R()*TAU,h=ra(-.75,.35),q=Math.sqrt(1-h*h)*r*.98;bead(k,[x+Math.cos(a)*q,y+h*r*.75,z+Math.sin(a)*q],gob?.1:.055,tones(gob?GOBUM:APPLE,ra(.7,1.3)))}
      else crown(card,R,{c:[x,y-.15,z],r:[r,r*.6,r],n:1,size:.4,cell:6,col:tones(gob?GOBUM:APPLE,.8),core:.6,wind:.5})}
  });
}
// 2.6 m of a trained vine along x: a stake, two wires, old wood, and leaves with the dark bunches hanging under them
export function vineRow(lod=0){
  const R=mulberry32(4301),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb,card})=>{
    limb([[-1.2,-.3,0],[-1.2,1.55,0]],.035,.03,lod?3:5,tones(WOOD,.8));
    if(!lod){for(const y of [.85,1.3])limb([[-1.3,y,0],[1.3,y,0]],.006,.006,3,[.1,.1,.1]);
      for(const x of [-.6,.65]){limb([[x,-.1,0],[x+ra(-.06,.06),.4,.03],[x+.03,.82,0]],.05,.03,5,tones(BARK,.7));for(const d of [-1,1])limb([[x,.8,0],[x+d*.3,.88,.02],[x+d*.62,.86,0]],.022,.01,4,tones(BARK,.7))}}
    const n=lod?9:78;for(let i=0;i<n;i++){const x=-1.3+2.6*(i+R())/n,y=lod?ra(.95,1.3):ra(.72,1.62),z=ra(-1,1)*(lod?.1:.27),s=lod?.5:ra(.12,.19),side=z<0?-1:1,k=.6+(y-.7)*.55+ra(-.12,.14);
      card([x,y,z],lod?[ra(-.4,.4),i%3?.35:1.4,side]:[ra(-.7,.7),ra(-.2,.9),side],s*(lod?1.15:1),s,0,[0,.6,side*.7],tones(i%5?[.062,.12,.028]:[.1,.135,.03],k),.35,ra(-3,3))}
    if(!lod)for(let i=0;i<10;i++){const x=ra(-1.2,1.2),s=R()<.5?-1:1;card([x,ra(.66,.8),s*.14],[ra(-.3,.3),0,s],.055,.11,6,[0,.4,s],GRAPE,.2)}
  });
}
// 1.5 m of a field hedge along x, laid and trimmed, with a few shoots gone up
export function fieldHedge(lod=0){
  const R=mulberry32(4401),ra=(a,b)=>a+(b-a)*R();
  return mesh(({card,limb})=>{const n=lod?7:70;
    if(!lod)for(let i=0;i<4;i++){const x=-.6+i*.4;limb([[x,-.1,0],[x+.12,.5,ra(-.1,.1)],[x+.25,1,ra(-.2,.2)]],.03,.008,3,BARK,.1)}
    for(let i=0;i<n;i++){const x=-.85+1.7*(i+R())/n,y=lod?ra(.45,.95):ra(.08,1.25),z=ra(-1,1)*(.5-y*.12)*(lod?.5:1),s=lod?.52:ra(.17,.26),k=.55+y*.42+ra(-.1,.12);
      card([x,y,z],lod?[ra(-.5,.5),i%3?.4:1.6,z<0?-1:1]:[ra(-.8,.8),ra(-.1,1),z*3],s,s,0,norm([ra(-.3,.3),.5+y*.4,z*1.6]),tones(i%4?[.043,.095,.026]:[.07,.12,.032],k),.18,ra(-3,3))}
    for(let i=0;i<(lod?1:5);i++)card([ra(-.7,.7),1.35,ra(-.2,.2)],[ra(-1,1),.2,ra(-1,1)],.16,.24,0,[0,1,0],[.075,.135,.035],.5)});
}
// 3 m of dry stone wall along x, about a meter high
export function fieldWall(lod=0){
  const R=mulberry32(4501),ra=(a,b)=>a+(b-a)*R();
  return mesh(k=>{
    if(lod){block(k,-1.55,-.4,-.24,1.55,.78,.24,STONE,.05,R);for(let i=0;i<3;i++)block(k,-1.5+i,.76,-.2,-.55+i,.98,.2,tones(STONE,.85+i*.12),.07,R);return}
    for(let y=-.25,c=0;c<5;c++){const h=.24,w=.26-c*.02;for(let x=-1.55+(c%2)*-.18;x<1.5;){const L=ra(.28,.55);for(const s of [-1,1])block(k,x,y,s<0?-w:.02,x+L-.012,y+h-.012,s<0?-.02:w,tones(STONE,ra(.68,1.22)),.045,R);x+=L}y+=h}
    for(let x=-1.5;x<1.45;){const L=ra(.12,.2);block(k,x,.93,-.2,x+L,1.1+ra(0,.09),.2,tones(STONE,ra(.7,1.15)),.05,R);x+=L+.012}});
}
// 3 m of split-rail fence along x
export function fieldFence(lod=0){
  const R=mulberry32(4601),ra=(a,b)=>a+(b-a)*R();
  return mesh(({limb})=>{limb([[-1.45,-.35,0],[-1.45,1.2,0]],.065,.05,lod?3:6,WOOD);for(const y of lod?[.6,.98]:[.36,.68,1])limb([[-1.55,y+ra(-.03,.03),.03],[0,y+ra(-.03,.03),0],[1.6,y+ra(-.03,.03),-.03]],.04,.035,lod?3:4,tones(WOOD,ra(.8,1.2)))});
}
export const FARM={vine:vineRow,hedge:fieldHedge,wall:fieldWall,fence:fieldFence};
const alone=make=>{setDense(1.45);const g=make();setDense(1);return shaderModel(g)};
export const orchardModel=({kind='gobum',lod=0}={})=>alone(()=>fruitTree(kind,lod?1:0));
export const farmPiece=({kind='vine',lod=0}={})=>shaderModel(FARM[kind](lod?1:0));
