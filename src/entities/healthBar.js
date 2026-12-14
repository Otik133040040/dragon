// World-space health bar made of two untextured sprites (always face the camera).

import * as THREE from 'three';

const backMaterial = new THREE.SpriteMaterial({ color: 0x1a1014, transparent: true, opacity: 0.75, depthWrite: false });

export function createHealthBar(width = 1.4, color = 0xd8433a) {
  const group = new THREE.Group();
  const back = new THREE.Sprite(backMaterial);
  back.scale.set(width + 0.08, 0.2, 1);
  const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthWrite: false }));
  fill.scale.set(width, 0.13, 1);
  fill.renderOrder = 1;
  group.add(back, fill);
  group.visible = false;

  return {
    group,
    /** ratio 0..1; the fill stays anchored at the bar's left edge. */
    set(ratio) {
      const r = Math.max(0, Math.min(1, ratio));
      fill.visible = r > 0.001;
      fill.scale.x = width * r;
      fill.center.x = r > 0.001 ? 0.5 / r : 0.5;
    },
  };
}
