// Phase 4 checks: NPCs, dialogue, the 5 quests driven by events, rewards,
// quest tracker, gold, compass, quest log, minimap, save and load.

async function setup(t) {
  await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    dr.log = [];
    for (const name of ['npcTalked', 'questCompleted', 'goldChanged']) dr.events.on(name, (e) => dr.log.push([name, e]));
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
    // Walks up to an NPC, presses E and returns what the dialogue shows.
    dr.talk = (id) => {
      const npc = dr.npcs.find((n) => n.id === id);
      dr.state.setState('PLAYING');
      dr.place(npc.root.position.x, npc.root.position.z + 2, 0);
      dr.simulate(0.1);
      const prompt = document.querySelector('.prompt-hint').textContent;
      dr.key('KeyE');
      const box = document.querySelector('.dialogue');
      return {
        prompt,
        state: dr.state.getState(),
        visible: !box.hidden,
        text: box.querySelector('.text').textContent,
        buttons: [...box.querySelectorAll('button')].map((b) => b.textContent),
      };
    };
    dr.choose = (index) => {
      document.querySelectorAll('.dialogue button')[index].click();
      dr.state.setState('PLAYING'); // pointer lock is not available headless
      dr.simulate(0.05);
    };
  });
}

export async function run(t) {
  await setup(t);

  const npcs = await t.eval(() => window.__dr.npcs.map((n) => n.id));
  t.check('5 villagers and the bridge guard exist', npcs.length === 6 && npcs.includes('tomas'), npcs.join(','));

  const tracker0 = await t.eval(() => document.querySelector('.quest-tracker').textContent);
  t.check('tracker hints to talk to villagers at the start', tracker0.includes('Bicaralah'), tracker0);

  // ---------- Quest 1: mushrooms ----------
  const sari = await t.eval(() => window.__dr.talk('sari'));
  t.check('E prompt appears near an NPC', sari.prompt.includes('Bu Sari'), sari.prompt);
  t.check('E opens the dialogue (DIALOG state) with a quest offer', sari.state === 'DIALOG' && sari.visible && sari.buttons[0].includes('Terima'), JSON.stringify(sari));
  t.check('talking emits npcTalked', await t.eval(() => window.__dr.log.some(([n, e]) => n === 'npcTalked' && e.npcId === 'sari')));
  await t.sleep(1200);
  await t.shot('01-dialogue');

  const mushrooms = await t.eval(() => {
    const dr = window.__dr;
    dr.choose(0);
    const status = dr.quests.getStatus('mushrooms');
    const tracker = document.querySelector('.quest-tracker').textContent;
    for (let i = 0; i < 4; i++) dr.events.emit('itemCollected', { item: 'mushroom' });
    const progress = dr.quests.getProgress('mushrooms');
    const trackerMid = document.querySelector('.quest-tracker').textContent;
    dr.events.emit('itemCollected', { item: 'mushroom' });
    return { status, tracker, progress, trackerMid, after: dr.quests.getStatus('mushrooms'), gold: dr.gold.getGold(), completed: dr.log.some(([n, e]) => n === 'questCompleted' && e.questId === 'mushrooms') };
  });
  t.check('accepting makes the quest active and shows it in the tracker', mushrooms.status === 'active' && mushrooms.tracker.includes('Jamur untuk ramuan'), mushrooms.tracker);
  t.check('itemCollected events advance the quest (4/5)', mushrooms.progress === 4 && mushrooms.trackerMid.includes('4/5'), mushrooms.trackerMid);
  t.check('5 mushrooms complete it: +30 gold, questCompleted', mushrooms.after === 'completed' && mushrooms.gold === 30 && mushrooms.completed, JSON.stringify(mushrooms));
  const goldText = await t.eval(() => document.querySelector('.gold .amount').textContent);
  t.check('gold counter shows the reward', goldText === '30', goldText);

  // ---------- Quest 3: letter to Tomas (quest 4 is locked until then) ----------
  const letter = await t.eval(() => {
    const dr = window.__dr;
    const lockedDungeon = dr.quests.getStatus('dungeon');
    const early = dr.talk('tomas'); // before the letter: just a greeting
    dr.choose(0);
    const earlyStatus = dr.quests.getStatus('letter');
    dr.talk('maren');
    dr.choose(0);
    const active = dr.quests.getStatus('letter');
    const delivered = dr.talk('tomas');
    dr.choose(0);
    return { lockedDungeon, early: early.text, earlyStatus, active, delivered: delivered.text, after: dr.quests.getStatus('letter'), dungeon: dr.quests.getStatus('dungeon') };
  });
  t.check('dungeon quest is locked until the letter is delivered', letter.lockedDungeon === 'locked' && letter.dungeon === 'available', JSON.stringify(letter));
  t.check('talking to Tomas without the letter does nothing', letter.earlyStatus === 'available', letter.early);
  t.check('npcTalked with Tomas completes the letter quest', letter.active === 'active' && letter.after === 'completed' && letter.delivered.includes('Surat'), letter.delivered);

  // ---------- Quest 2: trolls ----------
  const trolls = await t.eval(() => {
    const dr = window.__dr;
    dr.talk('bram');
    dr.choose(0);
    dr.events.emit('enemyKilled', { type: 'skeleton' }); // does not count
    for (let i = 0; i < 3; i++) dr.events.emit('enemyKilled', { type: 'troll' });
    return { status: dr.quests.getStatus('trolls'), gold: dr.gold.getGold() };
  });
  t.check('3 enemyKilled trolls complete the troll quest', trolls.status === 'completed' && trolls.gold === 110, JSON.stringify(trolls));

  // ---------- Quest 4: dungeon door (real areaEntered from the world) ----------
  const dungeon = await t.eval(() => {
    const dr = window.__dr;
    dr.talk('lina');
    dr.choose(0);
    const tracked = document.querySelector('.quest-tracker .tracked')?.textContent ?? '';
    // Compass: facing north the quest marker (north-west) is left of centre.
    dr.cameraRig.setYaw(0);
    dr.simulate(0.1);
    const north = document.querySelector('.compass .mark.cardinal').style.left;
    const marker = parseFloat(document.querySelector('.compass .quest-marker').style.left);
    return { tracked, north, marker };
  });
  t.check('newest quest is tracked', dungeon.tracked.includes('Pintu di tebing'), dungeon.tracked);
  t.check('compass shows north in the middle and the quest marker to the left', dungeon.north === '50%' && dungeon.marker < 50, JSON.stringify(dungeon));
  await t.eval(() => window.__dr.simulate(0.2));
  await t.sleep(1200);
  await t.shot('02-hud');

  const door = await t.eval(() => {
    const dr = window.__dr;
    dr.place(-230, -176, 0); // within the door's 6-unit trigger
    dr.simulate(0.3);
    return { status: dr.quests.getStatus('dungeon'), boss: dr.quests.getStatus('boss') };
  });
  t.check('reaching the dungeon door completes quest 4 and unlocks the boss quest', door.status === 'completed' && door.boss === 'available', JSON.stringify(door));

  // ---------- Quest log and minimap ----------
  const ui = await t.eval(() => {
    const dr = window.__dr;
    dr.key('KeyJ');
    const log = document.querySelector('.quest-log');
    const open = !log.hidden;
    const text = log.textContent;
    const state = dr.state.getState();
    dr.key('KeyM');
    dr.simulate(0.2);
    return { open, text, state, large: document.querySelector('.minimap').classList.contains('large') };
  });
  t.check('J opens the quest log without pausing', ui.open && ui.state === 'PLAYING' && ui.text.includes('Selesai') && ui.text.includes('Ksatria batu'), ui.state);
  t.check('M enlarges the minimap', ui.large);
  await t.sleep(1200);
  await t.shot('03-questlog-map');
  await t.eval(() => {
    const dr = window.__dr;
    dr.key('KeyJ');
    dr.key('KeyM');
  });

  // ---------- Quest 5: boss ----------
  const boss = await t.eval(() => {
    const dr = window.__dr;
    dr.talk('doran');
    dr.choose(0);
    const c = dr.castle.COURTYARD;
    dr.place((c.minX + c.maxX) / 2, c.maxZ - 9, 0);
    dr.simulate(0.2);
    dr.game.getHero().invulnerable = 10;
    dr.combat.applyDamage(dr.boss, 600, { source: 'test' });
    dr.simulate(3);
    return { status: dr.quests.getStatus('boss'), gold: dr.gold.getGold(), state: dr.state.getState() };
  });
  t.check('defeating Varkhul completes the boss quest', boss.status === 'completed' && boss.gold === 350 && boss.state === 'VICTORY', JSON.stringify(boss));

  // ---------- Save and load ----------
  const saved = await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    dr.place(30, 120, 0);
    dr.game.getHero().hp = 73;
    dr.state.setState('PAUSED'); // pausing autosaves
    return JSON.parse(localStorage.getItem('dragonRealm.save'));
  });
  t.check('pause writes a version 1 save', saved?.version === 1 && saved.player.gold === 350 && saved.bossDefeated === true && saved.quests.boss.status === 'completed', JSON.stringify(saved?.player));

  await t.page.reload({ waitUntil: 'load' });
  await t.page.waitForFunction(() => window.__dr !== undefined, { timeout: 30000 });
  await t.sleep(1000);
  const loaded = await t.eval(() => {
    const dr = window.__dr;
    const h = dr.game.getHero();
    return {
      gold: dr.gold.getGold(),
      hp: h.hp,
      x: h.position.x,
      z: h.position.z,
      quests: dr.quests.QUESTS.map((q) => dr.quests.getStatus(q.id)),
      boss: dr.boss.defeated,
      gateClosed: dr.castle.isGateClosed(),
      goldText: document.querySelector('.gold .amount').textContent,
    };
  });
  t.check('reload restores gold, HP, position, quests and the boss', loaded.gold === 350 && loaded.goldText === '350' && loaded.hp === 73 && Math.abs(loaded.x - 30) < 1 && Math.abs(loaded.z - 120) < 1 && loaded.quests.every((s) => s === 'completed') && loaded.boss && !loaded.gateClosed, JSON.stringify(loaded));

  // A broken or outdated save is ignored without console errors.
  // The bad save is written before the page scripts run, after the old page saved on unload.
  await t.page.evaluateOnNewDocument(() => {
    const bad = sessionStorage.getItem('dr.badSave');
    if (bad !== null) {
      localStorage.setItem('dragonRealm.save', bad);
      sessionStorage.removeItem('dr.badSave');
    }
  });
  for (const bad of ['{not json', JSON.stringify({ version: 99, player: {} })]) {
    await t.eval((value) => sessionStorage.setItem('dr.badSave', value), bad);
    await t.page.reload({ waitUntil: 'load' });
    await t.page.waitForFunction(() => window.__dr !== undefined, { timeout: 30000 });
    await t.sleep(500);
    const fresh = await t.eval(() => ({ gold: window.__dr.gold.getGold(), mushrooms: window.__dr.quests.getStatus('mushrooms') }));
    t.check(`invalid save is ignored (${bad.slice(0, 12)}...)`, fresh.gold === 0 && fresh.mushrooms === 'available', JSON.stringify(fresh));
  }
}
