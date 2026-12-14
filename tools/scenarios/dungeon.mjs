// Phase 5b checks: dungeon interior (enter, dark, torches, skeletons, chest,
// leave, no dragon), Low/High quality toggle, and draw-call measurements.

export async function run(t) {
  await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    dr.place = (x, z, yaw = 0) => {
      const h = dr.game.getHero();
      h.position.set(x, dr.groundHeight(x, z), z);
      h.facing = yaw;
      dr.cameraRig.setYaw(yaw);
    };
    dr.key = (code) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      dr.simulate(1 / 60);
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    };
    dr.prompt = () => (document.querySelector('.prompt-hint').hidden ? '' : document.querySelector('.prompt-hint').textContent);
  });

  // ---------- Draw calls in the valley (High) ----------
  const valley = await t.eval(() => {
    const dr = window.__dr;
    const views = {};
    for (const [name, x, z, yaw] of [['village', 0, 175, 0], ['castle', 180, -170, 0], ['forest', 200, 150, 0.5]]) {
      dr.place(x, z, yaw);
      dr.simulate(0.2);
      views[name] = dr.measure();
    }
    return views;
  });
  t.check('draw calls measured (High, valley)', true, JSON.stringify(valley));

  // ---------- Enter the dungeon ----------
  const enter = await t.eval(() => {
    const dr = window.__dr;
    const door = { x: -230, z: -180 };
    dr.place(door.x, door.z + 2.5, 0);
    dr.simulate(0.1);
    const prompt = dr.prompt();
    dr.key('KeyE');
    dr.simulate(1);
    const h = dr.game.getHero();
    const lights = dr.scene.children.filter((o) => o.isPointLight && o.visible).length;
    return { prompt, inside: dr.dungeonGame.isInside(), y: h.position.y, lights, env: dr.scene.environmentIntensity, fogFar: dr.scene.fog.far, grass: dr.grass.visible };
  });
  t.check('E at the door shows a prompt and enters the dungeon', enter.prompt.includes('masuk dungeon') && enter.inside && Math.abs(enter.y + 40) < 0.1, JSON.stringify(enter));
  t.check('inside it is dark: no sky light, short dark fog, no grass', enter.env < 0.1 && enter.fogFar <= 60 && !enter.grass, JSON.stringify(enter));
  t.check('at most 3 torch lights are on (≤ 4 dynamic lights)', enter.lights >= 1 && enter.lights <= 3, `lights ${enter.lights}`);
  await t.sleep(2000);
  await t.shot('01-entrance');

  const walls = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    const start = h.position.clone();
    // Walk east for 6 s: the entrance hall is only 7 cells wide.
    dr.cameraRig.setYaw(-Math.PI / 2);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    dr.simulate(6);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    return { moved: h.position.x - start.x, y: h.position.y };
  });
  t.check('dungeon walls block the hero', walls.moved > 3 && walls.moved < 11 && Math.abs(walls.y + 40) < 0.1, JSON.stringify(walls));

  const summon = await t.eval(() => {
    const dr = window.__dr;
    dr.key('KeyR');
    return [...document.querySelectorAll('.notification')].map((n) => n.textContent).some((x) => x.includes('dalam dungeon'));
  });
  t.check('the dragon cannot be summoned inside', summon);

  // ---------- Skeletons and chest ----------
  const hall = await t.eval(() => {
    const dr = window.__dr;
    const inside = dr.enemies.filter((e) => e.type === 'skeleton' && dr.dungeonGame.isInside.call(null) !== undefined && e.home.x < -600);
    const layout = dr.dungeonInterior.getLayout();
    dr.place(layout.chest.x, layout.chest.z + 9, 0);
    dr.simulate(1.5);
    const chasing = inside.filter((e) => e.mode === 'chase' || e.mode === 'attack').length;
    return { count: inside.length, chasing };
  });
  t.check('4 skeletons guard the dungeon hall and attack', hall.count === 4 && hall.chasing >= 1, JSON.stringify(hall));
  await t.sleep(2000);
  await t.shot('02-hall');

  const chest = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    for (const e of dr.enemies) if (e.home.x < -600) e.alive = false, (e.mode = 'dead'), (e.respawnTimer = 999), (e.deadTime = 99);
    const layout = dr.dungeonInterior.getLayout();
    const gold0 = dr.gold.getGold();
    dr.place(layout.chest.x, layout.chest.z + 2, 0);
    h.hp = 100;
    dr.simulate(0.1);
    const prompt = dr.prompt();
    dr.key('KeyE');
    const open = dr.dungeonInterior.isChestOpen();
    dr.simulate(2.5); // coins float to the hero
    const gold = dr.gold.getGold() - gold0;
    dr.simulate(0.1);
    const again = dr.prompt();
    return { prompt, open, gold, again, saved: JSON.parse(localStorage.getItem('dragonRealm.save'))?.dungeonChestOpened };
  });
  t.check('E opens the chest once: 100 gold, state saved', chest.prompt.includes('peti') && chest.open && chest.gold === 100 && !chest.again.includes('peti') && chest.saved === true, JSON.stringify(chest));
  await t.sleep(1500);
  await t.shot('03-chest');

  // ---------- Leave ----------
  const leave = await t.eval(() => {
    const dr = window.__dr;
    const layout = dr.dungeonInterior.getLayout();
    dr.place(layout.entrance.x, layout.entrance.z - 0.5, Math.PI);
    dr.simulate(0.1);
    const prompt = dr.prompt();
    dr.key('KeyE');
    dr.simulate(1);
    const h = dr.game.getHero();
    return { prompt, inside: dr.dungeonGame.isInside(), x: h.position.x, z: h.position.z, env: dr.scene.environmentIntensity, grass: dr.grass.visible };
  });
  t.check('E on the stairs leaves the dungeon by the door', leave.prompt.includes('keluar') && !leave.inside && Math.hypot(leave.x + 230, leave.z + 176) < 2 && leave.env > 0.2, JSON.stringify(leave));

  // ---------- Quality toggle ----------
  const low = await t.eval(() => {
    const dr = window.__dr;
    dr.place(0, 175, 0);
    dr.state.setState('PAUSED');
    document.querySelector('[data-quality="low"]').click();
    const state = dr.state.getState();
    dr.state.setState('PLAYING');
    dr.simulate(0.2);
    return {
      state,
      current: dr.quality.get(),
      shadows: dr.renderer.shadowMap.enabled,
      grass: dr.grass.geometry.instanceCount,
      pixelRatio: dr.renderer.getPixelRatio(),
      far: dr.camera.far,
      saved: JSON.parse(localStorage.getItem('dragonRealm.save'))?.settings?.quality,
      draw: dr.measure(),
    };
  });
  t.check('Low quality applies at once from the pause menu (no resume)', low.state === 'PAUSED' && low.current === 'low' && !low.shadows && low.grass === 18000 && low.pixelRatio === 1 && low.far === 800 && low.saved === 'low', JSON.stringify(low));
  await t.sleep(1500);
  await t.shot('04-low-quality');

  const high = await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PAUSED');
    document.querySelector('[data-quality="high"]').click();
    dr.state.setState('PLAYING');
    dr.simulate(0.2);
    return { current: dr.quality.get(), shadows: dr.renderer.shadowMap.enabled, grass: dr.grass.geometry.instanceCount, draw: dr.measure() };
  });
  t.check('High quality switches everything back on', high.current === 'high' && high.shadows && high.grass === 70000, JSON.stringify(high));
}
