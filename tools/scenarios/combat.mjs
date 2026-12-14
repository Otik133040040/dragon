// Phase 3 checks: sword, block, roll, enemies (aggro, attack, leash, loot,
// respawn), dragon fire vs enemies, the boss fight, game over and victory.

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
    return { alive: s.alive, swings, killed: [...dr.killed], coins, gold: dr.gold.getGold() - goldBefore };
  });
  t.check('skeleton dies after 2 sword hits (40 HP)', !skeleton.alive && skeleton.swings === 2, `swings ${skeleton.swings}`);
  t.check('enemyKilled is emitted with type skeleton', skeleton.killed.includes('skeleton'), JSON.stringify(skeleton.killed));
  t.check('skeleton drops 5 gold that is picked up', skeleton.coins === 0 && skeleton.gold === 5, `coins left ${skeleton.coins}, gold +${skeleton.gold}`);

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

  // ---------- Boss ----------
  const bossStart = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    h.hp = 100;
    const c = dr.castle.COURTYARD;
    dr.place((c.minX + c.maxX) / 2, c.maxZ - 2, 0);
    dr.simulate(0.2);
    const closedEarly = dr.castle.isGateClosed();
    dr.place((c.minX + c.maxX) / 2, c.maxZ - 9, 0);
    dr.simulate(0.2);
    const gateClosed = dr.castle.isGateClosed();
    const bar = !document.querySelector('.boss-bar').hidden;
    let telegraph = false;
    for (let i = 0; i < 60 && !telegraph; i++) {
      h.hp = 100;
      dr.simulate(0.1);
      telegraph = dr.boss.action === 'windup';
    }
    return { closedEarly, gateClosed, bar, fighting: dr.boss.fighting, telegraph, attack: dr.boss.attack };
  });
  t.check('gate stays open at the entrance, closes once inside', !bossStart.closedEarly && bossStart.gateClosed && bossStart.fighting, JSON.stringify(bossStart));
  t.check('boss bar shows during the fight', bossStart.bar);
  t.check('boss telegraphs an attack', bossStart.telegraph, `attack ${bossStart.attack}`);
  await t.sleep(1500);
  await t.shot('02-boss-telegraph');

  const bossHits = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    const sources = new Set();
    const original = h.onDamage;
    h.onDamage = (amount, info) => {
      sources.add(info.source);
      original(amount, info);
    };
    for (let i = 0; i < 400; i++) {
      h.hp = 100;
      h.invulnerable = 0;
      // Alternate between close and far so every attack type comes up.
      if (i % 100 === 0) {
        const near = (i / 100) % 2 === 0;
        dr.place(dr.boss.position.x, dr.boss.position.z + (near ? 2.5 : 12), Math.PI);
      }
      dr.simulate(0.1);
    }
    h.onDamage = original;
    return [...sources];
  });
  t.check('boss attacks hurt the hero', bossHits.length >= 2, JSON.stringify(bossHits));

  const phase2 = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    dr.combat.applyDamage(dr.boss, 320, { source: 'test' });
    dr.place(dr.boss.position.x, dr.boss.position.z + 14, Math.PI);
    let boulders = 0;
    let telegraph = 0;
    for (let i = 0; i < 120 && boulders < 3; i++) {
      h.hp = 100;
      dr.place(dr.boss.position.x, dr.boss.position.z + 14, Math.PI);
      dr.simulate(0.05);
      if (dr.boss.action === 'windup' && dr.boss.attack === 'boulderThrow') {
        boulders = dr.bossAttacks.pendingCount();
        telegraph = dr.boss.actionLength;
      }
    }
    return { phase: dr.boss.phase, boulders, telegraph, enraged: document.querySelector('.boss-bar').classList.contains('enraged') };
  });
  t.check('phase 2 below 50% HP: 0.6 s telegraph, 3 boulders', phase2.phase === 2 && phase2.boulders === 3 && Math.abs(phase2.telegraph - 0.6) < 0.01 && phase2.enraged, JSON.stringify(phase2));
  await t.sleep(800);
  await t.shot('03-boss-phase2');

  // ---------- Death, game over, respawn ----------
  const death = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    dr.gold.addGold(95); // 100 in total
    const goldBefore = dr.gold.getGold();
    h.invulnerable = 0;
    dr.combat.applyDamage(h, 500, { source: 'test' });
    const died = dr.died;
    dr.simulate(1);
    const stateEarly = dr.state.getState();
    dr.simulate(1);
    const state = dr.state.getState();
    const bossReset = dr.boss.hp === dr.boss.maxHp && !dr.boss.fighting && !dr.castle.isGateClosed();
    const screen = !document.querySelector('.screen.game-over').hidden;
    dr.respawn();
    dr.state.setState('PLAYING'); // pointer lock is not available in the headless test
    dr.simulate(0.1);
    return {
      died,
      stateEarly,
      state,
      screen,
      bossReset,
      heroHp: h.hp,
      atWell: Math.hypot(h.position.x - 0, h.position.z - 145) < 1,
      goldBefore,
      goldAfter: dr.gold.getGold(),
    };
  });
  t.check('hero death emits playerDied and shows game over after the fall', death.died === 1 && death.stateEarly === 'PLAYING' && death.state === 'GAME_OVER' && death.screen, JSON.stringify(death));
  t.check('boss resets when the hero dies (full HP, gate open)', death.bossReset, JSON.stringify(death));
  t.check('respawn at the well with full HP and -10% gold', death.atWell && death.heroHp === 100 && death.goldAfter === death.goldBefore - 10, JSON.stringify(death));

  // ---------- Victory ----------
  const victory = await t.eval(() => {
    const dr = window.__dr;
    const c = dr.castle.COURTYARD;
    dr.place((c.minX + c.maxX) / 2, c.maxZ - 9, 0);
    dr.simulate(0.2);
    const fighting = dr.boss.fighting;
    dr.game.getHero().invulnerable = 10;
    dr.combat.applyDamage(dr.boss, 600, { source: 'test' });
    const gateOpen = !dr.castle.isGateClosed();
    dr.simulate(1.5);
    const early = dr.state.getState();
    dr.simulate(1.5);
    return { fighting, gateOpen, killed: dr.killed.includes('boss'), early, state: dr.state.getState(), screen: !document.querySelector('.screen.victory').hidden };
  });
  t.check('defeating Varkhul emits enemyKilled boss and opens the gate', victory.fighting && victory.killed && victory.gateOpen, JSON.stringify(victory));
  t.check('victory screen appears after the boss falls', victory.early === 'PLAYING' && victory.state === 'VICTORY' && victory.screen, JSON.stringify(victory));
  await t.sleep(800);
  await t.shot('04-victory');

  await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    const h = dr.game.getHero();
    h.hp = 64;
    dr.place(dr.boss.position.x, dr.boss.position.z + 8, 0);
    dr.simulate(0.5);
  });
  await t.sleep(1500);
  await t.shot('05-boss-rubble-hud');
}
