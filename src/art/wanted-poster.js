// A WANTED poster with the player's own face, as 96x128 pixel art made at load time (docs/procedural-art.md section 8).
// Usage: const canvas = drawWanted({face: posterFace({appearance, jacketColor, face}), name, crimes, bounty, enemy});
// Everything is computed per pixel from shaded shapes; the same input always gives the same poster.
import {appearanceChoice,appearanceField,normalizeAppearance} from '../player-appearance.js';
import {BEARDS,EYE_COLORS,HAIR_COLORS,HAIR_STYLES,SKIN_TONES,readFaceSave} from '../player-face.js';
import {jacketColorHex} from '../jacket.js';
import {clamp,lerp,smoothstep} from '../lib/math.js';
import {hashStr,mulberry32,valueNoise2} from '../lib/rng.js';

// ---- the saved look as one neutral description ---------------------------------------------------------------------------
const rgbOf=hex=>[hex>>16&255,hex>>8&255,hex&255];
const fromUnit=c=>c.slice(0,3).map(v=>Math.round(v*255));
const LIFE_HAIR=['shaved','buzz','cropped','part','long','curls','bun'],LIFE_BEARD=['none','stubble','mustache','short'];
const CLASSIC_HAIR=['hood','cropped','wave','braids','shaved'],CLASSIC_BEARD=['none','stubble','mustache','full','goatee'];
const TATTOOS=['none','lines','diamond','dots'],ACCESSORIES=['none','spectacles','eyepatch','hoops'];

export function posterFace(input){
  const {appearance,jacketColor,face:saved}=input||{};
  const look=normalizeAppearance(appearance),save=readFaceSave(saved),f=save.face;
  const pick=key=>appearanceChoice(look,appearanceField[key]);
  const color=key=>{const c=appearanceField[key].colors[pick(key)];return c?fromUnit(c):null};
  const jacket=rgbOf(jacketColorHex(Number.isInteger(jacketColor)?jacketColor:0));
  const clothing={color:color('cloak')||jacket,trim:color('trim')};
  const base={faceW:1,faceL:1,jaw:.5,chin:.5,cheek:.5,cheekFull:.5,noseW:.5,noseL:.5,noseBridge:.5,noseTip:.5,mouthW:.5,lipFull:.5,
    brow:.5,browThick:.5,browRidge:.5,eyeSize:.5,eyeGap:.5,eyeTilt:.5,age:.2,build:.5,masculine:.5};
  if(save.style==='lifelike'){
    const p={...base};
    for(const k of ['jaw','chin','noseW','noseL','noseBridge','noseTip','mouthW','brow','browRidge','eyeSize','eyeTilt','age','build','masculine'])
      p[k]=f[{noseW:'noseWidth',noseL:'noseLength',mouthW:'mouthWidth'}[k]||k];
    Object.assign(p,{cheek:f.cheekbones,cheekFull:f.cheeks,lipFull:f.lips,browThick:f.brows,eyeGap:f.eyeSpacing});
    p.faceW=1+(f.build-.5)*.16+(f.jaw-.5)*.06;p.faceL=1+(f.faceLength-.5)*.24;
    const tone=SKIN_TONES[f.skin],style=LIFE_HAIR[HAIR_STYLES.length>f.hair?f.hair:0];
    return {style:'lifelike',skin:rgbOf(tone.color),lips:rgbOf(tone.lips),hair:{style,color:rgbOf(HAIR_COLORS[f.hairColor].color)},
      beard:LIFE_BEARD[BEARDS.length>f.beard?f.beard:0],eyes:rgbOf(EYE_COLORS[f.eyeColor].color),accessory:'none',tattoo:'none',
      freckles:f.freckles,clothing,proportions:p};
  }
  const shape=appearanceField.face.scales[pick('face')],skin=color('skin');
  return {style:'classic',skin,lips:[skin[0]*.82,skin[1]*.6,skin[2]*.62].map(Math.round),
    hair:{style:CLASSIC_HAIR[pick('hair')],color:color('hairColor')},beard:CLASSIC_BEARD[pick('beard')],eyes:color('eyes'),
    accessory:ACCESSORIES[pick('accessory')],tattoo:TATTOOS[pick('tattoo')],freckles:0,clothing,
    proportions:{...base,faceW:shape[2]>1.18?1.14:shape[2],faceL:shape[1],jaw:[.5,.55,.42,.85][pick('face')]}};
}

