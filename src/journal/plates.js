// The chapter paintings, one per tab, painted back to front on a sheet from ink.js in 1000×560 units. Each is a generator that yields
// between passes so it can be painted a slice at a time. They show invented things only: no room, secret or creature of the game.
import {sheet,ellipse,rect,spline,mix,lerp,ragged,INK} from './ink.js';

export const PLATE_W=1000,PLATE_H=560;
const circle=(x,y,r,n=30)=>ellipse(x,y,r,r,{n}).slice(0,-1);
const shift=(pts,dx,dy)=>pts.map(([x,y])=>[x+dx,y+dy]);
// a band along a path, `w` wide
function ribbon(pts,w){
  const L=[],R=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/d,ny=(b[0]-a[0])/d,wd=(typeof w==='function'?w(i/(pts.length-1)):w)/2;
    L.push([pts[i][0]+nx*wd,pts[i][1]+ny*wd]);R.push([pts[i][0]-nx*wd,pts[i][1]-ny*wd]);
  }
  return [...L,...R.reverse()];
}

/* ---------- You: an explorer's kit on the edge of a table, under a lit lantern ---------- */
function* kit(A){
  const lx=392,ly=218,away=(x,y)=>Math.atan2(y-ly,x-lx);
  // the dark behind, warm where the flame reaches
  A.wash([[50,70],[300,30],[700,40],[965,105],[975,335],[30,345]],'umber',{a:0.5,loose:0.16,bloom:2,layers:4});
  A.wash([[70,90],[340,55],[690,50],[950,130],[955,330],[50,335]],'indigo',{a:0.55,loose:0.2,bloom:3,layers:4});
  A.wash([[620,90],[950,130],[955,330],[640,330]],'indigo',{a:0.3,loose:0.25,edge:0.3});
  yield;
  A.hatch([[560,60],[960,120],[965,320],[620,325]],{angle:-1.05,gap:11,len:70,w:1.2,a:0.34,dens:(x,y)=>(x-560)/420});
  A.hatch([[40,120],[230,90],[200,320],[40,330]],{angle:-1.05,gap:11,len:60,w:1.1,a:0.3,dens:(x,y)=>1-(x-40)/200});
  yield;
  A.lift(lx,ly,330,270,0.97);
  A.cloud(lx,ly,270,240,'gold',0.46);A.cloud(lx,ly-5,120,130,'sienna',0.22);A.lift(lx,ly-10,62,80,0.9);
  yield;
  // the table: top, front edge, planks
  const top=[[20,330],[975,318],[1000,452],[0,462]],edge=[[0,462],[1000,452],[996,500],[4,512]];
  A.reserve(top,0.95);A.reserve(edge);
  A.wash(top,'sienna',{a:0.38,loose:0.03,grad:[lx,0,1000,0,0.55,1.5]});
  A.wash(edge,'umber',{a:0.72,loose:0.02,edge:0.9});
  A.wash([[600,320],[975,318],[1000,452],[660,455]],'umber',{a:0.3,loose:0.2});
  A.lift(lx+10,372,190,52,0.55);A.cloud(lx+10,372,200,60,'gold',0.2);
  for(const [a,b] of [[[20,331],[975,319]],[[0,462],[1000,452]]])A.line([a,mix(a,b,0.5),b],{w:3.2,over:10,jitter:1.2});
  A.line([[8,511],[500,506],[994,500]],{w:2,breaks:0.25,a:0.7});
  for(const y of [352,392,430])A.line([[30,y+4],[330,y],[700,y-5],[980,y-3]],{w:1.1,a:0.45,breaks:0.3,jitter:2});
  A.hatch(edge,{angle:-1.25,gap:7,len:44,w:1.3,a:0.6});
  A.hatch(top,{angle:-0.03,gap:9,len:70,w:0.9,a:0.42,dens:(x)=>Math.abs(x-lx)/560});
  yield;
  // cast shadows, thrown away from the flame
  const shadow=(pts,a=0.5)=>{A.wash(pts,'umber',{a,loose:0.08,edge:0.3,gran:0.3});A.hatch(pts,{angle:0.04,gap:5.5,len:30,w:1.1,a:0.5})};
  shadow([[395,392],[520,372],[590,398],[470,424],[385,416]],0.5);
  shadow([[762,392],[930,362],[985,398],[880,432],[780,428]],0.55);
  // the worn map, lying left of the lantern, a corner curling up
  const map=[[44,356],[330,336],[410,440],[58,458]];
  A.reserve(map,0.92);A.wash(map,'ochre',{a:0.3,loose:0.02,edge:1});
  A.edges(map,{w:2.2});
  A.line([[96,398],[132,386],[150,402],[186,396],[196,378],[232,372],[246,388],[286,382]],{w:1.8,a:0.75});
  A.line([[104,430],[140,420],[176,432],[214,418],[262,424],[300,406],[342,412]],{w:1.2,a:0.55,breaks:0.5});
  for(const [x,y] of [[128,372],[146,368],[268,360],[284,364],[250,402]]){A.line([[x-9,y+9],[x,y-7],[x+9,y+9]],{w:1.4,smooth:false});A.hatch([[x,y-7],[x+9,y+9],[x+1,y+9]],{angle:1.1,gap:3,len:12,w:0.8})}
  A.line([[222,400],[238,410]],{w:2.6,color:'152,48,44',smooth:false});A.line([[238,398],[224,412]],{w:2.6,color:'152,48,44',smooth:false});
  A.line([[186,346],[196,408],[212,448]],{w:1,a:0.4});
  const curl=spline([[58,458],[66,434],[96,436],[112,456],[58,458]],4);A.reserve(curl);A.wash(curl,'sienna',{a:0.45,loose:0.02});A.line(curl,{w:1.8});A.hatch(curl,{angle:-0.8,gap:4,len:16,w:0.9});
  yield;
  // the coil of rope
  const coil=(cx,cy,rx,ry,from=0,to=Math.PI*2)=>{
    const path=ellipse(cx,cy,rx,ry,{from,to,n:44}),band=ribbon(path,25);
    A.reserve(band);A.wash(band,'ochre',{a:0.5,loose:0.01,edge:0.9,bloom:0});
    for(let i=1;i<path.length-1;i++){
      const [x,y]=path[i],a=path[i-1],b=path[i+1],t=Math.atan2(b[1]-a[1],b[0]-a[0]),nx=-Math.sin(t),ny=Math.cos(t),cx2=Math.cos(t),cy2=Math.sin(t);
      A.line([[x+nx*12-cx2*7,y+ny*12-cy2*7],[x+cx2*2,y+cy2*2],[x-nx*12+cx2*8,y-ny*12+cy2*8]],{w:1.5,a:0.72,taper:0.4,jitter:0.3});
    }
    const L=band.slice(0,path.length),R=band.slice(path.length);
    A.line(L,{w:1.9,breaks:0.12});A.line(R,{w:2.3});
    A.hatch(band,{angle:0.9,gap:5,len:18,w:1,dens:(x,y)=>(y-cy)/ry*0.8+(x-cx)/rx*0.45});
  };
  for(const [y,rx,ry] of [[404,112,36],[386,108,34],[369,103,33]]){coil(812,y,rx,ry);yield}
  coil(818,362,76,21,0.2,5.2);
  const tail=spline([[706,402],[678,440],[690,470],[672,512],[680,540]],5),tb=ribbon(tail,19);
  A.reserve(tb);A.wash(tb,'ochre',{a:0.5,loose:0.01});A.line(tb.slice(0,tail.length),{w:1.8});A.line(tb.slice(tail.length),{w:2.2});
  for(let i=2;i<tail.length-2;i+=2){const [x,y]=tail[i];A.line([[x-9,y-7],[x,y],[x+9,y+4]],{w:1.3,a:0.7})}
  for(let i=-3;i<=3;i++)A.line([[680,538],[680+i*3,556],[680+i*7,572-Math.abs(i)*4]],{w:1,a:0.7});
  yield;
  // the lantern: foot, font, glass chimney, cap and bail
  const foot=[[lx-64,398],[lx-52,376],[lx+52,376],[lx+64,398],[lx+40,412],[lx-40,412]];
  const font=[[lx-44,376],[lx-58,346],[lx-36,316],[lx+36,316],[lx+58,346],[lx+44,376]];
  const glass=spline([[lx-34,316],[lx-52,268],[lx-55,222],[lx-40,176],[lx-28,148],[lx+28,148],[lx+40,176],[lx+55,222],[lx+52,268],[lx+34,316]],5);
  const cap=[[lx-46,150],[lx-34,126],[lx-18,120],[lx-14,96],[lx+14,96],[lx+18,120],[lx+34,126],[lx+46,150]];
  A.reserve(glass);
  for(const p of [foot,font,cap])A.reserve(p);
  A.wash(glass,'gold',{a:0.34,loose:0.02,edge:1,bloom:0});
  A.lift(lx,240,32,62,0.95);
  // the flame: the one truly white thing, ringed in gold
  A.cloud(lx,262,56,70,'gold',0.75);A.cloud(lx,270,30,46,'sienna',0.45);
  const flame=spline([[lx,192],[lx+9,222],[lx+20,252],[lx+14,280],[lx,292],[lx-14,280],[lx-19,254],[lx-7,228],[lx,192]],4);
  A.reserve(flame);A.wash(flame,'gold',{a:0.5,loose:0.02,edge:1.4,bloom:0});
  A.reserve(spline([[lx,228],[lx+9,256],[lx+6,276],[lx-2,282],[lx-9,270],[lx-6,250],[lx,228]],3),0.95);
  A.line(flame,{w:1.5,a:0.6,color:'150,80,28'});
  A.line([[lx,292],[lx-1,312]],{w:3});A.line([[lx-22,314],[lx-10,300],[lx+10,300],[lx+22,314]],{w:2.4});
  A.line(glass.slice(0,Math.floor(glass.length*0.47)),{w:2.3});A.line(glass.slice(Math.ceil(glass.length*0.53)),{w:3});
  for(const s of [-1,1]){
    A.line([[lx+s*48,372],[lx+s*68,300],[lx+s*66,200],[lx+s*44,148]],{w:5,color:'70,44,24'});
    A.line([[lx+s*44,372],[lx+s*61,300],[lx+s*59,204],[lx+s*40,152]],{w:1.4,a:0.7});
  }
  A.line([[lx-65,262],[lx,276],[lx+65,262]],{w:2.2,a:0.8});
  for(const p of [foot,font,cap]){
    A.wash(p,'sienna',{a:0.6,loose:0.012,edge:1,bloom:0});A.wash(p,'umber',{a:0.3,loose:0.02,grad:[lx-60,0,lx+60,0,0.1,1.5],bloom:0});
    A.edges(p,{w:2.5,over:3});
  }
  A.hatch(font,{angle:1.32,gap:5,len:26,w:1.2,dens:(x)=>(x-lx+14)/52});
  A.hatch(foot,{angle:1.1,gap:4.5,len:16,w:1.1,dens:(x)=>(x-lx+20)/55});
  A.hatch(cap,{angle:1.3,gap:4.5,len:20,w:1.1,dens:(x)=>(x-lx+4)/30});
  A.lift(lx-28,345,8,22,0.95);A.lift(lx-20,128,9,9,0.9);A.lift(lx-37,206,5,34,0.9);
  A.line([[lx-52,346],[lx,354],[lx+52,346]],{w:1.6});A.line([[lx-40,398],[lx,404],[lx+40,398]],{w:1.4,a:0.7});
  A.line(ellipse(lx,82,17,15),{w:3.4});
  A.line(spline([[lx-36,128],[lx-86,96],[lx-58,46],[lx,32],[lx+58,46],[lx+86,96],[lx+36,128]],5),{w:3.2});
  A.line([[lx-20,38],[lx,34],[lx+22,39]],{w:7});
  yield;
  // the dagger, across the front of the table
  const P=(u,v)=>[lerp(428,716,u)+v*0.3,lerp(470,398,u)+v*1.25];
  const blade=[P(0,0),P(0.16,-12),P(0.62,-16),P(0.64,13),P(0.2,11)];
  A.wash([P(0.02,6),P(0.6,18),P(1.02,30),P(0.95,40),P(0.3,26)],'umber',{a:0.55,loose:0.04});
  A.reserve(blade);A.wash([P(0,0),P(0.62,0),P(0.64,13),P(0.2,11)],'indigo',{a:0.4,loose:0.006,bloom:0});
  A.wash(blade,'indigo',{a:0.1,loose:0.006,bloom:0});
  A.edges(blade,{w:2.2,over:2});A.line([P(0.01,0),P(0.6,0)],{w:1.5,a:0.8});
  A.hatch([P(0.05,2),P(0.62,2),P(0.62,13),P(0.2,11)],{angle:-0.6,gap:5,len:12,w:0.9});
  const guard=[P(0.62,-34),P(0.665,-36),P(0.69,28),P(0.645,30)],grip=[P(0.67,-10),P(0.9,-9),P(0.9,11),P(0.68,12)];
  for(const [p,c] of [[guard,'gold'],[grip,'madder']]){A.reserve(p);A.wash(p,c,{a:0.55,loose:0.01,bloom:0});A.wash(p,'umber',{a:0.25,loose:0.02,bloom:0});A.edges(p,{w:2.2,over:2})}
  for(let u=0.69;u<0.89;u+=0.028)A.line([P(u,-10),P(u+0.035,11)],{w:2,a:0.8});
  const pom=circle(...P(0.935,1),15);A.reserve(pom);A.wash(pom,'gold',{a:0.6,loose:0.01,bloom:0});A.line(ellipse(...P(0.935,1),15,15),{w:2.4});
  A.hatch(pom,{angle:-0.8,gap:4,len:12,w:1,dens:(x,y)=>(y-P(0.935,1)[1]+6)/16});
  A.splat(140,500,40,14,'68,42,24',0.45);A.splat(905,478,60,18,'104,68,42',0.4,4);
  yield;
  A.fade({cy:272,rx:515,ry:310,soft:0.2});
}

