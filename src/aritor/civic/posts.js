// The Dragon Post (docs/aritor.md "The Dragon Post"): seven offices where a letter is weighed, sealed and given to a small dragon. Two plans: `grand`
// (the main office by the Public Square: one long hall across the front, the tower in the middle behind it) and `branch` (a hall under a tiled roof
// with the tower at the street beside it, on either hand). In both a public hall with its counter and wall of pigeonholes, a scribe for those
// who cannot write, a sorting room behind, and a stair up through the tower to the aerie: an open deck under a roof on posts, with ledges to
// land on, nests, a trough and the keeper. A site is one row of the list at the bottom.
//   def.aerie {perches:[{x,y,z,yaw,on,by}],ledges:[{x,y,z,yaw}],dragons,names}   where its dragons sit, land and take off (y over the floor, facing -z at
//   yaw 0), how many live there and what they are called. A perch's `by` is the ledge it hops to where the nearest would take it through a roof
import {postKit,aerie,shaft,roundel,saddle,pentRoof,letterDragon} from '../../assets/aritor-post-kit.js';
import {kit,awning,vine} from '../../assets/aritor-civic-kit.js';
const PI=Math.PI,H2=PI/2,WHITE=[0.68,0.64,0.56],OAK=[0.17,0.095,0.045],GRAYED=[0.21,0.18,0.14],DARK=[0.11,0.062,0.03];
// how likely: [sunset,dusk,night,eclipse,midday,afternoon]
const DAY=[0.9,0.5,0,0.4,1,1],BUSY=[0.8,0.3,0,0.3,0.9,1],SOME=[0.5,0.2,0,0.2,0.7,0.7],FEW=[0.35,0.1,0,0.1,0.4,0.5],ALWAYS=[1,1,1,1,1,1],LATE=[1,1,0.6,1,1,1];
const FURN={...postKit('pigeonholes','postcounter','sorttable','letterpegs','harness','flightboard','scribedesk','parcels','standperch','nest','feedtrough','letterbasket','leavings','landing','stairrail','postcloth','timberstair','postmural'),...kit('rug','bed','pallet','chandelier','crates')};
const S=(act,x,z,yaw,who,chance,say,o)=>({act,x,z,yaw,who,chance,say,...o});
const win=(x,z,axis,w,sill,head,out,o)=>({x,z,axis,w,sill,head,t:0.5,out,...o});
const T=(t,x,z,o)=>({k:'thing',t,x,z,...o});

// what is said there (def.words, people/passers.js placeTalk). a, b: two of the office's own dragons; n: how many it has
const words=({names:[a,b],n,own})=>({
  clerk:{role:'the letter clerk here',work:'I weigh it, I seal it, and I find it a dragon. The rest is up to the wind.',
    lines:['Across the city before supper. Across the lake by tomorrow, if the wind is kind.',`Anything heavier than a loaf goes by cart. I did not make the rule. ${a} did, by sitting down.`,'Tell me the street and I will find the hole. The mark under it is for whoever cannot read the name.','Press the seal yourself, if you like. People feel better about it.',
      'No, you may not choose the dragon. The dragon chooses.',`${b} is late. ${b} is never late without a reason, and the reason is usually fish.`,'Please, no treats over the counter. They know my face as it is.',own[0]]},
  scribe:{role:'the scribe here',work:'People tell me what they mean to say and I write it down. Then I read it back, and they change it.',
    lines:['Talk as you would at your own table. I will mend the rest.','I wrote four proposals this week. Two of them were to the same person.','I read letters aloud too. Softly, when it is that kind of letter.','What is said at this desk stays in the ink.','Most of them begin with the weather. The real letter is the last line.',
      'If you cannot sign, draw something. I know a carter who draws a turnip, and his mother keeps every one.',own[1]]},
  sorter:{role:'the sorter here',work:'Every letter lies on my table once. I know this city by its handwriting.',
    lines:['Harbor to the left, hill to the right, and the ones nobody can make out go under the lamp.','This one says: the house with the blue door. I know of forty.','Tubes for a long flight, pouches for a short one. And always one hole looser than you think.','A wet letter is still a letter. We hang them up by the lamp.','Somebody sends an empty page to the same house every month. There is always an answer.',
      `That scorch is ${a}'s. The letter was dull, I suppose.`]},
  keeper:{role:'the keeper of this aerie',work:'I feed them, I mend their straps, and I find out what mood they are in before anybody tries a buckle.',
    lines:[`${a} is the eldest here. Older than this roof, and likes you to know it.`,`Walk slowly, and keep your hands where ${b} can see them. If one hisses, look at your boots.`,`We have ${n}, and there is not a purse in Aritor that could buy another. I count them every night. Then I count them again.`,'They spit when they are cross, and it burns. That is what the gloves are for.',
      'They never stop growing, only they are in no hurry about it. Somebody after me will have to build a bigger ledge.',`Fire? Not before a hundred years or so. ${a} is getting on for that, so we have moved the straw.`,`Not pets. I say so every morning, and then ${b} goes to sleep in my hood.`,'When they put their heads under their wings, keep your letter until tomorrow.','They know every roof in the city. I only know which ones they like to sit on.',own[2]]},
  wait:{lines:['My sister lives over the lake. I have not seen her in nine years, and I know what she had for supper.',`I come when ${a} flies. It makes no difference to the letter. I come all the same.`,'I am only here for the answer. I was only here for it yesterday, too.','I cannot read, but I know the wax. Blue is good news. Red is my brother.','Did you see that one come in? Straight over the roofs, and down like a dropped glove.','One of mine came back with tooth marks once. They were very sorry about it. I kept it.','If you go up, do not go up with sausage in your pocket.',own[3]]},
  stair:{role:'resting my legs on the stair here',work:'I carry the bags up and the empty tubes down. Nobody has ever thanked the stair.',
    lines:['There is a landing for every reason you had not to come up.','The first keeper wanted it over the roofs. The first keeper had good knees.',`You can tell which dragon is home by what comes down the well. That was ${b}.`,'Stop at the painting if you are out of breath. Say you are looking at the painting.','A letter goes up these steps slowly, and then never goes slowly again.']},
  bench:{lines:['The dragon does not get the coin, you know. I asked.','I would sooner trust a dragon with it than my cousin.','It is warm in here, and something is always arriving. I could sit all day.',own[3]]},
});

