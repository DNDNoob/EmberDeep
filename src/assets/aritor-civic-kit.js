// Furniture and outside pieces shared by the civic buildings (src/aritor/civic/). Pure: every draw works only on the brush `B` and the helpers
// `H` it is handed (furnitureHelpers in aritor-civic.js), so a descriptor may import this without pulling a renderer into the plan.
//   furniture:{...kit('lowtable','screen')}            KIT[name]={size:[w,d,h],seats?,draw(B,it,H)}
//   {k:'thing',t:<name of aritor-housewares>,y,s}      any small thing or wall hanging, at a height
//   plaque(X,x,y,z,device)  hip(X,..)  upturned(X,..)  cone(X,..)  awning(X,..)  vine(X,..)     for exterior(X,lod)
const TAU=Math.PI*2;
const OAK=[0.20,0.11,0.05],DARK=[0.11,0.062,0.03],PINE=[0.33,0.21,0.10],CREAM=[0.62,0.54,0.39],LINEN=[0.55,0.50,0.40],JUTE=[0.29,0.215,0.115],GRAIN=[0.55,0.36,0.09],
  LACQUER=[0.20,0.022,0.016],LEAF=[0.05,0.11,0.025],STONE=[0.34,0.30,0.23],COPPER=[0.45,0.17,0.07],SILVER=[0.50,0.53,0.56],GOLD=[0.62,0.50,0.20],PAPER=[0.70,0.62,0.45];
const P=(w,d,h,draw,seats)=>({size:[w,d,h],draw,seats});
const sack=(B,x,y,z,s=1)=>{B.cloth(JUTE.map(v=>v*(0.8+B.R()*0.4))).turned(x,y,z,[[0.001,0],[0.2*s,0.04],[0.25*s,0.2*s],[0.2*s,0.42*s],[0.07*s,0.5*s],[0.1*s,0.57*s],[0.001,0.56*s]],9)};
const heap=(B,x,y,z,rx,h,rz,c)=>{B.cloth(c).ball(x,y,z,rx,h,rz,12,6)};
const coins=(B,x,y,z,c,n=5)=>{B.m(13,c);for(let i=0;i<n;i++){const a=i*2.4,r=0.035*Math.sqrt(i);B.cyl(x+Math.cos(a)*r,y,z+Math.sin(a)*r,0.028,0.028,0.015+B.R()*0.07,7)}};

