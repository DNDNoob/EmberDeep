// The families of the farm islands: whose hut it is, how it stands inside, and what each of them does by the hour. Laid out after everything
// else on an island (isles.js), from dice of its own, so that nothing older moves. Pure, all in the island's frame.
//   insideOf(long)            a hut's inside in its own frame (door at -z, x right as one looks out of it): {beds,table,hearth,...,seats,solids}
//   settleFamilies(L,{thing,solid,unsolid,deck})  -> L.homes [{hut,long,kin,members}], L.fowl [{x,z,r,seed,cock}] and their spots
//   spots of theirs carry kin:{id,part,home,isle} (people/book.js makes one person of all the spots of one id)
import {TAU,clamp} from '../lib/math.js';
import {mulberry32} from '../lib/rng.js';

export const ISLE_NAMES={'y.basket':'Basket Farm','y.raft':'Little Raft','y.rows':'Long Rows','y.purple':'Purple Hill','y.lantern':'Lantern Isle','y.weaver':'Weaver\'s Isle','y.old':'the Old Island'};
export const FLOOR=0.13,DOOR=0.52,WALL=0.16;   // a hut's floor over the ground, half its doorway, how thick its reeds are
const hyp=Math.hypot,put=(o,u,v)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw);return [o.x+u*c+v*s,o.z-u*s+v*c]};

// beds: [x,z,yaw,width,length] and who lies where on them; seats at supper: [x,z,yaw,act]
export const insideOf=long=>long?{
  mats:[{x:-2.38,z:1.3,w:1.36,d:1.86,for:'two'},{x:2.45,z:1.38,w:1.16,d:1.6,for:'kids'},{x:-2.6,z:-1.25,w:0.86,d:1.86,for:'old',turn:true}],
  hearth:{x:0,z:1.78},table:{x:1.45,z:-0.62,w:1.3,d:0.8},cradle:{x:-1.28,z:1.6},shelf:{x:1.7,z:2.24},net:{x:-1.5,z:-2.24,turn:true},chest:{x:-2.72,z:-0.02},jars:{x:0.98,z:2},tools:{x:2.78,z:-2},cook:[0,1.05,Math.PI],
  seats:[[0.5,-0.62,-Math.PI/2,'sit'],[1.45,0.12,0,'floor'],[1.05,-1.35,Math.PI,'floor'],[2.42,-0.62,Math.PI/2,'sit'],[1.9,-1.35,Math.PI,'floor'],[-0.75,0.6,-0.9,'sit']]}
:{mats:[{x:-1.4,z:0.72,w:1.3,d:1.86,for:'two'},{x:1.5,z:0.84,w:1.08,d:1.56,for:'kids'}],
  hearth:{x:0.1,z:1.22},table:{x:1.25,z:-0.78,w:0.92,d:0.6},cradle:{x:-1.58,z:-0.68},shelf:{x:-1.32,z:-1.7,turn:true},net:{x:1.3,z:-1.7,turn:true},chest:{x:-1.62,z:-1.28},jars:{x:1.78,z:-1.45},tools:{x:-0.92,z:-1.52},cook:[0.1,0.5,Math.PI],
  seats:[[0.5,-0.78,-Math.PI/2,'sit'],[1.2,-0.14,0,'floor'],[1.2,-1.38,Math.PI,'floor'],[-0.45,0.15,-0.7,'sit'],[0.55,0.05,0.6,'floor'],[-0.7,-0.5,-1.6,'floor']]};
const lies=(m,i,n)=>{const u=n>1?(i-0.5)*m.w*0.5:0;return [m.x+u*(m.turn?-1:1),m.z+(m.turn?-0.06:0.06),m.turn?Math.PI:0]};

// hours: Sunset, Dusk, Night, Eclipse, Midday, Late afternoon, Morning
const at=(...h)=>[0,1,2,3,4,5,6].map(i=>h.includes(i)?1:0);
const DAY=[4,5,6],EVENING=[0],SUPPER=[1,3],NIGHT=[2];
const n_=m=>+m.kin.id.at(-1)%2;   // brothers and sisters keep a pace apart
const WHO={father:['sailor','farmhand'],mother:['townswoman'],elder:['elder'],child:['girl','boy']},BODY={father:['carter','merchant'],mother:['weaver','matron'],elder:['matron','merchant']};
// what is work to whom, best first
const WORK={father:[['mend','sailor'],['hammer','sailor'],['load','sailor'],['pick','farmhand'],['load','farmhand'],['browse','farmhand'],['keep','farmhand']],
  mother:[['crouch','townswoman'],['mend','farmhand'],['browse','townswoman'],['sweep','townswoman'],['keep','townswoman'],['keep','keeper']],
  elder:[['sit','elder'],['knit','elder'],['sit','townswoman'],['knit','townswoman'],['sit','farmhand']],child:[['floor','girl'],['floor','boy']]};