/* ---------- Quests: a folded map on a table, a route to a red cross, weighted by a coin ---------- */
function* quest(A){
  const Q=[[190,92],[822,70],[955,455],[52,478]];   // the sheet's corners: far left, far right, near right, near left
  // unit square to the quad (a true perspective)
  const [p0,p1,p2,p3]=Q,dx1=p1[0]-p2[0],dx2=p3[0]-p2[0],dx3=p0[0]-p1[0]+p2[0]-p3[0],dy1=p1[1]-p2[1],dy2=p3[1]-p2[1],dy3=p0[1]-p1[1]+p2[1]-p3[1];
  const den=dx1*dy2-dx2*dy1,g_=(dx3*dy2-dx2*dy3)/den,h_=(dx1*dy3-dx3*dy1)/den;
  const M=(u,v)=>{const w=g_*u+h_*v+1;return [((p1[0]-p0[0]+g_*p1[0])*u+(p3[0]-p0[0]+h_*p3[0])*v+p0[0])/w,((p1[1]-p0[1]+g_*p1[1])*u+(p3[1]-p0[1]+h_*p3[1])*v+p0[1])/w]};
  const s=v=>0.72+0.28*v;   // how large a thing drawn standing on the map is at depth v
  const path=pts=>pts.map(([u,v])=>M(u,v));
  A.wash([[60,90],[330,30],[800,30],[975,120],[985,520],[500,545],[20,515]],'umber',{a:0.38,loose:0.16,bloom:2});
  A.wash([[640,40],[975,90],[990,520],[560,540],[900,380]],'indigo',{a:0.3,loose:0.2});
  A.hatch([[20,60],[975,60],[985,530],[20,530]],{angle:-0.02,gap:13,len:120,w:1.1,a:0.38,dens:(x,y)=>Math.abs(x-420)/520});
  for(const y of [150,330,512])A.line([[0,y+8],[500,y],[1000,y-8]],{w:1.8,a:0.6,breaks:0.2,jitter:2});
  yield;
  // the shadow it throws, then the sheet itself, its panels tipped to the light or away
  const sheetPts=[...path([[0,0],[0.34,0.012],[0.67,-0.01],[1,0]]),...path([[1,0.5],[1,1],[0.67,1.015],[0.34,0.985],[0,1],[0,0.5]])];
  A.wash(shift(sheetPts,16,18),'umber',{a:0.65,loose:0.015,edge:0.2,gran:0.25});
  A.reserve(sheetPts);
  A.wash(sheetPts,'ochre',{a:0.2,loose:0.006,edge:1.6,bloom:2,cap:6});
  A.wash(path([[0.34,0.012],[0.67,-0.01],[0.67,1.015],[0.34,0.985]]),'sienna',{a:0.17,loose:0.004,edge:0.4,grad:[M(0.34,0.5)[0],0,M(0.67,0.5)[0],0,1.5,0.15]});
  A.wash(path([[0.67,-0.01],[1,0],[1,1],[0.67,1.015]]),'sienna',{a:0.1,loose:0.004,edge:0.3,grad:[M(0.67,0.5)[0],0,M(1,0.5)[0],0,0.1,1.6]});
  A.line(sheetPts,{w:2.6,closed:true,smooth:false,jitter:1.6});
  for(const u of [0.34,0.67]){A.line(path([[u,0.012],[u,0.5],[u,0.99]]),{w:1.3,a:0.5});A.lift(...M(u+0.012,0.5),6,150,0.65)}
  A.line(path([[0,0.52],[0.34,0.5],[0.67,0.515],[1,0.5]]),{w:1,a:0.3,breaks:0.3});
  yield;
  // the sea to the west, its coast ruled round with fainter lines
  const coast=[[0,0.3],[0.09,0.34],[0.13,0.44],[0.09,0.53],[0.17,0.62],[0.24,0.68],[0.22,0.8],[0.3,0.9],[0.31,0.985]];
  A.wash([...path(coast),...path([[0,1]])],'indigo',{a:0.34,loose:0.015,edge:1.2,cap:5});
  A.line(spline(path(coast),4),{w:2.6,jitter:1.6});
  for(const [o,a] of [[0.022,0.55],[0.046,0.34],[0.074,0.2]])A.line(spline(path(coast.slice(0,-1).map(([u,v])=>[Math.max(0.004,u-o),v+o*0.7])),4),{w:1.1,a,breaks:0.2});
  // a river down out of the hills to the sea
  const river=[[0.74,0.16],[0.66,0.27],[0.55,0.3],[0.47,0.42],[0.36,0.44],[0.3,0.56],[0.19,0.6],[0.15,0.62]];
  const rv=spline(path(river),5);A.wash(ribbon(rv,t=>3+t*13),'indigo',{a:0.55,loose:0.004,edge:0.8,bloom:0});A.line(rv,{w:1.4,a:0.7});
  yield;
  // hills: ridges standing on the sheet, shaded on their right
  const hill=(u,v,w,h)=>{
    const [x,y]=M(u,v),k=s(v),W=w*k,H=h*k;
    const ridge=spline([[x-W,y],[x-W*0.5,y-H*0.55],[x-W*0.08,y-H],[x+W*0.3,y-H*0.62],[x+W,y+2]],4);
    A.reserve([...ridge,[x,y+6]],0.5);
    A.wash([...ridge,[x+W*0.2,y+5]],'moss',{a:0.34,loose:0.02,bloom:0});
    const lee=[[x-W*0.08,y-H],[x+W*0.3,y-H*0.62],[x+W,y+2],[x+W*0.1,y+5],[x+W*0.14,y-H*0.4]];
    A.wash(lee,'umber',{a:0.4,loose:0.02,bloom:0});
    A.hatch(lee,{angle:1.12,gap:4.4*k,len:24*k,w:1.1,a:0.75});
    A.line(ridge,{w:2.4*k});A.line([[x-W*0.08,y-H],[x+W*0.02,y-H*0.62],[x+W*0.14,y-H*0.4],[x+W*0.08,y-H*0.08]],{w:1.5*k,a:0.8});
  };
  for(const [u,v,w,h] of [[0.66,0.16,44,52],[0.77,0.13,58,76],[0.87,0.19,46,54],[0.72,0.24,38,38],[0.93,0.3,34,32],[0.55,0.13,34,30]])hill(u,v,w,h);
  yield;
  const tree=(u,v)=>{const [x,y]=M(u,v),k=s(v);const c=circle(x,y-13*k,9.5*k,14);A.wash(c,'moss',{a:0.55,loose:0.1,bloom:0,edge:1});A.line(ellipse(x,y-13*k,9.5*k,10*k,{from:-0.4,to:3.6}),{w:1.5*k});
    A.line([[x,y-6*k],[x,y+2]],{w:1.6*k});A.line([[x,y+2],[x+13*k,y+3]],{w:1.1*k,a:0.5})};
  for(const [u,v] of [[0.4,0.18],[0.43,0.16],[0.46,0.19],[0.385,0.23],[0.425,0.235],[0.465,0.25],[0.5,0.215],[0.86,0.36],[0.895,0.345],[0.93,0.39],[0.88,0.42],[0.915,0.435],[0.95,0.34]])tree(u,v);
  // a town: a tower and roofs
  const house=(u,v,w,h,roof)=>{const [x,y]=M(u,v),k=s(v),a=w*k,b=h*k;
    const wall=[[x-a,y],[x-a,y-b],[x+a,y-b],[x+a,y]],top=[[x-a-3,y-b],[x,y-b-roof*k],[x+a+3,y-b]];
    A.reserve(wall);A.wash(wall,'ochre',{a:0.3,loose:0.01,bloom:0});A.edges(wall,{w:1.4,over:2});
    A.wash(top,'madder',{a:0.65,loose:0.02,bloom:0});A.edges(top,{w:1.5,over:2});A.hatch([[x,y-b],[x+a,y-b],[x+a,y],[x,y]],{angle:1.25,gap:4,len:14,w:0.9})};
  house(0.27,0.3,10,18,16);house(0.31,0.28,8,40,22);house(0.345,0.31,12,16,14);
  yield;
  // the way there
  const route=spline(path([[0.3,0.34],[0.38,0.37],[0.44,0.52],[0.4,0.66],[0.48,0.77],[0.6,0.74],[0.66,0.6],[0.62,0.47],[0.69,0.39],[0.755,0.41]]),4);
  for(let i=0;i<route.length-5;i+=7)A.line([route[i],route[i+2],route[i+4]],{w:4,color:'142,38,32',a:0.92,taper:0.3,jitter:0.4});
  const [xx,xy]=M(0.79,0.41);
  A.cloud(xx,xy,52,34,'madder',0.22);
  A.line([[xx-24,xy-17],[xx+2,xy+1],[xx+24,xy+19]],{w:10,color:'150,36,30',a:0.95,over:5});
  A.line([[xx+23,xy-20],[xx-1,xy-1],[xx-23,xy+17]],{w:10,color:'150,36,30',a:0.95,over:5});
  yield;
  // compass rose, lying flat on the sheet
  const rose=(a,r)=>M(0.855+Math.cos(a)*r*0.72/10,0.775+Math.sin(a)*r*1.3/10);
  A.line(Array.from({length:40},(_,i)=>rose(i/39*6.283,1.02)),{w:1.6});A.line(Array.from({length:40},(_,i)=>rose(i/39*6.283,0.9)),{w:0.9,a:0.7});
  for(let i=0;i<32;i++){const a=i/32*6.283;A.line([rose(a,0.9),rose(a,i%4?0.96:1.02)],{w:0.9,smooth:false})}
  for(const [r,off,n] of [[0.78,Math.PI/4,4],[1.34,-Math.PI/2,4]])for(let i=0;i<n;i++){
    const a=off+i*6.283/n,tip=rose(a,r),l=rose(a-0.72,0.24),rr=rose(a+0.72,0.24),c=rose(0,0);
    A.reserve([c,l,tip,rr]);A.fill([c,l,tip],'70,40,20',0.85);A.wash([c,tip,rr],'gold',{a:0.5,loose:0,bloom:0});A.edges([c,l,tip,rr],{w:1.2,over:1});
  }
  const n0=rose(-Math.PI/2,1.62);A.line([[n0[0]-7,n0[1]+8],[n0[0]-7,n0[1]-10],[n0[0]+7,n0[1]+8],[n0[0]+7,n0[1]-10]],{w:2.6,smooth:false,taper:0.05});
  // waves and a little ship on the sea
  for(const [u,v] of [[0.05,0.62],[0.09,0.73],[0.04,0.85],[0.14,0.88],[0.17,0.77]]){const [x,y]=M(u,v);A.line([[x-16,y],[x-8,y-6],[x,y],[x+8,y-6],[x+16,y]],{w:1.4,a:0.75})}
  const [bx,by]=M(0.055,0.47);A.line([[bx-22,by],[bx-14,by+10],[bx+14,by+10],[bx+24,by-3],[bx-22,by]],{w:2,smooth:false});A.line([[bx,by],[bx,by-32]],{w:2});
  const sail=spline([[bx,by-31],[bx+18,by-20],[bx+17,by-6],[bx,by-4]],3);A.reserve(sail);A.wash(sail,'ochre',{a:0.3,bloom:0});A.line(sail,{w:1.6});
  yield;
  // one corner lifts, and a coin holds another down
  const flap=spline([M(0,0.9),M(0.045,0.885),M(0.085,0.93),M(0.08,1),M(0,0.9)],4);
  A.reserve([M(0,0.9),M(0,1),M(0.08,1)]);A.wash([M(0,0.9),M(0.08,1),M(0,1.01)],'umber',{a:0.7,loose:0.01,bloom:0});A.wash(flap,'sienna',{a:0.3,loose:0.004,bloom:0});A.line(flap,{w:2.2});A.hatch(flap,{angle:0.6,gap:5,len:18,w:0.9,dens:x=>(x-M(0,0.95)[0])/60});
  const [cx,cy]=M(0.115,0.11),rx=50,ry=30;
  A.wash(ellipse(cx+17,cy+17,rx*1.04,ry*1.02).slice(0,-1),'umber',{a:0.75,loose:0.02,edge:0.3});
  const side=[...ellipse(cx,cy,rx,ry,{from:0,to:Math.PI}),...ellipse(cx,cy+10,rx,ry,{from:Math.PI,to:0})],face=ellipse(cx,cy,rx,ry).slice(0,-1);
  A.reserve(side);A.reserve(face);
  A.wash(side,'umber',{a:0.6,loose:0.004,bloom:0});A.wash(side,'gold',{a:0.5,loose:0.004,bloom:0});
  A.wash(face,'gold',{a:0.66,loose:0.004,edge:1.2,bloom:0});A.wash(face,'sienna',{a:0.3,loose:0.004,grad:[cx-rx,cy-ry,cx+rx,cy+ry,0,1.6],bloom:0});
  A.lift(cx-18,cy-10,20,11,0.85);
  for(let x=cx-rx+4;x<cx+rx;x+=6){const y=cy+ry*Math.sqrt(Math.max(0,1-((x-cx)/rx)**2));A.line([[x,y+1],[x,y+9]],{w:1.3,a:0.7,smooth:false})}
  A.line(ellipse(cx,cy,rx,ry),{w:2.8});A.line(ellipse(cx,cy+10,rx,ry,{from:0,to:Math.PI}),{w:3});A.line(ellipse(cx,cy,rx*0.78,ry*0.76),{w:1.4,a:0.8});
  A.edges([[cx,cy-15],[cx+13,cy],[cx,cy+15],[cx-13,cy]],{w:2,over:2});A.hatch([[cx,cy-15],[cx+13,cy],[cx,cy+15]],{angle:0.9,gap:3.5,len:12,w:0.9});
  A.splat(905,500,48,16,'68,42,24',0.45);A.splat(70,120,44,9,'104,68,42',0.4,4);
  yield;
  A.fade({cy:278,rx:512,ry:296,soft:0.16});
}

// a person hooded and robed, dark against the light. face: -1 or 1 turns the head that way
const robes=A=>(x,y,h,{tone='umber',mantle='umber',a=0.9,lean=0,face=0,staff=false,jar=false,bag=false,rim=1}={})=>{
  const u=h/100,at=(px,py)=>[x+(px+lean*(py/-100))*u,y+py*u],ats=p=>p.map(q=>at(q[0],q[1])),fine=u>0.75;
  const part=(pts,c,al,lw=1)=>{const p=spline(ats(pts),3);A.reserve(p,0.94);A.wash(p,c,{a:al,loose:0.012,edge:1.1,bloom:0,cap:6,layers:4});A.line(p,{w:(0.9+u*0.9)*lw,a:0.9,jitter:0.6,breaks:0.08});return p};
  A.wash(ellipse(x+18*u,y+2,42*u,5.5*u).slice(0,-1),'umber',{a:0.55,loose:0.05,edge:0.2});
  for(const fx of [-9,8]){const f=ats([[fx-3,-6],[fx+3,-6],[fx+8,1],[fx-4,1],[fx-3,-6]]);A.fill(f,'48,30,20',0.9)}
  const body=part([[-10,-76],[-15,-62],[-13,-44],[-17,-26],[-22,-5],[-13,-3],[-5,-7],[3,-3],[11,-6],[21,-4],[17,-24],[13,-44],[16,-60],[11,-76],[-10,-76]],tone,a);
  A.wash(body,'umber',{a:a*0.5,loose:0.02,grad:[x-18*u,0,x+20*u,0,rim>0?0.1:1.6,rim>0?1.6:0.1],bloom:0});
  A.line(ats([[-6,-56],[-10,-34],[-13,-8]]),{w:0.6+u*0.8,a:0.7});A.line(ats([[2,-48],[0,-26],[3,-6]]),{w:0.5+u*0.7,a:0.6});A.line(ats([[9,-52],[10,-30],[14,-9]]),{w:0.5+u*0.6,a:0.55});
  A.line(ats([[-13,-45],[0,-41],[13,-45]]),{w:1+u*1.6,a:0.75});
  A.hatch(body,{angle:1.4,gap:2.6+u*1.5,len:12+u*16,w:0.6+u*0.35,a:0.55,dens:px=>rim>0?(px-x)/(12*u):(x-px)/(12*u)});
  if(staff){A.line(ats([[25,-92],[28,-50],[30,1]]),{w:1+u*1.4,smooth:false});part([[10,-68],[27,-58],[28,-52],[13,-52]],tone,a,0.8)}
  // the shawl over the shoulders, its end hanging
  part([[-9,-82],[-17,-72],[-19,-58],[-12,-62],[-7,-52],[-2,-60],[8,-63],[18,-60],[16,-73],[9,-82],[-9,-82]],mantle,a*0.9);
  if(fine){A.line(ats([[-8,-79],[0,-72],[11,-67]]),{w:1+u*0.5,a:0.7});A.line(ats([[-12,-62],[-9,-56]]),{w:1,a:0.7})}
  const hood=part([[-9,-79],[-11,-89],[-8,-97],[-1,-101],[7,-98],[11,-90],[9,-79],[0,-77],[-9,-79]],mantle,a);
  if(face){
    const f=ats([[face*1,-93],[face*7,-92],[face*9,-86],[face*6,-81],[face*1,-83],[face*1,-93]]);A.reserve(f,0.9);A.wash(f,'sienna',{a:0.5,loose:0.01,bloom:0,edge:1.2});A.wash(ats([[face*1,-94],[face*8,-93],[face*7,-88],[face*1,-87]]),'umber',{a:0.6,loose:0.02,bloom:0});
    A.line(f,{w:0.6+u*0.5});A.line(ats([[face*-2,-98],[face*3,-94],[face*1,-82]]),{w:0.8+u*0.6});
  }else A.line(ats([[1,-100],[3,-90],[1,-78]]),{w:0.6+u*0.5,a:0.6});
  A.hatch(hood,{angle:1.2,gap:2.4+u,len:6+u*7,w:0.6+u*0.25,a:0.5,dens:px=>rim>0?(px-x-lean*u)/(8*u):(x+lean*u-px)/(8*u)});
  if(bag){const s=part([[-20,-50],[-30,-42],[-28,-30],[-17,-30],[-15,-44],[-20,-50]],'sienna',0.8);A.line(ats([[-21,-49],[-6,-74]]),{w:1+u});A.hatch(s,{angle:0.8,gap:4,len:12,w:0.8})}
  if(jar){const j=part([[-4,-101],[-12,-108],[-11,-117],[-4,-122],[-6,-129],[7,-129],[5,-122],[12,-117],[13,-108],[5,-101],[-4,-101]],'sienna',0.85);A.hatch(j,{angle:1.3,gap:3+u,len:10,w:0.7,dens:px=>(px-x)/(8*u)+0.2});A.line(ats([[-11,-112],[1,-110],[12,-113]]),{w:0.8+u,a:0.7});
    part([[11,-72],[20,-80],[16,-103],[9,-106],[11,-84],[11,-72]],tone,a,0.8)}
};

