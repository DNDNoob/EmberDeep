// The little drawings set on the map of Aritor: landmarks seen from the front, ships, trees, the compass rose and the title, all with the
// journal's pen (ink.js). Each is {img, mask} where mask is its solid shape (to clear the ground behind it), drawn once and kept.
import {sheet,ellipse,rect,spline,rgba,INK} from '../ink.js';

const PAPER_W='238,222,184';
function sprite(W,H,px,seed,draw){
  const A=sheet(W,H,px,seed),B=sheet(W,H,px,seed);
  const solid=poly=>{B.fill(poly,'0,0,0',1)};
  // a shape of the building: its ground cleared, washed, then edged
  const body=(poly,color,a=0.5,w=2.2)=>{solid(poly);A.fill(poly,PAPER_W,0.55);A.wash(poly,color,{a,loose:0.02,bloom:0,edge:0.8,gran:0.4,layers:2});A.edges(poly,{w,over:2.5,jitter:0.4})};
  const arch=(x,y,w,h,a=0.7)=>{const p=[[x,y],[x,y-h+w/2],...ellipse(x+w/2,y-h+w/2,w/2,w/2,{from:Math.PI,to:Math.PI*2,n:10}),[x+w,y]];A.fill(p,INK,a);A.line(p,{w:1,smooth:false,echo:false})};
  draw(A,body,arch,solid);
  return {img:A.canvas,mask:B.canvas,w:W,h:H};
}
const dome=(x,y,rx,ry)=>ellipse(x,y,rx,ry,{from:Math.PI,to:Math.PI*2,n:24});

