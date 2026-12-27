// In the audience: somebody without hearts is wheeled to a seat, and a robot comes to plug them in. Keys come up one after another; hit each in time and it
// cannot get the cap on. Rules only. It gets quicker every time it has to ask.
export const KEYS=['l','u','r','d','hit'];
export function createSeat(asks,rng){
  const n=Math.min(9,4+asks),each=Math.max(0.68,1.4-0.13*asks),list=[];for(let i=0;i<n;i++){let k;do k=KEYS[Math.floor(rng()*5)];while(k===list.at(-1));list.push(k)}
  return {t:0,lead:3.2,each,list,i:0,k:0,slips:0,on:0,done:'',ev:[]};   // on: how far down the cap is, 0..1
}
/** I: {l,r,u,d,hit}: what was just pushed. */
export function stepSeat(G,dt,I){
  G.t+=dt;if(G.done||G.t<G.lead)return;G.k+=dt;G.on=Math.min(1,G.on+dt*0.03);const want=G.list[G.i],push=KEYS.find(k=>I[k]);let miss=G.k>G.each;
  if(push===want&&!miss){G.ev.push('good');G.on=Math.max(0,G.on-0.16);if(++G.i>=G.list.length){G.done='free';G.ev.push('free');return}G.k=0;return}
  if(push||miss){G.slips++;G.on=Math.min(1,G.on+0.36);G.ev.push('slip');G.k=0;if(G.slips>=3||G.on>=1){G.on=1;G.done='wired';G.ev.push('wired')}else if(miss&&++G.i>=G.list.length){G.done='free';G.ev.push('free')}}
}