/* ---------- People: the market street of a desert town at dusk ---------- */
function* street(A){
  const VX=545,VY=318;
  // a point on a wall or the ground of the street: side -1 left 1 right, z depth (1 near), h height above the ground in near units
  const P=(side,z,h=0)=>[VX+side*430/z,VY+(196-h)/z];
  // sky: indigo high, madder, then gold at the end of the street
  A.wash([[180,10],[880,0],[850,200],[220,210]],'indigo',{a:0.52,loose:0.12,bloom:2,grad:[0,0,0,230,1.3,0]});
  A.wash([[250,90],[830,80],[760,300],[330,300]],'madder',{a:0.3,loose:0.14,grad:[0,80,0,300,0,1]});
  A.cloud(VX,VY-40,270,150,'gold',0.66);A.cloud(VX,VY-8,130,70,'sienna',0.35);A.lift(VX,VY-34,75,46,0.8);
  for(const [x,y,w] of [[330,92,120],[690,132,100],[470,150,70]])A.line([[x-w,y+6],[x-w*0.3,y-2],[x+w*0.4,y+3],[x+w,y-4]],{w:2,a:0.28,breaks:0.4,color:'60,50,96'});
  yield;
  // far off: domes and towers, pale
  const far=(pts,a=0.34)=>{A.wash(pts,'violet',{a,loose:0.008,edge:0.8,bloom:0,cap:4});A.line(pts,{w:1.1,a:0.45,smooth:false,closed:true})};
  const dome=(x,y,r,drum)=>{const d=spline([[x-r,y],[x-r*1.08,y-r*0.55],[x-r*0.62,y-r*1.08],[x,y-r*1.42],[x+r*0.62,y-r*1.08],[x+r*1.08,y-r*0.55],[x+r,y]],4);
    far([...d,[x+r,y+drum],[x-r,y+drum]]);A.line([[x,y-r*1.42],[x,y-r*1.42-16]],{w:1.6,a:0.6});A.hatch([...d.slice(Math.floor(d.length/2))],{angle:1.3,gap:4,len:14,w:0.8,a:0.35})};
  const tower=(x,y,w,h)=>{far([[x-w,y],[x-w*0.8,y-h],[x-w*1.4,y-h],[x-w*1.4,y-h-7],[x-w*0.7,y-h-7],[x-w*0.7,y-h-22],[x,y-h-40],[x+w*0.7,y-h-22],[x+w*0.7,y-h-7],[x+w*1.4,y-h-7],[x+w*1.4,y-h],[x+w*0.8,y-h],[x+w,y]]);
    A.fill(rect(x-2,y-h-19,4,9),'212,152,48',0.9)};
  dome(505,270,38,70);dome(580,292,25,52);dome(458,296,20,48);tower(622,338,9,142);tower(428,336,7,100);
  far([[400,340],[400,300],[440,300],[440,286],[470,286],[470,318],[600,318],[600,296],[660,296],[660,340]],0.26);
  A.lift(VX,VY+8,210,40,0.5);
  yield;
  // the two sides of the street: walls stepping away, each block with its own roofline
  const blocks={'-1':[[0.82,1.4,430],[1.4,1.95,520],[1.95,2.9,400],[2.9,4.4,480]],'1':[[0.82,1.3,480],[1.3,2.1,388],[2.1,3.0,500],[3.0,4.6,410]]};
  for(const side of [-1,1]){
    const list=blocks[side];
    for(let i=list.length-1;i>=0;i--){
      const [z0,z1,h]=list[i],near=1-i/4;
      const wall=[P(side,z1,h),P(side,z0,h),P(side,z0,0),P(side,z1,0)];
      A.reserve(wall);
      A.wash(wall,side<0?'sienna':'umber',{a:side<0?0.24+near*0.26:0.3+near*0.34,loose:0.006,edge:0.8,bloom:1,cap:5});
      A.wash(wall,'indigo',{a:(side<0?0.08:0.24)*near+0.04,loose:0.01,grad:[0,wall[0][1],0,wall[2][1],1.6,0.2],bloom:0});
      // parapet
      for(let k=0;k<5;k++){const za=z0+(z1-z0)*k/5,zb=z0+(z1-z0)*(k+0.55)/5,m=[P(side,za,h),P(side,za,h+18),P(side,zb,h+18),P(side,zb,h)];A.reserve(m);A.wash(m,side<0?'sienna':'umber',{a:0.42,loose:0.005,bloom:0});A.line(m,{w:1.6*near+0.5,smooth:false})}
      A.line([P(side,z1,h),P(side,z0,h)],{w:2.6*near+0.6,smooth:false,over:4});
      A.line([P(side,z1,h),P(side,z1,0)],{w:2.2*near+0.6,smooth:false,over:5});
      // arched openings, lit from inside
      for(const f of [0.2,0.62]){
        const za=z0+(z1-z0)*f,zb=z0+(z1-z0)*(f+0.24),zm=(za+zb)/2;
        const arch=[P(side,za,0),P(side,za,122),P(side,lerp(za,zm,0.4),156),P(side,zm,168),P(side,lerp(zb,zm,0.4),156),P(side,zb,122),P(side,zb,0)];
        A.reserve(arch);
        const lit=(i+(f>0.4))%2===0;
        A.wash(arch,lit?'gold':'indigo',{a:lit?0.62:0.6,loose:0.006,edge:1.2,bloom:0});
        A.wash(arch,lit?'sienna':'umber',{a:0.45,loose:0.01,grad:[0,arch[3][1],0,arch[0][1],1.4,0],bloom:0});
        A.line(arch,{w:2.4*near+0.7,smooth:false});
        const up=[P(side,za,h-150),P(side,za,h-92),P(side,zm,h-70),P(side,zb,h-92),P(side,zb,h-150)];
        if(h>390){A.reserve(up);A.wash(up,'indigo',{a:0.55,loose:0.006,bloom:0});A.line(up,{w:1.8*near+0.5,smooth:false,closed:true});A.line([P(side,za-0.02,h-150),P(side,zb+0.04,h-150)],{w:3*near+1,smooth:false})}
      }
      A.hatch(wall,{angle:side<0?-1.1:1.1,gap:10-near*2,len:34+near*30,w:0.8+near*0.5,a:0.3+(side>0?0.2:0),dens:(x,y)=>side>0?0.85:(y-wall[0][1])/300-0.25});
      yield;
    }
  }
  // the ground
  const ground=[P(-1,4.6),P(1,4.6),P(1,0.8),P(-1,0.8)];
  A.reserve(ground);
  A.wash(ground,'ochre',{a:0.34,loose:0.02,edge:0.5,grad:[0,VY,0,560,0.5,1.5]});
  A.wash([[VX-50,VY+44],[VX-300,560],[0,560],[0,470]],'umber',{a:0.34,loose:0.08});
  A.wash([[VX+40,VY+46],[1000,460],[1000,560],[VX+130,560]],'indigo',{a:0.34,loose:0.08});
  A.lift(VX,VY+70,110,56,0.6);A.cloud(VX,VY+72,120,56,'gold',0.3);
  for(let i=-6;i<=6;i++)A.line([[VX+i*7,VY+48],[VX+i*44,VY+125],[VX+i*96,560]],{w:1,a:0.28,breaks:0.55});
  for(let z=1;z<4.4;z*=1.24){const y=P(1,z)[1];for(let k=0;k<6;k++){const x=VX+(k-2.5)*150/z+A.rnd(-20,20)/z;A.line([[x-26/z,y],[x,y+3/z],[x+30/z,y]],{w:1.6/z+0.4,a:0.45})}}
  yield;
  // awnings, striped, reaching into the street
  const awning=(side,za,zb,h,c)=>{
    const a=P(side,za,h),b=P(side,zb,h),out=(z,hh)=>[VX+side*(430-150)/z,VY+(196-hh)/z];
    const cloth=[b,a,out(za,h-52),out((za+zb)/2,h-66),out(zb,h-52)];
    A.wash([P(side,za,h-44),P(side,zb,h-44),P(side,zb,h-120),P(side,za,h-120)],'umber',{a:0.4,loose:0.04});
    A.reserve(cloth);A.wash(cloth,'ochre',{a:0.34,loose:0.008,bloom:0});
    for(let k=0;k<6;k+=2){const p=k/6,q=(k+1)/6;A.wash([mix(a,b,p),mix(a,b,q),mix(out(za,h-52),out(zb,h-52),q),mix(out(za,h-52),out(zb,h-52),p)],c,{a:0.72,loose:0.006,bloom:0,edge:0.8})}
    A.line([a,b],{w:2.4,smooth:false});A.line([b,out(zb,h-52)],{w:2.4,smooth:false});A.line([a,out(za,h-52)],{w:2.8,smooth:false});
    const lip=[];for(let k=0;k<=18;k++){const t=k/18,p=mix(out(za,h-52),out(zb,h-52),t);lip.push([p[0],p[1]+(k%2?11/za:0)+Math.sin(t*Math.PI)*10/za])}
    A.line(lip,{w:2.2,smooth:false});
    for(const z of [za,zb]){const t=out(z,h-52);A.line([t,[t[0]+side*3,P(side,z,0)[1]]],{w:3.2/z+0.6,smooth:false})}
  };
  awning(-1,2.2,2.75,205,'indigo');awning(1,1.9,2.5,215,'madder');awning(-1,1.25,1.7,235,'madder');awning(1,1.15,1.55,250,'gold');
  yield;
  // hanging lamps on a line across the street
  const lamp=(x,y,r,top)=>{
    A.line([[x,top],[x+1,y-r*1.6]],{w:1.2,a:0.75});A.lift(x,y,r*3.4,r*3.4,0.6);A.cloud(x,y,r*4.2,r*4.2,'gold',0.5);
    const body=[[x-r*0.5,y-r*1.5],[x+r*0.5,y-r*1.5],[x+r,y-r*0.3],[x+r*0.55,y+r*1.2],[x,y+r*1.55],[x-r*0.55,y+r*1.2],[x-r,y-r*0.3]];
    A.reserve(body);A.wash(body,'gold',{a:0.55,loose:0.004,edge:1.6,bloom:0});A.reserve(ellipse(x,y,r*0.34,r*0.6).slice(0,-1),0.95);
    A.edges(body,{w:1.3+r*0.08,over:2});A.line([[x,y-r*1.5],[x,y+r*1.5]],{w:1,a:0.6});
  };
  const wire=spline([[140,70],[330,150],[470,166],[640,148],[860,50]],6);A.line(wire,{w:1.4,a:0.7});
  lamp(286,196,17,132);lamp(428,208,11,163);lamp(664,200,12,144);lamp(790,166,19,98);lamp(548,226,6,160);
  yield;
  // people: the near ones large, the far ones small
  const robe=robes(A);
  robe(512,392,62,{tone:'violet',mantle:'indigo',a:0.75,face:1});robe(532,394,56,{tone:'madder',mantle:'ochre',a:0.7,face:-1});robe(585,388,48,{tone:'indigo',mantle:'violet',a:0.7,rim:-1,jar:true});robe(486,377,36,{tone:'umber',a:0.6});
  robe(676,452,134,{tone:'madder',mantle:'ochre',a:0.72,rim:-1,jar:true,lean:-4,face:-1});robe(408,428,104,{tone:'indigo',mantle:'umber',a:0.8,staff:true,lean:4,face:1});
  yield;
  robe(268,544,250,{tone:'indigo',mantle:'umber',a:0.92,lean:5,face:1,bag:true});robe(352,516,182,{tone:'sienna',mantle:'madder',a:0.8,lean:-3,face:-1});
  // baskets and jars by the near wall
  const pot=(x,y,r,c)=>{const b=spline([[x-r*0.45,y-r*2.1],[x-r*0.4,y-r*1.7],[x-r,y-r*0.95],[x-r*0.8,y-r*0.15],[x,y],[x+r*0.8,y-r*0.15],[x+r,y-r*0.95],[x+r*0.4,y-r*1.7],[x+r*0.45,y-r*2.1]],4);
    A.reserve(b);A.wash(b,c,{a:0.66,loose:0.008,bloom:0});A.wash(b,'umber',{a:0.4,loose:0.02,grad:[x-r,0,x+r,0,1.5,0.1],bloom:0});A.line(b,{w:2.6});A.line(ellipse(x,y-r*2.1,r*0.45,r*0.13),{w:2});
    A.hatch(b,{angle:-1.3,gap:5,len:22,w:1.1,dens:px=>(x-px)/r+0.1})};
  pot(838,520,44,'sienna');pot(902,536,32,'umber');pot(792,540,24,'madder');
  yield;
  A.fade({cx:520,cy:285,rx:505,ry:308,soft:0.2});
}

