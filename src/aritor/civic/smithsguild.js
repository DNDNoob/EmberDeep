// The Smithing Guild hall: a tall gabled hall round its great hearth, two chimneys, masterworks on their plinths, the council's round table,
// the weigh room for metal and the archive of marks. Dark stone, soot, fire.
import {kit,plaque,hip,awning} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,WALL=[0.34,0.24,0.15],RUST=[0.26,0.05,0.015],GOLD=[0.45,0.30,0.06],DAY=[0.9,0.7,0.2,0.6,1,1],ON=[1,1,0.7,0.8,1,1];
const s=(act,x,z,yaw,o)=>({act,x,z,yaw,who:'smith',chance:DAY,...o});
export default {
  id:'smithsguild',hang:[[4.1,4.3,-9,'smithsguild']],name:'Smithing Guild',size:[29,25],stone:[0.33,0.22,0.13],
  blocks:[{x0:-5.7,x1:5.7,z0:-9,z1:11,h:7,roof:'gable'},{x0:-13.5,x1:-5.7,z0:-6,z1:10,h:4.2,roof:'flat'},{x0:5.7,x1:13.5,z0:-6,z1:10,h:4.2,roof:'flat'}],
  rooms:[
    {id:'hearthhall',x0:-5.4,x1:5.4,z0:-8.4,z1:10.4,h:6,floor:'flag',see:'front',wall:WALL},
    {id:'exhibition',x0:-12.9,x1:-6,z0:-5.4,z1:3,h:3.5,floor:'plank',see:'front',wall:[0.30,0.08,0.045]},
    {id:'archive',x0:-12.9,x1:-6,z0:3.6,z1:9.4,h:3.3,floor:'plank',see:'front',wall:WALL},
    {id:'council',x0:6,x1:12.9,z0:-5.4,z1:3,h:3.5,floor:'plank',see:'front',wall:[0.42,0.30,0.16]},
    {id:'weighroom',x0:6,x1:12.9,z0:3.6,z1:9.4,h:3.3,floor:'flag',see:'front',wall:WALL}],
  doors:[{x:0,z:-8.7,axis:'x',w:2.6,h:3.2,t:0.6,out:[0,-1]},{x:-5.7,z:-1.5,axis:'z',w:1.8,h:2.7,t:0.6},{x:5.7,z:-1.5,axis:'z',w:1.8,h:2.7,t:0.6},{x:-5.7,z:6.5,axis:'z',w:1.3,h:2.5,t:0.6},{x:5.7,z:6.5,axis:'z',w:1.5,h:2.5,t:0.6}],
  windows:[...[-3.6,3.6].map(x=>({x,z:-8.7,axis:'x',w:1,sill:1.4,head:3.6,t:0.6,out:[0,-1],bars:true})),...[-11,-8,8,11].map(x=>({x,z:-5.7,axis:'x',w:1.1,sill:1.3,head:2.8,t:0.6,out:[0,-1]})),
    ...[1,6.5].flatMap(z=>[{x:-13.2,z,axis:'z',w:1,sill:1.4,head:2.7,t:0.6,out:[-1,0]},{x:13.2,z,axis:'z',w:1,sill:1.4,head:2.7,t:0.6,out:[1,0]}])],
  furniture:kit('plinth','anvil','toolwall','roundtable','balance','weights','chandelier','scrollrack','bookcase','rug','ingots'),
  items:[
    // the great hearth and what is worked at it
    {k:'hearth',x:0,z:9.95,yaw:0,w:4.6,d:0.9},{k:'anvil',x:-1.8,z:7,yaw:0.3},{k:'anvil',x:2,z:6.6,yaw:-0.4},{k:'trough',x:3.6,z:8.6,yaw:0.2,w:1.4},{k:'toolwall',x:-5.34,z:9,yaw:-PI/2},{k:'toolwall',x:5.34,z:9,yaw:PI/2},{k:'barrel',x:-4.8,z:10},{k:'thing',t:'bellows',x:-2.9,z:9.4,y:0},{k:'thing',t:'firewood',x:2.9,z:9.9,y:0},
    {k:'table',x:-3,z:1.5,yaw:PI/2,w:3},{k:'bench',x:-4,z:1.5,yaw:-PI/2},{k:'bench',x:-2,z:1.5,yaw:PI/2},{k:'table',x:3,z:1.5,yaw:PI/2,w:3},{k:'bench',x:4,z:1.5,yaw:-PI/2,solid:false},{k:'bench',x:2,z:1.5,yaw:-PI/2},{k:'thing',t:'hammertool',x:-3,z:0.6,y:0.83},{k:'thing',t:'mug',x:3,z:2,y:0.83},
    {k:'chandelier',x:0,z:-1,y:4.2,drop:1.8},{k:'chandelier',x:0,z:4,y:4.2,drop:1.8},{k:'banner',x:-5.34,z:-5,yaw:-PI/2},{k:'banner',x:5.34,z:-5,yaw:PI/2},{k:'shields',x:-5.34,z:3.6,yaw:-PI/2},{k:'shields',x:5.34,z:3.6,yaw:PI/2},{k:'plinth',x:-4.3,z:-7.4,t:'helm'},{k:'plinth',x:4.3,z:-7.4,t:'vessel'},
    // masterworks
    ...['sword','helm','vessel'].map((t,i)=>({k:'plinth',x:-11.4+i*2,z:-4.2,t})),{k:'plinth',x:-11.4,z:1.6,t:'shield'},{k:'plinth',x:-7.6,z:1.6,t:'sword'},{k:'stand',x:-9.4,z:-1.2},{k:'rug',x:-9.4,z:-1.2,w:4,d:3},{k:'shields',x:-9.4,z:2.94},{k:'rack',x:-12.6,z:-1.2,yaw:-PI/2},{k:'bench',x:-9.4,z:2.3,w:1.6},
    // council
    {k:'roundtable',x:9.4,z:-1.2},...Array.from({length:6},(_,i)=>{const a=i/6*PI*2+PI/6;return {k:'chair',x:9.4+Math.sin(a)*1.75,z:-1.2+Math.cos(a)*1.75,yaw:a}}),{k:'banner',x:8,z:2.94},{k:'banner',x:11,z:2.94},{k:'thing',t:'disc',x:9.5,z:2.94,y:2.1},{k:'shelf',x:12.65,z:-4,yaw:PI/2},{k:'chandelier',x:9.4,z:-1.2,y:2.6,drop:0.85},
    // weigh room
    {k:'balance',x:9.4,z:8.6},{k:'weights',x:11.6,z:9},{k:'ingots',x:12.3,z:5,yaw:PI/2},{k:'desk',x:8,z:5.2,yaw:PI},{k:'stool',x:8,z:4.4},{k:'chest',x:12.3,z:7,yaw:PI/2},{k:'thing',t:'scales',x:7.6,z:5.2,y:0.79},{k:'thing',t:'strongbox',x:6.6,z:9,y:0},
    // archive of makers' marks
    {k:'scrollrack',x:-11.4,z:9.15},{k:'scrollrack',x:-9.2,z:9.15},{k:'bookcase',x:-12.65,z:6,yaw:-PI/2,w:2.4},{k:'table',x:-9.4,z:6,w:1.8},{k:'stool',x:-9.4,z:5},{k:'bench',x:-9.4,z:7,w:1.4},{k:'thing',t:'openbook',x:-9.6,z:6,y:0.79},{k:'thing',t:'candle',x:-8.9,z:6,y:0.79},{k:'thing',t:'pegs',x:-7,z:9.34,y:1.7},
    {k:'barrel',x:-7.6,z:-7.4,out:true},{k:'trough',x:8.6,z:-7.6,out:true},{k:'bench',x:-10.6,z:-6.6,out:true}],
  spots:[
    s('hammer',-1.8,6,PI,{chance:ON}),s('hammer',2,5.6,PI,{chance:DAY}),s('mend',-4.4,8.6,PI/2),s('stand',1,8.4,PI),
    s('drink',-4,1,-PI/2,{chance:[0.9,0.9,0.3,0.6,0.5,0.6]}),s('sit',-2,2,PI/2),s('sit',2,2,-PI/2),
    s('stand',-9.4,0,0,{who:'keeper',chance:DAY}),
    ...[0,2,4].map(i=>{const a=i/6*PI*2+PI/6;return s('sit',9.4+Math.sin(a)*1.75,-1.2+Math.cos(a)*1.75,a,{chance:ON})}),
    s('sit',8,4.4,PI,{who:'keeper'}),s('stand',9.4,7.4,PI,{who:'porter'}),s('sit',-9.4,5,PI,{who:'elder'}),
    {act:'guard',x:2.2,z:-9.8,yaw:0,who:'guard',out:true}],
  lamps:[[0,1,9.2,1.9,1],[0,4.5,-1,1.4,1],[0,4.5,4,1,1],[-9.4,2.9,-1,1.3],[9.4,2.8,-1.2,1.3,1],[9.4,2.8,7,0.9],[-9.4,2.8,6.5,0.9]],
  exterior(X,lod){
    for(const s of [-1,1]){X.chimney(s*3.8,9.6,11.4);for(const z of [-9,11])X.buttress(s*6,z,0,6,1)}
    X.buttress(-13.5,-6,0,4);X.buttress(13.5,-6,0,4);
    hip(X,-13.5,-6.2,-6,10,4.65,1.3,[0.07,0.075,0.09],0.35,11);hip(X,6.2,13.5,-6,10,4.65,1.3,[0.07,0.075,0.09],0.35,11);
    plaque(X,0,5.4,-9.12,'hammer',1);
    awning(X,0,-9.05,4.4,4.2,1.5,[0.24,0.04,0.012],[0.35,0.22,0.05]);
    for(const x of [-2.6,2.6])X.banner(x,6.4,-9.1,RUST,GOLD);
    if(!lod){for(const x of [-1.9,1.9])X.lantern(x,2.9,-9.2);X.k.mat(8);for(const s of [-1,1])X.k.sphere(s*3.8,11.7,9.6,0.2,0.14,0.2,{seg:8,rings:5})}
  },
};