// ---- bitmap fonts: 5x7 (one base-32 digit a row) and 3x5 (one octal digit a row) ------------------------------------------
const CHARS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?-:\'&/ ';
const BIG=('ehhvhhh uhhuhhu ehggghe sihhhis vgguggv vgguggg ehgnhhf hhhvhhh e44444e 72222ic hikokih ggggggv hrllhhh hhpljhh ehhhhhe uhhuggg ehhhlid uhhukih fgge11u v444444 hhhhhhe hhhhha4 hhhllla hha4ahh hhha444 v1248gv '
  +'ehjlphe 4c4444e eh1248v v2421he 26aiv22 vgu11he 68guhhe v124888 ehhehhe ehhf12c 00000cc 0000c48 4444404 eh12404 000v000 0cc0cc0 4480000 cikolid 11248gg 0000000').split(' ');
const SMALL=('25755 65656 34443 65556 74647 74644 34553 55755 72227 11152 55655 44447 57755 65555 25552 65644 25563 65655 34216 72222 55557 55552 55775 55255 55222 71247 '
  +'75557 26227 61247 61216 55711 74616 34757 71244 75757 75716 00002 00024 22202 61202 00700 02020 22000 25253 11244 00000').split(' ');
const clean=s=>[...String(s??'').toUpperCase().replaceAll('_',' ')].filter(c=>CHARS.includes(c)).join('').replace(/ +/g,' ').trim();
const textWidth=(s,big,scale=1)=>s.length?(s.length*(big?6:4)-1)*scale:0;
function write(put,s,y,color,{big=false,scale=1}={}){
  let x=Math.round(48-textWidth(s,big,scale)/2);
  const w=big?5:3,h=big?7:5,font=big?BIG:SMALL,radix=big?32:8;
  for(const c of s){
    const g=font[CHARS.indexOf(c)];
    for(let r=0;r<h;r++){const bits=parseInt(g[r],radix);
      for(let i=0;i<w;i++)if(bits>>(w-1-i)&1)for(let a=0;a<scale;a++)for(let b=0;b<scale;b++)put(x+i*scale+a,y+r*scale+b,color);}
    x+=(w+1)*scale;
  }
}
/** Cuts a string to fit `max` pixels of the small font, marking the cut with a period. */
const cut=(s,max)=>textWidth(s)<=max?s:s.slice(0,Math.floor((max+1)/4)-1).trimEnd()+'.';
function wrap(s,max,lines){
  const out=[''];
  for(const word of s.split(' ')){
    const i=out.length-1,next=out[i]?out[i]+' '+word:word;
    if(textWidth(next)<=max||!out[i])out[i]=next;
    else if(out.length<lines)out.push(word);
    else out[i]=next;
  }
  return out.map(l=>cut(l,max));
}

// ---- color -----------------------------------------------------------------------------------------------------------------
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(n=>(n+.5)/16-.5);
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const luma=c=>c[0]*.3+c[1]*.59+c[2]*.11;
const DEEP=[34,16,16],LIGHT=[255,230,184],INK=[46,28,20],RED=[146,34,24];
/** A material at light level v (0 dark, .6 its own color, 1 highlit), in steps so the shading reads as paint. */
function tone(base,v,d){
  const q=clamp(Math.round(v*14+d*1.5)/14,0,1);
  return q<.6?mix3(mix3(DEEP,base,.18),base,q/.6):mix3(base,mix3(base,LIGHT,.45),(q-.6)/.4);
}

// ---- the portrait: a 64x64 picture, lit from the upper left ----------------------------------------------------------------
const gauss=(dx,dy,rx,ry)=>Math.exp(-(dx*dx/(rx*rx)+dy*dy/(ry*ry)));
const oval=(dx,dy,rx,ry)=>dx*dx/(rx*rx)+dy*dy/(ry*ry);
const segDist=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-ax-dx*t,y-ay-dy*t)};

