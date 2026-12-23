// The still wood cabin test player, shared by the room test and the screenshot tool.
// everything that runs in the page: a player who presses what the plan says
export function harness(){
  const G=window.__game,R=G.ROOMS;
  const T=window.cabin={G,R};
  T.enter=seed=>{
    if(!G.previewRoom('stillwood',seed))throw new Error('no room');
    T.S=R.state();T.b=T.S.WK.b;T.tick(20);
  };
  T.tick=(n=1,input={})=>{for(let i=0;i<n&&R.active;i++){R.update(1/60,{mx:0,my:0,lx:0,ly:0,...input});G.P.stam=100}};
  const local=(c,x,z)=>{const dx=x-c.x,dz=z-c.z,cs=Math.cos(c.face),sn=Math.sin(c.face);return {x:dx*cs-dz*sn,z:dx*sn+dz*cs}};
  const world=(c,x,z)=>{const cs=Math.cos(c.face),sn=Math.sin(c.face);return {x:c.x+x*cs+z*sn,z:c.z-x*sn+z*cs}};
  T.toWorld=world;
  // a way on foot, outside, from here to a cabin-local spot: a grid search that asks the room itself what is solid
  T.pathTo=(x,z)=>{
    const C=T.C,S=T.S,g=0.4,from={x:T.b.x,z:T.b.z},to=world(C.spec,x,z),free=new Map();
    const lo=[Math.min(from.x,to.x)-14,Math.min(from.z,to.z)-14],W=Math.ceil((Math.abs(from.x-to.x)+28)/g),D=Math.ceil((Math.abs(from.z-to.z)+28)/g);
    const at=c=>({x:lo[0]+(c%W)*g,z:lo[1]+(c/W|0)*g}),cell=p=>Math.round((p.z-lo[1])/g)*W+Math.round((p.x-lo[0])/g);
    const open=c=>{
      let v=free.get(c);
      if(v===undefined){const p=at(c),b={x:p.x,z:p.z,y:S.G(p.x,p.z),vx:0,vy:0,vz:0};S.push(b);v=Math.hypot(b.x-p.x,b.z-p.z)<0.06;free.set(c,v)}
      return v;
    };
    const start=cell(from),end=cell(to),prev=new Map([[start,-1]]),queue=[start];
    for(let k=0;k<queue.length&&!prev.has(end);k++){
      const c=queue[k],i=c%W,j=c/W|0;
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const ni=i+di,nj=j+dj,n=nj*W+ni;
        if(ni<0||nj<0||ni>=W||nj>=D||prev.has(n)||!open(n))continue;
        prev.set(n,c);queue.push(n);
      }
    }
    if(!prev.has(end))return null;
    const way=[];for(let c=end;c!==start;c=prev.get(c))way.unshift(at(c));
    return way.filter((p,k)=>k%3===2||k===way.length-1).map(p=>local(C.spec,p.x,p.z));
  };
  T.local=()=>{const C=T.C,p=local(C.spec,T.b.x,T.b.z);return {x:p.x,y:T.b.y-C.spec.y,z:p.z}};
  T.aim=(x,y,z)=>{
    const C=T.C,q=world(C.spec,x,z),dx=q.x-T.b.x,dz=q.z-T.b.z,e=T.S.cam.position.y;
    T.S.yaw=Math.atan2(dx,-dz);T.S.pitch=Math.atan2(C.spec.y+y-e,Math.hypot(dx,dz));
  };
  // walk (cabin-local) straight at a spot
  T.go=(x,z,near=0.25,limit=900)=>{
    for(let i=0;i<limit&&R.active;i++){
      const p=T.local();if(Math.hypot(p.x-x,p.z-z)<near)return true;
      T.aim(x,p.y+1.6,z);T.S.pitch=0;T.tick(1,{my:-1,crouch:T.low});
    }
    return false;
  };
  // walk there round the furniture
  T.walk=(x,z,near=0.3)=>{
    const C=T.C;
    for(let tries=0;tries<6;tries++){
      const way=C.space.path(T.local(),{x,z},C.state,0.3);
      if(!way)return false;
      for(const p of way)T.go(p.x,p.z,0.2,200);
      const at=T.local();if(Math.hypot(at.x-x,at.z-z)<near)return true;
    }
    const at=T.local();return Math.hypot(at.x-x,at.z-z)<near+0.3;
  };
  T.press=()=>{T.tick(1,{press:1});T.tick(1)};
  T.cabinUp=()=>{
    T.S.walkedHome(5000);T.tick(2);
    const spec=T.S.cottages()[0];if(!spec)throw new Error('no cabin');
    T.tick(240);
    T.C=T.S.cabins.peek(spec.i).C;
    return spec;
  };
  T.walkIn=()=>{
    const C=T.C;
    T.go(-1.3,5.4,0.6,2500);T.go(-1.3,2.0,0.3);T.go(-1.3,-0.8,0.25);T.go(-1.3,-2.2,0.3,200);
  };
  const IN={n:[0,1],s:[0,-1],e:[-1,0],w:[1,0]};
  T.route=(from,to)=>{
    const prev=new Map([[from,null]]),list=[from];
    while(list.length){const r=list.shift();T.C.plan.links.forEach(l=>{const n=l.a===r?l.b:l.b===r?l.a:null;if(n!==null&&!prev.has(n)){prev.set(n,[r,l]);list.push(n)}})}
    const out=[];for(let r=to;r!==from;r=prev.get(r)[0])out.unshift(prev.get(r));
    return out;
  };
  T.through=(room,l)=>{
    const C=T.C,fromA=l.a===room,end=fromA?l:{...l.far},[ix,iz]=IN[end.side],trig=fromA?l.trigger:l.back;
    const reach=fromA?Math.hypot(trig.x-l.x,trig.z-l.z)*0+((trig.x-l.x)*ix+(trig.z-l.z)*iz)+0.95:1.0;
    const stand={x:fromA?trig.x+ix*0.95:end.x+ix*reach,z:fromA?trig.z+iz*0.95:end.z+iz*reach};
    if(!T.walk(stand.x,stand.z,0.45))return 'cannot reach the '+l.type+' in room '+room;
    for(let k=0;k<4&&!C.state.open.has(l.id)&&!C.state.broken.has(l.id);k++){T.aim(trig.x,trig.y,trig.z);T.tick(1);T.aim(trig.x,trig.y,trig.z);T.press()}
    if(!C.state.open.has(l.id)&&!C.state.broken.has(l.id))return 'could not open the '+l.type+' from room '+room;
    T.tick(45);
    const other=fromA?l.far:l,[jx,jz]=IN[other.side],deep=fromA?1.0:(l.type==='trapdoor'?3.4:1.7);
    // straight down the middle of the passage (on all fours through the hearth)
    T.low=!!l.low;
    const [ax,az]=IN[end.side];T.go(end.x+ax*(l.type==='trapdoor'&&fromA?2.9:0.5),end.z+az*(l.type==='trapdoor'&&fromA?2.9:0.5),0.3,200);
    T.go(end.x,end.z,0.3,200);T.go(other.x,other.z,0.3,300);T.go(other.x+jx*deep,other.z+jz*deep,0.35,300);
    T.low=false;
    const now=C.space.room(T.local().x,T.local().z),want=fromA?l.b:l.a;
    return now===want?'':'stuck in the '+l.type+' (room '+now+', wanted '+want+') at '+JSON.stringify(T.local());
  };
  T.solve=()=>{
    const C=T.C,exit=C.plan.exit,log=[];
    let room=C.space.room(T.local().x,T.local().z);
    for(const [from,l] of T.route(room,exit.room)){
      G.P.hp=99;
      const err=T.through(from,l);if(err)return {err,log};
      log.push(l.type);
    }
    const [ix,iz]=IN[exit.side],stand={x:exit.x+ix*2.6,z:exit.z+iz*2.6};
    if(!T.walk(stand.x,stand.z,0.45))return {err:'cannot reach the steps',log};
    for(let k=0;k<6&&T.S.cabins.peek().me?.bar<3;k++){G.P.hp=99;T.aim(exit.trigger.x,exit.trigger.y,exit.trigger.z);T.tick(1);T.aim(exit.trigger.x,exit.trigger.y,exit.trigger.z);T.press();T.tick(10)}
    if(T.S.cabins.peek().me?.bar!==3)return {err:'the bar did not come up',log};
    T.tick(70);
    for(let i=0;i<240&&T.S.cabins.locked();i++){G.P.hp=99;T.aim(exit.x,C.plan.rooms[exit.room].y+1.6,exit.z);T.S.pitch=0;T.tick(1,{my:-1})}
    return {err:T.S.cabins.locked()?'did not get out '+JSON.stringify(T.local()):'',log};
  };
}
