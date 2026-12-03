import * as THREE from 'three';

// The orbital scene is drawn first. This layer scatters its light while the foreground depth
// buffer keeps the haze behind terrain, buildings, clouds, and the ship.
const climates={
  city:{horizon:0x789daf,zenith:0x21446c,dusk:0xc97355,night:0x172642,dayLight:0xffdfbb,sky:0xaedaf7,ground:0x627778,power:2.15,fill:.84,veil:.88},
  jungle:{horizon:0x8fa999,zenith:0x1d5364,dusk:0xad816b,night:0x102b38,dayLight:0xffe0a0,sky:0xadf5e4,ground:0x67553a,power:2.4,fill:1.2,veil:.96},
  desert:{horizon:0xdeaf91,zenith:0x375877,dusk:0xc76b4c,night:0x242641,dayLight:0xffd6a1,sky:0xffd8b5,ground:0x6b3c38,power:2.04,fill:.93,veil:.92},
  aurelia:{horizon:0xb3a4be,zenith:0x254c78,dusk:0xc47767,night:0x192847,dayLight:0xffd1a2,sky:0xd4ecff,ground:0xa67569,power:2.19,fill:1.06,veil:.81}
};
const color=hex=>({value:new THREE.Color(hex)});
const {lerp,smoothstep}=THREE.MathUtils;

export function createKeplerAtmosphere(parent,world,fog){
  const profile=climates[world];
  const nightSky=new THREE.Color(profile.night),fogDay=fog?.color.clone();
  const uniforms={
    primary:{value:new THREE.Vector3()},secondary:{value:new THREE.Vector3()},
    daylight:{value:1},twilight:{value:0},time:{value:0},veil:{value:profile.veil},strength:{value:1},
    horizon:color(profile.horizon),zenith:color(profile.zenith),dusk:color(profile.dusk),night:color(profile.night)
  };
  const shell=new THREE.Mesh(new THREE.SphereGeometry(16000,32,20),new THREE.ShaderMaterial({
    side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,uniforms,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 primary,secondary,horizon,zenith,dusk,night;
      uniform float daylight,twilight,time,veil,strength;
      void main(){
        vec3 d=normalize(direction);
        float altitude=smoothstep(-.11,.84,d.y);
        float a=max(dot(d,primary),0.),b=max(dot(d,secondary),0.);
        float east=pow(a,4.);
        vec3 sky=mix(horizon,zenith,pow(altitude,.54));
        vec3 sunset=mix(night,dusk,(.32+.68*east)*(1.-altitude));
        sky=mix(sunset,sky,daylight);
        sky=mix(night,sky,max(twilight,daylight));
        float halo=(pow(a,26.)+.54*pow(a,420.))*smoothstep(-.17,.14,primary.y);
        float ember=(pow(b,43.)+.48*pow(b,520.))*smoothstep(-.11,.20,secondary.y);
        sky+=vec3(.34,.20,.10)*halo+vec3(.21,.065,.024)*ember;
        float wisps=sin(d.y*109.+sin(d.x*13.+d.z*14.+time*.045)*2.3+sin(d.z*30.))*.5+.5;
        sky+=dusk*pow(wisps,6.)*exp(-abs(d.y-.16)*8.)*(daylight*.21+twilight*.10);
        float opacity=mix(.08+.28*(1.-altitude),veil,daylight);
        opacity=max(opacity,twilight*(.52-.27*altitude));
        gl_FragColor=vec4(sky,opacity*strength);
        #include <colorspace_fragment>
      }
    `
  }));
  shell.renderOrder=-100;parent.add(shell);
  const mora=new THREE.DirectionalLight(profile.dayLight);
  const osi=new THREE.DirectionalLight(0xffa26c);
  const fill=new THREE.HemisphereLight(profile.sky,profile.ground,profile.fill);
  const fillDay=fill.color.clone(),dayColor=mora.color.clone(),sunset=new THREE.Color(0xff9f7f);
  parent.add(mora,mora.target,osi,osi.target,fill);
  function update(a,b,time,strength=1){
    uniforms.primary.value.copy(a);
    uniforms.secondary.value.copy(b);
    uniforms.time.value=time;
    uniforms.strength.value=strength;
    mora.position.copy(a).multiplyScalar(160);
    osi.position.copy(b).multiplyScalar(160);
    const day=smoothstep(a.y,-.14,.24);
    const second=smoothstep(b.y,-.12,.30);
    const twilight=smoothstep(Math.max(a.y,b.y),-.32,.08);
    uniforms.daylight.value=Math.max(day,second*.57);
    uniforms.twilight.value=twilight;
    mora.intensity=profile.power*smoothstep(a.y,-.035,.32);
    osi.intensity=profile.power*.48*smoothstep(b.y,-.03,.42);
    mora.color.copy(sunset).lerp(dayColor,smoothstep(a.y,0,.48));
    fill.intensity=profile.fill*lerp(.23,1,uniforms.daylight.value);
    fill.color.copy(nightSky).lerp(fillDay,.42+.58*uniforms.daylight.value);
    if(fog)fog.color.copy(nightSky).lerp(fogDay,lerp(.06,1,Math.max(twilight*.36,uniforms.daylight.value)));
  }
  update(new THREE.Vector3(-.54,.47,.64).normalize(),new THREE.Vector3(-.69,.36,.46).normalize(),0);
  return {update,daylight:uniforms.daylight,twilight:uniforms.twilight};
}
