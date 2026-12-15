// Original, dependency-free interactions inspired by React Bits' Click Spark,
// Spotlight Card, and Tilted Card. Effects never change learning state.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const surfaces = '.session > summary, .vocab-row, .flashcard';
const palette = ['--motion-silver', '--motion-steel', '--motion-pearl', '--motion-graphite'];
const animations = new Set(), bursts = new Set();
const elementAnimations = new WeakMap();
let initialized = false, pointed = null, pendingPoint = null, frame = 0, particleCount = 0;

const enabled = () => !reducedMotion.matches;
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

function syncMotion() {
  document.documentElement.dataset.motion = enabled() ? 'on' : 'off';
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

function nova(x, y, { count = 28, radius = 184, celebration = false, launchWidth = 0 } = {}) {
  if (!canAnimate()) return;
  const pieces = count + 3;
  // A nova includes shards, two shockwaves, and one center flash. Even rapid
  // clicks/reviews never leave more than three groups or 160 transient spans.
  while (bursts.size >= 3 || particleCount + pieces > 160) [...bursts][0].remove();
  const layer = document.createElement('div');
  layer.className = 'spark-layer'; layer.setAttribute('aria-hidden', 'true');
  (document.querySelector('dialog[open]') || document.body).append(layer);
  const box = layer.getBoundingClientRect();
  const scaleX = box.width / (layer.clientWidth || box.width || 1) || 1;
  const scaleY = box.height / (layer.clientHeight || box.height || 1) || 1;
  const localX = (x - box.left) / scaleX, localY = (y - box.top) / scaleY;
  radius = Math.min(radius, Math.max(88, Math.min(innerWidth, innerHeight) * .48));
  const running = [];
  let remaining = pieces, removed = false;
  const burst = { remove() {
    if (removed) return;
    removed = true; bursts.delete(burst); particleCount -= pieces;
    for (const animation of running) animation.cancel();
    layer.remove();
  } };
  bursts.add(burst); particleCount += pieces;
  const add = (className, left, top, width, height, color, keyframes, duration, delay = 0) => {
    const particle = document.createElement('span');
    particle.className = className;
    particle.style.cssText = `opacity:0;left:${left}px;top:${top}px;width:${width}px;height:${height}px;--spark-color:var(${color});`;
    layer.append(particle);
    const animation = play(particle, keyframes, {
      duration, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards'
    }, () => { if (--remaining === 0) burst.remove(); });
    if (animation) running.push(animation);
    else if (--remaining === 0) burst.remove();
    return particle;
  };
  for (let index = 0; index < count; index++) {
    const angle = celebration ? -Math.PI * .95 + (index / count) * Math.PI * .9 : (index / count) * Math.PI * 2 - Math.PI / 2;
    const distance = radius * (.65 + (index % 5) * .0875);
    const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
    const spin = index * 37;
    const originX = localX + (celebration ? (index % 2 ? 1 : -1) * launchWidth / scaleX : 0);
    const originY = localY + (celebration ? 44 : 0);
    const width = celebration ? (index % 3 ? 7 : 10) : (index % 3 ? 4 : 8);
    const height = celebration ? (index % 3 ? 15 : 10) : (index % 3 ? 22 : 8);
    const frames = celebration ? [
      { transform: `translate(-50%, -50%) rotate(${spin}deg) scale(.4)`, opacity: 0 },
      { transform: `translate(-50%, -50%) translate(${dx * .55}px, ${dy - 28}px) rotate(${spin + 180}deg) scale(1.1)`, opacity: 1, offset: .4 },
      { transform: `translate(-50%, -50%) translate(${dx * 1.35}px, ${dy + radius * .9}px) rotate(${spin + 480}deg) scale(.5)`, opacity: 0 }
    ] : [
      { transform: `translate(-50%, -50%) rotate(${angle * 180 / Math.PI + 90}deg) scale(.2)`, opacity: 0 },
      { transform: `translate(-50%, -50%) translate(${dx * .25}px, ${dy * .25}px) rotate(${angle * 180 / Math.PI + 90}deg) scale(1.25)`, opacity: 1, offset: .12 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${angle * 180 / Math.PI + 140}deg) scale(.1)`, opacity: 0 }
    ];
    const shard = add('click-spark', originX, originY, width, height, palette[index % palette.length], frames, celebration ? 900 : 760, celebration ? index % 5 * 10 : 0);
    shard.style.borderRadius = celebration ? '2px' : (index % 3 ? '999px' : '2px');
  }
  for (let index = 0; index < 2; index++) {
    const diameter = radius * (index ? 1.65 : 2);
    add('click-ring', localX, localY, diameter, diameter, palette[index ? 2 : 1], [
      { transform: 'translate(-50%, -50%) scale(.08)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(.3)', opacity: .95, offset: .16 },
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
    ], 760, index * 65);
  }
  add('click-flash', localX, localY, 104, 104, '--motion-pearl', [
    { transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1.1)', opacity: .85, offset: .2 },
    { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 0 }
  ], 480);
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
      pointed.style.setProperty('--tilt-x', `${(0.5 - y / box.height) * 18}deg`);
      pointed.style.setProperty('--tilt-y', `${(x / box.width - 0.5) * 18}deg`);
    }
    pointed.classList.add('is-pointed');
  });
}

export function initMotion() {
  if (initialized) return;
  initialized = true; syncMotion();
  document.addEventListener('pointermove', movePointer, { passive: true });
  document.addEventListener('pointerout', event => {
    if (pointed && !(event.relatedTarget instanceof Node && pointed.contains(event.relatedTarget))) resetPointer();
  }, { passive: true });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.isTrusted || event.button !== 0 || !canAnimate()) return;
    if (event.target.closest('.express-orbit, .express-heading')) return;
    if (event.target.closest('[data-control-kind], .control-popover, [data-filter-view], .filter-sheet, input, textarea, select, option, label, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]')) return;
    if (event.target.closest(':disabled, [aria-disabled="true"], a[disabled], [inert]') || window.getSelection()?.toString()) return;
    const control = event.target.closest('button, a[href], summary');
    // On phones, ordinary taps on lesson text are for reading and selection.
    if (matchMedia('(max-width: 960px)').matches && !control) return;
    if (event.detail === 0 && !control) return;
    const box = control?.getBoundingClientRect();
    nova(event.detail === 0 ? box.left + box.width / 2 : event.clientX, event.detail === 0 ? box.top + box.height / 2 : event.clientY);
  }, true);
  reducedMotion.addEventListener('change', syncMotion);
  finePointer.addEventListener('change', resetPointer);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearEffects(); });
  window.addEventListener('blur', clearEffects);
  document.addEventListener('scroll', resetPointer, { passive: true, capture: true });
}

export function animateIn(element, preset = 'reveal') {
  if (!canAnimate() || !element?.isConnected) return null;
  elementAnimations.get(element)?.cancel();
  const flashcardReveal = preset === 'reveal' && element.matches('.flashcard');
  const phoneDialog = preset === 'dialog' && matchMedia('(max-width: 960px)').matches;
  const presets = {
    reveal: flashcardReveal ? [
      { opacity: .6, transform: 'perspective(1100px) rotateY(-75deg) rotateZ(-4deg) translateY(16px) scale(.92)' },
      { opacity: 1, transform: 'perspective(1100px) rotateY(5deg) rotateZ(1deg) translateY(0) scale(1.01)', offset: .76 },
      { opacity: 1, transform: 'perspective(1100px) rotateY(0deg) rotateZ(0deg) translateY(0) scale(1)' }
    ] : [
      { opacity: .4, clipPath: 'inset(0 0 50% 0)', transform: 'perspective(900px) rotateX(-12deg) translateY(14px)', transformOrigin: 'center top' },
      { opacity: 1, clipPath: 'inset(0)', transform: 'none', transformOrigin: 'center top' }
    ],
    card: [
      { opacity: .55, transform: 'perspective(1100px) translate(52px, 12px) rotateY(-16deg) rotateZ(-8deg) scale(.9)' },
      { opacity: 1, transform: 'perspective(1100px) translate(0) rotateY(2deg) rotateZ(1deg) scale(1.02)', offset: .76 },
      { opacity: 1, transform: 'perspective(1100px) translate(0) rotateY(0deg) rotateZ(0deg) scale(1)' }
    ],
    dialog: phoneDialog ? [
      { opacity: .9, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ] : [
      { opacity: .5, transform: 'translateY(28px) rotate(-3deg) scale(.84)' },
      { opacity: 1, transform: 'translateY(-2px) rotate(.6deg) scale(1.02)', offset: .76 },
      { opacity: 1, transform: 'translateY(0) rotate(0deg) scale(1)' }
    ]
  };
  const duration = phoneDialog ? 220 : flashcardReveal ? 620 : preset === 'card' ? 480 : 420;
  const animation = play(element, presets[preset] || presets.reveal, {
    duration, easing: 'cubic-bezier(.16,1,.3,1)'
  }, () => { if (elementAnimations.get(element) === animation) elementAnimations.delete(element); });
  if (animation) elementAnimations.set(element, animation);
  return animation;
}

export function celebrateReview(result) {
  if (!['good', 'easy'].includes(result) || !canAnimate()) return;
  const card = document.querySelector('.flashcard, .practice-shell .empty-notebook');
  if (!card) return;
  const box = card.getBoundingClientRect();
  nova(box.left + box.width / 2, box.top + Math.min(64, box.height / 3), {
    count: result === 'easy' ? 72 : 52, radius: result === 'easy' ? 230 : 195,
    celebration: true, launchWidth: Math.min(120, box.width * .28)
  });
}
