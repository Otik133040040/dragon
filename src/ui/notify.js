// Short messages at the top of the screen (quest progress, "Cannot land here", ...).

const container = document.createElement('div');
container.className = 'notifications';
document.getElementById('hud').appendChild(container);

const MAX_VISIBLE = 4;

/**
 * @param {string} text
 * @param {{ duration?: number, type?: 'info' | 'success' | 'warning' }} options
 */
export function notify(text, { duration = 2.5, type = 'info' } = {}) {
  // Do not stack the same message twice.
  for (const child of container.children) {
    if (child.textContent === text && !child.classList.contains('leaving')) return;
  }

  const item = document.createElement('div');
  item.className = `notification ${type}`;
  item.textContent = text;
  container.appendChild(item);

  while (container.children.length > MAX_VISIBLE) container.firstChild.remove();

  setTimeout(() => {
    item.classList.add('leaving');
    setTimeout(() => item.remove(), 400);
  }, duration * 1000);
}