// everything of a plan turned over left to right, for an office with its tower on the other hand
function flipped(d){
  const x=o=>({...o,...(o.x!==undefined&&{x:-o.x}),...(o.x0!==undefined&&{x0:-o.x1,x1:-o.x0}),...(o.yaw!==undefined&&{yaw:-o.yaw}),...(o.out&&o.out!==true&&{out:[-o.out[0],o.out[1]]}),...Object.fromEntries(['pts','f1','f2','land'].filter(k=>o[k]).map(k=>[k,o[k].map(([a,b,c])=>[-a,b,c])]))}),L=l=>l.map(x);
  return {...d,blocks:L(d.blocks),rooms:L(d.rooms),doors:L(d.doors),windows:L(d.windows),platforms:L(d.platforms),steps:L(d.steps),items:L(d.items),spots:L(d.spots),lamps:d.lamps.map(([a,...r])=>[-a,...r]),yardlamps:d.yardlamps.map(([a,...r])=>[-a,...r]),hang:d.hang.map(([a,...r])=>[-a,...r]),
    aerie:{...d.aerie,perches:L(d.aerie.perches),ledges:L(d.aerie.ledges)}};
}
// where the dragons of a tower sit and land. r: the tower's walls; D: its deck; loft {half,y,h,cap}: the small one on top
const RAIL=1.08;
const pole=(x,z,sx,sz,y)=>({x:x+sx*0.62,z:z+sz*0.62,y,yaw:Math.atan2(-sx,-sz),on:'pole',back:0.86});

// the counter, the wall behind it and whoever stands on either side; xs: from wall to wall
const service=(x,z,w,zw,trim)=>[{k:'postcounter',x,z,yaw:0,w,trim},{k:'pigeonholes',x,z:zw,yaw:0,w:w+0.3,hh:2.45}];

/* ---------- the climb ---------- */
// The storeys of a tower between the hall and the aerie: n of them, each H high. A flight goes up one side to a landing at the back (m over the floor), another
// back over it to the next floor, which is open there. The first storey's stair is of stone and is the plan's own; those over it are timber, and beside
// each is a small room (kinds, from the bottom: 'rack' satchels and tubes, 'mural' a painted wall, 'mat' where the keeper sleeps).
//   R the room inside the walls, w how wide a flight is, f1 and f2 {x,z0,z1} the two flights, land {x0,x1,z0,z1}
function climb({n,H,m,R,w,f1,f2,land,wall,trim,kinds,wins,t}){
  const out={rooms:[],steps:[],platforms:[],items:[],windows:[],lamps:[],spots:[]},X=(R.x0+f1.x-w/2)/2,wide=f1.x-w/2-R.x0>2.5,Z=(R.z0+R.z1)/2,mz=f=>(f.z0+f.z1)/2,dz=f=>f.z1-f.z0;
  for(let i=1;i<n;i++){
    const y=+(i*H).toFixed(3),top=+((i+1)*H).toFixed(3),h=H-0.36,kind=kinds[i-1],up=o=>({...o,lv:y}),win_=(x,z,axis,ww,sill,head,o,tt)=>out.windows.push(win(x,z,axis,ww,sill,head,o,{y,t:tt})),W=R.x0,paint=kind==='mural'?wall.map(v=>v*1.08):kind==='mat'?wall.map((v,c)=>v*0.62+trim[c]*0.8):wall;
    out.rooms.push({id:'level'+i,...R,y,h,floor:'plank',see:'front',wall:paint,wmat:0});
    out.steps.push({x:f1.x,z:mz(f1),w,d:dz(f1),y0:y,y1:y+m,lv:y,bare:true},{x:f2.x,z:mz(f2),w,d:dz(f2),y0:top,y1:y+m,lv:y,bare:true});
    out.platforms.push({x:(land.x0+land.x1)/2,z:(land.z0+land.z1)/2,w:land.x1-land.x0,d:land.z1-land.z0,y:y+m,lv:y,bare:true});
    const ox=(R.x0+R.x1)/2,at=(x,q,z)=>[x-ox,q,z-Z];
    out.items.push(up({k:'timberstair',x:ox,z:Z,fw:w,f1:[at(f1.x,0,f1.z0),at(f1.x,m,f1.z1)],f2:[at(f2.x,m,f2.z1),at(f2.x,H,f2.z0)],land:[at(land.x0,m,land.z0),at(land.x1,m,land.z1)]}));
    for(const x of wins)win_(x,(R.z0+t.z0)/2,'x',0.8,1.15,2.6,[0,-1],R.z0-t.z0);
    win_((R.x1+t.x1)/2,(land.z0+land.z1)/2,'z',0.8,m+0.75,Math.min(m+1.95,h-0.12),[1,0],t.x1-R.x1);win_(X,(R.z1+t.z1)/2,'x',0.8,1.2,2.6,[0,1],t.z1-R.z1);
    if(kind!=='mural')win_((R.x0+t.x0)/2,R.z0+1.35,'z',0.7,1.3,2.6,[-1,0],R.x0-t.x0);
    const L=dz(R),wz=R.z0+2.3+(L-2.6)/2;
    if(kind==='rack')out.items.push(...[{k:'letterpegs',x:W+0.03,z:wz-0.3,yaw:-H2,w:L-3.6},{k:'parcels',x:X,z:R.z1-0.27,yaw:0,w:wide?2.4:1.5},{k:'harness',x:W+0.42,z:R.z1-1.05,yaw:-H2},{k:'chest',x:W+0.36,z:wz-1.1,yaw:-H2},...(wide?[{k:'rug',x:X+0.2,z:Z-0.6,w:1.6,d:2.4,c:trim,lit:0.8},{k:'harness',x:W+0.42,z:R.z1-1.75,yaw:-H2}]:[])].map(up)),
      out.spots.push({...S('load',X+0.15,wz-0.1,H2,'porter',SOME,'stair'),lv:y});
    if(kind==='mural')out.items.push(...[{k:'postmural',x:W+0.02,z:Z-0.35,yaw:-H2,w:L-(wide?1.9:2.3)},{k:'bench',x:W+0.27,z:Z-0.35,yaw:-H2,w:wide?2.4:1.8},T('potplant',W+0.35,R.z1-0.4),T('basket',X+0.3,R.z1-0.35)].map(up)),
      out.spots.push({...S('sit',W+0.27,Z+0.15,-H2,'porter',SOME,'stair'),lv:y});
    if(kind==='mat')out.items.push(...[{k:'pallet',x:W+0.5,z:R.z1-1.05,yaw:0},{k:'letterpegs',x:W+0.03,z:Z+0.1,yaw:-H2,w:1.1},{k:'stool',x:W+0.35,z:Z-0.55,yaw:-H2},T('candlestick',W+0.35,Z-0.55,{y:0.47}),{k:'chest',x:W+0.36,z:R.z0+2.35,yaw:-H2},T('jug',W+0.36,R.z0+2.35,{y:0.6}),{k:'postcloth',x:X,z:R.z0+0.03,yaw:PI,y:2.1,w:0.8,c:trim},...(wide?[{k:'pallet',x:W+1.6,z:R.z1-1.05,yaw:0},{k:'rug',x:X+0.1,z:Z-0.7,w:1.8,d:1.6,c:trim,lit:0.8}]:[])].filter(o=>wide||o.k!=='postcloth').map(up));
    out.lamps.push([X,y+2.7,Z-0.6,wide?1.5:1.2,1],[f2.x,y+Math.min(3.7,m+1.3),land.z0+0.3,0.8,1]);
  }
  return out;
}

