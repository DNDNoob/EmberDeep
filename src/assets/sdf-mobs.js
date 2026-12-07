// SDF models for mob catalog variety. Ray-marched simple creatures.
// Each exports a model function with pose adapter.
import * as THREE from 'three';
import {adaptPose} from '../lib/anim.js';

function createSdfModel(name, fragExtra, boxSize = [2, 2, 2]) {
  const boxGeo = new THREE.BoxGeometry(...boxSize);
  const VERT = `
    varying vec3 vPos;
    void main() {
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const FRAG = `
    precision highp float;
    varying vec3 vPos;
    uniform float uTime;
    ${fragExtra}
    float sdSphere(vec3 p, float r) { return length(p) - r; }
    float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0); }
    void main() {
      vec3 p = vPos;
      float d = scene(p);
      if(d > 0.02) discard;
      vec3 n = normalize(vec3(
        scene(p + vec3(0.01,0,0)) - scene(p - vec3(0.01,0,0)),
        scene(p + vec3(0,0.01,0)) - scene(p - vec3(0,0.01,0)),
        scene(p + vec3(0,0,0.01)) - scene(p - vec3(0,0,0.01))
      ));
      vec3 light = normalize(vec3(0.4, 0.8, 0.3));
      float diff = max(0.0, dot(n, light));
      vec3 col = vec3(0.6, 0.4, 0.3) * (0.4 + diff * 0.6);
      gl_FragColor = vec4(col, 1.0);
    }
  `;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uTime: { value: 0 } },
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(boxGeo, mat);
  const root = new THREE.Group();
  root.add(mesh);
  root.userData.pose = adaptPose(root, ['speed']);
  const orig = root.userData.pose;
  root.userData.pose = (t, opts = {}) => {
    mat.uniforms.uTime.value = t;
    orig(t, opts);
  };
  root.name = name;
  return root;
}

export function sdfShadeModel() {
  return createSdfModel('sdf-shade', `
    float scene(vec3 p) {
      float body = sdSphere(p - vec3(0,0.3,0), 0.55);
      float head = sdSphere(p - vec3(0,0.9,0.1), 0.28);
      return min(body, head);
    }
  `, [1.4, 1.8, 1.2]);
}

export function sdfSlugModel() {
  return createSdfModel('sdf-slug', `
    float scene(vec3 p) {
      float body = sdBox(p - vec3(0,0.15,0), vec3(0.4, 0.18, 0.9));
      float head = sdSphere(p - vec3(0,0.25,0.7), 0.22);
      return min(body, head);
    }
  `, [1.2, 0.8, 2.2]);
}

export function sdfSpiderModel() {
  return createSdfModel('sdf-spider', `
    float scene(vec3 p) {
      float body = sdSphere(p, 0.35);
      float leg = 100.0;
      for(int i=0;i<6;i++) {
        float a = float(i) * 1.05;
        vec3 lp = p - vec3(sin(a)*0.6, -0.1, cos(a)*0.6);
        leg = min(leg, sdBox(lp, vec3(0.05, 0.04, 0.35)));
      }
      return min(body, leg);
    }
  `, [1.8, 1.0, 1.8]);
}
