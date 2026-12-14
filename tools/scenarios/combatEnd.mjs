// Phase 3 checks, second half: the boss fight, game over and victory.
// Called from combat.mjs after its helpers are installed.

export async function runEnd(t) {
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
