// Screenshots from fixed viewpoints for a visual check.
// Each view: [name, heroX, heroZ, cameraYaw, cameraPitch?]

const VIEWS = [
  ['river', 60, 75, 0.2],
  ['castle', 180, -170, 0, 0.15],
  ['dungeon', -226, -165, 0.3, 0.2],
  ['village', 0, 120, Math.PI, 0.35],
];

export async function run(t) {
  await t.eval(() => window.__dr.state.setState('PLAYING'));
  for (const [name, x, z, yaw, pitch] of VIEWS) {
    await t.eval(({ x, z, yaw, pitch }) => {
      const { game, groundHeight, cameraRig, simulate, input } = window.__dr;
      const p = game.getHero().position;
      p.set(x, groundHeight(x, z), z);
      cameraRig.setYaw(yaw);
      if (pitch !== undefined) cameraRig.setPitch?.(pitch);
      simulate(0.8);
    }, { x, z, yaw, pitch });
    await t.sleep(1500);
    await t.shot(name);
  }
}
