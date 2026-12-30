// The book's smaller decorations, drawn with the same pen as the paintings (ink.js): painted initials, a growing vine or knot down the
// margin of each chapter, ruled lines and check marks, the wax seal and the stamp, small drawings of doors, the web of who knows whom,
// the bookmarks' stitched marks and the tooled cover. All seeded; no bitmaps.
import {sheet,ellipse,rect,spline,mix,ragged,INK,rgba} from './ink.js';

const poly=(x,y,r,n,from=0)=>Array.from({length:n},(_,i)=>[x+Math.cos(from+i/n*6.283)*r,y+Math.sin(from+i/n*6.283)*r]);
const url=A=>A.canvas.toDataURL('image/png');
const circle5=(x,y,r)=>poly(x,y,r,10);
function leaf(A,x,y,ang,len,color,a=0.6){
  const at=(u,v)=>[x+Math.cos(ang)*u-Math.sin(ang)*v,y+Math.sin(ang)*u+Math.cos(ang)*v];
  const p=spline([at(0,0),at(len*0.4,-len*0.3),at(len,-len*0.04),at(len*0.45,len*0.3),at(0,0)],2.5);
  A.wash(p,color,{a,loose:0.05,bloom:0,edge:0.9,gran:0.3});A.line(p,{w:len*0.055+0.5,a:0.85,echo:false});A.line([at(1,0),at(len*0.45,len*0.02),at(len*0.8,-len*0.04)],{w:len*0.035+0.3,a:0.7});
}

/* ---------- a painted initial: a gilded letter on a panel of color, leaves escaping it ---------- */
export function initial(letter,seed,px=128,font="'Iowan Old Style','Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif"){
  const A=sheet(128,128,px,seed),g=A.g;
  const colors=['madder','indigo','moss','violet','teal','sienna'],c=colors[seed%colors.length],panel=[[24,22],[106,20],[108,104],[22,106]];
  A.wash(panel,c,{a:0.66,loose:0.035,edge:1.2,layers:4});
  A.lift(64,60,34,34,0.35);A.cloud(64,62,40,40,'gold',0.45);
  A.edges(panel,{w:2.2,over:5});A.edges([[29,27],[101,26],[102,99],[28,100]],{w:0.9,over:2,a:0.6});
  // vines from two corners
  const vine=(pts,c2)=>{const p=spline(pts,3);A.line(p,{w:2.2,taper:0.3});for(let i=6;i<p.length-2;i+=7){const a=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]);leaf(A,p[i][0],p[i][1],a+(i%14<7?1.1:-1.1),A.rnd(9,15),c2)}};
  vine([[24,104],[10,86],[12,62],[6,42],[14,28]],'moss');vine([[104,22],[120,36],[116,58],[122,74]],'moss');vine([[24,106],[44,118],[68,114],[86,122]],'moss');
  g.font='700 80px '+font;g.textAlign='center';g.textBaseline='alphabetic';
  const m=g.measureText(letter),y=64+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  g.save();g.shadowColor='rgba(30,12,4,0.55)';g.shadowOffsetX=2.5*A.k;g.shadowOffsetY=2.5*A.k;
  const gold=g.createLinearGradient(30,30,100,100);gold.addColorStop(0,'#fff0b8');gold.addColorStop(0.45,'#e0ac3c');gold.addColorStop(0.7,'#f6d678');gold.addColorStop(1,'#a8701c');
  g.fillStyle=gold;g.fillText(letter,64,y);g.restore();
  g.lineWidth=1.6;g.strokeStyle=rgba(INK,0.9);g.strokeText(letter,64,y);
  A.canvas.baseline=y/128;   // where the word's letters stand, as a share of the height
  return A.canvas;
}