export const KIT={
  thing:P(0.5,0.3,0,(B,it,H)=>H.thing(B,it.t,B.R,0,0,0,it.s??1)),
  // ---- halls of work and learning
  bookcase:P(1.8,0.45,2.4,(B,it,H)=>{const L=it.L;B.wood(DARK);for(const a of [-1,1])B.at(a*(L/2-0.04),0,0,0.08,2.4,0.42);B.at(0,0,0.19,L,2.4,0.04).at(0,2.36,0,L+0.1,0.1,0.5);
    for(let y=0.1;y<2.1;y+=0.45){B.wood(OAK).at(0,y,0,L-0.1,0.045,0.4);for(let x=-L/2+0.14;x<L/2-0.14;){const w=0.045+B.R()*0.05,h=0.2+B.R()*0.16;B.paint([[0.16,0.03,0.02],[0.03,0.07,0.05],[0.03,0.04,0.11],[0.22,0.14,0.05],[0.35,0.28,0.16]][B.R()*5|0]);B.box(x,y+0.045,-0.14,x+w-0.008,y+0.045+h,0.12);x+=w+(B.R()<0.07?0.15:0)}}}),
  lectern:P(0.7,0.55,1.15,(B,it,H)=>{B.wood(DARK).at(0,0,0,0.5,0.07,0.45).at(0,0,0,0.12,1.05,0.12);B.wood(OAK).at(0,1.05,0,0.62,0.06,0.44);H.thing(B,'openbook',B.R,0,1.11,0)}),
  blackboard:P(2.6,0.1,0,(B,it,H)=>{B.wood(OAK).box(-1.35,0.9,-0.04,1.35,2.45,0);B.paint([0.012,0.02,0.018]).box(-1.25,1,-0.055,1.25,2.35,-0.04);
    B.paint([0.62,0.62,0.55]);for(const r of [0.16,0.34,0.55]){for(let i=0;i<24;i++){const a=i/24*TAU,b=(i+1)/24*TAU;B.rod([[Math.cos(a)*r-0.35,1.68+Math.sin(a)*r,-0.062],[Math.cos(b)*r-0.35,1.68+Math.sin(b)*r,-0.062]],0.005,3)}}
    B.ball(-0.35,1.68,-0.06,0.07,0.07,0.01,8,5).ball(-0.01,1.68,-0.06,0.035,0.035,0.01,6,4).ball(-0.62,2.02,-0.06,0.045,0.045,0.01,6,4);for(let i=0;i<6;i++)B.box(0.4,2.1-i*0.17,-0.06,0.75+B.R()*0.4,2.125-i*0.17,-0.055)}),
  gadoscope:P(1.1,1.1,1.6,(B)=>{B.wood(DARK);for(let i=0;i<3;i++){const a=i*TAU/3+0.5;B.rod([[Math.cos(a)*0.5,0,Math.sin(a)*0.5],[0,1.15,0]],0.035,6)}
    B.gold().ball(0,1.18,0,0.08,0.08,0.08,8,6);B.rod([[0,1.02,0.42],[0,1.62,-0.45]],0.1,12);for(const [y,z,r] of [[1.02,0.42,0.075],[1.34,-0.04,0.125],[1.62,-0.45,0.14]])B.ball(0,y,z,r,r,0.04,12,6);
    B.iron().ring(0,1.18,0,0.3,0.015,24,true)}),
  armillary:P(1.2,1.2,1.8,(B)=>{B.m(2,STONE).turned(0,0,0,[[0.4,0],[0.34,0.1],[0.12,0.2],[0.1,0.8],[0.22,0.9],[0.001,0.92]],12);B.gold().ball(0,1.4,0,0.12,0.12,0.12,12,8);
    B.ring(0,1.4,0,0.46,0.016,30,true);B.ring(0,1.4,0,0.46,0.016,30);B.k.push({y:1.4,yaw:1.57});B.ring(0,0,0,0.46,0.016,30);B.k.pop();B.paint([0.30,0.05,0.03]).ball(0.4,1.4,0.22,0.06,0.06,0.06,8,6);B.m(13,SILVER).ball(-0.25,1.73,-0.2,0.04,0.04,0.04,8,6)}),
  chandelier:P(1.2,1.2,0,(B,it,H)=>{const y=it.y;B.iron().rod([[0,0,0],[0,(it.drop??1),0]],0.012,4).ring(0,0,0,0.55,0.025,28,true);for(let i=0;i<8;i++){const a=i/8*TAU;H.thing(B,'candle',B.R,Math.cos(a)*0.55,0.02,Math.sin(a)*0.55,1)}}),
  plinth:P(0.7,0.7,1.1,(B,it)=>{B.m(2,STONE).at(0,0,0,0.6,0.08,0.6).at(0,0.08,0,0.44,0.82,0.44).at(0,0.9,0,0.58,0.08,0.58);const t=it.t||'sword';
    if(t==='sword'){B.m(13,SILVER).box(-0.025,1.14,-0.012,0.025,1.95,0.012);B.gold().box(-0.17,1.12,-0.03,0.17,1.16,0.03).rod([[0,0.98,0],[0,1.12,0]],0.025,6)}
    else if(t==='helm'){B.gold().turned(0,0.98,0,[[0.17,0],[0.19,0.14],[0.14,0.27],[0.001,0.33]],14);B.paint([0.22,0.02,0.02]).at(0,1.28,0,0.04,0.12,0.28)}
    else if(t==='vessel'){B.gold().turned(0,0.98,0,[[0.11,0],[0.04,0.08],[0.19,0.28],[0.17,0.42],[0.07,0.52],[0.1,0.6]],16)}
    else{B.m(13,SILVER).ball(0,1.3,0,0.26,0.3,0.05,16,8);B.gold().ball(0,1.3,-0.055,0.09,0.09,0.02,10,6).ring(0,1.3,-0.05,0.2,0.012,20);B.wood(DARK).at(0,0.98,0.05,0.2,0.06,0.1)}}),
  anvil:P(0.8,0.5,0.85,(B)=>{B.wood(DARK).cyl(0,0,0,0.24,0.22,0.55,10);B.iron().at(0,0.55,0,0.24,0.12,0.18).at(0,0.67,0,0.55,0.14,0.22);B.rod([[0.26,0.74,0],[0.48,0.76,0]],0.045,7);B.wood(PINE).rod([[-0.2,0.83,0.05],[0.12,0.83,-0.08]],0.016,5);B.iron().at(-0.2,0.81,0.05,0.07,0.07,0.14)}),
  toolwall:P(2,0.1,0,(B)=>{B.wood(OAK).box(-1,1.0,-0.035,1,2.1,0);for(let i=0;i<8;i++){const x=-0.85+i*0.24,h=0.4+B.R()*0.35;B.iron().rod([[x,1.9,-0.06],[x,1.9-h,-0.06]],0.014,5);if(i%3===0)B.box(x-0.07,1.9-h-0.08,-0.09,x+0.07,1.9-h,-0.04);else if(i%3===1)B.ring(x,1.9-h-0.05,-0.06,0.05,0.012,10);else B.rod([[x,1.9-h,-0.06],[x+0.08,1.9-h-0.16,-0.06]],0.012,4)}}),
  roundtable:P(2.6,2.6,0.8,(B,it,H)=>{const r=it.L/2;B.wood(OAK).cyl(0,0.72,0,r,r,0.08,28);B.wood(DARK).cyl(0,0,0,0.5,0.34,0.72,12);B.gold().ring(0,0.805,0,r*0.82,0.012,32,true).ring(0,0.805,0,0.22,0.016,20,true);for(let i=0;i<6;i++){const a=i/6*TAU+0.3;H.thing(B,['scrolls','mug','inkwell','openbook'][i%4],B.R,Math.cos(a)*r*0.66,0.8,Math.sin(a)*r*0.66)}}),
  balance:P(1.8,0.8,1.6,(B)=>{B.wood(DARK).at(0,0,0,0.7,0.1,0.6);B.rod([[0,0,0],[0,2,0]],0.055,8);B.iron().rod([[-0.85,1.85,0],[0.85,1.95,0]],0.03,6);B.gold().ball(0,1.9,0,0.07,0.07,0.07,8,6);
    for(const [x,y] of [[-0.82,0.55],[0.82,0.72]]){const t=x<0?1.85:1.95;B.iron();for(const [dx,dz] of [[-0.25,0],[0.13,0.22],[0.13,-0.22]])B.rod([[x,t,0],[x+dx,y,dz]],0.007,3);B.m(13,[0.35,0.22,0.08]).cyl(x,y-0.04,0,0.3,0.32,0.05,16)}sack(B,-0.82,0.56,0,0.7);B.iron().cyl(0.82,0.73,0,0.1,0.09,0.16,8)}),
  weights:P(0.9,0.4,0.4,(B)=>{B.wood(OAK).at(0,0,0,0.9,0.08,0.4);B.iron();for(let i=0;i<5;i++){const r=0.11-i*0.016,x=-0.33+i*0.17;B.cyl(x,0.08,0,r,r*0.9,r*1.6,9);B.ring(x,0.08+r*1.9,0,r*0.4,0.008,8)}}),
  // ---- grain and goods
  bin:P(2.2,1.6,1.3,(B,it)=>{const L=it.L,D=it.D;B.wood(OAK);for(const z of [-D/2+0.03,D/2-0.03])B.at(0,0,z,L,1.1,0.06);for(const x of [-L/2+0.03,L/2-0.03])B.at(x,0,0,0.06,1.1,D);B.wood(DARK);for(const a of [-1,0,1])for(const b of [-1,1])B.at(a*(L/2-0.05),0,b*D/2,0.11,1.25,0.11);
    heap(B,0,0.9,0,L/2-0.1,0.35,D/2-0.1,GRAIN);B.wood(PINE).rod([[L*0.2,1.05,-0.1],[L*0.32,1.7,-0.35]],0.02,5)}),
  heap:P(1.6,1.4,0.7,(B)=>{heap(B,0,0,0,0.8,0.62,0.7,GRAIN);heap(B,0.35,0,0.2,0.5,0.34,0.45,GRAIN.map(v=>v*0.85));B.wood(PINE).rod([[-0.55,0.25,-0.3],[-0.95,1.05,-0.5]],0.022,5);B.wood(OAK).at(-0.5,0.16,-0.28,0.24,0.14,0.28)}),
  sacks:P(1.5,0.8,1,(B,it)=>{const n=Math.max(2,Math.round(it.L/0.45));for(let i=0;i<n;i++)sack(B,-it.L/2+0.25+i*(it.L-0.5)/(n-1),0,(B.R()-0.5)*0.2,0.95+B.R()*0.2);for(let i=0;i<n-1;i++)if(B.R()<0.7)sack(B,-it.L/2+0.47+i*(it.L-0.5)/(n-1),0.45,0.05,0.8)}),
  hoist:P(1,1,0,(B,it)=>{const top=it.top??4;B.wood(DARK).box(-1.4,top-0.2,-0.09,1.4,top,0.09);B.iron().ring(0.4,top-0.34,0,0.13,0.035,14);B.cloth(JUTE).rod([[0.4,top-0.34,0],[0.4,1.9,0]],0.016,5).rod([[0.27,top-0.34,0],[-1.2,1.0,0]],0.016,5);sack(B,0.4,1.35,0,1)}),
  hopper:P(1.6,1.6,2.4,(B)=>{B.wood(DARK);for(const a of [-1,1])for(const b of [-1,1])B.at(a*0.65,0,b*0.65,0.12,2.1,0.12);B.wood(OAK).turned(0,0.9,0,[[0.14,0],[0.85,0.85],[0.85,1.35],[0.8,1.35]],4);heap(B,0,2.05,0,0.55,0.25,0.55,GRAIN);B.iron().at(0,0.82,0,0.3,0.1,0.3);sack(B,0,0,0,1.2);heap(B,0.4,0,0.25,0.25,0.08,0.22,GRAIN)}),
  cat:P(0.4,0.4,0,(B,it)=>{const c=it.c||[0.30,0.15,0.04];B.cloth(c,0).ball(0,0.13,0.05,0.11,0.13,0.15,10,7).ball(0,0.27,-0.06,0.075,0.07,0.07,9,6);for(const a of [-1,1]){B.k.tri([a*0.07,0.3,-0.06],[a*0.045,0.385,-0.06],[a*0.01,0.33,-0.07]);B.k.tri([a*0.01,0.33,-0.07],[a*0.045,0.385,-0.06],[a*0.07,0.3,-0.06]);B.rod([[a*0.04,0,-0.07],[a*0.04,0.14,-0.04]],0.022,5)}B.rod([[0,0.05,0.18],[0.17,0.025,0.13],[0.19,0.03,-0.05]],0.025,5);B.paint([0.02,0.06,0.02]);for(const a of [-1,1])B.ball(a*0.028,0.285,-0.125,0.011,0.009,0.008,6,4)}),
  crates:P(1.6,0.9,1.1,(B,it)=>{const box=(x,y,z,s)=>{B.wood(PINE.map(v=>v*(0.75+B.R()*0.4))).at(x,y,z,s,s,s);B.wood(DARK).at(x,y+s*0.08,z,s+0.02,s*0.1,s+0.02).at(x,y+s*0.82,z,s+0.02,s*0.1,s+0.02);B.paint([0.25,0.03,0.02]).ball(x,y+s/2,z-s/2-0.012,0.07,0.07,0.012,8,5)};
    box(-it.L/4,0,0,0.66);box(it.L/4,0,0.04,0.6);box(-it.L/8,0.66,0.05,0.46);sack(B,it.L/2-0.2,0.6,0,0.7)}),
  vault:P(1.6,0.3,2.2,(B)=>{B.m(1,STONE.map(v=>v*0.8)).at(-0.85,0,0,0.25,2.35,0.3).at(0.85,0,0,0.25,2.35,0.3).at(0,2.2,0,1.95,0.3,0.3);B.wood(DARK).at(0,0,0.03,1.45,2.2,0.14);B.iron();for(const y of [0.25,0.8,1.35,1.9]){B.box(-0.72,y,-0.07,0.72,y+0.1,-0.04);for(let x=-0.6;x<0.7;x+=0.3)B.ball(x,y+0.05,-0.08,0.028,0.028,0.02,6,4)}B.gold().ring(0.35,1.1,-0.1,0.12,0.02,16)}),
  counter:P(2.6,0.75,1.1,(B,it,H)=>{const L=it.L;B.wood(DARK).at(0,0,0.02,L-0.1,0.98,0.6);B.wood(OAK).at(0,0.98,0,L,0.08,0.75);for(let x=-L/2+0.3;x<L/2-0.2;x+=0.55)B.wood(OAK).at(x,0.18,-0.29,0.34,0.62,0.03);for(const [t,x] of [['openbook',-L/3],['inkwell',-L/6],[it.t||'scales',L/6],['coins',L/3]])H.thing(B,t,B.R,x,1.06,0)}),
  // ---- the mint
  furnace:P(2,1.6,2.6,(B,it,H)=>{B.m(1,[0.26,0.13,0.08]).at(0,0,0,1.9,0.9,1.5).turned(0,0.9,0,[[0.85,0],[0.8,0.6],[0.5,1.05],[0.28,1.3],[0.26,2.6]],12);B.glow([1,0.32,0.03]).box(-0.34,0.35,-0.77,0.34,0.72,-0.74);B.glow([1,0.6,0.12]).ball(0,0.45,-0.75,0.22,0.1,0.04,8,5);B.iron().box(-0.42,0.28,-0.8,0.42,0.35,-0.74).box(-0.42,0.72,-0.8,0.42,0.8,-0.74);
    B.iron().turned(0.75,0.9,-0.55,[[0.09,0],[0.14,0.22],[0.11,0.22]],9);B.glow([1,0.45,0.05]).ball(0.75,1.09,-0.55,0.09,0.02,0.09,8,4)}),
  cutter:P(1.6,0.8,1,(B)=>{B.wood(DARK);H0(B,1.6,0.8);B.wood(OAK).at(0,0.78,0,1.6,0.1,0.8);B.iron().at(-0.3,0.88,0,0.22,0.28,0.22).rod([[-0.3,1.16,0],[0.35,1.34,0]],0.025,6);B.m(13,GOLD).box(-0.75,0.885,-0.1,-0.4,0.9,0.06);coins(B,0.3,0.88,0.05,COPPER,9);coins(B,0.6,0.88,-0.15,SILVER,6)}),
  press:P(1.1,1.1,1.8,(B)=>{B.m(1,STONE).at(0,0,0,0.8,0.7,0.8);B.iron();for(const a of [-1,1])B.at(a*0.3,0.7,0,0.14,1,0.2);B.at(0,1.6,0,0.82,0.18,0.24).rod([[0,1.05,0],[0,2.0,0]],0.05,8).at(0,0.95,0,0.2,0.14,0.2).at(0,0.7,0,0.24,0.12,0.24);B.rod([[-0.75,1.98,0],[0.75,1.98,0]],0.025,6);for(const a of [-1,1])B.ball(a*0.75,1.98,0,0.09,0.09,0.09,8,6);coins(B,0.22,0.7,-0.3,GOLD,5)}),
  coinbench:P(2.2,0.9,0.85,(B,it,H)=>{B.wood(DARK);H0(B,2.1,0.85);B.wood(OAK).at(0,0.74,0,2.2,0.09,0.9);B.cloth([0.03,0.07,0.04]).at(0,0.83,0,1.9,0.008,0.7);for(const [c,x] of [[COPPER,-0.65],[SILVER,0],[GOLD,0.6]])for(let i=0;i<3;i++)coins(B,x+(i-1)*0.16,0.84,(B.R()-0.5)*0.4,c,6);H.thing(B,'scales',B.R,0.95,0.83,0)}),
  ingots:P(1.2,0.6,0.6,(B)=>{B.wood(DARK).at(0,0,0,1.2,0.14,0.6);for(const [c,x] of [[COPPER,-0.35],[SILVER,0],[GOLD,0.35]]){B.m(13,c);for(let j=0;j<4;j++)for(let i=0;i<2-(j>>1&0);i++)B.at(x,0.14+j*0.075,-0.13+i*0.26+(j&1)*0.03,0.28,0.065,0.2)}}),
  // ---- Nandoor
  screen:P(2.4,0.3,1.9,(B,it)=>{const n=4,w=it.L/n;for(let i=0;i<n;i++){B.k.push({x:-it.L/2+w*(i+0.5),z:(i&1?0.07:-0.07),yaw:(i&1?0.22:-0.22)});B.paint(LACQUER).box(-w/2,0.08,-0.025,w/2,1.9,0.025);B.paint(PAPER).box(-w/2+0.05,0.5,-0.032,w/2-0.05,1.82,0.032);
      B.paint([0.05,0.04,0.035]).rod([[-w/2+0.08,0.6+i*0.1,-0.038],[0.02,1.05+i*0.07,-0.038],[w/2-0.12,1.2+i*0.12,-0.038]],0.012,4);B.paint([0.42,0.09,0.09]);for(let j=0;j<5;j++)B.ball(-0.1+B.R()*0.26,1.1+B.R()*0.45,-0.04,0.028,0.028,0.006,6,4);B.k.pop()}}),
  lowtable:P(1.4,0.8,0.42,(B,it,H)=>{B.paint(LACQUER).at(0,0.34,0,it.L,0.07,it.D);for(const a of [-1,1])for(const b of [-1,1])B.at(a*(it.L/2-0.09),0,b*(it.D/2-0.09),0.09,0.34,0.09);
    B.m(15,[0.40,0.46,0.40]).turned(0,0.41,0,[[0.05,0],[0.1,0.06],[0.09,0.13],[0.03,0.16]],10).rod([[0.08,0.48,0],[0.18,0.53,0]],0.014,5);for(const [x,z] of [[-0.35,-0.15],[0.35,0.15],[-0.3,0.18],[0.32,-0.18]])B.turned(x,0.41,z,[[0.02,0],[0.042,0.06]],8)}),
  cushion:P(0.6,0.6,0,(B,it)=>{B.cloth(it.c||[0.22,0.02,0.03],0).ball(0,0.06,0,0.3,0.07,0.3,12,5);B.gold().ball(0,0.13,0,0.035,0.012,0.035,6,4)}),
  wallscroll:P(0.6,0.1,0,(B,it)=>{B.paint(PAPER).box(-0.27,0.95,-0.025,0.27,2.45,-0.01);B.wood(DARK).rod([[-0.33,0.95,-0.03],[0.33,0.95,-0.03]],0.025,6).rod([[-0.33,2.45,-0.03],[0.33,2.45,-0.03]],0.025,6);
    B.paint([0.015,0.012,0.012]);for(let y=2.2;y>1.3;y-=0.22)for(let i=0;i<4;i++){const x=-0.08+B.R()*0.16,v=y+B.R()*0.12;B.rod([[x,v,-0.035],[x+(B.R()-0.5)*0.16,v+(B.R()-0.5)*0.1,-0.035]],0.009,3)}B.paint([0.30,0.03,0.02]).box(0.08,1.05,-0.032,0.18,1.15,-0.024)}),
  scrollrack:P(1.8,0.5,1.8,(B,it)=>{const L=it.L;B.paint(LACQUER);for(const a of [-1,1])B.at(a*(L/2-0.04),0,0,0.08,1.8,0.45);for(let y=0.1;y<=1.75;y+=0.33)B.at(0,y,0,L,0.035,0.45);for(let y=0.13;y<1.6;y+=0.33)for(let x=-L/2+0.16;x<L/2-0.12;x+=0.11){if(B.R()<0.2)continue;const h=y+0.055;B.paint(PAPER).rod([[x,h,-0.2],[x,h,0.18]],0.045,6);B.paint([0.30,0.03,0.02]).ball(x,h,-0.205,0.02,0.02,0.012,5,4)}}),
  paperlantern:P(0.4,0.4,0,(B,it)=>{B.iron().rod([[0,0.2,0],[0,(it.drop??0.6),0]],0.006,3);B.glow([1,0.30,0.08]).ball(0,0,0,0.19,0.22,0.19,12,8);B.paint(DARK).cyl(0,0.19,0,0.09,0.09,0.05,8).cyl(0,-0.24,0,0.09,0.09,0.05,8);B.paint([0.5,0.3,0.05]).rod([[0,-0.24,0],[0,-0.45,0]],0.012,4)}),
  pond:P(3.2,2.4,0.3,(B,it)=>{const rx=it.L/2-0.15,rz=it.D/2-0.15;for(let i=0;i<22;i++){const a=i/22*TAU;B.m(12,STONE.map(v=>v*(0.7+B.R()*0.5))).ball(Math.cos(a)*rx,0.06,Math.sin(a)*rz,0.2+B.R()*0.12,0.12+B.R()*0.1,0.18+B.R()*0.1,7,5)}
    B.m(9,[0.015,0.06,0.055]);const n=22;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;B.k.tri([0,0.08,0],[Math.cos(b)*rx,0.08,Math.sin(b)*rz],[Math.cos(a)*rx,0.08,Math.sin(a)*rz])}
    for(let i=0;i<7;i++){const x=(B.R()-0.5)*rx*1.2,z=(B.R()-0.5)*rz*1.2;B.paint(LEAF).ball(x,0.09,z,0.13,0.01,0.11,8,3);if(i<3)B.paint([0.55,0.22,0.28]).ball(x,0.13,z,0.05,0.04,0.05,7,4)}B.paint([0.55,0.16,0.02]).ball(0.3,0.085,-0.2,0.1,0.015,0.035,7,3).ball(-0.4,0.085,0.3,0.08,0.015,0.03,7,3)}),
  bamboo:P(0.8,0.8,1.2,(B)=>{B.m(15,[0.10,0.14,0.16]).turned(0,0,0,[[0.22,0],[0.34,0.3],[0.3,0.42],[0.26,0.4]],12);for(let i=0;i<8;i++){const x=(B.R()-0.5)*0.34,z=(B.R()-0.5)*0.34,h=1.5+B.R()*1.1,dx=(B.R()-0.5)*0.25;B.paint([0.16,0.22,0.05]).rod([[x,0.35,z],[x+dx,h,z]],0.018,5);
      B.paint(LEAF.map(v=>v*(0.8+B.R()*0.8)));for(let j=0;j<8;j++){const y=h-B.R()*0.8,a=B.R()*TAU,p=[x+dx*y/h,y,z],q=[p[0]+Math.cos(a)*0.26,y-0.06,z+Math.sin(a)*0.26],m=[(p[0]+q[0])/2,y+0.025,(p[2]+q[2])/2],n=[m[0],y-0.05,m[2]];B.k.tri(p,m,q);B.k.tri(q,m,p);B.k.tri(p,q,n);B.k.tri(n,q,p)}}}),
  // ---- the sick and the sleeping
  herbrack:P(2,0.6,0,(B,it,H)=>{const y=it.y||2.4;B.wood(DARK).rod([[-1,0,0],[1,0,0]],0.03,6);for(const a of [-0.9,0.9])B.iron().rod([[a,0,0],[a,0.7,0]],0.008,3);for(let x=-0.85;x<0.9;x+=0.21)H.thing(B,B.R()<0.8?'herbs':'onions',B.R,x,-0.02,0,1.2)}),
  drawers:P(1.8,0.45,1.9,(B,it,H)=>{const L=it.L;B.wood(DARK).at(0,0,0,L,1.5,0.42);for(let y=0.08;y<1.4;y+=0.24)for(let x=-L/2+0.17;x<L/2-0.1;x+=0.29){B.wood(OAK).at(x,y,-0.215,0.25,0.2,0.015);B.gold().ball(x,y+0.08,-0.235,0.018,0.018,0.018,5,4);B.paint(CREAM).box(x-0.05,y+0.13,-0.228,x+0.05,y+0.16,-0.222)}for(let x=-L/2+0.2;x<L/2-0.15;x+=0.27)H.thing(B,['bottle','jug','mortar','bottle'][B.R()*4|0],B.R,x,1.5,0,0.9)}),
  slab:P(2,0.95,0.9,(B,it,H)=>{B.wood(DARK);H0(B,2,0.95);B.wood(OAK).at(0,0.76,0,2,0.09,0.95);B.cloth(LINEN).at(0,0.85,0,1.9,0.03,0.86).ball(-0.72,0.93,0,0.18,0.07,0.3,9,5);H.thing(B,'basin',B.R,0.7,0.88,0.2,0.8);H.thing(B,'towel',B.R,0.45,0.9,-0.2,0.8)}),
  herbbed:P(2.4,0.9,0.4,(B,it)=>{const L=it.L,D=it.D;B.wood(OAK);for(const z of [-D/2,D/2])B.at(0,0,z,L,0.28,0.07);for(const x of [-L/2,L/2])B.at(x,0,0,0.07,0.28,D);B.paint([0.06,0.035,0.02]).at(0,0.2,0,L,0.04,D);
    for(let x=-L/2+0.18;x<L/2-0.1;x+=0.24)for(const z of [-D/4,D/4]){const h=0.08+B.R()*0.16;B.m(10,[0.05+B.R()*0.06,0.11+B.R()*0.08,0.03]).ball(x+(B.R()-0.5)*0.08,0.24+h/2,z,0.13,h,0.13,8,5);if(B.R()<0.3)B.paint([[0.45,0.1,0.3],[0.6,0.5,0.08],[0.5,0.5,0.55]][B.R()*3|0]).ball(x,0.26+h*1.4,z,0.035,0.035,0.035,6,4)}}),
  bed:P(1.3,2.1,0.6,(B,it)=>{const W=it.L;B.wood(DARK);H0(B,W,2.05);for(const a of [-1,1])for(const b of [-1,1])B.at(a*(W/2-0.05),0,b*1.0,0.1,b>0?1.15:0.75,0.1);B.wood(OAK).at(0,0.28,0,W,0.14,2).at(0,0.42,1.0,W-0.1,0.6,0.06);B.cloth(LINEN).at(0,0.42,0,W-0.1,0.14,1.94);
    B.cloth(it.c||[0.20,0.04,0.03]).at(0,0.49,-0.34,W+0.02,0.11,1.3);B.cloth(CREAM).at(0,0.51,0.32,W-0.04,0.1,0.18).ball(0,0.62,0.72,W*0.3,0.09,0.2,10,5)}),
  washstand:P(0.7,0.5,0.85,(B,it,H)=>{B.wood(DARK);H0(B,0.65,0.45);B.wood(OAK).at(0,0.72,0,0.7,0.06,0.5);H.thing(B,'basin',B.R,-0.08,0.78,0,0.7);H.thing(B,'jug',B.R,0.23,0.78,0.05,0.9);H.thing(B,'towel',B.R,0,0.6,-0.28,0.7)}),
  wardrobe:P(1.2,0.6,2.1,(B)=>{B.wood(DARK).at(0,0.08,0,1.2,1.95,0.58).at(0,2.03,0,1.32,0.09,0.66).at(0,0,0,1.14,0.08,0.52);for(const a of [-1,1]){B.wood(OAK).at(a*0.29,0.2,-0.295,0.5,1.7,0.02);B.gold().ball(a*0.06,1.05,-0.32,0.022,0.03,0.022,6,4)}}),
  rug:P(2.4,1.6,0,(B,it)=>{const L=it.L,D=it.D,c=it.c||[0.20,0.035,0.025],lit=it.lit??0;B.cloth(c,lit).at(0,0.002,0,L,0.012,D);B.cloth(CREAM,lit).at(0,0.003,0,L-0.24,0.013,D-0.24);B.cloth(c,lit).at(0,0.004,0,L-0.4,0.014,D-0.4);B.cloth([0.03,0.05,0.10],lit).at(0,0.005,0,L*0.35,0.015,D*0.35)}),
  kegs:P(2,0.8,1.3,(B,it,H)=>{B.wood(DARK).at(0,0,0,it.L,0.3,0.7);for(let x=-it.L/2+0.4;x<it.L/2-0.3;x+=0.66){B.wood(OAK).rod([[x,0.62,-0.36],[x,0.62,0.36]],0.3,12);B.iron();for(const z of [-0.25,0.25])B.ring(x,0.62,z,0.305,0.018,16);B.gold().rod([[x,0.48,-0.36],[x,0.48,-0.48]],0.018,5)}}),
  // ---- the pens
  pallet:P(0.9,1.9,0,(B)=>{B.cloth(JUTE).at(0,0,0,0.85,0.09,1.8);B.cloth(JUTE.map(v=>v*0.7)).ball(0,0.13,0.72,0.27,0.08,0.18,8,5);B.cloth([0.15,0.12,0.09]).at(0.05,0.09,-0.35,0.75,0.05,0.9)}),
  block:P(2.4,1.8,0.55,(B)=>{B.wood(DARK).at(0,0,0,2.3,0.4,1.7);for(let x=-1.1;x<1.1;x+=0.28)B.wood(OAK.map(v=>v*(0.7+B.R()*0.4))).at(x+0.12,0.4,0,0.26,0.1,1.8);B.iron().rod([[1,0.5,0.7],[1,1.5,0.7]],0.035,6).ring(1,1.45,0.62,0.07,0.014,10)}),
  jars:P(1.2,0.6,0.8,(B,it,H)=>{for(let i=0;i<3;i++)H.thing(B,'waterjar',B.R,-0.4+i*0.4,0,(i&1)*0.1,0.9+B.R()*0.3);H.thing(B,'ladle',B.R,0.45,0.02,-0.25)}),
  washline:P(3,0.2,0,(B,it)=>{const L=it.L;B.wood(DARK);for(const a of [-1,1])B.at(a*L/2,0,0,0.09,2.3,0.09);B.cloth(JUTE).rod([[-L/2,2.2,0],[0,2.05,0],[L/2,2.2,0]],0.012,3);
    for(let x=-L/2+0.25;x<L/2-0.5;x+=0.6){const w=0.35+B.R()*0.2,h=0.45+B.R()*0.45,y=2.07+Math.abs(x)/L*0.22;B.cloth([[0.45,0.40,0.30],[0.24,0.18,0.12],[0.20,0.22,0.24],[0.34,0.14,0.08]][B.R()*4|0],0.7).box(x,y-h,-0.008,x+w,y,0.008)}}),
};
// four legs under a top
function H0(B,L,D,h=0.76){for(const a of [-1,1])for(const b of [-1,1])B.at(a*(L/2-0.08),0,b*(D/2-0.08),0.1,h,0.1)}
export const kit=(...n)=>Object.fromEntries(['thing',...n].map(k=>[k,KIT[k]]));

