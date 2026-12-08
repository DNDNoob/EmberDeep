// Hoverbike: a rideable surface vehicle parked near the ship airlock.
// Built from primitives; pose() drives hover glow and slight bob.
import * as THREE from 'three';
import {adaptPose} from '../lib/anim.js';
import {metal,glow as glowMaterial} from '../lib/materials.js';

export function hoverbikeModel() {
  const root = new THREE.Group();
  const chassisMat = metal(0x2a3038);
  const accentMat = metal(0x4a5560);
  const seatMat = metal(0x1a1e24);
  const glowMat = glowMaterial(0x44aaff, 0.8);

  // Main chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 2.4), chassisMat);
  chassis.position.set(0, 0.45, 0);
  root.add(chassis);

  // Front fairing
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.8), accentMat);
  fairing.position.set(0, 0.62, 1.1);
  fairing.rotation.x = -0.15;
  root.add(fairing);

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.7), seatMat);
  seat.position.set(0, 0.62, -0.3);
  root.add(seat);

  // Handlebars
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), metal(0x888888));
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.95, 0.85);
  root.add(bar);

  // Hover pads (two under)
  const padGeo = new THREE.CylinderGeometry(0.35, 0.4, 0.12, 12);
  const padL = new THREE.Mesh(padGeo, glowMat);
  padL.position.set(-0.55, 0.18, 0.3);
  root.add(padL);
  const padR = new THREE.Mesh(padGeo, glowMat);
  padR.position.set(0.55, 0.18, 0.3);
  root.add(padR);
  const padB = new THREE.Mesh(padGeo, glowMat);
  padB.position.set(0, 0.18, -0.7);
  root.add(padB);

  // Small thruster glow
  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.25, 8), glowMaterial(0xff6622, 0.6));
  thruster.position.set(0, 0.35, -1.15);
  root.add(thruster);

  root.userData.pose = adaptPose(root, ['speed', 'hover']);
  const origPose = root.userData.pose;
  root.userData.pose = (t, opts = {}) => {
    const speed = opts.speed ?? 0;
    const hover = opts.hover ?? 1;
    const bob = Math.sin(t * 3 + speed * 2) * 0.04 * hover;
    root.position.y = bob;
    padL.material.emissiveIntensity = 0.4 + speed * 0.6;
    padR.material.emissiveIntensity = 0.4 + speed * 0.6;
    padB.material.emissiveIntensity = 0.3 + speed * 0.5;
    thruster.material.emissiveIntensity = 0.2 + speed * 0.8;
    origPose(t, opts);
  };

  return root;
}
