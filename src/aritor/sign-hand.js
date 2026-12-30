// Aritor's sign writers: an alphabet of brush strokes, so that no sign is set in type. Every letter is a few strokes of a flat brush (or of a
// chisel) drawn as a filled outline, thick and thin as the brush turns, and no two letters come out quite the same. Koshan signs are written in
// capitals, the first of each word taller. Needs only a 2D canvas to draw on; the measuring is pure (docs/aritor.md "Signs").
//   writeWidth(text,size,o) -> how wide it would be      write(g,text,x,y,w,h,{color,R,...})  centered on (x,y), made to fit w x h; one or two lines

// each letter: how wide it is, then its strokes in a square one capital high, y upward. '/' a stroke of straight pieces, '~' a bent one
const L={
  A:[.76,'/.02,0 .37,1.02','/.36,1 .74,0','/.15,.33 .61,.35'],
  B:[.64,'/.1,0 .09,1','~.09,1 .4,.99 .53,.78 .4,.57 .1,.53','~.1,.53 .46,.53 .61,.28 .44,.03 .1,0'],
  C:[.7,'~.66,.83 .47,1 .19,.89 .05,.5 .18,.12 .45,0 .68,.16'],
  D:[.76,'/.1,0 .09,1','~.09,1 .46,.97 .71,.52 .47,.05 .1,0'],
  E:[.6,'/.1,0 .09,1','/.09,.99 .55,1','/.1,.52 .45,.53','/.1,.01 .57,0'],
  F:[.56,'/.1,0 .09,1','/.09,.99 .55,1','/.1,.52 .45,.53'],
  G:[.76,'~.66,.84 .47,1 .19,.89 .05,.5 .18,.12 .44,0 .67,.13','/.67,.1 .67,.45','/.45,.45 .75,.45'],
  H:[.76,'/.1,0 .09,1','/.67,0 .68,1','/.1,.52 .68,.53'],
  I:[.22,'/.11,0 .11,1'],
  J:[.38,'~.27,1 .27,.3 .2,.02 .02,-.05'],
  K:[.68,'/.1,0 .09,1','/.61,1 .12,.45','/.24,.57 .68,0'],
  L:[.55,'/.1,0 .09,1','/.1,.01 .54,0'],
  M:[.92,'/.05,0 .15,1','/.15,1 .45,.2','/.45,.2 .77,1','/.77,1 .87,0'],
  N:[.78,'/.1,0 .09,1','/.09,1 .68,.02','/.68,0 .69,1'],
  O:[.79,'~.4,1.01 .13,.86 .04,.5 .13,.14 .4,-.01 .67,.14 .75,.5 .66,.86 .37,1'],
  P:[.6,'/.1,0 .09,1','~.09,1 .43,.98 .57,.74 .42,.49 .1,.45'],
  Q:[.79,'~.4,1.01 .13,.86 .04,.5 .13,.14 .4,-.01 .67,.14 .75,.5 .66,.86 .37,1','/.44,.24 .8,-.16'],
  R:[.67,'/.1,0 .09,1','~.09,1 .43,.98 .56,.76 .42,.52 .1,.48','/.3,.49 .67,0'],
  S:[.57,'~.52,.86 .33,1.01 .11,.89 .13,.65 .36,.5 .53,.3 .45,.05 .22,0 .04,.14'],
  T:[.68,'/.01,.98 .67,1','/.34,1 .34,0'],
  U:[.76,'~.09,1 .1,.36 .19,.06 .4,-.01 .6,.07 .67,.36 .68,1'],
  V:[.72,'/.02,1 .36,0','/.36,0 .7,1'],
  W:[1,'/.02,1 .27,0','/.27,0 .5,.84','/.5,.84 .73,0','/.73,0 .98,1'],
  X:[.7,'/.03,1 .67,0','/.65,1 .04,0'],
  Y:[.68,'/.02,1 .34,.5','/.66,1 .34,.5','/.34,.5 .34,0'],
  Z:[.64,'/.05,.99 .6,1','/.6,1 .03,.01','/.03,.01 .62,0'],
  '&':[.76,'~.72,.02 .5,.2 .23,.6 .19,.86 .35,1 .49,.87 .4,.63 .1,.36 .08,.1 .3,-.01 .55,.13 .72,.42'],
  "'":[.18,'/.1,1.02 .05,.74'],',':[.2,'/.11,.09 .02,-.17'],'.':[.2,'/.06,.02 .12,.06'],'-':[.4,'/.04,.44 .36,.46'],
};
const STROKES=Object.fromEntries(Object.entries(L).map(([c,[w,...s]])=>[c,{w,s:s.map(t=>({bent:t[0]==='~',p:t.slice(1).split(' ').map(q=>q.split(',').map(Number))}))}]));
const SMALL=0.78,GAP=0.13,SPACE=0.34;
export const canWrite=text=>[...text.toUpperCase()].every(c=>c===' '||STROKES[c]);

