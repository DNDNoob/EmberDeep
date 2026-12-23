// The hamlet's model kit: one shared procedural village material and a small flat-shaded geometry builder.
// Surface detail is chosen per vertex by the float attribute aKind:
//   0 none, 1 plaster, 2 timber, 3 thatch, 4 rubble stone, 5 slate/shingle, 6 cobbles, 7 grass/earth, 8 cloth
// Colors are vertex colors. Patterns live in object space (meters), so they stick to walls, shutters and limbs alike.
// Timber grain runs along the vertex attribute aAxis (vertical where it is absent or zero). Between two kinds on one triangle (ground
// meshes: cobbles 6 next to grass 7) the edge is broken up with noise, so a worn lane edge only needs per-vertex kinds.
import * as THREE from 'three';
import {HASH21, VNOISE2, HASH31, VNOISE3} from '../lib/glsl.js';
import {mulberry32} from '../lib/rng.js';
import {clamp} from '../lib/math.js';

/* ---------- two tileable detail maps, drawn once at load: mipmaps and anisotropy keep the stones and blades steady far away ---------- */
function dataTexture(size, data) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}
// cobbles, 4 m square: r = the stone's own brightness, g = 1 on a stone and 0 in the joint, b = height, a = warm or cool stone
function cobbleTexture(size = 1024) {
  const N = 14, rnd = mulberry32(8123), pts = [];
  for (let i = 0; i < N * N; i++) pts.push([0.15 + 0.7 * rnd(), 0.15 + 0.7 * rnd(), rnd(), rnd()]);
  const d = new Uint8Array(size * size * 4), wob = 0.055;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let u = x / size * N, v = y / size * N;
    u += Math.sin(y / size * Math.PI * 2 * 11 + 1.3) * wob + Math.sin(x / size * Math.PI * 2 * 17) * wob * 0.5;
    v += Math.sin(x / size * Math.PI * 2 * 9) * wob + Math.sin(y / size * Math.PI * 2 * 19 + 2.0) * wob * 0.5;
    const cx = Math.floor(u), cy = Math.floor(v), fx = u - cx, fy = v - cy;
    let a = 9, b = 9, best = null;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[((cy + j + N * 4) % N) * N + (cx + i + N * 4) % N], dx = i + p[0] - fx, dy = j + p[1] - fy, q = dx * dx + dy * dy;
      if (q < a) { b = a; a = q; best = p; } else if (q < b) b = q;
    }
    const e = Math.sqrt(b) - Math.sqrt(a), stone = clamp((e - 0.06) / 0.1, 0, 1), o = (y * size + x) * 4;
    d[o] = best[2] * 255; d[o + 1] = stone * 255; d[o + 2] = Math.sqrt(clamp(e, 0, 0.45) / 0.45) * (1 - 0.25 * a) * 255; d[o + 3] = best[3] * 255;
  }
  return dataTexture(size, d);
}
// grass, 2 m square, thousands of short blades: r = blade light (mean near 0.5), g = dry straw tips
function grassTexture(size = 1024) {
  const rnd = mulberry32(5519), d = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { d[i * 4] = 92; d[i * 4 + 3] = 255; }
  const n = Math.round(size * size / 55);
  for (let i = 0; i < n; i++) {
    let x = rnd() * size, y = rnd() * size;
    const a = rnd() * Math.PI * 2, len = size / 1024 * (12 + rnd() * 24), bend = (rnd() - 0.5) * 0.09, lit = 45 + rnd() * 190, dry = rnd() < 0.09 ? 255 : 0, w = size > 700 ? 2 : 1;
    let dir = a;
    for (let s = 0; s < len; s++) {
      dir += bend; x += Math.cos(dir); y += Math.sin(dir);
      const k = s / len;
      for (let q = 0; q < (k > 0.65 ? 1 : w); q++) {
        const px = ((Math.floor(x) + q) % size + size) % size, py = (Math.floor(y) % size + size) % size, o = (py * size + px) * 4;
        d[o] = Math.min(255, lit * (0.55 + 0.75 * k)); d[o + 1] = dry * k;
      }
    }
  }
  return dataTexture(size, d);
}
let maps = null;
export function villageMaps() { return maps ||= {cobble: {value: cobbleTexture()}, grass: {value: grassTexture()}}; }

const PARS = `
varying vec3 vOP; varying vec3 vAx; varying float vKind; varying vec3 vPave;
uniform sampler2D uCobTex, uGrassTex; uniform float uLift;
${HASH21}
${VNOISE2}
${HASH31}
${VNOISE3}
float hvH=0.0;
// nearest and second nearest jittered cell point: x=F1, y=F2, z=cell hash
vec3 hvCells(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.0,b=8.0,id=0.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g;float h=hash21(c);
    vec2 r=g+0.15+0.7*vec2(h,hash21(c+19.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;id=hash21(c+5.3);}else if(d<b){b=d;}}
  return vec3(sqrt(a),sqrt(b),id);}
// 1 while a feature of size s (meters) is well above the pixel size, 0 once it would shimmer
float hvFade(float px,float s){return 1.0-smoothstep(s*0.22,s*0.7,px);}
`;