/* ---------- the margin: something that grows or winds down the page, never the same stretch twice ---------- */
export function margin(chapter,w,h,px){
  const A=sheet(w,h,px,{you:3,quests:5,people:8,nature:15,reputation:13,trade:17,discoveries:21,notes:34}[chapter]||1),mid=w/2;
  const trunk=(amp,step=46,from=8,to=h-8)=>{const pts=[];for(let y=from;y<=to;y+=step*A.rnd(0.7,1.3))pts.push([mid+A.rnd(-amp,amp),y]);pts.push([mid+A.rnd(-amp,amp)*0.5,to]);return spline(pts,3)};
  // density thins toward the foot, so it trails off like something still growing
  const along=(p,every,fn)=>{let next=A.rnd(2,8);for(let i=1;i<p.length-1;i++){next-=3;if(next>0)continue;next=every*A.rnd(0.5,1.6)*(1+i/p.length);fn(p[i],Math.atan2(p[i+1][1]-p[i-1][1],p[i+1][0]-p[i-1][0]),i/p.length)}};
  const curl=(x,y,dir,r)=>{const pts=[];for(let t=0;t<1;t+=0.07){const a=t*6.5*dir,d=r*(1-t*0.8);pts.push([x+Math.cos(a)*d-r*Math.cos(0),y+Math.sin(a)*d])}A.line(pts,{w:0.9,a:0.75,taper:0.4})};
  let side=1;
  if(chapter==='you'||chapter==='people'){
    // ivy; the street's has lantern flowers hanging from it
    const p=trunk(w*0.22);A.line(p,{w:1.9,breaks:0.04,taper:0.1});
    along(p,19,([x,y],a,t)=>{side=-side;const l=A.rnd(7,13)*(1-t*0.35);
      if(chapter==='people'&&A.r()<0.22){const e=[x+side*A.rnd(5,9),y+A.rnd(8,14)];A.line([[x,y],[x+side*6,y+2],e],{w:0.8});A.wash(ellipse(e[0],e[1]+5,4,6).slice(0,-1),'gold',{a:0.75,loose:0.05,bloom:0});A.line(ellipse(e[0],e[1]+5,4,6),{w:1});A.line([[e[0],e[1]+11],[e[0],e[1]+15]],{w:1})}
      else leaf(A,x,y,a+side*A.rnd(0.8,1.4),l,A.r()<0.2?'sienna':'moss');
      if(A.r()<0.2)curl(x+side*9,y+4,side,A.rnd(4,7));});
  }else if(chapter==='nature'){
    // a flowering stem: leaves, small five-petaled flowers and seed cases
    const p=trunk(w*0.18,52);A.line(p,{w:1.6,taper:0.1});
    along(p,21,([x,y],a,t)=>{side=-side;const pick=A.r(),ex=x+side*A.rnd(7,10),ey=y+A.rnd(-3,6);
      if(pick<0.24){A.line([[x,y],[ex,ey]],{w:0.9});const r=A.rnd(3.6,5),c=A.r()<0.5?'violet':'indigo';
        for(let i=0;i<5;i++){const q=i*1.2566+a,o=circle5(ex+Math.cos(q)*r,ey+Math.sin(q)*r,r*0.66);A.wash(o,c,{a:0.6,loose:0.03,bloom:0});A.line([...o,o[0]],{w:0.8,a:0.8})}
        A.fill(poly(ex,ey,1.7,6),INK,0.85)}
      else if(pick<0.36){A.line([[x,y],[x+side*7,y+3],[ex,ey+8]],{w:0.9});const o=ellipse(ex,ey+12,2.6,4.4);A.wash(o.slice(0,-1),'sienna',{a:0.8,loose:0.03,bloom:0});A.line(o,{w:1})}
      else leaf(A,x,y,a+side*A.rnd(0.7,1.3),A.rnd(9,15)*(1-t*0.4),'moss');});
  }else if(chapter==='quests'){
    // a rope, knotted here and there
    const p=trunk(w*0.16,70);
    for(const [o,wd] of [[-3.2,1.5],[3.2,1.8]])A.line(p.map(([x,y])=>[x+o,y]),{w:wd,breaks:0.03,taper:0.05});
    for(let i=2;i<p.length-2;i+=2)A.line([[p[i][0]-3.5,p[i][1]-3],[p[i][0],p[i][1]+1],[p[i][0]+3.5,p[i][1]+3]],{w:0.8,a:0.8});
    along(p,150,([x,y])=>{for(let k=-1;k<=1;k++){const o=ellipse(x,y+k*5,9,4.4,{rot:-0.3});A.reserve(o.slice(0,-1));A.wash(o.slice(0,-1),'ochre',{a:0.6,loose:0.02,bloom:0});A.line(o,{w:1.2})}});
    for(let k=-3;k<=3;k++)A.line([p[p.length-1],[p[p.length-1][0]+k*2.4,h-1]],{w:0.7});
  }else if(chapter==='reputation'){
    // interlaced strands
    const amp=w*0.26,x=(y,ph)=>mid+Math.sin(y/19+ph+Math.sin(y/97)*1.4)*amp*(0.7+0.3*Math.sin(y/61));
    for(const [ph,c] of [[0,'madder'],[Math.PI,'indigo']]){
      for(const o of [-2.8,2.8]){const p=[];for(let y=10;y<h-10;y+=5)p.push([x(y,ph)+o,y]);A.line(p,{w:1.2,taper:0.05,breaks:0.06})}
      const p=[];for(let y=10;y<h-10;y+=8)p.push([x(y,ph),y]);A.line(p,{w:4,color:c==='madder'?'152,48,44':'46,62,104',a:0.35,taper:0.1,jitter:0.3});
    }
    for(let y=30;y<h-30;y+=A.rnd(56,70)){A.fill(poly(mid,y,2.6,4),INK,0.8)}
    leaf(A,mid,12,-1.9,12,'moss');leaf(A,mid,h-12,1.2,12,'moss');
  }else if(chapter==='trade'){
    // a cord of pierced coins, with a knot between and a brass weight hung at the foot
    const p=trunk(w*0.12,64,8,h-34);A.line(p,{w:1.8,breaks:0.03,taper:0.08});
    along(p,21,([x,y],a,t)=>{side=-side;
      if(A.r()<0.18){const k=ellipse(x,y,3.4,4.4);A.wash(k.slice(0,-1),'sienna',{a:0.8,loose:0.02,bloom:0});A.line(k,{w:1.1});curl(x+side*8,y+3,side,A.rnd(4,6));return}
      const r=A.rnd(6.5,8.6)*(1-t*0.25),cx=x+side*A.rnd(0,2.5),c=ellipse(cx,y,r,r*A.rnd(0.82,1),{rot:A.rnd(-0.4,0.4)});
      A.reserve(c.slice(0,-1));A.wash(c.slice(0,-1),A.r()<0.25?'sienna':'gold',{a:0.78,loose:0.02,bloom:0});A.line(c,{w:1.3});
      const hole=[[cx-1.9,y-1.9],[cx+1.9,y-1.9],[cx+1.9,y+1.9],[cx-1.9,y+1.9]];A.reserve(hole);A.line([...hole,hole[0]],{w:0.8,smooth:false});A.line([[cx,y-r-1],[cx,y-1]],{w:1.1});});
    const [ex,ey]=p[p.length-1],bob=[[ex-8,ey+25],[ex-5,ey+8],[ex+5,ey+8],[ex+8,ey+25]];
    A.line(ellipse(ex,ey+4,3,4),{w:1.2});A.wash(bob,'gold',{a:0.7,loose:0.02,bloom:0});A.wash(bob,'umber',{a:0.35,loose:0.02,bloom:0});A.edges(bob,{w:1.4,over:1.5});
  }else if(chapter==='discoveries'){
    // a thorny climber with small eight-pointed stars caught in it
    const p=trunk(w*0.26,38);A.line(p,{w:1.6,breaks:0.08});
    along(p,15,([x,y],a)=>{side=-side;if(A.r()<0.25){const sx=x+side*A.rnd(6,10),sy=y+A.rnd(-4,4),r=A.rnd(4,6.5);A.cloud(sx,sy,r*1.8,r*1.8,'gold',0.55);for(let k=0;k<4;k++){const t=k*Math.PI/4+0.1,l=k%2?r*0.6:r*1.25;A.line([[sx-Math.cos(t)*l,sy-Math.sin(t)*l],[sx+Math.cos(t)*l,sy+Math.sin(t)*l]],{w:1,smooth:false,taper:0.45})}}
      else if(A.r()<0.5)curl(x+side*10,y,side,A.rnd(5,8));else A.line([[x,y],[x+Math.cos(a+side*1.6)*7,y+Math.sin(a+side*1.6)*7]],{w:1.4,taper:0.5})});
  }else{
    // feathery fern fronds
    const p=trunk(w*0.14);A.line(p,{w:1.6});
    along(p,11,([x,y],a,t)=>{side=-side;const l=A.rnd(9,14)*(1-t*0.55),tip=[x+side*l,y+l*0.55];A.line([[x,y],[x+side*l*0.55,y+l*0.12],tip],{w:1.1});
      for(let k=0.25;k<1;k+=0.22){const q=mix([x,y],tip,k);leaf(A,q[0],q[1]-1,side>0?-0.5:3.6,l*0.34*(1.2-k),'moss',0.55)}});
    A.splat(mid,h*0.84,w*0.3,7,INK,0.5,2);
  }
  return url(A);
}

/* ---------- a tailpiece: two pen flourishes and a small star, to close a page that has little on it ---------- */
export function tailpiece(seed){
  const A=sheet(240,56,480,seed);
  for(const s of [-1,1]){
    const at=(x,y)=>[120+s*x,28+y];
    A.line(spline([at(16,0),at(40,-7),at(66,3),at(92,-2),at(104,-10),at(96,-15),at(90,-8),at(97,-4)],2.5),{w:1.9,a:0.82,taper:0.3});
    A.line(spline([at(20,5),at(44,12),at(70,9),at(84,13)],2.5),{w:1.1,a:0.6,taper:0.45});
    leaf(A,...at(44,-6),s>0?-0.9:-2.25,13,'moss',0.55);leaf(A,...at(66,3),s>0?0.8:2.35,11,'sienna',0.55);
    for(const [x,r] of [[108,1.8],[114,1.2]])A.fill(poly(...at(x,0),r,7),INK,0.7);
  }
  A.cloud(120,28,20,20,'gold',0.5);
  for(let i=0;i<8;i++){const t=i*Math.PI/4,l=i%2?6:13;A.line([[120,28],[120+Math.cos(t)*l,28+Math.sin(t)*l]],{w:i%2?1.2:2,smooth:false,taper:0.45,echo:false})}
  A.fill(poly(120,28,2.6,8),INK,0.85);
  return A.canvas;
}

