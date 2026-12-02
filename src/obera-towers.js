import * as THREE from 'three';
import {worldSign} from './archive-hall.js';

// These stops define the occupied floors, elevator controls, and bridge portals.
export const OBERA_TOWERS=[
  {name:'Meridian Spire',x:-65,z:152,w:54,d:51,h:846,pad:'meridian',stops:[
    [0,'Street lobby'],[70,'West crossing'],[103,'Grand crossing'],[246,'Midcity crossing'],[606,'Cloud crossing'],[840,'Observatory'],[847.2,'Rooftop garden']
  ]},
  {name:'Helix Tower',x:65,z:152,w:47,d:49,h:692,pad:'helix',stops:[
    [0,'Street lobby'],[103,'Grand crossing'],[246,'Midcity crossing'],[606,'Cloud crossing'],[686,'Observatory'],[693.2,'Rooftop garden']
  ]},
  {name:'Aster Tower',x:-146,z:152,w:41,d:47,h:482,stops:[
    [0,'Street lobby'],[70,'West crossing'],[476,'Observatory']
  ]}
];
export const OBERA_ROOFTOPS=OBERA_TOWERS.filter(tower=>tower.pad).map(tower=>({
  id:tower.pad,name:tower.name+' rooftop',x:tower.x,z:tower.z-6,y:tower.stops.at(-1)[0]
}));
const crossings=[
  [2,0,70,'Meridian Spire','Aster Tower'],
  [0,1,103,'Helix Tower','Meridian Spire',true],
  [0,1,246,'Helix Tower','Meridian Spire'],
  [0,1,606,'Helix Tower','Meridian Spire',true]
];
const shaftHalf=2.4,cabinDepth=4.4,cabinHeight=3.5,walkRadius=.24,panelReach=2.8;
const widthAt=(tower,y)=>tower.w*(1-.27*y/tower.h);
const stopDuration=(tower,from,to)=>1.15+Math.abs(tower.stops[to][0]-tower.stops[from][0])/90;
const within=(value,min,max)=>value>=min&&value<=max;
const contains=(area,x,z,margin=0)=>within(x,area.left+margin,area.right-margin)&&within(z,area.south+margin,area.north-margin);

