// One description of the waves that roll into the bay, read by the water surface (height and foam) and by the sand (wet line and shine).
// uShoreT: r signed distance to the waterline (sea positive), g ground height, b openness to the ocean swell, a distance inside the outer coast
export const SHORE=`
uniform sampler2D uShoreT;
#ifdef LAKE
// r distance to the waterline (water positive), g ground height, b openness, a how far the waterline moves per meter of tide. r and g come back as of this tide.
uniform vec4 uMap;uniform float uTide,uSurf;
// (the picture may hold a second, coarser block for the land round uMap: its place in meters, and where in the picture it is; uBlockUV.y is what uMap's own takes of the height)
uniform vec4 uBlock,uBlockUV;
vec4 shoreAt(vec2 p){vec2 u=(p-uMap.xy)/uMap.z+0.5;if(any(greaterThan(abs(u-0.5),vec2(0.4995)))){vec2 q=(p-uBlock.xy)/uBlock.zw;if(any(greaterThan(abs(q-0.5),vec2(0.4995))))return vec4(400.0,-30.0,1.0,0.0);u=uBlockUV.xy+q*uBlockUV.zw;}else u.y*=uBlockUV.y;
  vec4 s=textureLod(uShoreT,u,0.0);s.r-=uTide*s.a;s.g-=uTide;return s;}
const float WT=6.0,WL=9.0;
#else
vec4 shoreAt(vec2 p){return textureLod(uShoreT,p/768.0+0.5,0.0);}
const float WT=8.5,WL=13.0;
#endif
float wavePhase(vec2 p){return uTime/WT+in2(p*0.028)*1.15+in2(p*0.09+4.0)*0.22;}
float waveAmp(float id,vec2 p){float a=0.55+0.45*fract(sin(id*91.7)*437.5)+0.35*(in2(p*0.05+id*7.0)-0.5);
#ifdef LAKE
  a*=uSurf;
#endif
  return a;}
// how far the sheet of water climbs: fast up, slow back
float runup(float f){return f<0.30?sin(f/0.30*1.5708):pow(max(cos((f-0.30)/0.70*1.5708),0.0),1.25);}
float sheet(vec2 p,out float f,out float amp){float ph=wavePhase(p);f=fract(ph);amp=waveAmp(floor(ph),p);return -0.09+0.36*amp*runup(f);}
// surface height from the shore waves and, in y, how much of it is breaking
vec3 breaker(vec2 p,float d,float open){
  float ph=wavePhase(p),c=d/WL+ph,k=fract(c),id=floor(c),amp=waveAmp(id,p),x=(k<0.5?k:k-1.0)*WL;
  float A=0.42*amp*smoothstep(58.0,9.0,d)*smoothstep(-1.0,3.5,d);
#ifdef LAKE
  A*=open;
#endif
  float h=A*exp(-pow(x/(x<0.0?mix(1.1,0.7,smoothstep(16.0,5.0,d)):2.9),2.0));
  float br=smoothstep(17.0,7.0,d)*smoothstep(-2.0,1.0,d)*smoothstep(0.55,0.9,amp+0.25*in2(p*0.13+id));
  float foam=br*smoothstep(-1.15,-0.35,x)*(x<0.0?1.0:exp(-x*0.42));
#ifdef LAKE
  foam*=open;br*=open;
#endif
  float f,am,s=sheet(p,f,am);float near=smoothstep(7.0,0.5,d);
  return vec3(mix(h-A*0.18,s+h*0.35,near),foam,br*exp(-max(x,0.0)*0.16)*step(0.0,x+1.0));
}`;
