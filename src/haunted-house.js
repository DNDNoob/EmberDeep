import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const HAUNTED_DEPTH=17;
// Research uses 11 for the Mimic and starts room sightings at 13.
export const GROUNDSKEEPER=64;
export const STORY=2.42;
export const SPIKE_BOOTS='Boots of Spike Resistance';
const house={x0:6,x1:27,z0:2,z1:39};
const court={x0:12,x1:19,z0:9,z1:16};
const within=(r,x,z,p=0)=>x>r.x0-p&&x<r.x1+p&&z>r.z0-p&&z<r.z1+p;
const steps=22,run=5.5,rise=STORY/steps;
const stair=(center,level)=>({x0:center-.83,x1:center+.83,z0:4.7,z1:4.7+run,center,level});
const stairs=[stair(7.5,0),stair(25.5,1)];
const secrets=[
  {name:'bookcase',x:9.55,z:8,w:1.33},
  {name:'fireplace',x:22.3,z:17,w:1.36}
];
const windowXs=[[10.5,13.2,19.8,23],[10.5,13.2,19.8,23],[9,13.2,19.8,23]];
export const courtyardAt=(x,z,p=0)=>within(court,x,z,p);
export const hauntedStory=feet=>Math.min(2,Math.max(0,Math.floor((feet+rise*.6)/STORY)));
export const pedestal={x:15.5,z:14.85};
export const guardHome={x:15.5,z:12.1};

const wing={front:23,columns:5,rows:4,step:4};
const wingRooms=Array.from({length:wing.columns*wing.rows},(_,i)=>({
  x:8.5+(i%wing.columns)*wing.step,z:25.5+Math.floor(i/wing.columns)*wing.step
}));
const wingEntries=[wingRooms[0].x,wingRooms[wing.columns-1].x];