/* ---------- a pencil study for the page facing an empty chapter: a thing that belongs to the chapter, in a ruled roundel ---------- */
export function study(chapter){
  const A=sheet(360,400,720,{you:41,quests:43,people:47,nature:49,reputation:53,trade:57,discoveries:59,notes:61}[chapter]||41),G='92,76,60',cx=180,cy=200;
  const l=(pts,o={})=>A.line(pts,{w:1.7,a:0.8,color:G,taper:0.3,jitter:0.7,echo:false,...o});
  const ring=(x,y,rx,ry=rx,o={})=>l(ellipse(x,y,rx,ry,{n:48,from:A.rnd(-3,0),to:Math.PI*2+A.rnd(-0.1,0.3)}),o);
  const hatch=(p,o={})=>A.hatch(p,{color:G,gap:5,len:22,w:0.9,a:0.42,...o});
  const box=(x,y,w,h,o={})=>A.edges(rect(x,y,w,h),{w:1.6,a:0.78,color:G,over:4,jitter:0.4,echo:false,...o});
  // the roundel: two rings, the ticks of a divided circle, construction lines running past, and a sprig at each side
  ring(cx,cy,158,158,{w:1.8});ring(cx,cy,148,148,{w:0.8,a:0.6});
  for(let i=0;i<72;i++){const t=i/72*6.283,r=i%6?153:148;l([[cx+Math.cos(t)*r,cy+Math.sin(t)*r],[cx+Math.cos(t)*158,cy+Math.sin(t)*158]],{w:0.7,a:0.6,smooth:false})}
  l([[cx,8],[cx,58]],{w:0.8,a:0.5});l([[cx,342],[cx,392]],{w:0.8,a:0.5});l([[2,cy],[48,cy]],{w:0.8,a:0.5});l([[312,cy],[358,cy]],{w:0.8,a:0.5});
  for(const [x,y,a] of [[cx-4,42,-2.7],[cx+4,42,-0.45],[cx-4,358,2.7],[cx+4,358,0.45]])leaf(A,x,y,a,26,'umber',0.22);
  for(const y of [42,358]){A.fill(poly(cx,y,3,8),G,0.8)}
  A.cloud(cx,cy,140,140,'ochre',0.14);
  const ground=(y,w)=>{hatch(ellipse(cx,y,w,9),{angle:0.02,len:40,gap:4});l([[cx-w-14,y+2],[cx+w+18,y-1]],{w:0.9,a:0.55})};
  if(chapter==='you'){
    // a traveller's lantern
    ring(cx,96,17,17,{w:2.4});l([[cx-6,112],[cx-34,132]]);l([[cx+6,112],[cx+34,132]]);
    l([[cx-40,134],[cx-26,118],[cx+26,118],[cx+40,134],[cx-40,134]],{w:2,smooth:false});
    box(cx-34,134,68,116,{w:1.9});l([[cx,134],[cx,168]],{w:1});l([[cx,226],[cx,250]],{w:1});
    l(spline([[cx,170],[cx+13,192],[cx+9,210],[cx,216],[cx-10,208],[cx-11,190],[cx,170]],3),{w:1.8});l(spline([[cx,188],[cx+5,202],[cx,210],[cx-4,200],[cx,188]],3),{w:1});
    A.cloud(cx,195,62,70,'gold',0.3);l([[cx,216],[cx,230]],{w:2});box(cx-13,230,26,14);
    l([[cx-42,250],[cx+42,250],[cx+34,272],[cx-34,272],[cx-42,250]],{w:2,smooth:false});
    hatch(rect(cx+18,138,14,108),{angle:1.45,len:18});hatch([[cx-34,254],[cx+38,254],[cx+32,270],[cx-30,270]],{angle:-0.8});
    for(let i=0;i<9;i++){const t=-2.9+i*0.73;l([[cx+Math.cos(t)*56,195+Math.sin(t)*66],[cx+Math.cos(t)*76,195+Math.sin(t)*88]],{w:0.9,a:0.45,smooth:false})}
    ground(290,58);
  }else if(chapter==='quests'){
    // an unrolled chart with a way marked on it
    const top=spline([[86,118],[140,108],[196,122],[272,112]],4),foot=spline([[92,284],[148,272],[206,288],[276,278]],4);
    l(top,{w:2});l(foot,{w:2});l([[86,118],[92,284]]);l([[272,112],[276,278]]);
    for(const [x,y] of [[86,118],[276,278]]){ring(x,y+(y<200?-2:2),10,10);ring(x,y+(y<200?-2:2),4,4,{w:1})}
    const way=spline([[112,254],[142,232],[134,200],[168,184],[210,208],[226,178],[238,150]],4);
    for(let i=0;i<way.length-3;i+=6)l(way.slice(i,i+4),{w:2.2,taper:0.15});
    ring(112,254,5,5,{w:2});l([[228,140],[250,162]],{w:3,a:0.9});l([[250,140],[228,162]],{w:3,a:0.9});
    for(const [x,y] of [[176,246],[198,238],[216,252],[108,160],[128,150]]){l([[x-9,y+9],[x,y-8],[x+10,y+9]],{smooth:false,w:1.4});hatch([[x,y-8],[x+10,y+9],[x+2,y+9]],{angle:1.1,len:10,gap:3})}
    hatch([[252,116],[272,112],[276,278],[258,276]],{angle:1.5,len:26,dens:(x)=>(x-250)/26});
    ground(312,86);
  }else if(chapter==='people'){
    // two cups set down on a table, and a lamp between friends
    const cup=(x,y,w,h,side)=>{ring(x,y,w,9);l(spline([[x-w,y],[x-w*0.82,y+h*0.7],[x-w*0.4,y+h],[x+w*0.4,y+h],[x+w*0.82,y+h*0.7],[x+w,y]],3),{w:2});
      l(spline([[x+side*w,y+8],[x+side*(w+20),y+12],[x+side*(w+15),y+h*0.6],[x+side*w*0.8,y+h*0.62]],3),{w:1.8});
      hatch([[x+w*0.25,y+10],[x+w*0.92,y+8],[x+w*0.6,y+h*0.85],[x+w*0.2,y+h*0.95]],{angle:1.35,len:16});
      for(const dx of [-7,7])l(spline([[x+dx,y-12],[x+dx+7,y-28],[x+dx-4,y-44],[x+dx+5,y-60]],3),{w:0.9,a:0.5,taper:0.45});
      ring(x,y+h+7,w*1.25,8,{w:1.2})};
    cup(124,214,32,52,-1);cup(238,214,32,52,1);
    l([[62,286],[300,284]],{w:2});l([[68,296],[294,295]],{w:1,a:0.6});
    hatch([[70,287],[292,286],[288,295],[74,295]],{angle:-0.7,len:12,gap:6});
    l(spline([[181,252],[160,240],[166,214],[181,206],[196,214],[202,240],[181,252]],3),{w:1.8});box(171,252,20,12);ring(181,266,24,6,{w:1.4});
    l(spline([[181,204],[190,188],[181,170],[174,190],[181,204]],3),{w:1.6});A.cloud(181,190,46,52,'gold',0.34);
  }else if(chapter==='nature'){
    // a lens held over a leaf, and a flower laid beside it
    const leafline=spline([[104,262],[116,190],[166,126],[252,92],[236,176],[186,238],[104,262]],5);l(leafline,{w:2.2});
    l(spline([[86,292],[118,250],[170,180],[252,92]],4),{w:2});
    for(const [a,b] of [[[132,232],[122,190]],[[160,196],[150,152]],[[188,162],[190,126]],[[134,230],[178,226]],[[162,194],[214,186]],[[190,160],[236,140]]])l(spline([a,[(a[0]+b[0])/2+3,(a[1]+b[1])/2-4],b],3),{w:1,a:0.6});
    hatch([...spline([[252,92],[236,176],[186,238],[104,262],[170,200],[252,92]],4)],{angle:0.5,len:18,dens:(x,y)=>(x-150)/100});
    ring(204,206,54,54,{w:3});ring(204,206,46,46,{w:1.2});l([[243,245],[288,290]],{w:2});l([[234,254],[278,300]],{w:2});l(spline([[278,300],[292,304],[288,290]],2),{w:2});
    l(ellipse(204,206,36,36,{from:3.4,to:4.7,n:12}),{w:3,a:0.45});
    for(let i=0;i<5;i++){const t=i*1.2566-0.6;ring(104+Math.cos(t)*15,112+Math.sin(t)*15,11,11,{w:1.3})}ring(104,112,6,6,{w:2});
    l(spline([[106,128],[118,160],[112,196]],3),{w:1.6});
    A.cloud(204,206,52,52,'gold',0.24);ground(316,76);
  }else if(chapter==='reputation'){
    // a pair of scales
    ring(cx,88,9,9,{w:2});l([[cx-3,97],[cx-4,286]],{w:2});l([[cx+3,97],[cx+4,286]],{w:2});
    l(spline([[82,122],[130,112],[cx,108],[230,112],[278,122]],4),{w:2.6});
    for(const [x,y] of [[82,122],[278,122]]){ring(x,y,4,4);const b=y+92;l([[x,y+4],[x-34,b]],{w:1});l([[x,y+4],[x+34,b]],{w:1});l([[x,y+4],[x,b]],{w:0.8,a:0.5});
      l([[x-40,b],[x+40,b]],{w:2});const bowl=spline([[x-40,b],[x-24,b+20],[x,b+26],[x+24,b+20],[x+40,b]],3);l(bowl,{w:2});hatch([...bowl],{angle:-0.9,len:16,dens:(px)=>(px-x+30)/60})}
    l([[cx-34,286],[cx+34,286],[cx+48,302],[cx-48,302],[cx-34,286]],{w:2,smooth:false});hatch([[cx+4,288],[cx+34,288],[cx+44,300],[cx+4,300]],{angle:-0.8,len:12});
    ground(310,74);
  }else if(chapter==='trade'){
    // a drawstring purse, its coins, and a tag tied to the neck
    const purse=spline([[158,158],[132,188],[106,232],[104,272],[128,296],[180,302],[232,294],[248,262],[236,220],[206,186],[196,158]],4);
    l(purse,{w:2.4});
    const lip=spline([[158,158],[138,126],[156,134],[168,118],[182,132],[198,116],[206,136],[224,128],[196,158]],3);l(lip,{w:2});
    ring(177,159,22,6,{w:2});ring(177,166,22,6,{w:1.2});
    for(const [x,y] of [[166,172],[178,174],[190,172]])l(spline([[x,y],[x-4+(x-178)*0.4,y+22],[x+(x-178)*0.8,y+48]],3),{w:0.9,a:0.6,taper:0.45});
    l(spline([[198,161],[226,166],[238,188],[234,204]],3),{w:1.2});l([[224,204],[246,200],[252,228],[230,233],[224,204]],{w:1.6,smooth:false});ring(236,210,2.5);for(const y of [218,224])l([[231,y],[246,y-2]],{w:0.8,a:0.6});
    hatch([[204,196],[236,226],[246,262],[232,290],[204,298],[218,260]],{angle:1.25,len:30,dens:(x)=>(x-196)/44});
    hatch([[112,264],[140,290],[200,298],[130,298]],{angle:-0.7,len:16});
    const coin=(x,y,r=18)=>{const face=ellipse(x,y,r,r*0.42).slice(0,-1);A.reserve([...ellipse(x,y,r,r*0.42,{from:Math.PI,to:Math.PI*2,n:12}),...ellipse(x,y+5,r,r*0.42,{from:0,to:Math.PI,n:12})]);
      A.wash(face,'gold',{a:0.3,loose:0.01,bloom:0});ring(x,y,r,r*0.42,{w:1.5});l(ellipse(x,y+5,r,r*0.42,{from:0,to:Math.PI,n:14}),{w:1.3});ring(x,y,r*0.55,r*0.2,{w:0.8,a:0.6})};
    for(let i=0;i<5;i++)coin(262+A.rnd(-2,2),298-i*7);
    coin(228,308,17);coin(106,303,15);coin(136,314,16);
    ground(322,88);A.cloud(180,230,62,66,'gold',0.2);
  }else if(chapter==='discoveries'){
    // a door standing by itself, a little open, under a star
    const arch=[[124,292],[124,160],...ellipse(cx,160,56,56,{from:Math.PI,to:Math.PI*2,n:20}),[236,292]];
    l(arch,{w:2.4,smooth:false});l([[114,292],[114,160],...ellipse(cx,160,66,66,{from:Math.PI,to:Math.PI*2,n:22}),[246,292]],{w:1.2,smooth:false});
    for(let i=1;i<8;i++){const t=Math.PI+i*Math.PI/8;l([[cx+Math.cos(t)*56,160+Math.sin(t)*56],[cx+Math.cos(t)*66,160+Math.sin(t)*66]],{w:1,smooth:false})}
    l([[124,160],[152,150],[154,304],[124,292]],{w:1.8,smooth:false});ring(146,226,4,4,{w:2});
    hatch([[126,164],[150,155],[152,298],[126,290]],{angle:1.5,len:40,gap:6});
    hatch([[158,150],[232,150],[232,288],[158,288]],{angle:-0.85,len:30,dens:(x)=>(x-150)/110});
    l([[124,292],[236,292]],{w:2});l([[154,304],[262,330]],{w:0.9,a:0.5});l([[236,292],[300,316]],{w:0.9,a:0.5});
    for(let k=0;k<4;k++){const t=k*Math.PI/4,len=k%2?7:16;l([[196-Math.cos(t)*len,192-Math.sin(t)*len],[196+Math.cos(t)*len,192+Math.sin(t)*len]],{w:1.4,smooth:false,taper:0.45})}
    A.cloud(196,192,34,34,'gold',0.45);
  }else{
    // a quill standing in its pot
    l(spline([[150,240],[136,262],[140,292],[158,302],[202,302],[220,292],[224,262],[210,240]],3),{w:2.2});ring(180,240,30,8,{w:2});ring(180,238,20,5,{w:1.4});
    hatch([[196,248],[220,258],[216,292],[198,300]],{angle:1.3,len:22});
    l(spline([[180,238],[196,190],[220,140],[262,84]],4),{w:2});
    const vane=spline([[190,204],[186,168],[206,126],[236,98],[262,84],[258,118],[244,150],[220,176],[196,196]],4);l(vane,{w:1.6});
    for(let i=1;i<9;i++){const t=i/9,x=192+t*64,y=200-t*108;l([[x,y],[x-16+t*4,y-4]],{w:0.8,a:0.6});l([[x,y],[x+14-t*6,y+8]],{w:0.8,a:0.6})}
    hatch([[200,188],[244,130],[240,152],[218,176]],{angle:0.5,len:14});
    l([[96,306],[136,300]],{w:1});ground(308,64);A.splat(250,300,16,9,G,0.6,2.6);
  }
  return A.canvas;
}