/* ---------- a hall, a tower beside it ---------- */
function branch({id,name,names,own,stone,trim,roof,house=[3,[0.31,0.085,0.038]],style,flip=false,oak=OAK,along,seed,loft,wall=[0.60,0.52,0.38],front,rise=2.3,out:extra=[],by={},high:[n,H],kinds,deco,stripe}){
  const D=+(n*H).toFixed(3),m=2.4,r={x0:0.7,x1:6.1,z0:-4.95,z1:1.95},c=[3.4,-1.5],L=loft?.half,top=D+(loft?.y||0),over=style==='saddle';
  const perches=[{x:2.2,y:D+RAIL,z:r.z1,yaw:PI,on:'rail'},{x:r.x1,y:D+RAIL,z:-1.3,yaw:-H2,on:'rail'},{x:3.45,y:D+0.95,z:-3.5,yaw:0.5,on:'stand'},pole(r.x0,r.z0,-1,-1,D+1.9),pole(r.x1,r.z0,1,-1,D+1.9),
    ...(over?(along==='z'?[{x:c[0],y:D+3.15+3.0,z:r.z0-1.45,yaw:0,on:'ridge'},{x:c[0],y:D+3.15+3.0,z:r.z1+1.45,yaw:PI,on:'ridge'}]:[{x:r.x0-1.45,y:D+3.15+3.0,z:c[1],yaw:H2,on:'ridge'},{x:r.x1+1.45,y:D+3.15+3.0,z:c[1],yaw:-H2,on:'ridge'}])
      :[{x:c[0],y:top+0.47,z:c[1]-L,yaw:0,on:'rail'},{x:c[0]-L,y:top+0.47,z:c[1],yaw:H2,on:'rail'}])];
  const ledges=[{x:2.05,y:D+RAIL,z:r.z0-0.76,yaw:0},{x:4.75,y:D+RAIL,z:r.z0-0.76,yaw:0},{x:r.x0-0.76,y:D+RAIL,z:-3.1,yaw:H2},...(over?[]:[{x:c[0]+L+0.95,y:top,z:c[1],yaw:-H2,w:1.0,back:0.62,strut:0.55}])];
  for(const [i,l] of Object.entries(by))perches[i].by=l;
  const up=o=>({...o,lv:D}),W=wall,U=W.map(v=>v*0.86);
  const C=climb({n,H,m,R:{x0:0.95,x1:5.6,z0:-4.45,z1:1.45},w:1.4,f1:{x:3.45,z0:-2.9,z1:0.3},f2:{x:4.9,z0:-3.7,z1:0.3},land:{x0:2.75,x1:5.6,z0:0.3,z1:1.45},wall:W,trim,kinds,wins:[2.0,4.8],t:r});
  const def={id,name,size:[12.4,10.1],stone,words:words({names,n:2,own}),hang:[[1.3,4.95,r.z0,'post',{w:1.18}]],
    aerie:{perches,ledges,dragons:2,names},
    blocks:[{x0:-6.1,x1:r.x0,z0:-4.95,z1:4.95,h:3.9,roof:'open'},{...r,h:D+1.0,roof:'open'},{x0:r.x0,x1:6.1,z0:r.z1,z1:4.95,h:3.9,roof:'open'}],
    rooms:[{id:'hall',x0:-5.6,x1:0.45,z0:-4.45,z1:0.5,h:3.3,floor:'flag',see:'front',wall:W,wmat:0},{id:'sorting',x0:-5.6,x1:0.45,z0:1.05,z1:4.45,h:3.0,floor:'plank',see:'front',wall:U},
      {id:'stairs',x0:0.95,x1:5.6,z0:-4.45,z1:1.45,h:H-0.36,floor:'flag',see:'front',wall:W,wmat:0},{id:'store',x0:0.95,x1:5.6,z0:2.25,z1:4.45,h:3.0,floor:'plank',see:'front',wall:U},
      ...C.rooms,{id:'aerie',x0:1.0,x1:5.8,z0:-4.65,z1:1.65,y:D,h:3,floor:'plank',see:'all',wall:W,air:true}],
    doors:[{x:-1.35,z:-4.7,axis:'x',w:1.7,h:2.6,t:0.5,arch:true,out:[0,-1]},{x:-0.45,z:0.775,axis:'x',w:1.0,h:2.2,t:0.55},{x:0.7,z:-3.25,axis:'z',w:1.3,h:2.4,t:0.5},{x:0.7,z:3.3,axis:'z',w:1.0,h:2.2,t:0.5}],
    windows:[win(-4.1,-4.7,'x',1.9,1.0,2.5,[0,-1]),win(2.0,-4.7,'x',1.0,1.2,2.6,[0,-1]),win(4.3,-4.7,'x',0.9,1.2,2.6,[0,-1]),win(-5.85,-2.0,'z',1.0,1.7,2.7,[-1,0]),win(-5.85,2.7,'z',1.0,1.5,2.5,[-1,0]),win(-2.8,4.7,'x',1.3,1.3,2.4,[0,1]),win(3.6,4.7,'x',0.9,1.5,2.4,[0,1]),...C.windows],
    platforms:[{x:4.175,z:0.875,w:2.85,d:1.15,y:m,bare:true},...C.platforms],
    steps:[{x:3.45,z:-1.3,w:1.4,d:3.2,y0:0,y1:m},{x:4.9,z:-1.7,w:1.4,d:4.0,y0:H,y1:m},...C.steps],
    furniture:FURN,
    items:[...service(-3.35,-1.35,3.4,0.27,trim),{k:'flightboard',x:0.43,z:-1.05,yaw:H2,w:1.3,n:2},{k:'bench',x:0.15,z:-1.05,yaw:H2,w:1.9},{k:'scribedesk',x:-4.75,z:-3.75,yaw:0,w:1.3},{k:'stool',x:-4.75,z:-3.02,yaw:0},{k:'stool',x:-3.55,z:-3.95,yaw:H2},
      T('pegs',-5.58,-0.6,{yaw:-H2,y:1.8}),T('shelf',-5.58,-3.2,{yaw:-H2,y:2.0}),{k:'rug',x:-1.4,z:-3.3,w:1.7,d:1.5,c:trim,lit:0.8},{k:'chandelier',x:-2.5,z:-2.6,y:2.45,drop:0.85},T('potplant',-2.75,-4.1),{k:'postcloth',x:5.57,z:-3.3,yaw:H2,y:2.2,w:1.2,c:trim},{k:'postcloth',x:0.42,z:-2.25,yaw:H2,y:1.35,w:0.5,c:trim},
      // sorting
      {k:'sorttable',x:-2.9,z:2.75,yaw:0,w:2.7},{k:'letterpegs',x:-4.2,z:1.08,yaw:PI,w:2.2},{k:'parcels',x:-5.32,z:3.2,yaw:-H2,w:1.8},{k:'pigeonholes',x:-0.6,z:4.22,yaw:0,w:1.7,hh:2.3},{k:'stool',x:-1.1,z:2.4,yaw:H2},{k:'crates',x:-4.6,z:4.0,yaw:0,w:0.9,d:0.7},
      // the stair
      {k:'landing',x:4.175,z:0.875,w:2.85,d:1.15,hh:m},{k:'stairrail',x:3,z:0,yaw:0,pts:[[-0.20,0.1,-2.85],[-0.20,m,0.32],[-0.20,m,1.40]]},{k:'stairrail',x:3,z:0,yaw:0,pts:[[1.17,m+0.02,0.36],[1.17,m+(H-m)*0.86,-3.1]]},...C.items,
      {k:'letterpegs',x:0.97,z:0.0,yaw:-H2,w:1.7},{k:'barrel',x:1.35,z:-1.35},T('waterjar',2.35,1.1),{k:'bench',x:4.4,z:-4.2,yaw:PI,w:1.5},
      // the keeper's store
      {k:'harness',x:2.6,z:2.6,yaw:PI},{k:'barrel',x:4.0,z:2.6},{k:'barrel',x:4.75,z:2.65},{k:'bed',x:4.5,z:3.75,yaw:H2,c:trim,w:1.1},{k:'letterpegs',x:1.9,z:4.43,yaw:0,w:1.3},T('coat',5.58,2.9,{yaw:H2,y:1.6}),
      // the aerie
      ...[{k:'nest',x:1.72,z:0.9},{k:'nest',x:3.15,z:1.0,w:1.05,c:[0.06,0.10,0.16]},{k:'feedtrough',x:1.35,z:-1.1,yaw:-H2,w:1.5},{k:'standperch',x:3.45,z:-3.5,yaw:0.5},{k:'barrel',x:1.45,z:-4.1},{k:'leavings',x:2.6,z:-2.3,w:2.4,d:3.4,n:15},T('broom',4.05,1.4),T('bucket',2.1,-4.25),{k:'letterbasket',x:3.4,z:-4.75,yaw:0,y:3.0,drop:3.1}].map(up),
      {k:'bench',x:-3.9,z:-5.35,w:1.8,out:true},...extra],
    spots:[S('keep',-4.05,-0.62,0,'keeper',DAY,'clerk'),S('stand',-2.5,-0.6,0.1,'townswoman',FEW,'clerk'),S('sit',-4.75,-3.02,0,'scholar',DAY,'scribe'),S('sit',-3.55,-3.95,H2,'elder',SOME,'wait'),
      S('stand',-3.0,-2.25,PI,'townsman',BUSY,'wait'),S('talk',-2.1,-2.5,PI-0.4,'carter',SOME,'wait'),S('sit',0.15,-0.55,H2,'townswoman',SOME,'wait'),
      S('browse',-3.4,1.72,PI,'townsman',DAY,'sorter'),S('browse',-2.3,3.8,0,'townswoman',SOME,'sorter'),
      {...S('stand',2.55,-2.4,-0.9,'keeper',LATE,'keeper'),lv:D},{...S('sweep',2.5,-0.4,2.4,'servant',FEW,'keeper'),lv:D},...C.spots],
    lamps:[[-2.5,2.55,-2.6,1.6,1],[-4.75,1.4,-3.9,0.5,1],[-2.9,2.5,2.7,1.3,1],[1.8,3.0,-2.2,1.2,1],[4.2,3.7,0.6,0.9,1],[3.0,2.4,3.3,1.0,1],...C.lamps],
    yardlamps:[[-1.35,2.7,-5.4,0.9],[3.4,D+2.2,-2.0,0.9]]};
  const d=flip?flipped(def):def,s=flip?-1:1,rr=flip?{...r,x0:-r.x1,x1:-r.x0}:r,rx=(a,b)=>s>0?[a,b]:[-b,-a],step=d.steps[1];
  const A={r:rr,D,E:D+3.15,oak,trim,roof,style,loft:loft&&{...loft,y:top},along,rise:3.05,perches:d.aerie.perches,ledges:d.aerie.ledges,well:{x0:step.x-0.7,x1:step.x+0.7,z0:step.z-2,z1:step.z+2},turn:0.4+seed,flag:{x:s*0.75,y:D+3.0,z:r.z0+0.05,dx:-s}};
  d.exterior=function*(X,lod){
    const {k,B}=X,F=-4.95,[a0,a1]=rx(-6.1,0.7),[b0,b1]=rx(0.7,6.1);k.win(null);
    saddle(X,a0,a1,-4.95,4.95,4.05,rise,house,X.stone,{ends:s>0?'w':'e'});yield;
    // the keeper's store leans against the back of the tower
    k.mat(house[0],{color:house[1],seed:0.4});k.quad([b0,5.35,1.95],[b0,3.9,5.35],[b1+0.0,3.9,5.35],[b1,5.35,1.95]);X.stone();for(const x of [b0,b1]){k.tri([x,4.0,1.95],[x,4.0,4.95],[x,5.3,1.95]);k.tri([x,4.0,4.95],[x,4.0,1.95],[x,5.3,1.95])}yield;
    yield*shaft(X,{r:rr,D,S:H,n,trim,deco,stripe,wins:[s*2.0,s*4.8],foot:5.5},lod);yield*aerie(X,A,lod);
    if(lod>1)return;
    roundel(X,s*3.4,D-2.05,F-0.09,1.2,trim);yield;
    pentRoof(X,s*-1.35,F,2.5,2.9,house,oak);
    if(lod)return;
    for(const e of [-1,1])X.lantern(s*-1.35+e*1.05,2.25,F-0.34);
    for(const [x,y,z] of [[2.0,D+2.55,-4.2],[2.0,D+2.55,1.2],[4.6,D+2.55,1.2]])X.lantern(s*x,y+0.15,z);yield;
    B.paint(trim,0.9);for(const [p,q] of [[-6.12,-2.25],[-0.45,6.12]]){const [x0,x1]=rx(p,q);B.paint(trim,0.9);k.box(x0,0.45,F-0.03,x1,1.0,F,{faces:'n'});k.mat(2,{color:WHITE,seed:0.3});k.box(x0,1.0,F-0.05,x1,1.07,F)}
    // shutters
    for(const [x,w] of [[-4.1,1.9],[2.0,1.0],[4.3,0.9]])for(const e of [-1,1]){const q=s*x+e*(w/2+0.36);B.wood(trim.map(v=>v*0.7+0.03),0.9);k.box(q-0.24,x<0?1.02:1.22,F-0.07,q+0.24,x<0?2.48:2.58,F-0.01);B.wood(DARK);for(const y of [1.35,2.2])k.box(q-0.24,y,F-0.085,q+0.24,y+0.07,F-0.07)}yield;
    front?.(X,s,F);
  };
  return d;
}