// the letters of a line, each with its size (a word's first is taller) and where it starts, in capitals' heights
function lay(text,wide=1){
  // (the little words, and, of, the, stay small unless they open the line)
  text=text.replace(/ (and|of|the)(?= )/gi,t=>t.toLowerCase());
  const out=[];let x=0,first=true;
  for(const c of text){if(c===' '){x+=SPACE*wide;first=false;continue}const G=STROKES[c.toUpperCase()];if(!G)continue;
    const k=first||/[A-Z&]/.test(c)?1:/['.,-]/.test(c)?0.9:SMALL;out.push({G,x,k});x+=(G.w*k+GAP)*wide;first=false}
  return {out,w:Math.max(0,x-GAP*wide)};
}
export const writeWidth=(text,size,wide=1)=>lay(text,wide).w*size;

// a bent stroke as short straight pieces (through its points), a straight one bowed a very little
function path(s,at,R,shake){
  const P=s.p.map(([x,y])=>at(x+(R()-0.5)*shake,y+(R()-0.5)*shake));
  if(!s.bent){const [a,b]=P,bow=(R()-0.5)*shake*0.9,nx=-(b[1]-a[1]),ny=b[0]-a[0];return [0,.12,.3,.5,.7,.88,1].map(t=>{const q=4*t*(1-t)*bow;return [a[0]+(b[0]-a[0])*t+nx*q,a[1]+(b[1]-a[1])*t+ny*q]})}
  const out=[];for(let i=0;i<P.length-1;i++){const a=P[i-1]||P[i],b=P[i],c=P[i+1],d=P[i+2]||c;
    for(let j=0;j<5;j++){const t=j/5,u=t*t,v=u*t;out.push([0,1].map(k=>0.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*u+(3*b[k]-a[k]-3*c[k]+d[k])*v)))}}
  out.push(P.at(-1));return out;
}
// the outline a flat brush leaves along pts: broad across its edge, fine along it, a little swollen where it is set down and lifted
function stroke(g,pts,{thick,thin,turn,R,rough}){
  const n=pts.length,A=[],B=[],ph=R()*9,full=1+(R()-0.5)*0.16;
  for(let i=0;i<n;i++){const p=pts[Math.max(0,i-1)],q=pts[Math.min(n-1,i+1)],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,t=i/(n-1),end=Math.pow(Math.abs(2*t-1),5);
    const w=(thin+(thick-thin)*Math.abs(Math.sin(Math.atan2(dy,dx)-turn)))*full*(1+end*0.24+Math.sin(i*1.7+ph)*rough+(R()-0.5)*rough)/2,nx=-dy/l*w,ny=dx/l*w,s=i===0?-1:i===n-1?1:0,k=s*thin*0.3;
    A.push([pts[i][0]+nx+dx/l*k,pts[i][1]+ny+dy/l*k]);B.push([pts[i][0]-nx+dx/l*k*0.4,pts[i][1]-ny+dy/l*k*0.4])}
  g.moveTo(...A[0]);for(const p of A)g.lineTo(...p);for(let i=n-1;i>=0;i--)g.lineTo(...B[i]);g.closePath();
}
const NIB=-0.45;
/** Write `text` centered on (x,y) inside w x h (long names squeeze a little, then shrink; `lines:2` may break them once).
    color; shade: a second color laid down first, a little down and to the right; light: a thin streak along the top of each stroke (gilt, wet
    paint); heavy: how thick the brush is; hand: 0..1 which writer (slant, weight, how round and how wide); steady 0..1. */
export function write(g,text,x,y,w,h,{color='#000',shade=null,light=null,heavy=1,hand=0.5,steady=0.5,lines=1,R=Math.random}={}){
  let rows=[text];const wide0=0.94+((hand*7.3)%1)*0.2;
  if(lines>1&&text.includes(' ')){
    // broken where the longer half is shortest, if that lets it be larger
    let best=null;for(let i=text.indexOf(' ');i>0;i=text.indexOf(' ',i+1)){const r=[text.slice(0,i),text.slice(i+1)],m=Math.max(...r.map(q=>lay(q,wide0).w));if(!best||m<best.m)best={r,m}}
    const one=Math.min(h,w/lay(text,wide0).w),two=Math.min(h*0.44,w/best.m);if(two>one*1.12)rows=best.r}
  const longest=Math.max(...rows.map(r=>lay(r,wide0).w)),room=rows.length>1?h*0.44:h,squeeze=Math.max(0.74,Math.min(1,w/(longest*room))),size=Math.min(room,w/(longest*squeeze)),wide=wide0*squeeze;
  const slant=(((hand*13.7)%1)-0.35)*0.16,thick=size*0.185*heavy*(0.84+((hand*5.1)%1)*0.28)*(0.45+0.55*squeeze),thin=thick*(0.3+((hand*3.3)%1)*0.22),shake=0.05*(1.3-steady),turn=NIB+(((hand*9.1)%1)-0.5)*0.5;
  const paths=[];
  rows.forEach((row,j)=>{const {out,w:rw}=lay(row,wide),drop=(R()-0.5)*0.05,yb=y+(rows.length>1?(j-0.5)*h*0.53:0)+size*0.5;
    for(const {G,x:lx,k} of out){const k2=k*(1+(R()-0.5)*0.07*(1.4-steady)),up=(R()-0.5)*0.055*(1.4-steady),lean=slant+(R()-0.5)*0.05;
      const at=(a,b)=>[x+((lx+a*k*wide)-rw/2+b*k2*lean)*size,yb-(b*k2+up+drop*((lx/rw)-0.5))*size];for(const s of G.s)paths.push(path(s,at,R,shake))}});
  const lay_=(fill,dx,dy,o={})=>{const q=R();g.save();g.translate(dx,dy);g.fillStyle=typeof fill==='function'?fill(y-h/2,y+h/2):fill;g.beginPath();for(const p of paths)stroke(g,p,{thick,thin,turn,R,rough:0.05,...o});g.fill('nonzero');g.restore();return q};
  if(shade)lay_(shade,size*0.045,size*0.06);
  lay_(color,0,0);
  if(light)lay_(light,-thick*0.16,-thick*0.16,{thick:thick*0.26,thin:thin*0.3,rough:0.12});
  return {size,rows:rows.length};
}