function portrait(F,seed){
  const P=F.proportions,off=k=>k-.5,old=smoothstep(.3,.9,P.age);
  const hw=13.6*P.faceW,eyeY=28,top=eyeY-19-(P.faceL-1)*6,chinY=eyeY+18.5*P.faceL+off(P.chin)*2;
  const ex=hw*.43+off(P.eyeGap)*2.4,eyeW=3+off(P.eyeSize)*1.4,eyeH=1.45+off(P.eyeSize)*.8-old*.2;
  const browY=eyeY-4-off(P.brow)*2,noseY=eyeY+8*P.faceL+off(P.noseL)*3.2,noseW=2.9+off(P.noseW)*2.6;
  const mouthY=Math.round(noseY+(chinY-noseY)*.38),mouthW=4.8+off(P.mouthW)*3.6+off(P.faceW-.5),lip=1.5+off(P.lipFull)*1.4;
  const jawPow=1.7+P.jaw*2.2,chinW=.3+P.jaw*.22+P.chin*.1;
  const half=y=>{   // the outline of the head: half its width at height y
    if(y<top||y>chinY)return 0;
    if(y<eyeY){const t=(eyeY-y)/(eyeY-top);return hw*Math.pow(1-Math.pow(t,2.4),.5)}
    const t=(y-eyeY)/(chinY-eyeY);
    const w=hw*(1-(1-chinW)*Math.pow(t,jawPow))*(1+off(P.cheekFull)*.12*Math.sin(t*Math.PI)+off(P.build)*.1*t);
    return t>.86?w*Math.sqrt(Math.max(0,1-Math.pow((t-.86)/.14,2)*.75)):w;
  };
  const height=(x,y)=>{   // how far the face comes toward the viewer
    const w=Math.max(half(clamp(y,top+.5,chinY-.5)),1),ax=Math.abs(x),u=clamp(x/(w+.6),-1,1);
    let z=Math.sqrt(1-u*u)*hw*.62*(1-.25*smoothstep(eyeY-6,top,y));
    z+=(1+P.browRidge*1.5)*gauss(ax-ex,y-browY,4.5,1.7);
    z-=2.1*gauss(ax-ex,y-eyeY,3.8,2.6);
    const down=clamp((y-browY)/(noseY-browY),0,1);
    if(y<noseY+1)z+=smoothstep(browY-5,browY+1,y)*(1.2+down*(2.2+off(P.noseBridge)*2))*gauss(x,0,1.2+down*.7,1);
    z+=2*gauss(x,y-noseY+.5,noseW*.7,1.9)+1.2*gauss(ax-noseW*.8,y-noseY,1.5,1.5);
    z+=(.6+P.cheek*1.7)*gauss(ax-hw*.62,y-eyeY-5,3.6,2.8);
    z-=(1-P.cheekFull)*2.2*gauss(ax-hw*.55,y-mouthY+2,3,3.6);
    z+=1.3*gauss(x,y-mouthY+1,mouthW*.9,1.4)+(1+off(P.lipFull))*gauss(x,y-mouthY-2,mouthW*.6,1.2);
    z-=1.1*gauss(x,y-mouthY-4.3,4,1.3);
    z+=(1+P.chin)*gauss(x,y-chinY+3,4+P.jaw*2,2.4);
    z-=old*.9*gauss(Math.abs(ax-noseW-1.5-(y-noseY)*.35),y-noseY-2,.9,3.5);
    return z;
  };
  const light=(x,y)=>{
    const nx=height(x-.7,y)-height(x+.7,y),ny=height(x,y-.7)-height(x,y+.7),nz=1.7;
    return (-.55*nx-.5*ny+.67*nz)/Math.hypot(nx,ny,nz);
  };

  const skin=F.skin,hc=F.hair.color,style=F.hair.style,cloth=F.clothing.color,trim=F.clothing.trim;
  const dark=luma(skin)<110,line=mix3(skin,DEEP,dark?.72:.6);
  const browColor=mix3(hc,DEEP,luma(hc)>120?.4:.25);
  const strand=(a,b)=>valueNoise2(a,b,seed)-.5;
  const hairTone=(x,y,flow,shine=0)=>{
    const s=strand(flow*1.15,y*.22)*.55+strand(flow*2.4,y*.6)*.25;
    const v=.56-(x/hw)*.2-(y-top)*.006+s+shine+.2*gauss(y-top-6-x*x*.02,0,2.2,1)*(x<5?1:.3);
    return v;
  };
  const inHead=(x,y)=>Math.abs(x)<=half(y);
  const hairline=x=>{
    let h=top+7.5+old*F.proportions.masculine*2+Math.pow(Math.abs(x)/hw,4)*7;
    if(style==='part')h+=x>-5?(x+5)*.22:-(x+5)*.3;
    else if(style==='wave')h+=Math.sin(x*.32+1)*2.2+1;
    else if(style==='curls')h+=strand(x*.6,3)*3+1;
    else if(style==='long'||style==='braids')h+=Math.abs(x+2)*.28-1;
    else h+=strand(x*.8,9)*1.6;
    return h;
  };

  return (px,py,d)=>{
    const x=px-32,y=py,ax=Math.abs(x),w=half(y);
    let c=null,hair=(v,col=hc)=>{c=tone(col,v,d)};
    // ---- behind the head
    if(style==='long'){const e=(hw+4.2+Math.sin(y*.2)*1.2+strand(y*.3,x>0)*2)*Math.sqrt(1-Math.pow(clamp((top+14-y)/16,0,1),2));
      if(ax<e&&y>top-2&&y<chinY+12-(ax/e)*3)hair(hairTone(x,y,x+Math.sin(y*.18)*2,-.12));}
    if(style==='hood'){const e=oval(x,y-eyeY-1,hw+8.5,(eyeY-top)+9);
      if(e<1||y>eyeY&&y<64&&ax<hw+7+(y-eyeY)*.12){
        const fold=strand(x*.22+y*.04,y*.08)*.35;
        c=tone(cloth,(oval(x,y-eyeY-2,hw+3.5,(eyeY-top)+4)<1?.14:.56-(x/hw)*.2+fold-(y-top)*.004),d);
      }}
    // ---- shoulders, clothing and neck
    const neck=hw*(.5+P.masculine*.14+off(P.build)*.18),sh=chinY+3+Math.pow(Math.max(0,ax-neck)/22,1.7)*10-(style==='hood'?2:0);
    const open=(y-sh)<0?0:neck*.95-(y-sh)*.6;
    if(y>=sh-1&&ax<31+off(P.build)*6){
      const fold=strand(x*.28-y*.1*Math.sign(x),y*.07)*.45;
      c=tone(cloth,.57-x*.008+fold-(y-sh<1?-.2:0)-.25*gauss(x-4,y-chinY-5,9,4),d);
      const lapel=segDist(ax,y,neck+1.5,sh-1,1,sh+14);
      if(lapel<2.4)c=tone(cloth,x<0?.72:.4,d);
      if(lapel>=2.4&&lapel<3.2)c=tone(cloth,.2,d);
      if(trim&&lapel<1.1)c=tone(trim,(x<0?.75:.5)+((y|0)%3?0:-.25),d);
      if(trim&&oval(x,y-sh-13,2.4,2.4)<1)c=tone(trim,x+y-sh-13<0?.9:.4,d);
    }
    if(y>eyeY+6&&(ax<neck+Math.max(0,y-chinY-2)*.3&&y<sh||ax<open&&y>=sh-1&&y<sh+9)){
      let v=.52-(x/neck)*.22;
      v-=.3*smoothstep(5,0,y-chinY+x*.25);
      c=tone(skin,v,d);
      if(y>chinY+2&&Math.abs(ax-neck*.55+(y-chinY)*.12)<.6)c=tone(skin,v-.14,d);
    }
    // ---- ears
    const earY=eyeY+3,ear=oval(ax-hw-1,y-earY,2.9+old*.3,4.8+old*.5);
    if(ear<1&&style!=='long'&&style!=='hood'){
      c=tone(skin,x<0?.66:.42,d);
      if(oval(ax-hw-1,y-earY,1.3,2.9)<1)c=tone(skin,x<0?.36:.24,d);
      if(ear>.72)c=mix3(c,line,.6);
    }
    // ---- the face
    if(w&&ax<=w){
      let v=.6+(light(x,y)-.67)*.95+strand(x*.45,y*.45)*.07;
      v-=.3*gauss(x-1.6-(y-noseY)*.3,y-noseY-2.1,noseW*.85,1.3);                     // shadow under the nose
      v-=.14*gauss(x-.5,y-mouthY-3.8,mouthW*.6,1);
      v-=.12*gauss(ax-ex,y-eyeY+2,3.6,1.3);
      if(w-ax<1.3&&x>0)v-=.12;
      c=tone(skin,v,d);
      c=mix3(c,[c[0]*1.08,c[1]*.82,c[2]*.8],.5*gauss(ax-hw*.55,y-eyeY-6,4,3)+.45*gauss(x,y-noseY,2.5,2));
      if(F.freckles&&gauss(ax-hw*.4,y-eyeY-5,6,3)>.3&&valueNoise2(x*1.7+40,y*1.7,seed+5)>.86-F.freckles*.18)c=mix3(c,[110,60,36],dark?.45:.55);
      // lines of age
      if(old>0){
        let a=0;
        for(const k of [5,8.5])if(Math.abs(y-(browY-k+Math.sin(x*.35+k)*.6))<.5&&ax<hw*.55&&strand(x*.3,k)>-.2)a=.45;
        if(segDist(ax,y,noseW+1.2,noseY-1,mouthW+1.8,mouthY+2)<.55)a=.6;
        for(const k of [-1.5,1.5])if(segDist(ax,y,ex+eyeW+.8,eyeY+k*.4,ex+eyeW+3,eyeY+k*1.5)<.45)a=.5;
        if(Math.abs(y-(eyeY+3.4+Math.pow((ax-ex)/4,2)*-1))<.5&&Math.abs(ax-ex)<3)a=.5;
        c=mix3(c,line,a*old);
      }
      // beard
      const b=F.beard,jawTop=mouthY-4+Math.max(0,1-ax/(hw*.85))*(mouthY>noseY?5.2:3);
      const moustache=Math.abs(y-(mouthY-1.9+Math.pow(ax/mouthW,2)*2.2))<1.25&&ax<mouthW+1;
      const bv=.5-(x/hw)*.22+strand(x*1.3,y*.5)*.55-(y-mouthY)*.012;
      if(b==='stubble'&&(y>jawTop||moustache))c=mix3(c,mix3(hc,DEEP,.35),valueNoise2(x*1.9,y*1.9,seed+2)>.45?.5:.2);
      if((b==='full'||b==='short')&&(y>jawTop+strand(x*.9,1)*1.5||moustache))hair(b==='full'?bv:bv-.04);
      if(b==='short'&&y>jawTop&&y<jawTop+1.6&&!moustache)c=mix3(c,tone(skin,v,d),.5);
      if(b==='mustache'&&(moustache||Math.abs(ax-mouthW-.6)<.9&&y>mouthY-.5&&y<mouthY+3))hair(bv);
      if(b==='goatee'&&(moustache||oval(x,y-chinY+3,mouthW*.8,5.5)<1&&y>mouthY+2.2||Math.abs(ax-mouthW*.8)<.9&&y>mouthY-1&&y<chinY-3))hair(bv);
      // mouth
      const my=y-mouthY-Math.pow(x/mouthW,2)*.5;
      if(ax<=mouthW){
        const t=1-Math.pow(x/(mouthW+.5),2);
        if(my<0&&my>-lip*t-.2+(ax<1?.6:0))c=tone(F.lips,.42-x*.012,d);
        if(my>=1&&my<1+lip*1.25*t)c=tone(F.lips,.66-x*.025+(oval(x+2,my-1.6,2,1)<1?.18:0),d);
        if(my>=0&&my<1)c=mix3(F.lips,DEEP,.7);
      }else if(ax<mouthW+1.2&&my>=-.4&&my<.8)c=mix3(c,line,.6);
      // nose
      if(oval(ax-noseW*.58,y-noseY-.7-off(P.noseTip)*-1,1.15,.75)<1)c=mix3(c,DEEP,.68);
      if(Math.abs(Math.hypot((ax-noseW*.55)/1.1,y-noseY+.2)-1.9)<.45&&ax>noseW*.75)c=mix3(c,line,.55);
      if(oval(x+1,y-noseY+1.6,1.1,1.1)<1)c=mix3(c,tone(skin,.95,d),.65);
      // eyes
      const sx=x<0?-1:1,dx=ax-ex,tilt=off(P.eyeTilt)*dx*.45,ey=y-eyeY+tilt;
      if(Math.abs(dx)<eyeW+.4){
        const t=Math.max(0,1-Math.pow(dx/(eyeW+.4),2)),up=-eyeH*t-.3,lo=eyeH*.75*t+.2;
        if(ey>up&&ey<lo){
          c=mix3([214,196,170],skin,.2+(ey<up+1?.3:0)+Math.abs(dx)*.04);
          const ix=x-sx*(ex-.3),r=Math.hypot(ix,(y-eyeY+.1)*.95);
          if(r<1.75+off(P.eyeSize)*.5)c=r<.8?[24,14,12]:mix3(F.eyes,DEEP,ey<-.4?.45:.05);
          if(Math.abs(ix+.8)<.55&&Math.abs(y-eyeY+.8)<.55)c=[250,238,214];
        }
        if(ey<=up&&ey>up-1.1)c=mix3(skin,DEEP,.84);
        if(ey<=up-1.6&&ey>up-2.5&&Math.abs(dx)<eyeW-.3)c=mix3(c,line,.45);
        if(ey>=lo&&ey<lo+.8&&Math.abs(dx)<eyeW-.8)c=mix3(c,line,.4);
      }
      // brows
      const bt=.7+P.browThick*1.1+P.masculine*.3,bx=dx+.3,arch=browY+Math.pow((bx-1)/5,2)*1.5-off(P.eyeTilt)*bx*.2;
      if(bx>-eyeW-.8&&bx<eyeW+1.7&&Math.abs(y-arch)<bt*(bx>2?.65:1)&&(strand(x*1.4,y*1.4)>-.34||Math.abs(y-arch)<.6))c=mix3(c,browColor,.92);
      // tattoo, on the viewer's right cheek
      const ink=[30,66,78],tx=x-hw*.6,ty=y-eyeY-6.5;
      if(F.tattoo==='lines'&&(segDist(tx,ty,-2,3,1.5,-2)<.6||segDist(tx,ty,.5,3.5,4,-1.5)<.6))c=mix3(c,ink,.85);
      if(F.tattoo==='diamond'&&Math.abs(tx)+Math.abs(ty)*.75<3&&Math.abs(tx)+Math.abs(ty)*.75>.9)c=mix3(c,ink,.85);
      if(F.tattoo==='dots')for(let i=0;i<3;i++)if(oval(tx-2+i*2.4,ty-.5-i*1.3,1.05,1.05)<1)c=mix3(c,ink,.9);
    }
    // ---- hair in front
    const cap=(grow,lift)=>{const t=half(Math.max(y,top)+(y<top?2:0));
      return y<top?oval(x,y-top-10,hw*.96+grow,10+lift)<1:ax<=Math.max(t,oval(x,y-top-10,hw*.96+grow,10+lift)<1?99:0)+grow&&ax<=hw+grow};
    const flow=Math.atan2(x+(style==='part'?6:2),y-top+7)*13;
    if(style==='shaved'||style==='buzz'){
      if(inHead(x,y)&&y<hairline(x)){const k=style==='buzz'?.72:.28;c=mix3(c,tone(hc,hairTone(x,y,x*2),d),valueNoise2(x*1.8,y*1.8,seed+3)>.4?k:k*.6)}
    }else if(style==='hood'){
      const rim=oval(x,y-eyeY-2,hw+2.4,(eyeY-top)+2.6);
      if(rim>=1&&rim<1.45&&y<eyeY+16)c=tone(cloth,(x<0?.8:.45)+(rim>1.25?-.2:0),d);
      else if(inHead(x,y)&&y<eyeY+4){
        if(y<hairline(x)-1)c=tone(hc,.3+strand(x*.9,y*.3)*.5,d);
        const s=smoothstep(eyeY-4,top+4,y)*.6+(ax>w-2?.3:0);c=mix3(c,DEEP,s);
      }
    }else{
      const side=ax>half(y)-(style==='part'&&x<0?2.2:2.8)&&y<eyeY+2&&y>top+4&&ax<hw+1.5;
      const front=y<hairline(x);
      if(style==='curls'){
        for(let i=0;i<17;i++){
          const a=-2.15+i*.269,cx=Math.sin(a)*(hw+1),cy=top+11-Math.cos(a)*(11.5+(i%2)),dx=x-cx,dy=y-cy,r=3.6+(i*7%3)*.4;
          if(dx*dx+dy*dy<r*r)hair(.55-(dx*.8+dy)/r*.24-x*.006+(Math.abs(Math.hypot(dx+.5,dy)-r*.55)<.6?-.22:0)+d*.15);
        }
        if(front&&inHead(x,y))hair(.45+strand(x*.8,y*.8)*.8);
      }else{
        const vol={wave:[3.2,3],part:[2,2.2],long:[2.4,2],braids:[1.4,1],bun:[.8,.3],cropped:[1,.8]}[style]||[1,1];
        if(cap(vol[0],vol[1])&&(front||side))hair(hairTone(x,y,flow+(style==='wave'?Math.sin(y*.7+x*.2)*2.5:0))-(y>hairline(x)-1&&front?.14:0));
        else if(inHead(x,y)&&y<hairline(x)+1.1&&c)c=mix3(c,DEEP,.28);
        if(style==='part'&&front&&inHead(x,y)&&Math.abs(x+6-(top+6-y)*.3)<.6)c=mix3(c,DEEP,.45);
      }
      if(style==='bun'){const o=oval(x-1,y-top+3,6.5,5.2);
        if(o<1)hair(hairTone(x,y,Math.atan2(y-top+3,x-1)*5,(1-o)*.15-(o>.8?.2:0)));
        if(oval(x-1,y-top-1.4,4.5,1.2)<1)c=tone(cloth,.4,d);}
      if(style==='long'&&y>top+6&&y<chinY+7){const e=ax-(half(Math.min(y,eyeY+4))-1.6+Math.sin(y*.22+(x>0?2:0))*1.1);
        if(e>0&&e<5.5-Math.max(0,y-chinY)*.4)hair(hairTone(x,y,x+Math.sin(y*.18)*2,e<1?-.2:0));}
      if(style==='braids'&&y>eyeY-3&&y<chinY+14){
        const bx=hw+1.6-Math.max(0,y-chinY+4)*.12,dx=ax-bx,seg=(y-eyeY+dx*sx0(x)*.9)/4.4,f=seg-Math.floor(seg);
        if(y<chinY+10&&Math.abs(dx)<2+Math.sin(f*Math.PI)*1.2)hair(.3+Math.sin(f*Math.PI)*.38-dx*sx0(x)*.05+strand(x*2,y)*.2);
        else if(y>=chinY+10&&y<chinY+12&&Math.abs(dx)<1.8)c=tone(cloth,.75,d);
        else if(y>=chinY+12&&Math.abs(dx)<chinY+14.5-y)hair(.45+strand(x*2,y*.4)*.5);
      }
    }
    // ---- things worn
    const gold=[214,164,70];
    if(F.accessory==='spectacles'){
      const r=Math.hypot((ax-ex)/1.15,y-eyeY-.3);
      if(Math.abs(r-4)<.55||ax<ex-4.4&&Math.abs(y-eyeY+1.2-ax*.12)<.5||ax>ex+4.4&&ax<hw+1.5&&Math.abs(y-eyeY+.6)<.5)c=tone([150,108,42],x+y-eyeY<0?.8:.2,d);
      else if(r<3.6&&Math.abs((ax-ex)*sx0(x)+y-eyeY+1.6)<.5&&r>2)c=mix3(c,LIGHT,.55);
    }
    if(F.accessory==='eyepatch'){
      if(inHead(x,y)&&(segDist(x,y,ex,eyeY-2,-hw,eyeY-10)<.8||segDist(x,y,ex,eyeY-1,hw+1,eyeY+4)<.8))c=[52,30,22];
      const q=oval(x-ex,y-eyeY-(x-ex)*.1,eyeW+1.6,3.8+(y<eyeY?-.8:0));
      if(q<1)c=q>.68?[28,16,14]:tone([66,42,32],.62-(x-ex+y-eyeY)*.07,d);
    }
    if(F.accessory==='hoops'&&style!=='hood'){
      const r=Math.hypot(ax-hw-1.4,y-earY-7.2);
      if(r<3.1&&r>1.8)c=tone(gold,x+y-earY-7<0?.95:.45,0);
    }
    return c;
    function sx0(v){return v<0?-1:1}
  };
}