const BODY = `
{
  vec3 op=vOP, dx=dFdx(op), dy=dFdy(op);
  vec3 fn=normalize(cross(dx,dy));
  vec3 tg=abs(fn.y)>0.94?vec3(1.0,0.0,0.0):normalize(cross(vec3(0.0,1.0,0.0),fn));
  vec3 bt=cross(fn,tg);
  vec2 uv=vec2(dot(op,tg),dot(op,bt));
  float px=max(length(dx),length(dy));
  float k=vKind;
  if(abs(k-floor(k+0.5))>0.02) k+=(vnoise3(op*3.1)-0.5)*0.55+(vnoise3(op*11.0)-0.5)*0.3;
  int kind=int(floor(k+0.5));
  vec3 c=diffuseColor.rgb; float h=0.0;
  if(kind==1){ // plaster: trowel marks, stains, chipped patches showing the daub underneath
    float f1=hvFade(px,0.3), f2=hvFade(px,0.03);
    float big=vnoise3(op*0.9+3.1), mid=vnoise3(op*3.7);
    c*=0.86+0.2*big+0.12*(mid-0.5);
    float chipN=vnoise3(op*1.7+11.0)*0.72+vnoise3(op*7.5)*0.28*f1+0.14*(1.0-f1);
    float whole=step(0.5,dot(vAx,vAx));
    float chip=smoothstep(0.745,0.77,chipN)*(1.0-whole);
    float lip=smoothstep(0.72,0.745,chipN)*(1.0-chip)*(1.0-whole);
    c=mix(c,c*vec3(0.62,0.47,0.36)*(0.8+0.4*vnoise3(op*23.0)*f2),chip);
    c*=1.0+0.12*lip;
    c*=1.0-0.28*(1.0-smoothstep(0.45,1.25,op.y+0.35*mid))*step(-0.5,op.y);
    float grain=vnoise2(uv*38.0);
    c*=1.0+(grain-0.5)*0.12*f2;
    h=(vnoise2(uv*4.5)*0.010+mid*0.006)*f1+grain*0.0018*f2-chip*0.012*f1;
  } else if(kind==2){ // timber: long grain, checks and knots along aAxis
    vec3 a=dot(vAx,vAx)<0.01?vec3(0.0,1.0,0.0):normalize(vAx);
    float al=dot(op,a); vec3 cr=op-a*al;
    float f1=hvFade(px,0.05), f2=hvFade(px,0.018);
    float g1=vnoise3(cr*26.0+a*al*1.6), g2=vnoise3(cr*70.0+a*al*5.0);
    float crack=smoothstep(0.70,0.78,vnoise3(cr*34.0+a*al*0.9+7.0))*f1;
    c*=0.82+0.34*vnoise3(op*1.4)+(g1-0.5)*0.55*f1+(g2-0.5)*0.3*f2;
    c*=1.0-0.55*crack;
    h=(g1*0.008)*f1+g2*0.0025*f2-crack*0.008;
  } else if(kind==3){ // thatch: straw strands running down the slope, clumped
    float f1=hvFade(px,0.035), f2=hvFade(px,0.16);
    float wob=vnoise2(uv*vec2(5.0,2.0))*0.6;
    float st=vnoise2(vec2(uv.x*48.0+wob*5.0,uv.y*4.0));
    float st2=vnoise2(vec2(uv.x*27.0-wob*3.0+uv.y*5.0,uv.y*7.5+31.0));
    float clump=vnoise2(vec2(uv.x*7.0+wob,uv.y*2.6));
    float moss=smoothstep(0.66,0.84,vnoise3(op*1.15+4.0));
    c*=0.72+0.6*clump*f2+0.3*(1.0-f2)+((st-0.5)*0.95+(st2-0.5)*0.7)*f1;
    c=mix(c,c*vec3(0.66,0.86,0.45),moss*0.75);
    c*=0.88+0.24*vnoise3(op*0.6);
    h=(st*0.012+st2*0.009)*f1+clump*0.028*f2;
  } else if(kind==4 && dot(vAx,vAx)>0.25){ // one dressed or field stone: pitted grain, lichen, no joints of its own
    float f1=hvFade(px,0.09), f2=hvFade(px,0.025);
    float big=vnoise3(op*4.5), pit=vnoise3(op*17.0), fine=vnoise3(op*55.0);
    c*=0.84+0.3*big+(pit-0.5)*0.26*f1+(fine-0.5)*0.2*f2;
    c=mix(c,c*vec3(1.25,1.22,0.92),smoothstep(0.66,0.74,vnoise3(op*6.5+3.0))*0.6);
    c=mix(c,c*vec3(0.62,0.82,0.45),smoothstep(0.58,0.8,vnoise3(op*1.6+8.0))*(1.0-smoothstep(0.1,1.1,op.y))*0.8);
    h=big*0.014+pit*0.007*f1+fine*0.002*f2;
  } else if(kind==4){ // rubble stone: irregular blocks, wide pale mortar
    float f1=hvFade(px,0.11);
    vec2 p=uv*vec2(3.1,4.6)+vec2(vnoise2(uv*5.0),vnoise2(uv*5.0+9.0))*0.45;
    vec3 w=hvCells(p);
    float e=w.y-w.x;
    float stone=smoothstep(0.05,0.13,e);
    vec3 tint=mix(vec3(1.10,1.0,0.86),vec3(0.86,0.93,1.06),step(0.55,w.z))*(0.66+0.62*fract(w.z*7.31));
    vec3 sc=c*tint*(0.85+0.3*vnoise3(op*14.0));
    vec3 mort=c*vec3(1.16,1.08,0.92)*(0.9+0.2*vnoise3(op*40.0));
    c=mix(c*0.99,mix(mort,sc,stone),f1);
    c*=1.0-0.16*(1.0-smoothstep(0.13,0.3,e))*stone*f1;
    c=mix(c,c*vec3(0.62,0.82,0.45),smoothstep(0.58,0.8,vnoise3(op*1.6+8.0))*(1.0-smoothstep(0.1,1.1,op.y))*0.8);
    h=(sqrt(clamp(e,0.0,0.55))*0.05+vnoise3(op*17.0)*0.008)*f1;
  } else if(kind==5){ // slate and shingle: staggered tiles, each lapping the one below
    float f1=hvFade(px,0.09);
    float vv=uv.y/0.19+(vnoise2(uv*vec2(2.4,0.7))-0.5)*0.35;
    float row=floor(vv), fr=fract(vv);
    float uu=uv.x/0.24+hash21(vec2(row,3.0))+(vnoise2(vec2(uv.x*3.0,row))-0.5)*0.35;
    float col=floor(uu), fc=fract(uu);
    float id=hash21(vec2(col,row));
    float gap=1.0-smoothstep(0.0,0.07,min(fc,1.0-fc));
    float round_=smoothstep(0.0,0.14,fr-0.16*pow(abs(fc-0.5)*2.0,3.0));
    vec3 tc=c*(0.68+0.62*id)*mix(vec3(1.0),vec3(1.12,0.95,0.86),step(0.72,fract(id*9.7)));
    tc*=1.0-0.42*gap;
    tc*=1.0-0.5*smoothstep(0.7,1.0,fr);
    tc*=mix(0.45,1.0,round_);
    tc*=1.0+0.22*(1.0-smoothstep(0.1,0.28,fr))*round_;
    c=mix(c*0.88,tc,f1);
    float moss=smoothstep(0.63,0.82,vnoise3(op*1.3+2.0)+0.15*vnoise3(op*9.0));
    c=mix(c,vec3(0.07,0.11,0.025)*(0.7+0.8*vnoise3(op*31.0)),moss*0.75);
    h=((1.0-fr)*0.022*round_-gap*0.008)*f1;
  } else if(kind==6){ // cobbles: rounded setts in dark earth
    float f1=hvFade(px,0.12);
    vec2 p=uv*3.7+vec2(vnoise2(uv*3.0),vnoise2(uv*3.0+4.0))*0.5;
    vec3 w=hvCells(p);
    float e=w.y-w.x;
    float stone=smoothstep(0.06,0.2,e);
    vec3 tint=mix(vec3(1.12,1.0,0.86),vec3(0.88,0.95,1.08),step(0.6,w.z))*(0.7+0.6*fract(w.z*5.7));
    vec3 sc=c*tint*(0.82+0.36*vnoise3(op*19.0));
    vec3 soil=c*vec3(0.42,0.36,0.26)*(0.8+0.5*vnoise3(op*26.0));
    soil=mix(soil,vec3(0.06,0.10,0.02),smoothstep(0.55,0.75,vnoise3(op*1.9+5.0)));
    c=mix(c*0.86,mix(soil,sc,stone),f1);
    c*=0.85+0.3*vnoise3(op*0.45);
    h=(sqrt(clamp(e,0.0,0.6))*0.06+vnoise3(op*21.0)*0.006)*f1;
  } else if(kind==7){ // grass and earth: blades up close, patches far off; aPave lays the cobbles and paths over it
    float f2=hvFade(px,0.35);
    float big=vnoise3(op*0.22), mid=vnoise3(op*1.3+17.0), tuft=vnoise3(op*6.0);
    vec2 gp=abs(fn.y)>0.6?op.xz:uv, gx=abs(fn.y)>0.6?dx.xz:vec2(dot(dx,tg),dot(dx,bt)), gy=abs(fn.y)>0.6?dy.xz:vec2(dot(dy,tg),dot(dy,bt));
    vec4 g1=textureGrad(uGrassTex,gp*0.5,gx*0.5,gy*0.5);
    mat2 rot=mat2(0.8,-0.6,0.6,0.8);
    vec4 g2=textureGrad(uGrassTex,rot*gp*0.17+0.31,rot*gx*0.17,rot*gy*0.17);
    c=mix(c*vec3(0.74,0.86,0.8),c*vec3(1.35,1.18,0.7),smoothstep(0.3,0.7,big));
    c*=0.76+0.48*mid+(tuft-0.5)*0.3*f2;
    c*=1.0+(g1.r-0.43)*1.25+(g2.r-0.43)*0.55;
    c=mix(c,c*vec3(1.6,1.35,0.6),clamp(g1.g*1.4,0.0,1.0)*0.6);
    float bare=smoothstep(0.66,0.78,vnoise3(op*0.75+31.0)+0.12*(tuft-0.5));
    c=mix(c,vec3(0.16,0.095,0.045)*(0.75+0.5*tuft),bare*0.8);
    h=tuft*0.02*f2+(g1.r-0.4)*0.012*hvFade(px,0.04);
    if(vPave.x+vPave.y>0.002){
      vec2 p=op.xz;
      vec2 warp=vec2(vnoise2(p*0.6),vnoise2(p*0.6+7.0))*0.16;
      vec2 q=(p+warp)*0.25;
      vec4 st=textureGrad(uCobTex,q,dx.xz*0.25,dy.xz*0.25);
      vec4 far4=textureGrad(uCobTex,q.yx*0.31+0.37,dx.zx*0.0775,dy.zx*0.0775);
      float n=(vnoise2(p*1.7)-0.5)*0.6+(vnoise2(p*5.3)-0.5)*0.28;
      // trodden earth paths
      float ds=(vPave.y-0.5)*2.0+n*1.1, dw=max(fwidth(ds),0.14);
      float dm=smoothstep(-dw,dw,ds);
      vec3 earth=vec3(0.17,0.105,0.052)*(0.72+0.34*mid+0.3*tuft*f2)*mix(1.0,0.55+0.9*far4.r,far4.g*0.5)*(1.0+(st.r-0.5)*0.35*st.g);
      c=mix(c,earth*vPave.z,dm);
      h=mix(h,st.b*0.006*hvFade(px,0.1),dm);
      // cobbles: whole stones come and go along the worn edge, grass in the joints there
      float cs=(vPave.x-0.5)*2.0+n+(st.a-0.5)*0.55, cw=max(fwidth(cs),0.03);
      float cm=smoothstep(-cw,cw,cs);
      vec3 tint=mix(vec3(1.12,1.0,0.86),vec3(0.88,0.95,1.08),smoothstep(0.45,0.75,st.a))*(0.62+0.76*st.r);
      vec3 base=vec3(0.262,0.212,0.158);
      vec3 sc=base*tint*(0.84+0.32*mix(0.5,vnoise3(op*19.0),hvFade(px,0.05)));
      vec3 soil=base*vec3(0.4,0.34,0.25)*(0.8+0.4*tuft);
      soil=mix(soil,vec3(0.06,0.10,0.02),max(smoothstep(0.55,0.75,vnoise3(op*1.9+5.0)),1.0-smoothstep(0.05,0.55,cs)));
      vec3 cob=mix(soil,sc,st.g);
      // a coarser set of joints and patches that carries on when the small ones have averaged out
      float fw=smoothstep(0.035,0.2,sqrt(length(dx.xz)*length(dy.xz)));
      cob*=mix(1.0,(0.66+0.44*far4.g)*(0.8+0.42*far4.r),fw);
      cob*=0.85+0.3*vnoise3(op*0.45);
      c=mix(c,cob*vPave.z,cm);
      h=mix(h,(st.b*0.034+vnoise3(op*21.0)*0.004)*hvFade(px,0.13),cm);
    }
  } else if(kind==8){ // cloth: soft weave and wear
    float f2=hvFade(px,0.014);
    float wv=sin(uv.x*520.0)*sin(uv.y*520.0);
    c*=0.88+0.24*vnoise3(op*6.0)+0.09*wv*f2+(vnoise3(op*38.0)-0.5)*0.18*hvFade(px,0.04);
    h=vnoise3(op*11.0)*0.006*hvFade(px,0.08);
  }
  diffuseColor.rgb=c; hvH=h;
}
`;

