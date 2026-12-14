// Phase 3 checks: sword, block, roll, enemies (aggro, attack, leash, loot,
// respawn), dragon fire vs enemies, the boss fight, game over and victory.

import { runEnd } from './combatEnd.mjs';

export async function run(t) {
  await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    dr.killed = [];
    dr.events.on('enemyKilled', (e) => dr.killed.push(e.type));
    dr.died = 0;
    dr.events.on('playerDied', () => dr.died++);
    // Helpers used by the checks below.
    dr.place = (x, z, yaw) => {
      const h = dr.game.getHero();
      h.position.set(x, dr.groundHeight(x, z), z);
      if (yaw !== undefined) {
        h.facing = yaw;
        dr.cameraRig.setYaw(yaw);
      }
    };
    dr.click = (button) => {
      window.dispatchEvent(new MouseEvent('mousedown', { button }));
      dr.simulate(1 / 60);
      window.dispatchEvent(new MouseEvent('mouseup', { button }));
    };
    dr.key = (code) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      dr.simulate(1 / 60);
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    };
  });

  // ---------- Sword ----------
  const sword = await t.eval(() => {
    const dr = window.__dr;
    const d = dr.dummy;
    dr.place(d.position.x, d.position.z + 1.8, 0); // south of the dummy, looking north
    dr.click(0);
    dr.simulate(0.3);
    const afterOne = d.hp;
    dr.click(0); // still on cooldown
    dr.simulate(0.2);
    const afterCooldown = d.hp;
    dr.simulate(0.3);
    dr.click(0);
    dr.simulate(0.3);
    const afterTwo = d.hp;
    dr.place(d.position.x, d.position.z + 1.8, Math.PI); // facing away
    dr.simulate(0.7);
    dr.click(0);
    dr.simulate(0.3);
    return { afterOne, afterCooldown, afterTwo, behind: d.hp };
  });
  t.check('sword hits for 20', sword.afterOne === 80, JSON.stringify(sword));
  t.check('sword has a cooldown', sword.afterCooldown === 80 && sword.afterTwo === 60, JSON.stringify(sword));
  t.check('sword misses targets behind the hero', sword.behind === 60, JSON.stringify(sword));

  // ---------- Block and roll ----------
  const defense = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    dr.place(0, 120, 0);
    h.hp = 100;
    h.stamina = 100;
    h.invulnerable = 0;
    window.dispatchEvent(new MouseEvent('mousedown', { button: 2 }));
    dr.simulate(0.3);
    const blocking = h.blocking;
    const speedMultiplier = h.speedMultiplier;
    const front = { x: h.position.x, z: h.position.z - 3 };
    const combat = dr.combat;
    combat.applyDamage(h, 20, { source: 'test', from: front });
    const blockedHp = h.hp;
    const staminaAfterBlock = h.stamina;
    window.dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
    dr.simulate(0.1);
    combat.applyDamage(h, 20, { source: 'test', from: front });
    const unblockedHp = h.hp;

    h.stamina = 100;
    const start = h.position.clone();
    dr.key('KeyQ');
    const invulnerable = h.invulnerable > 0;
    const dealt = combat.applyDamage(h, 20, { source: 'test', from: front });
    const staminaAfterRoll = h.stamina;
    dr.simulate(0.6);
    return { blocking, speedMultiplier, blockedHp, staminaAfterBlock, unblockedHp, invulnerable, dealt, staminaAfterRoll, rolled: h.position.distanceTo(start), stillInvulnerable: h.invulnerable > 0 };
  });
  t.check('right click blocks and slows the hero', defense.blocking && defense.speedMultiplier === 0.5, JSON.stringify(defense));
  t.check('block takes 70% less damage and costs 10 stamina', Math.abs(defense.blockedHp - 94) < 0.01 && Math.abs(defense.staminaAfterBlock - 90) < 0.5, JSON.stringify(defense));
  t.check('unblocked hit does full damage', Math.abs(defense.unblockedHp - 74) < 0.01, JSON.stringify(defense));
  t.check('roll costs 25 stamina, gives i-frames and moves the hero', defense.invulnerable && defense.dealt === 0 && Math.abs(defense.staminaAfterRoll - 75) < 0.5 && defense.rolled > 3 && !defense.stillInvulnerable, JSON.stringify(defense));

  // ---------- Troll: aggro, attack, leash ----------
  const troll = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    h.hp = 100;
    const tr = dr.enemies.find((e) => e.type === 'troll');
    dr.place(tr.position.x + 15, tr.position.z, Math.PI / 2);
    const startGap = h.position.distanceTo(tr.position);
    dr.simulate(1);
    const mode = tr.mode;
    dr.simulate(5);
    const hpAfter = h.hp;
    const gap = Math.hypot(h.position.x - tr.position.x, h.position.z - tr.position.z);
    return { startGap, mode, hpAfter, gap, barVisible: tr.bar.group.visible };
  });
  t.check('troll chases the hero within 20 units', troll.mode === 'chase', JSON.stringify(troll));
  t.check('troll catches up and attacks for 25', troll.gap < 4 && troll.hpAfter <= 75, JSON.stringify(troll));
  t.check('enemy health bar shows in a fight', troll.barVisible);
  await t.sleep(1500);
  await t.shot('01-troll');

  const leash = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    h.hp = 100;
    const tr = dr.enemies.find((e) => e.type === 'troll');
    dr.place(tr.home.x + 45, tr.home.z, 0);
    dr.simulate(0.2);
    const mode = tr.mode;
    dr.place(tr.home.x + 120, tr.home.z + 60, 0);
    dr.simulate(20);
    return { mode, after: tr.mode, homeGap: Math.hypot(tr.position.x - tr.home.x, tr.position.z - tr.home.z), hp: tr.hp };
  });
  t.check('troll gives up beyond 40 units and walks home', leash.mode === 'return' && leash.after === 'idle' && leash.homeGap < 9, JSON.stringify(leash));

  // ---------- Skeleton: kill, loot, respawn ----------
  const skeleton = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    const s = dr.enemies.find((e) => e.type === 'skeleton');
    const goldBefore = dr.gold.getGold();
    const killsBefore = dr.killed.length;
    let swings = 0;
    while (s.alive && swings < 10) {
      h.hp = 100;
      dr.place(s.position.x, s.position.z + 1.6, 0); // just south of it, facing north
      dr.click(0);
      dr.simulate(0.65);
      swings++;
    }
    const coins = dr.coins.length;
    dr.simulate(1.5); // walk-free pickup: the coin floats to the hero
    // A swing can also catch a skeleton standing right next to it: 5 gold each.
    const skeletonKills = dr.killed.slice(killsBefore).filter((type) => type === 'skeleton').length;
    return { alive: s.alive, swings, killed: [...dr.killed], coins, gold: dr.gold.getGold() - goldBefore, skeletonKills };
  });
  t.check('skeleton dies after 2 sword hits (40 HP)', !skeleton.alive && skeleton.swings === 2, `swings ${skeleton.swings}`);
  t.check('enemyKilled is emitted with type skeleton', skeleton.killed.includes('skeleton'), JSON.stringify(skeleton.killed));
  t.check('each skeleton drops 5 gold that is picked up', skeleton.coins === 0 && skeleton.skeletonKills >= 1 && skeleton.gold === 5 * skeleton.skeletonKills, `coins left ${skeleton.coins}, gold +${skeleton.gold}, kills ${skeleton.skeletonKills}`);

  const respawned = await t.eval(() => {
    const dr = window.__dr;
    const s = dr.enemies.find((e) => e.type === 'skeleton');
    dr.place(0, 120, 0);
    dr.simulate(30);
    const early = s.alive;
    dr.simulate(16);
    return { early, later: s.alive, hp: s.hp };
  });
  t.check('skeleton respawns after 45 s', !respawned.early && respawned.later && respawned.hp === 40, JSON.stringify(respawned));

  // ---------- Dragon fire vs enemies ----------
  const fire = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    const d = dr.game.getDragon();
    const tr = dr.enemies.find((e) => e.type === 'troll' && e.alive);
    dr.place(d.position.x + 2, d.position.z, 0);
    dr.key('KeyF');
    const hp0 = tr.hp;
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    for (let i = 0; i < 30; i++) {
      d.position.set(tr.position.x, dr.groundHeight(tr.position.x, tr.position.z + 9) + 5, tr.position.z + 9);
      d.yaw = 0;
      d.pitch = -0.35;
      dr.simulate(0.05);
    }
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    return { state: dr.state.getState(), hp0, hp: tr.hp, heroHp: h.hp };
  });
  t.check('dragon fire hurts trolls', fire.state === 'RIDING' && fire.hp < fire.hp0, JSON.stringify(fire));
  await t.eval(() => {
    const dr = window.__dr;
    const d = dr.game.getDragon();
    d.position.set(40, dr.groundHeight(40, 110) + 15, 110);
    dr.key('KeyF');
    dr.simulate(4);
  });

  await runEnd(t);
}