/* ---------- one long hall, the tower behind the middle of it ---------- */
function grand({id,name,names,own,stone,trim,roof,house=[3,[0.31,0.085,0.038]],oak=OAK,wall=[0.62,0.55,0.42],pave=[0.55,0.49,0.39],high:[n,H],kinds,deco,stripe}){
  const D=+(n*H).toFixed(3),m=2.6,r={x0:-3.7,x1:3.7,z0:-1.0,z1:6.7},c=[0,2.85],loft={half:1.95,y:D+5.5,h:2.35,cap:5.0,n:2,over:0.62},L=loft.half;
  const perches=[{x:-2.45,y:D+RAIL,z:r.z1,yaw:PI,on:'rail'},{x:2.45,y:D+RAIL,z:r.z1,yaw:PI,on:'rail'},{x:r.x1,y:D+RAIL,z:4.6,yaw:-H2,on:'rail'},{x:-1.1,y:D+0.95,z:0.7,yaw:0.4,on:'stand'},
    pole(r.x0,r.z0,-1,-1,D+2.2),pole(r.x1,r.z0,1,-1,D+2.2),pole(r.x0,r.z1,-1,1,D+2.2),pole(r.x1,r.z1,1,1,D+2.2),{x:-0.95,y:loft.y+0.47,z:c[1]-L,yaw:0,on:'rail'},{x:0.95,y:loft.y+0.47,z:c[1]+L,yaw:PI,on:'rail'}];
  const ledges=[{x:-1.85,y:D+RAIL,z:r.z0-0.76,yaw:0,w:1.7},{x:1.85,y:D+RAIL,z:r.z0-0.76,yaw:0,w:1.7},{x:r.x0-0.76,y:D+RAIL,z:2.2,yaw:H2,w:1.7},{x:r.x1+0.76,y:D+RAIL,z:2.2,yaw:-H2,w:1.7},{x:0.95,y:loft.y,z:c[1]-L-0.95,yaw:0,w:1.1,back:0.62,strut:0.55},{x:-L-0.95,y:loft.y,z:c[1],yaw:H2,w:1.1,back:0.62,strut:0.55},{x:L+0.95,y:loft.y,z:c[1],yaw:-H2,w:1.1,back:0.62,strut:0.55}];
  const up=o=>({...o,lv:D}),U=wall.map(v=>v*0.86);
  const well={x0:1.7,x1:3.2,z0:0.25,z1:4.95},C=climb({n,H,m,R:{x0:-3.2,x1:3.2,z0:-0.5,z1:6.2},w:1.5,f1:{x:0.85,z0:1.65,z1:4.95},f2:{x:2.45,z0:0.25,z1:4.95},land:{x0:0.1,x1:3.2,z0:4.95,z1:6.2},wall,trim,kinds,wins:[-1.85,1.85],t:r});
  return {id,name,size:[19.2,13.5],stone,words:words({names,n:4,own}),hang:[[6.9,4.6,-6.3,'post',{w:1.3}]],
    aerie:{perches,ledges,dragons:4,names},
    blocks:[{x0:-9.5,x1:9.5,z0:-6.3,z1:-1.0,h:5.0,roof:'open'},{...r,h:D+1.0,roof:'open'},{x0:-9.5,x1:-3.7,z0:-1.0,z1:6.7,h:4.3,roof:'flat'},{x0:3.7,x1:9.5,z0:-1.0,z1:6.7,h:4.3,roof:'flat'}],
    rooms:[{id:'hall',x0:-8.8,x1:8.8,z0:-5.75,z1:-1.25,h:4.2,floor:'marble',pave,see:'front',wall,wmat:0},{id:'sorting',x0:-8.9,x1:-4.2,z0:-0.5,z1:6.2,h:3.3,floor:'plank',see:'front',wall:U},
      {id:'stairs',x0:-3.2,x1:3.2,z0:-0.5,z1:6.2,h:H-0.36,floor:'flag',see:'front',wall,wmat:0},{id:'keepers',x0:4.2,x1:8.9,z0:-0.5,z1:6.2,h:3.3,floor:'plank',see:'front',wall:U},
      ...C.rooms,{id:'aerie',x0:-3.4,x1:3.4,z0:-0.7,z1:6.4,y:D,h:3,floor:'plank',see:'all',wall,air:true}],
    doors:[{x:0,z:-6.025,axis:'x',w:2.3,h:3.1,t:0.55,arch:true,out:[0,-1]},{x:-8.25,z:-0.875,axis:'x',w:1.0,h:2.3,t:0.75},{x:-1.6,z:-0.875,axis:'x',w:1.6,h:2.8,t:0.75,arch:true},{x:7.7,z:-0.875,axis:'x',w:1.1,h:2.3,t:0.75}],
    windows:[...[-7.4,-4.9,4.9,7.7].map(x=>win(x,-6.025,'x',1.4,1.2,3.2,[0,-1],{t:0.55})),...[-1,1].flatMap(e=>[win(e*9.15,-3.6,'z',1.4,1.4,3.2,[e,0],{t:0.7}),win(e*9.2,1.6,'z',1.2,1.4,2.7,[e,0],{t:0.6}),win(e*9.2,4.6,'z',1.2,1.4,2.7,[e,0],{t:0.6})]),...C.windows],
    platforms:[{x:1.65,z:5.575,w:3.1,d:1.25,y:m,bare:true},...C.platforms],
    steps:[{x:0.85,z:3.3,w:1.5,d:3.3,y0:0,y1:m},{x:2.45,z:2.6,w:1.5,d:4.7,y0:H,y1:m},...C.steps],
    furniture:FURN,
    items:[...service(-5.15,-2.95,4.4,-1.48,trim),{k:'flightboard',x:1.75,z:-1.27,yaw:0,w:2.7,n:4},{k:'bench',x:1.75,z:-1.62,yaw:0,w:2.6},{k:'rug',x:0,z:-4.2,w:2.4,d:2.6,c:trim,lit:0.8},
      {k:'chandelier',x:-4.9,z:-3.9,y:3.1,drop:1.1},{k:'chandelier',x:0,z:-3.6,y:3.1,drop:1.1},{k:'chandelier',x:5.2,z:-3.7,y:3.1,drop:1.1},
      // two scribes under the windows at the right, and those who have come to them
      {k:'scribedesk',x:4.9,z:-4.9,yaw:0},{k:'stool',x:4.9,z:-4.14,yaw:0},{k:'stool',x:6.15,z:-5.0,yaw:H2},{k:'scribedesk',x:7.7,z:-4.9,yaw:0},{k:'stool',x:7.7,z:-4.14,yaw:0},{k:'bench',x:8.5,z:-2.9,yaw:H2,w:2.0},{k:'parcels',x:5.3,z:-1.52,yaw:0,w:2.4},{k:'postcloth',x:8.77,z:-1.95,yaw:H2,y:1.9,w:1.0,c:trim},{k:'postcloth',x:-8.77,z:-1.95,yaw:-H2,y:1.9,w:1.0,c:trim},{k:'postcloth',x:-0.05,z:-1.28,yaw:0,y:1.6,w:0.95,c:trim},{k:'postcloth',x:-2.6,z:-1.28,yaw:0,y:1.6,w:0.75,c:trim},{k:'postcloth',x:-3.17,z:4.2,yaw:-H2,y:3.4,w:1.4,c:trim},
      T('potplant',-1.75,-5.4,{s:1.3}),T('potplant',1.75,-5.4,{s:1.3}),{k:'bench',x:-8.5,z:-4.6,yaw:-H2,w:1.7},
      // sorting
      {k:'sorttable',x:-6.5,z:1.6,yaw:0,w:3.0},{k:'sorttable',x:-6.5,z:4.1,yaw:0,w:3.0},{k:'pigeonholes',x:-4.43,z:2.9,yaw:H2,w:4.0,hh:2.5},{k:'letterpegs',x:-6.2,z:-0.48,yaw:PI,w:2.6},{k:'parcels',x:-6.4,z:5.93,yaw:0,w:2.6},{k:'stool',x:-4.95,z:5.4,yaw:H2},
      // the stair
      {k:'landing',x:1.65,z:5.575,w:3.1,d:1.25,hh:m},{k:'stairrail',x:0,z:0,yaw:0,pts:[[0.15,0.1,1.7],[0.15,m,4.97],[0.15,m,6.15]]},{k:'stairrail',x:0,z:0,yaw:0,pts:[[1.67,m+0.02,4.9],[1.67,m+(H-m)*0.88,0.8]]},...C.items,{k:'letterpegs',x:-3.18,z:3.4,yaw:-H2,w:2.8},{k:'harness',x:-2.7,z:0.9,yaw:-H2},{k:'harness',x:-2.7,z:1.75,yaw:-H2},{k:'barrel',x:-2.75,z:5.75},{k:'barrel',x:-1.95,z:5.75},{k:'crates',x:-1.0,z:5.7,w:0.9,d:0.8},
      // the keepers' own room
      {k:'table',x:6.2,z:1.4,w:2.0},{k:'bench',x:6.2,z:2.25,w:1.8},{k:'bench',x:6.2,z:0.55,yaw:PI,w:1.8},{k:'bed',x:8.1,z:5.05,yaw:0,c:trim},{k:'bed',x:6.4,z:5.05,yaw:0,c:[0.08,0.12,0.18]},{k:'chest',x:4.6,z:4.6,yaw:-H2},{k:'letterpegs',x:4.22,z:2.4,yaw:-H2,w:2.2},{k:'shelf',x:5.4,z:-0.24,yaw:PI,w:1.6},{k:'harness',x:8.5,z:2.6,yaw:H2},T('mug',5.8,1.4,{y:0.83}),T('loaf',6.6,1.35,{y:0.83}),
      // the aerie
      ...[{k:'nest',x:-2.65,z:5.6,w:1.3},{k:'nest',x:-1.15,z:5.75,c:[0.06,0.10,0.16]},{k:'nest',x:0.4,z:5.7,c:[0.20,0.14,0.04]},{k:'nest',x:-2.65,z:4.1,c:[0.10,0.05,0.12]},{k:'feedtrough',x:-3.05,z:2.0,yaw:-H2,w:1.9},{k:'standperch',x:-1.1,z:0.7,yaw:0.4},{k:'standperch',x:0.6,z:2.6,yaw:-0.5},{k:'barrel',x:-2.95,z:-0.25},{k:'leavings',x:-0.9,z:2.4,w:3.8,d:4.6,n:26},T('broom',1.35,4.2),T('bucket',-2.2,-0.3),{k:'letterbasket',x:-0.0,z:-0.75,yaw:0,y:3.3,drop:3.2}].map(up),
      {k:'bench',x:-6.15,z:-6.75,w:2.0,out:true},{k:'bench',x:3.6,z:-6.75,w:1.4,out:true}],
    spots:[S('keep',-6.2,-2.22,0,'keeper',DAY,'clerk'),S('keep',-4.3,-2.22,0,'keeper',BUSY,'clerk'),S('sit',4.9,-4.14,0,'scholar',DAY,'scribe'),S('sit',7.7,-4.14,0,'scholar',BUSY,'scribe'),S('sit',6.15,-5.0,H2,'elder',SOME,'wait'),
      S('stand',-6.0,-3.95,PI,'townsman',BUSY,'wait'),S('talk',-4.5,-4.0,PI+0.3,'noble',SOME,'wait'),S('talk',-3.6,-4.5,-2.4,'townswoman',SOME,'wait'),S('sit',1.1,-1.62,0,'sailor',SOME,'wait'),S('sit',2.4,-1.62,0,'waterbearer',FEW,'wait'),S('stand',6.6,-3.1,0.2,'carter',FEW,'wait'),
      S('browse',-7.2,0.62,PI,'townsman',DAY,'sorter'),S('browse',-5.9,3.12,PI,'townswoman',DAY,'sorter'),S('browse',-7.1,5.05,0,'townsman',SOME,'sorter'),S('load',-1.6,3.2,H2,'porter',SOME,'sorter'),
      S('sit',5.8,2.25,0,'keeper',FEW,'keeper'),{...S('stand',-1.9,2.9,-0.8,'keeper',LATE,'keeper'),lv:D},{...S('sweep',-0.2,4.3,2.2,'servant',SOME,'keeper'),lv:D},{...S('stand',0.3,-0.1,0.2,'townsman',FEW,'wait'),lv:D},...C.spots],
    lamps:[[-4.9,3.2,-3.9,1.6,1],[0,3.2,-3.6,1.4,1],[5.2,3.2,-3.7,1.6,1],[-6.5,2.8,1.6,1.2,1],[-6.5,2.8,4.4,1.1,1],[-1.8,3.4,2.4,1.4,1],[2.2,3.7,5.2,1.0,1],[6.4,2.8,1.6,1.2,1],[6.8,2.4,4.6,0.7,1],...C.lamps],
    yardlamps:[[-1.9,3.0,-6.9,0.9],[1.9,3.0,-6.9,0.9],[-1.4,D+2.4,2.6,1.1]],
    *exterior(X,lod){
      const {k,B}=X,F=-6.3,A={r,D,E:D+3.6,oak,trim,roof,style:'spire',loft,nx:3,nz:3,over:0.95,perches,ledges,well,turn:0.7,flag:{x:0,y:-9,z:0}};k.win(null);
      saddle(X,-9.5,9.5,F,-1.0,5.15,2.05,house,X.stone,{back:false,e:0.45});yield;
      yield*shaft(X,{r,D,S:H,n,trim,deco,stripe,wins:[-1.85,1.85],foot:5.2},lod);yield*aerie(X,{...A,flag:null},lod);if(lod<2)roundel(X,0,D-2.3,r.z0-0.09,1.65,trim);yield;
      // the portal: two pairs of columns, a gable with the mark of the post in it
      const z=F-0.42,up_=lod>1?6:lod?9:18;for(const x of [-2.3,-1.65,1.65,2.3]){k.mat(2,{color:WHITE.map(v=>v*0.96),seed:0.3});if(lod>1)k.cyl(x,0,z,0.2,0.17,3.9,up_);else k.column({x,y:0.05,z,h:3.85,r:0.185,order:'ionic',seg:up_,flutes:lod?0:16});if(!lod){B.paint(trim,0.9);k.cyl(x,0.28,z,0.192,0.187,1.0,18,{caps:false})}yield}
      k.mat(2,{color:WHITE.map(v=>v*0.94),seed:0.3});k.box(-2.75,3.9,z-0.32,2.75,4.32,F);k.box(-2.9,4.32,z-0.44,2.9,4.46,F);
      k.mat(house[0],{color:house[1],seed:0.5});k.quad([-3.05,4.44,z-0.52],[-3.05,4.44,F+1.2],[0,6.05,F+1.2],[0,6.05,z-0.52]);k.quad([3.05,4.44,F+1.2],[3.05,4.44,z-0.52],[0,6.05,z-0.52],[0,6.05,F+1.2]);
      k.mat(0,{color:trim,seed:0.4});k.poly([[2.75,4.46,z-0.26],[-2.75,4.46,z-0.26],[0,5.9,z-0.26]],[0,0,-1]);k.mat(2,{color:WHITE,seed:0.3});for(const s of [-1,1])k.tube([[s*3.0,4.46,z-0.42],[0,6.05,z-0.42]],0.095,{seg:4});yield;
      if(lod>1)return;
      k.push({y:4.96,z:z-0.33});letterDragon(B,1.25,{gilt:true});k.pop();
      // the banners of the post between the windows
      for(const x of [-6.15,-3.55,3.55,6.3]){if(x===6.3)continue;B.wood(DARK);k.box(x-0.5,4.18,F-0.16,x+0.5,4.25,F-0.09);B.cloth(trim.map(v=>v*1.25),0.95);k.box(x-0.42,1.75,F-0.14,x+0.42,4.2,F-0.115);B.cloth([0.55,0.42,0.14],0.95);k.box(x-0.42,1.75,F-0.145,x+0.42,1.87,F-0.112);k.push({x,y:3.3,z:F-0.155});letterDragon(B,0.72,{body:[0.60,0.47,0.17],wing:[0.60,0.47,0.17]});k.pop()}yield;
      if(lod)return;
      for(const x of [-1.98,1.98])X.lantern(x,2.75,F-0.5);for(const [x,q] of [[-2.7,0.2],[-2.7,5.6],[0.5,5.6],[0.5,0.2]])X.lantern(x,D+3.0,q);yield;
      for(const s of [-1,1]){const [a,b]=s>0?[2.75,9.52]:[-9.52,-2.75];B.paint(trim,0.9);k.box(a,0.5,F-0.03,b,1.05,F,{faces:'n'});k.mat(2,{color:WHITE,seed:0.3});k.box(a,1.05,F-0.05,b,1.12,F);
        for(const x of [2.95,9.3]){k.mat(2,{color:WHITE.map(v=>v*0.92),seed:0.3});k.box(s*x-0.17,0,F-0.09,s*x+0.17,4.75,F);k.box(s*x-0.23,4.6,F-0.13,s*x+0.23,4.82,F);k.box(s*x-0.22,-0.1,F-0.13,s*x+0.22,0.32,F)}}
    }};
}

