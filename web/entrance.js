// A short SVG drawing pass over the real interface geometry. The page remains
// fully rendered and usable; cancelling the pass restores every element at once.
const SVG_NS = 'http://www.w3.org/2000/svg';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['--motion-silver', '--motion-steel', '--motion-pearl'];
let active = null, listening = false;

export function cancelPageEntrance() {
  const timeline = active;
  if (!timeline) return;
  active = null;
  for (const animation of [...timeline.animations]) animation.cancel();
  timeline.overlay.remove();
}

function listenForInterruptions() {
  if (listening) return;
  listening = true;
  reducedMotion.addEventListener('change', cancelPageEntrance);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelPageEntrance(); });
  window.addEventListener('blur', cancelPageEntrance);
  window.addEventListener('resize', cancelPageEntrance, { passive: true });
  document.addEventListener('scroll', event => {
    // Navigation may queue a scroll event before this timeline measures the
    // new viewport. Ignore that stale event, but cancel real geometry changes.
    if (!active) return;
    if ([document, window, document.documentElement, document.body].includes(event.target)
      && window.scrollX === active.scrollX && window.scrollY === active.scrollY) return;
    cancelPageEntrance();
  }, { passive: true, capture: true });
  document.addEventListener('pointerdown', cancelPageEntrance, { passive: true, capture: true });
  document.addEventListener('keydown', cancelPageEntrance, true);
}

function visibleBox(element, width, height) {
  const rect = element.getBoundingClientRect();
  if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= width || rect.top >= height) return null;
  const left = Math.max(3, rect.left), top = Math.max(3, rect.top);
  const right = Math.min(width - 3, rect.right), bottom = Math.min(height - 3, rect.bottom);
  if (right - left < 18 || bottom - top < 12) return null;
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

const n = value => Math.round(value * 10) / 10;
function roundedOutline(box, radius) {
  const x = n(box.left), y = n(box.top), right = n(box.right), bottom = n(box.bottom);
  const r = n(Math.min(radius, box.width / 4, box.height / 4));
  return `M${x + r},${y}H${right - r}Q${right},${y} ${right},${y + r}V${bottom - r}Q${right},${bottom} ${right - r},${bottom}H${x + r}Q${x},${bottom} ${x},${bottom - r}V${y + r}Q${x},${y} ${x + r},${y}Z`;
}

function preciseEdge(item, viewportWidth, viewportHeight) {
  const { box, kind } = item;
  const x = n(box.left), right = n(box.right), bottom = n(box.bottom);
  if (kind === 'sidebar') {
    return box.width > viewportWidth * .75 ? `M${x},${bottom}H${right}` : `M${right},${n(box.top)}V${bottom}`;
  }
  if (kind === 'heading' || kind === 'toolbar') {
    const y = n(Math.min(viewportHeight - 3, box.bottom + (kind === 'heading' ? 10 : 4)));
    return `M${x},${y}H${right}`;
  }
  if (kind === 'topbar' || kind === 'vocabulary' || kind === 'separator') return `M${x},${bottom}H${right}`;
  if (kind === 'boot') {
    const top = n(box.top + 8), end = n(box.left + Math.min(260, box.width * .5));
    return `M${x},${n(Math.min(box.bottom, top + 28))}V${top}H${end}`;
  }
  return roundedOutline(box, item.radius);
}

function collectTargets(shell, width, height) {
  const outlines = [], reveal = [], seen = new Set();
  const add = (element, { content = true, kind = 'surface' } = {}) => {
    if (!element || seen.has(element) || outlines.length >= 14) return;
    const box = visibleBox(element, width, height);
    if (!box) return;
    seen.add(element);
    const radius = Math.min(16, Math.max(6, parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0));
    const item = { element, box, radius, kind: element.matches('.vocab-row') ? 'vocabulary' : kind };
    outlines.push(item);
    if (content && reveal.length < 10) {
      // Open lessons may be taller than the screen: draw their clipped frame,
      // but reveal only the summary, never a huge parent and its children.
      const node = element.matches('.session') ? element.querySelector('summary') : element;
      if (node && !reveal.some(other => other.contains(node) || node.contains(other))) reveal.push(node);
    }
  };
  if (shell) {
    add(document.querySelector('.sidebar'), { content: false, kind: 'sidebar' });
    add(document.querySelector('.topbar'), { content: false, kind: 'topbar' });
    if (!document.querySelector('#view > *')) add(document.querySelector('main'), { content: false, kind: 'boot' });
  }
  add(document.querySelector('.notebook-heading, .page-heading'), { kind: 'heading' });
  add(document.querySelector('#view .toolbar'), { kind: 'toolbar' });
  const linkedId = location.hash.split('/').slice(1).join('/');
  if (linkedId) add(document.getElementById(`session-${linkedId}`));
  let scanned = 0;
  for (const row of document.querySelectorAll('#view .session, #view .vocab-row')) {
    if (++scanned > 24) break;
    if (outlines.filter(item => item.element.matches('.session, .vocab-row')).length >= 8) break;
    add(row);
  }
  add(document.querySelector('#view .flashcard'));
  add(document.querySelector('#view .empty-notebook, #view .load-error'));
  add(document.querySelector('#view .no-results'), { kind: 'separator' });
  const shellReveal = shell ? [...document.querySelectorAll('.brand, nav a, .topbar > div')].filter(node => visibleBox(node, width, height)) : [];
  return { outlines, reveal: [...shellReveal, ...reveal].slice(0, 10) };
}

