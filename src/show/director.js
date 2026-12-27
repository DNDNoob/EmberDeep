// The cameras: where the picture is taken from at every moment of the show. shot(G, X) returns {p, look, fov, roll, cut (which shot it is: when that changes, the picture jumps),
// ease (seconds to glide there instead)}. Stage space: the middle of the floor at the origin, the letter board at -z. Nothing here moves anything but the eye.
import {clamp,ease,smoothstep} from '../lib/math.js';
import {place,BOARD_Z,HOT} from './studio.js';
import {current} from './rules.js';

const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),k01=(t,a,b)=>ease(clamp((t-a)/(b-a),0,1)),wob=(t,a=0.03)=>[a*Math.sin(t*1.3),a*Math.sin(t*0.9+1),a*Math.cos(t*1.1)],add=(a,b)=>a.map((v,i)=>v+b[i]);
const S=(cut,p,look,fov=50,roll=0,glide=0)=>({cut,p,look,fov,roll,glide});
/** Looking at somebody at their stand, from the wheel. out: how far from them; up: the height of the eye. */
const face=(q,d=2.6,up=1.75,side=0.7)=>{const [ox,oz]=q.out;return [[q.x-ox*d+oz*side,up,q.z-oz*d-ox*side],[q.x,1.35,q.z]]};
const HEAD=[0,3.55,BOARD_Z],LOW=[0,1.0,BOARD_Z];   // LOW: with room for the letters under it
/** X: {mine: it is this player's turn, me: this player's place in G.players (-1: none), host:[x,z], bot:[x,z] and hero (0..1) for a robot's misfortune, t} */
export function shot(G,X){
  const t=G.t,w=wob(X.t),n=G.players.length,p=current(G),q=p?place(G.side,G.who,G.side?n:3):null;
  switch(G.phase){
    case 'intro':
      if(t<2.7){const k=k01(t,0,2.5);return S('i1',mix([-7.6,4.3,6.6],[-4.6,1.9,6.6],k),mix([-1,3.5,-4],[0.8,1.4,-0.6],k),62-12*k,0.42*(1-k)+0.06)}
      if(t<5.4){const k=k01(t,2.7,5.2);return S('i2',mix([7.6,4.3,6.6],[4.6,1.9,6.6],k),mix([1,3.5,-4],[-0.8,1.4,-0.6],k),62-12*k,-0.42*(1-k)-0.06)}
      if(t<9.7){const k=k01(t,5.4,9.4);return S('i3',mix([0,2.9,10.5],[0,1.9,2.2],k),mix([0,1.7,-3],[0,1.5,-5],k),46-4*k)}
      if(t<13.6)return S('i4',add([1.1,1.75,-1.55-0.08*(t-9.7)],w),[X.host[0],1.5,X.host[1]],40);
      if(t<17.4){const u=(t-13.6)/3.8,a=place(0,0,3),b=place(0,2,3);return S('i5',[-1.0,1.5,-2.6+4.9*u],mix([a.x,1.35,a.z],[b.x,1.35,b.z],u),46,-0.09)}
      if(t<21.1){const u=(t-17.4)/3.7,a=place(1,0,n),b=place(1,n-1,n);return S('i6',[1.0,1.55,-1.9+3.4*u],mix([a.x,1.35,a.z],[b.x,1.35,b.z],n>1?u:0.5),46,0.09)}
      {const u=clamp((t-21.1)/4.5,0,1);return S('i7',[-2.5-1.2*u,1.9+0.3*u,4.6-1.6*u],[-9.6+0.4*u,1.6,8.4-3*u],44,0.06-0.12*u)}
    case 'title':{const k=k01(t,0,2.2);return S('b',mix([0,2.4,3.5],[0,3.1,-2.3],k),HEAD,48)}
    case 'turn':{if(!G.side){const [a,b]=face(q,2.9,1.7,0.6);return S('t'+G.k,add(a,w),b,46,0,0)}const [ox,oz]=q.out;return S('t'+G.k,add([q.x+ox*2.2+oz*1.0,2.65,q.z+oz*2.2-ox*1.0],w),[0,1.1,-1.6],56)}
    case 'spin':{const k=k01(t,2.0,3.6);return S('s',mix([0,6.6,1.7],[0,3.0,-1.7],k),mix([0,0.4,-0.5],[0,0.5,-2.45],k),52,0.05*Math.sin(X.t*0.8)*(1-k))}
    case 'guess':if(!G.side&&t<0.55){const [a,b]=face(q,1.9,1.7,0.3);return S('g'+G.k,a,b,40,0.05)}return X.mine?S('b',add([0,2.5,-1.6],w),LOW,58,0,0.5):S('b',add([0,3.1,-2.3],w),HEAD,48);
    case 'solve':if(X.mine)return S('b',add([0,2.5,-1.6],w),LOW,58,0,0.5);
    case 'reveal':return S('b',add([0,3.1,-2.3+0.12*Math.min(3,t)*-1],w),HEAD,48,0,0.4);
    case 'miss':{const [a,b]=face(q,2.3-0.2*t,1.6,-0.6);return S('m'+G.n,a,b,44,0.07)}
    case 'robosolve':{const k=k01(t,0,1.3);if(t<1.7){const [a,b]=face(q,3.2-1.4*k,1.65,0.5);return S('rs',a,b,46-8*k,0.1*k)}return S('b',[0,3.1,-2.6],HEAD,48)}
    case 'won':{
      if(t<1.7)return S('b',[0,3.1,-2.6-0.3*t],HEAD,48);
      if(!G.winner){if(t<4.8){const u=(t-1.7)/3.1,a=place(0,0,3),b=place(0,2,3);return S('w0',[-1.4,0.9+0.3*u,-2.4+4.8*u],mix([a.x,1.5,a.z],[b.x,1.5,b.z],u),58,0.14*Math.sin(t*2))}const u=(t-4.8)/3.7;return S('w1',[-3+4*u,2.2,1.5],[-8+6*u,2.1,10],52,0.1-0.2*u)}
      const u=clamp((t-1.7)/6.8,0,1),a=place(1,0,n),b=place(1,n-1,n),z=n>1?u:0.5;return S('w2',[1.75-0.5*Math.sin(u*3),0.95+0.5*u,(n>1?-2.6+5.2*u:-1.3+2.6*u)],mix([a.x,0.75,a.z],[b.x,0.75,b.z],z),50,0.1*Math.sin(t*1.4));
    }
    case 'flip':{const k=k01(t,0,3.6);return S('f',[7.2*Math.sin(-0.9+1.5*k),1.0+0.9*k,7.2*Math.cos(-0.9+1.5*k)],[0,2.1,0],56,0.16*Math.sin(t*3.1)*(1-k)-0.05)}
    case 'fatespin':{const k=k01(t,3.2,5.4),sh=0.02*(1-k);return S('fs',mix([0,7.0,2.0],[0,2.9,-1.6],k),mix([0,0.4,-0.5],[0,0.5,-2.0],k),52,0.18*Math.sin(X.t*1.1)*(1-k)+sh)}
    case 'ready':if(t<2.2)return S('rh',add([X.host[0]+0.5,1.7,X.host[1]+2.0-0.35*t],w),[X.host[0],1.55,X.host[1]],38,-0.06);{const k=k01(t,2.2,5.2);return S('rw',mix([0,7.5,11],[0,4.6,9.6],k),[0,0.4,-1],54)}
    case 'fate':return S('watch',[9.2*Math.sin(X.t*0.09),6.8,9.2*Math.cos(X.t*0.09)],[0,0.5,0],56);
    case 'robofate':{const [bx,bz]=X.bot,a=0.7+t*0.32,cl=k01(t,4.6,5.6);return S('rf',mix([Math.sin(a)*8.8,3.4-0.12*t,Math.cos(a)*8.8],[bx+Math.sin(a)*3.4,1.5,bz+Math.cos(a)*3.4],cl),mix([bx*0.5,0.8,bz*0.5],[bx,0.9+X.hero,bz],Math.max(0.25,cl)),54,0.09*Math.sin(t*1.7))}
    case 'result':{if(G.winner){const i=G.hurt[0]||0,[a,b]=face(place(0,i,3),2.5,1.55,0.6);return S('r0',a,b,44,0.05)}const L=G.players.findIndex(v=>G.lost.includes(v.id)),i=L<0?0:L,u=clamp(t/5,0,1),[a,b]=face(place(1,i,n),3.1-0.8*u,1.6,-0.7+0.5*u);return S('r1',a,b,48,L<0?0:0.08)}
    case 'seat':return S('se',add([Math.sin(HOT.a)*6.2+1.2,2.1,-Math.cos(HOT.a)*6.2+1.5],w),[Math.sin(HOT.a)*HOT.r,1.5,-Math.cos(HOT.a)*HOT.r],46);
    case 'score':{const u=t/3.4;return S('sc',[2.6-5.2*u,2.6,-1.5],[0,3.4,BOARD_Z],54,0.05-0.1*u)}
    case 'end':{
      if(G.winner){if(t<4.5){const u=t/4.5;return S('e1',[9*Math.sin(2.4-1.6*u),1.0+2.2*u,9*Math.cos(2.4-1.6*u)],[1.5,1.4,0],58,0.12*Math.sin(t*2))}if(t<9.3){const q1=place(1,Math.max(0,X.me),n),[a,b]=face(q1,2.5-0.12*(t-4.5),1.5,0.4);return S('e2',a,[b[0],1.6,b[2]],46)}const u=(t-9.3)/5.7;return S('e3',[0,2+6*u,5+4*u],[0,1.5,-2],52,0.05*u)}
      if(t<5){const u=t/5,a=place(0,0,3),b=place(0,2,3);return S('l1',[-1.6,1.0,-2.4+4.8*u],mix([a.x,1.5,a.z],[b.x,1.5,b.z],u),56,0.12)}
      if(t<9.7){const u=(t-5)/4.7;return S('l2',[0.8,2.4+0.5*u,3-3*u],[4.8,1.2,0],50,-0.1*u)}
      return S('l3',[X.host[0],1.68,X.host[1]+1.9-0.18*(t-9.7)],[X.host[0],1.6,X.host[1]],36+4*smoothstep(12,15,t),0.03*(t-9.7));
    }
  }
  return S('w',[0,4,10],[0,1.5,-2],56);
}
