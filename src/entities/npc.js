// Village NPCs with floating name tags. They turn toward the hero when close.
// Talking (E) is handled by ui/dialogue.js; this module only finds who is near.

import * as THREE from 'three';
import { NPCS } from '../config.js';
import * as colliders from '../world/colliders.js';
import { dampAngle, yawFromDirection } from '../core/math.js';
import { createHeroModel } from './heroModel.js';

const LOOKS = {
  maren: { tunic: 0x6b4f8a, trim: 0xe0d2a8, hair: 0xd8d8d8, pants: 0x4a3f55, cape: 0x3e3050 },
  sari: { tunic: 0x4f8a5a, trim: 0xd9b45a, hair: 0x7a3e1d, pants: 0x5a4632 },
  bram: { tunic: 0x8a5a3c, trim: 0x3b2a1e, hair: 0x2a1a10, pants: 0x3b3b3b, skin: 0xc8956a },
  lina: { tunic: 0x3f6f7a, trim: 0xd9b45a, hair: 0xb06a2a, pants: 0x4a5a3a },
  doran: { tunic: 0x7a2f2f, trim: 0xc0c4cc, hair: 0x4a3420, pants: 0x3a3a46, cape: 0x2f3f7a },
  tomas: { tunic: 0x5a6a8a, trim: 0xc0c4cc, hair: 0x3a2618, pants: 0x4a4a4a, cape: 0x7a5a2f },
};
const CAPES = new Set(['maren', 'doran', 'tomas']);

const npcs = [];

/** A camera-facing name tag drawn on a canvas at load time (no image files). */
function createNameTag(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
  const width = Math.min(248, ctx.measureText(text).width + 28);
  ctx.fillStyle = 'rgba(20, 14, 28, 0.72)';
  ctx.beginPath();
  ctx.roundRect((256 - width) / 2, 8, width, 48, 14);
  ctx.fill();
  ctx.fillStyle = '#ffe2a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(2.4, 0.6, 1);
  sprite.position.y = 2.35;
  return sprite;
}

export function init(scene) {
  for (const [id, data] of Object.entries(NPCS.people)) {
    const model = createHeroModel(LOOKS[id]);
    model.parts.cape.visible = CAPES.has(id);
    const root = model.root;
    root.position.set(data.x, colliders.groundHeight(data.x, data.z), data.z);
    root.rotation.y = data.facing;
    root.add(createNameTag(data.name));
    scene.add(root);
    colliders.addCircle(data.x, data.z, 0.45);
    npcs.push({ id, name: data.name, root, parts: model.parts, homeFacing: data.facing, facing: data.facing, time: Math.random() * 10 });
  }
}

export function getNpcs() {
  return npcs;
}

/** The closest NPC within talking distance, or null. */
export function findNearby(position) {
  let best = null;
  let bestDistance = NPCS.talkDistance;
  for (const npc of npcs) {
    const d = Math.hypot(npc.root.position.x - position.x, npc.root.position.z - position.z);
    if (d < bestDistance) {
      best = npc;
      bestDistance = d;
    }
  }
  return best;
}

export function update(dt, heroPosition) {
  for (const npc of npcs) {
    npc.time += dt;
    const dx = heroPosition.x - npc.root.position.x;
    const dz = heroPosition.z - npc.root.position.z;
    const near = Math.hypot(dx, dz) < 8;
    npc.facing = dampAngle(npc.facing, near ? yawFromDirection(dx, dz) : npc.homeFacing, 4, dt);
    npc.root.rotation.y = npc.facing;
    // Idle: slow breathing and a little arm sway.
    npc.parts.torso.scale.y = 1 + Math.sin(npc.time * 2) * 0.02;
    npc.parts.arms[0].rotation.x = Math.sin(npc.time * 1.3) * 0.05;
    npc.parts.arms[1].rotation.x = -Math.sin(npc.time * 1.3) * 0.05;
  }
}
