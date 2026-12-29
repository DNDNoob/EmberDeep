// What the bathhouse is made of (src/aritor/civic/bathhouse.js). Pure, like aritor-civic-kit.js: it draws on the brush it is handed.
//   BATH   furniture, taken with bathKit('dado','mosaic',..)
import {STAINED,PANES,paneRect} from '../aritor/sacred.js';
import {TAU} from '../lib/math.js';
const PI=Math.PI,MARBLE=[0.62,0.57,0.47],WHITE=[0.66,0.63,0.55],OAK=[0.20,0.11,0.05],DARK=[0.11,0.062,0.03],LINEN=[0.62,0.57,0.46],COPPER=[0.45,0.17,0.07],BRICK=[0.24,0.115,0.07],IRON=[0.035,0.033,0.032],SOOT=[0.03,0.025,0.022];
// glazes and tesserae
export const TILE={sea:[0.035,0.20,0.24],teal:[0.07,0.33,0.33],blue:[0.03,0.10,0.28],bone:[0.58,0.52,0.40],ochre:[0.52,0.31,0.07],clay:[0.42,0.14,0.06],night:[0.03,0.045,0.08],leaf:[0.11,0.22,0.09]};
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});
const T=n=>TILE[n]||n;
// one picture in little stones: f(u,v) -> the name of a color, u and v in meters from the middle
function*stones(B,L,D,s,f,put){
  const nx=Math.round(L/s),nz=Math.round(D/s),dx=L/nx,dz=D/nz;
  for(let j=0;j<nz;j++){let run=null;
    for(let i=0;i<=nx;i++){const c=i<nx?f(-L/2+(i+0.5)*dx,-D/2+(j+0.5)*dz,i,j,nx,nz):null,q=i<nx?(Math.imul(i*73856093^j*19349663,2654435761)>>>29):-1;   // eight shades of every color
      if(run&&(c!==run.c||q!==run.q)){B.m(15,T(run.c).map(v=>v*(0.80+run.q*0.055)),1,0.72);put(-L/2+run.i*dx,-L/2+i*dx,-D/2+j*dz,-D/2+(j+1)*dz);run=null}
      if(!run&&c)run={c,q,i}}
    if(j%6===5)yield}
}
const wave=(u,s)=>Math.sin(u*TAU/s);
// borders: a wave between two lines, n stones deep
const border=(i,j,nx,nz,a,b,line)=>{const e=Math.min(i,j,nx-1-i,nz-1-j);if(e===0||e===6)return line;if(e>6)return null;const t=(j===e||j===nz-1-e)?i:j;return e<=1+(Math.abs((t%8)-3.5)<1.6?3:Math.abs((t%8)-3.5)<2.7?2:0)?a:b};
const fish=(u,v,x,z,s,dir)=>{const a=(u-x)*dir/s,b=(v-z)/s,q=Math.abs(b);if(a>-0.5&&a<0.5&&q<0.22*Math.sqrt(Math.max(0,1-4*a*a*0.98)))return a>0.3&&q<0.05?'night':a>0.18&&a<0.24?'bone':q<0.07?'ochre':'clay';if(a<=-0.42&&a>-0.72&&q<(-a-0.40)*0.75)return 'clay';return null};
export const PICTURE={
  // a sun with waving rays in rings of waves
  sun(u,v,i,j,nx,nz){const b=border(i,j,nx,nz,'blue','bone','clay');if(b)return b;const r=Math.hypot(u,v),a=Math.atan2(v,u),R=Math.min(nx,nz)*0.08*0.5;if(r<R*0.26)return r<R*0.2?'ochre':'clay';if(r<R*0.60&&Math.cos(a*12+Math.sin(r*9)*0.6)>(r/R-0.26)*2.6)return 'ochre';if(r>R*0.68&&r<R*0.72||r>R*0.82&&r<R*0.85)return 'blue';if(r>=R*0.72&&r<=R*0.82)return Math.sin(a*30)>0?'teal':'bone';return 'bone'},
  // fish among waves
  sea(u,v,i,j,nx,nz){const b=border(i,j,nx,nz,'teal','bone','blue');if(b)return b;for(const [x,z,s,d] of [[-1.1,-0.55,0.95,1],[0.75,-0.75,0.8,-1],[0.15,0.35,1.05,1],[-1.35,0.75,0.7,-1],[1.45,0.55,0.75,1]]){const c=fish(u,v,x,z,s,d);if(c)return c}const w=v+wave(u,1.1)*0.06;return Math.abs(((w*2.4)%1+1)%1-0.5)<0.10&&wave(u+v*3,1.9)>-0.2?'teal':'bone'},
  // interlaced eight-pointed stars, as far as the floor goes
  stars(u,v,i,j,nx,nz){const b=border(i,j,nx,nz,'blue','bone','ochre');if(b)return b;const s=0.96,a=((u%s)+s*1.5)%s-s/2,c=((v%s)+s*1.5)%s-s/2,m=Math.max(Math.abs(a),Math.abs(c)),d=(Math.abs(a)+Math.abs(c))*0.7071,e=Math.min(m,d),g=Math.max(m,d);if(e<0.13)return 'ochre';if(e<0.25)return g<0.42&&e<0.21?'teal':'bone';if(e<0.32&&g<0.44)return 'blue';return 'bone'},
  // a running key round a plain field, small diamonds in it
  meander(u,v,i,j,nx,nz){const e=Math.min(i,j,nx-1-i,nz-1-j);if(e===0||e===8)return 'night';if(e<8){const t=(j===e||j===nz-1-e)?i:j,m=t%8,q=e-1;return q===0||q===6||m===0||q===4&&m>=2&&m<=6&&m!==7||m===2&&q>=2&&q<=4||q===2&&m>=2&&m<=5?q===0||q===6?'bone':'night':'bone'}const a=((i-(nx>>1))%8+12)%8-4,b=((j-(nz>>1))%8+12)%8-4,d=Math.abs(a)+Math.abs(b);return d<1?'ochre':d<2?'clay':'bone'},
  // two dolphins on a pale sea in a border of waves
  dolphins(u,v,i,j,nx,nz){const b=border(i,j,nx,nz,'blue','bone','clay');if(b)return b;const L=nx>nz,a=L?u:v,c=L?v:-u;for(const [x,z,d] of [[-0.72,0.10,1],[0.72,-0.10,-1]]){const s=0.95,p=(a-x)*d/s,q=(c-z)*d/s,t=(p+0.5),y=q+0.42*(p*p)-0.07,w=0.115*Math.sin(Math.min(1,Math.max(0,t*1.12+0.10))*Math.PI*0.95);if(t>0&&t<1&&Math.abs(y)<w)return y>w*0.35?'sea':t>0.84&&Math.abs(y+0.01)<0.03?'bone':'blue';if(t<=0.06&&t>-0.16&&Math.abs(Math.abs(y-0.02)-(0.06-t)*0.62)<0.05)return 'blue';if(t>0.42&&t<0.62&&y<-w&&y>-w-0.13*(0.62-t)/0.2)return 'blue'}
    const w=c+Math.sin(a*5)*0.05;return Math.abs(((w*2.2)%1+1)%1-0.5)<0.08&&Math.sin(a*3.1+Math.floor(w*2.2)*2)>-0.1?'teal':'bone'},
  // plain checks for wet feet
  checks(u,v,i,j,nx,nz){const e=Math.min(i,j,nx-1-i,nz-1-j);if(e<2)return 'blue';return (i>>1)+(j>>1)&1?'bone':'sea'},
};
const towel=(B,x,y,z,c=LINEN,w=0.34)=>{for(let i=0;i<4;i++)B.cloth(i===2?c.map((v,q)=>v*[0.6,0.9,0.9][q]):c,0.7).rod([[x-w/2,y+0.045+i*0.075,z],[x+w/2,y+0.045+i*0.075,z]],0.045,7)};
const flask=(B,x,y,z,c,s=1)=>B.paint(c).turned(x,y,z,[[0.035*s,0],[0.055*s,0.05*s],[0.05*s,0.11*s],[0.018*s,0.15*s],[0.02*s,0.19*s],[0.03*s,0.2*s]],10);
const legsOf=(B,L,D,h)=>{for(const a of [-1,1])for(const b of [-1,1])B.at(a*(L/2-0.08),0,b*(D/2-0.08),0.09,h,0.09)};
export const BATH={
  // a wall's glazed tiles to shoulder height: rows of color, a band of a pattern, a molded edge. L along the wall, hh high
  dado:P(4,0.06,0,function*(B,it){const L=it.L,H=it.hh??1.7,s=it.s??0.17,n=Math.max(1,Math.round(L/s)),w=L/n,m=Math.round(H/s),a=T(it.a||'teal'),b=T(it.b||'sea'),c=T(it.c||'bone'),g=0.006;
    B.paint([0.30,0.27,0.21],0.6).box(-L/2,0.18,-0.02,L/2,H,0,'nt');
    for(let j=1;j<m;j++){const y=j*H/m,h=H/m,band=m-1-j;
      for(let i=0;i<n;i++){const k=0.78+((i*7+j*13+(i*j)%5)%8)*0.055,x=-L/2+i*w;let q=band===0?b:band===3||band===1?c:band===2?((i&1)?T('ochre'):b):((i+j)&1?a:a.map(v=>v*0.86));
        B.paint(q.map(v=>v*k),0.68);B.k.quad([x+w-g,y+g,-0.028],[x+g,y+g,-0.028],[x+g,y+h-g,-0.028],[x+w-g,y+h-g,-0.028]);
        if(band===2){B.paint(i&1?T('night'):c,0.68);const X=x+w/2,Y=y+h/2,r=h*0.30;B.k.quad([X+r,Y,-0.031],[X,Y-r,-0.031],[X-r,Y,-0.031],[X,Y+r,-0.031])}}
      if(j%3===2)yield}
    B.m(2,WHITE,0,0.7).box(-L/2,H,-0.06,L/2,H+0.07,0)}),
  // a picture in the floor; t one of PICTURE
  mosaic:P(4,4,0,function*(B,it){yield*stones(B,it.L,it.D,it.s??0.08,PICTURE[it.t||'sun'],(a,b,c,d)=>B.k.quad([a,0.012,d],[b,0.012,d],[b,0.012,c],[a,0.012,c]))}),
  // a lion's mouth of bronze over a shell of marble, water running from it
  spout:P(1.0,0.5,1,(B,it)=>{B.m(2,MARBLE,0,0.7).box(-0.55,0,0.1,0.55,2.0,0.25);B.m(2,WHITE,0,0.72);B.k.tube(Array.from({length:13},(_,i)=>[Math.cos(i/12*PI)*0.48,1.55+Math.sin(i/12*PI)*0.48,0.08]),0.06,{seg:6});
    B.m(5,[0.42,0.27,0.10],0,0.7).ball(0,1.42,0.02,0.20,0.20,0.10,14,9);for(let i=0;i<11;i++){const a=i/11*TAU;B.ball(Math.cos(a)*0.20,1.42+Math.sin(a)*0.20,0.05,0.065,0.065,0.06,6,4)}B.ball(0,1.37,-0.09,0.09,0.075,0.07,10,6).ball(-0.075,1.49,-0.065,0.03).ball(0.075,1.49,-0.065,0.03);B.paint(SOOT).ball(0,1.335,-0.13,0.045,0.03,0.04,8,5);
    B.m(2,WHITE,0,0.72).turned(0,0,-0.05,[[0.18,0],[0.14,0.08],[0.09,0.2],[0.10,0.5],[0.34,0.70],[0.44,0.80],[0.42,0.83],[0.32,0.76]],20);B.m(9,[0.05,0.19,0.20]).k.disc(0,0.79,-0.05,0.38,18);
    B.m(9,[0.20,0.34,0.35]);B.k.tube([[0,1.34,-0.14],[0,1.27,-0.21],[0,1.05,-0.25],[0,0.79,-0.26]],t=>0.026-0.008*t,{seg:6,caps:false});B.paint([0.5,0.55,0.53]);for(let i=0;i<7;i++){const a=i/7*TAU;B.ball(Math.cos(a)*0.06,0.80,-0.26+Math.sin(a)*0.06,0.022,0.014,0.022,5,3)}}),
  // a warm slab of marble to lie on, low steps round it
  hotstone:P(3,3,0.5,(B,it)=>{const r=it.L/2,n=8,ring=(q)=>Array.from({length:n},(_,i)=>{const a=(i+0.5)/n*TAU;return [Math.cos(a)*q,Math.sin(a)*q]});
    for(const [q,y0,y1,c] of [[r*1.06,0,0.09,MARBLE],[r*0.93,0.09,0.40,WHITE.map(v=>v*0.85)],[r*1.0,0.40,0.47,WHITE]]){B.m(2,c,0,0.7);const p=ring(q);for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];B.k.quad([b[0],y0,b[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]])}B.k.poly(p.map(([x,z])=>[x,y1,z]),[0,1,0])}
    const p=ring(r*0.60);for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];B.paint(T(i&1?'teal':'ochre'),0.8);B.k.poly([[0,0.474,0],[a[0],0.474,a[1]],[b[0],0.474,b[1]]],[0,1,0])}B.paint(T('bone'),0.8);B.k.poly(ring(r*0.36).map(([x,z])=>[x,0.478,z]),[0,1,0]);B.paint(T('blue'),0.8);B.k.poly(ring(r*0.20).map(([x,z])=>[x,0.482,z]),[0,1,0]);towel(B,-r*0.5,0.47,r*0.5)}),
  // a bench of tiled masonry along a wall
  ledge:P(3,0.55,0.46,(B,it)=>{const L=it.L,n=Math.round(L/0.23),w=L/n;B.m(1,[0.36,0.31,0.23],0,0.6).box(-L/2,0,-0.22,L/2,0.40,0.28);for(let i=0;i<n;i++){B.paint(T(i&1?it.a||'teal':'bone').map(v=>v*(0.8+B.R()*0.3)),0.62);const x=-L/2+i*w;B.box(x+0.008,0.06,-0.232,x+w-0.008,0.36,-0.22,'n')}B.m(2,WHITE,0,0.72);B.k.box(-L/2,0.40,-0.29,L/2,0.46,0.28,{bevel:0.015})},[-0.72,0,0.72]),
  // a table for tired backs: a padded top, a roll for the head, a sheet half over it
  massage:P(0.85,2.0,0.78,(B,it)=>{B.wood(DARK);legsOf(B,0.8,1.95,0.62);B.at(0,0.24,0,0.7,0.06,1.8);B.wood(OAK).at(0,0.62,0,0.84,0.07,2.0);B.cloth(it.c||[0.30,0.12,0.06],0.75);B.k.box(-0.40,0.69,-0.97,0.40,0.78,0.97,{bevel:0.03});B.cloth(LINEN,0.75).box(-0.42,0.782,-0.95,0.42,0.79,0.35).box(-0.43,0.42,-0.95,-0.415,0.79,0.35).box(0.415,0.50,-0.95,0.43,0.79,0.35);B.rod([[-0.30,0.84,0.76],[0.30,0.84,0.76]],0.075,10)}),
  oils:P(1.4,0.5,0.95,(B,it)=>{B.wood(DARK);legsOf(B,it.L,0.45,0.80);B.wood(OAK).at(0,0.80,0,it.L,0.05,0.5).at(0,0.30,0,it.L-0.1,0.04,0.42);for(let i=0,x=-it.L/2+0.14;x<it.L/2-0.08;i++,x+=0.145)flask(B,x,0.85,(i%2-0.5)*0.18,[TILE.teal,[0.45,0.26,0.06],TILE.blue,[0.50,0.46,0.36],[0.30,0.06,0.05]][(i*3+2)%5],0.9+B.R()*0.6);towel(B,-it.L/4,0.34,0);towel(B,it.L/4,0.34,0,[0.42,0.28,0.18]);B.glow([1,0.55,0.12]).ball(it.L/2-0.12,0.93,-0.16,0.013,0.032,0.013,5,4)}),
  // open cupboards for clothes, one bather to a place, with pegs under
  niches:P(3,0.45,2,function*(B,it){const L=it.L,n=Math.round(L/0.62),w=L/n;B.wood(DARK);B.box(-L/2,0.95,0.17,L/2,2.05,0.21);for(const y of [0.95,1.46,2.0])B.box(-L/2,y,-0.2,L/2,y+0.05,0.2);for(let i=0;i<=n;i++)B.at(-L/2+i*w,0.95,0,0.045,1.1,0.4);B.wood(OAK).box(-L/2,0.40,-0.22,L/2,0.46,0.21);for(let i=0;i<=n;i+=2)B.at(-L/2+i*w,0,0.05,0.07,0.95,0.3);yield;
    const C=[[0.30,0.10,0.06],[0.07,0.11,0.17],[0.36,0.27,0.13],[0.13,0.16,0.08],[0.24,0.17,0.20],LINEN];
    for(let i=0;i<n;i++)for(const y of [1.0,1.51]){const x=-L/2+(i+0.5)*w,q=B.R();if(q<0.24)continue;const c=C[B.R()*6|0];if(q<0.75){for(let e=0;e<3;e++)B.cloth(e===1?C[B.R()*6|0]:c,0.6).box(x-0.2+B.R()*0.03,y+e*0.075,-0.14,x+0.2-B.R()*0.03,y+0.07+e*0.075,0.14);if(q<0.45)B.wood(OAK).box(x-0.16,y+0.23,-0.08,x+0.14,y+0.25,0.02)}else towel(B,x,y,0,LINEN,0.38)}
    for(let i=0;i<n;i++)if(B.R()<0.55){const x=-L/2+(i+0.5)*w;B.paint([0.13,0.07,0.035],0.6);for(const s of [-0.07,0.07])B.ball(x+s,0.035,-0.1,0.045,0.035,0.12,8,5)}},[-0.7,0,0.7]),
  towels:P(1.2,0.45,1.5,(B,it)=>{const L=it.L;B.wood(DARK);for(const a of [-1,1])B.at(a*(L/2-0.03),0,0,0.06,1.6,0.42);for(const y of [0.12,0.6,1.08]){B.wood(OAK).at(0,y,0,L,0.04,0.42);for(let x=-L/2+0.24;x<L/2-0.15;x+=0.38)if(B.R()<0.9)towel(B,x,y+0.04,0,B.R()<0.3?[0.46,0.32,0.20]:LINEN,0.32)}}),
  // the fire under the baths: a brick furnace with two mouths, a great copper above, pipes to the wall
  boiler:P(3.4,2,2.6,function*(B,it){B.m(1,BRICK,0,0.6).box(-1.7,0,-0.8,1.7,1.5,1.0);B.m(1,BRICK.map(v=>v*0.7),0,0.6);for(let y=0.22;y<1.5;y+=0.22)B.box(-1.715,y,-0.815,1.715,y+0.02,1.0,'nwe');yield;
    for(const x of [-0.8,0.8]){B.paint(SOOT,0.3).box(x-0.36,0.25,-0.83,x+0.36,0.85,-0.80);B.m(1,[0.33,0.17,0.10],0,0.6);B.k.tube(Array.from({length:11},(_,i)=>[x+Math.cos(i/10*PI)*0.42,0.80+Math.sin(i/10*PI)*0.2,-0.83]),0.07,{seg:5});B.box(x-0.5,0.16,-0.92,x+0.5,0.25,-0.8);
      B.glow([1,0.30,0.03]).ball(x,0.33,-0.80,0.30,0.09,0.06,10,5);B.glow([1,0.58,0.10]);for(let i=0;i<6;i++){const e=x-0.24+i*0.096;B.k.tube([[e,0.32,-0.85],[e+0.02,0.45+0.13*Math.abs(Math.sin(i*2.1+x)),-0.86]],t=>0.045*(1-t)+0.004,{seg:5})}}
    B.m(13,COPPER,0,0.7).turned(0,1.5,0.1,[[1.25,0],[1.38,0.18],[1.40,0.75],[1.20,1.15],[0.62,1.42],[0.24,1.5],[0.24,1.72],[0.001,1.74]],26);for(const y of [1.72,2.22]){B.m(13,COPPER.map(v=>v*0.55),0,0.7).ring(0,y,0.1,1.41,0.03,30,true);for(let i=0;i<30;i++){const a=i/30*TAU;B.ball(Math.cos(a)*1.42,y+0.07,0.1+Math.sin(a)*1.42,0.022,0.022,0.022,5,3)}}yield;
    B.m(13,COPPER.map(v=>v*0.8),0,0.7);for(const s of [-1,1])B.k.tube([[s*1.2,2.0,0.1],[s*1.62,2.0,0.1],[s*1.68,2.35,0.4],[s*1.68,2.4,1.05]],0.085,{seg:9});B.iron().rod([[1.05,1.55,-0.95],[1.4,0.1,-1.1]],0.018,5);}),
  woodpile:P(2.4,0.8,1.3,(B,it)=>{for(let j=0;j<6;j++)for(let i=0,n=Math.round(it.L/0.22)-(j&1);i<n;i++){const x=-it.L/2+0.12+(i+(j&1)*0.5)*0.22,r=0.085+B.R()*0.028;B.wood([0.16+B.R()*0.08,0.10+B.R()*0.04,0.05],0.6);B.k.tube([[x,0.10+j*0.185,-0.36],[x+0.02,0.10+j*0.185,0.36]],r,{seg:7});B.wood([0.42,0.28,0.14],0.7);B.ball(x,0.10+j*0.185,-0.362,r*0.86,r*0.86,0.008,8,4)}}),
  jars:P(1.6,0.6,1.1,(B,it)=>{for(let i=0,n=Math.round(it.L/0.5);i<n;i++){const s=0.8+B.R()*0.35,x=-it.L/2+0.27+i*0.5;B.paint([0.33,0.14,0.07].map(v=>v*(0.8+B.R()*0.4))).turned(x,0,(B.R()-0.5)*0.1,[[0.11*s,0],[0.23*s,0.35*s],[0.24*s,0.55*s],[0.11*s,0.85*s],[0.10*s,0.95*s],[0.14*s,1.0*s],[0.10*s,1.0*s]],14)}}),
  // sandals left at a pool's edge, a folded towel, a ladle and pail
  leavings:P(0.8,0.4,0,(B)=>{B.paint([0.13,0.07,0.035],0.6);for(const s of [-0.2,-0.06])B.ball(s,0.05,0.02*s,0.045,0.03,0.12,8,5);towel(B,0.22,0.035,0.04,LINEN,0.3)}),
  // a hanging lamp of pierced brass, lights in every hole
  pierced:P(0.8,0.8,0,(B,it)=>{const s=it.s??1;B.iron().rod([[0,0.4*s,0],[0,it.drop??2,0]],0.011,4);B.m(5,[0.42,0.27,0.10],0,0.8).turned(0,-0.36*s,0,[[0.001,0],[0.16*s,0.06*s],[0.31*s,0.22*s],[0.34*s,0.38*s],[0.26*s,0.58*s],[0.10*s,0.70*s],[0.03*s,0.80*s]],18);B.glow([1,0.52,0.14]);for(let j=0;j<4;j++){const y=[-0.24,-0.08,0.08,0.22][j]*s,r=[0.262,0.338,0.322,0.262][j]*s;for(let i=0;i<14;i++){const a=(i+(j&1)*0.5)/14*TAU;B.ball(Math.cos(a)*r,y,Math.sin(a)*r,0.022*s,0.027*s,0.022*s,5,3)}}}),
  // little round panes let into a dome: a ring of them at height, over the room's middle. rx, rz the dome's half widths, rise, base its spring
  stars:P(1,1,0,(B,it)=>{for(const [q,n,r] of [[0.36,6,0.17],[0.60,10,0.15],[0.82,14,0.12]])for(let i=0;i<n;i++){const a=(i+(n%4)*0.25)/n*TAU,x=Math.cos(a)*q*it.rx,z=Math.sin(a)*q*it.rz,y=it.base+Math.sqrt(1-q*q)*it.rise,c=[x/it.rx**2,(y-it.base)/it.rise**2,z/it.rz**2],l=Math.hypot(...c),N=c.map(v=>v/l),U=[N[1],-N[0],0],m=Math.hypot(...U)||1,u=U.map(v=>v/m),w=[N[1]*u[2]-N[2]*u[1],N[2]*u[0]-N[0]*u[2],N[0]*u[1]-N[1]*u[0]];
      const ring=(R,o)=>Array.from({length:12},(_,e)=>{const t=e/12*TAU;return [0,1,2].map(d=>[x,y,z][d]-N[d]*o+(u[d]*Math.cos(t)+w[d]*Math.sin(t))*R)});
      B.m(STAINED,[1,1,1],1.2,0.85);{const e=paneRect(PANES[it.t||'plain2']);B.k.poly(ring(r,0.05),N.map(v=>-v),{uv:Array.from({length:12},(_,t)=>[(e[0]+e[2])/2+(e[2]-e[0])*0.3*Math.cos(t/12*TAU),(e[1]+e[3])/2+(e[3]-e[1])*0.2*Math.sin(t/12*TAU)])})}B.m(1,[0.40,0.35,0.27],0,0.6);B.k.tube([...ring(r,0.05),ring(r,0.05)[0]],0.03,{seg:5,caps:false})}}),
};
export const bathKit=(...n)=>Object.fromEntries(n.map(q=>[q,BATH[q]]));