const DRAW={
  palace:[220,150,(A,body,arch)=>{
    body(rect(6,132,208,12),'umber',0.35);
    for(const x of [18,184]){body(rect(x,58,18,74),'ochre',0.55);body([[x-4,58],[x+9,28],[x+22,58]],'madder',0.7);A.line([[x+9,28],[x+9,16]],{w:1.6});A.fill([[x+9,17],[x+22,20],[x+9,24]],'152,48,44',0.9);for(let y=74;y<126;y+=18)arch(x+6,y+9,6,11)}
    for(const x of [36,142]){body(rect(x,86,42,46),'ochre',0.5);body([[x-2,86],[x+44,86],[x+36,70],[x+6,70]],'indigo',0.55);for(let i=0;i<4;i++){arch(x+4+i*10,104,6,11);arch(x+4+i*10,128,6,13)}}
    body(rect(78,70,64,62),'ochre',0.6);body([[72,72],[110,52],[148,72]],'ochre',0.6);
    body(rect(92,44,36,16),'ochre',0.5);body(dome(110,45,23,30),'gold',0.9,2.4);
    for(const k of [-.55,0,.55])A.line(spline([[110+k*22,44],[110+k*16,26],[110,16]],2),{w:1,a:0.7});
    body(rect(105,6,10,10),'ochre',0.5,1.4);A.line([[110,6],[110,0]],{w:1.8});A.cloud(110,26,26,22,'gold',0.5);
    for(let x=84;x<138;x+=12)A.line([[x,78],[x,130]],{w:2.2,smooth:false});arch(103,132,14,26,0.85);
  }],
  barbitseum:[180,104,(A,body,arch)=>{
    const top=ellipse(90,38,78,24,{n:36}),front=[[12,38],...ellipse(90,72,78,24,{from:Math.PI,to:0,n:24}),[168,38],...ellipse(90,38,78,24,{from:0,to:Math.PI,n:24})];
    body(front,'sienna',0.55);body(top,'ochre',0.6);body(ellipse(90,40,54,14,{n:30}),'umber',0.45,1.6);
    for(const [y,h] of [[58,14],[80,15]])for(let i=1;i<12;i++){const t=Math.PI-i*Math.PI/12,x=90+Math.cos(t)*74,dy=Math.sin(t)*22;arch(x-4,y+dy-6,8,h)}
    for(const x of [30,62,90,118,150]){const y=38-Math.sqrt(Math.max(0,1-((x-90)/78)**2))*24;A.line([[x,y],[x,y-14]],{w:1.5});A.fill([[x,y-14],[x+13,y-10],[x,y-6]],'152,48,44',0.9)}
  }],
  library:[170,124,(A,body,arch)=>{
    for(const [x,y,w] of [[4,112,162],[12,104,146],[20,96,130]])body(rect(x,y,w,9),'umber',0.3,1.5);
    body(rect(26,58,118,38),'ochre',0.45);for(let x=32;x<=136;x+=13){body(rect(x,62,6,34),'ochre',0.2,1.1)}
    arch(79,96,12,24,0.8);body(rect(22,50,126,9),'ochre',0.55);body([[24,50],[85,28],[146,50]],'ochre',0.55);
    body(rect(70,22,30,12),'ochre',0.5,1.5);body(dome(85,23,19,19),'teal',0.75);A.line([[85,4],[85,-1]],{w:2});A.cloud(85,42,9,6,'gold',0.8);
  }],
  college:[84,62,(A,body,arch)=>{
    body(rect(10,30,64,28),'ochre',0.5);body([[6,32],[22,16],[62,16],[78,32]],'indigo',0.55);body(rect(36,8,12,14),'ochre',0.5,1.5);body([[34,9],[42,0],[50,9]],'indigo',0.6,1.4);
    for(let x=16;x<70;x+=13)arch(x,50,6,13);
  }],
  hall:[64,52,(A,body,arch)=>{body(rect(4,44,56,6),'umber',0.35,1.4);body(rect(9,24,46,20),'ochre',0.5);body([[5,25],[32,6],[59,25]],'madder',0.6);for(let x=13;x<50;x+=9)body(rect(x,27,4,17),'ochre',0.2,1);arch(28,44,8,13)}],
  school:[56,44,(A,body,arch)=>{body(rect(8,20,40,22),'ochre',0.5);body([[4,22],[28,6],[52,22]],'madder',0.55);arch(24,42,8,14);arch(12,36,5,9);arch(39,36,5,9)}],
  oboras:[48,74,(A,body,arch)=>{body(rect(10,22,28,50),'ochre',0.5);body([[6,24],[24,4],[42,24]],'violet',0.6);for(let y=40;y<66;y+=13){arch(15,y,6,9);arch(27,y,6,9)}A.line([[24,4],[24,0]],{w:2})}],
  belltower:[34,74,(A,body,arch)=>{body(rect(9,26,16,46),'ochre',0.5,1.8);body(rect(7,18,20,10),'ochre',0.6,1.6);body([[5,19],[17,2],[29,19]],'madder',0.65,1.7);arch(13,28,8,9,0.85);A.fill(ellipse(17,26,2.5,3,{n:10}),'212,152,48',1);arch(14,72,6,11);A.line([[13,40],[13,54]],{w:1})}],
  sercie:[64,118,(A,body,arch)=>{
    body([[4,116],[8,100],[14,92],[50,92],[57,101],[61,116]],'umber',0.6,2);for(const [x,y,h] of [[14,97,12],[24,95,18],[37,97,15],[48,98,12]])A.line([[x,y],[x-2,y+h]],{w:1,a:.7});
    body(rect(10,78,16,15),'indigo',0.35,1.5);body([[8,79],[18,66],[28,79]],'indigo',0.7,1.5);body(rect(41,82,13,11),'indigo',0.35,1.5);body([[39,83],[47,72],[56,83]],'indigo',0.7,1.5);
    body(rect(25,28,17,65),'indigo',0.4,2);for(const y of [42,57,72])A.line([[25,y],[42,y]],{w:1.6,color:'238,222,184',a:.9,echo:false});for(const x of [27,35]){arch(x,52,5,12);arch(x,68,5,9)}
    for(const x of [23,40])body([[x,30],[x+2,18],[x+4,30]],'indigo',0.7,1.2);body(rect(29,20,9,9),'gold',0.6,1.2);body([[27,21],[33.5,1],[40,21]],'indigo',0.8,1.7);arch(30,92,7,11,.9);
  }],
  gate:[100,70,(A,body,arch)=>{
    body(rect(24,26,52,42),'umber',0.35);
    for(const x of [6,72]){body(rect(x,14,22,54),'ochre',0.5);for(let i=0;i<3;i++)body(rect(x+i*8,7,6,8),'ochre',0.5,1.2);arch(x+8,44,6,10)}
    for(let i=0;i<6;i++)body(rect(26+i*9,20,5,7),'ochre',0.5,1);arch(36,68,28,34,0.55);A.line([[50,36],[50,68]],{w:1.6});
  }],
  door:[46,62,(A,body,arch)=>{
    body([[4,60],[4,22],...ellipse(23,22,19,19,{from:Math.PI,to:Math.PI*2,n:14}),[42,60]],'ochre',0.3);
    arch(11,60,24,46,0.12);for(const r of [9,6,3])A.line(ellipse(23,32,r,r,{n:20}),{w:1.3,a:0.9,echo:false});A.cloud(23,32,16,16,'violet',0.55);
  }],
  ship:[64,52,(A,body)=>{
    body([[6,34],[58,34],[48,46],[16,46]],'umber',0.75,2);A.line([[31,34],[31,4]],{w:1.8});
    body([[33,6],...spline([[33,6],[50,18],[54,30]],3),[33,30]],'ochre',0.35,1.5);body([[29,10],[12,30],[29,30]],'ochre',0.3,1.4);A.fill([[31,4],[20,7],[31,10]],'152,48,44',0.9);
    for(const [x,y] of [[2,49],[26,50],[46,49]])A.line(spline([[x,y],[x+6,y-2],[x+12,y],[x+17,y-1]],2),{w:1.2,color:'46,62,104',a:0.8,echo:false});
  }],
};
export function landmark(id,px,seed=id.length*7){const [W,H,draw]=DRAW[id];return sprite(W,H,px,seed,draw)}