/* ---------- outside ---------- */
// a carved roundel with its trade on it, in place of lettering: 'scales','hammer','star','ear','coin','leaf','knot','key','bed'
export function plaque(X,x,y,z,device,r=0.6){
  if(X.lod>1)return;const {k,B}=X;X.stone(1.35);k.push({x,y,z});
  B.m(1,[0.50,0.42,0.28]).ball(0,0,0,r,r,0.09,20,8);B.paint([0.09,0.06,0.04]).ball(0,0,-0.07,r*0.82,r*0.82,0.04,20,8);
  const G=()=>B.m(5,[0.72,0.55,0.20]),s=r/0.6,z0=-0.13;G();
  const line=(a,b,c,d,t=0.03)=>B.rod([[a*s,b*s,z0],[c*s,d*s,z0]],t*s,6),dot=(a,b,q,p=q)=>B.ball(a*s,b*s,z0,q*s,p*s,0.03,10,6),ring=(a,b,q)=>B.ring(a*s,b*s,z0,q*s,0.025*s,18);
  if(device==='scales'){line(0,-0.32,0,0.3);line(-0.3,0.2,0.3,0.2);for(const a of [-0.3,0.3]){line(a,0.2,a-0.11,-0.08,0.012);line(a,0.2,a+0.11,-0.08,0.012);dot(a,-0.1,0.13,0.04)}dot(0,-0.33,0.14,0.035)}
  else if(device==='hammer'){line(-0.25,-0.3,0.18,0.13,0.035);line(0.06,0.3,0.32,0.04,0.085);line(-0.3,-0.02,0.0,-0.02,0.02);dot(-0.15,0.12,0.04)}
  else if(device==='star'){for(let i=0;i<8;i++){const a=i/8*TAU;line(0,0,Math.cos(a)*(i&1?0.2:0.37),Math.sin(a)*(i&1?0.2:0.37),0.022)}dot(0,0,0.11)}
  else if(device==='ear'){line(0,-0.35,0,0.3,0.02);for(let i=0;i<4;i++)for(const a of [-1,1])dot(a*0.09,0.27-i*0.13,0.055,0.085);dot(0,0.36,0.04,0.08)}
  else if(device==='coin'){ring(0,0,0.3);ring(0,0,0.2);dot(0,0,0.09)}
  else if(device==='leaf'){line(0,-0.34,0,0.1,0.022);dot(0,0.14,0.14,0.22);for(const a of [-1,1])dot(a*0.18,-0.07,0.1,0.14)}
  else if(device==='knot'){ring(0,0.12,0.17);ring(-0.14,-0.11,0.17);ring(0.14,-0.11,0.17)}
  else if(device==='key'){ring(0,0.19,0.13);line(0,0.06,0,-0.32);line(0,-0.3,0.14,-0.3);line(0,-0.18,0.11,-0.18)}
  else{line(-0.32,-0.12,0.32,-0.12,0.055);line(-0.32,0.18,-0.32,-0.3);line(0.32,0.02,0.32,-0.3);dot(-0.18,0.01,0.09,0.06)}
  k.pop();
}
// a hipped roof of tile over x0..x1, z0..z1 from y
export function hip(X,x0,x1,z0,z1,y,rise=1.8,color=[0.30,0.085,0.038],e=0.45,id=3){
  const k=X.k,w=x1-x0,d=z1-z0,along=w>=d,r=Math.min(w,d)/2,mx=(x0+x1)/2,mz=(z0+z1)/2,t=y+rise;x0-=e;x1+=e;z0-=e;z1+=e;
  const a=along?[mx-(w/2-r),t,mz]:[mx,t,mz-(d/2-r)],b=along?[mx+(w/2-r),t,mz]:[mx,t,mz+(d/2-r)];
  k.mat(id,{color,seed:0.55});
  if(along){k.quad([x1,y,z0],[x0,y,z0],a,b);k.quad([x0,y,z1],[x1,y,z1],b,a);k.tri([x0,y,z0],[x0,y,z1],a);k.tri([x1,y,z1],[x1,y,z0],b)}
  else{k.quad([x0,y,z0],[x0,y,z1],b,a);k.quad([x1,y,z1],[x1,y,z0],a,b);k.tri([x1,y,z0],[x0,y,z0],a);k.tri([x0,y,z1],[x1,y,z1],b)}
  k.mat(4,{color:DARK,seed:0.3});k.box(x0,y-0.12,z0,x1,y,z0+0.14);k.box(x0,y-0.12,z1-0.14,x1,y,z1);k.box(x0,y-0.12,z0,x0+0.14,y,z1);k.box(x1-0.14,y-0.12,z0,x1,y,z1);
}
// a Nandooran roof: a hip whose eaves sweep out and lift at the corners, a ridge with raised ends
export function upturned(X,x0,x1,z0,z1,y,rise=1.6,color=[0.035,0.085,0.085]){
  const k=X.k,mx=(x0+x1)/2,mz=(z0+z1)/2,hx=(x1-x0)/2,hz=(z1-z0)/2,half=Math.max(0.01,hx-hz),n=X.lod?4:10,rows=X.lod>1?1:X.lod?2:4;
  // q 0 at the eave, 1 at the ridge; u -1..1 along the side
  const pt=(side,u,q)=>{const e=(1-q)*(1-q),out=0.85*e*(1+0.5*u*u*u*u),lift=0.55*e*u*u*u*u,Y=y+rise*Math.pow(q,1.5)+lift-0.1*e;
    if(side<2){const s=side?1:-1,w=half+(hx-half)*(1-q)+out;return [mx-s*u*w,Y,mz+s*(hz*(1-q)+out*(1))]}
    const s=side===2?-1:1,w=hz*(1-q)+out;return [mx+s*(half+(hx-half)*(1-q)+out),Y,mz+s*u*w]};
  k.mat(3,{color,seed:0.62});
  for(let side=0;side<4;side++)for(let i=0;i<n;i++)for(let j=0;j<rows;j++){const u=i/n*2-1,v=(i+1)/n*2-1,a=j/rows,b=(j+1)/rows,A=pt(side,u,a),B=pt(side,v,a),C=pt(side,v,b),D=pt(side,u,b);k.quad(A,B,C,D);if(!j&&!X.lod)k.quad(B,A,D,C)}
  if(X.lod>1)return;
  k.mat(5,{seed:0.5});for(let side=0;side<2;side++)for(const u of [-1,1]){const p=[0,0.34,0.67,1].map(q=>pt(side,u,q));k.tube(p,0.09,{seg:5})}
  k.mat(3,{color:color.map(v=>v*0.6),seed:0.2});k.box(mx-half-0.1,y+rise-0.08,mz-0.14,mx+half+0.1,y+rise+0.22,mz+0.14);
  for(const s of [-1,1]){k.mat(5,{seed:0.5});k.tube([[mx+s*half,y+rise+0.1,mz],[mx+s*(half+0.35),y+rise+0.28,mz],[mx+s*(half+0.42),y+rise+0.65,mz]],0.09,{seg:6})}
}
export function cone(X,x,z,r,y,h,color=[0.28,0.08,0.04],id=3){const k=X.k;k.mat(id,{color,seed:0.45});k.cyl(x,y,z,r*1.18,0.06,h,X.lod?8:16,{caps:false});k.mat(5,{seed:0.5});k.cyl(x,y+h-0.05,z,0.09,0.02,0.55,6)}
// a sloped cloth awning on two poles, out from a wall at z toward -z
export function awning(X,x,z,w,y,depth=1.3,c=[0.30,0.06,0.03],c2=[0.55,0.45,0.28],poles=true){
  if(X.lod>1)return;const {k,B}=X,n=Math.round(w/0.45);
  for(let i=0;i<n;i++){const a=x-w/2+i*w/n,b=a+w/n;B.cloth(i&1?c2:c,0.8);k.quad([a,y-0.55,z-depth],[a,y,z],[b,y,z],[b,y-0.55,z-depth]);k.quad([b,y-0.55,z-depth],[b,y,z],[a,y,z],[a,y-0.55,z-depth]);B.box(a,y-0.74,z-depth-0.01,b-0.04,y-0.55,z-depth+0.01)}
  if(poles){B.wood(DARK);for(const s of [-1,1])B.rod([[x+s*w/2,-0.2,z-depth+0.06],[x+s*w/2,y-0.55,z-depth+0.06]],0.05,6)}
}
// leaves and flowers climbing a wall face at z (facing -z)
export function vine(X,x,z,w,h,flower=[0.45,0.05,0.14],n=60){
  if(X.lod)return;const {B}=X;B.wood(DARK).rod([[x,-0.2,z],[x+w*0.1,h*0.5,z],[x-w*0.15,h*0.9,z]],0.05,5);
  for(let i=0;i<n;i++){const t=B.R(),px=x+(B.R()-0.5)*w*(0.3+t),py=t*h+(B.R()-0.5)*0.3;B.m(10,[0.035+B.R()*0.05,0.09+B.R()*0.07,0.022]).ball(px,py,z-0.05,0.17,0.12,0.09,6,4);if(B.R()<0.22&&t>0.4)B.paint(flower).ball(px,py+0.04,z-0.15,0.065,0.065,0.05,6,4)}
}