// ---- the poster ------------------------------------------------------------------------------------------------------------
const W=96,H=128;
const isRGB=c=>Array.isArray(c)&&c.length===3&&c.every(Number.isFinite);
/** True for a description shaped like posterFace's; anything else is drawn as the default face. */
const usable=F=>Boolean(F)&&[F.skin,F.lips,F.eyes,F.hair?.color,F.clothing?.color].every(isRGB)&&(!F.clothing.trim||isRGB(F.clothing.trim))
  &&Object.keys(posterFace().proportions).every(k=>Number.isFinite(F.proportions?.[k]));
export function drawWanted(options,canvas){
  const {face,name,crimes,bounty,enemy=false}=options||{};
  const F=usable(face)?face:posterFace();
  const who=clean(name)||'UNKNOWN';
  const list=clean(Array.isArray(crimes)?crimes.join(', '):crimes)||'CRIMES UNKNOWN';
  const n=typeof bounty==='number'||typeof bounty==='string'?+bounty:0,gems=Number.isFinite(n)?clamp(Math.floor(n),0,999999999):0;
  const seed=hashStr(JSON.stringify(F)+who),rand=mulberry32(seed);
  const img=new Uint8ClampedArray(W*H*4);
  const put=(x,y,c,a=1)=>{
    if(x<0||y<0||x>=W||y>=H)return;
    const i=(y*W+x)*4;if(!img[i+3])return;   // ink never lands off the torn paper
    for(let k=0;k<3;k++)img[i+k]=lerp(img[i+k],c[k],a);
  };
  // parchment: blotchy, browned at the torn edges, folded once and stained
  const stains=[0,1,2,3].map(()=>({x:rand()*W,y:rand()*H,r:5+rand()*13,a:.12+rand()*.2}));
  const torn=(t,s)=>.6+valueNoise2(t*.13,s,seed)*2.6+valueNoise2(t*.55,s+7,seed)*1.4;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const edge=Math.min(x-torn(y,1),W-1-x-torn(y,2),y-torn(x,3),H-1-y-torn(x,4));
    if(edge<0)continue;
    const d=BAYER[(y&3)*4+(x&3)];
    let c=mix3([224,198,142],[184,146,92],clamp(valueNoise2(x*.06,y*.06,seed+1)*1.3-.3+valueNoise2(x*.3,y*.3,seed+2)*.35+d*.25,0,1));
    for(const s of stains){const r=Math.hypot(x-s.x,y-s.y)/s.r+(valueNoise2(x*.2,y*.2,seed+4)-.5)*.5;
      if(r<1)c=mix3(c,[128,86,44],s.a*(r>.82?1.5:.6));}
    if(edge<7)c=mix3(c,[104,66,34],clamp((1-edge/7)*.75+d*.2,0,1));
    if(y===62+Math.round(x*.03))c=mix3(c,LIGHT,.35);
    if(y===63+Math.round(x*.03))c=mix3(c,INK,.18);
    const i=(y*W+x)*4,g=valueNoise2(x*1.3,y*1.3,seed+3)*14-7+d*8;
    img[i]=c[0]+g;img[i+1]=c[1]+g;img[i+2]=c[2]+g;img[i+3]=255;
  }
  const block=(x0,y0,x1,y1,c,a)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)put(x,y,c,a)};
  const ink=enemy?RED:INK;
  if(enemy){
    block(7,8,88,16,RED,.92);
    write(put,'ENEMY OF THE STATE',10,[240,214,160]);
  }
  write(put,'WANTED',enemy?19:10,ink,{big:true,scale:2});
  // the portrait in its frame
  const fx=16,fw=64,fy=enemy?35:27,fh=enemy?56:63,draw=portrait(F,seed%9973),dy=enemy?-4:0;
  block(fx-2,fy-2,fx+fw+1,fy+fh+1,ink,.9);
  block(fx-1,fy-1,fx+fw,fy+fh,[206,172,112],1);
  const cells=[];
  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++)cells.push(draw(x+.5,y+.5-dy,BAYER[(y&3)*4+(x&3)]));
  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){
    const d=BAYER[(y&3)*4+(x&3)],i=y*fw+x;
    let c=cells[i];
    if(c){
      c=mix3(c,[luma(c)*1.12,luma(c)*.94,luma(c)*.7],.14);
      if(x&&!cells[i-1]||x<fw-1&&!cells[i+1]||y&&!cells[i-fw])c=mix3(c,DEEP,.62);
    }else{
      const lit=1-Math.hypot(x-20,y-18)/58+valueNoise2(x*.12,y*.12,seed+8)*.3-.15;
      c=mix3(enemy?[92,42,30]:[96,68,42],enemy?[190,122,82]:[200,166,108],clamp(Math.round(lit*5+d)/5,0,1));
      if(x>0&&y>2&&cells[i-2*fw-2])c=mix3(c,DEEP,.3);
    }
    const q=v=>Math.round((v+d*10)/12)*12;
    put(fx+x,fy+y,[q(c[0]),q(c[1]),q(c[2])]);
  }
  // name, crimes and reward
  const big=textWidth(who,true)<=84,two=big?[who]:wrap(who,84,1);
  write(put,two[0],big?94:95,INK,{big});
  block(20,102,75,102,ink,.55);
  // too many crimes: drop whole ones from the end and say there are more
  const items=list.split(', '),squash=l=>l.join('').replace(/ /g,'');
  let shown=list,lines=wrap(list,84,2);
  while(items.length>1&&squash(lines)!==shown.replace(/ /g,'')){items.pop();shown=items.join(', ')+', ETC.';lines=wrap(shown,84,2)}
  lines.forEach((l,i)=>write(put,l,(lines.length>1?104:107)+i*6,enemy?[112,30,22]:INK));
  const reward=gems+' GEMS';
  write(put,reward,116,ink,{big:textWidth(reward,true)<=84});
  if(enemy){   // a rubber stamp, slammed on crooked
    const label='TRAITOR',mask=new Set();
    write((x,y)=>mask.add(x+','+y),label,0,null);
    for(let v=-6;v<=6;v++)for(let u=-17;u<=17;u++){
      const x=61+u,y=fy+fh-6+v+Math.round(u/9),rim=Math.abs(v)>4||Math.abs(u)>15,text=mask.has((u+48)+','+(v+2));
      if(!rim&&!text)put(x,y,[232,204,150],.85);
      else if(text||valueNoise2(u*.7,v*.7,seed+9)<.82)put(x,y,[166,26,18]);
    }
  }
  // the nail it hangs from
  for(let y=-3;y<=4;y++)for(let x=-3;x<=4;x++){
    const r=Math.hypot(x,y),shadow=Math.hypot(x-1.4,y-1.6);
    if(r<2.6)put(47+x,5+y,x+y<-1?[196,188,170]:r>1.7?[40,34,32]:[104,94,86]);
    else if(shadow<2.6)put(47+x,5+y,INK,.45);
  }
  const cv=canvas||document.createElement('canvas');
  cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),out=g.createImageData(W,H);
  out.data.set(img);g.putImageData(out,0,0);
  return cv;
}
