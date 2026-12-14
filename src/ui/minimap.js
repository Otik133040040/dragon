// Round minimap (bottom right), north up. M enlarges it to the whole valley.
// The terrain is painted once into an offscreen canvas at load time; the
// visible map redraws at a low rate (HUD.minimap.refreshRate).

import { HUD, LOCATIONS, WORLD } from '../config.js';
import { getHeight, distanceToPath, WATER_LEVEL } from '../world/terrain.js';

const SIZE = 360; // canvas pixels; CSS shows it at half size unless enlarged
const BASE = 256; // terrain image resolution

const wrap = document.createElement('div');
wrap.className = 'minimap';
const canvas = document.createElement('canvas');
canvas.width = SIZE;
canvas.height = SIZE;
wrap.appendChild(canvas);
document.getElementById('hud').appendChild(wrap);
const ctx = canvas.getContext('2d');

const base = document.createElement('canvas');
let large = false;
let sinceDraw = Infinity;

const ICONS = [
  { at: LOCATIONS.village, label: '⌂', color: '#ffe2a8' },
  { at: LOCATIONS.castle, label: '♜', color: '#ff9c8a' },
  { at: LOCATIONS.dungeonDoor, label: '▼', color: '#c9a8ff' },
  { at: LOCATIONS.bridge, label: '≡', color: '#e6dcc4' },
];

/** Paints the terrain (grass by height, water, paths) once. */
export function init() {
  base.width = BASE;
  base.height = BASE;
  const bctx = base.getContext('2d');
  const image = bctx.createImageData(BASE, BASE);
  for (let j = 0; j < BASE; j++) {
    for (let i = 0; i < BASE; i++) {
      const x = ((i + 0.5) / BASE) * WORLD.size - WORLD.bound;
      const z = ((j + 0.5) / BASE) * WORLD.size - WORLD.bound;
      const h = getHeight(x, z);
      let r;
      let g;
      let b;
      if (h < WATER_LEVEL) {
        const deep = Math.min(1, -h / 4);
        [r, g, b] = [70 - deep * 30, 140 - deep * 40, 190 - deep * 30];
      } else if (distanceToPath(x, z) < 2.5) {
        [r, g, b] = [176, 146, 104];
      } else {
        const t = Math.min(1, h / 45);
        [r, g, b] = [96 + t * 70, 150 - t * 30, 70 + t * 30];
      }
      const k = (j * BASE + i) * 4;
      image.data[k] = r;
      image.data[k + 1] = g;
      image.data[k + 2] = b;
      image.data[k + 3] = 255;
    }
  }
  bctx.putImageData(image, 0, 0);
}

export function toggleSize() {
  large = !large;
  wrap.classList.toggle('large', large);
  sinceDraw = Infinity;
}

export function isLarge() {
  return large;
}

/**
 * @param {number} dt
 * @param {{ hero: object, dragon: object, enemies: object[], quest: {x:number,z:number}|null }} context
 */
export function update(dt, { hero, dragon, enemies, quest }) {
  sinceDraw += dt;
  if (sinceDraw < 1 / HUD.minimap.refreshRate) return;
  sinceDraw = 0;

  const range = large ? HUD.minimap.rangeLarge : HUD.minimap.range;
  // The small map follows the player; the large one shows the whole valley.
  const cx = large ? 0 : hero.position.x;
  const cz = large ? 0 : hero.position.z;
  const scale = SIZE / (range * 2);
  const toX = (x) => (x - cx) * scale + SIZE / 2;
  const toY = (z) => (z - cz) * scale + SIZE / 2;

  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2a3a28';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const pixel = BASE / WORLD.size;
  ctx.drawImage(
    base,
    (cx - range + WORLD.bound) * pixel,
    (cz - range + WORLD.bound) * pixel,
    range * 2 * pixel,
    range * 2 * pixel,
    0,
    0,
    SIZE,
    SIZE,
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${large ? 22 : 26}px "Segoe UI Symbol", "Segoe UI", sans-serif`;
  for (const icon of ICONS) {
    ctx.fillStyle = 'rgba(20, 14, 28, 0.6)';
    ctx.beginPath();
    ctx.arc(toX(icon.at.x), toY(icon.at.z), 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = icon.color;
    ctx.fillText(icon.label, toX(icon.at.x), toY(icon.at.z) + 1);
  }

  ctx.fillStyle = '#e8453a';
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    if (Math.hypot(enemy.position.x - hero.position.x, enemy.position.z - hero.position.z) > HUD.minimap.enemyRange) continue;
    ctx.beginPath();
    ctx.arc(toX(enemy.position.x), toY(enemy.position.z), enemy.type === 'troll' ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ff8a3a';
  ctx.beginPath();
  ctx.arc(toX(dragon.position.x), toY(dragon.position.z), 7, 0, Math.PI * 2);
  ctx.fill();

  if (quest) drawQuestMarker(toX(quest.x), toY(quest.z));
  drawPlayer(toX(hero.position.x), toY(hero.position.z), hero.mounted ? dragon.yaw : hero.facing);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 207, 138, 0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffcf8a';
  ctx.font = 'bold 24px "Segoe UI", sans-serif';
  ctx.fillText('U', SIZE / 2, 20);
}

function drawQuestMarker(x, y) {
  // Clamp to the map edge so the marker always points the way.
  const dx = x - SIZE / 2;
  const dy = y - SIZE / 2;
  const d = Math.hypot(dx, dy);
  const max = SIZE / 2 - 16;
  if (d > max) {
    x = SIZE / 2 + (dx / d) * max;
    y = SIZE / 2 + (dy / d) * max;
  }
  ctx.fillStyle = '#ffd34a';
  ctx.strokeStyle = '#3a2a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x, y + 10);
  ctx.lineTo(x - 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawPlayer(x, y, facing) {
  // Facing yaw → map direction (-sin, -cos); map y grows toward +Z (south).
  const fx = -Math.sin(facing);
  const fy = -Math.cos(facing);
  const size = 11;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1a1014';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + fx * size, y + fy * size);
  ctx.lineTo(x - fx * size * 0.6 - fy * size * 0.65, y - fy * size * 0.6 + fx * size * 0.65);
  ctx.lineTo(x - fx * size * 0.3, y - fy * size * 0.3);
  ctx.lineTo(x - fx * size * 0.6 + fy * size * 0.65, y - fy * size * 0.6 - fx * size * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
