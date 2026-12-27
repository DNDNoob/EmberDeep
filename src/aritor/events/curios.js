// The curiosities of P.curios ({kind,x,y,z,yaw}): hold use to look through a gadoscope, flip a flipper book, toss a coin in a basin.
//   createCurios({P,stage,sfx}) -> {update(dt,me,held) -> {zoom,aimed,used}, dispose}
const kindOf=c=>/scope/i.test(c.kind)?'scope':/flip|book/i.test(c.kind)?'book':/basin|coin/i.test(c.kind)?'basin':null;

export function createCurios({P,stage,sfx=()=>{}}){
  let coin=null,ripple=null,card=null;
  // a runner who kicks a ball, one drawing a page
  const page=(g,t)=>{const u=(t*9|0)/9,x=(u*70)%96;g.fillStyle='#e8dcb8';g.fillRect(0,0,96,64);g.strokeStyle='#3a2a1a';g.lineWidth=2;g.beginPath();g.moveTo(0,54);g.lineTo(96,54);
    const s=Math.sin(u*14)*7,line=(a,b,c,d)=>{g.moveTo(a,b);g.lineTo(c,d)};line(x,42,x-s,54);line(x,42,x+s,54);line(x,42,x+2,28);line(x+1,32,x+9,36+s/2);line(x+1,32,x-7,36-s/2);g.stroke();
    g.beginPath();g.arc(x+3,22,5,0,7);g.stroke();g.fillStyle='#a8481c';g.beginPath();g.arc((x+22)%96,50-Math.abs(Math.sin(u*5))*22,4,0,7);g.fill()};
  return {
    update(dt,me,held){
      const out={zoom:0,aimed:false,used:false};let c=null,kind=null;
      for(const q of P.curios||[]){const dx=q.x-me.x,dz=q.z-me.z,d=Math.hypot(dx,dz);if(d<1.9&&kindOf(q)&&(d<0.6||(dx*me.fx+dz*me.fz)/d>0.55)){c=q;kind=kindOf(q);break}}
      if(c){out.aimed=true;const y=c.y??me.y;
        if(kind==='scope'){if(held){out.zoom=1;out.used=true}}
        else if(me.press){out.used=true;
          if(kind==='basin'&&!coin){coin={o:stage.prop('coin'),t:0,a:[me.x+me.fx*0.3,me.y+1.2,me.z+me.fz*0.3],b:[c.x-me.fx*0.45,y+0.67,c.z-me.fz*0.45]};sfx('aritorShade',{vol:0.2})}
          if(kind==='book'&&!card){card={o:stage.card(96,64,page),t:0};Object.assign(card.o,{x:c.x-me.fx*0.45,y:y+1.45,z:c.z-me.fz*0.45,yaw:Math.atan2(me.x-c.x,me.z-c.z)});sfx('aritorDice',{vol:0.25})}}}
      if(coin){coin.t+=dt/0.7;const k=Math.min(1,coin.t),{a,b,o}=coin;o.x=a[0]+(b[0]-a[0])*k;o.z=a[2]+(b[2]-a[2])*k;o.y=a[1]+(b[1]-a[1])*k+Math.sin(k*Math.PI)*0.6;o.pitch+=dt*14;
        if(k>=1){o.remove();sfx('aritorCoin',{vol:1});ripple?.o.remove();ripple={o:stage.ring(),t:0};Object.assign(ripple.o,{x:b[0],y:b[1],z:b[2]});coin=null}}
      if(ripple){ripple.t+=dt;ripple.o.scale=0.1+ripple.t*0.5;if(ripple.t>1.3){ripple.o.remove();ripple=null}}
      if(card){card.t+=dt;card.o.draw(card.t);if(card.t>6||Math.hypot(card.o.x-me.x,card.o.z-me.z)>4){card.o.remove();card=null}}
      stage.update(0,0);
      return out;
    },
    dispose(){coin?.o.remove();ripple?.o.remove();card?.o.remove();coin=ripple=card=null},
  };
}