export function createOberaTowers(parent,{box,glazed,facades,plant}){
  const surfaceZones=[],walls=[],controls=[],lifts=[];
  const cube=new THREE.BoxGeometry();
  const alloy=color=>new THREE.MeshStandardMaterial({color,roughness:.66,metalness:.27});
  const lit=color=>new THREE.MeshBasicMaterial({color});
  const frame=alloy(0x293d4a),panel=alloy(0x536575),stone=alloy(0xb7b7ab),bronze=alloy(0x94674c);
  const tile=alloy(0x637987),ceiling=alloy(0x394c5a),wood=alloy(0x764b3a),seat=alloy(0x376267);
  const soil=alloy(0x394b39),warm=lit(0xffd5a3),ice=lit(0x8ed9eb),gold=lit(0xf0b470),padDeck=alloy(0x293d4b);
  const pane=new THREE.MeshStandardMaterial({color:0x94c6d7,transparent:true,opacity:.14,depthWrite:false,roughness:.2});
  const signStyle={background:'#152833',border:'#487580',color:'#ecf3e7',font:'600 68px "Segoe UI"',subFont:'500 39px "Segoe UI"'};
  const cameraPoint=new THREE.Vector3();
  const floorCanvas=document.createElement('canvas');floorCanvas.width=floorCanvas.height=128;
  const paint=floorCanvas.getContext('2d');
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const tint=126+(row*19+col*11)%16;
    paint.fillStyle='rgb('+[tint,tint+12,tint+17].join(',')+')';
    paint.fillRect(col*32,row*32,32,32);
    paint.strokeStyle='#61747c';paint.strokeRect(col*32+.5,row*32+.5,31,31);
  }
  const floorMap=new THREE.CanvasTexture(floorCanvas);
  floorMap.colorSpace=THREE.SRGBColorSpace;floorMap.wrapS=floorMap.wrapT=THREE.RepeatWrapping;floorMap.anisotropy=4;
  const terrazzo=new THREE.MeshStandardMaterial({map:floorMap,roughness:.76});

  function label(parent,text,x,y,z,w,h,rotation=0){
    const sign=worldSign(parent,text,x,y,z,w,h,signStyle);
    sign.rotation.y=rotation;return sign;
  }
  function part(parent,mat,x,y,z,w,h,d){
    const mesh=new THREE.Mesh(cube,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
    return mesh;
  }
  function barrier(x,y,z,w,h,d){
    walls.push({left:x-w/2,right:x+w/2,south:z-d/2,north:z+d/2,bottom:y,top:y+h});
  }
  function fixture(mat,x,y,z,w,h,d){
    box(mat,x,y+h/2,z,w,h,d);barrier(x,y,z,w,h,d);
  }
  function bench(x,y,z){
    fixture(frame,x,y,z,3.7,.47,1.02);
    box(wood,x,y+.53,z,3.85,.14,1.13);
    box(seat,x,y+.83,z+.47,3.75,.53,.22);
  }
  function planter(x,y,z,w,d,kind,scale){
    fixture(bronze,x,y,z,w,.56,d);
    box(soil,x,y+.566,z,w-.15,.09,d-.15);
    plant(kind,x,y+.59,z,scale);
  }
  function register(mesh,lift,stop,cab){
    const control={mesh,lift,stop,cab,id:controls.length};
    controls.push(control);return control;
  }

  function room(tower,index,stopIndex){
    const {x,z,d,name,stops}=tower,[y,stopName]=stops[stopIndex];
    const ground=y===0,top=stopName==='Observatory';
    const h=ground?7:5.8,w=widthAt(tower,y),west=x-w/2,east=x+w/2,south=z-d/2,north=z+d/2;
    const connected=direction=>crossings.some(([a,b,level])=>level===y&&(direction<0?b:a)===index);
    surfaceZones.push({left:west-.08,right:east+.08,south:south-.08,north:north+.25,y,h});
    if(!ground)box(tile,x,y-.23,z,w,.46,d);
    const floor=new THREE.PlaneGeometry(w,d),uv=floor.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/6,uv.getY(i)*d/6);
    const finish=new THREE.Mesh(floor,terrazzo);
    finish.position.set(x,y+.018,z);finish.rotation.x=-Math.PI/2;parent.add(finish);
    box(ceiling,x,y+h-.19,z,w,.38,d);
    for(let u=west+2;u<east;u+=4){
      box(frame,u,y+h-.44,z,.18,.32,d-.6);
      box(warm,u+.2,y+h-.584,z,.095,.04,d-2.2);
    }
    for(const side of [-1,1]){
      const gx=x+side*(w/2-4.7);
      box(bronze,gx,y+.014,z,.11,.023,d-1.2);
      box(ice,gx+side*.21,y+.014,z,.058,.023,d-1.25);
      for(const row of [-1,1]){
        const pz=z+row*(d/2-7);
        planter(gx,y,pz,4.4,2.9,top?'oak0':'shrub0',top?.62:1.3);
        if(!top)bench(gx,y,pz-row*3.1);
      }
    }
    // Each opening is cut into the façade and shares its width with the adjacent walkable zone.
    function wall(alongX,fixed,center,span,opening,doorHeight,outside){
      function segment(start,end){
        const width=end-start;
        if(width<=0)return;
        const at=(start+end)/2,px=alongX?at:fixed,pz=alongX?fixed:at;
        const dims=t=>alongX?[width,t]:[t,width];
        const [bw,bd]=dims(.39),[gw,gd]=dims(.105);
        box(frame,px,y+.32,pz,bw,.64,bd);
        box(frame,px,y+h-.39,pz,bw,.78,bd);
        box(pane,px,y+h/2,pz,gw,h-1,gd);
        barrier(px,y,pz,bw,h,bd);
        for(let a=start+.12;a<end;a+=3.25){
          const [mw,md]=alongX?[.18,.37]:[.37,.18];
          box(panel,alongX?a:fixed,y+h/2,alongX?fixed:a,mw,h,md);
        }
      }
      const start=center-span/2,end=center+span/2;
      if(!opening){segment(start,end);return}
      segment(start,center-opening);segment(center+opening,end);
      const dims=alongX?[opening*2,.43]:[.43,opening*2];
      const px=alongX?center:fixed,pz=alongX?fixed:center;
      box(frame,px,y+(doorHeight+h)/2,pz,dims[0],h-doorHeight,dims[1]);
      barrier(px,y+doorHeight,pz,dims[0],h-doorHeight,dims[1]);
      for(const sign of [-1,1]){
        const edge=center+sign*opening;
        box(outside?gold:ice,alongX?edge:fixed,y+doorHeight/2,alongX?fixed:edge,.1,doorHeight,.1);
      }
    }
    wall(true,south,x,w,ground?3.6:0,4.6,true);
    wall(true,north,x,w,shaftHalf,3.45,false);
    wall(false,west,z,d,connected(-1)?4:0,4.8,false);
    wall(false,east,z,d,connected(1)?4:0,4.8,false);

    const deckTitle=top?'Observation deck':ground?'Street lobby':stopName;
    label(parent,[name.toUpperCase(),deckTitle+'  /  '+Math.round(y*3.28084)+' FT'],
      x,y+3.96,north-.29,6.4,.85,Math.PI);
    if(ground){
      label(parent,[name.toUpperCase(),'PUBLIC LOBBY  /  ELEVATORS'],x,y+5.05,south-.28,11,1.36,Math.PI);
      box(frame,x,4.92,south-2,13,.26,4.2);
      box(warm,x,4.78,south-3.62,11.9,.05,.12);
      for(const side of [-1,1]){
        box(panel,x+side*5.85,.011,south-3.1,1.2,.019,6.2);
        planter(x+side*6.4,0,south-4.5,2.2,2.4,'mossrock0',1.07);
        box(bronze,x+side*3.12,.028,z,.15,.017,d-1.25);
        for(const pz of [z-11,z+10]){
          fixture(frame,x+side*9,y,pz,.68,h-.45,.68);
          box(warm,x+side*9,y+h/2,pz-.36,.105,h-1,.047);
          planter(x+side*12,y,pz,3.4,2.8,'oak0',.48);
          bench(x+side*13,y,pz+2.85);
        }
      }
      for(let pz=south+2;pz<north-2;pz+=4)box(stone,x,.031,pz,5.9,.017,.074);
      fixture(wood,x-7,y,z-4,4.8,.98,1.56);
      box(stone,x-7,y+1.01,z-4,5,.13,1.72);
      label(parent,['TOWER DIRECTORY','STREET  /  CROSSINGS  /  OBSERVATORY'],x-7,y+1.63,z-4.42,3.4,.82,Math.PI);
    }else if(top){
      const sculpture=new THREE.Mesh(new THREE.TorusGeometry(1.6,.085,8,44),gold);
      sculpture.position.set(x,y+2.34,z-5);sculpture.rotation.set(.6,.32,.6);parent.add(sculpture);
      fixture(frame,x,y,z-5,3.5,.52,2.4);
      label(parent,['OBERA I','OBSERVATION DECK'],x,y+1.39,z-6.18,2.3,.72,Math.PI);
      bench(x-7,y,z-9);bench(x+7,y,z-9);
    }else{
      for(const side of [-1,1]){
        if(!connected(side))continue;
        const crossing=crossings.find(([a,b,level])=>level===y&&(side<0?b:a)===index);
        label(parent,[side<0?crossing[4]:crossing[3],stopName],x+side*(w/2-.37),y+3.97,z,5.8,.76,-side*Math.PI/2);
      }
      fixture(panel,x-5,y,z+7,2.5,.86,1.25);
      box(stone,x-5,y+.9,z+7,2.7,.12,1.4);
    }
    return {y,h,north};
  }

  function rooftop(tower){
    const {x,z,d}=tower,{y,z:padZ}=OBERA_ROOFTOPS.find(pad=>pad.id===tower.pad);
    const w=widthAt(tower,y)+3,south=z-d/2,north=z+d/2;
    surfaceZones.push({left:x-w/2,right:x+w/2,south,north:north+.25,y,h:7,outdoor:true});
    box(tile,x,y-.64,z,w,1.28,d);
    box(padDeck,x,y+.017,padZ+1,23,.034,36);
    for(const side of [-1,1]){
      const edge=x+side*(w/2-.18);
      barrier(edge,y,z,.17,1.3,d);
      box(pane,edge,y+.62,z,.14,1.24,d);
      box(bronze,edge,y+1.25,z,.19,.09,d);
      box(ice,x+side*10.9,y+.065,padZ+1,.15,.08,35);
      for(let i=0;i<5;i++)box(gold,x+side*10.9,y+.1,padZ-15+i*8,.43,.14,.47);
      for(const pz of [padZ-11,padZ+3,padZ+18]){
        const gx=x+side*(w/2-3.65);
        planter(gx,y,pz,5.2,5.4,'oak0',.65);
        plant('shrub0',gx+side*1.15,y+.62,pz-1.52,1.38);
        plant('mossrock0',gx-side*.91,y+.62,pz+1.49,.92);
        if(pz!==padZ-11)bench(gx,y,pz-4.05);
      }
      box(bronze,x+side*2.82,y+.029,(padZ+19+north)/2,.095,.05,north-padZ-19);
    }
    function railAcross(mid,z,span){
      barrier(mid,y,z,span,1.3,.17);
      box(pane,mid,y+.62,z,span,1.24,.14);
      box(bronze,mid,y+1.25,z,span,.09,.19);
    }
    railAcross(x,south+.16,w);
    for(const side of [-1,1])railAcross(x+side*(w/4+shaftHalf/2),north,w/2-shaftHalf);
    for(const dz of [-16.8,18.8])box(gold,x,y+.061,padZ+dz,21,.059,.16);
    for(const side of [-1,1])box(warm,x+side*1.25,y+.07,padZ-10.9,.18,.038,3.1);
    box(warm,x,y+.07,padZ-10.9,2.5,.038,.18);
    for(const side of [-1,1]){
      box(frame,x+side*2.76,y+1.86,north,.24,3.72,.5);
      box(ice,x+side*2.76,y+1.7,north-.269,.068,3.1,.06);
    }
    box(frame,x,y+3.7,north,6.05,.36,.65);
    label(parent,[tower.name.toUpperCase(),'ROOFTOP GARDEN  /  ELEVATOR'],x,y+3.7,north-.34,5.68,.58,Math.PI);
    const mastX=x+w/2-1.15,mastZ=south+1.05,mastH=9;
    fixture(frame,mastX,y,mastZ,.45,mastH,.45);
    box(gold,mastX,y+mastH,mastZ,.56,.42,.56);
    return {y};
  }

  function buildTower(tower,index){
    const {x,z,d,h,stops}=tower;
    const rooms=stops.filter(([,name])=>name!=='Rooftop garden').map((_,stop)=>room(tower,index,stop));
    let low=0;
    for(const {y,h:roomHeight} of rooms){
      if(y>low){
        const width=widthAt(tower,(low+y)/2),height=y-low-.46;
        glazed(x,low,z,width,height,d,facades[index]);
        for(const side of [-1,1]){
          box(frame,x+side*(width/2-.18),low+height/2,z-d/2-.1,.58,height,.46);
          box(ice,x+side*(width/2-.18),low+height/2,z-d/2-.38,.13,height,.11);
        }
        box(frame,x,y-.44,z,Math.max(width,widthAt(tower,y))+.5,.42,d+.55);
      }
      low=y+roomHeight;
    }
    if(tower.pad)rooms.push(rooftop(tower));
    else{
      box(bronze,x,h+.58,z,widthAt(tower,h)+1,1.15,d+1);
      box(frame,x,h+h*.06,z,3.5,h*.12,3.5);
      box(gold,x,h+h*.12,z,1.65,2.4,1.65);
    }

    const front=z+d/2,back=front+cabinDepth,shaftHeight=Math.max(h,stops.at(-1)[0]+cabinHeight);
    for(const side of [-1,1]){
      box(panel,x+side*2.68,shaftHeight/2,back,.3,shaftHeight,.34);
      box(ice,x+side*2.68,shaftHeight/2,back+.21,.087,shaftHeight,.09);
      barrier(x+side*shaftHalf,0,(front+back)/2,.27,shaftHeight,cabinDepth);
    }
    barrier(x,0,back,shaftHalf*2+.5,shaftHeight,.24);
    for(let y=14;y<h;y+=21){
      box(frame,x,y,back,5.65,.23,.27);
      for(const side of [-1,1])box(frame,x+side*2.66,y,(front+back)/2,.29,.23,cabinDepth);
    }

    const car=new THREE.Group();car.position.set(x,0,front);parent.add(car);
    part(car,tile,0,-.18,cabinDepth/2,4.68,.36,cabinDepth);
    part(car,frame,0,cabinHeight-.1,cabinDepth/2,4.68,.23,cabinDepth);
    part(car,warm,0,cabinHeight-.235,cabinDepth/2,2.8,.045,2.9);
    part(car,pane,0,cabinHeight/2,cabinDepth-.15,4.61,cabinHeight,.1);
    part(car,bronze,0,1.02,cabinDepth-.26,4.49,.065,.16);
    for(const side of [-1,1]){
      part(car,pane,side*2.31,cabinHeight/2,cabinDepth/2,.11,cabinHeight,cabinDepth);
      part(car,ice,side*2.26,.22,cabinDepth/2,.055,.09,cabinDepth);
      for(const pz of [.12,cabinDepth-.2])part(car,frame,side*2.26,cabinHeight/2,pz,.27,cabinHeight,.25);
    }
    const doors=[-1,1].map(side=>part(car,frame,side*1.15,1.71,.079,2.29,3.42,.12));
    part(car,frame,2.27,1.8,1.61,.16,2.46,2.7);
    const display=label(car,['ELEVATOR','Street lobby'],2.172,2.73,1.61,2.46,.53,-Math.PI/2);
    const lift={tower,car,front,back,doors,display,landings:[],travel:{from:0,to:0,start:0},openStop:0,gateStop:null,renderKey:''};
    lifts.push(lift);
    for(const [i,[,name]] of stops.entries()){
      const z=1.07+(i%2)*1.18,y=2.13-Math.floor(i/2)*.48;
      register(label(car,[String(i+1)+'  '+name],2.172,y,z,1.1,.38,-Math.PI/2),index,i,true);
    }
    for(const [i,{y}] of rooms.entries()){
      const gate=part(parent,frame,x,y+1.71,front-.08,shaftHalf*2,3.42,.14);
      const indicator=label(parent,'CALL ELEVATOR',x+3.46,y+1.49,front-.27,1.36,.51,Math.PI);
      register(indicator,index,i,false);
      lift.landings.push({gate,indicator});
    }
  }

  function buildBridge(a,b,y,arched){
    const left=a.x+widthAt(a,y)/2-.67,right=b.x-widthAt(b,y)/2+.67;
    const span=right-left,x=(left+right)/2,z=a.z,h=4.8;
    surfaceZones.push({left:left-.06,right:right+.06,south:z-4,north:z+4,y,h});
    barrier(x,y+h-.25,z,span,.25,8.4);
    box(frame,x,y-.64,z,span,1.06,8.22);
    box(tile,x,y-.072,z,span,.144,7.8);
    box(ceiling,x,y+h-.13,z,span,.26,8.4);
    for(const side of [-1,1]){
      const edge=z+side*3.95;
      barrier(x,y,edge,span,h,.12);
      box(pane,x,y+2.57,edge,span,4.45,.12);
      box(bronze,x,y+.94,edge-side*.11,span,.09,.19);
      box(ice,x,y+.17,edge-side*.09,span,.12,.13);
      box(warm,x,y+h-.277,edge-side*.39,span,.065,.12);
      for(let u=left+.32;u<right;u+=5.6){
        box(panel,u,y+h/2,edge,.27,h,.33);
        box(frame,u,y+h-.24,z,.24,.22,7.9);
      }
      if(arched){
        const n=Math.ceil(span/5),rise=Math.min(24,span*.25);
        for(let i=0;i<n;i++){
          const t=(i+.5)/n,height=rise*Math.sin(t*Math.PI),slope=Math.atan(rise*Math.PI*Math.cos(t*Math.PI)/span);
          box(gold,left+span*t,y+h+1.25+height,z+side*4.48,span/n/Math.cos(slope)+.11,.39,.36,slope);
          if(i%2===0)box(panel,left+span*t,y+h+(1.25+height)/2,z+side*4.48,.17,1.25+height,.21);
        }
      }
    }
    for(const side of [-1,1])box(bronze,x,y+.021,z+side*2.76,span,.024,.079);
    for(let u=left+2;u<right;u+=4)box(stone,u,y+.018,z,.06,.025,7.65);
  }
  OBERA_TOWERS.forEach(buildTower);
  for(const [a,b,y,,,arched] of crossings)buildBridge(OBERA_TOWERS[a],OBERA_TOWERS[b],y,arched);

  function cabinAt(lift,x,z,feet){
    return Math.abs(x-lift.tower.x)<shaftHalf&&within(z,lift.front,lift.back)&&within(feet,lift.car.position.y-.45,lift.car.position.y+cabinHeight);
  }
  function floorAt(x,z,feet,margin=0){
    const lift=lifts.find(l=>cabinAt(l,x,z,feet));
    if(lift)return {y:lift.car.position.y,h:cabinHeight};
    return surfaceZones.find(zone=>within(feet,zone.y-.45,zone.y+zone.h)&&contains(zone,x,z,margin));
  }
  function blocked(x,z,feet){
    for(const wall of walls){
      if(feet>wall.top||feet+1.12<wall.bottom||!contains(wall,x,z,-walkRadius))continue;
      return true;
    }
    for(const lift of lifts){
      if(Math.abs(x-lift.tower.x)>shaftHalf+walkRadius||Math.abs(z-lift.front)>walkRadius+.055)continue;
      const stop=lift.tower.stops[lift.openStop];
      if(!stop||Math.abs(feet-stop[0])>1.9)return true;
    }
    return feet>8&&!floorAt(x,z,feet,walkRadius);
  }
  function collide(body,offset,origin){
    const feet=body.y+offset;
    if(blocked(body.x,origin.z,feet))body.x=origin.x;
    if(blocked(body.x,body.z,feet))body.z=origin.z;
  }

  function advance(time,walker,offset){
    for(const lift of lifts){
      const {tower,travel,car,front,back}=lift;
      const {from,to,start}=travel;
      const duration=stopDuration(tower,from,to),elapsed=time-start;
      const moving=from!==to&&elapsed<duration;
      const fromY=tower.stops[from][0],toY=tower.stops[to][0];
      const progress=moving?THREE.MathUtils.smoothstep(elapsed,.32,duration-.3):1;
      const y=THREE.MathUtils.lerp(fromY,toY,progress);
      if(walker&&cabinAt(lift,walker.x,walker.z,walker.y+offset)){
        walker.y+=y-car.position.y;
        if(moving&&walker.z<front+walkRadius)walker.z=front+walkRadius+.02;
      }
      car.position.y=y;
      const openStop=moving?-1:to;
      const closing=moving?Math.min(THREE.MathUtils.smoothstep(elapsed,0,.32),1-THREE.MathUtils.smoothstep(elapsed,duration-.3,duration)):0;
      lift.doors.forEach((door,index)=>{
        door.visible=closing>.001;door.scale.x=2.29*closing;
        door.position.x=(index===0?-1:1)*(2.29-door.scale.x/2);
      });
      if(lift.gateStop!==openStop){
        lift.gateStop=openStop;
        for(const [i,{gate,indicator}] of lift.landings.entries()){
          gate.visible=openStop!==i;
          indicator.setLabel(moving?'IN TRANSIT':i===to?'CAR HERE':'CALL ELEVATOR');
        }
      }
      lift.openStop=openStop;
      const renderKey=moving?'moving/'+to+'/'+Math.floor(y/40):'at/'+to;
      if(lift.renderKey!==renderKey){
        lift.renderKey=renderKey;
        lift.display.setLabel(moving?['EN ROUTE · '+Math.round(y*3.28084)+' FT',tower.stops[to][1]]:['ELEVATOR',tower.stops[to][1]]);
      }
    }
  }
  function canUse(control,pose,offset){
    if(!control||!pose)return false;
    const lift=lifts[control.lift];
    if(lift.openStop<0)return false;
    const feet=pose.y+offset;
    const {x,z}=pose,inside=cabinAt(lift,x,z,feet);
    if(Math.abs(x-lift.tower.x)>3.46+panelReach||Math.abs(z-lift.front)>cabinDepth+panelReach)return false;
    if(control.cab?!inside:inside||z>=lift.front)return false;
    parent.worldToLocal(control.mesh.getWorldPosition(cameraPoint));
    return Math.hypot(cameraPoint.x-x,cameraPoint.y-(feet+1.57),cameraPoint.z-z)<panelReach;
  }
  function aim(ray,pose,offset){
    const available=controls.filter(control=>canUse(control,pose,offset));
    const hit=ray.intersectObjects(available.map(control=>control.mesh),false)[0];
    if(!hit||hit.distance>panelReach+1.1)return null;
    const control=available.find(item=>item.mesh===hit.object),lift=lifts[control.lift];
    const label=control.cab?'Ride to '+lift.tower.stops[control.stop][1]:
      control.stop===lift.openStop?'Elevator is here':'Call elevator';
    return {kind:'oberaLift',id:control.id,label};
  }
  function use(id,pose,offset,time){
    const control=Number.isInteger(id)?controls[id]:null;
    if(!canUse(control,pose,offset))return false;
    const lift=lifts[control.lift];
    if(control.stop===lift.openStop)return false;
    lift.travel={from:lift.openStop,to:control.stop,start:time};
    lift.openStop=-1;
    return true;
  }
  function cameraBlocked(x,y,z){
    for(const wall of walls)if(within(y,wall.bottom,wall.top)&&contains(wall,x,z,-.06))return true;
    return false;
  }
  return {floorAt,collide,advance,aim,use,cameraBlocked,
    snapshot:()=>lifts.map(lift=>lift.travel),
    sync:trips=>trips?.forEach((trip,i)=>{lifts[i].travel=trip})};
}