const BUMP = `
{
  vec3 sp=-vViewPosition, sx=dFdx(sp), sy=dFdy(sp);
  vec3 r1=cross(sy,normal), r2=cross(normal,sx);
  float det=dot(sx,r1);
  vec3 grad=sign(det)*(dFdx(hvH)*r1+dFdy(hvH)*r2);
  if(abs(det)>1e-12) normal=normalize(abs(det)*normal-grad);
}
`;

function makeMaterial(rim) {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.93, metalness: 0});
  const uRim = {value: new THREE.Color(rim ?? 0)}, uLift = {value: 0};
  m.userData.rim = uRim;
  m.userData.lift = uLift;   // a little of the surface's own color, for walls that must not go black in shade
  m.onBeforeCompile = sh => {
    const M = villageMaps();
    sh.uniforms.uRim = uRim; sh.uniforms.uLift = uLift; sh.uniforms.uCobTex = M.cobble; sh.uniforms.uGrassTex = M.grass;
    sh.vertexShader = 'attribute float aKind; attribute vec3 aAxis; attribute vec3 aPave; varying vec3 vOP; varying vec3 vAx; varying float vKind; varying vec3 vPave;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP=position; vAx=aAxis; vKind=aKind; vPave=aPave;');
    sh.fragmentShader = PARS + (rim != null ? 'uniform vec3 uRim;\n' : '') + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + BODY)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + 'totalEmissiveRadiance+=diffuseColor.rgb*uLift;\n' + (rim != null ? 'totalEmissiveRadiance+=uRim*pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.3)*(0.45+0.55*clamp(normal.y*0.8+0.6,0.0,1.0));' : ''));
  };
  m.customProgramCacheKey = () => rim != null ? 'hamlet-village-rim' : 'hamlet-village';
  return m;
}