function wingWalls(level,line,gap,random){
  const links=[],{columns,rows,step,front}=wing;
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const room=row*columns+col,{x,z}=wingRooms[room];
    if(col+1<columns)links.push({a:room,b:room+1,axis:'x',at:x+1.5,lo:front+row*step,door:z});
    if(row+1<rows)links.push({a:room,b:room+columns,axis:'z',at:front+(row+1)*step,lo:house.x0+col*step,door:x});
  }
  // Start with a spanning tree, then open three extra connections for loops and alternate routes.
  const parent=wingRooms.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i)i=parent[i];return i};
  for(let i=links.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [links[i],links[j]]=[links[j],links[i]];
  }
  const closed=[];
  for(const link of links){
    const a=root(link.a),b=root(link.b);
    if(a===b)closed.push(link);
    else parent[b]=a;
  }
  const solid=new Set(closed.slice(3));
  for(const link of links){
    const {axis,at,lo,door}=link,blocked=solid.has(link);
    const hi=axis==='z'&&lo+step===26?house.x1:lo+step;
    line(level,axis,at,lo,hi,blocked?[]:[gap(door,1.68)]);
  }
  line(level,'z',front,house.x0,house.x1,wingEntries.map(x=>gap(x,1.68)));
}
export function carveHaunted(grid,width,random=()=>.5){
  grid.fill(1);
  for(let z=house.z0;z<house.z1;z++)for(let x=house.x0;x<house.x1;x++){
    grid[z*width+x]=0;
  }
  const walls=[];
  const line=(level,axis,at,lo,hi,gaps=[],style='wall',height=STORY)=>{
    let cursor=lo;
    const piece=(a,b)=>{if(b>a)walls.push({level,axis,at,lo:a,hi:b,style,height})};
    for(const [a,b] of gaps){piece(cursor,a);cursor=b}
    piece(cursor,hi);
  };
  const gap=(x,w=1.44)=>[x-w/2,x+w/2];
  for(let level=0;level<3;level++){
    line(level,'x',house.x0,house.z0,house.z1,[],'outer');
    line(level,'x',house.x1,house.z0,house.z1,[],'outer');
    line(level,'z',house.z1,house.x0,house.x1,[],'outer');
    wingWalls(level,line,gap,random);
    const openings=windowXs[level].map(x=>gap(x,1.22));
    if(level===0)openings.splice(2,0,gap(16.5,1));
    line(level,'z',2,6,27,openings,'outer');
    for(const x of windowXs[level])line(level,'z',2,x-.61,x+.61,[],'window');

    if(level===0){
      line(level,'z',8,8.34,25.2,[gap(secrets[0].x,secrets[0].w),gap(13.65),gap(19.85)]);
      line(level,'x',10.65,8,13.7,[],'wall');
      line(level,'z',13.7,8.34,10.65,[gap(9.35,1.36)]);
      line(level,'x',8.34,8,13.7,[[10.6,12.0]]); // side entrance to the west stair
      line(level,'z',17,19,27,[gap(secrets[1].x,secrets[1].w),gap(25.7)]);
      line(level,'z',19.1,6,19,[gap(8.3),gap(16.65)]);
      line(level,'x',12,9,16);
      line(level,'x',19,9,16);
      line(level,'z',9,12,19,[gap(15.5,1.72)]);
      line(level,'z',16,12,19);
    }else{
      line(level,'z',8,level===1?8.34:6,level===2?24.66:27,[gap(11.4),gap(20.2),...(level===1?[[24.65,26.4]]:[])]);
      line(level,'x',16.5,2,8);
      line(level,'z',19,6,27,[gap(10.4),gap(22.3)]);
      line(level,'x',16.5,19,23);
      for(const [axis,at,lo,hi] of [['x',12,9,16],['x',19,9,16],['z',9,12,19],['z',16,12,19]])
        line(level,axis,at,lo,hi,[],'rail',.86);
    }
  }
  const stairsRails=[];
  for(const s of stairs){
    for(const x of [s.x0,s.x1]){
      stairsRails.push({s,x});
      line(s.level+1,'x',x,s.z0,s.z1,[],'rail',.86);
    }
    line(s.level+1,'z',s.z0,s.x0,s.x1,[],'rail',.86);
  }
  const doors=secrets.map(d=>({...d,opened:false,angle:0}));
  const lamps=[
    [12,1.55,4.7],[20.7,1.6,5.5],[8.2,1.45,14.5],[11.7,1.6,17],[21.1,1.9,12.3],[24.7,1.5,14.3],[24.8,1.48,21.6],[9.6,1.45,21.4],
    [10,3.9,5.2],[20.8,3.9,4],[11,3.9,12.4],[20,3.9,15.9],[17,3.95,17],[25.5,3.9,21.2],
    [10,6.35,4],[21,6.35,5.3],[11,6.35,12.2],[21,6.35,13.9],[10,6.35,21],[23,6.35,21]
  ];
  for(let level=0;level<3;level++)for(const [i,{x,z}] of wingRooms.entries()){
    if(i%2===level%2)lamps.push([x-.85,level*STORY+1.52,z-.88]);
  }
  const furniture=[];
  return {start:[16,3],exit:[9,21],walls,stairsRails,doors,lamps,furniture};
}

function shaftAt(level,x,z,p=0){
  return stairs.some(s=>s.level+1===level&&within(s,x,z,p));
}
export function hauntedGround(x,z,feet){
  const level=hauntedStory(feet);
  for(const s of stairs){
    if(!within(s,x,z)||feet<s.level*STORY-.12)continue;
    const tread=s.level*STORY+(1+Math.floor((z-s.z0)/run*steps))*rise;
    if(feet>=tread-rise-.004)return tread;
  }
  if(level===0||courtyardAt(x,z)||shaftAt(level,x,z))return 0;
  return level*STORY;
}
export function hauntedCeiling(x,z,feet){
  if(!within(house,x,z))return 1.25;
  if(courtyardAt(x,z))return Infinity;
  const next=hauntedStory(feet)+1;
  return shaftAt(next,x,z)?(next+1)*STORY:next*STORY-.10;
}
function wallNear(w,x,z,p){
  const along=w.axis==='x'?z:x,across=w.axis==='x'?x:z;
  return along>w.lo-p&&along<w.hi+p&&Math.abs(across-w.at)<p+.055;
}
export function hauntedBlocked(h,x,z,feet,height,radius){
  if(hauntedGround(x,z,feet)>feet+rise+.006)return true;
  if(h.walls.some(w=>feet+height>w.level*STORY&&feet<w.level*STORY+w.height-.025&&wallNear(w,x,z,radius)))return true;
  for(const {s,x:edge} of h.stairsRails){
    if(z>s.z0+.38&&z<s.z1&&Math.abs(x-edge)<radius+.035&&feet+height>s.level*STORY&&feet<(s.level+1)*STORY-.025)return true;
  }
  for(const d of h.doors){
    if(feet>=1.6)continue;
    const dx=x-(d.x-d.w/2),dz=z-d.z,c=Math.cos(d.angle),s=Math.sin(d.angle);
    const u=dx*c+dz*s,v=dz*c-dx*s;
    if(u>-radius&&u<d.w+radius&&Math.abs(v)<radius+.10)return true;
  }
  return h.furniture.some(o=>feet+height>o.y&&feet<o.y+o.h-.02&&within(o,x,z,radius));
}

