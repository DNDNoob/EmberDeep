// The Stalker (creature type 1): a pale, hollow-eyed figure on a tapering robe that stands in the dark with its hands over its face, and
// moves when you are not looking. Four poses (hands over the face, arms down, reaching, raised to strike) are picked from where it
// stands, so each Stalker keeps its own. Its brain is the ordinary maze-mob brain in the update loop of src/game.js (shared with the
// shade, the librarian and the potion monsters), so this descriptor has no tick yet.
//   model(s,t,ex,ez,ctx,{friendly,scale})  the bare body. scale>1 is the Stalker Trial sentinel (boss.js / bossDraw); friendly is the research unlock.
//   draw(s,t,ex,ez,ctx,{friendly})         the body as the maze draws it (friendly defaults to the research unlock).
function model(s,t,ex,ez,ctx,{friendly=false,scale=1}={}){
  const {facingMoose,rYaw,seg,subF,rZ,ball,m3,rX,slab,limb}=ctx;
  const tp=facingMoose(s)?s.face||0:Math.atan2(ez-s.z,ex-s.x),k=s.stun>0?0.6:1;
  const sentinel=scale>1;
  const st=friendly?[.53,.72,.66,9]:sentinel?[.32,.5,.58,9]:[0.62*k,0.6*k,0.55*k,9];
  const sd=friendly?[.34,.51,.45,9]:sentinel?[.2,.31,.36,9]:[0.4*k,0.39*k,0.36*k,9];
  const hole=friendly?[.13,.34,.26,7]:sentinel?(s.state===4?[.35,.87,1,7]:[1,.35,.12,7]):[0.03,0.03,0.03,0];
  const pose=friendly?1:sentinel?s.state===4?1:3:(Math.floor(s.x*3.1)+Math.floor(s.z*5.3))&3;
  const B={p:[s.x,0,s.z],R:rYaw(tp).map(v=>v*scale),lo:[0.3,0,0.7]};
  seg(B,[0,0,0],[0,0.04,0],0.215,0.21,sd);
  seg(B,[0,0.04,0],[0,0.56,0],0.2,0.105,st);
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2+0.3;seg(B,[Math.cos(a)*0.19,0.03,Math.sin(a)*0.19],[Math.cos(a)*0.1,0.56,Math.sin(a)*0.1],0.03,0.014,sd)}
  const U=subF(B,[0,0.54,0],rZ(pose>=2?-0.22:-0.05));
  ball(U,[0,0.14,0],[0.09,0.15,0.125],st);
  seg(U,[0,0.0,0],[0,0.035,0],0.108,0.106,sd);
  const tilt=pose===3?0.35:pose===0?-0.25:0;
  const H=subF(U,[0,0.3,0],m3(rZ(tilt*0.6),rX(pose===3?0.3:0)));
  if(sentinel)for(const z of[-1,1]){
    slab(U,[-.015,.24,z*.13],[.11,.065,.095],sd,rZ(-.18));
    seg(H,[-.04,.14,z*.055],[-.065,.27,z*.09],.046,.012,st);
  }
  seg(U,[0,0.26,0],[0,0.31,0],0.035,0.033,st);
  ball(H,[0.005,0.09,0],[0.085,0.1,0.082],st);
  ball(H,[-0.02,0.1,0],[0.09,0.105,0.09],sd);
  seg(H,[-0.06,0.08,0],[-0.1,-0.12,0],0.06,0.03,sd);
  for(const z of[-0.034,0.034])ball(H,[0.076,0.095,z],[0.012,0.02,0.017],hole,true);
  ball(H,[0.09,0.065,0],[0.014,0.018,0.012],st,true);
  ball(H,[0.078,0.03,0],pose>=2?[0.012,0.03,0.022]:[0.008,0.006,0.02],hole,true);
  const arms=[
    [[0.13,-0.06,0.17],[0.1,0.1,0.045]],   // hands over the face
    [[0.05,-0.08,0.17],[0.07,-0.2,0.15]],  // arms at the sides
    [[0.2,-0.04,0.17],[0.42,0.02,0.1]],    // reaching for you
    [[0.08,0.1,0.25],[0.2,0.28,0.2]],      // raised to strike
  ];
  for(const z of[-1,1]){
    const A=(pose===1&&z>0)?arms[2]:arms[pose],S=[0,0.24,z*0.13],E=[A[0][0],0.24+A[0][1],z*A[0][2]],W=[A[1][0],0.24+A[1][1],z*A[1][2]];
    limb(U,S,E,W,0.042,0.036,0.03,st,st,st,0.034);
    if(!friendly&&pose>=1&&!(pose===1&&z<0))for(let q=-1;q<=1;q++){const dx=W[0]-E[0],dy=W[1]-E[1],l=Math.hypot(dx,dy)||1;seg(U,W,[W[0]+dx/l*0.08,W[1]+dy/l*0.08,W[2]+q*0.025],0.011,0.003,sd)}
  }
}

function draw(s,t,ex,ez,ctx,o){model(s,t,ex,ez,ctx,{friendly:o?.friendly??ctx.mobStage(1,100)})}

export default {type:1,id:'stalker',hit:[1,8,4],hp:10,gems:3,mapColor:'#e6e0d2',model,draw};
