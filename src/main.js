// Bootstrap and game loop.
// main.js only wires modules together and calls update(dt) per state;
// game logic lives in the modules themselves.

import * as THREE from 'three';
import { LOOP, LOCATIONS, PALETTE, currentQuality } from './config.js';
import { getState, isWorldActive } from './core/state.js';
import * as input from './core/input.js';
import * as cameraRig from './core/camera.js';
import * as debug from './core/debug.js';
import * as screens from './ui/screens.js';
import { getHeight } from './world/terrain.js';

// ---------- Renderer ----------

const quality = currentQuality();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.maxPixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = quality.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('game').appendChild(renderer.domElement);

// ---------- Scene (Phase 0 placeholder: replaced by the world in Phase 1) ----------

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.skyHorizon);
scene.fog = new THREE.Fog(PALETTE.fog, 150, quality.viewDistance);

const hemisphere = new THREE.HemisphereLight(PALETTE.skyTop, PALETTE.grass, 1.2);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(PALETTE.sun, 2.5);
sun.position.set(LOCATIONS.spawn.x + 40, 60, LOCATIONS.spawn.z + 30);
sun.target.position.set(LOCATIONS.spawn.x, 0, LOCATIONS.spawn.z);
sun.castShadow = quality.shadows;
sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
const shadowCam = sun.shadow.camera;
shadowCam.left = -30;
shadowCam.right = 30;
shadowCam.top = 30;
shadowCam.bottom = -30;
shadowCam.near = 1;
shadowCam.far = 200;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(800, 800),
  new THREE.MeshStandardMaterial({ color: PALETTE.grass, roughness: 0.95 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// A marker at the spawn point so movement and shadows are visible.
const marker = new THREE.Mesh(
  new THREE.BoxGeometry(1, 2, 1),
  new THREE.MeshStandardMaterial({ color: PALETTE.dragonRed, roughness: 0.6 }),
);
marker.position.set(LOCATIONS.spawn.x, getHeight(LOCATIONS.spawn.x, LOCATIONS.spawn.z) + 1, LOCATIONS.spawn.z);
marker.castShadow = true;
scene.add(marker);

cameraRig.setTarget(marker.position.x, marker.position.y, marker.position.z);

// ---------- Modules ----------

input.init(renderer.domElement);
screens.init();
debug.init();

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  cameraRig.resize(window.innerWidth, window.innerHeight);
});

// ---------- Game loop ----------

const timer = new THREE.Timer();
timer.connect(document); // pauses the timer while the tab is hidden

function frame(timestamp) {
  timer.update(timestamp);
  const rawDt = timer.getDelta();
  const dt = Math.min(rawDt, LOOP.maxDt);

  if (isWorldActive()) {
    updateWorld(dt);
  }
  cameraRig.update(dt);

  renderer.render(scene, cameraRig.camera);
  debug.update(rawDt, { state: getState(), position: marker.position, renderer });
  input.endFrame();
}

function updateWorld(dt) {
  // Phase 0: a slow spin so it is obvious the world only updates while playing.
  marker.rotation.y += dt;
}

renderer.setAnimationLoop(frame);
