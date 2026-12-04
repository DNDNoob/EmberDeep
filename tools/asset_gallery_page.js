// Page script for tools/asset_gallery.mjs: draws every ASSETS entry into one grid on a single canvas (not part of index.html).
import * as THREE from 'three';
import {ASSETS} from '../src/assets/index.js';
import {natureMaterial} from '../src/assets/props.js';

const ids = Object.keys(ASSETS), COLS = 6, CW = 300, CH = 270, W = COLS * CW, H = Math.ceil(ids.length / COLS) * CH;
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.setScissorTest(true);
document.body.style.cssText = 'margin:0;background:#d9dde0'; document.body.appendChild(renderer.domElement);
const UT = {value: 0}, nmat = natureMaterial({Q: 1, UT});
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9dde0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a84, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-4, 8, 6); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xc3c8c8, roughness: 1}));
const cam = new THREE.PerspectiveCamera(30, CW / CH, 0.01, 400);
const status = {};
const labels = document.createElement('div'); labels.style.cssText = 'position:absolute;left:0;top:0;font:12px monospace;color:#222';
document.body.appendChild(labels);

async function make(id) {
  const a = ASSETS[id];
  if (a.group === 'prop') {
    const model = await a.build({variant: 0, seed: 1});
    if (model.isObject3D) return model;
    const {near} = model;
    const im = new THREE.InstancedMesh(near, nmat, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.frustumCulled = false; return im;
  }
  if (id === 'keeper') return null;   // baked NPC parts are posed by src/characters/keeper.js, not a scene object
  return a.build();
}
async function main() {
for (let i = 0; i < ids.length; i++) {
  const id = ids[i], a = ASSETS[id], x = (i % COLS) * CW, y = H - (Math.floor(i / COLS) + 1) * CH;   // GL origin is bottom-left
  let note = a.group;
  try {
    const obj = await make(id);
    if (obj) {
      const pose = obj.userData?.pose; if (pose) try { pose(0.3, 0.5); } catch (e) {}
      const box = new THREE.Box3().setFromObject(obj);
      if (obj.isInstancedMesh) { obj.geometry.computeBoundingBox(); box.copy(obj.geometry.boundingBox); }
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z, 0.01) * 0.5;
      floor.scale.setScalar(Math.max(s.x, s.z) * 0.75 + 0.01); floor.position.set(c.x, box.min.y - 0.001, c.z); scene.add(floor);
      scene.add(obj);
      const d = r / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.45;
      cam.position.set(c.x + d * 0.55, c.y + d * 0.3, c.z + d * 0.8); cam.lookAt(c); cam.updateProjectionMatrix();
      renderer.setViewport(x, y, CW, CH); renderer.setScissor(x, y, CW, CH); renderer.render(scene, cam);
      scene.remove(obj, floor);
      status[id] = 'ok';
    } else { renderer.setViewport(x, y, CW, CH); renderer.setScissor(x, y, CW, CH); renderer.setClearColor(0xe6e8ea); renderer.clear(); note = 'character (baked parts, posed by src/characters/keeper.js)'; status[id] = 'label-only'; }
  } catch (e) { status[id] = 'ERR ' + e.message; note = 'ERR ' + e.message.slice(0, 40); }
  const l = document.createElement('div');
  l.style.cssText = `position:absolute;left:${x + 8}px;top:${(Math.floor(i / COLS)) * CH + 6}px;width:${CW - 16}px`;
  l.innerHTML = `<b>${id}</b> <span style="opacity:.65">${a.group}</span><br><span style="opacity:.8;font-size:10px">${a.note.slice(0, 60)}</span>`;
  labels.appendChild(l);
}
window.__assets = {status, ids, ready: true, W, H};
}
main();
