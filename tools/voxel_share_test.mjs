// node tools/voxel_share_test.mjs  -- a voxel world shared between players (src/voxel/share.js), headless. Each player is a worker thread with its own
// material registry (scrambled, so the same material has a different id on each), its own grid and pack; messages go between them as JSON, a tick
// late. Digging, water on dirt, a runtime-made compound, a burning tree, a felled tree, two players on one block, a late joiner, a leader leaving,
// and nonsense on the wire. At the end of each part every grid must be the same by material name.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import assert from 'node:assert/strict';

const VS=0.125,SEED=7,DT=1/30;

if(!isMainThread){
  const {createSim}=await import('../src/voxel/sim.js');
  const {createBodies}=await import('../src/voxel/bodies.js');
  const {createShare,packObject}=await import('../src/voxel/share.js');
  const {MATERIALS,MAT,AIR}=await import('../src/voxel/materials.js');
  const {combine}=await import('../src/voxel/chem/combine.js');
  const {buildValley,createPack,SOLIDS,GROUND,HANDFUL}=await import('../src/pixel-valley.js');
  const {mulberry32}=await import('../src/lib/rng.js');
  const {starter}=await import('../src/voxel/objects.js');
  const {id,scramble,seed:SD}=workerData;
  for(const atoms of scramble)combine(atoms);
  const G=buildValley(VS,SD),sim=createSim(G,{seed:SD,budget:9000}),bodies=createBodies(G,{seed:SD}),pack=createPack(),rng=mulberry32(SD);
  const start=G.ids.slice();
  let me=[0,GROUND,9],outbox=[],others=new Map(),achieved=[];
  const down=[],got=[];let refused=0;   // what I have set down, and what I have picked up
  const bytesTo={};   // what I have sent each player
  const share=createShare({G,sim,bodies,handful:HANDFUL,sd:SD,rng,solids:SOLIDS,ground:GROUND,me:()=>id,
    people:()=>[me,...[...others.values()].map(e=>e.pose)],send:(m,to)=>{bytesTo[to]=(bytesTo[to]||0)+JSON.stringify({k:'vox',...m}).length;outbox.push([to,m])},
    own:{give:(n,h)=>pack.add(n,h),where:i=>down.find(d=>d.id===i)?.pos,yield:i=>{const k=down.findIndex(d=>d.id===i);return k<0?null:down.splice(k,1)[0].obj}}});
  const eye=()=>[me[0],me[1]+1.6,me[2]];
  let cup=null,returned=0;
  const act=(a,ctl)=>share.act({...a,e:eye()},ctl);
  const hash=()=>{
    const names=new Map();
    const of=m=>{let h=names.get(m);if(h===undefined){h=2166136261;for(const c of MATERIALS[m].name)h=Math.imul(h^c.charCodeAt(0),16777619);names.set(m,h)}return h};
    let h=2166136261;
    for(let i=0;i<G.n;i++){h=Math.imul(h^of(G.ids[i]),16777619);h=Math.imul(h^G.flags[i],16777619)}
    return h>>>0;
  };
  const census=()=>{const out={};for(let i=0;i<G.n;i++)if(G.ids[i]){const n=MATERIALS[G.ids[i]].name;out[n]=(out[n]||0)+1}return out};
  const run={
    tick:({inbox,info,pos,args_count})=>{
      me=pos;
      others=new Map(info.poses);
      for(const [from,m] of inbox)share.receive(m,from);
      for(const e of share.update(DT,info.lead?{...info,members:new Set(info.members),poses:others}:{lead:null}))if(e[0]==='ach')achieved.push(e[1]);
      const out=outbox;outbox=[];
      let settled=0;if(args_count)for(let i=0;i<G.n;i++)if(G.ids[i]&&G.flags[i]&4)settled++;
      return{out,synced:share.synced,pieces:bodies.list.map(b=>b.remote?b.hostId:b.id),settled,flowing:sim.pending(),backlog:G.changed?.size||0,sent:{...bytesTo},busy:share.simulates()?sim.pending()+bodies.list.length+share.ops.flying.filter(f=>f.place).length+G.loosened.length:bodies.list.length};
    },
    carve:({p,c,r=0.22,pow=20,tool})=>{act({t:'carve',p,c,r,pow,...(tool?{tool:{cells:starter(tool,'stone','wood')}}:{})});return{}},
    // what I hold and what I have set down, and what I see in the others' hands
    // set a mold down (held and filled, as it goes to the others), and pick a thing up
    setDown:({i,pos})=>{
      const cells=new Map([[0,'terracotta'],[1,'terracotta'],[10,'terracotta']]);
      down.push({id:i,pos,obj:{cells,hits:3,fill:null,burning:false,mold:{fired:true,baked:6,uses:5.5,cavity:[11],out:[11],fill:{molten:'moltenIron',name:'iron',amount:0.0625,t:0.4,wet:false}}}});
      share.hold(9,{down:down.map(d=>({i:d.id,p:d.pos,y:0,...packObject(d.obj)}))});const out=outbox;outbox=[];return{out}},
    take:({owner,i})=>{
      const done=r=>{if(r.item)got.push(r.item);else{const k=down.findIndex(d=>d.id===i);if(k>=0)got.push(down.splice(k,1)[0].obj)}};
      act({t:'take',owner,i},{done,undo:()=>refused++});return{}},
    bag:()=>({down:down.map(d=>d.id),refused,got:got.map(o=>({n:o.cells.size,hits:o.hits,uses:o.mold?.uses,fill:o.mold?.fill?.name,t:o.mold?.fill?.t}))}),
    clock:({at})=>{if(at!=null)share.clock=at;return{at:share.clock}},
    hold:({h})=>{share.hold(9,h);const out=outbox;outbox=[];return{out}},
    holds:()=>({holds:[...share.holds].map(([id,h])=>({id,cells:h.cells&&[...h.cells.values()],fill:h.fill,glow:h.glow,down:(h.down||[]).map(d=>({n:d.cells.size,fill:d.fill,glow:d.glow,pos:d.pos}))}))}),
    // throw what is in the pack (a whole voxel count), or conjured matter for the parts that are not about supply
    fling:({from,v,name,n,fl=2,sp=0.2,free=false})=>{
      const vol=n*VS**3/HANDFUL;
      if(!free){assert.ok(pack.have(name)>=vol-1e-9,'has '+name);pack.take(name,vol)}
      act({t:'fling',from,v,m:name,n,fl,sp,parts:Math.min(14,n)},{undo:()=>pack.add(name,vol)});
      return{};
    },
    // a made thing: set down on a cell, or thrown; and a cup to scoop with
    object:({how,shape,mat,base,from,v})=>{
      const obj={cells:starter(shape,mat),fill:null,burning:false},at=base&&G.center(...base);
      if(how==='lay')act({t:'lay',obj,base,yaw:0,at},{undo:()=>returned++});
      else act({t:'throw',obj,from,v,yaw:0},{undo:()=>returned++});
      return{blocks:obj.cells.size,returned};
    },
    scoop:({p,n})=>{cup={name:null,n:0};act({t:'scoop',p,m:'water',n},{done:r=>{cup={name:'water',n:r.n}},undo:()=>returned++});return{}},
    state:()=>({cup,returned,flying:!!share.myThrown()}),
    compound:({atoms})=>{const r=combine(atoms);return{name:r.name,id:r.id}},
    digest:()=>({hash:hash(),census:census(),mode:share.mode,listeners:share.listeners.size,pending:sim.pending(),lead:share.lead}),
    cells:({box})=>{const out={};const a=G.cellOf(...box[0]),b=G.cellOf(...box[1]);
      for(let y=a[1];y<=b[1];y++)for(let z=a[2];z<=b[2];z++)for(let x=a[0];x<=b[0];x++){const v=G.get(x,y,z);if(v){const n=MATERIALS[v].name;out[n]=(out[n]||0)+1}}return{out}},
    // voxels of the seeded world no longer there, by what they give
    gone:()=>{const out={};for(let i=0;i<G.n;i++)if(start[i]&&G.ids[i]!==start[i]){const y=MATERIALS[start[i]].yields;if(y)out[y]=(out[y]||0)+1}return{out}},
    pack:()=>({supplies:Object.fromEntries(pack.amounts),achieved,sent:{...share.sent},bytesTo}),
    // the first cell from the top of a column holding one of `names`
    find:({x,z,names})=>{const [cx,,cz]=G.cellOf(x,0,z);for(let y=G.sy-1;y>=0;y--){const v=G.get(cx,y,cz);if(v&&(!names||names.includes(MATERIALS[v].name)))return{c:[cx,y,cz],p:G.center(cx,y,cz),name:MATERIALS[v].name}}return{}},
    chop:({x,z})=>{G.carve(x,G.heightAt(x,z)+0.6,z,0.55,99);return{}},
    leave:()=>{share.leave();const out=outbox;outbox=[];return{out}},
    matId:({name})=>({id:MAT[name]??null,count:MATERIALS.length}),
    raw:({msg,from})=>{share.receive(msg,from);return{}},
  };
  parentPort.on('message',({n,cmd,args})=>{
    try{parentPort.postMessage({n,res:run[cmd](args||{})})}catch(e){parentPort.postMessage({n,err:e.stack})}
  });
  parentPort.postMessage({ready:true});
}else{
  const peers=new Map();   // id -> {w,pos,inbox,synced,busy}
  let order=[],seq=0,watchers=[],deaf=false;
  const spawn=async(id,pos,scramble=[],seed=SEED)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{id,scramble,seed}}),waiting=new Map();
    await new Promise((res,rej)=>{w.once('message',res);w.once('error',rej)});
    w.on('message',m=>{const p=waiting.get(m.n);if(!p)return;waiting.delete(m.n);m.err?p[1](new Error(m.err)):p[0](m.res)});
    const P={id,w,pos,inbox:[],synced:false,busy:0,call:(cmd,args)=>new Promise((res,rej)=>{const n=++seq;waiting.set(n,[res,rej]);w.postMessage({n,cmd,args})})};
    peers.set(id,P);order.push(id);
    return P;
  };
  const post=(from,out)=>{for(const [to,m] of out){const p=peers.get(to);if(p)p.inbox.push([from,JSON.parse(JSON.stringify(m))])}};
  let counting=false,last={};
  const tick=async(n=1)=>{
    for(let k=0;k<n;k++){
      const lead=order[0],members=order.slice();
      const everyone=[...members,...watchers];
      const results=await Promise.all(everyone.map(id=>{
        const p=peers.get(id),inbox=p.inbox;p.inbox=[];
        const poses=members.filter(q=>q!==id).map(q=>[q,{pose:[...peers.get(q).pos,0,0,1.6]}]);
        return p.call('tick',{inbox,info:watchers.includes(id)?{lead,watching:true,poses}:{lead,members,poses},pos:p.pos,args_count:counting});
      }));
      results.forEach((r,i)=>{const id=everyone[i],p=peers.get(id);last[id]=r;p.synced=r.synced;p.busy=r.busy;post(id,deaf?r.out.filter(([to])=>to!==lead):r.out)});
    }
  };
  // run until the leader's world is quiet and everything has arrived
  const settle=async(max=6000)=>{
    let quiet=0,t=0;
    for(;t<max&&quiet<30;t+=5){
      await tick(5);
      quiet=peers.get(order[0]).busy===0&&order.every(id=>!peers.get(id).inbox.length&&(id===order[0]||peers.get(id).synced))?quiet+5:0;
    }
    return t*DT;
  };
  const same=async label=>{
    const all=await Promise.all(order.map(id=>peers.get(id).call('digest')));
    for(let i=1;i<all.length;i++){
      assert.deepEqual(all[i].census,all[0].census,label+': same materials for '+order[i]);
      assert.equal(all[i].hash,all[0].hash,label+': same grid for '+order[i]);
    }
    return all[0];
  };
  // bytes one player has sent another so far
  const sent=async(id,to)=>(await peers.get(id).call('pack')).bytesTo[to]||0;
  const rate=(bytes,seconds)=>(bytes/1024/Math.max(seconds,0.1)).toFixed(1)+' KB/s';
  const report=[];
  let passed=0;
  const step=async(name,fn)=>{await fn();passed++;console.log('ok  '+name)};
  const stand=(p,x,z)=>{p.pos=[x,3,z]};
  const HANDFUL=0.045,voxels=h=>h*HANDFUL/VS**3;

  // B has made a lot of compounds of its own before coming: its ids are nothing like A's
  const scrambleB=[{Cs:1,F:1},{K:2,Cr:2,O:7},{Zr:1,Te:2},{Li:3,N:1},{Ba:1,Se:1}];
  const A=await spawn('A',[0.9,3,-1.2]);
  const B=await spawn('B',[1.6,3,-1.6],scrambleB);

  await step('a second player gets the world and it matches',async()=>{
    await tick(20);
    assert.ok(B.synced,'B has the world');
    assert.equal((await A.call('digest')).listeners,1);
    await same('join');
  });

  await step('a follower digs: everyone sees the hole, and only the digger gets the dirt',async()=>{
    const before=await sent('A','B'),gone0=(await A.call('gone')).out.dirt||0;
    let ticks=0;
    for(let k=0;k<20;k++){
      const x=0.5+(k%5)*0.22,z=-2.9-Math.floor(k/5)*0.22;
      const hit=await B.call('find',{x,z});
      await B.call('carve',{p:hit.p,c:hit.c});
      await tick(9);ticks+=9;   // about three swings a second
    }
    report.push(['digging (leader to one follower)',rate(await sent('A','B')-before,ticks*DT)]);
    report.push(['digging (the digger\'s own actions)',rate(await sent('B','A'),ticks*DT)]);
    await settle();await same('dig');
    const gone=(await A.call('gone')).out.dirt-gone0,mine=(await B.call('pack')).supplies.dirt||0,theirs=(await A.call('pack')).supplies.dirt||0;
    assert.ok(gone>40,'something was dug ('+gone+')');
    assert.ok(Math.abs(voxels(mine)-gone)<1e-6,`B holds exactly what left the ground (${voxels(mine)} of ${gone})`);
    assert.equal(theirs,0,'A got none of it');
  });

  await step('two players dig the same block at once: it is given out once',async()=>{
    stand(A,1.6,-3.4);stand(B,0.6,-3.4);await tick(10);
    const g0=(await A.call('gone')).out,a0=(await A.call('pack')).supplies,b0=(await B.call('pack')).supplies;
    for(let k=0;k<4;k++){
      const hit=await A.call('find',{x:1.1,z:-3.4+k*0.1});
      await Promise.all([A.call('carve',{p:hit.p,c:hit.c}),B.call('carve',{p:hit.p,c:hit.c})]);
      await tick(8);
    }
    await settle();await same('one block');
    const g1=(await A.call('gone')).out,a1=(await A.call('pack')).supplies,b1=(await B.call('pack')).supplies;
    for(const name of Object.keys(g1)){
      const gone=g1[name]-(g0[name]||0),got=voxels((a1[name]||0)-(a0[name]||0)+(b1[name]||0)-(b0[name]||0));
      assert.ok(Math.abs(gone-got)<1e-6,`${name}: ${gone} voxels gone, ${got} given out`);
    }
  });

  await step('water thrown on dirt makes mud for both, and the thrower gets the credit',async()=>{
    stand(B,0.9,-1.4);await tick(10);
    const hit=await B.call('find',{x:0.9,z:-2.6,names:['dirt','grass','mud']});
    await B.call('fling',{from:[0.9,hit.p[1]+0.7,-1.9],v:[0,-0.5,-1.6],name:'water',n:20,free:true});
    await settle();await same('mud');
    const census=(await B.call('digest')).census;
    assert.ok(census.mud>0,'there is mud');
    assert.ok((await B.call('pack')).achieved.includes('pixelMud'),'B made it');
    assert.ok(!(await A.call('pack')).achieved.includes('pixelMud'),'A did not');
  });

  let compound;
  await step('a compound made mid-visit has another id on each side and arrives as itself',async()=>{
    compound=await B.call('compound',{atoms:{Na:3,Fe:1,F:6}});
    stand(B,0.9,-1.4);await tick(10);
    await B.call('fling',{from:[0.3,4.2,-1.8],v:[0,-0.3,-1],name:compound.name,n:12,fl:3,free:true});
    await settle();
    const there=await A.call('matId',{name:compound.name});
    assert.ok(there.id!==null&&there.id!==compound.id,`ids differ (${there.id} and ${compound.id})`);
    const c=(await same('compound')).census;
    assert.equal(c[compound.name],12,'all twelve voxels of it');
    // and one the leader makes on its own
    const other=await A.call('compound',{atoms:{K:2,Mo:1,O:4}});
    await A.call('fling',{from:[1.4,4.2,-1.8],v:[0,-0.3,-1],name:other.name,n:6,fl:3,free:true});
    await settle();
    assert.equal((await same('the leader\'s compound')).census[other.name],6);
  });

  let C;
  await step('a late joiner gets everything that has happened',async()=>{
    C=await spawn('C',[-2,3,5],[{Ag:2,S:1},{Ca:1,C:2},{Na:3,Fe:1,F:6}]);
    await tick(20);
    assert.ok(C.synced,'C has the world');
    report.push(['joining snapshot',(await sent('A','C')/1024).toFixed(1)+' KB once']);
    await same('late join');
  });

  await step('a made thing set down or thrown by a follower is the same for everyone, and a scoop comes out of the one pond',async()=>{
    stand(B,0,7.5);await tick(10);
    const c0=(await same('before')).census;
    const hit=await B.call('find',{x:0,z:6});
    const {blocks}=await B.call('object',{how:'lay',shape:'blade',mat:'iron',base:[hit.c[0],hit.c[1]+1,hit.c[2]]});
    await settle();
    const c1=(await same('set down')).census,h=(await B.call('pack')).supplies.iron||0;
    assert.ok(c1.iron>0,'iron lies there ('+c1.iron+')');
    assert.ok(Math.abs(voxels(h)+c1.iron-(c0.iron||0)-voxels(blocks/16))<1e-6,'the voxels and what went back to the pouch add up to the blade');
    await B.call('object',{how:'throw',shape:'club',mat:'wood',from:[0,4.4,7],v:[0,2,-4]});
    await tick(8);
    assert.ok((await B.call('state')).flying,'the club is in the air');
    await settle();await tick(20);
    assert.ok(!(await B.call('state')).flying,'and has landed');
    assert.ok((await same('thrown')).census.wood>c1.wood,'and lies where it fell');
    stand(B,2.4,-3.6);await tick(10);
    const w0=(await A.call('digest')).census.water;
    const surface=await B.call('find',{x:3.6,z:-3.6,names:['water']});
    await B.call('scoop',{p:surface.p,n:10});
    await settle();
    const s=await B.call('state');
    assert.equal(s.cup.n,10,'ten voxels in the cup');
    assert.equal((await same('scoop')).census.water,w0-10);
    assert.equal(s.returned,0,'nothing was refused');
  });

  await step('a fallen player watching a friend sees the edits too, and is not one of the diggers',async()=>{
    const W=await spawn('W',[0,3,9]);
    order.pop();watchers=['W'];
    await tick(20);
    assert.ok(W.synced,'the watcher has the world');
    stand(B,1.9,-1.9);await tick(10);
    const hit=await B.call('find',{x:1.9,z:-3});
    await B.call('carve',{p:hit.p,c:hit.c});
    await settle();await tick(10);
    const a=await A.call('digest'),w=await W.call('digest');
    assert.equal(w.hash,a.hash,'the watcher sees the same grid');
    await W.call('carve',{p:hit.p,c:hit.c});await settle();
    assert.equal((await A.call('digest')).hash,a.hash,'a watcher cannot dig');
    watchers=[];await W.w.terminate();peers.delete('W');
  });

  await step('a leader that never answers (an older game): after a while each plays alone, and catches up when it does',async()=>{
    deaf=true;
    const D=await spawn('D',[0.6,3,-1.4]);
    await tick(Math.ceil(9/DT));
    let d=await D.call('digest');
    assert.equal(d.mode,'follow');assert.ok(!D.synced);
    const hit=await D.call('find',{x:0.4,z:-2.4}),before=d.hash;
    await D.call('carve',{p:hit.p,c:hit.c});await tick(10);
    assert.notEqual((await D.call('digest')).hash,before,'D can still dig on its own');
    deaf=false;await tick(90);
    assert.ok(D.synced,'and is brought up to date once heard');
    await settle();await same('caught up');
    order=order.filter(id=>id!=='D');await D.w.terminate();peers.delete('D');
  });

  await step('a tree set alight burns the same for everyone',async()=>{
    stand(B,-3.6,5.2);await tick(10);
    const before=await sent('A','B'),wood0=(await A.call('digest')).census.wood;
    for(let k=0;k<5;k++){await B.call('fling',{from:[-3.6,4.3+k*0.25,4.7],v:[0,0.6,-3],name:'ember',n:14,fl:3,free:true});await tick(20)}
    let peak=0,prev=before,ticks=100;   // the throwing took 100 ticks
    prev=await sent('A','B');
    while(ticks<2400){
      await tick(60);ticks+=60;
      const now=await sent('A','B');peak=Math.max(peak,(now-prev)/2);prev=now;   // over two seconds
      if(A.busy===0)break;
    }
    report.push(['a big fire, per follower',rate(await sent('A','B')-before,ticks*DT)+' average, '+(peak/1024).toFixed(1)+' KB/s over the worst 2 s']);
    await settle();
    const c=(await same('fire')).census;
    assert.ok(c.wood<wood0-60,`wood burned (${wood0} to ${c.wood})`);
  });

  // tick by tick: when each piece stops falling for the leader and for the follower, and what goes over the wire
  const watchFall=(lead,follow)=>{
    const landed=new Map(),gone=new Map(),seen=new Set(),bytes=[];
    let prev=[],prevB=[],busy=0,shown=1;
    counting=true;
    const w={
      falling:()=>prevB.length>0,
      tick:async()=>{
        await tick();
        const a=last[lead],b=last[follow],t=bytes.push(a.sent[follow]||0);
        for(const id of prev)if(!a.pieces.includes(id)){landed.set(id,{t,settled:a.settled});busy=Math.max(busy,a.flowing)}
        for(const id of prevB)if(!b.pieces.includes(id)){
          gone.set(id,t);
          const l=landed.get(id);
          if(l?.settled)shown=Math.min(shown,b.settled/l.settled);
        }
        for(const id of b.pieces)seen.add(id);
        prev=a.pieces;prevB=b.pieces;
      },
      finish:async what=>{
        for(let k=0;k<1500&&(prev.length||prevB.length);k++)await w.tick();
        for(let k=0;k<30;k++)await w.tick();
        counting=false;
        let worst=0;
        for(let k=30;k<bytes.length;k++)worst=Math.max(worst,bytes[k]-bytes[k-30]);
        const late=[...seen].map(id=>(gone.get(id)-landed.get(id).t)*DT);
        report.push([what+', per follower',rate(bytes.at(-1)-bytes[0],bytes.length*DT)+' average, '+(worst/1024).toFixed(1)+' KB/s over the worst second']);
        report.push([what+': a landed piece leaves the follower\'s screen after',late.map(t=>t.toFixed(2)+' s').join(', ')+' (leader still moving '+busy+' cells)']);
        assert.ok(late.length&&busy>0,'something landed while the world was still busy');
        assert.ok(late.every(t=>t>=0&&t<=0.5),'a landed piece ends for the follower within 0.5 s: '+late.join(', '));
        assert.ok(shown>0.9,'and not before what it left behind has arrived ('+shown+')');
      },
    };
    return w;
  };

  await step('a felled tree falls and lands the same for everyone, and its feller gets the credit',async()=>{
    stand(B,6.8,3.9);await tick(10);
    const before=await sent('A','B');
    const w=watchFall('A','B');
    let fell=false;
    // bare hands get nowhere with a trunk, however long B keeps at it, on either machine
    const wood=async p=>(await p.call('cells',{box:[[6.3,3,1.7],[7.3,4.2,2.7]]})).out.wood;
    const was=await wood(A);
    for(let k=0;k<6;k++){await B.call('carve',{p:[6.8,3.6,2.45],c:[Math.floor(18.8/VS),Math.floor(3.6/VS),Math.floor(14.45/VS)],r:0.3,pow:100});await tick(3)}
    await settle();
    assert.equal(await wood(A),was,'the leader keeps the trunk whole');assert.equal(await wood(B),was,'and so does B');
    // chop across the trunk at knee height with an axe until it goes
    for(let k=0;k<60&&!fell;k++){
      const a=(k%8)/8*Math.PI*2,r=k<32?0.2:0.07,x=6.8+Math.cos(a)*r,z=2.2+Math.sin(a)*r,y=3.55+(k%3)*0.08;
      await B.call('carve',{p:[x,y,z],c:[Math.floor((x+12)/VS),Math.floor(y/VS),Math.floor((z+12)/VS)],r:0.3,pow:100,tool:'axe'});
      for(let q=0;q<6;q++)await w.tick();
      fell=w.falling();
    }
    assert.ok(fell,'B sees it go');
    await w.finish('a tree fall');
    await settle();await same('felled');
    assert.ok((await B.call('pack')).achieved.includes('pixelTimber'),'Timber is B\'s');
    assert.ok(!(await A.call('pack')).achieved.includes('pixelTimber'),'not A\'s');
  });

  await step('a friend sees the mold in my hand, its glow and fill, and what I have set down',async()=>{
    const cup=[[0,'terracotta'],[1,'terracotta'],[10,'terracotta']];
    post('B',(await B.call('hold',{h:{o:cup,f:false,l:{name:'moltenIron',amount:0.3},g:true,down:[{i:1,o:[[0,'iron',1]],h:4,p:[1,3,1],y:0.5,l:null,g:false}]}})).out);
    await tick(3);
    const seen=(await A.call('holds')).holds.find(h=>h.id==='B');
    assert.deepEqual(seen.cells,['terracotta','terracotta','terracotta']);
    assert.equal(seen.fill.name,'moltenIron');assert.ok(seen.glow);
    assert.equal(seen.down.length,1);assert.deepEqual(seen.down[0].pos,[1,3,1]);
    // empty-handed with something still on the ground
    post('B',(await B.call('hold',{h:{down:[{i:2,o:cup,h:4,p:[2,3,1],y:0}]}})).out);await tick(3);
    const after=(await A.call('holds')).holds.find(h=>h.id==='B');
    assert.ok(!after.cells&&after.down.length===1);
  });

  await step('a friend picks up what another set down, and only one of two gets it',async()=>{
    stand(A,0.9,-1.2);stand(B,1.6,-1.6);stand(C,1.8,-1.4);await tick(10);
    post('B',(await B.call('setDown',{i:1,pos:[1.5,3,-1.5]})).out);post('B',(await B.call('setDown',{i:2,pos:[1.4,3,-1.4]})).out);await tick(4);
    // the leader and another follower grab for the same one at once
    await C.call('take',{owner:'B',i:1});await A.call('take',{owner:'B',i:1});await tick(12);
    const [a,b,c]=[await A.call('bag'),await B.call('bag'),await C.call('bag')];
    assert.equal(a.got.length+c.got.length,1,'one of them has it');assert.equal(a.refused+c.refused,1,'the other was told no');
    const it=[...a.got,...c.got][0];
    assert.deepEqual(it,{n:3,hits:3,uses:5.5,fill:'iron',t:0.4},'the mold as it was, melt and all');
    assert.deepEqual(b.down,[2],'and it is gone from where B left it');
    // the owner and a friend at once
    await B.call('take',{owner:'B',i:2});await C.call('take',{owner:'B',i:2});await tick(12);
    const [b2,c2]=[await B.call('bag'),await C.call('bag')];
    assert.equal(b2.got.length+c2.got.length-c.got.length,1,'B or C, not both');assert.deepEqual(b2.down,[]);
    // the leader's own, taken by a follower who is beside it
    post('A',(await A.call('setDown',{i:7,pos:[1,3,-1.3]})).out);await tick(4);
    const had=(await B.call('bag')).got.length;
    await B.call('take',{owner:'A',i:7});await tick(12);
    assert.equal((await B.call('bag')).got.length,had+1);assert.deepEqual((await A.call('bag')).down,[]);
  });

  await step('everyone has the leader\'s time of day, a late joiner too, and what the sun dries it dries for all',async()=>{
    const {clockAt}=await import('../src/voxel/daylight.js');
    const times=async()=>Promise.all(order.map(async id=>(await peers.get(id).call('clock',{})).at));
    const agree=async label=>{const t=await times();for(const v of t)assert.ok(Math.abs(v-t[0])<0.5,label+': '+t.join())};
    await A.call('clock',{at:clockAt(12)});await tick(150);await agree('noon');
    // a splash on the stone by the pond, under the open sky
    await C.call('fling',{from:[1.8,4.2,-1.9],v:[0,-0.4,-1.2],name:'water',n:10,free:true});
    await C.call('fling',{from:[1.8,4.2,-1.9],v:[0,-0.4,0.8],name:'brine',n:10,free:true});
    await tick(60);await settle();
    const wet=(await same('wet')).census;
    for(let k=0;k<30;k++)await tick(120);
    await settle();
    const dry=(await same('dried')).census;
    assert.ok((dry.water||0)+(dry.brine||0)<(wet.water||0)+(wet.brine||0)||(dry.mud||0)<(wet.mud||0),'something dried: '+JSON.stringify([wet.water,dry.water,wet.brine,dry.brine,wet.mud,dry.mud]));
    const L=await spawn('L',[0.5,3,-1]);await tick(30);
    assert.ok(L.synced);await agree('joined late');await settle();await same('joined late');
    order=order.filter(id=>id!=='L');await L.w.terminate();peers.delete('L');await tick(5);
  });

  await step('nonsense on the wire changes nothing and breaks nothing',async()=>{
    const before=await same('before'),mats=(await A.call('matId',{name:'water'})).count;
    const e=[0.9,4.6,-1.4],junk=[null,7,'x',{},{op:'w'},{op:'do'},{op:'do',sd:SEED,a:1},{op:'do',sd:SEED,a:1,q:{t:'carve'}},
      {op:'do',sd:SEED,a:2,q:{t:'carve',e,p:[1e9,0,0],c:[0,0,0],r:99,pow:1}},{op:'do',sd:SEED,a:3,q:{t:'fling',e,from:e,v:[0,0,0],m:'bedrock',n:50,fl:0,sp:0,parts:1}},
      {op:'do',sd:SEED,a:4,q:{t:'fling',e,from:e,v:[0,0,0],m:'constructor',n:5,fl:0,sp:0,parts:1}},{op:'do',sd:SEED,a:5,q:{t:'fling',e,from:e,v:[0,0,0],m:'water',n:1e9,fl:0,sp:0,parts:1}},
      {op:'do',sd:SEED,a:6,q:{t:'fling',e,from:e,v:[0,0,0],m:'x:Qq2',n:5,fl:0,sp:0,parts:1}},{op:'do',sd:SEED,a:7,q:{t:'lay',e,cells:[[5000,'wood']],base:[1,1,1],yaw:0,at:e}},
      {op:'do',sd:SEED,a:8,q:{t:'throw',e,cells:'lots',from:e,v:[0,0,0],yaw:0}},{op:'do',sd:SEED,a:9,q:{t:'carve',e:[-11,4,-11],p:[-11,3,-11],c:[8,24,8],r:0.3,pow:9}},
      {op:'snap',sd:SEED,n:0,of:1,d:['water'],c:'////////'},{op:'w',sd:SEED,d:['water'],c:btoa('\x00\xff\xff\xff\x7f\x00')},{op:'w',sd:SEED,d:{},c:5,bs:[{i:1}],b:[[1]],be:'no',fx:[['body'],['nope'],7],give:[['gold',1e99]]},
      {op:'ack',sd:SEED,a:1,ok:true,cells:{d:['water'],c:'!!!'}},{op:'hold',sd:SEED,h:{o:[[1,'no such thing']]}},{op:'hi',sd:999},{op:'hold',sd:SEED,h:{m:'__proto__'}}];
    for(const msg of junk)for(const [p,from] of [[A,'B'],[B,'A'],[A,'stranger'],[B,'stranger']])await p.call('raw',{msg,from});
    for(const p of peers.values())p.inbox=p.inbox.filter(()=>true);
    await settle();
    const after=await same('after');
    assert.deepEqual(after.census,before.census,'nothing moved');
    assert.equal((await A.call('matId',{name:'water'})).count,mats,'no material was made up');
  });

  await step('the leader leaves: the next one carries on from its copy',async()=>{
    stand(B,0.9,-1.4);stand(C,1.8,-1.6);await tick(10);
    const before=await same('before leaving');
    post('A',(await A.call('leave')).out);
    order=order.filter(id=>id!=='A');await A.w.terminate();peers.delete('A');
    await tick(20);
    const b=await B.call('digest');
    assert.equal(b.mode,'lead');assert.ok(C.synced,'C follows B');
    await settle();
    assert.deepEqual((await same('after handover')).census,before.census,'nothing lost or made in the change');
    // the world still works: C digs, throws water, and B runs it
    const g0=(await B.call('gone')).out.dirt||0,c0=(await C.call('pack')).supplies.dirt||0;
    for(let k=0;k<5;k++){const hit=await C.call('find',{x:1.5+k*0.18,z:-2.2});await C.call('carve',{p:hit.p,c:hit.c});await tick(8)}
    await C.call('fling',{from:[1.8,4.2,-1.9],v:[0,-0.4,-1.2],name:'water',n:10,free:true});
    await settle();await same('after the new leader\'s digging');
    const g1=(await B.call('gone')).out.dirt||0,c1=(await C.call('pack')).supplies.dirt||0;
    assert.ok(c1>c0&&g1>g0,'C dug and was paid');
    assert.equal((await B.call('digest')).pending,0,'a settled world is asleep');
  });

  await step('someone who left comes back to the world as it is now',async()=>{
    const A2=await spawn('A',[0.9,3,-1.2]);
    await tick(20);
    assert.ok(A2.synced);
    report.push(['joining snapshot after the fire and the felled tree',(await sent('B','A')/1024).toFixed(1)+' KB once']);
    await settle();await same('rejoin');
  });

  await step('a big tree landing with its leaves still coming down ends for the follower as soon as what it left has arrived',async()=>{
    for(const p of peers.values())await p.w.terminate();
    peers.clear();order=[];
    // the valley (and tree) where this was first seen: more comes down than one batch holds
    const big=2403366073;
    const L=await spawn('A',[-1.2,3,5.2],[],big);
    await spawn('B',[0.6,3,3.2],[],big);
    await tick(20);
    const w=watchFall('A','B');
    await L.call('chop',{x:-3.6,z:3.6});
    for(let k=0;k<30&&!w.falling();k++)await w.tick();
    assert.ok(w.falling(),'B sees it go');
    await w.finish('a big tree');
    await settle();await same('big tree');
  });

  for(const p of peers.values())await p.w.terminate();
  console.log('\nbandwidth');
  for(const [k,v] of report)console.log('  '+k+': '+v);
  console.log('\nvoxel_share_test ok: '+passed+' parts');
}