/* ---------- the seven ---------- */
const PALE=[0.60,0.54,0.43],SAND=[0.52,0.42,0.27],ROSE=[0.50,0.33,0.22],GRAY=[0.40,0.38,0.34],HONEY=[0.56,0.43,0.24];
const RED=[0.30,0.05,0.03],BLUE=[0.05,0.12,0.22],GREEN=[0.06,0.15,0.09],TEAL=[0.04,0.16,0.17],PLUM=[0.17,0.05,0.13],OCHER=[0.42,0.24,0.05];
const TILE=[3,[0.31,0.085,0.038]],SLATE=[11,[0.10,0.13,0.17]],VERD=[11,[0.09,0.22,0.19]],SHINGLE=[4,[0.20,0.17,0.13]],GLAZED=[3,[0.05,0.13,0.11]];
const tub=(x,o)=>({k:'thing',t:'potplant',x,z:-5.3,s:1.25,out:true,...o});
export default [
  grand({high:[4,6.1],kinds:['rack','mural','mat'],deco:'stripes',stripe:[0.40,0.17,0.10],id:'post-square',name:'Dragon Post',names:['Old Ferrule','Tansy','Marl','Quill-Thief'],stone:PALE,trim:RED,roof:SLATE,
    own:['The King\'s own letters go in that one. No, I have never looked.','I have a line of people to the door by noon, and every one of them says it will be short.','Four in one house, and only Old Ferrule may have the top ledge. We do not discuss it.','Everything in the city comes through here sooner or later. My aunt says that of herself, too.']}),
  branch({high:[4,5.6],kinds:['rack','mural','mat'],id:'post-harbor',name:'Harbor Dragon Post',names:['Brine','Pellam'],stone:GRAY,trim:BLUE,roof:SHINGLE,style:'saddle',along:'z',oak:GRAYED,seed:0.3,
    own:['Letters for ships wait in the bottom row. Some have waited longer than the ship.','Sailors always ask how to spell the island. They have only ever sailed to it.','Brine meets the boats a mile out. Nobody taught it that.','The whole crew signed it. Two of us can write.'],
    out:[{k:'barrel',x:-5.7,z:-5.35,out:true},T('ropecoil',5.6,-5.3,{out:true})]}),
  branch({high:[4,5.4],kinds:['rack','mural','mat'],deco:'stripes',stripe:[0.42,0.27,0.13],id:'post-gate',name:'West Gate Dragon Post',names:['Hobnail','Saffy'],stone:SAND,trim:OCHER,roof:TILE,style:'spire',flip:true,seed:1.1,loft:{half:1.15,y:5,h:1.65,cap:3.0},
    own:['Out past the wall I can promise you the farm, not the hour.','Travelers want to write home before they have even set down the bag. Quite right.','Hobnail follows the carts out and rides back on them. On the cheese, if there is cheese.','I walked in this morning, and my mother will know by tonight that I am here and eating.'],
    out:[{k:'trough',x:-5.0,z:-5.35,w:1.5,out:true},{k:'barrel',x:0.2,z:-5.35,out:true}]}),
  branch({high:[4,5.2],kinds:['rack','mural','mat'],id:'post-college',name:'College Dragon Post',names:['Footnote','Umber'],stone:PALE,trim:GREEN,roof:VERD,style:'bell',seed:2.2,loft:{half:1.25,y:4.8,h:1.75,cap:2.9},house:[11,[0.11,0.14,0.17]],
    own:['Two scholars argue by letter from rooms on the same stair. We carry it all.','They can all write here. They come to me to be told where to stop.','Footnote was named by the students. It is always at the bottom of something.','I am writing home for money. It is called a progress report.'],
    out:[tub(-5.7),tub(0.25)],front:(X,s,F)=>vine(X,s*5.6,F-0.1,1.5,10.5,[0.40,0.16,0.42],170)}),
  branch({high:[3,4.8],kinds:['mural','mat'],deco:'stripes',stripe:[0.30,0.31,0.33],id:'post-noble',name:'Noble Dragon Post',names:['Vesper','Linnet-Bane'],stone:[0.64,0.60,0.51],trim:PLUM,roof:[11,[0.07,0.09,0.15]],style:'spire',flip:true,seed:0.8,loft:{half:1.2,y:5.1,h:1.85,cap:3.9},house:[11,[0.12,0.13,0.17]],
    own:['Invitations go out in the morning. Regrets go out at dusk, in the same hands.','They ask for the fine paper, and then they write about the drains.','Vesper will only land on the clean ledge. I clean both.','My mistress wants it known that this one is urgent. They are all urgent.'],
    out:[tub(-5.7),tub(-2.75),tub(0.25)]}),
  branch({high:[3,5.4],kinds:['rack','mat'],id:'post-south',name:'Southside Dragon Post',names:['Clinker','Moth'],stone:ROSE,trim:TEAL,roof:TILE,style:'saddle',along:'x',by:{6:0},seed:1.7,wall:[0.58,0.44,0.30],
    own:['Half of what goes out of here is one smith telling another it will be ready next week.','They come with soot on their hands, so I hold the letter.','Clinker sleeps on the warm chimneys. You can tell which by the footprints.','It is my first letter. I made my mark at the bottom. It took all evening.'],
    front:(X,s,F)=>awning(X,s*-4.1,F,2.5,3.35,1.0,[0.05,0.15,0.16],[0.55,0.45,0.28],false),out:[{k:'crates',x:0.3,z:-5.35,w:0.8,d:0.6,out:true}]}),
  branch({high:[4,5.6],kinds:['rack','mural','mat'],deco:'stripes',stripe:[0.36,0.12,0.07],id:'post-arena',name:'Arena Dragon Post',names:['Red Ansel','Biscuit'],stone:HONEY,trim:RED,roof:GLAZED,style:'tiers',by:{6:2},flip:true,seed:2.6,loft:{half:1.7,y:4.7,h:1.6,cap:2.3,over:0.75},house:TILE,
    own:['On fight days the results go out faster than the crowd does.','I write for the fighters. They are all well, all winning, and none of them is to tell their mother about the shoulder.','Biscuit does not care for the drums. On fight days we shut the stair and sing a little.','I bet on the blue one. This is to ask my brother for the rent.'],
    out:[{k:'barrel',x:-5.7,z:-5.35,out:true},tub(0.25)]}),
];