export function propInReach(h,x,z,feet,yaw){
  if(feet>.65)return null;
  return h.doors.find(d=>{
    if(d.opened)return false;
    const dx=d.x-x,dz=d.z-z,n=Math.hypot(dx,dz);
    return n<1.45&&dx*Math.cos(yaw)+dz*Math.sin(yaw)>n*.67;
  });
}
export function guardTarget(t){
  return !t.inSafe&&t.y<.8&&courtyardAt(t.x,t.z,-.25);
}
export function stepGroundskeeper(s,dt,target){
  s.cooldown=Math.max(0,(s.cooldown||0)-dt);
  const x=target?.x??guardHome.x,z=target?.z??guardHome.z;
  const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz);
  s.state=Number(!!target);
  if(d>.01)s.face=Math.atan2(dz,dx);
  if(d>(target?.inv>0?.72:.48)){
    const step=Math.min(d,(target?1.85:1.2)*dt);
    s.x=THREE.MathUtils.clamp(s.x+dx/d*step,court.x0+.46,court.x1-.46);
    s.z=THREE.MathUtils.clamp(s.z+dz/d*step,court.z0+.46,court.z1-.46);
  }
  if(target&&target.inv<=0&&d<.68&&!s.cooldown){s.cooldown=1.25;return true}
  return false;
}