// tree crowns for the parks and the woods: small engraved rounds, lit from the upper left
export function tree(kind,px,seed){
  const A=sheet(32,32,px,seed),color=kind==='pine'?'70,92,62':kind==='cypress'?'62,84,56':kind==='olive'?'120,122,82':'96,112,58';
  const crown=kind==='cypress'?ellipse(16,15,7,13,{n:18}):kind==='pine'?[[16,2],[21,11],[19,11],[26,21],[22,21],[28,27],[4,27],[10,21],[6,21],[13,11],[11,11]]:ellipse(16,15,11,10+A.rnd(-1,1),{n:20}).map(([x,y])=>[x+A.rnd(-1.4,1.4),y+A.rnd(-1.4,1.4)]);
  A.cloud(20,24,13,8,INK,0.35);A.fill(crown,color,0.78);A.line([...crown,crown[0]],{w:1.7,a:0.9,jitter:0.5,echo:false});
  A.hatch(crown,{angle:-0.8,gap:4,len:9,w:0.9,a:0.55,dens:(x,y)=>Math.max(0,(x+y-30)/14)});A.lift(12,11,6,5,0.45);
  A.line([[16,kind==='pine'?27:25],[16,31]],{w:1.8,echo:false});
  return A.canvas;
}

export function compass(px){
  const A=sheet(240,260,px,11),cx=120,cy=140;
  A.cloud(cx,cy,100,100,'ochre',0.3);
  for(const [r,w] of [[86,2.2],[78,0.9],[40,0.9]])A.line(ellipse(cx,cy,r,r,{n:60}),{w,a:0.85,jitter:0.4,echo:false,taper:0.02});
  for(let i=0;i<64;i++){const t=i/64*Math.PI*2,r=i%4?82:74;A.line([[cx+Math.cos(t)*r,cy+Math.sin(t)*r],[cx+Math.cos(t)*86,cy+Math.sin(t)*86]],{w:0.8,a:0.7,smooth:false,echo:false})}
  const point=(t,len,wide,color)=>{const c=Math.cos(t),s=Math.sin(t),tip=[cx+c*len,cy+s*len],a=[cx-s*wide+c*wide,cy+c*wide+s*wide],b=[cx+s*wide+c*wide,cy-c*wide+s*wide];
    A.fill([[cx,cy],a,tip],'238,222,184',0.9);A.fill([[cx,cy],b,tip],color,0.88);A.edges([[cx,cy],a,tip,b],{w:1.3,over:0,jitter:0.2})};
  for(let i=0;i<8;i++)point(Math.PI/8+i*Math.PI/4,52,6,'104,68,42');
  for(let i=0;i<4;i++)point(Math.PI/4+i*Math.PI/2,70,10,'46,62,104');
  for(let i=0;i<4;i++)point(-Math.PI/2+i*Math.PI/2,i?94:104,13,i?'44,28,17':'152,48,44');
  A.fill(ellipse(cx,cy,7,7,{n:16}),'212,152,48',1);A.line(ellipse(cx,cy,7,7,{n:16}),{w:1.4,echo:false});
  const g=A.g;g.fillStyle=rgba(INK,0.95);g.font='700 30px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('N',cx,18);
  return {img:A.canvas,w:240,h:260};
}

export function cartouche(px,title,hand,name='Aritor',line='the city upon Koran Lake'){
  const A=sheet(560,240,px,23),g=A.g,panel=[[74,44],[486,40],[492,196],[70,200]];
  A.fill(panel,'240,226,190',0.92);A.wash(panel,'ochre',{a:0.3,loose:0.02,bloom:2,edge:1.2});
  A.edges(panel,{w:2.6,over:0});A.edges([[84,54],[476,50],[481,186],[80,190]],{w:1,over:4,a:0.7});
  // scrolls at either side
  for(const s of [-1,1]){const X=x=>280+s*x;
    const roll=spline([[X(206),38],[X(236),30],[X(262),48],[X(252),70],[X(236),62],[X(244),52]],3);A.line(roll,{w:3});
    const foot=spline([[X(208),202],[X(240),212],[X(264),192],[X(254),170],[X(238),178],[X(246),188]],3);A.line(foot,{w:3});
    A.line(spline([[X(252),68],[X(222),100],[X(226),140],[X(254),172]],3),{w:2});
    A.cloud(X(240),120,26,60,'madder',0.4);
    for(const [y,c] of [[92,'moss'],[120,'sienna'],[148,'moss']]){const p=ellipse(X(238),y,12,6,{rot:s*0.5,n:16});A.fill(p,c==='moss'?'96,108,58':'176,108,46',0.8);A.line(p,{w:1.2,echo:false})}
  }
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=rgba(INK,0.96);
  g.font=(name.length>8?'72px ':'92px ')+title;g.fillText(name,280,name.length>8?126:132);
  g.font='30px '+hand;g.fillText(line,280,172);
  A.line(spline([[140,146],[210,142],[280,147],[350,142],[420,146]],3),{w:1.6,color:'152,48,44'});
  return {img:A.canvas,w:560,h:240};
}
