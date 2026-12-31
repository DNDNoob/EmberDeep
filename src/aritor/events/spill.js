// A cart has lost a wheel and spilled its gobum fruit. People stop, children help themselves, somebody heaves at the cart. The player may
// pick up a fruit, and put it back on the cart or walk off with it.
import {HOURS,hash,go,face,openSpot,yawTo,r2} from './kit.js';
import {TAU} from '../../lib/math.js';

export default {
  id:'spill',weight:2,
  where:(ctx,eye,hour,rand)=>hour===HOURS.eclipse||hour===HOURS.night?null:openSpot(ctx,eye,rand,3),
  start(ctx,p){
    const E=ctx.E,yaw=hash(ctx.seed,1)*TAU,y=ctx.ground(p.x,p.z);E.c=p;
    const cart=ctx.prop('cart');Object.assign(cart,{x:p.x,y:y-0.12,z:p.z,yaw,roll:0.3});E.cart=cart;
    ctx.wall(p.x,p.z,1.1);
    const w=ctx.prop('wheel');Object.assign(w,{x:p.x+Math.cos(yaw)*1.8,z:p.z-Math.sin(yaw)*1.8,y,yaw:1});
    E.fruit=[];for(let i=0;i<14;i++){const a=yaw+Math.PI/2+(hash(ctx.seed,i)-0.5)*3.4,d=1.1+hash(ctx.seed,i+40)*2.2,x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d;
      if(!ctx.free(x,z,0.1))continue;const f=ctx.prop('gobum');Object.assign(f,{x,z,y:ctx.ground(x,z)});E.fruit.push(f)}
    const spot=(a,d)=>{const x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d;return ctx.free(x,z,0.3)?[x,z]:[p.x+Math.sin(a)*1.5,p.z+Math.cos(a)*1.5]};
    const who=(kind,i,a,d)=>{const [x,z]=spot(a,d),o=ctx.actor(kind,x,z,{seed:i?hash(ctx.seed,60+i):0.37,yaw:yawTo(x,z,p.x,p.z),...(!i&&{person:'dask'})});o.home=[x,z];return o};
    E.carter=who('carter',0,yaw,1.7);E.helper=who('porter',1,yaw+2,8);E.kids=[who('boy',2,yaw+1,7),who('girl',3,yaw+4,8)];E.look=[who('townswoman',4,yaw+3,3.8),who('elder',5,yaw+4.6,4),who('townsman',6,yaw+5.6,3.6)];
    E.t=0;E.hand=null;E.gone=[];ctx.sfx('aritorCrash',p.x,p.z);
  },
  tick(ctx,dt){
    const E=ctx.E,me=ctx.me,p=E.c;E.t+=dt;
    for(const o of E.look){face(o,p.x,p.z);o.clip=Math.sin(E.t*0.6+o.seed*20)>0.4?'talk':'watch'}
    face(E.carter,p.x,p.z);E.carter.clip=E.t%9<4?'load':'talk';
    if(E.t>4){if(go(ctx,E.helper,p.x-Math.sin(E.cart.yaw)*1.7,p.z-Math.cos(E.cart.yaw)*1.7,1.3,dt,0.3)){face(E.helper,p.x,p.z);E.helper.clip='load'}}
    // children run in, take one and run off
    for(const [i,k] of E.kids.entries()){if(E.t<6+i*5)continue;const f=k.got||E.fruit.find(f=>f.visible&&!f.put&&f!==E.hand);
      if(!k.got){if(f&&go(ctx,k,f.x,f.z,2.6,dt,0.4)){k.got=f;f.visible=false;ctx.sfx('aritorKidLaugh',k.x,k.z)}}else go(ctx,k,k.home[0],k.home[1],2.8,dt,0.4)}
    // the cart comes up as the helper heaves
    const up=Math.max(0,Math.min(1,(E.t-14)/8));E.cart.roll=0.3*(1-up*0.8);
    if(E.hand){
      const f=E.hand;if(E.mine){f.x=me.x-Math.sin(me.yaw)*0.55+Math.cos(me.yaw)*0.25;f.z=me.z-Math.cos(me.yaw)*0.55-Math.sin(me.yaw)*0.25;f.y=me.y+1.05;
        if(ctx.target(E.cart,3)&&ctx.use()){Object.assign(f,{x:E.cart.x,y:E.cart.y+1,z:E.cart.z,put:true});E.hand=null;E.mine=false;
          // back on the cart it stays, and a cart is one good turn however much of it one gathers
          if(!E.helped){E.helped=true;ctx.deed({kind:'help',to:E.carter.id,text:'{name} put spilled fruit back on the carter\'s cart'})}ctx.sfx('aritorCheer',p.x,p.z,{v:0.4});ctx.act('put')}
        else if(Math.hypot(me.x-p.x,me.z-p.z)>14&&!E.stole){E.stole=true;ctx.deed({kind:'steal',to:E.carter.id,text:'{name} walked off with fruit from a spilled cart'});ctx.sfx('aritorShout',p.x,p.z)}}
    }else{
      const f=E.fruit.find(f=>f.visible&&!f.put&&ctx.target(f,1.9,0.25));
      if(f&&ctx.use()){E.hand=f;E.mine=true;ctx.sfx('aritorBall',f.x,f.z,{v:0.3});ctx.act('take')}
    }
    return E.t>120;
  },
  // (g: 0 taken, 1 lying, 2 back on the cart)
  snap:ctx=>({g:ctx.E.fruit.map(f=>f.visible?f.put?2:1:0),h:ctx.E.hand?ctx.E.fruit.indexOf(ctx.E.hand):-1}),
  apply(ctx,s){if(!Array.isArray(s?.g))return;const E=ctx.E;s.g.forEach((v,i)=>{const f=E.fruit[i];if(!f)return;f.visible=!!v;if(v===2&&!f.put)Object.assign(f,{x:E.cart.x,y:E.cart.y+1,z:E.cart.z,put:true})});
    const h=E.fruit[s.h];if(h&&!E.mine){E.hand=h;h.visible=false}else if(!h&&E.hand&&!E.mine){Object.assign(E.hand,{visible:true,put:true,x:E.cart.x,y:E.cart.y+1,z:E.cart.z});E.hand=null}},
};
