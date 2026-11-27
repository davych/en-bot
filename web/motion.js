// Original, dependency-free interactions inspired by React Bits' Click Spark,
// Spotlight Card, and Tilted Card. Effects never change learning state.
const STORAGE_KEY = 'en-bot-motion';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const surfaces = '.session > summary, .vocab-row, .flashcard';
const animations = new Set(), bursts = new Set();
const elementAnimations = new WeakMap();
let initialized = false, preferred = true, pointed = null, pendingPoint = null, frame = 0;

const enabled = () => preferred && !reducedMotion.matches;
const canAnimate = () => initialized && enabled() && !document.hidden && typeof Element.prototype.animate === 'function';

function resetPointer() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0; pendingPoint = null;
  if (!pointed) return;
  pointed.classList.remove('is-pointed');
  for (const property of ['--spot-x', '--spot-y', '--tilt-x', '--tilt-y']) pointed.style.removeProperty(property);
  pointed = null;
}

function clearEffects() {
  for (const animation of [...animations]) animation.cancel();
  for (const burst of [...bursts]) burst.remove();
  bursts.clear(); resetPointer();
}

function syncPreference() {
  document.documentElement.dataset.motion = enabled() ? 'on' : 'off';
  const button = document.querySelector('#motion-toggle');
  if (button) {
    button.setAttribute('aria-pressed', String(enabled()));
    button.disabled = reducedMotion.matches;
    const label = reducedMotion.matches ? 'Playful effects off: system Reduce Motion is enabled' : `Turn ${enabled() ? 'off' : 'on'} playful effects`;
    button.setAttribute('aria-label', label); button.title = label;
  }
  if (!enabled()) clearEffects();
}

function play(element, keyframes, options, onEnd) {
  if (!canAnimate() || !element?.isConnected) return null;
  const animation = element.animate(keyframes, options);
  animations.add(animation);
  const finish = () => {
    if (!animations.delete(animation)) return;
    onEnd?.();
  };
  animation.addEventListener('finish', finish, { once: true });
  animation.addEventListener('cancel', finish, { once: true });
  return animation;
}

