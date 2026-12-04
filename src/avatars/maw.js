// The mimic's maw: the chest of a player the Mimic has eaten splits like a pair of doors (a ring of teeth, a red throat, and tentacles that reach).
// rev 0..1 is how far it has turned, et the seconds since. Moved here unchanged from src/game.js; called by player.js.
export function mimicMaw(ctx,U,v,S,rev,t,et,cloak){
  const {subF,ball,seg,rYaw}=ctx;
  const flesh=[0.55,0.06,0.1,1],dark=[0.9,0.04,0.03,7],bone=[0.86,0.82,0.7,9],tent=[0.5,0.12,0.24,1],tentD=[0.32,0.06,0.15,1];
  for(const sd of[-1,1]){const D=subF(U,v(0.01,0.17,sd*0.085),rYaw(-sd*rev*1.5));ball(D,[0.03,0,-sd*0.045*S],[0.058*S,0.112*S,0.046*S],cloak)}
  ball(U,v(0.005,0.17,0),[0.05*S,0.105*S,0.075*S],flesh);
  ball(U,v(0.03,0.17,0),[0.03*S,0.07*S,0.045*S],dark,true);
  const n=14;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,c=Math.cos(a),sn=Math.sin(a),o=v(0.05,0.17+0.1*sn,0.07*c),tip=v(0.075+0.02*rev,0.17+0.1*sn*(1-0.55*rev),0.07*c*(1-0.55*rev));
    seg(U,o,v(0.085+0.03*rev,0.17+0.1*sn*(1-0.6*rev),0.07*c*(1-0.6*rev)),0.016*S,0.0015,bone)}
  const L=rev*(0.22+0.3*Math.min(1,et*1.5));
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2+0.4,oy=Math.sin(a)*0.05,oz=Math.cos(a)*0.035,sp=0.5+0.2*(i%3);
    let prev=v(0.04,0.17+oy,oz);
    for(let k=1;k<=8;k++){const f=k/8,w=Math.sin(t*7+i*1.7+f*4)*0.07*f;
      const curl=Math.sin(f*3.2+t*5+i)*0.35*f;
      const q=[0.04*S+L*f*(1-0.25*f*f),(0.17+oy)*S+(Math.sin(a)*sp*f+Math.cos(a)*curl)*L+w*L,oz*S+(Math.cos(a)*sp*f-Math.sin(a)*curl)*L];
      seg(U,prev,q,(0.03-0.024*(k-1)/8)*S,(0.03-0.024*k/8)*S,k%2?tent:tentD);prev=q}
    ball(U,prev,0.008,tentD,true);
  }
}