/* ---------- Reputation: the town gate with its banners and notice board, and a guard ---------- */
function* gate(A){
  A.wash([[90,50],[400,0],[900,20],[975,250],[60,260]],'indigo',{a:0.3,loose:0.18,bloom:3,grad:[0,0,0,300,1.3,0.2]});
  for(const [x,y,w] of [[190,90,100],[840,70,120]])A.lift(x,y,w,26,0.8);
  yield;
  const stone=(poly,a,dark=0)=>{A.reserve(poly);A.wash(poly,'ochre',{a,loose:0.006,edge:0.8,cap:5,bloom:2});if(dark)A.wash(poly,'umber',{a:dark,loose:0.01,bloom:1,cap:5})};
  const courses=(x0,y0,x1,y1,{h=30,a=0.55,w=1.2,keep=0.62}={})=>{let row=0;for(let y=y0+h;y<y1;y+=h,row++){
    for(let x=x0+(row%2?22:0);x<x1;x+=A.rnd(40,66)){if(A.r()<keep){const l=A.rnd(24,50);A.line([[x,y+A.rnd(-2,2)],[Math.min(x1,x+l),y+A.rnd(-2,2)]],{w,a,smooth:false});A.line([[x,y],[x+A.rnd(-1,1),y-h*A.rnd(0.6,0.95)]],{w,a:a*0.8,smooth:false})}}}};
  // the wall running off both ways, lower and paler
  for(const [x0,x1,top] of [[120,400,232],[780,975,218]]){const p=[[x0,top],[x1,top],[x1,450],[x0,450]];stone(p,0.22,0.08);for(let x=x0+8;x<x1-16;x+=46){const m=rect(x,top-22,26,22);stone(m,0.3,0.1);A.line([[x,top],[x,top-22],[x+26,top-22],[x+26,top]],{w:1.4,smooth:false})}
    A.line([[x0,top],[x1,top]],{w:1.8,smooth:false,breaks:0.2});courses(x0,top,x1,440,{a:0.34,w:1,keep:0.4})}
  yield;
  // the two towers and the span between
  const tower=(x0,x1,top,lit)=>{
    const body=[[x0,top],[x1,top],[x1+8,452],[x0-8,452]];stone(body,0.34,lit?0.06:0.3);
    const crown=[[x0-14,top],[x1+14,top],[x1+14,top-26],[x0-14,top-26]];stone(crown,0.36,lit?0.08:0.3);
    for(let i=0;i<4;i++){const w=(x1-x0+28)/7,x=x0-14+i*w*2,m=rect(x,top-52,w,26);stone(m,0.38,lit?0.08:0.32);A.line([[x,top-26],[x,top-52],[x+w,top-52],[x+w,top-26]],{w:2.2,smooth:false,over:2})}
    A.wash([[x0,top],[x1,top],[x1,top+20],[x0,top+26]],'umber',{a:0.45,loose:0.02,bloom:0});
    A.edges(crown,{w:2.4,over:4});A.line([[x0,top],[x0-8,452]],{w:3,smooth:false,over:5});A.line([[x1,top],[x1+8,452]],{w:3.4,smooth:false,over:5});
    courses(x0,top,x1,440);
    const sx=(x0+x1)/2,slit=[[sx-8,top+100],[sx-8,top+58],[sx,top+46],[sx+8,top+58],[sx+8,top+100]];A.reserve(slit);A.wash(slit,'indigo',{a:0.8,loose:0.004,bloom:0});A.line(slit,{w:2.2,smooth:false,closed:true});
    A.hatch(body,{angle:-1.1,gap:8,len:46,w:1,a:0.5,dens:x=>lit?(x-lerp(x0,x1,0.55))/80:0.35+(x-x0)/(x1-x0)*0.6});
  };
  const span=[[470,200],[710,200],[710,450],[470,450]];stone(span,0.32,0.16);
  for(let i=0;i<5;i++){const m=rect(478+i*50,176,26,24);stone(m,0.36,0.18);A.line([[m[0][0],200],m[0],m[1],[m[2][0],200]],{w:2,smooth:false})}
  A.line([[470,200],[710,200]],{w:2.6,over:6,smooth:false});courses(470,204,710,300);
  yield;
  // the arch: the bright town seen through it
  const arch=[[512,452],[512,318],[524,282],[552,256],[590,246],[628,256],[656,282],[668,318],[668,452]];
  const through=spline(arch,5);
  A.reserve(through);
  A.clip(through,()=>{
    A.cloud(590,300,110,100,'gold',0.6);A.lift(590,318,52,46,0.85);
    const roof=[[512,388],[512,356],[540,356],[540,336],[566,336],[566,366],[588,366],[588,322],[596,300],[604,322],[604,362],[632,362],[632,342],[668,342],[668,388]];
    A.wash(roof,'violet',{a:0.42,loose:0.004,bloom:0});A.line(roof,{w:1.2,a:0.6,smooth:false});
    A.wash([[512,388],[668,388],[668,452],[512,452]],'ochre',{a:0.3,loose:0.02,bloom:0});
    for(const x of [-60,-24,4,30,66])A.line([[590+x*0.25,390],[590+x,452]],{w:1,a:0.4});
    A.wash([[512,452],[512,268],[540,262],[536,452]],'umber',{a:0.72,loose:0.02,bloom:0});
    A.hatch([[512,452],[512,268],[540,262],[536,452]],{angle:1.45,gap:5,len:30,w:1.2});
  });
  A.line(through,{w:4.4});
  const out=spline(arch.map(([x,y])=>[590+(x-590)*1.3,y<400?318+(y-318)*1.36:y]),5);A.line(out,{w:2.2});
  for(let i=2;i<through.length-2;i+=Math.floor(through.length/13)){const [x,y]=through[i],dx=x-590,dy=y-340,d=Math.hypot(dx,dy)||1;if(y<330)A.line([[x,y],[x+dx/d*30,y+dy/d*30]],{w:1.8,smooth:false})}
  tower(384,482,136,true);tower(698,796,136,false);
  yield;
  // banners
  const banner=(x,y,w,h,c)=>{
    A.line([[x-w/2-12,y],[x+w/2+12,y]],{w:4,smooth:false});
    const b=spline([[x-w/2,y],[x+w/2,y],[x+w/2+7,y+h*0.45],[x+w/2-2,y+h],[x,y+h-30],[x-w/2-3,y+h+4],[x-w/2+6,y+h*0.5],[x-w/2,y]],4);
    A.wash(shift(b,9,9),'umber',{a:0.42,loose:0.01,bloom:0});A.reserve(b);A.wash(b,c,{a:0.78,loose:0.008,edge:1.1,bloom:1});
    for(const f of [-0.18,0.24])A.wash(ribbon(spline([[x+w*f,y+4],[x+w*f+8,y+h*0.5],[x+w*f-2,y+h-26]],6),w*0.14),'umber',{a:0.3,loose:0.02,bloom:0});
    A.line(b,{w:2.4});
    // a plain device: a ring and a point
    const cy=y+h*0.38;A.reserve(ellipse(x,cy,w*0.24,w*0.24).slice(0,-1),0.85);A.wash(ellipse(x,cy,w*0.24,w*0.24).slice(0,-1),'gold',{a:0.6,loose:0.004,bloom:0});A.line(ellipse(x,cy,w*0.24,w*0.24),{w:2});
    A.edges([[x,cy-w*0.18],[x+w*0.13,cy],[x,cy+w*0.18],[x-w*0.13,cy]],{w:1.8,over:1});
  };
  banner(433,246,46,128,'madder');banner(747,246,46,128,'madder');
  for(const [x,y,c] of [[384,82,'madder'],[796,82,'indigo']]){A.line([[x,y+4],[x+2,y-52]],{w:2.6,smooth:false});const f=spline([[x+2,y-52],[x+34,y-48],[x+58,y-36],[x+36,y-34],[x+2,y-30],[x+2,y-52]],4);A.wash(f,c,{a:0.75,loose:0.02,bloom:0});A.line(f,{w:1.8})}
  yield;
  // the ground: setts in perspective
  const ground=[[20,450],[975,446],[1000,560],[0,560]];
  A.wash(ground,'ochre',{a:0.28,loose:0.06,grad:[0,450,0,560,0.7,1.4]});
  A.wash([[696,452],[870,452],[975,520],[760,510]],'umber',{a:0.4,loose:0.06});
  A.wash([[20,490],[420,476],[360,560],[0,560]],'umber',{a:0.55,loose:0.1});A.wash([[620,500],[975,470],[1000,560],[560,560]],'indigo',{a:0.34,loose:0.1});
  A.lift(590,490,100,50,0.55);
  for(let y=462,row=0;y<552;y+=10+row*3.4,row++){const sz=18+row*9;for(let x=30+A.rnd(0,sz);x<960;x+=sz*A.rnd(1,1.5))if(A.r()<0.75)A.line(ellipse(x,y,sz*0.42,sz*0.17,{from:0.1,to:3.05,n:10}),{w:1+row*0.22,a:0.55})}
  A.line([[60,452],[300,448],[512,452]],{w:2.2,breaks:0.25});A.line([[668,452],[830,449],[960,454]],{w:2.2,breaks:0.25});
  yield;
  // the notice board, near at hand
  for(const x of [126,330]){const post=[[x-10,268],[x+10,268],[x+11,516],[x-11,516]];A.reserve(post);A.wash(post,'umber',{a:0.82,loose:0.01,bloom:0});A.edges(post,{w:2.4});A.line([[x-2,280],[x,400],[x-3,505]],{w:1,a:0.6,breaks:0.4})}
  A.wash([[100,516],[370,508],[420,530],[150,534]],'umber',{a:0.55,loose:0.08});
  const board=[[88,296],[366,286],[370,444],[92,454]];A.reserve(board);A.wash(board,'sienna',{a:0.62,loose:0.008});A.wash(board,'umber',{a:0.32,loose:0.02});A.edges(board,{w:3.4});
  for(const y of [340,394])A.line([[94,y+4],[366,y-5]],{w:1.4,a:0.6,breaks:0.3});
  A.hatch(board,{angle:-0.03,gap:8,len:40,w:0.8,a:0.45});
  const roof=[[74,300],[228,250],[386,290],[376,300],[228,268],[82,308]];A.reserve(roof);A.wash(roof,'madder',{a:0.66,loose:0.01});A.edges(roof,{w:2.6});A.hatch(roof,{angle:1.2,gap:6,len:16,w:1});
  const paper=(x,y,w,h,t,face)=>{
    const c=Math.cos(t),s=Math.sin(t),at=(px,py)=>[x+px*c-py*s,y+px*s+py*c],p=[at(-w/2,0),at(w/2,0),at(w/2,h-10),at(w/2-10,h),at(-w/2,h)];
    A.wash(shift(p,7,8),'umber',{a:0.55,loose:0.01,bloom:0});A.reserve(p);A.wash(p,'ochre',{a:0.14,loose:0.004,bloom:0,edge:1.3});A.edges(p,{w:1.5,over:2});
    A.edges([at(w/2,h-10),at(w/2-10,h-12),at(w/2-10,h)],{w:1.1,over:1,open:true});
    let top=12;
    if(face){
      const hood=spline([at(-w*0.27,h*0.62),at(-w*0.2,h*0.24),at(0,h*0.1),at(w*0.2,h*0.24),at(w*0.27,h*0.62),at(-w*0.27,h*0.62)],4);
      A.wash(hood,'umber',{a:0.55,loose:0.02,bloom:0});A.line(hood,{w:1.6});A.reserve(ellipse(...at(0,h*0.38),w*0.11,h*0.13).slice(0,-1),0.8);
      A.line(ellipse(...at(0,h*0.38),w*0.11,h*0.13),{w:1.2});for(const e of [-1,1])A.line([at(e*w*0.065,h*0.36),at(e*w*0.025,h*0.365)],{w:2.4});
      top=h*0.72;
    }
    for(let v=top;v<h-12;v+=9){let u=-w/2+8;while(u<w/2-10){const l=A.rnd(6,17);A.line([at(u,v),at(u+l*0.5,v+A.rnd(-1.6,1.6)),at(Math.min(w/2-8,u+l),v)],{w:1.3,a:0.6});u+=l+5}}
    A.fill(ellipse(...at(0,3),4.5,4.5).slice(0,-1),'110,30,26',1);A.line([at(2,6),at(7,11)],{w:2,a:0.4});
  };
  paper(150,314,76,104,-0.05,true);paper(236,308,70,72,0.045);paper(312,310,66,92,-0.035);paper(246,390,80,48,-0.07);
  yield;
  // the guard: helmet, mail, long cloak and spear, standing at ease
  const G=(x,y)=>[866+x,534+y];
  const g=pts=>pts.map(p=>G(...p));
  A.wash(g([[-40,0],[50,-6],[128,10],[36,18]]),'umber',{a:0.62,loose:0.06});
  const spear=g([[52,4],[46,-372]]);A.line(spear,{w:5.5,smooth:false});const tip=g([[46,-418],[55,-386],[46,-368],[37,-386]]);A.reserve(tip);A.wash(tip,'indigo',{a:0.45,loose:0,bloom:0});A.edges(tip,{w:2.4,over:2});
  const cloak=spline(g([[-20,-226],[-44,-196],[-52,-130],[-60,-70],[-66,-20],[-40,-12],[-22,-24],[2,-14],[30,-22],[36,-90],[34,-160],[26,-208],[10,-228],[-20,-226]]),5);
  const legs=g([[-30,-40],[-8,-40],[-10,0],[-28,0]]),legs2=g([[2,-40],[22,-40],[26,-2],[6,-2]]);
  for(const l of [legs,legs2]){A.reserve(l);A.wash(l,'umber',{a:0.85,loose:0.02,bloom:0});A.edges(l,{w:2})}
  A.reserve(cloak);A.wash(cloak,'indigo',{a:0.78,loose:0.008,layers:4});A.wash(cloak,'umber',{a:0.55,loose:0.02,grad:[G(-60,0)[0],0,G(36,0)[0],0,0.1,1.6],bloom:0});
  A.line(cloak,{w:3});
  for(const [a,b,c] of [[[-30,-200],[-40,-120],[-46,-30]],[[-8,-188],[-10,-100],[-18,-28]],[[18,-190],[22,-110],[14,-30]]])A.line(g([a,b,c]),{w:2,a:0.75});
  A.hatch(cloak,{angle:1.4,gap:5,len:30,w:1.2,dens:x=>(x-G(-20,0)[0])/40});
  const arm=spline(g([[14,-204],[40,-190],[54,-160],[46,-144],[32,-160],[12,-176]]),4);A.reserve(arm);A.wash(arm,'sienna',{a:0.62,loose:0.008,bloom:0});A.line(arm,{w:2.4});
  const hand=g([[42,-168],[56,-170],[60,-150],[46,-146]]);A.reserve(hand);A.wash(hand,'umber',{a:0.6,loose:0.01,bloom:0});A.edges(hand,{w:1.8});
  const head=ellipse(...G(-4,-246),17,21).slice(0,-1);A.reserve(head);A.wash(head,'umber',{a:0.72,loose:0.01,bloom:0});A.line(ellipse(...G(-4,-246),17,21),{w:2.4});
  const helm=spline(g([[-28,-250],[-24,-272],[-12,-284],[-4,-298],[5,-284],[18,-272],[21,-250],[-28,-250]]),4);A.reserve(helm);A.wash(helm,'indigo',{a:0.5,loose:0.004,bloom:0});A.line(helm,{w:2.8});A.lift(...G(-14,-270),5,9,0.9);A.line(g([[-4,-266],[-5,-236]]),{w:3});
  A.line(g([[-48,-120],[-6,-114],[34,-122]]),{w:5,color:'90,52,28'});
  A.splat(440,520,40,12,'68,42,24',0.45);
  yield;
  A.fade({cy:286,rx:505,ry:312,soft:0.16});
}

/* ---------- Discoveries: a door standing ajar by itself in a dark corridor, a strange country beyond ---------- */
function* door(A){
  const VX=500,VY=268;
  const P=(x,y,z)=>[VX+x/z,VY+y/z];   // x across, y down from the eye, z depth
  const W=470,T=-270,F=270;
  // the dark
  A.wash([[60,20],[500,0],[940,30],[985,280],[940,545],[500,558],[50,540],[15,280]],'indigo',{a:0.56,loose:0.1,bloom:2,layers:4});
  A.wash([[60,30],[940,40],[975,540],[30,545]],'umber',{a:0.34,loose:0.14,bloom:2});
  A.cloud(VX,VY,210,200,'indigo',0.55);
  yield;
  // floor flags, ceiling and the courses of both walls, all running to one point
  const zs=[0.86,1.05,1.3,1.62,2.05,2.6,3.4,4.6];
  for(const z of zs){const w=Math.max(0.5,2.6/z);
    A.line([P(-W,F,z),P(0,F,z),P(W,F,z)],{w,a:0.75,smooth:false,breaks:0.15});
    A.line([P(-W,T,z),P(W,T,z)],{w:w*0.7,a:0.5,smooth:false,breaks:0.4});
    for(const s of [-1,1])A.line([P(s*W,T,z),P(s*W,F,z)],{w,a:0.6,smooth:false,breaks:0.2});
  }
  for(const x of [-W,-280,-100,100,280,W])A.line([P(x,F,0.82),P(x,F,5)],{w:1.5,a:0.55,smooth:false,breaks:0.35});
  for(const s of [-1,1]){
    for(const y of [T,-160,-52,56,163,F])A.line([P(s*W,y,0.82),P(s*W,y,5)],{w:1.7,a:0.65,smooth:false,breaks:0.25,over:4});
    for(let r=0;r<5;r++)for(let z=r%2?1.0:1.18;z<4;z*=1.45){const y0=T+r*108;A.line([P(s*W,y0,z),P(s*W,y0+108,z)],{w:2/z+0.4,a:0.6,smooth:false})}
    const wall=[P(s*W,T,0.84),P(s*W,T,5),P(s*W,F,5),P(s*W,F,0.84)];
    for(let i=0;i<16;i++){const r=A.r()*5|0,z0=A.rnd(0.9,3),z1=z0*1.4,y0=T+r*108;A.wash([P(s*W,y0,z0),P(s*W,y0,z1),P(s*W,y0+108,z1),P(s*W,y0+108,z0)],i%3?'umber':'violet',{a:A.rnd(0.12,0.3),loose:0.02,bloom:0,cap:4})}
    for(let i=0;i<5;i++){const [x,y]=P(s*W,A.rnd(T,F),A.rnd(0.95,2.2));A.line([[x,y],[x+A.rnd(-12,12),y+A.rnd(8,20)],[x+A.rnd(-16,16),y+A.rnd(24,44)]],{w:1.3,a:0.7,jitter:2})}
    A.hatch(wall,{angle:s<0?1.05:-1.05,gap:9,len:44,w:1.3,a:0.62,dens:x=>0.15+Math.abs(x-VX)/520});
    yield;
  }
  A.hatch([P(-W,T,0.84),P(W,T,0.84),P(W,T,5),P(-W,T,5)],{angle:0.1,gap:7,len:56,w:1.3,a:0.65});
  A.hatch([[VX-100,VY-60],[VX+100,VY-60],[VX+100,VY+60],[VX-100,VY+60]],{angle:-0.8,gap:6,len:30,w:1,a:0.5,clip:false,dens:(x,y)=>1-Math.hypot(x-VX,y-VY)/120});
  yield;
  // the light spilling over the floor toward us
  const x0=418,x1=606,y0=92,y1=430;   // the doorway
  const spill=[[x0,y1],[x1,y1],[742,556],[196,556]];
  A.reserve(spill,0.72);
  A.wash(spill,'gold',{a:0.52,loose:0.03,grad:[0,y1,0,560,1.2,0.15],edge:0.6});
  A.wash([[x0+20,y1],[x1-30,y1],[560,556],[340,556]],'sienna',{a:0.26,loose:0.06,grad:[0,y1,0,560,1.2,0.1]});
  A.lift(505,452,88,30,0.85);
  for(const z of [1.05,1.3,1.62]){const y=P(0,F,z)[1];if(y>y1)A.line([[lerp(x0,196,(y-y1)/126)+8,y],[505,y-1],[lerp(x1,742,(y-y1)/126)-8,y]],{w:1.6,a:0.55,color:'120,66,24',breaks:0.3})}
  for(const x of [-100,100])A.line([P(x,F,1.62),P(x,F,0.88)],{w:1.4,a:0.5,color:'120,66,24',breaks:0.3});
  A.cloud(505,260,290,280,'gold',0.3);
  yield;
  // beyond the door: a gold sky, a great moon with a ring, arches of rock, a still sea
  const opening=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  A.reserve(opening);
  A.clip(opening,()=>{
    A.wash(rect(x0-20,y0-20,x1-x0+40,190),'teal',{a:0.62,loose:0.01,grad:[0,y0,0,y0+210,1.3,0],bloom:1});
    A.wash(rect(x0-20,y0+90,x1-x0+40,190),'gold',{a:0.6,loose:0.01,grad:[0,y0+90,0,300,0.2,1.2],bloom:1,edge:0});
    A.cloud(512,286,150,80,'sienna',0.5);A.lift(512,282,86,50,0.85);
    const mx=548,my=164,m=ellipse(mx,my,36,36).slice(0,-1);A.reserve(m,0.95);A.wash(m,'ochre',{a:0.2,loose:0.004,bloom:2,grad:[mx-30,my-30,mx+30,my+30,0,2]});A.line(ellipse(mx,my,36,36,{from:-0.5,to:2.6}),{w:1.8});
    A.line(ellipse(mx,my,64,13,{rot:-0.34,from:-0.35,to:3.5}),{w:2.6,color:'130,70,30'});A.line(ellipse(mx,my,54,9,{rot:-0.34,from:-0.2,to:3.3}),{w:1.2,color:'130,70,30',a:0.7});
    for(const [sx,sy] of [[446,128],[478,112],[588,108],[440,190]]){A.line([[sx-6,sy],[sx+6,sy]],{w:1.4,smooth:false});A.line([[sx,sy-7],[sx,sy+7]],{w:1.4,smooth:false})}
    // far islands afloat
    for(const [ix,iy,s] of [[470,214,1],[574,236,0.6]]){const is=spline([[ix-28*s,iy],[ix-8*s,iy-5*s],[ix+26*s,iy-1],[ix+10*s,iy+13*s],[ix+2,iy+30*s],[ix-8*s,iy+14*s],[ix-28*s,iy]],3);A.wash(is,'violet',{a:0.55,loose:0.02,bloom:0});A.line(is,{w:1.4});
      A.line([[ix-4*s,iy-5*s],[ix-4*s,iy-24*s]],{w:1.6*s});A.wash(ellipse(ix-4*s,iy-29*s,11*s,8*s).slice(0,-1),'moss',{a:0.6,loose:0.1,bloom:0})}
    // the rock arches, one behind another
    const arch=(cx,base,w,h,c,a,lw)=>{const o=spline([[cx-w,base],[cx-w*0.8,base-h*0.66],[cx-w*0.25,base-h],[cx+w*0.4,base-h*0.93],[cx+w*0.86,base-h*0.5],[cx+w,base]],4),i=spline([[cx+w*0.5,base],[cx+w*0.42,base-h*0.45],[cx+w*0.08,base-h*0.66],[cx-w*0.32,base-h*0.52],[cx-w*0.52,base]],4),p=[...o,...i];A.wash(p,c,{a,loose:0.02,bloom:0,edge:1});A.line(o,{w:lw});A.line(i,{w:lw*0.8})};
    arch(464,330,30,66,'violet',0.45,1.2);arch(566,348,52,112,'madder',0.55,2);
    const sea=rect(x0-10,330,x1-x0+20,y1-320);A.reserve(sea,0.65);A.wash(sea,'teal',{a:0.42,loose:0.008,grad:[0,330,0,y1,0.5,1.4]});A.lift(508,370,34,52,0.9);
    A.line([[x0,330],[505,329],[x1,331]],{w:1.6,smooth:false});
    for(let y=338;y<y1;y+=8){for(let k=0;k<3;k++){const x=A.rnd(x0,x1-30);A.line([[x,y],[x+A.rnd(12,34),y]],{w:1.1,a:0.55,smooth:false})}}
    // the near headland with one crooked tree
    const land=spline([[x0-8,y1],[x0-8,362],[440,356],[466,372],[486,398],[520,412],[548,y1]],4);A.reserve(land,0.6);A.wash(land,'moss',{a:0.66,loose:0.02});A.wash(land,'umber',{a:0.4,loose:0.03});A.line(land,{w:2.2});
    A.line(spline([[444,360],[450,326],[440,298],[452,272],[470,262]],4),{w:5});
    for(const [bx,by,br] of [[470,260,19],[488,272,13],[444,270,12]]){const b=ellipse(bx,by,br,br*0.6).slice(0,-1);A.wash(b,'madder',{a:0.7,loose:0.12,bloom:0});A.line(ellipse(bx,by,br,br*0.6,{from:0,to:3.6}),{w:1.6})}
    for(const [bx,by] of [[502,200],[520,212],[488,220]])A.line([[bx-9,by-3],[bx,by+2],[bx+9,by-4]],{w:1.5});
  });
  yield;
  // the frame stands alone, and the door swung toward us
  const post=(a,b,c,d)=>{const p=[a,b,c,d];A.reserve(p);A.wash(p,'umber',{a:0.82,loose:0.008,bloom:0});A.wash(p,'sienna',{a:0.45,loose:0.01,bloom:0});A.edges(p,{w:2.8,over:4});A.hatch(p,{angle:1.45,gap:5,len:40,w:1,a:0.6})};
  post([x0-34,y0],[x0,y0],[x0,y1+4],[x0-34,y1+4]);post([x1,y0],[x1+34,y0],[x1+34,y1+4],[x1,y1+4]);
  post([x0-46,y0-38],[x1+46,y0-38],[x1+40,y0],[x0-40,y0]);
  A.line([[x0,y0],[x0,y1]],{w:2,color:'212,152,48',smooth:false});A.line([[x1,y0],[x1,y1]],{w:5,color:'250,226,160',smooth:false});A.line([[x0,y0+2],[x1,y0+2]],{w:4,color:'250,226,160',smooth:false});
  // the leaf, hinged at the left, standing part open
  const Hx=x0,free=[352,y0-34],freeB=[356,y1+56],leaf=[[Hx,y0],free,freeB,[Hx,y1]];
  A.wash([[Hx,y1],freeB,[250,556],[330,556]],'indigo',{a:0.5,loose:0.05});
  const thick=[free,[free[0]-13,free[1]+6],[freeB[0]-13,freeB[1]-8],freeB];A.reserve(thick);A.wash(thick,'umber',{a:0.9,loose:0.004,bloom:0});A.edges(thick,{w:2});
  A.reserve(leaf);A.wash(leaf,'madder',{a:0.66,loose:0.006,layers:4});A.wash(leaf,'umber',{a:0.55,loose:0.01,grad:[free[0],0,Hx,0,0.2,1.3],bloom:1});
  const L=(u,v)=>mix(mix([Hx,y0],free,u),mix([Hx,y1],freeB,u),v);
  for(const [v0,v1] of [[0.07,0.42],[0.5,0.92]]){const p=[L(0.16,v0),L(0.84,v0),L(0.84,v1),L(0.16,v1)];A.edges(p,{w:2.4,over:3});A.edges([L(0.26,v0+0.035),L(0.74,v0+0.035),L(0.74,v1-0.035),L(0.26,v1-0.035)],{w:1.2,over:2,a:0.7});A.hatch([p[0],p[1],L(0.74,v0+0.035),L(0.26,v0+0.035)],{angle:-0.8,gap:4,len:14,w:1})}
  A.edges(leaf,{w:3,over:4});A.line([L(0.02,0.01),L(0.02,0.99)],{w:5,color:'250,220,150',a:0.85,smooth:false});A.line([L(0.99,0.02),L(0.99,0.98)],{w:2.4,color:'240,190,100',a:0.8,smooth:false});
  const [kx,ky]=L(0.82,0.47),knob=ellipse(kx,ky,8,9).slice(0,-1);A.reserve(knob);A.wash(knob,'gold',{a:0.7,loose:0,bloom:0});A.line(ellipse(kx,ky,8,9),{w:2.2});
  A.hatch(leaf,{angle:1.5,gap:8,len:54,w:0.9,a:0.4});
  A.line([[x0-50,y1+6],[x0,y1+4]],{w:3});A.line([[x1,y1+4],[x1+56,y1+7]],{w:3});
  for(const [x,y] of [[640,330],[668,288],[372,120],[650,190],[356,440]]){A.lift(x,y,7,7,0.9);A.cloud(x,y,11,11,'gold',0.55)}
  yield;
  A.fade({cy:280,rx:512,ry:306,soft:0.18});
}

