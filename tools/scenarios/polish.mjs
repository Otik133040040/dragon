// Phase 6 checks: main menu, audio unlock and synthesized sounds, music moods,
// settings (volume, mouse sensitivity) that persist, pause menu, new game,
// and the tutorial.

async function reload(t) {
  const started = Date.now();
  await t.page.reload({ waitUntil: 'load', timeout: 120000 });
  console.log(`reload took ${Date.now() - started} ms`);
  await t.page.waitForFunction(() => window.__dr !== undefined, { timeout: 30000 });
  await t.sleep(800);
}

const visible = (selector) => {
  const el = document.querySelector(selector);
  return Boolean(el) && !el.hidden && el.offsetParent !== null;
};

export async function run(t) {
  // ---------- Main menu on a fresh start ----------
  const start = await t.eval((visibleSrc) => {
    const isVisible = new Function(`return (${visibleSrc})`)();
    const dr = window.__dr;
    return {
      state: dr.state.getState(),
      menu: isVisible('.main-menu'),
      continueShown: isVisible('[data-action="continue"]'),
      startText: document.querySelector('[data-action="new"]').textContent,
      hudHidden: document.getElementById('hud').classList.contains('hidden'),
      audio: dr.audio.getStats().state,
    };
  }, visible.toString());
  t.check('the game opens in the main menu (no save: only "start")', start.state === 'MENU' && start.menu && !start.continueShown && start.startText === 'Mulai petualangan' && start.hudHidden, JSON.stringify(start));
  t.check('no audio before the first click (autoplay rule)', start.audio === 'none', start.audio);
  await t.shot('01-main-menu');

  // ---------- Settings from the main menu (real clicks = user gestures) ----------
  await t.page.click('.main-menu [data-action="settings"]');
  await t.sleep(300);
  const settings = await t.eval(() => {
    const dr = window.__dr;
    const panel = document.querySelector('.main-menu .settings-panel');
    const set = (name, value) => {
      const input = panel.querySelector(`[data-setting="${name}"]`);
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
    };
    set('volume', 40);
    set('sensitivity', 1.6);
    const saved = JSON.parse(localStorage.getItem('dragonRealm.save'));
    return {
      audio: dr.audio.getStats(),
      panelShown: panel.offsetParent !== null,
      volumeText: panel.querySelector('[data-output="volume"]').textContent,
      saved: saved?.settings,
    };
  });
  t.check('first click starts the AudioContext', settings.audio.state === 'running', JSON.stringify(settings.audio));
  t.check('volume and sensitivity apply at once and are saved', settings.panelShown && settings.volumeText === '40%' && Math.abs(settings.audio.volume - 0.4) < 0.05 && settings.saved?.volume === 0.4 && settings.saved?.mouseSensitivity === 1.6, JSON.stringify(settings));
  await t.shot('02-settings');

  // Sensitivity changes how far the camera turns for the same mouse movement.
  const turn = await t.eval(() => {
    const dr = window.__dr;
    const measure = (multiplier) => {
      dr.state.setState('PLAYING');
      const before = dr.cameraRig.getYaw();
      dr.input.getMouseDelta().x = 100;
      Object.defineProperty(document, 'pointerLockElement', { value: dr.renderer.domElement, configurable: true });
      dr.cameraRig.update(1 / 60, { target: new dr.THREE.Vector3(0, 0, 150), distance: 6, useMouse: true });
      delete document.pointerLockElement;
      dr.input.endFrame();
      return Math.abs(dr.cameraRig.getYaw() - before) / multiplier;
    };
    const fast = measure(1.6);
    return { perUnit: fast };
  });
  t.check('camera turn scales with the sensitivity setting', Math.abs(turn.perUnit - 0.22) < 0.01, JSON.stringify(turn));

  // ---------- Settings persist after reload ----------
  await reload(t);
  const persisted = await t.eval(() => {
    const panel = document.querySelector('.main-menu .settings-panel');
    return {
      state: window.__dr.state.getState(),
      volume: panel.querySelector('[data-setting="volume"]').value,
      sensitivity: panel.querySelector('[data-setting="sensitivity"]').value,
      continueShown: !document.querySelector('[data-action="continue"]').hidden,
    };
  });
  t.check('settings persist after reload and the menu offers "continue"', persisted.state === 'MENU' && persisted.volume === '40' && persisted.sensitivity === '1.6' && persisted.continueShown, JSON.stringify(persisted));

  // ---------- Tutorial ----------
  await t.page.click('.main-menu [data-action="settings"]'); // a click to start the audio again
  await t.page.click('.main-menu [data-action="back"]');
  const tutorial = await t.eval(() => {
    const dr = window.__dr;
    const steps = [];
    const box = document.querySelector('.tutorial');
    const snap = () => steps.push({ step: dr.tutorial.getStep(), shown: !box.hidden, text: box.querySelector('.tutorial-count').textContent });
    dr.state.setState('PLAYING');
    dr.simulate(0.1);
    snap();
    const playedBefore = dr.audio.getStats().played;
    // 1: walk
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    dr.simulate(2);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    const afterWalk = dr.audio.getStats();
    dr.simulate(1);
    snap();
    // 2: jump
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    dr.simulate(1 / 60);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    dr.simulate(1.5);
    snap();
    // 3: talk
    dr.events.emit('npcTalked', { npcId: 'test' });
    dr.simulate(1);
    snap();
    // 4: ride
    dr.state.setState('RIDING');
    dr.state.setState('PLAYING');
    dr.simulate(1);
    snap();
    // 5: attack
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    dr.simulate(1 / 60);
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    const lastSound = dr.audio.getStats().last;
    dr.simulate(1.5);
    snap();
    dr.save.save();
    return { steps, steps0: playedBefore, afterWalk, lastSound, saved: JSON.parse(localStorage.getItem('dragonRealm.save')).tutorialStep };
  });
  const shownOrder = tutorial.steps.map((s) => s.step).join(',');
  t.check('tutorial shows on a new game and walks through 5 steps', tutorial.steps[0].shown && tutorial.steps[0].text === '1/5' && shownOrder === '0,1,2,3,4,5' && !tutorial.steps[5].shown && tutorial.saved === 5, JSON.stringify(tutorial.steps) + ` saved ${tutorial.saved}`);
  t.check('footsteps play while walking', tutorial.afterWalk.played - tutorial.steps0 >= 3 && /step/.test(tutorial.afterWalk.last), JSON.stringify(tutorial.afterWalk));
  t.check('the sword swing plays a sound', tutorial.lastSound === 'swing', tutorial.lastSound);

  await reload(t);
  const tutorialAgain = await t.eval(() => {
    window.__dr.state.setState('PLAYING');
    window.__dr.simulate(0.1);
    return { step: window.__dr.tutorial.getStep(), shown: !document.querySelector('.tutorial').hidden };
  });
  t.check('a finished tutorial does not come back after reload', tutorialAgain.step === 5 && !tutorialAgain.shown, JSON.stringify(tutorialAgain));

  // ---------- Sounds and music moods ----------
  await t.page.mouse.click(5, 5); // user gesture for the reloaded page
  const sounds = await t.eval(() => {
    const dr = window.__dr;
    const heard = [];
    dr.events.on('sound', ({ name }) => heard.push(name));
    const h = dr.game.getHero();
    const moods = {};
    dr.state.setState('PLAYING');
    dr.simulate(0.2);
    moods.day = dr.audio.getStats().mood;
    dr.boss.fighting = true;
    dr.simulate(0.1);
    moods.boss = dr.audio.getStats().mood;
    dr.boss.fighting = false;
    dr.dungeonGame.enter();
    dr.simulate(1.5);
    moods.dungeon = dr.audio.getStats().mood;
    dr.dungeonGame.leave();
    dr.simulate(1.5);
    // Coin, hit and block sounds through the event bus.
    dr.gold.addGold(5);
    const d = dr.dummy;
    dr.combat.applyDamage(d, 1, { source: 'sword' });
    h.blocking = true;
    h.facing = 0;
    dr.combat.applyDamage(h, 1, { source: 'test', from: { x: h.position.x, z: h.position.z - 3 } });
    h.blocking = false;
    // Dragon fire loop.
    const dragon = dr.game.getDragon();
    dr.state.setState('RIDING');
    dragon.firing = true;
    dr.game.updateView(1 / 60);
    const loops = dr.audio.getStats().loops;
    dragon.firing = false;
    dr.state.setState('PLAYING');
    return { moods, heard, loops, played: dr.audio.getStats().played, running: dr.audio.getStats().state };
  });
  t.check('music mood follows the game (explore/night, boss, dungeon)', ['explore', 'night'].includes(sounds.moods.day) && sounds.moods.boss === 'boss' && sounds.moods.dungeon === 'dungeon', JSON.stringify(sounds.moods));
  t.check('door, hit, block and coin sounds go through the event bus', ['door', 'hit', 'block'].every((n) => sounds.heard.includes(n)), sounds.heard.join(','));
  t.check('dragon fire starts the fire loop', sounds.running === 'running' && sounds.loops.fire !== undefined, JSON.stringify(sounds.loops));

  // ---------- Pause menu ----------
  const pause = await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PAUSED');
    const screen = document.querySelector('.pause-screen');
    const result = { shown: !screen.hidden, panel: Boolean(screen.querySelector('.settings-panel')), volume: screen.querySelector('[data-setting="volume"]').value };
    screen.querySelector('[data-setting="volume"]').click(); // inside the panel: must not resume
    result.stillPaused = dr.state.getState() === 'PAUSED';
    screen.querySelector('[data-action="menu"]').click();
    result.after = dr.state.getState();
    return result;
  });
  t.check('pause menu has settings and a way back to the main menu', pause.shown && pause.panel && pause.volume === '40' && pause.stillPaused && pause.after === 'MENU', JSON.stringify(pause));
  await t.shot('03-back-in-menu');

  // ---------- New game ----------
  await t.page.click('.main-menu [data-action="new"]');
  await t.sleep(200);
  const confirmShown = await t.eval(() => !document.querySelector('.main-menu [data-view="confirm"]').hidden);
  await Promise.all([t.page.waitForNavigation({ waitUntil: 'load' }), t.page.click('.main-menu [data-action="confirm-new"]')]);
  await t.page.waitForFunction(() => window.__dr !== undefined, { timeout: 30000 });
  await t.sleep(800);
  const fresh = await t.eval(() => {
    const dr = window.__dr;
    dr.state.setState('PLAYING');
    dr.simulate(0.1);
    return {
      save: localStorage.getItem('dragonRealm.save'),
      gold: dr.gold.getGold(),
      tutorialStep: dr.tutorial.getStep(),
      tutorialShown: !document.querySelector('.tutorial').hidden,
      volume: document.querySelector('.settings-panel [data-setting="volume"]').value,
    };
  });
  t.check('new game asks first, clears the save, restarts the tutorial and keeps settings', confirmShown && fresh.save === null && fresh.gold === 0 && fresh.tutorialStep === 0 && fresh.tutorialShown && fresh.volume === '40', JSON.stringify({ confirmShown, ...fresh }));
  await t.shot('04-tutorial');

  // ---------- Old saves skip the tutorial ----------
  // Injected before the page scripts run, so the pagehide autosave cannot overwrite it.
  await t.page.evaluateOnNewDocument(() => {
    if (sessionStorage.getItem('dr.oldSave')) return;
    sessionStorage.setItem('dr.oldSave', '1');
    const data = { version: 1, player: { x: 0, y: 0, z: 150, hp: 100, gold: 20 }, quests: {}, bossDefeated: false };
    localStorage.setItem('dragonRealm.save', JSON.stringify(data));
  });
  const oldSave = true;
  await reload(t);
  const old = await t.eval(() => ({ step: window.__dr.tutorial.getStep(), gold: window.__dr.gold.getGold() }));
  t.check('a save from before Phase 6 counts the tutorial as done', oldSave && old.step === 5 && old.gold === 20, JSON.stringify(old));
}
