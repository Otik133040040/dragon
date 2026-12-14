// Phase 1 checks: world builds, hero walks, follows the ground, collides,
// deep water blocks, the bridge crosses the river, mushrooms and the dungeon
// door emit events. Movement uses __dr.simulate (fixed steps, no rendering).

export async function run(t) {
  await t.shot('01-click-to-play');
  await t.eval(() => window.__dr.state.setState('PLAYING'));

  // Walk north for 2 s of game time.
  const walk = await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const p = game.getHero().position;
    const start = p.z;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { start, end: p.z, ground: Math.abs(p.y - groundHeight(p.x, p.z)) };
  });
  t.check('hero walks north at ~5 u/s', walk.start - walk.end > 9 && walk.start - walk.end < 11, `moved ${(walk.start - walk.end).toFixed(2)}`);
  t.check('hero stands on the ground', walk.ground < 0.05, `delta ${walk.ground.toFixed(3)}`);

  const run = await t.eval(() => {
    const { game, simulate } = window.__dr;
    const hero = game.getHero();
    const start = hero.position.z;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
    simulate(1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { moved: start - hero.position.z, stamina: hero.stamina };
  });
  t.check('running is faster and costs stamina', run.moved > 8 && run.stamina < 90, `moved ${run.moved.toFixed(2)}, stamina ${run.stamina.toFixed(0)}`);

  const jump = await t.eval(() => {
    const { game, simulate } = window.__dr;
    const hero = game.getHero();
    const ground = hero.position.y;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    simulate(0.25);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    const peak = hero.position.y - ground;
    simulate(1.5);
    return { peak, landed: hero.onGround };
  });
  t.check('hero jumps and lands', jump.peak > 0.8 && jump.landed, `height ${jump.peak.toFixed(2)}`);

  // House collision: walk from the well toward the nearest house.
  const house = await t.eval(() => {
    const { game, simulate, groundHeight, cameraRig, blocksPoint } = window.__dr;
    const p = game.getHero().position;
    p.set(0, groundHeight(0, 158), 158);
    cameraRig.setYaw(Math.PI); // camera behind looking south (+Z)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(6);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { z: p.z, inside: blocksPoint(p.x, p.y + 1, p.z) };
  });
  t.check('houses block the hero', !house.inside, `stopped at z ${house.z.toFixed(1)}`);

  // Lake: walk west from dry land toward the lake.
  const lake = await t.eval(() => {
    const { game, simulate, groundHeight, cameraRig } = window.__dr;
    const p = game.getHero().position;
    p.set(-90, 0, 20);
    p.y = groundHeight(p.x, p.z);
    const startGround = p.y;
    cameraRig.setYaw(Math.PI / 2); // forward = west (-X)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(10);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { startGround, x: p.x, ground: groundHeight(p.x, p.z) };
  });
  t.check('deep lake water blocks the hero', lake.ground > -1.05 && lake.x < -100, `start ground ${lake.startGround.toFixed(1)}, stopped at x ${lake.x.toFixed(1)}, ground ${lake.ground.toFixed(2)}`);
  await t.shot('03-lake');

  // Bridge
  const bridge = await t.eval(() => {
    const { game, simulate, groundHeight, cameraRig } = window.__dr;
    const p = game.getHero().position;
    p.set(100, 0, 66);
    p.y = groundHeight(p.x, p.z);
    cameraRig.setYaw(0); // forward = north
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(10);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { z: p.z, deck: groundHeight(100, 43.5) };
  });
  t.check('bridge deck is above water', bridge.deck > 1, `deck ${bridge.deck.toFixed(2)}`);
  t.check('hero crosses the river on the bridge', bridge.z < 25, `z = ${bridge.z.toFixed(1)}`);
  await t.eval(() => window.__dr.cameraRig.setYaw(Math.PI * 0.85));
  await t.eval(() => window.__dr.simulate(0.1));
  await t.shot('04-bridge');

  // Mushroom pickup emits itemCollected
  const picked = await t.eval(() => {
    const { game, groundHeight, events, scene, simulate } = window.__dr;
    let count = 0;
    events.on('itemCollected', () => count++);
    const mushroom = scene.children.find((c) => c.isGroup && c.children.length === 6 && c.children[1].geometry.type === 'SphereGeometry');
    const p = game.getHero().position;
    p.set(mushroom.position.x + 1.2, 0, mushroom.position.z);
    p.y = groundHeight(p.x, p.z);
    simulate(0.1);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    return count;
  });
  t.check('picking a mushroom emits itemCollected', picked === 1, `events: ${picked}`);
  await t.shot('05-mushroom-forest');

  // Dungeon door emits areaEntered
  const area = await t.eval(() => {
    const { game, groundHeight, events, cameraRig, simulate } = window.__dr;
    let entered = null;
    events.on('areaEntered', (e) => (entered = e.area));
    const p = game.getHero().position;
    p.set(-230, 0, -170);
    p.y = groundHeight(p.x, p.z);
    cameraRig.setYaw(0);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return entered;
  });
  t.check('dungeon door emits areaEntered', area === 'dungeonDoor', `area: ${area}`);
  await t.eval(() => window.__dr.cameraRig.setYaw(0.4));
  await t.eval(() => window.__dr.simulate(0.1));
  await t.shot('06-dungeon-door');

  // Views
  const views = [
    ['07-castle', 180, -150, 0],
    ['08-village', 0, 182, 0.2],
    ['09-overview', 40, 60, 0.6],
  ];
  for (const [name, x, z, yaw] of views) {
    await t.eval(({ x, z, yaw }) => {
      const { game, groundHeight, cameraRig, simulate } = window.__dr;
      const p = game.getHero().position;
      p.set(x, groundHeight(x, z), z);
      cameraRig.setYaw(yaw);
      simulate(0.6);
    }, { x, z, yaw });
    await t.sleep(1500);
    await t.shot(name);
  }
}