function spark(x, y, count = 8, radius = 32) {
  if (!canAnimate()) return;
  // Three short bursts at most, including repeated clicks or rapid reviews.
  if (bursts.size >= 3) [...bursts][0].remove();
  const layer = document.createElement('div');
  layer.className = 'spark-layer'; layer.setAttribute('aria-hidden', 'true');
  (document.querySelector('dialog[open]') || document.body).append(layer);
  const box = layer.getBoundingClientRect();
  const scaleX = box.width / (layer.clientWidth || box.width || 1);
  const scaleY = box.height / (layer.clientHeight || box.height || 1);
  const localX = (x - box.left) / (scaleX || 1), localY = (y - box.top) / (scaleY || 1);
  const running = [];
  let remaining = count, removed = false;
  const burst = { remove() {
    if (removed) return;
    removed = true; bursts.delete(burst);
    for (const animation of running) animation.cancel();
    layer.remove();
  } };
  bursts.add(burst);
  for (let index = 0; index < count; index++) {
    const particle = document.createElement('span');
    particle.className = 'click-spark';
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    const distance = radius * (index % 2 ? .7 : 1);
    const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
    particle.style.cssText = `left:${localX}px;top:${localY}px;width:${index % 3 ? 3 : 4}px;height:${index % 3 ? 8 : 4}px;--spark-color:var(${index % 3 ? '--accent' : '--accent-dark'});`;
    layer.append(particle);
    const start = `translate(-50%, -50%) rotate(${angle * 180 / Math.PI + 90}deg)`;
    const animation = play(particle, [
      { transform: `${start} scale(.6)`, opacity: 0 },
      { transform: `${start} translateY(-8px) scale(1)`, opacity: .85, offset: .15 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${angle * 180 / Math.PI + 90}deg) scale(.15)`, opacity: 0 }
    ], { duration: 400, easing: 'cubic-bezier(.16,1,.3,1)' }, () => { if (--remaining === 0) burst.remove(); });
    if (animation) running.push(animation);
    else if (--remaining === 0) burst.remove();
  }
}

function movePointer(event) {
  if (!enabled() || !finePointer.matches || event.pointerType === 'touch' || document.hidden) return;
  const target = event.target instanceof Element ? event.target.closest(surfaces) : null;
  if (!target) { resetPointer(); return; }
  pendingPoint = { target, x: event.clientX, y: event.clientY };
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const point = pendingPoint;
    if (!point?.target.isConnected || !enabled()) { resetPointer(); return; }
    if (pointed !== point.target) {
      const next = point;
      resetPointer(); pendingPoint = next; pointed = next.target;
    }
    const box = pointed.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = Math.max(0, Math.min(box.width, point.x - box.left));
    const y = Math.max(0, Math.min(box.height, point.y - box.top));
    pointed.style.setProperty('--spot-x', `${x}px`);
    pointed.style.setProperty('--spot-y', `${y}px`);
    if (pointed.matches('.flashcard')) {
      pointed.style.setProperty('--tilt-x', `${(0.5 - y / box.height) * 6}deg`);
      pointed.style.setProperty('--tilt-y', `${(x / box.width - 0.5) * 6}deg`);
    }
    pointed.classList.add('is-pointed');
  });
}

export function initMotion() {
  if (initialized) return;
  initialized = true;
  try { preferred = localStorage.getItem(STORAGE_KEY) !== 'disabled'; } catch { /* This tab's switch still works. */ }
  syncPreference();
  document.addEventListener('pointermove', movePointer, { passive: true });
  document.addEventListener('pointerout', event => {
    if (pointed && !(event.relatedTarget instanceof Node && pointed.contains(event.relatedTarget))) resetPointer();
  }, { passive: true });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.isTrusted) return;
    const control = event.target.closest('button, a[href], summary');
    if (!control || control.matches(':disabled, [aria-disabled="true"]') || event.button > 0) return;
    if (control.id === 'motion-toggle') {
      if (reducedMotion.matches) return;
      preferred = !preferred;
      try { localStorage.setItem(STORAGE_KEY, preferred ? 'enabled' : 'disabled'); } catch { /* Keep the in-tab choice. */ }
      syncPreference(); return;
    }
    if (!canAnimate() || window.getSelection()?.toString()) return;
    const box = control.getBoundingClientRect();
    spark(event.detail === 0 ? box.left + box.width / 2 : event.clientX, event.detail === 0 ? box.top + box.height / 2 : event.clientY);
  }, true);
  reducedMotion.addEventListener('change', syncPreference);
  finePointer.addEventListener('change', resetPointer);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearEffects(); });
  window.addEventListener('blur', clearEffects);
  document.addEventListener('scroll', resetPointer, { passive: true, capture: true });
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    preferred = event.key === null || event.newValue !== 'disabled'; syncPreference();
  });
}

export function animateIn(element, preset = 'reveal') {
  if (!canAnimate() || !element?.isConnected) return null;
  elementAnimations.get(element)?.cancel();
  const presets = {
    reveal: [
      { opacity: .55, clipPath: 'inset(0 0 65% 0)', transform: 'perspective(900px) rotateX(-7deg) translateY(8px)', transformOrigin: 'center top' },
      { opacity: 1, clipPath: 'inset(0 0 0 0)', transform: 'none', transformOrigin: 'center top' }
    ],
    card: [
      { opacity: .65, transform: 'perspective(1100px) translateX(14px) rotateY(-5deg) rotateZ(-1deg)' },
      { opacity: 1, transform: 'perspective(1100px) translateX(0) rotateY(0deg) rotateZ(0deg)' }
    ],
    dialog: [
      { opacity: .7, transform: 'translateY(10px) scale(.97)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ]
  };
  const animation = play(element, presets[preset] || presets.reveal, {
    duration: preset === 'dialog' ? 260 : 360, easing: 'cubic-bezier(.16,1,.3,1)'
  }, () => { if (elementAnimations.get(element) === animation) elementAnimations.delete(element); });
  if (animation) elementAnimations.set(element, animation);
  return animation;
}

export function celebrateReview(result) {
  if (!['good', 'easy'].includes(result) || !canAnimate()) return;
  const card = document.querySelector('.flashcard, .practice-shell .empty-notebook');
  if (!card) return;
  const box = card.getBoundingClientRect();
  spark(box.left + box.width / 2, box.top + Math.min(64, box.height / 3), result === 'easy' ? 16 : 12, result === 'easy' ? 64 : 48);
}