/* ---------- Notes: a quill in its pot, a candle stub and a pressed flower ---------- */
function* desk(A){
  const lx=236,ly=196;
  A.wash([[60,120],[260,40],[560,90],[760,60],[970,190],[940,420],[60,430]],'umber',{a:0.34,loose:0.22,bloom:3,layers:4});
  A.wash([[500,110],[860,90],[975,260],[930,400],[640,330]],'indigo',{a:0.3,loose:0.24,bloom:2});
  A.cloud(lx,ly,210,190,'gold',0.45);A.lift(lx,ly,58,72,0.85);
  yield;
  const table=[[10,400],[990,384],[1000,520],[0,532]];
  A.wash(table,'sienna',{a:0.26,loose:0.05,grad:[lx,0,1000,0,0.5,1.4]});
  A.wash([[600,400],[990,386],[1000,520],[560,526]],'umber',{a:0.2,loose:0.2});
  A.lift(lx+40,432,200,40,0.5);
  A.line([[14,401],[500,392],[988,385]],{w:2.2,breaks:0.15,over:12});
  A.line([[30,472],[400,466],[800,457],[980,458]],{w:1.1,a:0.45,breaks:0.4,jitter:2});
  A.hatch(table,{angle:-0.02,gap:12,len:84,w:0.9,a:0.34,dens:x=>Math.abs(x-lx)/700});
  yield;
  // the candle stub in its dish
  const dish=ellipse(lx,420,112,31).slice(0,-1);
  A.wash(ellipse(lx+44,430,128,27).slice(0,-1),'umber',{a:0.5,loose:0.04});
  A.reserve(dish);A.wash(dish,'gold',{a:0.5,loose:0.008});A.wash(dish,'umber',{a:0.32,loose:0.02,grad:[lx-100,0,lx+110,0,0,1.6]});
  A.line(ellipse(lx,420,112,31),{w:3});A.line(ellipse(lx,416,86,21),{w:1.6});A.line(ellipse(lx,428,110,31,{from:0.15,to:3}),{w:2});
  A.line(ellipse(lx+122,414,26,17,{from:-2.5,to:2.7}),{w:6});
  const wax=spline([[lx-42,414],[lx-46,372],[lx-40,330],[lx-42,292],[lx-30,284],[lx,292],[lx+32,282],[lx+42,290],[lx+40,322],[lx+48,336],[lx+46,354],[lx+38,348],[lx+40,382],[lx+44,414],[lx,428],[lx-42,414]],4);
  A.reserve(wax);A.wash(wax,'ochre',{a:0.24,loose:0.004,bloom:0});A.wash(wax,'sienna',{a:0.36,loose:0.01,grad:[lx-40,0,lx+48,0,0,1.6],bloom:0});
  A.cloud(lx,300,44,34,'gold',0.5);A.line(wax,{w:2.6});A.line(ellipse(lx,290,40,8),{w:1.6,a:0.8});
  for(const [x,y0,y1] of [[lx-30,292,356],[lx+22,292,330]]){const d=spline([[x-6,y0],[x-5,y1-14],[x-8,y1],[x,y1+8],[x+7,y1],[x+4,y1-14],[x+6,y0]],3);A.reserve(d,0.6);A.wash(d,'ochre',{a:0.22,bloom:0});A.line(d,{w:1.8})}
  A.hatch(wax,{angle:1.46,gap:5,len:34,w:1,dens:x=>(x-lx-6)/36});
  A.line([[lx,292],[lx+2,268],[lx-2,258]],{w:3.4});
  const flame=spline([[lx-2,170],[lx+8,204],[lx+19,236],[lx+12,262],[lx-1,272],[lx-15,260],[lx-18,236],[lx-7,208],[lx-2,170]],3);
  A.cloud(lx,232,60,76,'gold',0.6);A.reserve(flame,0.9);A.wash(flame,'gold',{a:0.7,loose:0.015,edge:1.5,bloom:0});A.wash(ellipse(lx,252,9,18).slice(0,-1),'sienna',{a:0.45,loose:0.03,bloom:0});
  A.reserve(ellipse(lx-1,232,6,20).slice(0,-1),0.95);A.line(flame,{w:1.6,a:0.75,color:'140,70,24'});
  for(let i=0;i<9;i++){const a=-2.95+i*0.36;A.line([[lx+Math.cos(a)*48,228+Math.sin(a)*66],[lx+Math.cos(a)*(64+i%2*16),228+Math.sin(a)*(86+i%2*18)]],{w:1.3,a:0.4,color:'130,80,30'})}
  yield;
  // the inkpot
  const ix=520,pot=spline([[ix-36,290],[ix-36,314],[ix-74,334],[ix-80,378],[ix-68,426],[ix,438],[ix+68,426],[ix+80,378],[ix+74,334],[ix+36,314],[ix+36,290]],4);
  A.wash(ellipse(ix+60,436,128,24).slice(0,-1),'umber',{a:0.58,loose:0.05});
  A.reserve(pot);A.wash(pot,'indigo',{a:0.72,loose:0.004,layers:4,edge:1.3});A.wash(pot,'umber',{a:0.45,loose:0.01,grad:[ix-70,0,ix+80,0,0,1.5],bloom:0});
  A.lift(ix-46,368,12,40,0.95);A.lift(ix-30,330,10,8,0.9);A.lift(ix+56,398,6,18,0.6);
  A.line(pot,{w:3.2});
  A.hatch(pot,{angle:1.3,gap:5.5,len:34,w:1.2,dens:x=>(x-ix+6)/60});
  A.line(spline([[ix-62,358],[ix,372],[ix+62,358]],4),{w:1.4,a:0.6});
  const lip=ellipse(ix,290,44,12).slice(0,-1);A.reserve(lip);A.wash(lip,'indigo',{a:0.5,loose:0.006,bloom:0});A.wash(ellipse(ix,290,30,7).slice(0,-1),'umber',{a:0.95,loose:0.004,bloom:0,layers:5});
  A.line(ellipse(ix,290,44,12),{w:2.8});A.line(ellipse(ix,290,31,7),{w:2});A.line(ellipse(ix,297,44,12,{from:0.1,to:3.05}),{w:1.8});
  yield;
  // the quill: a long vane leaning away, its barbs drawn one by one
  const stem=spline([[ix+4,294],[ix+32,232],[ix+84,156],[ix+168,90],[ix+270,54]],5),n=stem.length;
  const wide=(t,side)=>t<0.16?0:Math.sin(Math.pow((t-0.16)/0.84,0.75)*Math.PI)*(side<0?66:46);
  const edge=side=>stem.map((p,i)=>{const a=stem[Math.max(0,i-1)],b=stem[Math.min(n-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=i/(n-1),w=wide(t,side)*(t>0.5&&t<0.56&&side<0?0.55:1);return [p[0]-(b[1]-a[1])/d*w*side,p[1]+(b[0]-a[0])/d*w*side]});
  const E=edge(-1),F=edge(1),vane=[...E,...F.slice().reverse()];
  A.reserve(vane,0.9);A.wash(vane,'ochre',{a:0.14,loose:0.012,bloom:0});A.wash([...stem,...F.slice().reverse()],'indigo',{a:0.34,loose:0.02,bloom:1});
  A.wash([...E.slice(Math.floor(n*0.6)),...F.slice(Math.floor(n*0.6)).reverse()],'sienna',{a:0.4,loose:0.03});
  for(let i=Math.floor(n*0.16);i<n-7;i+=2)for(const [e,a] of [[E,0.62],[F,0.8]]){const to=e[Math.min(n-1,i+6)];A.line([stem[i],mix(mix(stem[i],to,0.55),stem[Math.min(n-1,i+5)],0.18),to],{w:1.1,a,taper:0.5,jitter:0.4})}
  A.line(E.slice(Math.floor(n*0.16)),{w:1.4,a:0.75,breaks:0.35});A.line(F.slice(Math.floor(n*0.16)),{w:2,breaks:0.2});
  A.line(stem,{w:4.2,taper:0.06});A.line(shift(stem,-2.5,-1.5),{w:1,a:0.5,color:'250,240,215'});
  A.line([stem[n-1],[ix+296,34]],{w:1.6});
  yield;
  // a folded letter under the flower
  const note=[[642,372],[870,356],[922,452],[682,478]];
  A.wash(shift(note,10,11),'umber',{a:0.4,loose:0.01,bloom:0});A.reserve(note);A.wash(note,'ochre',{a:0.14,loose:0.004,bloom:0,edge:1.4});A.edges(note,{w:1.8,over:4});
  A.line([[756,364],[802,465]],{w:1,a:0.5});
  for(let k=0;k<7;k++){let x=664+k*7;const y=388+k*12;while(x<840+k*8){const l=A.rnd(9,24);A.line([[x,y-(x-660)*0.065],[x+l*0.5,y-(x-660)*0.065+A.rnd(-2,2)],[x+l,y-(x+l-660)*0.065]],{w:1.2,a:0.42});x+=l+7}}
  // a poppy pressed flat, with its shadow
  const petals=(dx,dy)=>[[-2.5,58],[-1.1,66],[0.25,60],[1.55,52],[2.75,62]].map(([a,r])=>{const c=[734+dx,398+dy],at=(u,v)=>[c[0]+Math.cos(a)*u-Math.sin(a)*v,c[1]+(Math.sin(a)*u+Math.cos(a)*v)*0.56];
    return spline([at(0,0),at(r*0.5,-r*0.46),at(r*0.95,-r*0.34),at(r*1.04,0),at(r*0.9,r*0.4),at(r*0.44,r*0.42),at(0,0)],4)});
  const stalk=spline([[734,398],[766,436],[816,452],[868,474],[910,482]],5);
  for(const p of petals(12,11))A.wash(p,'umber',{a:0.34,loose:0.05,edge:0.2});
  A.line(shift(stalk,8,9),{w:6,a:0.25});
  A.line(stalk,{w:4,color:'84,88,46'});
  for(const [x,y,a,l] of [[788,445,-0.55,66],[838,461,0.75,56],[868,474,-0.9,40]]){
    const tip=[x+Math.cos(a)*l,y+Math.sin(a)*l*0.8],m=mix([x,y],tip,0.5),leaf=spline([[x,y],[m[0]+Math.sin(a)*14,m[1]-Math.cos(a)*11],tip,[m[0]-Math.sin(a)*14,m[1]+Math.cos(a)*11],[x,y]],4);
    A.wash(leaf,'moss',{a:0.62,loose:0.05});A.line(leaf,{w:1.5});A.line([[x,y],m,tip],{w:1.1,a:0.8});
  }
  for(const p of petals(0,0)){A.reserve(p,0.7);A.wash(p,'madder',{a:0.6,loose:0.05,edge:1.4,bloom:1});A.line(p,{w:1.5,a:0.8,breaks:0.25});
    const tip=p[Math.floor(p.length/2)];for(const f of [-0.3,0,0.3]){const q=p[Math.floor(p.length*(0.5+f*0.4))];A.line([mix([734,398],tip,0.12),mix([734,398],q,0.5),mix([734,398],q,0.84)],{w:0.9,a:0.5})}}
  const eye=ellipse(734,398,17,10).slice(0,-1);A.wash(eye,'umber',{a:0.9,loose:0.08,layers:4});
  for(let i=0;i<18;i++){const a=i/18*6.283,d=18+A.r()*9,x=734+Math.cos(a)*d,y=398+Math.sin(a)*d*0.56;A.line([[734+Math.cos(a)*10,398+Math.sin(a)*6],[x,y]],{w:0.9,a:0.75});A.fill(ellipse(x,y,2.4,2.2).slice(0,-1),'40,20,16',0.9)}
  // drips and blots of ink
  A.fill(ragged(ellipse(402,474,22,9,{n:10}).slice(0,-1),A.r,0.3,3),'30,30,60',0.82);
  A.splat(424,478,52,24,'30,30,60',0.7,4);A.splat(660,490,36,9,'30,30,60',0.55,3);
  yield;
  A.fade({cy:276,rx:505,ry:312,soft:0.18});
}

/* ---------- Trade: a merchant's table by a window on the harbor: brass scales, coins, a rolled cloth and a chalk slate ---------- */
function* counter(A){
  const CHALK='240,234,214',BRASS='104,66,20';
  const metal=(p,o={})=>{A.reserve(p);A.wash(p,'gold',{a:0.66,loose:0.006,bloom:0,edge:1,...o});A.wash(p,'sienna',{a:0.34,loose:0.01,bloom:0})};
  // the room: dim plaster either side of the window
  A.wash([[55,90],[260,45],[640,35],[945,100],[972,350],[35,360]],'umber',{a:0.34,loose:0.18,bloom:3,layers:4});
  A.wash([[45,120],[250,80],[300,340],[40,345]],'indigo',{a:0.3,loose:0.22,bloom:2});
  A.wash([[800,80],[950,130],[968,345],[790,345]],'sienna',{a:0.3,loose:0.2,bloom:2});
  A.hatch([[50,90],[260,60],[280,330],[40,340]],{angle:-1.05,gap:11,len:58,w:1.1,a:0.3,dens:x=>1-(x-60)/260});
  A.hatch([[800,70],[960,130],[966,335],[810,340]],{angle:-1.05,gap:12,len:58,w:1.1,a:0.28,dens:x=>(x-800)/150});
  // the courses of the wall, showing where the plaster has worn thin
  for(const [x,y,w] of [[96,128,62],[140,154,78],[84,182,54],[176,210,60],[110,238,70],[826,132,58],[862,158,72],[818,214,64],[884,240,56],[838,296,70]]){
    A.line([[x,y],[x+w*0.5,y-1],[x+w,y+1]],{w:1.2,a:0.5,breaks:0.2});A.line([[x+w*0.42,y],[x+w*0.42+1,y+25]],{w:1,a:0.42});
  }
  yield;
  // the window: an arch of dressed stone, and through it the evening harbor
  const wx=535,wr=235,spring=205,sill=338;
  const arch=(r,n=26)=>[[wx-r,sill],...ellipse(wx,spring,r,r*0.74,{from:Math.PI,to:Math.PI*2,n}),[wx+r,sill]];
  const out=arch(wr+34),open=arch(wr);
  A.reserve(out);A.wash(out,'ochre',{a:0.36,loose:0.012,bloom:2,edge:1});A.wash(out,'umber',{a:0.2,loose:0.02,grad:[wx-270,0,wx+270,0,0.2,1.5],bloom:0});
  A.reserve(open);
  A.clip(open,()=>{
    A.wash(rect(wx-wr,20,wr*2,230),'indigo',{a:0.34,loose:0.02,grad:[0,30,0,235,1.5,0],bloom:2});
    A.cloud(wx+60,214,250,96,'gold',0.62);A.cloud(wx+86,222,120,50,'sienna',0.3);
    A.lift(wx+86,210,22,20,0.95);A.cloud(wx+86,210,34,32,'gold',0.75);
    for(const [x,y,w] of [[wx-110,96,80],[wx+60,122,110],[wx-20,152,60]]){A.cloud(x,y,w,13,'violet',0.3);A.line([[x-w*0.6,y+6],[x,y+3],[x+w*0.6,y+7]],{w:1,a:0.3})}
  });
  yield;
  A.clip(open,()=>{
    // the far shore with its towers
    const far=[[wx-wr,232],[wx-216,216],[wx-200,214],[wx-198,180],[wx-192,170],[wx-186,180],[wx-184,212],[wx-160,210],[wx-160,200],...ellipse(wx-138,200,22,22,{from:Math.PI,to:Math.PI*2,n:10}),[wx-116,212],[wx-98,210],[wx-98,188],[wx-90,188],[wx-90,212],[wx-70,214],[wx-68,204],[wx-44,204],[wx-42,220],[wx-10,224],[wx+20,232]];
    A.wash([...far,[wx+20,238],[wx-wr,240]],'violet',{a:0.5,loose:0.008,bloom:0});A.line(far,{w:1.2,a:0.65,smooth:false});
    for(const [x,y] of [[wx-192,188],[wx-138,204],[wx-56,210]])A.line([[x,y],[x,y+6]],{w:2.2,a:0.5});
    // the water
    const sea=rect(wx-wr,236,wr*2,sill-236);
    A.wash(sea,'teal',{a:0.46,loose:0.006,grad:[0,236,0,sill,0.75,1.4],bloom:1});
    A.lift(wx+86,270,26,46,0.62);A.cloud(wx+86,262,30,40,'gold',0.42);
    for(let i=0;i<70;i++){const x=A.rnd(wx-wr,wx+wr),y=A.rnd(240,sill-3),l=A.rnd(9,26)*(0.5+(y-236)/120);A.line([[x-l/2,y],[x,y-A.rnd(0,1.6)],[x+l/2,y]],{w:1.1,a:0.5,taper:0.5})}
    for(let i=0;i<9;i++){const y=242+i*9;A.line([[wx+86-A.rnd(6,26),y],[wx+86+A.rnd(6,26),y]],{w:2,color:'255,238,186',a:0.9,taper:0.5})}
  });
  yield;
  // boats at their moorings
  const boat=(x,y,k,sail)=>{
    const hull=spline([[x-44*k,y-9*k],[x-30*k,y+8*k],[x+24*k,y+9*k],[x+48*k,y-13*k],[x+20*k,y-6*k],[x-44*k,y-9*k]],3);
    A.reserve(hull);A.wash(hull,'umber',{a:0.85,loose:0.008,bloom:0});A.line(hull,{w:1.6});
    A.line([[x,y-7*k],[x+1,y-104*k]],{w:2.4*k+0.6});A.line([[x-30*k,y-82*k],[x+27*k,y-92*k]],{w:1.6});
    if(sail){const p=spline([[x+2,y-98*k],[x+22*k,y-66*k],[x+34*k,y-24*k],[x+3,y-20*k],[x+2,y-98*k]],3);A.reserve(p);A.wash(p,'madder',{a:0.5,loose:0.01,bloom:0,edge:1.1});A.line(p,{w:1.4,a:0.85});A.line([[x+3,y-62*k],[x+23*k,y-58*k]],{w:0.8,a:0.5})}
    else{const f=spline([[x-28*k,y-80*k],[x,y-80*k],[x+26*k,y-89*k],[x+22*k,y-82*k],[x,y-72*k],[x-24*k,y-74*k],[x-28*k,y-80*k]],3);A.reserve(f);A.wash(f,'ochre',{a:0.5,loose:0.01,bloom:0});A.line(f,{w:1.2})}
    A.line([[x+1,y-102*k],[x+46*k,y-13*k]],{w:0.7,a:0.55,smooth:false});A.line([[x+1,y-102*k],[x-42*k,y-10*k]],{w:0.7,a:0.55,smooth:false});
    for(let i=0;i<4;i++)A.line([[x-30*k+i*5,y+13*k+i*4],[x+28*k-i*7,y+13*k+i*4]],{w:1.2,a:0.45,taper:0.5});
  };
  boat(wx+168,282,0.95,false);boat(wx+22,252,0.6,true);boat(wx+128,248,0.4,false);
  // the quay and its posts
  const quay=[[wx-wr,292],[wx-120,288],[wx-108,sill],[wx-wr,sill]];
  A.reserve(quay);A.wash(quay,'sienna',{a:0.45,loose:0.02});A.line([quay[0],quay[1],quay[2]],{w:2,smooth:false});A.hatch(quay,{angle:-1.2,gap:6,len:22,w:1,a:0.5});
  for(const x of [wx-190,wx-148]){const p=rect(x,270,11,24);A.reserve(p);A.wash(p,'umber',{a:0.8,loose:0,bloom:0});A.edges(p,{w:1.5,over:2})}
  A.line([[wx-184,276],[wx-163,290],[wx-143,276]],{w:1.2});
  for(const [x,y,k] of [[wx-70,112,1],[wx-34,132,0.7],[wx+132,92,0.8]])A.line([[x-15*k,y],[x-7*k,y-6*k],[x,y+1],[x+7*k,y-7*k],[x+16*k,y-2*k]],{w:1.5,a:0.8,taper:0.45});
  yield;
  // the stonework
  A.line(open,{w:2.8,smooth:false});A.line(out,{w:2,smooth:false,a:0.8});
  for(let i=1;i<12;i++){const t=Math.PI+i*Math.PI/12;A.line([[wx+Math.cos(t)*wr,spring+Math.sin(t)*wr*0.74],[wx+Math.cos(t)*(wr+34),spring+Math.sin(t)*(wr+34)*0.74]],{w:1.4,a:0.75,smooth:false})}
  for(const s of [-1,1])for(const y of [236,286])A.line([[wx+s*wr,y],[wx+s*(wr+34),y-1]],{w:1.4,a:0.7,smooth:false});
  A.hatch([[wx+wr,spring],[wx+wr+34,spring],[wx+wr+34,sill],[wx+wr,sill]],{angle:-0.9,gap:5,len:20,w:1,a:0.55});
  yield;
  // the table, under the sill
  const top=[[18,338],[980,330],[1000,468],[0,478]],front=[[0,478],[1000,468],[996,516],[4,526]];
  A.reserve(top,0.96);A.reserve(front);
  A.wash(top,'sienna',{a:0.4,loose:0.025,grad:[600,0,0,0,0.55,1.4]});
  A.wash(front,'umber',{a:0.72,loose:0.02,edge:0.9});
  A.lift(520,372,230,34,0.5);A.cloud(520,374,240,42,'gold',0.24);
  for(const [a,b] of [[[18,339],[980,331]],[[0,478],[1000,468]]])A.line([a,mix(a,b,0.5),b],{w:3.2,over:10,jitter:1.2});
  A.line([[8,525],[500,520],[994,514]],{w:2,breaks:0.25,a:0.7});
  for(const y of [362,402,442])A.line([[24,y+5],[330,y],[700,y-4],[988,y-3]],{w:1.1,a:0.45,breaks:0.3,jitter:2});
  A.hatch(front,{angle:-1.25,gap:7,len:44,w:1.3,a:0.6});
  A.hatch(top,{angle:-0.03,gap:10,len:70,w:0.9,a:0.4,dens:x=>Math.abs(x-520)/520});
  const shadow=(pts,a=0.5)=>{A.wash(pts,'umber',{a,loose:0.07,edge:0.3,gran:0.3});A.hatch(pts,{angle:0.04,gap:5.5,len:30,w:1.1,a:0.45})};
  shadow([[330,418],[200,426],[150,448],[300,450],[380,434]],0.5);
  shadow([[180,428],[60,436],[40,456],[190,450]],0.4);
  shadow([[690,430],[900,372],[970,404],[760,478],[640,470]],0.45);
  yield;
  // the chalk slate, leaning, with a tally on it
  const S=(u,v)=>[104+u*162+(1-v)*32,276+v*172+u*(1-v)*4-u*v*14];
  const frame=[S(0,0),S(1,0),S(1,1),S(0,1)],face=[S(0.09,0.08),S(0.91,0.08),S(0.91,0.91),S(0.09,0.91)];
  A.reserve(frame);A.wash(frame,'ochre',{a:0.66,loose:0.006,bloom:0});A.wash(frame,'sienna',{a:0.35,loose:0.02,bloom:0});
  A.reserve(face);A.wash(face,'indigo',{a:0.8,loose:0.004,layers:4,bloom:1});A.wash(face,'umber',{a:0.62,loose:0.01,bloom:0});
  A.edges(frame,{w:2.6,over:4});A.edges(face,{w:1.6,over:2});
  const chalk=(pts,o={})=>A.line(pts,{w:2.3,color:CHALK,a:0.92,taper:0.25,jitter:0.8,echo:false,...o});
  chalk([S(0.2,0.2),S(0.34,0.17),S(0.44,0.21),S(0.58,0.18),S(0.78,0.2)],{w:2});
  for(const [v,n] of [[0.34,4],[0.52,3],[0.7,5]]){
    const o=S(0.22,v+0.04);chalk(ellipse(o[0],o[1],8,8,{n:14}),{w:1.8});
    for(let i=0;i<Math.min(n,4);i++)chalk([S(0.38+i*0.075,v-0.02),S(0.37+i*0.075,v+0.1)],{smooth:false});
    if(n>4)chalk([S(0.34,v+0.08),S(0.66,v)],{smooth:false});
  }
  chalk([S(0.7,0.8),S(0.84,0.79)]);chalk([S(0.7,0.85),S(0.84,0.84)],{w:1.6});
  const stick=ribbon([[272,454],[310,445]],11);A.reserve(stick);A.wash(stick,'ochre',{a:0.14,loose:0,bloom:0});A.line([...stick,stick[0]],{w:1.5,smooth:false});
  A.splat(292,460,22,10,'250,246,230',0.8,2);
  yield;
  // the brass scales
  const cx=392,hub=138,L=[cx-132,hub+20],R=[cx+132,hub-20];
  const base=ellipse(cx,420,78,18).slice(0,-1),plinth=spline([[cx-62,416],[cx-42,396],[cx-16,388],[cx+16,388],[cx+42,396],[cx+62,416],[cx-62,416]],3);
  metal(base);A.line(ellipse(cx,420,78,18),{w:2.6});A.line(ellipse(cx,424,78,18,{from:0.1,to:3.04}),{w:2});
  metal(plinth);A.line(plinth,{w:2.3});A.hatch(plinth,{angle:1.2,gap:4.5,len:18,w:1.1,dens:x=>(x-cx+10)/46});
  const post=[[cx-9,390],[cx-5,hub+4],[cx+5,hub+4],[cx+9,390]];
  metal(post);A.edges(post,{w:2.2,over:2,open:true});A.lift(cx-3,262,2.6,100,0.9);A.hatch(post,{angle:0.4,gap:4,len:9,w:0.9,dens:x=>(x-cx+1)/7});
  for(const [y,rx] of [[372,15],[300,11],[196,10]]){const k=ellipse(cx,y,rx,6).slice(0,-1);metal(k);A.line(ellipse(cx,y,rx,6),{w:1.8})}
  const finial=spline([[cx,hub-52],[cx+9,hub-30],[cx+5,hub-12],[cx-5,hub-12],[cx-9,hub-30],[cx,hub-52]],3);metal(finial);A.line(finial,{w:2});
  A.line([[cx,hub],[cx+9,hub+44]],{w:2.4});
  const beam=ribbon(spline([L,[cx-64,hub-1],[cx,hub-5],[cx+64,hub-21],R],4),t=>6+Math.sin(t*Math.PI)*9);
  metal(beam);A.line([...beam,beam[0]],{w:2,smooth:false});
  const boss=circle(cx,hub-3,13);metal(boss);A.line(ellipse(cx,hub-3,13,13),{w:2.4});A.fill(circle(cx,hub-3,4,10),INK,0.85);A.lift(cx-5,hub-8,3,3,0.95);
  const pan=([x,y],drop,load)=>{
    A.line(ellipse(x,y+5,5,6),{w:2});
    const py=y+drop;
    for(const dx of [-54,0,54]){const to=[x+dx,py+(dx?0:-13)];A.line([[x,y+10],to],{w:1.3,a:0.85,smooth:false});for(let t=0.12;t<0.96;t+=0.09){const q=mix([x,y+10],to,t);A.line(ellipse(q[0],q[1],2,3,{n:10}),{w:0.8,a:0.7})}}
    load(x,py);
    const bowl=spline([[x-58,py],[x-42,py+19],[x-16,py+28],[x+16,py+28],[x+42,py+19],[x+58,py]],4),dish=[...bowl,...ellipse(x,py,58,9,{from:0,to:Math.PI,n:20})];
    metal(dish);A.line(bowl,{w:2.6});A.line(ellipse(x,py,58,9,{from:-0.05,to:Math.PI+0.05}),{w:2.2});A.hatch(dish,{angle:-0.9,gap:4.5,len:18,w:1.1,dens:q=>(q-x+14)/58});
    A.lift(x-33,py+15,11,3,0.9);
  };
  pan(L,132,(x,y)=>{
    A.line(ellipse(x,y,58,9,{from:Math.PI,to:Math.PI*2}),{w:1.8});
    const heap=spline([[x-44,y+3],[x-28,y-15],[x-6,y-27],[x+16,y-22],[x+34,y-9],[x+46,y+3],[x-44,y+3]],3);
    A.reserve(heap);A.wash(heap,'madder',{a:0.6,loose:0.03,bloom:1});A.wash(heap,'sienna',{a:0.4,loose:0.03});A.line(heap,{w:1.7});
    for(let i=0;i<60;i++){const px=x+A.rnd(-34,34),py=y+A.rnd(-20,0);if(py>y-24+Math.abs(px-x)*0.5)A.fill(circle(px,py,A.rnd(0.8,1.8),6),'92,34,20',0.8)}
  });
  pan(R,148,(x,y)=>{
    A.line(ellipse(x,y,58,9,{from:Math.PI,to:Math.PI*2}),{w:1.8});
    for(const [dx,w,h] of [[-24,30,30],[9,24,23],[33,17,16]]){
      const body=[[x+dx-w/2,y+3],[x+dx-w*0.4,y-h],[x+dx+w*0.4,y-h],[x+dx+w/2,y+3]];
      A.reserve(body);A.wash(body,'umber',{a:0.7,loose:0.004,bloom:0});A.wash(body,'indigo',{a:0.34,loose:0.01,bloom:0});A.edges(body,{w:1.8,over:1});
      A.line(ellipse(x+dx,y-h-4,w*0.16,4),{w:2});A.lift(x+dx-w*0.22,y-h*0.55,2,h*0.3,0.85);
    }
  });
  yield;
  // the rolled cloth, one end loose over the table's edge
  const a0=[668,430],a1=[868,366],ang=Math.atan2(a1[1]-a0[1],a1[0]-a0[0]),nx=-Math.sin(ang),ny=Math.cos(ang),rad=38;
  const at=(t,o)=>[lerp(a0[0],a1[0],t)+nx*o,lerp(a0[1],a1[1],t)+ny*o];
  const flap=spline([at(0.2,20),at(0.62,22),[818,454],[834,496],[828,532],[790,521],[752,538],[728,506],[724,462],at(0.2,20)],4);
  A.wash(shift(flap,13,8),'umber',{a:0.45,loose:0.03,bloom:0});
  A.reserve(flap);A.wash(flap,'madder',{a:0.56,loose:0.008,bloom:1,edge:1.1});A.line(flap,{w:2.2});
  for(const [p,q,r] of [[[762,442],[784,478],[776,529]],[[794,436],[816,476],[810,525]]]){A.line([p,q,r],{w:1.6,a:0.7});A.wash([p,q,r,[r[0]-22,r[1]],[q[0]-24,q[1]]],'umber',{a:0.3,loose:0.02,bloom:0})}
  for(const d of [0,12])A.line([[725,488+d],[754,507+d],[792,494+d],[832,501+d]],{w:d?2:3.4,color:'190,130,34',a:0.95});
  for(let x=732;x<828;x+=8){const y=x<752?508+(x-728)*1.25:x<790?536-(x-752)*0.45:520+(x-790)*0.3;A.line([[x,y],[x+A.rnd(-2,2),y+A.rnd(7,13)]],{w:1.2,a:0.8})}
  const roll=[at(0,-rad),at(1,-rad),...ellipse(...a1,18,rad,{rot:ang,from:-Math.PI/2,to:Math.PI/2,n:16}),at(0,rad)];
  A.reserve(roll);A.wash(roll,'madder',{a:0.62,loose:0.005,bloom:1});A.wash([at(0,8),at(1,8),at(1,rad),at(0,rad)],'umber',{a:0.45,loose:0.015,bloom:0});
  A.lift((at(0.5,-19))[0],(at(0.5,-19))[1],62,9,0.45);
  for(const t of [0.3,0.38,0.76]){const s=[];for(let o=-rad;o<=rad;o+=8)s.push(at(t+Math.cos(o/rad*1.57)*0.05,o));A.line(s,{w:t===0.38?2.4:4.4,color:'196,136,36',a:0.95,taper:0.08})}
  A.line([at(0,-rad),at(0.5,-rad-1),at(1,-rad)],{w:2.6});A.line([at(0,rad),at(0.5,rad+1),at(1,rad)],{w:2.8});
  A.line(ellipse(...a1,18,rad,{rot:ang,from:-Math.PI/2,to:Math.PI/2}),{w:2.4});
  A.hatch(roll,{angle:ang+1.45,gap:5.5,len:26,w:1.1,dens:(x,y)=>((x-a0[0])*nx+(y-a0[1])*ny)/rad*1.3});
  const end=ellipse(...a0,20,rad,{rot:ang,n:30}).slice(0,-1);A.reserve(end);A.wash(end,'madder',{a:0.34,loose:0.006,bloom:0});A.wash(end,'ochre',{a:0.3,loose:0.01,bloom:0});A.line(ellipse(...a0,20,rad,{rot:ang}),{w:2.4});
  const coil=[];for(let i=0;i<=80;i++){const t=i/80,q=t*Math.PI*6,k=1-t*0.88,u=Math.cos(q)*18*k,v=Math.sin(q)*34*k;coil.push([a0[0]+u*Math.cos(ang)-v*Math.sin(ang),a0[1]+u*Math.sin(ang)+v*Math.cos(ang)])}
  A.line(coil,{w:1.7,a:0.85});
  yield;
  // a heap of coins, stacked and strewn
  const coin=(x,y,r=19,tone='gold')=>{
    const face=ellipse(x,y,r,r*0.46).slice(0,-1),side=[...ellipse(x,y,r,r*0.46,{from:0,to:Math.PI,n:14}),...ellipse(x,y+5,r,r*0.46,{from:Math.PI,to:0,n:14})];
    A.reserve(side);A.wash(side,'umber',{a:0.8,loose:0,bloom:0});A.reserve(face);A.wash(face,tone,{a:0.78,loose:0.004,bloom:0,edge:1.1});A.wash(face,'sienna',{a:0.2,loose:0.01,bloom:0});
    A.line(ellipse(x,y,r,r*0.46),{w:1.6,color:BRASS});A.line(ellipse(x,y+5,r,r*0.46,{from:0.05,to:3.09}),{w:1.5});
    A.line(ellipse(x,y,r*0.6,r*0.27),{w:0.9,color:BRASS,a:0.8});A.lift(x-r*0.36,y-r*0.16,r*0.28,r*0.11,0.85);
  };
  A.wash(ellipse(590,448,116,28).slice(0,-1),'umber',{a:0.55,loose:0.05});
  for(const [x,y,n] of [[534,430,8],[576,420,5]])for(let i=0;i<n;i++)coin(x+A.rnd(-2,2),y-i*7,19,i%4===3?'sienna':'gold');
  for(const [x,y,t] of [[610,424],[640,436,'sienna'],[598,438],[624,448],[568,444],[660,452],[594,456],[636,462,'sienna'],[546,456],[578,466],[612,442],[606,470]])coin(x+A.rnd(-3,3),y+A.rnd(-2,2),A.rnd(16,20),t);
  coin(690,470,17);coin(500,466,17,'sienna');coin(470,450,15);
  A.splat(280,498,40,12,'68,42,24',0.45);A.splat(930,500,40,14,'104,68,42',0.4,4);
  yield;
  A.fade({cy:276,rx:515,ry:312,soft:0.2});
}

/* ---------- Nature: a naturalist's finds laid out on moss: a pressed flower on its sheet, a lens, a feather and a shell ---------- */
function* specimens(A){
  const blob=(cx,cy,rx,ry,n=18,j=0.18)=>Array.from({length:n},(_,i)=>{const a=i/n*6.283,k=1+A.rnd(-j,j);return [cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k]});
  // the moss: deep greens pooled together, then tufted all over with little strokes
  A.wash(blob(500,310,470,235),'moss',{a:0.5,loose:0.16,bloom:3,layers:4});
  A.wash(blob(300,380,300,150),'umber',{a:0.34,loose:0.2,bloom:2});
  A.wash(blob(760,250,230,170),'moss',{a:0.48,loose:0.22,bloom:2});
  A.cloud(470,230,260,170,'gold',0.3);
  yield;
  for(let i=0;i<520;i++){
    const a=A.rnd(0,6.283),q=Math.sqrt(A.r()),x=500+Math.cos(a)*q*470,y=310+Math.sin(a)*q*230;
    for(let k=-1;k<=1;k++)A.line([[x+k*3,y],[x+k*6+A.rnd(-2,2),y-A.rnd(5,12)]],{w:1.1,a:0.42,color:'52,66,28',taper:0.45,echo:false});
    if(i%130===129)yield;
  }
  // small round leaves in the moss
  const leaflet=(x,y,a,l,color,al=0.6)=>{const c=Math.cos(a),s=Math.sin(a),p=spline([[x,y],[x+c*l*0.45-s*l*0.28,y+s*l*0.45+c*l*0.28],[x+c*l,y+s*l],[x+c*l*0.45+s*l*0.28,y+s*l*0.45-c*l*0.28],[x,y]],3);A.reserve(p,0.8);A.wash(p,color,{a:al,loose:0.02,bloom:0,edge:1.1});A.line(p,{w:1.2,a:0.8});A.line([[x,y],[x+c*l*0.8,y+s*l*0.8]],{w:0.8,a:0.6})};
  for(const [x,y,a,l] of [[110,330,-2.4,40],[132,352,-3,32],[850,170,-0.9,38],[880,196,0.1,30],[900,400,0.6,36],[180,460,2.3,30],[830,455,1.2,26],[245,150,-2,28]])leaflet(x,y,a,l,'moss');
  yield;
  // the sheet of paper, lying a little askew, with its shadow
  const paper=[[258,96],[668,70],[712,452],[292,486]];
  A.wash(shift(paper,16,18),'umber',{a:0.6,loose:0.02,edge:0.2,gran:0.3});
  A.reserve(paper);A.wash(paper,'ochre',{a:0.14,loose:0.006,edge:1.4,bloom:2,cap:6});
  A.line(paper,{w:2.4,closed:true,smooth:false,jitter:1.6});
  A.line([[282,118],[650,96],[688,430],[312,462],[282,118]],{w:0.9,a:0.45,smooth:false});
  yield;
  // the pressed flower: a curving stem, leaves flat to the paper, two blooms and a bud
  const stem=spline([[452,452],[466,392],[448,330],[470,262],[486,196],[476,152]],6);
  A.line(stem,{w:4.2,color:'86,92,40',a:0.95,taper:0.08});A.line(stem,{w:1.1,a:0.7});
  for(const [b,ctl,tip] of [[[462,388],[520,372],[566,330]],[[449,336],[396,318],[352,268]],[[463,282],[512,262],[540,214]]])A.line(spline([b,ctl,tip],6),{w:2.2,color:'86,92,40',a:0.9});
  for(const [x,y,a,l] of [[462,414,-2.6,74],[458,372,-0.5,66],[452,308,-2.9,56],[468,268,0.1,50],[512,370,0.3,44],[402,318,2.5,42]])leaflet(x,y,a,l,'sienna',0.55);
  yield;
  const bloom=(x,y,r,color,turn)=>{
    for(let i=0;i<6;i++){const a=turn+i*6.283/6,c=Math.cos(a),s=Math.sin(a),p=spline([[x,y],[x+c*r*0.6-s*r*0.42,y+s*r*0.6+c*r*0.42],[x+c*r*1.08-s*r*0.16,y+s*r*1.08+c*r*0.16],[x+c*r,y+s*r],[x+c*r*1.08+s*r*0.16,y+s*r*1.08-c*r*0.16],[x+c*r*0.6+s*r*0.42,y+s*r*0.6-c*r*0.42],[x,y]],3);
      A.reserve(p,0.85);A.wash(p,color,{a:0.46,loose:0.02,bloom:1,edge:1.3});A.line(p,{w:1.2,a:0.72});A.line([[x,y],[x+c*r*0.7,y+s*r*0.7]],{w:0.8,a:0.5})}
    const eye=circle(x,y,r*0.24,14);A.reserve(eye);A.wash(eye,'gold',{a:0.9,loose:0.02,bloom:0});A.line(ellipse(x,y,r*0.24,r*0.24),{w:1.4});
    for(let i=0;i<9;i++){const a=i*0.7,q=r*A.rnd(0.05,0.18);A.fill(circle(x+Math.cos(a)*q,y+Math.sin(a)*q,1.6,6),INK,0.8)}
  };
  bloom(478,150,56,'violet',0.3);yield;
  bloom(346,260,38,'indigo',0.9);yield;
  bloom(546,206,29,'violet',0.1);
  const bud=spline([[566,330],[592,318],[598,292],[576,300],[564,318],[566,330]],4);A.reserve(bud);A.wash(bud,'violet',{a:0.6,bloom:0});A.line(bud,{w:1.5});
  // the paper slips that hold the stem, and a pencilled label
  for(const [x,y,a] of [[462,418,-0.14],[458,240,0.22]]){const c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[x+u*c-v*s,y+u*s+v*c],p=[at(-30,-8),at(30,-8),at(30,8),at(-30,8)];A.reserve(p,0.92);A.wash(p,'ochre',{a:0.3,bloom:0,loose:0.004});A.line(p,{w:1.1,a:0.75,closed:true,smooth:false})}
  const label=[[530,398],[646,390],[651,434],[535,442]];A.reserve(label);A.wash(label,'ochre',{a:0.24,bloom:0});A.line(label,{w:1.4,closed:true,smooth:false});
  for(const [dy,w] of [[0,88],[13,62],[24,74]]){const pts=[];for(let u=0;u<=w;u+=7)pts.push([542+u,408+dy-u*0.07+A.rnd(-2.6,2.6)]);A.line(pts,{w:1,a:0.7,breaks:0.15})}
  yield;
  // a feather lying across the near corner
  const quill=spline([[128,462],[200,402],[280,330],[346,240],[378,164]],8);
  const vane=(side,w)=>quill.slice(8,-1).map((p,i,L)=>{const t=i/(L.length-1),q=quill[i+7],dx=p[0]-q[0],dy=p[1]-q[1],d=Math.hypot(dx,dy)||1,k=Math.sin(Math.min(1,t*0.92+0.08)*Math.PI)*w;return [p[0]-dy/d*k*side,p[1]+dx/d*k*side]});
  const vl=vane(1,34),vr=vane(-1,44),all=[...vl,quill[quill.length-1],...vr.slice().reverse()];
  A.wash(shift(all,10,14),'umber',{a:0.45,loose:0.02,edge:0.2});
  A.reserve(all);A.wash(all,'indigo',{a:0.32,loose:0.012,bloom:2});A.wash([...vr,...quill.slice(8).reverse()],'teal',{a:0.3,loose:0.02,bloom:1});
  for(const t of [0.3,0.52,0.74]){const i=Math.floor(t*(vl.length-1));A.wash([vl[i],quill[i+8],vr[i],vr[i+4]||vr[i],quill[i+12]||quill[i+8],vl[i+4]||vl[i]],'indigo',{a:0.4,loose:0.02,bloom:0})}
  for(const side of [vl,vr])for(let i=1;i<side.length-2;i+=1){const from=quill[i+6];A.line([from,[(from[0]+side[i+1][0])/2+2,(from[1]+side[i+1][1])/2+2],side[i+1]],{w:0.8,a:0.5,taper:0.3,echo:false})}
  A.line(vl,{w:1.5,breaks:0.14});A.line(vr,{w:1.8,breaks:0.12});A.line(quill,{w:3.4,taper:0.3});
  yield;
  // the shell, ribbed, by the near edge
  const sx=268,sy=464,fan=(a,r)=>[sx+Math.cos(a)*r*1.12,sy+Math.sin(a)*r];
  const rim=Array.from({length:25},(_,i)=>{const a=-2.75+i*(2.36/24);return fan(a,70+(i%3===1?6:i%3===2?3:-2))}),shell=[[sx-20,sy+6],...rim,[sx+20,sy+6]];
  A.wash(ellipse(sx+16,sy+6,82,16).slice(0,-1),'umber',{a:0.6,loose:0.04,edge:0.2});
  A.reserve(shell);A.wash(shell,'sienna',{a:0.28,loose:0.006,bloom:2,edge:1.3});
  for(const r of [30,48,62])A.line(Array.from({length:18},(_,i)=>fan(-2.7+i*2.26/17,r)),{w:1,a:0.45,breaks:0.2});
  for(let i=1;i<24;i+=3)A.line([[sx,sy],fan(-2.75+i*(2.36/24),40),rim[i]],{w:1.5,a:0.85});
  A.line(shell,{w:2.2,closed:true,smooth:false,jitter:0.8});
  A.hatch(shell,{angle:1.1,gap:5,len:18,w:0.9,dens:(x)=>(x-sx)/70});
  yield;
  // the lens: brass rim, clear glass over the sheet's corner, a turned wooden grip
  const lx=704,ly=306,R=112;
  A.wash(ellipse(lx+22,ly+26,R+8,R+2).slice(0,-1),'umber',{a:0.4,loose:0.02,edge:0.3});
  const glass=circle(lx,ly,R,56);
  A.reserve(glass,0.7);A.wash(glass,'indigo',{a:0.1,loose:0.004,bloom:1,edge:1.8});
  // what it shows: one leaf, much larger, with its veins
  A.clip(glass,()=>{
    const leaf=spline([[lx-92,ly+54],[lx-52,ly-40],[lx+30,ly-72],[lx+96,ly-62],[lx+62,ly+22],[lx-18,ly+66],[lx-92,ly+54]],5);
    A.reserve(leaf,0.9);A.wash(leaf,'moss',{a:0.56,loose:0.008,bloom:2,edge:1.2});A.wash(leaf,'gold',{a:0.2,loose:0.02,bloom:0});A.line(leaf,{w:2.4});
    A.line(spline([[lx-104,ly+66],[lx-30,ly+14],[lx+40,ly-34],[lx+94,ly-61]],5),{w:3});
    for(const [t,u,v] of [[-52,-10,-34],[-18,26,-46],[18,62,-44],[-56,-28,34],[-18,20,26],[18,56,0]]){const bx=lx+t,by=ly+14-(t+30)*0.66;A.line(spline([[bx,by],[(bx+lx+u)/2+4,(by+ly+v)/2-6],[lx+u,ly+v]],4),{w:1.3,a:0.8});}
  });
  A.line([...ellipse(lx,ly,R-16,R-16,{from:3.5,to:4.6,n:14})],{w:7,color:'255,250,235',a:0.85,taper:0.45,echo:false});
  A.lift(lx-58,ly-52,22,34,0.55);
  const hoop=(r)=>ellipse(lx,ly,r,r,{n:64});
  const outer=circle(lx,ly,R+17,60),ring=[...hoop(R+17),...hoop(R).reverse()];
  A.reserve(ring);A.wash(ring,'gold',{a:0.75,loose:0.002,bloom:0});A.wash(ring,'sienna',{a:0.38,loose:0.004,grad:[lx-R,ly-R,lx+R,ly+R,0,1.7],bloom:0});
  A.line(hoop(R+17),{w:3.2});A.line(hoop(R),{w:2.6});A.line(hoop(R+9),{w:0.9,a:0.6});
  const d=[Math.cos(0.72),Math.sin(0.72)],n=[-d[1],d[0]],h=(u,v)=>[lx+d[0]*u+n[0]*v,ly+d[1]*u+n[1]*v];
  const collar=[h(R+15,-13),h(R+40,-12),h(R+40,12),h(R+15,13)],grip=spline([h(R+40,-10),h(R+70,-17),h(R+118,-15),h(R+140,-19),h(R+156,0),h(R+140,19),h(R+118,15),h(R+70,17),h(R+40,10),h(R+40,-10)],4);
  A.wash(shift(grip,18,20),'umber',{a:0.45,loose:0.03,edge:0.2});
  A.reserve(collar);A.wash(collar,'gold',{a:0.8,bloom:0});A.edges(collar,{w:2.2,over:2});
  A.reserve(grip);A.wash(grip,'sienna',{a:0.6,bloom:1,edge:1});A.wash(grip,'umber',{a:0.45,bloom:0});A.line(grip,{w:2.8});
  A.hatch(grip,{angle:0.72,gap:5,len:26,w:1,dens:(x,y)=>((x-lx)*n[0]+(y-ly)*n[1])/18+0.3});
  A.line([h(R+48,-9),h(R+130,-11)],{w:2.2,color:'255,244,220',a:0.7,echo:false});
  yield;
  // fallen petals, and the brush's flecks
  for(const [x,y,a,l] of [[606,490,0.4,24],[648,470,2.6,19],[196,224,-1.2,22]])leaflet(x,y,a,l,'violet',0.55);
  A.splat(120,190,44,14,'68,82,40',0.45);A.splat(880,500,52,16,'104,68,42',0.4,4);
  yield;
  A.fade({cy:286,rx:505,ry:300,soft:0.18});
}

/* ---------- News: a tavern table by a shuttered window, with a folded broadsheet, a quill and two cups ---------- */
function* tidings(A){
  const lx=770,ly=170;
  A.wash([[50,80],[300,40],[700,55],[955,95],[970,350],[30,360]],'umber',{a:0.36,loose:0.18,bloom:3,layers:4});
  A.wash([[40,110],[420,80],[440,340],[35,350]],'indigo',{a:0.34,loose:0.22,bloom:2});
  A.cloud(lx,ly,230,200,'gold',0.5);A.lift(lx,ly,110,100,0.75);
  A.hatch([[40,90],[330,55],[350,340],[30,350]],{angle:-1.05,gap:11,len:60,w:1.1,a:0.3,dens:x=>1-(x-40)/320});
  yield;
  // the window: two shutters and the evening between them
  const pane=[[690,72],[852,76],[850,268],[692,266]];
  A.reserve(pane);A.wash(pane,'indigo',{a:0.3,loose:0.008,grad:[0,72,0,268,1.5,0.2]});A.cloud(772,226,90,44,'gold',0.6);
  A.line([[771,75],[772,267]],{w:2.2,smooth:false});A.line([[691,168],[851,171]],{w:2.2,smooth:false});A.edges(pane,{w:3,over:5});
  for(const x of [616,858]){const p=[[x,66],[x+66,72],[x+64,272],[x+2,268]];A.reserve(p);A.wash(p,'sienna',{a:0.55,loose:0.01,bloom:0});A.edges(p,{w:2.2,over:3});for(let k=1;k<4;k++)A.line([[x+k*16,72+k],[x+k*16+1,268+k]],{w:1.1,a:0.55})}
  yield;
  // the table
  const top=[[30,352],[975,340],[1000,474],[0,486]],front=[[0,486],[1000,474],[996,522],[4,534]];
  A.reserve(top,0.95);A.reserve(front);
  A.wash(top,'sienna',{a:0.4,loose:0.025,grad:[lx,0,0,0,0.55,1.4]});A.wash(front,'umber',{a:0.72,loose:0.02,edge:0.9});
  A.lift(560,398,260,44,0.45);A.cloud(600,398,260,52,'gold',0.2);
  for(const [a,b] of [[[30,353],[975,341]],[[0,486],[1000,474]]])A.line([a,mix(a,b,0.5),b],{w:3.2,over:10,jitter:1.2});
  for(const y of [384,426,458])A.line([[30,y+5],[330,y],[700,y-4],[985,y-3]],{w:1.1,a:0.45,breaks:0.3,jitter:2});
  A.hatch(front,{angle:-1.25,gap:7,len:44,w:1.3,a:0.6});
  A.hatch(top,{angle:-0.03,gap:11,len:76,w:0.9,a:0.32,dens:x=>Math.abs(x-600)/560});
  yield;
  // two cups of the house, one pushed back
  const cup=(x,y,k,tone)=>{
    A.wash(ellipse(x+40*k,y+4,66*k,13*k).slice(0,-1),'umber',{a:0.45,loose:0.04});
    const body=spline([[x-34*k,y-86*k],[x-30*k,y-8*k],[x-16*k,y+4],[x+16*k,y+4],[x+30*k,y-8*k],[x+34*k,y-86*k]],3),lip=ellipse(x,y-86*k,34*k,10*k).slice(0,-1);
    const ear=spline([[x-32*k,y-68*k],[x-58*k,y-60*k],[x-55*k,y-34*k],[x-30*k,y-24*k]],3);
    A.line(ear,{w:6*k});
    A.reserve(body);A.wash(body,tone,{a:0.62,loose:0.008,bloom:1,edge:1});A.wash([[x+8*k,y-82*k],[x+32*k,y-82*k],[x+28*k,y-8*k],[x+8*k,y]],'umber',{a:0.35,loose:0.02});
    A.line(body,{w:2.2});A.reserve(lip);A.wash(lip,'umber',{a:0.7,loose:0.004,bloom:0});A.line([...lip,lip[0]],{w:1.8});
    for(const v of [0.3,0.72])A.line([[x-31*k,y-86*k*v],[x,y-86*k*v+7*k],[x+31*k,y-86*k*v]],{w:1.5,a:0.7});
    A.line([[x-20*k,y-66*k],[x-18*k,y-34*k]],{w:3,color:'255,244,220',a:0.8,echo:false});
  };
  cup(142,420,1.15,'sienna');cup(892,392,0.82,'teal');
  yield;
  // the broadsheet, folded once: marks for lines of writing, never a letter
  const sheet_=[[286,366],[596,350],[668,450],[326,472]],flap=[[596,350],[722,356],[776,436],[668,450]];
  A.wash([[330,470],[680,452],[792,440],[700,482],[360,490]],'umber',{a:0.45,loose:0.05});
  for(const [p,c,a] of [[sheet_,'ochre',0.16],[flap,'sienna',0.26]]){A.reserve(p);A.wash(p,c,{a,loose:0.006,bloom:1});A.edges(p,{w:2.4,over:3})}
  A.line([[596,350],[634,399],[668,450]],{w:1.4,a:0.7});
  const on=(u,v)=>mix(mix(sheet_[0],sheet_[1],u),mix(sheet_[3],sheet_[2],u),v);
  A.line([on(0.1,0.14),on(0.62,0.14)],{w:5,a:0.7,smooth:false,taper:0.1});
  for(let r=0;r<7;r++)for(const [u0,u1] of [[0.08,0.47],[0.54,0.93]]){let u=u0;const v=0.3+r*0.095;while(u<u1-0.04){const l=A.rnd(0.03,0.09);A.line([on(u,v),on(Math.min(u1,u+l),v+A.rnd(-0.006,0.006))],{w:1.2,a:0.6,taper:0.3});u+=l+0.022}}
  yield;
  // the quill across its corner, and the ink pot
  const pot_=spline([[742,428],[734,404],[748,388],[786,388],[800,404],[792,428],[742,428]],4);
  A.wash(ellipse(794,430,54,11).slice(0,-1),'umber',{a:0.45,loose:0.04});
  A.reserve(pot_);A.wash(pot_,'indigo',{a:0.78,loose:0.006,bloom:0});A.line(pot_,{w:2.2});
  const neck=ellipse(767,388,17,6).slice(0,-1);A.reserve(neck);A.fill(neck,'30,24,44',0.95);A.line([...neck,neck[0]],{w:1.6});
  const stem=spline([[470,452],[556,424],[660,372],[730,292],[762,212]],8),n=stem.length;
  const E=stem.map(([x,y],i)=>{const t=i/(n-1),w=t<0.3?0:Math.sin((t-0.3)/0.7*Math.PI)*40;return [x-w*0.75,y-w*0.6]});
  const F=stem.map(([x,y],i)=>{const t=i/(n-1),w=t<0.3?0:Math.sin((t-0.3)/0.7*Math.PI)*30;return [x+w*0.75,y+w*0.6]});
  const vane=[...E,...F.slice().reverse()];
  A.reserve(vane,0.9);A.wash(vane,'violet',{a:0.34,loose:0.02,bloom:1});A.line(E,{w:1.6,a:0.85,breaks:0.2});A.line(F,{w:1.4,a:0.8,breaks:0.25});
  for(let i=Math.floor(n*0.34);i<n-5;i+=2)for(const [e,a] of [[E,0.6],[F,0.75]])A.line([stem[i],mix(stem[i],e[Math.min(n-1,i+4)],0.92)],{w:1,a,taper:0.5,jitter:0.4});
  A.line(stem,{w:2.6,taper:0.3});
  yield;
  A.splat(236,500,40,12,'68,48,40',0.4);A.splat(706,478,30,10,'40,30,70',0.55,3);
  A.fade({cy:290,rx:505,ry:300,soft:0.18});
}

/* ---------- Talks: two people in the light of a doorway, one showing the other the way ---------- */
function* parley(A){
  const lx=430,ly=262;
  A.wash([[40,60],[320,30],[720,40],[960,90],[970,400],[30,410]],'indigo',{a:0.5,loose:0.16,bloom:3,layers:4});
  A.wash([[620,60],[950,100],[960,330],[640,330]],'madder',{a:0.32,loose:0.2,grad:[0,60,0,330,0,1]});
  A.cloud(800,286,220,110,'gold',0.5);
  yield;
  // the street going off to the right: roofs and a dome far away
  const far=[[628,344],[628,262],[676,262],[676,236],[716,236],[716,276],[748,276],...spline([[748,262],[752,232],[786,206],[820,232],[824,262]],4),[824,286],[872,286],[872,250],[884,226],[896,250],[896,300],[968,300],[968,344]];
  A.wash(far,'violet',{a:0.42,loose:0.008,edge:0.8,bloom:0});A.line(far,{w:1.3,a:0.55,smooth:false});A.line([[786,206],[786,186]],{w:1.6,a:0.6});
  for(const [x,y] of [[650,290],[694,262],[694,300],[848,304],[884,268],[930,318]])A.fill(rect(x-3,y-7,6,11),'222,164,60',0.9);
  yield;
  // the house: a wall with a deep arch, lit from within
  const wall=[[60,46],[604,66],[612,430],[52,446]];
  A.reserve(wall);A.wash(wall,'sienna',{a:0.5,loose:0.008,bloom:1,edge:1});A.wash(wall,'umber',{a:0.4,loose:0.02,grad:[lx,0,60,0,0.1,1.4],bloom:0});
  A.edges(wall,{w:2.8,over:5});
  for(let r=0;r<7;r++){const y=104+r*48;for(let k=0;k<7;k++){const x=80+k*78+(r%2)*36;if(Math.abs(x-lx)>112||y<96)A.line([[x,y],[x+24,y+A.rnd(-2,2)],[x+50,y+1]],{w:1.1,a:0.38,breaks:0.4})}}
  A.hatch(wall,{angle:-1.05,gap:10,len:52,w:1.1,a:0.42,dens:x=>Math.abs(x-lx)/300-0.2});
  const ring=(r,top)=>[[lx-r,430],[lx-r,top+r*0.9],...spline([[lx-r,top+r*0.9],[lx-r*0.78,top+r*0.3],[lx,top],[lx+r*0.78,top+r*0.3],[lx+r,top+r*0.9]],5),[lx+r,430]];
  const outer=ring(114,112),inner=ring(88,142);
  A.reserve(outer);A.wash(outer,'ochre',{a:0.4,loose:0.006,bloom:0});A.line(outer,{w:2.4,smooth:false});
  for(let k=0;k<=10;k++){const a=Math.PI*k/10,c=[-Math.cos(a),-Math.sin(a)];A.line([[lx+c[0]*90,224+c[1]*80],[lx+c[0]*112,222+c[1]*108]],{w:1.4,a:0.7,smooth:false})}
  A.reserve(inner);A.wash(inner,'gold',{a:0.62,loose:0.005,edge:1.4,bloom:0});A.wash(inner,'sienna',{a:0.5,loose:0.01,grad:[0,142,0,430,1.4,0],bloom:0});A.line(inner,{w:2.8,smooth:false});
  A.lift(lx,ly+40,60,90,0.6);
  yield;
  // the ground, with the light lying across it
  const ground=[[0,432],[610,424],[1000,340],[1000,560],[0,560]];
  A.reserve(ground);A.wash(ground,'ochre',{a:0.4,loose:0.02,edge:0.5});A.wash([[0,440],[330,436],[170,560],[0,560]],'umber',{a:0.5,loose:0.08});A.wash([[600,440],[1000,350],[1000,560],[720,560]],'indigo',{a:0.4,loose:0.08});
  A.cloud(lx+50,470,190,56,'gold',0.4);A.line([[0,432],[300,428],[610,424],[1000,340]],{w:2.6,jitter:1.2});
  for(let k=0;k<26;k++){const x=A.rnd(30,960),y=A.rnd(456,545);A.line([[x-28,y],[x,y+3],[x+30,y]],{w:1.4,a:0.42})}
  yield;
  // the two of them, and the arm that shows where to go
  const robe=robes(A);
  robe(338,520,300,{tone:'indigo',mantle:'violet',a:0.88,lean:5,face:1,bag:true});
  yield;
  robe(556,528,316,{tone:'madder',mantle:'ochre',a:0.84,lean:-3,face:-1,rim:-1});
  const arm=spline([[566,330],[620,304],[684,284],[690,300],[640,336],[584,376],[566,330]],4),hand=spline([[684,286],[704,277],[736,268],[737,274],[712,285],[708,297],[690,300],[684,286]],3);
  A.reserve(arm,0.95);A.wash(arm,'madder',{a:0.82,loose:0.008,bloom:0,edge:1.1});A.wash(arm,'umber',{a:0.4,loose:0.02,bloom:0});A.line(arm,{w:2.6});A.hatch(arm,{angle:0.9,gap:5,len:18,w:1.1,a:0.5});
  A.reserve(hand);A.wash(hand,'sienna',{a:0.62,loose:0.006,bloom:0});A.line(hand,{w:2});
  yield;
  // a lamp by the door
  A.line([[566,132],[604,126],[606,150]],{w:2.6,smooth:false});A.lift(606,176,60,60,0.6);A.cloud(606,176,86,86,'gold',0.55);
  const glass=[[597,152],[615,152],[624,172],[616,196],[606,203],[596,196],[588,172]];A.reserve(glass);A.wash(glass,'gold',{a:0.6,loose:0.004,edge:1.6,bloom:0});A.edges(glass,{w:2.4,over:2});A.line([[606,152],[606,202]],{w:1.2,a:0.6});
  A.splat(150,508,44,13,'68,48,40',0.4);A.splat(866,500,36,11,'40,30,70',0.5,3);
  A.fade({cy:288,rx:505,ry:304,soft:0.18});
}

export const PLATES={you:kit,quests:quest,people:street,talks:parley,nature:specimens,reputation:gate,news:tidings,trade:counter,discoveries:door,notes:desk};

// the middle of each painting, for a page with nothing else on it: cut nearer square, it stands much taller in the same width
export const CUTS={you:[150,930],quests:[90,940],people:[170,890],talks:[70,900],nature:[80,930],reputation:[50,960],news:[60,940],trade:[40,960],discoveries:[140,860],notes:[80,920]};

// Paints one plate `px` pixels wide (or, `cut`, its middle alone, at the same scale). A generator; its value is the finished canvas.
export function* paintPlate(id,px,cut=false){
  const seed={you:11,quests:23,people:37,talks:43,nature:29,reputation:41,news:59,trade:47,discoveries:53,notes:67}[id]||5,A=sheet(PLATE_W,PLATE_H,px,seed);
  const [x0,x1]=cut&&CUTS[id]||[0,PLATE_W];
  if(x0>0)A.fade=()=>{};   // faded once it is cut
  yield;
  yield* PLATES[id](A);
  if(!(x0>0))return A.canvas;
  yield;
  const B=sheet(x1-x0,PLATE_H,(x1-x0)*A.k,seed+1);
  B.g.drawImage(A.canvas,x0*A.k,0,(x1-x0)*A.k,A.canvas.height,0,0,x1-x0,PLATE_H);
  B.fade({soft:0.15,pow:2.7,rag:0.26});
  return B.canvas;
}