/* ---------- section rules, checks, the seal and the stamp ---------- */
export function rule(seed){
  const A=sheet(420,12,840,seed);
  A.line([[4,A.rnd(5,8)],[110,A.rnd(4,7)],[230,A.rnd(5,8)],[330,A.rnd(4,7)],[A.rnd(380,416),A.rnd(4,7)]],{w:1.9,a:0.66,jitter:0.9,taper:0.35,echo:false});
  if(seed%3===0)A.line([[A.rnd(20,60),10],[A.rnd(150,220),9]],{w:1,a:0.55});
  else if(seed%3===1){const x=A.rnd(250,330);for(const [dx,r] of [[0,2.1],[9,1.4],[16,0.9]])A.fill(poly(x+dx,10,r,7),INK,0.7)}
  else A.line(spline([[396,6],[408,2],[416,6],[410,10],[405,7]],2),{w:1.2,a:0.7});
  return url(A);
}
export function mark(done,seed){
  const A=sheet(32,32,64,seed);
  if(done){A.cloud(15,19,13,12,'moss',0.3);A.line([[6+A.rnd(-2,2),17],[12,24+A.rnd(-2,2)],[18,14],[27+A.rnd(-2,3),4+A.rnd(-1,3)]],{w:4.2,color:'70,89,42',a:0.95,smooth:false,taper:0.25,jitter:0.6})}
  else A.line(ellipse(16+A.rnd(-1,1),16+A.rnd(-1,1),A.rnd(7.5,9),A.rnd(7,8.5),{from:A.rnd(-2,0),to:A.rnd(5.5,6.2),rot:A.rnd(-0.5,0.5)}),{w:2.2,a:0.85,taper:0.25,jitter:0.5,echo:false});
  return url(A);
}
export function seal(seed){
  const A=sheet(96,96,192,seed),g=A.g;
  const rim=ragged(poly(48,48,38,14),A.r,0.16,3,9),inner=poly(48,48,26,40);
  g.save();g.shadowColor='rgba(40,8,4,0.55)';g.shadowBlur=5*A.k;g.shadowOffsetY=3*A.k;A.fill(rim,'142,30,24',1);g.restore();
  A.clip(rim,()=>{
    A.cloud(32,28,40,36,'222,96,70',0.75);A.cloud(68,72,40,36,'70,8,6',0.8);
    // the pressed face: shadow on the near side of the dent, light on the far
    g.lineWidth=4;
    for(const [from,to,c] of [[2.4,5.5,'rgba(60,6,4,0.75)'],[-0.75,2.4,'rgba(255,170,140,0.6)']]){g.strokeStyle=c;g.beginPath();g.arc(48,48,27,from,to);g.stroke()}
    A.fill(inner,'128,24,20',0.35);
    // an emblem in relief: a door under an arch
    const door=spline([[37,64],[37,42],[41,33],[48,30],[55,33],[59,42],[59,64]],2);
    for(const [dx,dy,c] of [[1.6,1.6,'70,8,6'],[-1,-1,'240,150,120'],[0,0,'176,48,36']]){A.line(door.map(([x,y])=>[x+dx,y+dy]),{w:3.2,color:c,a:1,jitter:0,press:0,taper:0.01,smooth:false,echo:false});
      A.line([[34+dx,65+dy],[62+dx,65+dy]],{w:3,color:c,a:1,jitter:0,press:0,taper:0.05,echo:false});A.fill(poly(53+dx,50+dy,2.6,8),c,1)}
  });
  A.line([...rim,rim[0]],{w:1.1,color:'70,8,6',a:0.7,smooth:false,echo:false});
  A.lift(30,26,8,5,0.35);
  return url(A);
}
export function stamp(seed){
  const A=sheet(400,64,800,seed);
  for(const [i,w,a] of [[5,3.4,0.9],[10,1.4,0.75]]){
    const p=[[i,i+A.rnd(-2,2)],[400-i,i+A.rnd(-2,2)],[400-i+A.rnd(-2,2),64-i],[i+A.rnd(-2,2),64-i+A.rnd(-2,1)]];
    A.edges(p,{w,color:'140,34,26',a,over:3,breaks:0.12,jitter:1.2});
  }
  A.cloud(90,30,110,30,'madder',0.14);A.cloud(330,40,80,30,'madder',0.1);
  A.splat(200,32,190,55,'150,40,30',0.4,1.6);
  for(let i=0;i<26;i++)A.lift(A.rnd(0,400),A.rnd(0,64),A.rnd(3,14),A.rnd(2,6),A.rnd(0.4,0.9));
  return url(A);
}

