// Spectre V-01: the violet war machine. Its look is in designs.js; its powers are Sentinel's.
import * as THREE from 'three';
import { Robot } from './robot.js?v=1798107675';
import { SPECTRE } from './designs.js?v=1798107675';

export class Spectre extends Robot {
  constructor() {
    super(SPECTRE, { name: 'Spectre V-01', eyeIntensity: 6, eyeColor: new THREE.Color(1, 0.08, 0.05), laserCore: new THREE.Color(12, 3.2, 2.4), laserGlow: new THREE.Color(4, 0.25, 0.12) });
  }
}
