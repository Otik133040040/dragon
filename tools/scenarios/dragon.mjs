// Phase 2 checks: mount prompt, mounting, flight, climbing, height limits,
// fire damages the dummy, no landing on water, landing, summoning, cooldown,
// castle barrier, camera transition.

const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));

export async function run(t) {
  await t.eval(() => window.__dr.state.setState('PLAYING'));

  // Walk up to the dragon and check the prompt.
  const promptText = await t.eval(() => {
    const { game, groundHeight, simulate, cameraRig } = window.__dr;
    const d = game.getDragon();
    const p = game.getHero().position;
    p.set(d.position.x + 4, 0, d.position.z + 4);
    p.y = groundHeight(p.x, p.z);
    cameraRig.setYaw(0.8);
    simulate(0.1);
    return document.querySelector('.prompt-hint')?.textContent ?? '';
  });
  t.check('"Tekan F untuk naik naga" appears near the dragon', promptText.includes('naik naga'), promptText);
  await t.sleep(1200);
  await t.shot('01-dragon-ground');

  // Mount
  const mounted = await t.eval(() => {
    const { game, simulate, state } = window.__dr;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    return { state: state.getState(), mounted: game.getHero().mounted, mode: game.getDragon().mode };
  });
  t.check('F mounts the dragon (state RIDING)', mounted.state === 'RIDING' && mounted.mounted && mounted.mode === 'flying', JSON.stringify(mounted));

  // Fly forward with W for 3 s
  const flight = await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const d = game.getDragon();
    const start = d.position.clone();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    simulate(3);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    const hero = game.getHero().position;
    return {
      moved: Math.hypot(d.position.x - start.x, d.position.z - start.z),
      altitude: d.position.y - groundHeight(d.position.x, d.position.z),
      speed: d.speed,
      riderGap: hero.distanceTo(d.position),
    };
  });
  t.check('dragon flies forward and speeds up with W', flight.moved > 50 && flight.speed > 30, `moved ${flight.moved.toFixed(0)}, speed ${flight.speed.toFixed(0)}`);
  t.check('dragon stays above the ground', flight.altitude >= 2.9, `altitude ${flight.altitude.toFixed(1)}`);
  t.check('hero rides on the saddle', flight.riderGap < 5, `gap ${flight.riderGap.toFixed(2)}`);

  const climb = await t.eval(() => {
    const { game, simulate } = window.__dr;
    const d = game.getDragon();
    const y0 = d.position.y;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    simulate(2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    return d.position.y - y0;
  });
  t.check('Space climbs', climb > 15, `climbed ${climb.toFixed(1)}`);

  const ceiling = await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const d = game.getDragon();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    simulate(20);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    return d.position.y - groundHeight(d.position.x, d.position.z);
  });
  t.check('altitude is capped at 150 above the ground', ceiling <= 150.5, `altitude ${ceiling.toFixed(1)}`);

  // Fire at the training dummy
  const fire = await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const d = game.getDragon();
    d.position.set(-16, groundHeight(-16, 114) + 5, 114);
    d.yaw = 0;
    d.pitch = -0.35;
    d.speed = 15;
    const dummy = window.__dr.scene.getObjectByName?.('none');
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    let minHp = Infinity;
    for (let i = 0; i < 20; i++) {
      d.position.z = 114; // hover in place for the test
      d.pitch = -0.35;
      simulate(0.05);
      minHp = Math.min(minHp, window.__dr.dummy.hp);
    }
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    return { minHp, firing: d.firing };
  });
  t.check('fire breath damages the training dummy', fire.minHp < 100, `dummy hp ${fire.minHp.toFixed(1)}`);
  await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const d = game.getDragon();
    d.position.set(-16, groundHeight(-16, 120) + 8, 120);
    d.yaw = 0;
    d.pitch = -0.3;
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    simulate(0.5);
  });
  await t.sleep(1500);
  await t.shot('02-fire');
  await t.eval(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })));

  // Landing over water is refused
  const water = await t.eval(() => {
    const { game, simulate } = window.__dr;
    const d = game.getDragon();
    d.position.set(60, 12, 47);
    d.pitch = 0;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    const texts = [...document.querySelectorAll('.notification')].map((n) => n.textContent);
    return { mode: d.mode, texts };
  });
  t.check('cannot land on water', water.mode === 'flying' && water.texts.some((x) => x.includes('Tidak bisa mendarat')), JSON.stringify(water));

  // Landing on land
  const landed = await t.eval(() => {
    const { game, simulate, state, groundHeight } = window.__dr;
    const d = game.getDragon();
    d.position.set(40, groundHeight(40, 110) + 20, 110);
    d.speed = 20;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    simulate(4);
    const h = game.getHero();
    return {
      state: state.getState(),
      mode: d.mode,
      heroOnGround: Math.abs(h.position.y - groundHeight(h.position.x, h.position.z)) < 0.1,
      gap: Math.hypot(h.position.x - d.position.x, h.position.z - d.position.z),
    };
  });
  t.check('F lands and dismounts on dry ground', landed.state === 'PLAYING' && landed.mode === 'ground' && landed.heroOnGround, JSON.stringify(landed));

  // Summon from far away
  const summon = await t.eval(() => {
    const { game, simulate, groundHeight } = window.__dr;
    const h = game.getHero();
    h.position.set(-120, 0, 200);
    h.position.y = groundHeight(-120, 200);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }));
    const d = game.getDragon();
    const modeAfterCall = d.mode;
    let arrivedAt = null;
    for (let i = 0; i < 100; i++) {
      simulate(0.1);
      if (d.mode === 'ground') {
        arrivedAt = (i + 1) * 0.1;
        break;
      }
    }
    return { modeAfterCall, arrivedAt, gap: Math.hypot(h.position.x - d.position.x, h.position.z - d.position.z) };
  });
  t.check('R summons the dragon, it lands next to the hero in ~3 s', summon.modeAfterCall === 'summon' && summon.arrivedAt !== null && summon.arrivedAt < 6 && summon.gap < 10, JSON.stringify(summon));

  const cooldown = await t.eval(() => {
    const { game, simulate } = window.__dr;
    const h = game.getHero();
    h.position.x += 40;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }));
    return [...document.querySelectorAll('.notification')].map((n) => n.textContent).some((x) => x.includes('beristirahat'));
  });
  t.check('summon has a cooldown', cooldown);

  // Castle barrier
  const barrier = await t.eval(() => {
    const { game, simulate, state } = window.__dr;
    const d = game.getDragon();
    const h = game.getHero();
    // Mount again directly
    h.position.set(d.position.x + 2, d.position.y, d.position.z);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    d.position.set(180, 70, -140);
    d.yaw = 0; // fly north into the castle
    d.pitch = 0;
    simulate(6);
    return { state: state.getState(), distance: Math.hypot(d.position.x - 180, d.position.z + 230) };
  });
  t.check('dragon cannot fly into the castle', barrier.distance >= 49.9, JSON.stringify(barrier));
  await t.eval(() => window.__dr.simulate(0.3));
  await t.sleep(1500);
  await t.shot('03-riding');
}