function track(timeline, element, frames, options, finished) {
  const animation = element.animate(frames, options);
  timeline.animations.add(animation);
  const end = () => {
    if (!timeline.animations.delete(animation)) return;
    finished?.();
  };
  animation.addEventListener('finish', end, { once: true });
  animation.addEventListener('cancel', end, { once: true });
  return animation;
}

function drawPath(timeline, d, color, delay = 0) {
  for (const className of ['page-draw-glow', 'page-draw-stroke', 'page-draw-stroke page-draw-tip']) {
    const tip = className.includes('page-draw-tip');
    const ink = tip ? '--motion-pearl' : color;
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', className);
    path.setAttribute('d', d); path.setAttribute('pathLength', '100');
    path.setAttribute('fill', 'none'); path.setAttribute('stroke', `var(${ink})`);
    path.style.setProperty('--draw-color', `var(${ink})`);
    path.style.strokeDasharray = tip ? '3.5 96.5' : '100';
    path.style.strokeDashoffset = '100';
    timeline.overlay.append(path);
    const frames = tip ? [
      { strokeDashoffset: '100', opacity: 0 },
      { strokeDashoffset: '88', opacity: .9, offset: .12 },
      { strokeDashoffset: '12', opacity: .9, offset: .88 },
      { strokeDashoffset: '0', opacity: 0 }
    ] : [{ strokeDashoffset: '100' }, { strokeDashoffset: '0' }];
    track(timeline, path, frames, { duration: 930, delay, easing: 'linear', fill: 'both' });
  }
}

export function playPageEntrance({ shell = false } = {}) {
  cancelPageEntrance(); listenForInterruptions();
  if (reducedMotion.matches || document.hidden || typeof Element.prototype.animate !== 'function') return;
  const width = document.documentElement.clientWidth || innerWidth;
  const height = innerHeight;
  const { outlines, reveal } = collectTargets(shell, width, height);
  if (!outlines.length) return;
  const overlay = document.createElementNS(SVG_NS, 'svg');
  overlay.setAttribute('class', 'page-draw-layer'); overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('focusable', 'false'); overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
  overlay.setAttribute('width', '100%'); overlay.setAttribute('height', '100%');
  overlay.setAttribute('preserveAspectRatio', 'none');
  overlay.style.pointerEvents = 'none';
  document.body.append(overlay);
  const timeline = { overlay, animations: new Set(), scrollX: window.scrollX, scrollY: window.scrollY };
  active = timeline;
  try {
    outlines.forEach((item, index) => {
      drawPath(timeline, preciseEdge(item, width, height), colors[index % colors.length], Math.min(index * 30 + 45, 360));
    });
    reveal.forEach((element, index) => {
      track(timeline, element, [
        { clipPath: 'inset(0 100% 0 0)', opacity: .35, transform: 'translateY(4px)' },
        { clipPath: 'inset(0 65% 0 0)', opacity: 1, transform: 'translateY(2px)', offset: .28 },
        { clipPath: 'inset(0)', opacity: 1, transform: 'translateY(0)' }
      ], { duration: 820, delay: Math.min(index * 45, 360), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
    track(timeline, overlay, [
      { opacity: 1 }, { opacity: 1, offset: .83 }, { opacity: 0 }
    ], { duration: 1500, easing: 'linear' }, () => { if (active === timeline) cancelPageEntrance(); });
  } catch {
    // Unsupported animation properties must never leave content clipped.
    if (active === timeline) cancelPageEntrance();
  }
}
