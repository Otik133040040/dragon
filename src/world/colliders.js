// Simple collision world: rotated boxes (houses, walls), circles (trees, rocks)
// and walkable surfaces (the bridge deck). Everything is 2D on the XZ plane
// plus a vertical range for boxes.

import { getHeight, isDeepWater } from './terrain.js';
import { clamp } from '../core/math.js';

const boxes = [];
const surfaces = [];
const CELL = 16;
const circleGrid = new Map();

const cellKey = (cx, cz) => (cx + 1000) * 4096 + (cz + 1000);

/**
 * Adds a box collider. rotation is the mesh's rotation.y.
 * top/bottom limit the vertical range (anything above top passes over it).
 */
export function addBox({ x, z, halfWidth, halfDepth, rotation = 0, top = Infinity, bottom = -Infinity }) {
  const box = {
    x,
    z,
    hw: halfWidth,
    hd: halfDepth,
    cos: Math.cos(rotation),
    sin: Math.sin(rotation),
    top,
    bottom,
    enabled: true,
  };
  boxes.push(box);
  return box;
}

export function addCircle(x, z, radius) {
  const circle = { x, z, r: radius };
  const minX = Math.floor((x - radius) / CELL);
  const maxX = Math.floor((x + radius) / CELL);
  const minZ = Math.floor((z - radius) / CELL);
  const maxZ = Math.floor((z + radius) / CELL);
  for (let cx = minX; cx <= maxX; cx++) {
    for (let cz = minZ; cz <= maxZ; cz++) {
      const key = cellKey(cx, cz);
      if (!circleGrid.has(key)) circleGrid.set(key, []);
      circleGrid.get(key).push(circle);
    }
  }
  return circle;
}

/**
 * surface: { minX, maxX, minZ, maxZ, heightAt(x, z), replace? }
 * A `replace` surface stands in for the terrain completely (the dungeon floor).
 */
export function addSurface(surface) {
  surfaces.push(surface);
}

function inside(s, x, z) {
  return x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ;
}

/** Terrain height, raised by any walkable surface (bridge) at this point. */
export function groundHeight(x, z) {
  let h = null;
  for (const s of surfaces) {
    if (!inside(s, x, z)) continue;
    if (s.replace) return s.heightAt(x, z);
    h = Math.max(h ?? getHeight(x, z), s.heightAt(x, z));
  }
  return h ?? getHeight(x, z);
}

/** True inside an area that replaces the terrain (the dungeon interior). */
export function isUnderground(x, z) {
  for (const s of surfaces) if (s.replace && inside(s, x, z)) return true;
  return false;
}

/** Deep water that blocks walking (never inside the dungeon). */
export function isWater(x, z) {
  return !isUnderground(x, z) && isDeepWater(groundHeight(x, z));
}

/** Keeps a position inside the valley; the dungeon lies outside it and is exempt. */
export function clampToWorld(pos, bound) {
  if (isUnderground(pos.x, pos.z)) return;
  pos.x = clamp(pos.x, -bound, bound);
  pos.z = clamp(pos.z, -bound, bound);
}

// Box local space: inverse of the mesh's Y rotation.
function toLocal(box, dx, dz, out) {
  out.x = dx * box.cos - dz * box.sin;
  out.z = dx * box.sin + dz * box.cos;
}

function toWorld(box, lx, lz, out) {
  out.x = box.x + lx * box.cos + lz * box.sin;
  out.z = box.z - lx * box.sin + lz * box.cos;
}

const local = { x: 0, z: 0 };
const world = { x: 0, z: 0 };

/**
 * Pushes a circle at pos (x, z) with the given radius out of every collider.
 * feetY and height decide which boxes apply. Mutates pos.
 */
export function resolve(pos, radius, feetY = pos.y, height = 1.8) {
  for (const box of boxes) {
    if (!box.enabled || feetY >= box.top || feetY + height <= box.bottom) continue;
    toLocal(box, pos.x - box.x, pos.z - box.z, local);
    const cx = clamp(local.x, -box.hw, box.hw);
    const cz = clamp(local.z, -box.hd, box.hd);
    const ox = local.x - cx;
    const oz = local.z - cz;
    const d2 = ox * ox + oz * oz;
    if (d2 >= radius * radius) continue;

    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      local.x += (ox / d) * (radius - d);
      local.z += (oz / d) * (radius - d);
    } else if (box.hw - Math.abs(local.x) < box.hd - Math.abs(local.z)) {
      local.x = Math.sign(local.x || 1) * (box.hw + radius);
    } else {
      local.z = Math.sign(local.z || 1) * (box.hd + radius);
    }
    toWorld(box, local.x, local.z, world);
    pos.x = world.x;
    pos.z = world.z;
  }

  const cx = Math.floor(pos.x / CELL);
  const cz = Math.floor(pos.z / CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const list = circleGrid.get(cellKey(ix, iz));
      if (!list) continue;
      for (const c of list) {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const min = radius + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    }
  }
}

/** True if the point is inside a solid box (used by the camera). */
export function blocksPoint(x, y, z) {
  for (const box of boxes) {
    if (!box.enabled || y >= box.top || y <= box.bottom) continue;
    toLocal(box, x - box.x, z - box.z, local);
    if (Math.abs(local.x) < box.hw && Math.abs(local.z) < box.hd) return true;
  }
  return false;
}
