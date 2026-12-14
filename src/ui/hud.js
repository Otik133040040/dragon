// HUD: health and stamina (bottom left), the boss bar (top), and a red
// vignette when the hero is hurt. Gold and the quest tracker: tracker.js; compass.js; minimap.js.

const hud = document.getElementById('hud');

function element(tag, className, parent = hud, html = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.innerHTML = html;
  parent.appendChild(el);
  return el;
}

const vignette = element('div', 'hurt-vignette');
const vitals = element('div', 'vitals');
const hpBar = element('div', 'bar hp', vitals, '<span class="fill"></span><span class="label"></span>');
const staminaBar = element('div', 'bar stamina', vitals, '<span class="fill"></span>');
const bossPanel = element('div', 'boss-bar', hud, '<div class="name"></div><div class="bar"><span class="fill"></span></div>');

const hpFill = hpBar.querySelector('.fill');
const hpLabel = hpBar.querySelector('.label');
const staminaFill = staminaBar.querySelector('.fill');
const bossName = bossPanel.querySelector('.name');
const bossFill = bossPanel.querySelector('.fill');
bossPanel.hidden = true;

let shown = { hp: -1, stamina: -1, boss: -1 };

/**
 * @param {{ hero: object, boss: object, visible: boolean }} context
 */
export function update({ hero, boss, visible }) {
  hud.classList.toggle('hidden', !visible);

  const hp = Math.ceil(hero.hp);
  if (hp !== shown.hp) {
    hpFill.style.width = `${(hero.hp / hero.maxHp) * 100}%`;
    hpLabel.textContent = `${hp} / ${hero.maxHp}`;
    hpBar.classList.toggle('low', hero.hp < hero.maxHp * 0.3);
    shown.hp = hp;
  }
  const stamina = Math.round(hero.stamina);
  if (stamina !== shown.stamina) {
    staminaFill.style.width = `${hero.stamina}%`;
    shown.stamina = stamina;
  }
  vignette.style.opacity = Math.min(1, hero.hurtFlash * 2.2).toFixed(2);

  bossPanel.hidden = !boss.fighting;
  if (boss.fighting) {
    bossName.textContent = boss.name;
    const ratio = Math.round((boss.hp / boss.maxHp) * 1000);
    if (ratio !== shown.boss) {
      bossFill.style.width = `${ratio / 10}%`;
      bossPanel.classList.toggle('enraged', boss.phase === 2);
      shown.boss = ratio;
    }
  }
}
