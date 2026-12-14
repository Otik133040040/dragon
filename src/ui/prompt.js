// One context hint at the bottom of the screen ("Tekan E untuk ...").
// Modules call request() every frame; the highest priority wins and
// flush() shows it once per frame.

const element = document.createElement('div');
element.className = 'prompt-hint';
element.hidden = true;
document.getElementById('hud').appendChild(element);

let pending = null;
let pendingPriority = -Infinity;
let shown = null;

export function request(text, priority = 0) {
  if (priority > pendingPriority) {
    pending = text;
    pendingPriority = priority;
  }
}

export function flush() {
  if (pending !== shown) {
    element.textContent = pending ?? '';
    element.hidden = !pending;
    shown = pending;
  }
  pending = null;
  pendingPriority = -Infinity;
}
