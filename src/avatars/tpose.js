// The T-pose figure (the glitch's model whose animation never loaded): a Delver standing evenly lit, arms straight out. Moved here unchanged from
// buildTpose in src/game.js; the glitch that draws it (GL.figs) stays in game.js.
function draw(f,t,ctx){
  const {seg,ball,limb,subF,rYaw,face,AV,ID3}=ctx;
  // drawn 'fullbright', evenly lit from nowhere, like a model whose lighting never loaded
  const c=f.col,k=f.kind==='pale'?0.32:0.4,FB=11,cloak=[c[0]*k,c[1]*k,c[2]*k,FB],cloakD=[c[0]*k*0.6,c[1]*k*0.6,c[2]*k*0.6,FB];
  const pale=f.kind==='pale',leg=pale?cloakD:[0.13,0.1,0.08,FB],boot=pale?cloakD:[0.16,0.1,0.05,FB],skin=pale?[0.36,0.35,0.33,FB]:[0.42,0.32,0.25,FB];
  const S=AV,v=(x,y,z)=>[x*S,y*S,z*S];
  const B={p:[f.x,0,f.z],R:rYaw(f.yaw)};
  for(const z of[-1,1]){
    const hip=v(0,0.45,z*0.052),knee=v(0.012,0.25,z*0.058),ank=v(0,0.05,z*0.062);
    seg(B,hip,knee,0.047*S,0.038*S,leg);ball(B,knee,0.04*S,leg,true);seg(B,knee,ank,0.04*S,0.03*S,boot);
    ball(B,[ank[0]+0.03,ank[1]-0.02,ank[2]],[0.062*S,0.03*S,0.036*S],boot,true);
  }
  const U=subF(B,v(0,0.45,0),ID3);
  ball(U,v(0,0.02,0),[0.075*S,0.06*S,0.09*S],cloakD);
  seg(U,v(0,-0.1,0),v(0,0.07,0),0.12*S,0.078*S,cloak);
  ball(U,v(0,0.17,0),[0.066*S,0.115*S,0.09*S],cloak);
  ball(U,v(-0.035,0.2,0),[0.055*S,0.12*S,0.095*S],cloakD);
  // arms dead straight out to the sides, palms down, the default pose of a model with no animation
  for(const z of[-1,1])limb(U,v(0,0.225,z*0.1),v(0,0.225,z*0.26),v(0,0.225,z*0.41),0.03*S,0.027*S,0.023*S,cloak,cloak,skin,0.026*S);
  seg(U,v(0,0.27,0),v(0,0.31,0),0.027*S,0.026*S,skin);
  const H=subF(U,v(0,0.305,0),ID3),HS={p:H.p,R:H.R.map(q=>q*S)};
  face(HS,{skin,blink:1,iris:pale?[0.05,0.05,0.05]:[0.3,0.25,0.18],brow:[0.25,0.16,0.1,5],browH:0.006,eyeS:pale?1.4:1.1,nose:[0.012,0.013,0.011],mouth:[0.6,0.32,0.3],mouthW:0.022});
  ball(HS,[-0.03,0.1,0],[0.088,0.1,0.094],cloak);
  ball(HS,[-0.05,0.04,0],[0.07,0.07,0.09],cloakD,true);
}

export default {id:'tpose',draw};
