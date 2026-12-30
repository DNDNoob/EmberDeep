// The dungeon beside the barracks: "heavily fortified", cut back into the hill. A walled yard with the prison cart, steps up to the gate
// lodge, the warder's room, the evidence store and a chapel niche, and a stair down to the cells. Dark, wet, lamp and torch lit; sober.
const PI=Math.PI,STONE=[0.20,0.19,0.17],WET=[0.062,0.066,0.06],ALL=[1,1,1,1,1,1],DAY=[0.9,0.6,0.2,0.6,1,1];
const W=3.5,X0=-14,cells=[],items=[],spots=[];
const EMPTY=3,HELD={0:['sit','stool'],1:['lie','cot'],2:['floor'],4:['sit','stool'],5:['lie','cot'],6:['floor'],7:['sit','stool']};
for(let i=0;i<8;i++){
  const x=X0+W*i,door={x:x+2.5,z:8.6,w:1.2};
  cells.push({x:x+1.8,z:10.2,yaw:0,door,empty:i===EMPTY,open:i===EMPTY});
  if(i)items.push({k:'partition',x,z:10.7,yaw:PI/2,w:4.2});
  // the bars either side of the door
  for(const [a,b] of [[x,door.x-0.6],[door.x+0.6,x+W]])items.push({k:'bars',x:(a+b)/2,z:8.6,w:b-a});
  items.push({k:'cot',x:x+0.65,z:11.7},{k:'bucket',x:x+3,z:12.3},{k:'straw',x:x+2,z:11.9},{k:'chain',x:x+2.2,z:12.76});
  const h=HELD[i];if(h){
    if(h[0]==='lie')spots.push({act:'lie',x:x+0.65,z:11.7,y:0.02,who:'pauper',chance:ALL});
    else if(h[0]==='sit'){items.push({k:'stool',x:x+1.7,z:11.3});spots.push({act:'sit',x:x+1.7,z:11.3,yaw:(i%3-1)*0.4,who:'pauper',chance:ALL})}
    else spots.push({act:'floor',x:x+2.3,z:11.2,yaw:0.5-i*0.2,who:'pauper',chance:ALL});
  }
}
export default {
  id:'dungeon',hang:[[7.3,4.05,-14,'dungeon']],name:'Dungeon',size:[32,28],stone:[0.19,0.18,0.165],
  blocks:[{x0:-14.6,x1:14.6,z0:-5,z1:1,h:6,roof:'crenel'},{x0:-14.6,x1:14.6,z0:1,z1:5.4,h:5.2,roof:'flat'},{x0:-14.6,x1:14.6,z0:5.4,z1:13.4,h:3.8,roof:'flat'}],
  rooms:[
    {id:'lodge',x0:-3.6,x1:3.6,z0:-4.4,z1:0.6,y:1.8,h:3.4,floor:'flag',wall:STONE,see:'front'},
    {id:'warder',x0:-9.2,x1:-4.2,z0:-4.4,z1:0.6,y:1.8,h:3,floor:'plank',wall:[0.27,0.23,0.18],see:'front'},
    {id:'evidence',x0:-14,x1:-9.8,z0:-4.4,z1:0.6,y:1.8,h:3,floor:'flag',wall:STONE,see:'front'},
    {id:'chapel',x0:4.2,x1:8,z0:-4.4,z1:0.6,y:1.8,h:3,floor:'flag',wall:[0.34,0.30,0.24],see:'front'},
    {id:'stair',x0:-1.7,x1:1.7,z0:1.2,z1:5.2,h:5,floor:'flag',wall:WET,see:'none'},
    {id:'cells',x0:-14,x1:14,z0:5.8,z1:12.8,h:3.2,floor:'flag',wall:WET,see:'none'}],
  doors:[
    {x:0,z:-4.7,axis:'x',w:2,h:2.8,y:1.8,t:0.6,out:[0,-1]},
    {x:-3.9,z:-2,axis:'z',w:1.4,h:2.4,y:1.8,t:0.6},{x:-9.5,z:-2,axis:'z',w:1.3,h:2.3,y:1.8,t:0.6},{x:3.9,z:-2,axis:'z',w:1.8,h:2.6,y:1.8,t:0.6},
    {x:0,z:0.9,axis:'x',w:2.4,h:2.6,y:1.8,t:0.6},{x:0,z:5.5,axis:'x',w:2.4,h:2.6,t:0.6}],
  windows:[...[-11.9,-6.7,6.1,11].map(x=>({x,z:-4.7,axis:'x',w:0.6,sill:1.4,head:2.4,y:1.8,t:0.6,out:[0,-1],bars:true}))],
  walls:[{x0:-15.6,z0:-13.6,x1:-2.4,z1:-13.6,h:4.2,t:0.8,crenel:true},{x0:2.4,z0:-13.6,x1:15.6,z1:-13.6,h:4.2,t:0.8,crenel:true},{x0:-15.6,z0:-13.6,x1:-15.6,z1:-4.6,h:4.2,t:0.8,crenel:true},{x0:15.6,z0:-13.6,x1:15.6,z1:-4.6,h:4.2,t:0.8,crenel:true}],
  steps:[{x:0,z:-6.6,w:2.6,d:3.2,y0:-0.15,y1:1.8},{x:0,z:3.2,w:3.4,d:4,y0:1.8,y1:0}],
  cells,release:{x:0,z:-16,yaw:0},
  items:[...items,
    // the warder
    {k:'table',x:-7,z:-1.6,w:1.8},{k:'stool',x:-7,z:-0.7},{k:'stool',x:-7.7,z:-2.6,yaw:PI},{k:'shelf',x:-6.6,z:0.35,w:1.8},{k:'brazier',x:-8.6,z:-3.8},{k:'torch',x:-5,z:0.55},{k:'barrel',x:-4.7,z:-3.9},
    // what was taken from them
    {k:'goods',x:-12.6,z:0.3},{k:'goods',x:-13.7,z:-2.6,yaw:-PI/2},{k:'chest',x:-10.4,z:-3.9,yaw:PI},{k:'chest',x:-11.6,z:-3.9,yaw:PI},{k:'torch',x:-10.2,z:0.55},
    // the chapel niche
    {k:'altar',x:6.1,z:0.2},{k:'candles',x:4.7,z:0.2},{k:'bench',x:6.1,z:-2.2,w:2.2,yaw:PI},
    // lodge, stair, cells
    {k:'bench',x:2.6,z:-3.9,yaw:PI,w:1.6},{k:'rack',x:-2.4,z:0.3,w:1.6},{k:'torch',x:-2,z:-4.3,yaw:PI},{k:'torch',x:2,z:-4.3,yaw:PI},{k:'torch',x:-1.6,z:3.2,y:1.9,yaw:PI/2},
    ...[-10.5,-3.5,3.5,10.5].map(x=>({k:'torch',x,z:5.9,yaw:PI})),...[[-9,7.4],[-1,7],[6,7.6],[12,6.8]].map(([x,z])=>({k:'puddle',x,z})),
    {k:'stool',x:-12.8,z:6.3},{k:'table',x:-11.6,z:6.3,w:1.1,d:0.7},
    // the yard
    {k:'cart',x:-9.5,z:-9.5,yaw:PI/2,out:true},{k:'barrel',x:14.4,z:-6,out:true},{k:'barrel',x:13.6,z:-6,out:true},{k:'trough',x:10,z:-12.6,out:true},{k:'hay',x:-14,z:-6.2,out:true}],
  spots:[...spots,
    {act:'sit',x:-7,z:-0.7,yaw:0,who:'guard',chance:ALL},{act:'stand',x:-1.6,z:-1.6,yaw:-PI/2,who:'guard',chance:DAY},
    {act:'stand',x:-11,z:6.9,yaw:-PI/2,who:'guard',chance:ALL},{act:'pray',x:6.1,z:-1,yaw:PI,who:'priest',chance:[0.6,0.3,0,0.5,0.7,0.3]},
    {act:'guard',x:-2.6,z:-14.9,yaw:0,who:'guard',out:true},{act:'guard',x:2.6,z:-14.9,yaw:0,who:'guard',out:true},{act:'load',x:-6,z:-9.5,yaw:PI/2,who:'porter',chance:[0.4,0,0,0,0.8,0.7],out:true}],
  lamps:[[0,4.2,-2,1],[-7,4,-2,1.2],[-8.6,2.9,-3.8,0.8,1],[-12,3.9,-2,0.8],[6.1,3.1,-0.3,0.8,1],[0,3.6,3.4,0.8,1],[-10.5,2.3,6.4,0.75,1],[-3.5,2.3,6.4,0.6,1],[3.5,2.3,6.4,0.65,1],[10.5,2.3,6.4,0.55,1],[-7,2.6,11,0.25,1],[7,2.6,11,0.25,1]],
  *exterior(X,lod){
    for(const s of [-1,1]){X.tower(s*3.6,-13.6,1.7,7);X.tower(s*15,-6.1,1.6,8.4);X.tower(s*15.6,-13.6,1.3,5.6)}
    X.gateArch(0,-13.6,4.8,4.2);
    for(const x of [-10,-4.2,4.2,10])X.buttress(x,-5,0,5);
    for(const x of [-9.6,-5,5,9.6])X.buttress(x,-14,0,3.6);
    X.sign(0,5.6,-14.05,'chains');
    yield;
    yield*X.hill(-14.6,14.6,5.4,13.4,lod);
    if(!lod){for(const s of [-1,1]){X.lantern(s*2,3,-14.1);X.lantern(s*1.6,4.4,-5.15)}}
  },
};