/* ---------- doors: twelve drawings, chosen by how a door looks from outside; none shows what is behind one ---------- */
const DOOR_DESIGN={wood:0,island:0,aritor:1,pixel:2,blocks:2,bazaar:3,keepSiege:4,stillwood:5,rangerOverlook:5,hamlet:5,galaxy:6,kiln:7,lampWorks:7,mirror:8,theater:9,bathroom:10,riddleFloor:10,neon:10,monoliths:11,moose:0};
export const doorDesign=look=>DOOR_DESIGN[look]??0;
const DOOR_TINT=['sienna','violet','moss','indigo','umber','moss','indigo','madder','teal','madder','teal','ochre'];
export function doorArt(design,px=120){
  const A=sheet(100,130,px,101+design*7),arched=[1,3,4,11].includes(design);
  const frame=design===3?[[20,116],[20,58],[28,36],[50,14],[72,36],[80,58],[80,116]]:arched?[[20,116],[20,50],[28,28],[50,17],[72,28],[80,50],[80,116]]:design===11?[[18,116],[24,18],[74,12],[82,116]]:rect(22,18,56,98);
  const face=design===3||arched?spline(frame,4):frame;
  A.cloud(52,118,46,9,'umber',0.5);
  A.wash(face,DOOR_TINT[design],{a:0.6,loose:0.025,bloom:1,edge:1.1});A.wash(face,'umber',{a:0.35,loose:0.03,grad:[24,0,80,0,0,1.4],bloom:0});
  A.line([...face,face[0]],{w:2.4,smooth:false});
  const out=face.map(([x,y])=>[50+(x-50)*1.2,116+(y-116)*1.09]);A.line(out,{w:1.4,smooth:false,a:0.75});
  A.line([[6,117],[94,116]],{w:2,breaks:0.1});
  const panel=(x,y,w,h)=>{A.edges(rect(x,y,w,h),{w:1.4,over:2});A.hatch([[x,y],[x+w,y],[x+w-4,y+4],[x+4,y+4]],{angle:-0.8,gap:2.4,len:7,w:0.7})};
  const studs=(ys,xs)=>{for(const y of ys)for(const x of xs){A.fill(poly(x,y,1.9,6),INK,0.85);A.lift(x-0.7,y-0.7,1.2,1.2,0.8)}};
  if(design===0){for(const x of [36,50,64])A.line([[x,22],[x+A.rnd(-1,1),114]],{w:1.1,a:0.7});for(const y of [36,92]){A.wash(rect(20,y,48,6),'umber',{a:0.8,loose:0.01,bloom:0});A.line([[22,y],[68,y+1]],{w:1.2})}}
  else if(design===1){for(const r of [20,13,6])A.line(ellipse(50,60,r,r),{w:1.6})}
  else if(design===2){for(let y=18;y<112;y+=14){A.line([[22,y],[78,y]],{w:1.3,smooth:false});for(let x=36;x<78;x+=14)A.line([[x,y],[x,y+14]],{w:1.3,smooth:false});for(let x=22;x<78;x+=14)if(A.r()<0.3)A.wash(rect(x,y,14,14),A.r()<0.5?'gold':'moss',{a:0.6,loose:0,bloom:0})}}
  else if(design===3){A.line([[50,16],[50,114]],{w:1.6});for(const s of [-1,1]){A.line(spline([[50+s*4,32],[50+s*22,52],[50+s*20,82],[50+s*26,110]],4),{w:1.3});A.line(spline([[50+s*3,46],[50+s*11,70],[50+s*8,112]],4),{w:1,a:0.7})}}
  else if(design===4){for(const y of [52,86]){A.wash(rect(21,y,58,7),'indigo',{a:0.8,loose:0,bloom:0});A.edges(rect(21,y,58,7),{w:1.1,over:1})}studs([40,70,102],[30,43,57,70]);A.line([[50,24],[50,114]],{w:1.4})}
  else if(design===5){panel(29,26,42,34);panel(29,68,42,40);A.line([[29,108],[71,68]],{w:2});for(const x of [15,85])A.line([[x,8],[x,116]],{w:5,color:'104,68,42'})}
  else if(design===6){for(let i=0;i<13;i++){const x=A.rnd(28,72),y=A.rnd(24,106),r=A.rnd(1.6,4);A.lift(x,y,r*1.6,r*1.6,0.7);A.line([[x-r,y],[x+r,y]],{w:0.9,color:'250,230,170',smooth:false});A.line([[x,y-r],[x,y+r]],{w:0.9,color:'250,230,170',smooth:false})}panel(30,28,40,78)}
  else if(design===7){panel(30,26,40,80);studs([23,111],[27,39,50,61,73]);studs([40,58,76,94],[27,73]);A.line(ellipse(50,62,11,11),{w:2});A.wash(poly(50,62,10,20),'gold',{a:0.5,loose:0,bloom:0})}
  else if(design===8){const o=ellipse(50,60,19,34);A.lift(50,60,18,33,0.6);A.wash(o.slice(0,-1),'teal',{a:0.3,loose:0.02,bloom:1});A.line(o,{w:2.2});A.line(ellipse(50,60,23,39),{w:1.2});A.line([[40,48],[52,36]],{w:1.4,color:'250,245,225'});A.line([[42,58],[60,40]],{w:0.9,color:'250,245,225'})}
  else if(design===9){A.line([[50,18],[50,116]],{w:2,smooth:false});for(const x of [27,55]){panel(x,28,18,36);panel(x,74,18,34)}studs([68],[45,55]);A.line(spline([[20,18],[34,28],[50,19],[66,28],[80,18]],3),{w:1.6})}
  else if(design===10){panel(30,26,17,30);panel(53,26,17,30);panel(30,64,17,44);panel(53,64,17,44)}
  else{for(const [x,y] of [[34,40],[60,70],[42,92]]){A.line([[x,y],[x+A.rnd(8,16),y+A.rnd(-4,4)]],{w:1.4});A.line([[x+4,y+5],[x+10,y+14]],{w:1,a:0.7})}A.line(spline([[52,20],[46,44],[55,62],[49,82]],3),{w:1.1,a:0.7})}
  if(![2,6,9].includes(design)){const k=poly(68,70,3.4,10);A.reserve(k);A.wash(k,'gold',{a:0.85,loose:0,bloom:0});A.line([...k,k[0]],{w:1.2,smooth:false})}
  A.hatch(face,{angle:-1.1,gap:4.4,len:16,w:0.8,a:0.55,dens:x=>(x-54)/22});
  return A.canvas;
}

