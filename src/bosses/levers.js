// The lever props two arenas share (the greenhouse gate levers and the Silent Stage's trapdoor levers): a stub of iron with a knob.
export const drawLever=(p,t,ctx)=>{const {ball,rYaw,seg,slab,spr}=ctx;
  const iron=[0.32,0.32,0.34,4];
  switch(p.kind){
case 'glever':
case 'mlever':{const a=Math.atan2(p.ex[1],p.ex[0]),Lv={p:[p.x,0.6,p.z],R:rYaw(a)};slab(Lv,[-0.24,0,0],[0.05,0.22,0.15],iron);const on=p.cd>(p.kind==='glever'?4:0.6),an=on?-0.9:0.9;
        const hdl=[-0.2+Math.sin(Math.abs(an))*0.1,Math.cos(an)*0.26,0];seg(Lv,[-0.2,0,0],hdl,0.018,0.018,iron);ball(Lv,hdl,0.045,p.kind==='glever'?[0.3,1.6,0.4,7]:[1.6,0.2,0.1,7],true);
        if(!(p.cd>0))spr(p.x,0.9,p.z,0.4,0.4,7,p.kind==='glever'?0.4:1,p.kind==='glever'?1:0.3,0.3,0.25+0.15*Math.sin(t*4),1);break}

  }
};