export function* settleFamilies(L,{thing,solid,unsolid,deck}){
  const {I,R,great}=L,r=mulberry32(L.seed*977+5),pick=a=>a[r()*a.length|0],key=I.stop?.key,taken=[];
  L.homes=[];L.fowl=[];if(!key)return;   // only where the ferry calls
  const near=(x,z,q)=>L.toWay(x,z)<q+1.2||L.dist(x,z)<q+4||L.holes.some(h=>hyp(h.x-x,h.z-z)<h.r+q+0.6)||L.solids.some(s=>Math.abs(s.x-x)<9&&hyp(s.x-x,s.z-z)<(s.r??Math.max(s.w,s.d)/2)+q)||L.domes.some(d=>Math.abs(hyp(d.x-x,d.z-z)-d.r)<q+0.5)
    ||taken.some(t=>hyp(t[0]-x,t[1]-z)<t[2]+q)||L.plots.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.z-z))<7.4+q)||L.spots.some(s=>hyp(s.x-x,s.z-z)<q+0.35);
  // ---- the small islands by the ferry get huts: by the way in, on level ground, doors to the middle
  const hub=L.landings[0],more=great?0:R>100?3:R>45?3:R>24?2:1;
  for(const slack of [0,0.35])for(let t=0;t<900&&L.homes.length<more;t++){
    const a=r()*TAU,q=Math.sqrt(r())*(Math.min(R,60)),cx=R>60?hub.in[0]*0.8:0,cz=R>60?hub.in[1]*0.8:0,x=cx+Math.cos(a)*q,z=cz+Math.sin(a)*q;
    if(L.toWay(x,z)<3.3-slack||near(x,z,2.7-slack)||L.homes.some(h=>hyp(h.x-x,h.z-z)<7.5))continue;
    let lo=9,hi=-9;for(let i=0;i<9;i++){const h=L.ground(x+((i%3)-1)*2.2,z+((i/3|0)-1)*2.2).h;lo=Math.min(lo,h);hi=Math.max(hi,h)}if(hi-lo>0.5+slack)continue;
    const yaw=Math.atan2(x-cx*0.6,z-cz*0.6),h={x,z,yaw,w:4.4,d:3.6,fresh:true};h.y=thing('hut',x,z,yaw);L.huts.push(h);solid({x,z,yaw,w:4.7,d:3.9,top:h.y+2.6});L.homes.push(h);
    const [lx,lz]=put(h,h.w/2-0.3,-h.d/2-0.45);L.lamps.push([lx,h.y+2,lz,0.8])}
  // ---- every hut opens: walls with a doorway for the one block it was, a floor, and things inside
  const homes=L.huts.map((h,n)=>{const long=h.w>5,Z=h.d/2,X=h.w/2,ins=insideOf(long),t=L.things.find(t=>(t.kind==='hut'||t.kind==='longhut')&&t.x===h.x&&t.z===h.z);
    // (where the ground rises within, the house stands a little higher)
    let top=-9;for(let u=-1;u<=1;u+=0.5)for(let v=-1;v<=1;v+=0.5){const [x,z]=put(h,u*X,v*Z);top=Math.max(top,L.ground(x,z).h)}
    const lift=clamp(top-h.y-0.05,0,0.3);h.y+=lift;t.y=h.y;t.kind=long?'longhome':'home';for(const l of L.lamps)if(hyp(l[0]-h.x,l[2]-h.z)<X+1)l[1]+=lift;
    unsolid(L.solids.find(s=>s.x===h.x&&s.z===h.z&&s.w>4));
    const wall=(u,v,w,d,top=2.6)=>{const [x,z]=put(h,u,v);solid({x,z,yaw:h.yaw,w,d,top:h.y+top})};
    for(const s of [-1,1]){wall(s*(X+DOOR)/2,-Z,X-DOOR,WALL);wall(s*X,0,WALL,h.d)}wall(0,Z,h.w,WALL);
    {const [x,z]=put(h,0,-0.4);deck({x,z,yaw:h.yaw,w:h.w+0.4,d:h.d+1.1,y:h.y+FLOOR})}
    // where the ground falls away before the door, a log to step on
    {const [x,z]=put(h,0,-Z-1.19),g=L.ground(x,z).h,rise=h.y+FLOOR-g;if(rise>0.3){const y=g+rise*0.5;L.things.push({kind:'doorlog',x,z,y,yaw:h.yaw,seed:0.4});deck({x,z,yaw:h.yaw,w:1.5,d:0.52,y})}}
    const low=(o,w,d,top)=>wall(o.x,o.z,w,d,FLOOR+top);
    for(const m of ins.mats)low(m,m.w,m.d,0.3);low(ins.hearth,0.95,0.7,0.8);low(ins.table,ins.table.w,ins.table.d,0.42);low(ins.jars,0.5,0.5,0.6);low(ins.chest,0.6,0.4,0.5);
    const [hx,hz]=put(h,ins.hearth.x,ins.hearth.z-0.5);L.lamps.push([hx,h.y+0.75,hz,0.85]);
    for(const q of L.things)if(q.kind==='stool'&&L.deckAt(q.x,q.z)===h.y+FLOOR)q.y=h.y+FLOOR;
    return Object.assign(h,{n,long,ins})});
  L.homes=homes;
  // ---- who lives in it
  yield;
  const add=(m,act,x,z,yaw,hours,o)=>L.spots.push({act,x,z,yaw,who:m.who,seed:m.seed,as:m.as,kin:m.kin,chance:at(...hours),...o});
  const mine=new Set();
  const claim=(m,h,far)=>{let best=null,score=1e9;for(const s of L.spots){if(s.kin||mine.has(s)||s.as)continue;const k=WORK[m.part].findIndex(([a,w])=>a===s.act&&w===s.who);if(k<0)continue;const q=hyp(s.x-h.x,s.z-h.z);if(q<far&&q+k*3<score){score=q+k*3;best=s}}
    if(!best)return false;mine.add(best);Object.assign(best,{who:m.who,seed:m.seed,as:m.as,kin:m.kin,chance:at(...DAY)});return true};
  const front=(h,u,v)=>{const [x,z]=put(h,u,-h.d/2-v);return [x,z]};
  // a clear bit of ground near (x,z)
  const some=(x,z,from,to,q,fn)=>{for(let i=0;i<60;i++){const a=r()*TAU,l=from+r()*(to-from),u=x+Math.cos(a)*l,v=z+Math.sin(a)*l;if(!near(u,v,q)){fn(u,v,Math.atan2(u-x,v-z));return true}}return false};
  const stand=(kind,x,z,yaw,w,d,top,o)=>{const h=thing(kind,x,z,yaw,o);taken.push([x,z,Math.max(w,d)/2]);if(top)solid({x,z,yaw,w,d,top:h+top});return h};
  for(const h of homes)taken.push([h.x,h.z,h.w*0.5+0.4],[...front(h,0,1.6),1.1]);
  // ---- each little settlement outside the hamlet has its fire, a garden, washing and hens
  const inHamlet=h=>L.home?.huts.includes(h),groups=[];for(const h of homes){if(inHamlet(h))continue;const g=groups.find(g=>g.some(o=>hyp(o.x-h.x,o.z-h.z)<34));if(g)g.push(h);else groups.push([h])}
  const fires=L.home?[{x:L.home.fire.x,z:L.home.fire.z,homes:homes.filter(inHamlet),old:true}]:[];
  for(const g of groups){const cx=g.reduce((s,h)=>s+front(h,0,3)[0],0)/g.length,cz=g.reduce((s,h)=>s+front(h,0,3)[1],0)/g.length;
    some(cx,cz,0,9,1.9,(x,z)=>{const h=stand('fire',x,z,0,1.5,1.5,0);solid({x,z,r:0.7,top:h+0.8});taken.push([x,z,2.5]);L.lamps.push([x,h+0.9,z,1.1]);fires.push({x,z,homes:g})})||fires.push({x:cx,z:cz,homes:g,none:true});
    for(const [i,h] of g.entries()){
      if(!great||i<2)some(h.x,h.z,h.w*0.5+2.4,h.w*0.5+6,2.15,(x,z)=>{const yaw=h.yaw+(r()-0.5)*0.3,o={x,z,yaw};stand('garden',x,z,yaw,3.7,3.1,0.55);const [u,v]=put(o,0.3,-2.05);if(!taken.slice(0,-1).some(t=>hyp(t[0]-u,t[1]-v)<t[2]))L.spots.push({act:'crouch',x:u,z:v,yaw:yaw+Math.PI,who:'townswoman',chance:[.4,0,0,0,1,1]})});
      if(i%2===0)some(h.x,h.z,h.w*0.5+2.6,h.w*0.5+8,2.5,(x,z)=>{const yaw=h.yaw+(r()-0.5)*0.4,o={x,z,yaw},y=stand('wash',x,z,yaw,5,0.3,0);for(const e of [-2.5,2.5]){const [a,b]=put(o,e,0);solid({x:a,z:b,r:0.1,top:y+2})}const [u,v]=put(o,0.6,-0.75);L.spots.push({act:'browse',x:u,z:v,yaw:yaw+Math.PI,who:'townswoman',chance:[.4,0,0,0,1,1]})});
      for(const [kind,w] of i%2?[['wood',2.2]]:[['jars',1.5],['wood',2.2]]){const u=(kind==='jars'?1:-1)*(h.w/2+0.75),[x,z]=put(h,u,0.4);if(!L.solids.some(s=>hyp(s.x-x,s.z-z)<(s.r??0)+0.8&&s.r)&&L.toWay(x,z)>1.6)stand(kind,x,z,h.yaw+(u>0?-1:1)*Math.PI/2,w,0.75,0.9)}
      if(h.fresh){const [x,z]=front(h,-h.w/2+0.7,0.62);thing('stool',x,z,h.yaw);L.things.at(-1).y=h.y+FLOOR;L.seat.push({x,z,yaw:h.yaw,h:0.46})}
    }
    yield;
    if(!great||g.length>1)some(cx,cz,3,13,1.3,(x,z,a)=>{const yaw=a;stand('bench',x,z,yaw,1.7,0.5,0.45);for(const u of [-0.42,0.42]){const [a,b]=put({x,z,yaw},u,0);L.seat.push({x:a,z:b,yaw,h:0.46});L.spots.push({act:'sit',x:a,z:b,yaw,who:'elder',chance:[.6,0,0,0,1,1]})}});
    if(!great)some(cx,cz,6,22,3,(x,z,a)=>{const yaw=a+Math.PI/2,o={x,z,yaw};stand('skiff',x,z,yaw,2.2,6.6,1.2);const [u,v]=put(o,1.75,0.5);L.spots.push({act:'hammer',x:u,z:v,yaw:yaw+Math.PI/2,who:'sailor',chance:[.4,0,0,0,1,1]})});
    if(!great)some(cx,cz,4,20,2.4,(x,z,a)=>{const o={x,z,yaw:a};stand('nets',x,z,a,4.4,0.5,1.8);const [u,v]=put(o,0.7,-0.8);L.spots.push({act:'mend',x:u,z:v,yaw:a+Math.PI,who:'sailor',chance:[.4,0,0,0,1,1]})})}
  yield;
  // hens by the doors, one cock to a yard
  for(const f of fires)for(const [i,h] of f.homes.entries()){if(i>5||i%2&&f.old)continue;const [x,z]=front(h,(r()-0.5)*2,2.4);for(let k=0,n=i?2:4;k<n;k++){const a=r()*TAU,q=0.6+r()*1.6;L.fowl.push({x:x+Math.cos(a)*q,z:z+Math.sin(a)*q,seed:r(),cock:!i&&!k})}}
  // ---- the families
  let count=0;const isle=ISLE_NAMES[key];
  for(const f of fires){
    const ring=[];if(f.old)for(const s of L.spots)if(!s.kin&&hyp(s.x-f.x,s.z-f.z)<2.7&&s.act!=='keep')ring.push(s);   // the green's own stools
    if(!f.old&&!f.none)for(let i=0;i<5;i++){const a=i*TAU/5+0.4,x=f.x+Math.cos(a)*2,z=f.z+Math.sin(a)*2;if(L.toWay(x,z)<0.8||L.dist(x,z)<4.5||L.solids.some(s=>hyp(s.x-x,s.z-z)<(s.r??Math.max(s.w,s.d)/2)+0.3))continue;const yaw=Math.atan2(x-f.x,z-f.z);thing('stool',x,z,yaw);L.seat.push({x,z,yaw,h:0.46});ring.push({act:'sit',x,z,yaw,fresh:true})}
    const talkers=[];yield;
    for(const [i,h] of [...f.homes.entries()].sort((a,b)=>(b[0]%3===2)-(a[0]%3===2)||a[0]-b[0])){
      const id=`isle${I.n}.${h.n}`,home={id,members:[]};count++;
      const old=h.long||i%3===1,father=h.long||i%3!==1||r()<0.4,kids=1+(r()*(h.long?2.99:1.99)|0);h.baby=r()<(old?0.25:0.55);
      const parts=[...(old?['elder']:[]),...(father?['father']:[]),'mother',...Array(Math.min(kids,2)).fill('child')];
      h.kin=id;h.members=parts.map((part,n)=>{const who=pick(WHO[part]),body=part==='child'?who:part==='elder'?BODY.elder[(count+n)&1]:pick(BODY[part]);
        return {part,who,seed:0.02+r()*0.96,as:{role:'town',body},kin:{id:`${id}.${n}`,family:id,part,body,who,isle,home:[h.x,h.z],...(h.baby&&part!=='child'&&{baby:true})}}});
      const [two,cot,third]=[h.ins.mats[0],h.ins.mats[1],h.ins.mats[2]];let lying=0,little=0;const seats=new Set();
      for(const m of h.members){
        // (in one house of three the grown ones sit on by the fire or stand and talk till late)
        const late=i%3===2&&m.part!=='mother'&&m.part!=='child';m.evening=late?[0,1]:EVENING;
        // asleep: the parents on the broad mat, the old one with them where there is no third
        const bed=m.part==='child'?cot:m.part==='elder'&&third?third:two,[u,v,turn]=bed===third?lies(bed,0,1):bed===cot?lies(cot,little++,h.members.filter(o=>o.part==='child').length):lies(two,lying++,2);
        {const [x,z]=put(h,u,v);const watch=f.old&&!i&&m.part==='elder'&&ring[0];if(!watch){add(m,'lie',x,z,h.yaw+turn,NIGHT,{up:-0.28,within:8});const up=m.part==='child'?0.14:0;L.things.push({kind:'cover',x:x+Math.sin(h.yaw+turn)*up,z:z+Math.cos(h.yaw+turn)*up,y:h.y+FLOOR,yaw:h.yaw+turn,seed:m.seed,v:m.seed*2|0,s:m.part==='child'?0.94:1})}
          // one old one sits up by the green's fire
          else add(m,'sit',ring[0].x+0.01,ring[0].z+0.06,ring[0].yaw,NIGHT)}
        // supper round the low table, and the dark hour too
        {const free=h.ins.seats.filter(s=>!seats.has(s)),q=free.find(s=>(s[3]==='sit')===(m.part==='elder'||m.part==='father'))||free[0];seats.add(q);const [a,b,c,act]=q,[x,z]=put(h,a,b);add(m,act,x,z,h.yaw+c,late?[3]:SUPPER,{within:8.5})}
        // the day's work: a place that was there already, or something by the house
        let day=claim(m,h,m.part==='child'?26:f.old?32:44);
        if(!day){const by=m.part==='child'?['play',0.6+n_(m)*0.7,2.4+n_(m)]:m.part==='elder'?['knit',-h.w/2+0.7,f.old?1.25:0.62]:m.part==='mother'?['sweep',0.95,1.55]:['mend',1.5,1.75],[x,z]=front(h,by[1],by[2]);
          add(m,by[0],x,z,h.yaw+(by[0]==='sweep'?Math.PI:0),DAY)}
        // the evening: someone cooks, the children play before the door, the others sit by the fire or stop to talk
        if(m.part==='mother'){const [a,b,c]=h.ins.cook,[x,z]=put(h,a,b);add(m,'keep',x,z,h.yaw+c,EVENING,{within:10})}
        else if(m.part==='child'){const [x,z]=front(h,-0.8+n_(m)*1.3,2.9+n_(m)*0.7);add(m,'play',x,z,h.yaw,EVENING)}
        else{const s=ring.find(s=>!s.used);if(s){s.used=true;if(!s.fresh&&!s.kin)s.chance=at(4,5,6).map((c,i)=>c&&s.chance[i]);add(m,'sit',s.x+0.02,s.z-0.05,s.yaw,m.evening)}
          else talkers.push([m,h])}
      }
    }
    // the rest in twos before somebody's door
    for(let i=0;i<talkers.length;i+=2){const [m,h]=talkers[i],[x,z]=front(h,1.35,2.1),o=talkers[i+1];add(m,o?'talk':'watch',x,z,h.yaw+(o?-Math.PI/2:Math.PI),m.evening);if(o)add(o[0],'talk',x+Math.cos(h.yaw)*0.95,z-Math.sin(h.yaw)*0.95,h.yaw+Math.PI/2,o[0].evening)}
  }
  // what stands inside, the family's own: a cradle where there is a baby
  for(const h of homes)L.things.push({kind:h.long?'longinside':'inside',x:h.x,z:h.z,y:h.y,yaw:h.yaw,seed:r(),v:h.baby?1:0});
}
