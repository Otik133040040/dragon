// Dungeon interior layout and geometry. The map is drawn as text: one
// character per cell (DUNGEON.cell units). North (-Z) is the top row.
//   #  wall          .  floor        E  entrance / exit stairs
//   S  skeleton      C  gold chest   T  wall torch   L  lava cracks in the floor
//   U  stairs up to the surface (solid; the exit prompt shows near E)

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUNGEON } from '../config.js';
import { mulberry32 } from '../core/random.js';
import * as colliders from './colliders.js';

const MAP = [
  '###################',
  '######T.....T######',
  '######...C...######',
  '######.......######',
  '########...########',
  '###T.....L.....T###',
  '###..S.L...L.S..###',
  '###.....LLL.....###',
  '###T.S.......S.T###',
  '####.....L.....####',
  '#######.....#######',
  '########...########',
  '########T.T########',
  '######.......######',
  '######...E...######',
  '#########U#########',
  '###################',
];

const ROWS = MAP.length;
const COLS = MAP[0].length;
const isFloor = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && MAP[r][c] !== '#';

/** World position of a cell center. */
function cellCenter(c, r) {
  const { origin, cell, floorY } = DUNGEON;
  return new THREE.Vector3(origin.x + (c - (COLS - 1) / 2) * cell, floorY, origin.z + (r - (ROWS - 1) / 2) * cell);
}

function find(char) {
  const cells = [];
  MAP.forEach((row, r) => [...row].forEach((ch, c) => ch === char && cells.push({ c, r })));
  return cells;
}

