// Phase 5a checks: day-night clock, sun and moon, stars, grass, fog, bloom.
// Screenshots at several times of day for a visual review.

export async function run(t) {
  await t.eval(() => window.__dr.state.setState('PLAYING'));

  const clock = await t.eval(() => {
    const { dayNight, simulate } = window.__dr;
    const p0 = dayNight.sky.phase;
    simulate(60);
    return { p0, advanced: dayNight.sky.phase - p0 };
  });
  t.check('a full day lasts 600 s (60 s = 0.1 of the cycle)', Math.abs(clock.advanced - 0.1) < 0.002, JSON.stringify(clock));

  const sunPath = await t.eval(() => {
    const { dayNight } = window.__dr;
    const sample = (phase) => {
      dayNight.setPhase(phase);
      return { y: dayNight.sky.elevation, night: dayNight.sky.night, daylight: dayNight.sky.daylight, clock: dayNight.clockText() };
    };
    return { sunrise: sample(0), noon: sample(0.325), sunset: sample(0.65), midnight: sample(0.825) };
  });
  t.check('sun rises at phase 0 and sets at 0.65', Math.abs(sunPath.sunrise.y) < 0.01 && Math.abs(sunPath.sunset.y) < 0.01, JSON.stringify(sunPath));
  t.check('noon: sun high, full daylight, no night', sunPath.noon.y > 0.8 && sunPath.noon.daylight === 1 && sunPath.noon.night === 0, JSON.stringify(sunPath.noon));
  t.check('midnight: sun below the horizon, full night (stars, moon)', sunPath.midnight.y < -0.8 && sunPath.midnight.night === 1, JSON.stringify(sunPath.midnight));

  const grass = await t.eval(() => {
    const g = window.__dr.grass;
    return { count: g.geometry.instanceCount, visible: g.visible };
  });
  t.check('instanced grass is in the scene', grass.count >= 10000 && grass.visible, JSON.stringify(grass));

  const views = [
    ['01-golden-hour', 0.57, { x: 6, z: 175, yaw: 0, pitch: 0.12 }],
    ['02-noon', 0.3, { x: -40, z: 100, yaw: 0.9, pitch: 0.15 }],
    ['03-sunset', 0.635, { x: 60, z: 120, yaw: -0.5, pitch: 0.1 }],
    ['04-night', 0.8, { x: 6, z: 175, yaw: 2.6, pitch: -0.2 }],
    ['05-grass', 0.58, { x: -70, z: 170, yaw: 0.6, pitch: 0.25 }],
    ['06-valley-fog', 0.6, { x: -60, z: 140, yaw: 1.4, pitch: 0.12 }],
  ];
  for (const [name, phase, view] of views) {
    await t.eval((p, v) => {
      const dr = window.__dr;
      const h = dr.game.getHero();
      h.position.set(v.x, dr.groundHeight(v.x, v.z), v.z);
      dr.dayNight.setPhase(p);
      dr.cameraRig.setYaw(v.yaw);
      dr.cameraRig.setPitch(v.pitch);
      dr.simulate(0.3);
      dr.dayNight.setPhase(p);
      dr.simulate(2.1); // refresh the environment map at the new time
    }, phase, view);
    await t.sleep(2500);
    await t.shot(name);
  }

  // Bloom on dragon fire at dusk
  await t.eval(() => {
    const dr = window.__dr;
    const d = dr.game.getDragon();
    const h = dr.game.getHero();
    dr.dayNight.setPhase(0.66);
    h.position.set(d.position.x + 2, d.position.y, d.position.z);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
    dr.simulate(0.05);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    d.position.set(-16, dr.groundHeight(-16, 125) + 9, 125);
    d.yaw = 0;
    d.pitch = -0.3;
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    dr.simulate(0.6);
    dr.dayNight.setPhase(0.66);
    dr.simulate(2.1);
  });
  await t.sleep(2500);
  await t.shot('07-fire-bloom');
  await t.eval(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })));
}
