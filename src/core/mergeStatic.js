// Fewer draw calls: inside every group, meshes that share a material (and
// shadow flags) are merged into one mesh. Pivots (groups) stay, so limbs can
// still swing; meshes listed in `keep` (animated or referenced by code) stay
// separate.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * @param {THREE.Object3D} root
 * @param {Array<any>} keep objects (or nested arrays/objects of them) to leave untouched
 * @returns {THREE.Object3D} root
 */
export function mergeStatic(root, keep = []) {
  const kept = new Set();
  const collect = (value) => {
    if (!value) return;
    if (value.isObject3D) kept.add(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (typeof value === 'object' && !value.isMaterial) Object.values(value).forEach(collect);
  };
  collect(keep);

  const parents = [];
  root.traverse((object) => {
    if (object.children.length > 1) parents.push(object);
  });

  for (const parent of parents) {
    const groups = new Map();
    for (const child of parent.children) {
      if (!child.isMesh || child.isInstancedMesh || child.children.length || kept.has(child)) continue;
      if (Array.isArray(child.material) || child.morphTargetInfluences || child.renderOrder !== 0) continue;
      const key = `${child.material.uuid}|${child.castShadow}|${child.receiveShadow}|${child.visible}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(child);
    }
    for (const meshes of groups.values()) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map((mesh) => {
        mesh.updateMatrix();
        const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        for (const name of Object.keys(geometry.attributes)) {
          if (!['position', 'normal', 'uv', 'color'].includes(name)) geometry.deleteAttribute(name);
        }
        return geometry.applyMatrix4(mesh.matrix);
      });
      // Only merge geometries with the same attribute set.
      const signature = (g) => Object.keys(g.attributes).sort().join();
      const first = signature(geometries[0]);
      if (!geometries.every((g) => signature(g) === first)) continue;
      const merged = mergeGeometries(geometries);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, meshes[0].material);
      mesh.castShadow = meshes[0].castShadow;
      mesh.receiveShadow = meshes[0].receiveShadow;
      for (const old of meshes) parent.remove(old);
      parent.add(mesh);
    }
  }
  return root;
}
