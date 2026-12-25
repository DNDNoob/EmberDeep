// What is under the burial ground. Laid by layout.js as a floor of its own below the site `at` (P.under); nothing in the game speaks of it, and
// nothing may: no sign, no map, no journal, no line of anybody's. Two holes lead down, each in a windowless room of the building above.
import {deepKit} from '../../assets/aritor-deep-kit.js';
import {kit} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,DOWN=4.8,BRICK=[0.17,0.115,0.08],STONE=[0.19,0.17,0.135],PALE=[0.24,0.215,0.165],ROCK=[0.17,0.155,0.125];
const door=(x,z,axis,w,h,t,o)=>({x,z,axis,w,h,t,...o});
// the day never comes here (light 2.5); the caves are lit by what grows in them (3)
const room=(id,x0,x1,z0,z1,h,wall,o)=>({id,x0,x1,z0,z1,h,floor:'flag',see:'none',wall,wmat:1,light:2.5,...o});
const cave=(id,x0,x1,z0,z1,h,vault,o)=>({id,x0,x1,z0,z1,h,vault,cave:true,see:'none',floor:'earth',wall:ROCK,light:3,...o});
const barrel=(rise,color,o)=>({vault:rise,bare:{mat:1,color},verse:false,...o});
const POND={x0:-41.5,x1:-32.5,z0:-27.5,z1:-17.5,wild:true,color:[0.015,0.13,0.12],glow:0.32},CISTERN={x0:15.4,x1:25.2,z0:-12.6,z1:-4.4,color:[0.015,0.04,0.035],glow:0.12,bed:[0.10,0.12,0.10],band:[0.14,0.13,0.09],rim:PALE};
const lich=(x,z,yaw,o)=>({k:'lichen',x,z,yaw,...o});
export default {
  id:'under',name:'',at:'cemetery',deep:true,down:DOWN,size:[96,68],stone:STONE,
  // the holes above, seen from here
  mouths:[{x0:5.2,x1:6.8,z0:13.7,z1:17.2},{x0:-23.2,x1:-21.7,z0:12,z1:15.5}],
  blocks:[{x0:-47.5,x1:42,z0:-33.5,z1:18.5,h:DOWN-0.5,roof:'flat'}],
  rooms:[
    room('east stair',5.2,6.8,7.4,17.2,DOWN-0.36,BRICK),
    room('gallery',-20.2,12.2,2.6,6.4,2.15,BRICK,barrel(1.35,BRICK)),
    room('west stair',-23.2,-21.7,2.4,15.5,DOWN-0.36,BRICK),
    room('bone room',13.4,22.6,0,9,2.5,[0.16,0.135,0.10],barrel(1.5,[0.14,0.115,0.085])),
    room('crossing',-4,4,-8.2,1.4,2.7,PALE,{dome:1.4}),
    room('fighters',-8,8,-24.4,-9.4,2.5,STONE,barrel(1.8,STONE)),
    room('waiting room',9.4,15.6,-24,-16,2.7,PALE),
    room('cistern',13.4,27.2,-14.6,-1.4,3.2,STONE,{wmat:1}),
    room('fallen way',28.4,40.4,-9.8,-6.6,2.1,BRICK,barrel(0.9,BRICK)),
    cave('crack',-20.6,-9.2,-21.2,-18.8,2.1,0.8,{rough:0.6}),
    cave('great cave',-45,-22.2,-31.4,-10.4,2.05,1.25,{pools:[POND],rough:0.9}),
    cave('lichen cave',-43,-25.6,-7.2,13.6,1.9,1.1)],
  doors:[
    door(6,6.9,'x',1.3,2.05,1.0,{arch:true}),door(-20.95,4.4,'z',1.4,2.1,1.5,{arch:true}),door(12.8,4.6,'z',1.7,2.1,1.2,{arch:true}),door(0,2,'x',1.8,2.1,1.2,{arch:true}),
    door(0,-8.8,'x',1.8,2.4,1.2,{arch:true}),door(8.7,-20,'z',1.4,2.2,1.4,{arch:true}),door(18,-0.7,'x',1.5,2.2,1.4,{arch:true}),door(27.8,-8.2,'z',1.6,2.05,1.2,{arch:true}),
    door(-8.6,-20,'z',1.3,2.1,1.2,{arch:true}),door(-21.4,-20,'z',1.4,2.0,1.6,{rock:true}),door(-34,-8.8,'x',1.8,2.0,3.2,{rock:true}),door(-24.4,6,'z',1.4,2.0,2.4,{arch:true})],
  windows:[],
  pools:[POND,CISTERN],
  steps:[{x:6,z:13.6,w:1.6,d:7.2,y0:0,y1:DOWN},{x:-22.45,z:11.9,w:1.5,d:7.2,y0:0,y1:DOWN}],
  furniture:{...kit('thing'),...deepKit('niches','bonewall','skulls','candles','tomb','fighter','pillar','rib','teeth','column','rocks','fall','lichen','caps','bench','tally','prop','chestold')},
  items:[
    // the gallery: niches both sides, ribs, a few lights somebody still keeps
    ...[[-16,6],[-8.6,5.6],[-2.0,0]].flatMap(([x,L])=>L?[{k:'niches',x,z:6.15,w:L}]:[]),{k:'niches',x:0.2,z:6.15,w:8.4},{k:'niches',x:9.4,z:6.15,w:4.2},
    {k:'niches',x:-14.6,z:2.85,yaw:PI,w:8.6},{k:'niches',x:-5.6,z:2.85,yaw:PI,w:6.2},{k:'niches',x:5.6,z:2.85,yaw:PI,w:6.6},
    ...[-19.6,-10.0,-1.7,1.9,10.6].map(x=>({k:'rib',x,z:4.5,yaw:PI/2,hw:1.9,hh:2.15,rise:1.35,c:[0.22,0.16,0.115]})),
    {k:'candles',x:-11.3,z:5.75,n:4,w:0.5},{k:'candles',x:3.3,z:3.2,n:6,w:0.6},{k:'candles',x:-18.6,z:3.1,n:5,w:0.5},{k:'candles',x:-4.6,z:5.8,n:4,w:0.4},{k:'skulls',x:11.4,z:3.2,n:5},{k:'rocks',x:-18.8,z:5.5,n:6,s:0.2,w:1},
    // the stairs
    {k:'candles',x:5.45,z:8.0,n:3,w:0.25},{k:'rocks',x:-22.9,z:3.0,n:5,s:0.18,w:0.5,d:0.7},lich(-21.76,9.2,PI/2,{n:40,w:2.2,hh:1.4,tone:1,g:0.7}),
    // the bone room
    {k:'bonewall',x:22.36,z:4.5,yaw:PI/2,w:8.6,hh:2.0},{k:'bonewall',x:18,z:8.76,w:8.4,hh:2.0},{k:'bonewall',x:14.9,z:0.24,yaw:PI,w:2.6,hh:1.5},{k:'bonewall',x:20.9,z:0.24,yaw:PI,w:3,hh:1.8},
    {k:'tomb',x:18.4,z:4.6,yaw:PI/2,c:[0.30,0.27,0.21]},{k:'candles',x:18.4,z:3.9,y:0.95,n:5,w:0.5},{k:'candles',x:18.3,z:5.4,y:0.95,n:3,w:0.4},{k:'skulls',x:14.2,z:7.6,n:9,w:0.9},
    // the crossing under its low dome
    ...[[-3.2,-7.2],[3.2,-7.2],[-3.2,0.4],[3.2,0.4]].map(([x,z])=>({k:'pillar',x,z,hh:2.7,c:PALE,w:0.9,d:0.9})),{k:'bench',x:-3.6,z:-3.4,yaw:-PI/2,w:2.2},{k:'bench',x:3.6,z:-3.4,yaw:PI/2,w:2.2},
    {k:'thing',t:'oillamp',x:-3.2,z:-1.9,y:0},{k:'candles',x:3.2,z:-1.7,n:5,w:0.3,d:0.4},{k:'rocks',x:0.5,z:-3.6,n:4,s:0.12,w:1.4},
    // where the fighters lie, school beside school, their shields over them
    ...[-22.4,-19.6,-16.2,-13.2].flatMap((z,i)=>[i===1?null:{k:'fighter',x:-7.35,z,yaw:-PI/2,c:[[0.25,0.02,0.02],[0.03,0.08,0.22],[0.42,0.27,0.04],[0.04,0.14,0.06]][i]},i===1?null:{k:'fighter',x:7.35,z,yaw:PI/2,c:[[0.04,0.14,0.06],[0.25,0.02,0.02],[0.22,0.22,0.23],[0.42,0.27,0.04]][i]}].filter(Boolean)),
    ...[-2.9,2.9].flatMap(x=>[-20.6,-16.6,-12.6].map(z=>({k:'pillar',x,z,hh:3.9,w:0.9,d:0.9}))),
    {k:'tomb',x:0,z:-22.6,w:2.6,d:1.3,c:[0.34,0.31,0.25]},{k:'candles',x:-0.8,z:-22.6,y:0.95,n:6,w:0.5},{k:'candles',x:0.8,z:-22.5,y:0.95,n:5,w:0.5},{k:'thing',t:'flowerjar',x:0,z:-22.7,y:0.95},{k:'shields',x:0,z:-24.3,yaw:PI,w:3.2},
    {k:'bench',x:0,z:-15,w:2},{k:'bench',x:0,z:-17.6,yaw:PI,w:2},{k:'candles',x:-7.2,z:-10.4,n:4,w:0.6},{k:'skulls',x:7.3,z:-10.2,n:0},
    // where they sat before a bout, and counted
    {k:'bench',x:15.2,z:-20,yaw:PI/2,w:3.4},{k:'bench',x:12.4,z:-16.35,yaw:0,w:3},{k:'tally',x:15.56,z:-20,yaw:PI/2,w:3},{k:'tally',x:12.6,z:-16.04,w:2.4},{k:'rack',x:12,z:-23.7,yaw:PI,w:2},{k:'chestold',x:14.6,z:-23.4,yaw:PI-0.2},{k:'thing',t:'oillamp',x:10.0,z:-16.5,y:0},{k:'thing',t:'jug',x:14.9,z:-17.0,y:0},{k:'candles',x:15.2,z:-22.2,n:4,w:0.3},
    // the cistern: columns standing in black water, a walk round it
    ...[17.2,20.3,23.4].flatMap(x=>[-10.6,-6.4].map(z=>({k:'pillar',x,z,hh:3.7,y:-0.5,w:0.9,d:0.9,c:[0.17,0.17,0.14]}))),{k:'candles',x:14.0,z:-13.9,n:4,w:0.5},{k:'candles',x:14.2,z:-1.9,n:5,w:0.5},{k:'thing',t:'oillamp',x:26.7,z:-2.4,y:0},{k:'thing',t:'bucket',x:25.6,z:-2.0,y:0},lich(26.96,-11.6,PI/2,{n:70,w:3,hh:2,tone:1,g:0.6}),lich(20,-14.36,PI,{n:60,w:4,hh:1.4,tone:0,g:0.5}),
    // on under the city, until the roof came down
    {k:'prop',x:31.2,z:-8.2,yaw:PI/2,w:2.6},{k:'prop',x:34.4,z:-8.2,yaw:PI/2,w:2.6},{k:'fall',x:38.4,z:-8.2,yaw:PI/2,w:3.2,d:2.6},{k:'rocks',x:35.8,z:-7.4,n:7,s:0.24},{k:'chestold',x:33,z:-7.1,yaw:0.2},{k:'thing',t:'oillamp',x:30.2,z:-9.4,y:0},
    // the caves
    lich(-12.4,-18.7,0,{n:70,w:2.6,hh:1.3,tone:0}),lich(-17.6,-21.3,PI,{n:60,w:2.2,hh:1.2,tone:1}),{k:'caps',x:-15,z:-18.9,n:7,tone:1},{k:'rocks',x:-11,z:-21.0,n:5,s:0.2,w:1.4,d:0.4},
    lich(-44.9,-21,-PI/2,{n:150,w:6,hh:2.4,tone:0,y0:1.4}),lich(-37,-31.5,PI,{n:150,w:7,hh:2.2,tone:1,y0:1.4}),lich(-22.3,-27,PI/2,{n:110,w:4.6,hh:2,tone:2}),lich(-28,-10.4,0,{n:90,w:4,hh:1.8,tone:0}),lich(-42,-13,0,{n:46,w:2.6,d:2,hh:1.8,flat:true,tone:1}),lich(-30.6,-22.5,0,{n:40,w:1.6,hh:3.4,flat:true,tone:0}),lich(-37.5,-16.2,0,{n:40,w:3.4,hh:1.0,flat:true,tone:1}),
    {k:'column',x:-30,z:-29,top:3.2,w:0.9,d:0.9},{k:'column',x:-43,z:-15.4,top:2.8,w:0.9,d:0.9},{k:'column',x:-27.2,z:-15.4,top:3.1,w:0.9,d:0.9},{k:'teeth',x:-37,z:-22.4,top:3.3,n:11,w:7,d:7,up:false,long:1.3},{k:'teeth',x:-26,z:-28.6,top:2.9,n:6,w:3,d:2.6},{k:'teeth',x:-41.6,z:-29.6,top:2.6,n:7,w:3.4,d:2},
    {k:'rocks',x:-31.4,z:-16.4,n:8,s:0.34,w:2},{k:'rocks',x:-43.4,z:-24.6,n:9,s:0.42,w:1.4,d:3},{k:'caps',x:-31.3,z:-26.4,n:12,tone:0,w:1.2},{k:'caps',x:-42.6,z:-17.0,n:14,tone:1,w:1.4,d:1},{k:'caps',x:-24,z:-13,n:9,tone:2},
    lich(-43.0,3,-PI/2,{n:150,w:7,hh:2.2,tone:1}),lich(-34,13.7,0,{n:130,w:6.4,hh:2.0,tone:0}),lich(-25.5,-1.6,PI/2,{n:100,w:5,hh:2.0,tone:0}),lich(-39,-7.3,PI,{n:70,w:4,hh:1.7,tone:2}),lich(-35,3,0,{n:46,w:3,hh:3,flat:true,tone:1}),
    {k:'column',x:-31,z:6.4,top:2.7,w:0.9,d:0.9},{k:'column',x:-38.4,z:-2.6,top:2.8,w:0.9,d:0.9},{k:'teeth',x:-36,z:8,top:2.5,n:8,w:5,d:4},{k:'teeth',x:-29.6,z:-3.4,top:2.5,n:6,w:3,d:3},{k:'rocks',x:-40.8,z:10.6,n:10,s:0.45,w:3,d:2.4},{k:'rocks',x:-28,z:11.6,n:6,s:0.3},{k:'caps',x:-39.6,z:8.6,n:14,tone:1,w:1.6,d:1.2},{k:'caps',x:-29.7,z:5.4,n:10,tone:0},{k:'caps',x:-27,z:-5.6,n:9,tone:2},
    {k:'tomb',x:-35.6,z:-0.2,yaw:0.0,ajar:true},{k:'skulls',x:-34.2,z:1.2,n:4}],
  spots:[],
  lamps:[[5.5,0.5,8.0,1.3,1],[-11.3,0.55,5.6,0.9,1],[3.3,0.6,3.4,1.2,1],[-18.6,0.6,3.3,1.0,1],[-4.6,0.6,5.6,0.9,1],[-22.4,1.6,7.2,0.7],[18.4,1.5,4.4,1.7,1],[-3.2,0.5,-1.9,0.9,1],[3.2,0.5,-1.7,0.7,1],[-0.8,1.6,-22.4,1.5,1],[0.8,1.6,-22.4,1.3,1],[-7.0,0.5,-10.5,1.1,1],[0,3.2,-16,0.5],
    [10.2,0.5,-16.6,1.0,1],[15,0.5,-22.2,0.7,1],[14,0.6,-13.7,1.5,1],[26,1.8,-11.4,1.3],[14.3,0.6,-2.2,1.3,1],[20.3,1.2,-13.6,1.1],[26.6,0.5,-2.6,1.2,1],[30.2,0.5,-9.2,1.0,1],
    [-12.4,1.3,-19.6,0.8],[-17.6,1.3,-20.4,0.8],[-43,1.7,-21,2.2],[-37,1.7,-29.6,2.2],[-24.2,1.5,-27,1.6],[-28,1.6,-12,1.5],[-37,0.8,-18,1.3],[-31,2.6,-22,0.9],
    [-41.2,1.5,3,2.2],[-34,1.5,12,1.9],[-27.2,1.5,-1.6,1.6],[-39,1.5,-5.6,1.3],[-35,1.2,3,1.2]],
};
