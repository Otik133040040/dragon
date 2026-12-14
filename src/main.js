// Bootstrap and game loop.
// main.js owns the renderer and the loop; game.js decides what updates.

import * as THREE from 'three';
import { LOOP, currentQuality } from './config.js';
import * as state from './core/state.js';
import * as input from './core/input.js';
import * as cameraRig from './core/camera.js';
import * as debug from './core/debug.js';
import * as postfx from './core/postfx.js';
import * as quality from './core/quality.js';
import * as screens from './ui/screens.js';
import { buildWorld, updateView as updateWorldView, getEffectExclusions } from './world/world.js';
import * as game from './game.js';

// ---------- Renderer ----------

const startQuality = currentQuality();
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, startQuality.maxPixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = startQuality.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.info.autoReset = false; // F3 shows totals for the whole frame (all post-processing passes)
document.getElementById('game').appendChild(renderer.domElement);

// ---------- World and game ----------

const scene = new THREE.Scene();
buildWorld(scene, renderer);
game.init(scene);
postfx.init(renderer, scene, cameraRig.camera, startQuality);
postfx.hideFromAo(...getEffectExclusions(scene));
quality.init(renderer, scene);
quality.apply(); // the saved setting (loaded in game.init) may differ from the start

input.init(renderer.domElement);
screens.init();
debug.init();

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  cameraRig.resize(window.innerWidth, window.innerHeight);
  postfx.setSize(window.innerWidth, window.innerHeight);
});

// Dev-only handle for poking at the game from the browser console.
if (import.meta.env.DEV) {
  Promise.all([
    import('./core/events.js'),
    import('./world/colliders.js'),
    import('./entities/dummy.js'),
    import('./entities/enemy.js'),
    import('./entities/boss.js'),
    import('./systems/gold.js'),
    import('./entities/loot.js'),
    import('./world/castle.js'),
    import('./ui/screens.js'),
    import('./systems/combat.js'),
    import('./entities/bossAttacks.js'),
    import('./systems/quests.js'),
    import('./entities/npc.js'),
    import('./core/save.js'),
    import('./world/dayNight.js'),
    import('./world/grass.js'),
    import('./dungeonGame.js'),
    import('./world/dungeonInterior.js'),
    import('./core/quality.js'),
    import('./systems/audio.js'),
    import('./ui/tutorial.js'),
  ]).then(([events, colliders, dummyModule, enemyModule, bossModule, gold, loot, castle, screensModule, combat, bossAttacks, quests, npc, save, dayNight, grass, dungeonGame, dungeonInterior, qualityModule, audio, tutorial]) => {
    window.__dr = {
      THREE,
      scene,
      renderer,
      state,
      game,
      input,
      events,
      /** Advances the game by `seconds` in fixed 1/60 s steps without rendering (for tests). */
      simulate(seconds) {
        const steps = Math.round(seconds * 60);
        for (let i = 0; i < steps; i++) {
          if (state.isWorldActive()) game.update(1 / 60);
          game.updateView(1 / 60);
          input.endFrame();
        }
      },
      cameraRig,
      camera: cameraRig.camera,
      dummy: dummyModule.dummy,
      enemies: enemyModule.getEnemies(),
      boss: bossModule.boss,
      gold,
      coins: loot.getCoins(),
      castle,
      respawn: screensModule.respawn,
      combat,
      bossAttacks,
      quests,
      npcs: npc.getNpcs(),
      save,
      dayNight,
      grass: grass.getMesh(),
      dungeonGame,
      dungeonInterior,
      quality: qualityModule,
      postfx,
      audio,
      tutorial,
      /** Renders one frame now and returns its draw calls and triangles (with post-processing). */
      measure() {
        renderer.info.reset();
        postfx.render();
        return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      },
      groundHeight: colliders.groundHeight,
      blocksPoint: colliders.blocksPoint,
    };
  });
}

// ---------- Game loop ----------

const timer = new THREE.Timer();
timer.connect(document); // pauses the timer while the tab is hidden

function frame(timestamp) {
  renderer.info.reset();
  timer.update(timestamp);
  const rawDt = timer.getDelta();
  const dt = Math.min(rawDt, LOOP.maxDt);

  if (state.isWorldActive()) game.update(dt);
  game.updateView(dt);
  updateWorldView(cameraRig.camera);

  postfx.render();
  debug.update(rawDt, { state: state.getState(), position: game.getHero().position, renderer });
  input.endFrame();
}

renderer.setAnimationLoop(frame);