/* ---------- who knows whom, as an ink diagram ---------- */
// web: {nodes:[{id,name}],edges:[{a,b,w}]}; faces: id → canvas (a portrait, when one has been drawn)
export function webArt(web,faces,px,hand){
  const W=440,H=360,A=sheet(W,H,px,77),g=A.g,n=web.nodes.length,at={};
  web.nodes.forEach((p,i)=>{const a=-Math.PI/2+i/n*Math.PI*2+(n===2?Math.PI/2:0);at[p.id]=[W/2+Math.cos(a)*(n>8?154:150),H/2+Math.sin(a)*(n>8?128:108)]});
  const R=n>8?19:n>6?27:33;
  for(const [i,e] of web.edges.entries()){
    const p=at[e.a?.id??e.a],q=at[e.b?.id??e.b];if(!p||!q)continue;
    const m=mix(p,q,0.5),dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy)||1,bow=(i%2?1:-1)*(12+(i*7)%14),c=[m[0]-dy/d*bow,m[1]+dx/d*bow];
    A.line([p,mix(mix(p,c,0.5),mix(c,q,0.5),0.5),q],{w:1.1+Math.min(3,(e.w??e.weight??1)*0.7),a:0.72,taper:0.3,breaks:0.04,jitter:1.1});
  }
  // where each name is written: above a circle in the upper half, below one in the lower, so the lines (which run inward) miss it.
  // A crowd's names all go below (but the topmost), so none lands on the next circle round.
  const size=n>9?19:21,names={};
  g.font=size+'px '+hand;g.textAlign='center';g.textBaseline='alphabetic';
  for(const p of web.nodes){
    const [x,y]=at[p.id],m=g.measureText(p.name),tw=m.width,up=m.actualBoundingBoxAscent,down=m.actualBoundingBoxDescent;
    const tx=Math.max(tw/2+4,Math.min(W-tw/2-4,x)),ty=(n>8?y<H/2-120:y<H/2+4)?y-R-6-down:y+R+6+up;
    names[p.id]=[tx,ty];
    A.reserve(ellipse(tx,ty-(up-down)/2,tw/2+7,(up+down)/2+4).slice(0,-1));
  }
  for(const p of web.nodes){
    const [x,y]=at[p.id],ring=ellipse(x,y,R,R);
    A.reserve(ring.slice(0,-1));A.wash(ring.slice(0,-1),'ochre',{a:0.22,loose:0.02,bloom:0});
    const face=faces?.[p.id];
    if(face)A.clip(ring,()=>{const w=R*2.5,h=w*face.height/face.width;g.drawImage(face,x-w/2,y-h*0.43,w,h)});
    else{ // a small inked head
      A.wash(poly(x,y+R*0.55,R*0.62,14),'umber',{a:0.45,loose:0.05,bloom:0});A.line(spline([[x-R*0.6,y+R*0.7],[x-R*0.36,y+R*0.14],[x,y+R*0.04],[x+R*0.36,y+R*0.14],[x+R*0.6,y+R*0.7]],3),{w:1.6});
      const h=ellipse(x,y-R*0.26,R*0.3,R*0.36);A.reserve(h.slice(0,-1));A.wash(h.slice(0,-1),'sienna',{a:0.3,loose:0.02,bloom:0});A.line(h,{w:1.6});
    }
    A.line(ellipse(x,y,R,R,{from:-2.2,to:4.5}),{w:2,jitter:1});
  }
  g.textAlign='center';g.textBaseline='alphabetic';g.font=size+'px '+hand;g.fillStyle='#2e2015';
  for(const p of web.nodes)g.fillText(p.name,...names[p.id]);
  return A.canvas;
}