let shared = null;
/** The shared village material. {unique:true} gives a fresh one; {rim:hex} adds a soft edge light (userData.rim.value). */
export function villageMaterial({unique = false, rim} = {}) {
  if (unique || rim != null) return makeMaterial(rim);
  if (!shared) { shared = makeMaterial(); shared.userData.shared = true; shared.dispose = () => {}; }
  return shared;
}

/* ---------- geometry builder ---------- */
const colorCache = new Map(), tmpC = new THREE.Color();
/** linear RGB triple for an sRGB hex, optionally scaled */
export function rgb(hex, f = 1) {
  if (Array.isArray(hex)) return f === 1 ? hex : [hex[0] * f, hex[1] * f, hex[2] * f];
  let c = colorCache.get(hex);
  if (!c) { tmpC.setHex(hex); colorCache.set(hex, c = [tmpC.r, tmpC.g, tmpC.b]); }
  return f === 1 ? c : [c[0] * f, c[1] * f, c[2] * f];
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const vec = p => Array.isArray(p) ? V3(p[0], p[1], p[2]) : p;
export {V3, vec};

export class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.a = []; this.flat = []; }
  get triangles() { return this.p.length / 9; }
  // one vertex; n may be null (flat normal, filled in by tri)
  _v(p, n, c, k, a) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c[0], c[1], c[2]); this.k.push(k); this.a.push(a ? a.x : 0, a ? a.y : 0, a ? a.z : 0); }
  /** counter-clockwise seen from the front. color may be one value or three */
  tri(a, b, c, color, kind = 0, axis = null, normals = null) {
    a = vec(a); b = vec(b); c = vec(c);
    const fn = V3(0, 0, 0).subVectors(b, a).cross(V3(0, 0, 0).subVectors(c, a));
    if (fn.lengthSq() < 1e-14) return;
    fn.normalize();
    const col = Array.isArray(color) && Array.isArray(color[0]) ? color : null, one = col ? null : rgb(color);
    const pts = [a, b, c];
    for (let i = 0; i < 3; i++) this._v(pts[i], normals ? normals[i] : fn, col ? col[i] : one, kind, axis);
    this.flat.push(!normals);
  }
  quad(a, b, c, d, color, kind = 0, axis = null) {
    const col = Array.isArray(color) && Array.isArray(color[0]) ? color : null;
    this.tri(a, b, c, col ? [col[0], col[1], col[2]] : color, kind, axis);
    this.tri(a, c, d, col ? [col[0], col[2], col[3]] : color, kind, axis);
  }
  /** a tiny faceted bloom or bud: 8 triangles */
  gem(at, r, color, kind = 0) {
    const C = vec(at), p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map(([x, y, z]) => V3(x, y, z).add(C)), t = V3(0, r * 0.8, 0).add(C), b = V3(0, -r * 0.6, 0).add(C);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.tri(p[i], t, p[j], color, kind); this.tri(p[i], p[j], b, color, kind); }
  }
  /** both windings: leaves, cloth flaps, grass */
  leaf(a, b, c, color, kind = 0) { this.tri(a, b, c, color, kind); this.tri(a, c, b, color, kind); }
  /** a polygon of a convex solid: oriented away from `inside` */
  face(pts, inside, color, kind = 0, axis = null) {
    const n = V3(0, 0, 0).subVectors(pts[1], pts[0]).cross(V3(0, 0, 0).subVectors(pts[2], pts[0]));
    const m = V3(0, 0, 0); for (const p of pts) m.add(p); m.divideScalar(pts.length).sub(inside);
    const list = n.dot(m) < 0 ? pts.slice().reverse() : pts;
    for (let i = 1; i + 1 < list.length; i++) this.tri(list[0], list[i], list[i + 1], color, kind, axis);
  }
  /**
   * Chamfered box. center [x,y,z], size [w,h,d], opts {ch: chamfer, rx, ry, rz, q: Quaternion, axis: grain axis in box space, jit, rnd}
   * jit moves each of the 8 corners by up to jit meters (needs rnd) so stones and planks are never true boxes.
   */
  box(center, size, color, kind = 0, o = {}) {
    const h = [size[0] / 2, size[1] / 2, size[2] / 2], ch = Math.min(o.ch ?? 0.02, h[0] * 0.7, h[1] * 0.7, h[2] * 0.7);
    const q = o.q || new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    const C = vec(center);
    // on stone (kind 4) an axis marks a single stone, shaded without mortar joints
    const axis = o.axis ? V3(o.axis[0], o.axis[1], o.axis[2]).applyQuaternion(q) : kind === 4 ? V3(1, 0, 0) : null;
    const jit = [];
    for (let i = 0; i < 8; i++) jit.push(o.jit ? [(o.rnd() - 0.5) * o.jit * 2, (o.rnd() - 0.5) * o.jit * 2, (o.rnd() - 0.5) * o.jit * 2] : [0, 0, 0]);
    const at = (ci, full) => {
      const s = [ci & 1 ? 1 : -1, ci & 2 ? 1 : -1, ci & 4 ? 1 : -1];
      const l = [0, 1, 2].map(j => s[j] * (ch > 0 && j !== full ? h[j] - ch : h[j]) + jit[ci][j]);
      return V3(l[0], l[1], l[2]).applyQuaternion(q).add(C);
    };
    for (let ax = 0; ax < 3; ax++) for (const sg of [0, 1]) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, base = sg << ax;
      this.face([at(base, ax), at(base | 1 << a1, ax), at(base | 1 << a1 | 1 << a2, ax), at(base | 1 << a2, ax)], C, color, kind, axis);
    }
    if (ch <= 0) return;
    for (let e = 0; e < 3; e++) {
      const a1 = (e + 1) % 3, a2 = (e + 2) % 3;
      for (const s1 of [0, 1]) for (const s2 of [0, 1]) {
        const c0 = s1 << a1 | s2 << a2, c1 = c0 | 1 << e;
        this.face([at(c0, a1), at(c1, a1), at(c1, a2), at(c0, a2)], C, color, kind, axis);
      }
    }
    for (let ci = 0; ci < 8; ci++) this.face([at(ci, 0), at(ci, 1), at(ci, 2)], C, color, kind, axis);
  }
  /**
   * A squared timber from p0 to p1: chamfered (8-sided) section w (across) by t (depth), optional bow [x,y,z] at mid span.
   * opts {ch, up:[x,y,z] section depth direction, bow, caps (end faces, off by default), taper}
   */
  beam(p0, p1, w, t, color, kind = 2, o = {}) {
    const a = vec(p0), b = vec(p1), dir = V3(0, 0, 0).subVectors(b, a);
    const len = dir.length(); if (len < 1e-4) return;
    dir.divideScalar(len);
    let up = o.up ? V3(o.up[0], o.up[1], o.up[2]) : (Math.abs(dir.z) > 0.9 ? V3(0, 1, 0) : V3(0, 0, 1));
    const side = V3(0, 0, 0).crossVectors(up, dir).normalize();
    up = V3(0, 0, 0).crossVectors(dir, side).normalize();
    const ch = Math.min(o.ch ?? 0.018, w * 0.3, t * 0.3), hw = w / 2, ht = t / 2;
    const sec = ch > 0 ? [[hw - ch, ht], [-hw + ch, ht], [-hw, ht - ch], [-hw, -ht + ch], [-hw + ch, -ht], [hw - ch, -ht], [hw, -ht + ch], [hw, ht - ch]] : [[hw, ht], [-hw, ht], [-hw, -ht], [hw, -ht]];
    const stations = o.bow ? [0, 0.5, 1] : [0, 1];
    const rings = stations.map(s => {
      const m = a.clone().lerp(b, s), bend = Math.sin(Math.PI * s), tp = 1 + ((o.taper ?? 1) - 1) * s;
      if (o.bow) m.add(V3(o.bow[0] * bend, o.bow[1] * bend, o.bow[2] * bend));
      return {m, pts: sec.map(([x, y]) => m.clone().addScaledVector(side, x * tp).addScaledVector(up, y * tp))};
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const A = rings[i], B = rings[i + 1], mid = A.m.clone().add(B.m).multiplyScalar(0.5);
      for (let j = 0; j < sec.length; j++) {
        const j2 = (j + 1) % sec.length;
        this.face([A.pts[j], A.pts[j2], B.pts[j2], B.pts[j]], mid, color, kind, dir);
      }
    }
    if (o.caps === true) {
      const center = a.clone().add(b).multiplyScalar(0.5);
      for (const r of [rings[0], rings[rings.length - 1]]) this.face(r.pts, center, rgb(color, 0.8), kind, dir);
    }
  }
  /** swept round tube through points with radii; smooth shading; capped with cones. opts {sides, kind, tip} */
  tube(points, radii, color, kind = 0, o = {}) {
    const P = points.map(vec), n = P.length, sides = o.sides || 6;
    let side = null;
    const rings = [];
    for (let i = 0; i < n; i++) {
      const d = V3(0, 0, 0).subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      if (!side) side = V3(0, 0, 0).crossVectors(d, Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0)).normalize();
      else side = side.clone().addScaledVector(d, -side.dot(d)).normalize();
      const up = V3(0, 0, 0).crossVectors(d, side);
      const r = Array.isArray(radii) ? radii[Math.min(i, radii.length - 1)] : radii;
      const nr = [], pt = [];
      for (let j = 0; j < sides; j++) {
        const t = j / sides * Math.PI * 2, v = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
        nr.push(v); pt.push(P[i].clone().addScaledVector(v, r));
      }
      rings.push({nr, pt, d, r});
    }
    const axis = V3(0, 0, 0).subVectors(P[n - 1], P[0]).normalize();
    for (let i = 0; i + 1 < n; i++) {
      const A = rings[i], B = rings[i + 1];
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        this.tri(A.pt[j], A.pt[k], B.pt[k], color, kind, axis, [A.nr[j], A.nr[k], B.nr[k]]);
        this.tri(A.pt[j], B.pt[k], B.pt[j], color, kind, axis, [A.nr[j], B.nr[k], B.nr[j]]);
      }
    }
    for (const [ri, s] of [[0, -1], [n - 1, 1]]) {
      const R = rings[ri]; if (R.r < 0.004) continue;
      const tip = P[ri].clone().addScaledVector(R.d, s * R.r * (o.tip ?? 0.5));
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        if (s > 0) this.tri(R.pt[j], R.pt[k], tip, color, kind, axis); else this.tri(R.pt[k], R.pt[j], tip, color, kind, axis);
      }
    }
  }
  /** surface of revolution about +y at `at`; profile [[r,y],...] bottom to top. opts {sides, flat, sx, sz, color(i)} */
  lathe(at, profile, color, kind = 0, o = {}) {
    const C = vec(at), sides = o.sides || 12, sx = o.sx ?? 1, sz = o.sz ?? 1;
    const ring = profile.map(([r, y], i) => {
      const pts = [], nrm = [];
      const p = profile[Math.max(0, i - 1)], q = profile[Math.min(profile.length - 1, i + 1)];
      const dr = q[0] - p[0], dy = q[1] - p[1];
      for (let j = 0; j < sides; j++) {
        const t = j / sides * Math.PI * 2 + (o.phase || 0), wob = o.wob ? o.wob(t, y) : 1;
        pts.push(V3(Math.sin(t) * r * sx * wob, y, Math.cos(t) * r * sz * wob).add(C));
        nrm.push(V3(Math.sin(t) * dy / sx, -dr, Math.cos(t) * dy / sz).normalize());
      }
      return {pts, nrm};
    });
    for (let i = 0; i + 1 < ring.length; i++) {
      const A = ring[i], B = ring[i + 1], col = o.color ? o.color(i) : color;
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        const nA = o.flat ? null : [A.nrm[j], A.nrm[k], B.nrm[k]], nB = o.flat ? null : [A.nrm[j], B.nrm[k], B.nrm[j]];
        this.tri(A.pts[j], A.pts[k], B.pts[k], col, kind, null, nA);
        this.tri(A.pts[j], B.pts[k], B.pts[j], col, kind, null, nB);
      }
    }
  }
  /** jittered low-poly ball (stones, pumpkins, loaves, leaves): radii [rx,ry,rz] */
  blob(at, radii, color, kind = 0, o = {}) {
    const C = vec(at), g = new THREE.IcosahedronGeometry(1, o.detail || 0), P = g.attributes.position;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    const seen = new Map(), pts = [];
    for (let i = 0; i < P.count; i++) {
      const key = P.getX(i).toFixed(3) + ',' + P.getY(i).toFixed(3) + ',' + P.getZ(i).toFixed(3);
      let v = seen.get(key);
      if (!v) {
        const j = o.jit && o.rnd ? 1 + (o.rnd() - 0.5) * o.jit * 2 : 1;
        const n = V3(P.getX(i) / radii[0], P.getY(i) / radii[1], P.getZ(i) / radii[2]).normalize().applyQuaternion(q);
        v = {p: V3(P.getX(i) * radii[0] * j, P.getY(i) * radii[1] * j, P.getZ(i) * radii[2] * j).applyQuaternion(q).add(C), n};
        seen.set(key, v);
      }
      pts.push(v);
    }
    for (let i = 0; i < pts.length; i += 3) this.tri(pts[i].p, pts[i + 1].p, pts[i + 2].p, color, kind, kind === 4 ? V3(1, 0, 0) : null, o.smooth ? [pts[i].n, pts[i + 1].n, pts[i + 2].n] : null);
    g.dispose();
  }
  /** add an sdf mesh {P,T} from sculpt.js with smooth normals; color(x,y,z) optional */
  mesh(m, color, kind = 0, axis = null) {
    const {P, T} = m, N = new Float32Array(P.length);
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
    }
    const V = [], Nn = [], C = [];
    for (let i = 0; i < P.length; i += 3) {
      V.push(V3(P[i], P[i + 1], P[i + 2])); Nn.push(V3(N[i], N[i + 1], N[i + 2]).normalize());
      C.push(typeof color === 'function' ? rgb(color(P[i], P[i + 1], P[i + 2], Nn[Nn.length - 1])) : rgb(color));
    }
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i], b = T[i + 1], c = T[i + 2];
      this.tri(V[a], V[b], V[c], [C[a], C[b], C[c]], kind, axis, [Nn[a], Nn[b], Nn[c]]);
    }
  }
  /** append another bag, moved by a Matrix4 */
  add(o, m) {
    const v = V3(0, 0, 0), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < o.p.length; i += 3) {
      v.fromArray(o.p, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromArray(o.n, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      v.fromArray(o.a, i).applyMatrix3(nm); if (v.lengthSq() > 0) v.normalize(); this.a.push(v.x, v.y, v.z);
    }
    for (const x of o.c) this.c.push(x);
    for (const x of o.k) this.k.push(x);
    for (const x of o.flat) this.flat.push(x);
  }
  /** multiply vertex colors by f(x,y,z,nx,ny,nz): baked grime and occlusion. from = first vertex to touch */
  shade(f, from = 0) {
    const {p, n, c} = this;
    for (let i = from * 3; i < p.length; i += 3) {
      const m = f(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]);
      c[i] *= m; c[i + 1] *= m; c[i + 2] *= m;
    }
  }
  get vertices() { return this.p.length / 3; }
  /** move vertices (from index `from`) through warp(vector3); flat triangles get fresh normals */
  warp(fn, from = 0) {
    const {p, n} = this, v = V3(0, 0, 0);
    for (let i = from * 3; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]); fn(v); p[i] = v.x; p[i + 1] = v.y; p[i + 2] = v.z; }
    const a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0);
    for (let t = Math.ceil(from / 3); t < this.flat.length; t++) {
      if (!this.flat[t]) continue;
      a.fromArray(p, t * 9); b.fromArray(p, t * 9 + 3).sub(a); c.fromArray(p, t * 9 + 6).sub(a); b.cross(c).normalize();
      for (let q = 0; q < 3; q++) { n[t * 9 + q * 3] = b.x; n[t * 9 + q * 3 + 1] = b.y; n[t * 9 + q * 3 + 2] = b.z; }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('aAxis', new THREE.Float32BufferAttribute(this.a, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  mesh3(material = villageMaterial()) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

/** An unlit vertex-colored material for panes, embers and flames: scale its color to light it. One per model instance. */
export const paneMaterial = (o = {}) => new THREE.MeshBasicMaterial({vertexColors: true, ...o});
/** pose() takes pose(t,{...}); a bare number or nothing means defaults */
export const opts = o => o && typeof o === 'object' ? o : {};

/**
 * Unlit panes (windows, flames, embers) with a dark and a lit color per vertex. add(pts, dark, lit, group) pts counter-clockwise;
 * set(group, level) blends that group. One mesh and one material per model instance.
 */
export class Panes {
  constructor() { this.p = []; this.d = []; this.l = []; this.g = {}; this.level = {}; }
  add(pts, dark, lit, group = 'lit') {
    const start = this.p.length / 3, P = pts.map(vec);
    for (let i = 1; i + 1 < P.length; i++) for (const k of [0, i, i + 1]) {
      this.p.push(P[k].x, P[k].y, P[k].z);
      this.d.push(...rgb(Array.isArray(dark) ? dark[k] : dark));
      // lit: one hex, an rgb triple, or per-vertex [hex, brightness] pairs
      this.l.push(...(!Array.isArray(lit) ? rgb(lit) : Array.isArray(lit[0]) ? rgb(lit[k][0], lit[k][1]) : lit));
    }
    (this.g[group] ||= []).push([start, this.p.length / 3]);
  }
  warp(fn) { const v = V3(0, 0, 0); for (let i = 0; i < this.p.length; i += 3) { v.fromArray(this.p, i); fn(v); this.p[i] = v.x; this.p[i + 1] = v.y; this.p[i + 2] = v.z; } }
  mesh(o) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.d.slice(), 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    this.m = new THREE.Mesh(g, paneMaterial(o));
    return this.m;
  }
  set(group, level) {
    if (this.level[group] === level || !this.m) return;
    this.level[group] = level;
    const a = this.m.geometry.attributes.color, c = a.array;
    for (const [s, e] of this.g[group] || []) for (let i = s * 3; i < e * 3; i++) c[i] = this.d[i] + (this.l[i] - this.d[i]) * level;
    a.needsUpdate = true;
  }
}