const stone=0x4b4142,brick=0x75504b,trim=0x4e3431,wood=0x36231f,gold=0xbb8f53;
const brown=0x6c3e31,linen=0x9c8773,iron=0x303638,leaf=0x424b35;
const red=0x692c36,green=0x435749,plaster=0x726665;
const modelMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89});
const skyMaterial=new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false});
const glassMaterial=new THREE.MeshBasicMaterial({color:0x9cc9d9,transparent:true,opacity:.11,depthWrite:false,side:THREE.DoubleSide});
const lightMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
const unitBox=new THREE.BoxGeometry();
const unitSphere=new THREE.IcosahedronGeometry(1,1);
const unitPipe=new THREE.CylinderGeometry(1,1,1,8);
const unitCone=new THREE.ConeGeometry(1,1,7);
const axisY=new THREE.Vector3(0,1,0);
const color=new THREE.Color();
function batch(){
  const parts=[];
  function paint(geometry,c,x,y,z,sx,sy,sz,rotation){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone();
    g.scale(sx,sy,sz);
    if(typeof rotation==='number')g.rotateY(rotation);
    else if(rotation)g.applyQuaternion(rotation);
    g.translate(x,y,z);
    color.setHex(c);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(g);
  }
  const box=(c,x,y,z,sx,sy,sz,angle)=>paint(unitBox,c,x,y,z,sx,sy,sz,angle);
  const ellipsoid=(c,x,y,z,sx,sy,sz,angle)=>paint(unitSphere,c,x,y,z,sx,sy,sz,angle);
  const pipe=(c,a,b,r)=>{
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),v=to.clone().sub(from);
    const l=v.length(),m=from.addScaledVector(v,.5);
    if(l>0)paint(unitPipe,c,m.x,m.y,m.z,r,l,r,new THREE.Quaternion().setFromUnitVectors(axisY,v.normalize()));
  };
  return {box,ellipsoid,pipe,cone:(...args)=>paint(unitCone,...args),mesh(material=modelMaterial){
    const geometry=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    return new THREE.Mesh(geometry,material);
  }};
}
function shades(hex,random,amount=.23){
  return color.setHex(hex).multiplyScalar(1+(random()-.5)*amount).getHex();
}
function web(model,x,y,z,dx,dz,r){
  const points=Array.from({length:7},(_,i)=>{
    const a=i*Math.PI/12;
    return [x+dx*r*Math.cos(a),y-r*Math.sin(a),z+dz*r*Math.cos(a)];
  });
  const center=[x,y,z],c=0xaaac9f;
  for(const p of points)model.pipe(c,center,p,.0033);
  for(const k of [.23,.4,.57,.75,.93])for(let i=1;i<points.length;i++)
    model.pipe(c,...points.slice(i-1,i+1).map(p=>p.map((v,j)=>center[j]+(v-center[j])*k)),.0027);
}
function damagedWall(m,w,random){
  const {axis,at,lo,hi,level,style,height}=w,y=STORY*level;
  const box=(c,u,v,len,h,depth,offset=0)=>axis==='x'?m.box(c,at+offset,y+v,u,depth,h,len):m.box(c,u,y+v,at+offset,len,h,depth);
  if(style==='window'){
    box(stone,(lo+hi)/2,.29,hi-lo,.58,.23);
    box(stone,(lo+hi)/2,2.09,hi-lo,.66,.23);
    for(const x of [lo,hi])box(trim,x,1.23,.16,1.31,.24);
    box(trim,(lo+hi)/2,.57,hi-lo+.18,.11,.32);
    box(trim,(lo+hi)/2,1.83,hi-lo+.18,.105,.27);
    for(const x of [(lo+hi)/2,lo+.26,hi-.26])box(iron,x,1.21,.035,1.18,.12);
    box(iron,(lo+hi)/2,1.15,hi-lo,.036,.1);
    box(iron,(lo+hi)/2,1.56,hi-lo,.036,.1);
    return;
  }
  if(style==='rail'){
    for(let u=lo+.08;u<hi;u+=.25)box(trim,u,.42,.043,.79,.075);
    box(wood,(lo+hi)/2,.83,hi-lo+.06,.08,.15);
    box(trim,(lo+hi)/2,.09,hi-lo,.07,.12);
    return;
  }
  const outer=style==='outer';
  box(outer?stone:plaster,(lo+hi)/2,height/2,hi-lo,height,.115);
  for(let row=0;row<12;row++){
    for(let u=lo-(row%2)*.24;u<hi;u+=.48){
      const a=Math.max(lo,u),b=Math.min(hi,u+.46);
      if(b-a<.05)continue;
      const crumbled=outer?random()<.82:random()<.18+Math.max(0,3-row)*.15;
      if(!crumbled)continue;
      box(shades(row<3?stone:brick,random,.48),(a+b)/2,.10+row*.195,b-a,.174,.128+random()*.045);
    }
  }
  for(const [v,h,d] of [[.065,.13,.19],[.57,.08,.15],[height-.09,.13,.19]])box(trim,(lo+hi)/2,v,hi-lo,h,d);
  if(hi-lo>1.3&&random()<.67){
    const u=lo+.08;
    if(axis==='x')web(m,at+.105,y+height-.09,u,0,1,.48+random()*.28);
    else web(m,u,y+height-.09,at+.105,1,0,.48+random()*.28);
  }
}
function floorboards(m,random,y){
  for(let z=house.z0+.125;z<house.z1;z+=.25)for(let x=house.x0;x<house.x1;){
    const length=z>4.5&&z<10.5?.5:1;
    const cx=x+length/2;
    x+=length;
    if(courtyardAt(cx,z)||shaftAt(Math.round(y/STORY),cx,z))continue;
    m.box(shades((Math.floor((z-house.z0)/.25)%7===0)?0x49342e:wood,random,.65),cx,y-.047,z,length-.006,.094,.241);
  }
}
function rug(m,x,y,z,w,d,c){
  m.box(c,x,y+.012,z,w,.025,d);
  for(const side of [-1,1]){
    m.box(gold,x+side*(w/2-.08),y+.026,z,.027,.014,d-.11);
    m.box(gold,x,y+.026,z+side*(d/2-.08),w-.11,.014,.027);
  }
  for(let dz=-d/2+.45;dz<d/2-.25;dz+=.67){
    m.box(shades(c,()=>.88,.65),x,y+.029,z+dz,.24,.008,.24,Math.PI/4);
  }
}
function furniture(m,h){
  const {box,ellipsoid,pipe}=m;
  const block=(x,y,z,w,d,height)=>h.furniture.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y,h:height});
  const seat=(x,y,z,w,d,a=0)=>{
    box(trim,x,y+.18,z,w,.32,d);
    box(red,x,y+.33,z,w-.12,.11,d-.1);
    box(brown,x,y+.52,z+(a?-1:1)*(d/2-.04),w,.37,.13);
    for(const dx of [-1,1])box(trim,x+dx*(w/2-.05),y+.4,z,.12,.25,d);
    block(x,y,z,w,d,.68);
  };
  const bed=(x,y,z,c)=>{
    box(wood,x,y+.16,z,1.48,.27,2.12);
    box(trim,x,y+.53,z+.99,1.56,.96,.13);
    box(trim,x,y+.29,z-1.02,1.53,.52,.11);
    for(const dx of [-.69,.69]){
      pipe(gold,[x+dx,y+.12,z+.99],[x+dx,y+1.12,z+.99],.035);
      ellipsoid(gold,x+dx,y+1.12,z+.99,.07,.07,.07);
    }
    box(linen,x,y+.34,z,1.32,.16,1.89);
    box(c,x,y+.445,z-.24,1.31,.076,1.39);
    box(shades(c,()=>.85,.6),x,y+.49,z-.3,1.29,.015,.10);
    for(const dx of [-.32,.32])ellipsoid(linen,x+dx,y+.46,z+.64,.29,.075,.21);
    block(x,y,z,1.48,2.12,1);
  };
  const table=(x,y,z,w,d)=>{
    box(trim,x,y+.59,z,w,.10,d);
    for(const dx of [-1,1])for(const dz of [-1,1])
      box(wood,x+dx*(w/2-.08),y+.28,z+dz*(d/2-.08),.095,.56,.095);
    block(x,y,z,w,d,.64);
  };
  rug(m,16.5,0,5.43,2.4,4.3,red);
  for(const x of [12.1,20.85])for(const z of [3.7,6.95]){
    box(stone,x,.07,z,.67,.14,.67);
    box(trim,x,1.22,z,.35,2.3,.35);
    box(stone,x,2.31,z,.58,.16,.58);
    block(x,0,z,.41,.41,STORY);
  }
  rug(m,9.35,0,15.45,2.7,2.6,green);
  seat(7.15,0,15.55,.69,1.14);seat(10.54,0,16.4,1.6,.7,1);
  table(8.4,0,16.45,.64,.57);
  web(m,6.17,2.19,13.03,0,1,.92);
  web(m,11.84,2.23,16.42,0,-1,.71);
  web(m,26.84,2.21,11.56,0,1,.87);
  rug(m,22.85,0,12.52,4.5,5.6,red);
  for(const z of [10.4,14.35]){
    table(25.31,0,z,1.48,.85);
    for(const dx of [-.4,.4]){
      seat(25.31+dx,0,z+.83,.47,.49);
      seat(25.31+dx,0,z-.83,.47,.49,1);
    }
  }
  table(23.9,0,21,2,.99);
  for(const x of [10.5,21.65]){
    rug(m,x,STORY,4.4,3,3.6,x<15?red:green);
    bed(x,STORY,3.8,x<15?red:green);
    table(x+1.28,STORY,4.73,.66,.57);
    seat(x+.81,STORY,6.85,.68,.6);
  }
  for(let level=0;level<3;level++)for(const [i,{x,z}] of wingRooms.entries()){
    const y=level*STORY,kind=(i+level*2)%5,px=x-1.33,pz=z-1.42;
    if(kind===0){
      bed(px,y,pz+.35,level%2?green:red);
      rug(m,x+.12,y,z,1.45,2.35,red);
    }else if(kind===1){
      seat(px,y,pz,1.05,.58,1);
      table(x+1.15,y,z+1.02,.7,.62);
      rug(m,x,y,z,1.7,2.15,green);
    }else if(kind===2){
      table(px,y,pz,1.08,.68);
      box(linen,px,y+.66,pz,.35,.035,.28,.23);
      seat(x+1.12,y,z+1.05,.55,.62);
    }else{
      for(const [dx,dz] of [[0,0],[.65,.15],[0,.69]]){
        const cx=px+dx,cz=pz+dz;
        box(trim,cx,y+.25,cz,.49,.47,.52);
        box(brown,cx,y+.28,cz-.259,.32,.057,.026,.75);
        block(cx,y,cz,.49,.52,.49);
      }
    }
  }
  for(const [x,z] of [[9,21.5],[24.4,20.8],[9.9,14.7],[21.7,6.3]]){
    const y=2*STORY;
    box(brown,x,y+.47,z,1.2,.94,.65);
    for(const dx of [-.49,.49])box(trim,x+dx,y+.47,z,.09,.96,.71);
    for(const dy of [.19,.48,.75]){
      box(trim,x,y+dy,z-.34,1.02,.23,.035);
      ellipsoid(gold,x,y+dy,z-.37,.06,.04,.037);
    }
    block(x,y,z,1.2,.65,.95);
    web(m,x-.58,y+.91,z-.37,1,0,.56);
  }
}
function doorModel(d){
  const m=batch(),{box}=m;
  const u=d.w/2;
  if(d.name==='bookcase'){
    box(wood,u,.92,0,d.w,1.84,.19);
    for(const x of [.046,d.w-.046])box(trim,x,.93,-.06,.09,1.86,.25);
    for(const y of [.14,.51,.88,1.25,1.62,1.84]){
      box(trim,u,y,0,d.w,.075,.30);
      if(y>1.7)continue;
      for(let i=0;i<12;i++){
        const x=.14+i*.091;
        if((i+Math.round(y*100))%7===0)continue;
        const size=.17+(i*7%8)*.018;
        box([red,green,gold,linen,brown][i%5],x,y+.035+size/2,-.105,.069,size,.079);
      }
    }
  }else{
    box(stone,u,1.09,.065,d.w,2.18,.22);
    box(0x211d1d,u,.43,-.072,.78,.72,.08);
    for(const x of [.14,d.w-.14])for(let i=0;i<6;i++)box(i%2?brick:stone,x,.1+i*.164,-.09,.245,.155,.22);
    box(brick,u,.95,-.075,1.23,.22,.27);
    box(gold,u,1.075,-.093,1.3,.065,.29);
    box(trim,u,.061,-.16,d.w,.10,.39);
    for(let i=0;i<6;i++)box(i%2?brick:stone,u,1.15+i*.169,-.068,.87,.15,.15);
  }
  const mesh=m.mesh();
  mesh.position.set(d.x-d.w/2,0,d.z);
  return mesh;
}
function forestBackdrop(random){
  const m=batch();
  m.box(0x495265,16,3,-44,120,39,.24);
  m.box(0x343b42,16,-.25,-18,115,.24,61);
  // Far trunks fade into the blue-gray haze behind the darker foreground trees.
  for(let row=0;row<5;row++)for(let i=0;i<26;i++){
    const x=-18+i*2.75+random()*2.6,z=-3.1-row*6.8-random()*4.2;
    const h=3+random()*7,w=.42+random()*1.37;
    const c=[0x19282b,0x263338,0x303e48,0x394550,0x424c5c][row];
    m.pipe(c,[x,-.1,z],[x+.22,h,z+.12],.095+random()*.11);
    if(i%5===0){
      for(const side of [-1,1])for(let k=0;k<3;k++){
        const y=h*(.43+k*.17);
        m.pipe(c,[x,y,z],[x+side*(1.2-k*.25),y+1.18,z+.55*side],.04);
      }
    }else for(let k=0;k<3;k++)m.cone(c,x,h*(.47+k*.19),z,w*(1-k*.20),h*.50,w*(1-k*.20),random()*6.28);
  }
  for(let i=0;i<180;i++){
    const z=1-random()*34,x=-22+random()*75,c=z>-8?0x273438:z>-19?0x303d46:0x3b4652;
    m.ellipsoid(c,x,-.12+random()*.22,z,.4+random()*2.2,.14+random()*.31,.5+random());
  }
  return m.mesh(skyMaterial);
}
function chandelier(m,glow,x,y,z,size){
  const {pipe,box,ellipsoid}=m,ring=Array.from({length:8},(_,i)=>[x+Math.cos(i*Math.PI/4)*size,y,z+Math.sin(i*Math.PI/4)*size]);
  pipe(iron,[x,y-.13,z],[x,y+.62,z],.027);
  for(const [i,p] of ring.entries()){
    pipe(gold,p,ring[(i+1)%ring.length],.035);
    pipe(iron,[x,y-.13,z],p,.026);
    box(linen,p[0],p[1]+.075,p[2],.065,.15,.065);
    glow.ellipsoid(0xffbc67,p[0],p[1]+.17,p[2],.026,.065,.026);
    ellipsoid(gold,p[0],p[1]-.11,p[2],.033,.053,.033);
  }
}
function bootsModel(){
  const m=batch();
  for(const side of [-1,1]){
    const x=side*.115;
    m.box(0x323136,x,.045,-.025,.172,.08,.29);
    m.ellipsoid(0x51423a,x,.115,-.065,.088,.089,.172);
    m.box(0x705143,x,.235,.049,.163,.257,.155);
    m.box(gold,x,.347,.049,.181,.047,.173);
    for(const y of [.15,.225,.298]){
      m.box(iron,x,y,-.034,.173,.027,.022);
      m.box(gold,x,y,-.051,.042,.038,.021);
    }
  }
  return m.mesh();
}
export function buildHaunted(f,random){
  const h=f.haunted,m=batch(),glow=batch(),glass=batch();
  for(let level=0;level<3;level++){
    floorboards(m,random,level*STORY);
    for(const x of windowXs[level])glass.box(0xffffff,x,level*STORY+1.2,1.98,1.17,1.2,.01);
  }
  for(const wall of h.walls)damagedWall(m,wall,random);
  for(let z=house.z0;z<house.z1;z++)for(let x=house.x0;x<house.x1;x++){
    if(courtyardAt(x+.5,z+.5))continue;
    m.box(shades(wood,random,.4),x+.5,3*STORY-.08,z+.5,.998,.16,.998);
  }
  m.box(stone,16.5,-.065,.99,1,.13,2.03);
  for(const x of [15.95,17.05])m.box(brick,x,.64,.99,.10,1.28,2.03);
  m.box(stone,16.5,1.29,.99,1.19,.19,2.03);
  for(const s of stairs){
    for(let i=0;i<steps;i++){
      const depth=run/steps,y=s.level*STORY+(i+1)*rise,z=s.z0+(i+.5)*depth;
      m.box(shades(brown,random,.38),s.center,y-.055,z,s.x1-s.x0,.11,depth+.019);
      m.box(trim,s.center,y-.11,z-depth/2,s.x1-s.x0,.12,.044);
      if(i%2===0)for(const x of [s.x0,s.x1])m.box(trim,x,y+.35,z,.04,.68,.041);
    }
    for(const x of [s.x0,s.x1])m.pipe(wood,[x,s.level*STORY+.73,s.z0],[x,(s.level+1)*STORY+.73,s.z1],.063);
  }
  for(const tr of f.traps){
    m.box(iron,tr.x,.006,tr.z,.89,.018,.89);
    for(const dx of [-.22,.22])for(const dz of [-.22,.22])
      m.ellipsoid(stone,tr.x+dx,.021,tr.z+dz,.08,.016,.08);
  }
  h.furniture.length=0;
  furniture(m,h);
  chandelier(m,glow,16.5,1.66,5.6,.74);
  chandelier(m,glow,22.4,1.67,12.4,.68);
  for(const [x,y,z] of h.lamps)if(y<1.58||y>2.5){
    m.box(gold,x,y-.10,z,.16,.18,.16);
    m.box(iron,x,y-.23,z,.23,.06,.23);
    glow.ellipsoid(0xff9b54,x,y,z,.055,.085,.055);
  }
  for(let z=9;z<16;z+=.43)for(let x=12;x<19;x+=.43){
    const path=Math.abs(x-15.5)<.94||Math.abs(z-12.5)<.67;
    m.box(shades(path?0x575956:leaf,random,.57),x+.19,-.055,z+.19,.415,.10,.415);
    if(!path&&random()<.29){
      const y=random()*.24;
      m.ellipsoid(shades(leaf,random,.8),x,.02,z,.32,.12+y,.25);
      for(let i=0;i<4;i++)m.pipe(leaf,[x,0,z],[x+(random()-.5)*.46,y+.17,z+(random()-.5)*.47],.012);
    }
  }
  for(const x of [12,19])for(const z of [9,16]){
    m.box(stone,x,.46,z,.38,.91,.38);
    m.ellipsoid(stone,x,.94,z,.24,.17,.24);
  }
  for(let i=0;i<47;i++){
    const side=i%2?-1:1,x=15.5+side*(2.65+random()*.62),y=.35+random()*5.1,z=9.06+random()*6.85;
    for(let j=0;j<4;j++)m.ellipsoid(shades(leaf,random,.65),x+(random()-.5)*.22,y+random()*.31,z+(random()-.5)*.32,.13,.077,.14);
  }
  const {x,z}=pedestal;
  m.box(stone,x,.09,z,1.16,.18,.98);
  m.box(brick,x,.37,z,.74,.54,.65);
  m.box(gold,x,.62,z,.82,.08,.72);
  m.box(stone,x,.68,z,.96,.075,.80);
  h.furniture.push({x0:x-.48,x1:x+.48,z0:z-.4,z1:z+.4,y:0,h:.71});
  for(let i=0;i<53;i++){
    const x=i%2?6.22+random()*.4:26.4+random()*.37,z=2.6+random()*19.8;
    m.box(shades(brick,random,.72),x,.03+random()*.055,z,.07+random()*.18,.07,.12+random()*.13,random()*6.28);
  }
  for(const d of h.doors)m.box(plaster,d.x,(STORY+1.84)/2,d.z,d.w,STORY-1.84,.13);
  const root=m.mesh();
  root.geometry.addGroup(0,root.geometry.attributes.position.count,0);
  root.material=[modelMaterial];
  root.userData.haunted=true;
  const doorMeshes=h.doors.map(d=>doorModel(d));
  const boots=bootsModel();boots.position.set(x,.75,z);
  const guard=buildGroundskeeper();
  root.add(forestBackdrop(random),glass.mesh(glassMaterial),glow.mesh(lightMaterial),...doorMeshes,boots,guard);
  h.visuals={doorMeshes,boots,guard};
  poseHaunted(h,f.shades.find(s=>s.type===GROUNDSKEEPER),false,0);
  return root;
}
export function buildGroundskeeper(){
  const coat=0x37483e,hide=0x524a44,bone=0xb5a691;
  const b=batch(),g=batch();
  b.ellipsoid(coat,0,.53,0,.27,.37,.21);
  for(const x of [-.11,.11]){
    b.box(hide,x,.18,0,.13,.35,.13);
    b.box(iron,x,.065,.041,.16,.13,.24);
  }
  b.ellipsoid(bone,0,.87,.034,.135,.145,.123);
  b.box(hide,0,.97,.027,.34,.047,.30);
  b.ellipsoid(hide,0,1.02,.014,.13,.10,.116);
  b.box(iron,0,.47,.16,.43,.059,.12);
  b.box(gold,0,.47,.23,.082,.066,.022);
  for(const x of [-.05,.05])g.ellipsoid(0xf5a55d,x,.873,.145,.023,.018,.014);
  b.pipe(coat,[-.19,.69,.01],[-.26,.46,.21],.075);
  b.pipe(coat,[.19,.69,.04],[.34,.61,.22],.077);
  b.ellipsoid(bone,.34,.60,.24,.062,.059,.067);
  b.pipe(brown,[.34,.3,.24],[.34,1.43,.28],.025);
  b.pipe(iron,[.23,1.40,.27],[.45,1.40,.27],.026);
  for(const x of [.23,.34,.45])b.pipe(iron,[x,1.40,.27],[x,1.59,.30],.015);
  const mesh=b.mesh();
  mesh.add(g.mesh(lightMaterial));
  return mesh;
}
export function poseHaunted(h,guard,bootsOwned,time){
  h.doors.forEach((d,i)=>{
    h.visuals.doorMeshes[i].rotation.y=-d.angle;
  });
  h.visuals.boots.visible=!bootsOwned;
  const g=h.visuals.guard;
  g.visible=!!guard&&guard.x>0&&!guard.dead;
  if(g.visible){
    g.position.set(guard.x,(guard.state?Math.abs(Math.sin(time*13))*.05:0),guard.z);
    g.rotation.y=Math.PI/2-guard.face;
  }
}

export function disposeHaunted(mesh){
  mesh.traverse(child=>child.geometry?.dispose());
}

export function hauntedDiorama(){
  const m=batch();
  for(let i=0;i<3;i++){
    const y=i*.19;
    m.box(brick,0,y,0,1.5,.19,1.30);
    for(const x of [-.48,-.25,.25,.48]){
      m.box(0x333744,x,y+.01,.652,.109,.109,.02);
      m.box(iron,x,y+.01,.669,.017,.109,.012);
      m.box(0x7c6761,x,y-.048,.685,.126,.017,.031);
    }
    for(const x of [-.73,.73])m.box(stone,x,y+.093,0,.085,.026,1.36);
  }
  m.box(wood,0,.482,.015,1.6,.026,1.39);
  for(const x of [-.56,.56])m.box(brick,x,.58,-.22,.15,.23,.19);
  m.box(wood,0,.006,.665,.13,.193,.019);
  m.box(0x3c4739,0,-.11,0,1.79,.04,1.58);
  const model=m.mesh();
  model.rotation.set(.28,-.45,0);
  return model;
}