/* ---------- a bookmark's color and stitched mark: one row a tab (journal_test fails a tab without one) ---------- */
export const TAB_COLORS={you:'#7a2b24',quests:'#46592a',map:'#2b5a55',people:'#2f4a62',talks:'#23566b',nature:'#3f5c22',reputation:'#7d5418',news:'#38386e',trade:'#743552',discoveries:'#5a3366',notes:'#5d442f'};
export const MARKS={
  you:s=>{s(ellipse(20,13,6,7),{w:2.6});s(spline([[8,34],[11,25],[20,22],[29,25],[32,34]],2))},
  quests:s=>{s([[10,9],[30,31]],{w:4,smooth:false});s([[30,9],[10,31]],{w:4,smooth:false})},
  people:s=>{for(const [x,y,r] of [[14,14,5],[28,17,4]]){s(ellipse(x,y,r,r),{w:2.4});s(spline([[x-r*1.8,y+r*3.2],[x,y+r*1.5],[x+r*1.8,y+r*3.2]],2))}},
  talks:s=>{s(spline([[14,29],[7,22],[9,12],[20,8],[31,12],[33,22],[24,29],[19,29],[12,35],[14,29]],3),{w:2.6});for(const x of [14,20,26])s([[x,19],[x+0.8,19]],{w:4})},
  nature:s=>{s(spline([[9,31],[10,17],[19,9],[32,7],[31,20],[23,29],[9,31]],2),{w:2.4});s(spline([[6,35],[17,24],[28,11]],2),{w:2});s([[17,24],[16,16]],{w:1.4});s([[21,19],[29,19]],{w:1.4})},
  reputation:s=>{s(spline([[8,9],[20,6],[32,9],[30,23],[20,34],[10,23],[8,9]],2));s([[20,12],[20,27]],{w:2})},
  news:s=>{s([[8,9],[29,9],[29,32],[8,32],[8,9]],{w:2.4,smooth:false});s([[29,15],[34,15],[34,32],[29,32]],{w:2,smooth:false});s([[12,15],[25,15]],{w:3});for(const y of [21,26])s([[12,y],[25,y]],{w:1.6})},
  trade:s=>{s([[20,8],[20,32]],{w:2.6,smooth:false});s([[8,13],[32,13]],{smooth:false});s([[13,34],[27,34]],{smooth:false});for(const x of [9,31]){s([[x,13],[x-5,24],[x+5,24],[x,13]],{w:1.6,smooth:false});s(spline([[x-5,24],[x,28],[x+5,24]],2),{w:2.4})}},
  discoveries:s=>{s(spline([[11,34],[11,17],[14,9],[20,6],[26,9],[29,17],[29,34]],2));s([[7,34],[33,34]]);s([[23,22],[25,22]],{w:4})},
  map:s=>{s([[8,11],[16,8],[24,12],[32,9],[32,29],[24,32],[16,28],[8,31],[8,11]],{w:2.4,smooth:false});s([[16,8],[16,28]],{w:1.4});s([[24,12],[24,32]],{w:1.4});s([[26,17],[30,21]],{w:2});s([[30,17],[26,21]],{w:2})},
  notes:s=>{s([[10,32],[30,7]]);s(spline([[14,28],[14,14],[30,7],[28,20],[14,28]],2),{w:2});s([[8,35],[24,34]],{w:2})},
};
export function stitched(id,px=44){
  const A=sheet(40,40,px,id.length*13),t='246,226,176';
  const s=(pts,o={})=>A.line(pts,{w:3,color:t,a:1,taper:0.12,jitter:0.3,press:0.2,echo:false,...o});
  (MARKS[id]||MARKS.notes)(s);
  return url(A);
}

