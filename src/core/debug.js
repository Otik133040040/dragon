// Dev-only debug tools (F3): FPS, position, state, renderer stats,
// plus lil-gui to tune config.js values live.
// Nothing here runs in a production build.

import * as config from '../config.js';
import * as input from './input.js';

const panel = document.getElementById('debug');
let gui = null;
let visible = false;

let frames = 0;
let elapsed = 0;
let fps = 0;

export async function init() {
  if (!import.meta.env.DEV) return;

  // Loaded on demand so lil-gui never ends up in a production bundle.
  const { default: GUI } = await import('lil-gui');
  gui = new GUI({ title: 'Config (dev)' });
  addFolder('Hero', config.HERO, ['walkSpeed', 'runSpeed', 'jumpSpeed', 'gravity', 'staminaRegen']);
  addFolder('Hero sword', config.HERO.sword, ['damage', 'cooldown']);
  addFolder('Dragon', config.DRAGON, ['minSpeed', 'maxSpeed', 'maxAltitude']);
  addFolder('Troll', config.ENEMIES.troll, ['hp', 'damage', 'speed', 'aggroRange']);
  addFolder('Skeleton', config.ENEMIES.skeleton, ['hp', 'damage', 'speed', 'aggroRange']);
  addFolder('Boss', config.BOSS, ['hp', 'telegraphTime']);
  addFolder('Camera', config.CAMERA, ['distance', 'mouseSensitivity']);
  gui.hide();
}

function addFolder(name, object, keys) {
  const folder = gui.addFolder(name);
  for (const key of keys) folder.add(object, key);
  folder.close();
}

/**
 * @param {number} dt seconds since the last frame (unclamped is fine here)
 * @param {{ state: string, position: {x:number,y:number,z:number}, renderer: import('three').WebGLRenderer }} info
 */
export function update(dt, info) {
  if (!import.meta.env.DEV) return;

  if (input.wasPressed('F3')) toggle();

  frames++;
  elapsed += dt;
  if (elapsed >= 0.5) {
    fps = Math.round(frames / elapsed);
    frames = 0;
    elapsed = 0;
  }
  if (!visible) return;

  const { position: p, renderer, state } = info;
  const render = renderer.info.render;
  panel.textContent =
    `FPS        ${fps}\n` +
    `State      ${state}\n` +
    `Position   ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\n` +
    `Draw calls ${render.calls}\n` +
    `Triangles  ${render.triangles}`;
}

function toggle() {
  visible = !visible;
  panel.hidden = !visible;
  if (gui) gui.show(visible);
}