/** Lava cracks: dark rock with glowing veins that pulse (bloom picks up the HDR color). */
function createLavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPos = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        float n = noise(vPos * 0.9) * 0.65 + noise(vPos * 2.3) * 0.35;
        float vein = 1.0 - smoothstep(0.0, 0.05, abs(n - 0.5));
        float pulse = 0.75 + 0.25 * sin(uTime * 2.0 + n * 12.0);
        vec3 rock = vec3(0.05, 0.035, 0.04);
        vec3 lava = vec3(3.2, 0.9, 0.12) * pulse;
        gl_FragColor = vec4(mix(rock, lava, vein), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Builds the interior and its colliders.
 * @returns {{ entrance: THREE.Vector3, skeletons: THREE.Vector3[], chest: THREE.Vector3,
 *   torches: { position: THREE.Vector3, flame: THREE.Mesh }[], lava: THREE.ShaderMaterial }}
 */
export function build(scene) {
  const { cell, floorY, wallHeight, origin } = DUNGEON;
  const rng = mulberry32(31);
  const halfW = (COLS * cell) / 2;
  const halfD = (ROWS * cell) / 2;

  // Floor replaces the terrain here; the ceiling blocks the camera.
  colliders.addSurface({ minX: origin.x - halfW, maxX: origin.x + halfW, minZ: origin.z - halfD, maxZ: origin.z + halfD, heightAt: () => floorY, replace: true });
  colliders.addBox({ x: origin.x, z: origin.z, halfWidth: halfW, halfDepth: halfD, bottom: floorY + wallHeight, top: floorY + wallHeight + 4 });

  // Walls: only blocks that touch a floor cell, merged into one mesh. Colliders merge along rows.
  const blocks = [];
  const color = new THREE.Color();
  for (let r = 0; r < ROWS; r++) {
    let runStart = -1;
    for (let c = 0; c <= COLS; c++) {
      const touches = c < COLS && MAP[r][c] === '#' && [-1, 0, 1].some((dr) => [-1, 0, 1].some((dc) => isFloor(c + dc, r + dr)));
      if (touches) {
        const box = new THREE.BoxGeometry(cell, wallHeight, cell);
        const p = cellCenter(c, r);
        box.translate(p.x, floorY + wallHeight / 2, p.z);
        color.setHSL(0.76, 0.14, 0.17 + rng() * 0.06);
        const colors = new Float32Array(box.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
        box.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        blocks.push(box);
        if (runStart < 0) runStart = c;
      } else if (runStart >= 0) {
        const a = cellCenter(runStart, r);
        const b = cellCenter(c - 1, r);
        colliders.addBox({ x: (a.x + b.x) / 2, z: a.z, halfWidth: (b.x - a.x) / 2 + cell / 2, halfDepth: cell / 2, bottom: floorY - 5, top: floorY + wallHeight + 4 });
        runStart = -1;
      }
    }
  }
  const walls = new THREE.Mesh(mergeGeometries(blocks), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  blocks.forEach((g) => g.dispose());

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * cell, ROWS * cell), new THREE.MeshStandardMaterial({ color: 0x2c2632, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(origin.x, floorY, origin.z);
  const ceiling = floor.clone();
  ceiling.material = new THREE.MeshStandardMaterial({ color: 0x17131c, roughness: 1 });
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = floorY + wallHeight;
  walls.receiveShadow = floor.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'dungeon';
  group.add(walls, floor, ceiling);

  // Lava cracks: one merged mesh just above the floor.
  const lava = createLavaMaterial();
  const lavaTiles = find('L').map(({ c, r }) => {
    const tile = new THREE.PlaneGeometry(cell, cell).rotateX(-Math.PI / 2);
    const p = cellCenter(c, r);
    return tile.translate(p.x, floorY + 0.02, p.z);
  });
  group.add(new THREE.Mesh(mergeGeometries(lavaTiles), lava));

  // Wall torches: a stick on the nearest wall with a small flame.
  const wood = new THREE.MeshStandardMaterial({ color: 0x4e3424, roughness: 0.9 });
  const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.4) });
  const torches = find('T').map(({ c, r }) => {
    const dir = [[0, -1], [0, 1], [-1, 0], [1, 0]].find(([dc, dr]) => !isFloor(c + dc, r + dr)) ?? [0, -1];
    const p = cellCenter(c, r);
    p.x += dir[0] * (cell / 2 - 0.25);
    p.z += dir[1] * (cell / 2 - 0.25);
    p.y = floorY + 3.2;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6), wood);
    stick.position.copy(p);
    stick.rotation.set(-dir[1] * 0.5, 0, dir[0] * 0.5);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 7), flameMaterial);
    flame.position.set(p.x - dir[0] * 0.18, p.y + 0.5, p.z - dir[1] * 0.18);
    group.add(stick, flame);
    return { position: flame.position, flame };
  });

  // Stairs up to the surface in the alcove south of the entrance, lit from above.
  const entranceCell = find('E')[0];
  const entrance = cellCenter(entranceCell.c, entranceCell.r);
  const stairsCell = find('U')[0];
  const stairs = cellCenter(stairsCell.c, stairsCell.r);
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a4250, roughness: 1, flatShading: true });
  for (let i = 0; i < 5; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(cell, 0.5 + i * 0.5, 0.56), stone);
    step.position.set(stairs.x, floorY + (0.5 + i * 0.5) / 2, stairs.z - cell / 2 + 0.28 + i * 0.56);
    group.add(step);
  }
  colliders.addBox({ x: stairs.x, z: stairs.z, halfWidth: cell / 2, halfDepth: cell / 2, bottom: floorY - 5, top: floorY + 3 });
  const daylight = new THREE.Mesh(new THREE.PlaneGeometry(cell * 0.9, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.8) }));
  daylight.position.set(stairs.x, floorY + 4.2, stairs.z + cell / 2 - 0.05);
  daylight.rotation.y = Math.PI;
  group.add(daylight);

  group.traverse((child) => {
    if (child.isMesh) child.castShadow = false;
  });
  scene.add(group);

  return {
    entrance,
    skeletons: find('S').map(({ c, r }) => cellCenter(c, r)),
    chest: cellCenter(find('C')[0].c, find('C')[0].r),
    torches,
    lava,
  };
}