/* ---------- the closed book: deep leather, a gilt border and a door within a compass ---------- */
// ari: the book is all of the player's travels there (scope.js), and they have been: a domed city over water, and the title below
export function coverArt(w,h,px,name,leather,hand,serif,ari=false){
  const c=document.createElement('canvas'),k=px/w;c.width=Math.round(w*k);c.height=Math.round(h*k);
  const g=c.getContext('2d');g.scale(k,k);g.lineCap='round';g.lineJoin='round';
  const fill=()=>{g.fillStyle=leather?g.createPattern(leather,'repeat'):'#3b2015';g.fillRect(0,0,w,h)};fill();
  const shade=g.createRadialGradient(w*0.4,h*0.3,0,w/2,h/2,Math.max(w,h)*0.75);
  shade.addColorStop(0,'rgba(150,80,44,0.3)');shade.addColorStop(0.55,'rgba(40,14,8,0.1)');shade.addColorStop(1,'rgba(0,0,0,0.72)');g.fillStyle=shade;g.fillRect(0,0,w,h);
  const gilt=g.createLinearGradient(0,0,w,h);for(const [t,v] of [[0,'#8a6428'],[0.22,'#f3d58a'],[0.4,'#b4873a'],[0.58,'#fbe6a6'],[0.78,'#a57a32'],[1,'#d9b261']])gilt.addColorStop(t,v);
  // tooled: every line is pressed in (dark above left, light below right) and then gilded
  const tool=(draw,wd,gold=true)=>{for(const [dx,dy,s] of [[-1.2,-1.2,'rgba(0,0,0,0.75)'],[1.2,1.2,'rgba(255,200,150,0.22)'],[0,0,gold?gilt:'rgba(20,8,4,0.6)']]){g.save();g.translate(dx,dy);g.strokeStyle=s;g.fillStyle=s;g.lineWidth=wd;g.beginPath();draw();g.stroke();g.restore()}};
  const u=Math.min(w,h);
  const box=i=>()=>g.roundRect(i,i,w-i*2,h-i*2,6);
  tool(box(u*0.035),3.2);tool(box(u*0.058),1.2);tool(box(u*0.092),1,false);
  // dots along the inner border and fans in the corners
  const i0=u*0.075;
  for(let x=i0+20;x<w-i0-10;x+=16)for(const y of [i0,h-i0])tool(()=>g.arc(x,y,1.1,0,7),1.4);
  for(let y=i0+20;y<h-i0-10;y+=16)for(const x of [i0,w-i0])tool(()=>g.arc(x,y,1.1,0,7),1.4);
  for(const [x,y,sx,sy] of [[1,1,1,1],[0,1,-1,1],[1,0,1,-1],[0,0,-1,-1]]){
    g.save();g.translate(x?u*0.1:w-u*0.1,y?u*0.1:h-u*0.1);g.scale(sx,sy);
    for(const r of [u*0.09,u*0.065])tool(()=>g.arc(0,0,r,0,Math.PI/2),1.6);
    for(let a=0;a<=4;a++){const t=a/4*Math.PI/2;tool(()=>{g.moveTo(Math.cos(t)*u*0.02,Math.sin(t)*u*0.02);g.quadraticCurveTo(Math.cos(t+0.25)*u*0.05,Math.sin(t+0.25)*u*0.05,Math.cos(t)*u*0.085,Math.sin(t)*u*0.085)},1.4)}
    g.restore();
  }
  // the emblem
  const cx=w/2,cy=h*0.44,R=u*0.25;
  tool(()=>g.arc(cx,cy,R,0,7),2.6);tool(()=>g.arc(cx,cy,R*0.9,0,7),1);
  for(let i=0;i<48;i++){const a=i/48*6.283;tool(()=>{g.moveTo(cx+Math.cos(a)*R*0.9,cy+Math.sin(a)*R*0.9);g.lineTo(cx+Math.cos(a)*R*(i%6?0.95:1),cy+Math.sin(a)*R*(i%6?0.95:1))},1)}
  for(let i=0;i<8;i++){
    const a=-Math.PI/2+i*Math.PI/4,long=i%2?R*1.2:R*1.44,p=(d,t)=>[cx+Math.cos(t)*d,cy+Math.sin(t)*d],tip=p(long,a),l=p(R*1.02,a-0.13),r=p(R*1.02,a+0.13);
    tool(()=>{g.moveTo(...l);g.lineTo(...tip);g.lineTo(...r);g.closePath()},1.6);
    g.fillStyle=gilt;g.beginPath();g.moveTo(...p(R*1.02,a));g.lineTo(...tip);g.lineTo(...l);g.closePath();g.fill();
  }
  const dw=R*0.62,top=cy-R*0.66,foot=cy+R*0.6;
  const arch=(half,t)=>()=>{g.moveTo(cx-half,foot);g.lineTo(cx-half,t+half);g.arc(cx,t+half,half,Math.PI,0);g.lineTo(cx+half,foot)};
  if(ari){
    // the city on its lake: a great dome, towers either side, the wall at the water and three lines of waves
    const at=(x,y)=>[cx+x*R,cy+y*R],line=(...p)=>tool(()=>{g.moveTo(...at(...p[0]));for(const q of p.slice(1))g.lineTo(...at(...q))},1.8);
    tool(()=>g.arc(...at(0,-0.12),R*0.27,Math.PI,0),2.6);line([-0.3,-0.12],[0.3,-0.12]);line([0,-0.39],[0,-0.56]);
    line([-0.22,-0.12],[-0.22,0.18]);line([0.22,-0.12],[0.22,0.18]);
    for(const s of [-1,1]){line([s*0.38,0.18],[s*0.38,-0.28],[s*0.45,-0.42],[s*0.52,-0.28],[s*0.52,0.18]);line([s*0.62,0.18],[s*0.62,-0.04],[s*0.72,-0.04],[s*0.72,0.18])}
    line([-0.78,0.18],[0.78,0.18]);line([-0.08,0.18],[-0.08,0.06],[0,-0.01],[0.08,0.06],[0.08,0.18]);
    for(const [y,half] of [[0.32,0.66],[0.45,0.5],[0.58,0.3]])tool(()=>{for(let i=0;i<=40;i++){const x=-half+i/40*half*2,p=at(x,y+Math.sin(x*R*0.2)*0.025);i?g.lineTo(...p):g.moveTo(...p)}},1.5);
  }else{
    tool(arch(dw*0.62,top),3);tool(arch(dw*0.48,top+dw*0.14),1.2);
    tool(()=>{g.moveTo(cx-dw*0.9,foot);g.lineTo(cx+dw*0.9,foot)},2.6);
    for(const [y,hh] of [[top+dw*0.62,R*0.34],[top+dw*0.62+R*0.45,R*0.38]])tool(()=>g.rect(cx-dw*0.3,y,dw*0.6,hh),1.4);
    g.fillStyle=gilt;g.beginPath();g.arc(cx+dw*0.22,top+dw*0.62+R*0.39,R*0.035,0,7);g.fill();
  }
  // the name, in small gilt letters
  g.textAlign='center';g.textBaseline='middle';
  const lettered=(text,y,size,font)=>{g.font=size+'px '+font;while(g.measureText(text).width>w*0.78&&size>9)g.font=(--size)+'px '+font;
    for(const [dx,dy,s] of [[-1,-1,'rgba(0,0,0,0.8)'],[1,1,'rgba(255,200,150,0.25)'],[0,0,gilt]]){g.fillStyle=s;g.fillText(text,cx+dx,y+dy)}};
  lettered(name,cy+R*1.44+u*0.07,Math.round(u*0.046),serif);
  if(ari)lettered('Travels in Ari',cy+R*1.44+u*0.15,Math.round(u*0.06),hand);
  return c;
}
