// Native-modal lifecycle shared by word details and the mobile filter sheet.
// The body lock preserves the page's scroll root; modal contents scroll natively.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const records = new Map(), locks = new Set();
const bodyProperties = ['position', 'top', 'left', 'right', 'width', 'overflow', 'padding-right', 'box-sizing'];
let snapshot = null;

const remember = (style, properties) => properties.map(name => [name, style.getPropertyValue(name), style.getPropertyPriority(name)]);
const restore = (style, saved) => saved.forEach(([name, value, priority]) => value ? style.setProperty(name, value, priority) : style.removeProperty(name));

function lockBody(dialog) {
  if (locks.has(dialog)) return;
  locks.add(dialog);
  if (snapshot) return;
  const body = document.body, html = document.documentElement;
  const width = html.clientWidth, padding = parseFloat(getComputedStyle(body).paddingRight) || 0;
  snapshot = {
    x: window.scrollX, y: window.scrollY, body: remember(body.style, bodyProperties),
    html: remember(html.style, ['overflow', 'scroll-behavior']),
    bodyClass: body.classList.contains('dialog-scroll-locked'), htmlClass: html.classList.contains('dialog-scroll-locked')
  };
  html.style.overflow = 'hidden'; html.style.scrollBehavior = 'auto';
  // Account for a disappearing scrollbar only if scrollbar-gutter did not
  // already retain its space. Preserve any existing body padding separately.
  const compensation = Math.max(0, html.clientWidth - width);
  // Clip without creating a new scrolling ancestor for pinned lesson headers.
  Object.assign(body.style, {
    position: 'fixed', top: `${-snapshot.y}px`, left: `${-snapshot.x}px`, right: 'auto',
    width: '100%', overflow: 'clip', paddingRight: `${padding + compensation}px`, boxSizing: 'border-box'
  });
  html.classList.add('dialog-scroll-locked'); body.classList.add('dialog-scroll-locked');
}

function unlockBody(dialog) {
  if (!locks.delete(dialog) || locks.size || !snapshot) return;
  const saved = snapshot, body = document.body, html = document.documentElement;
  snapshot = null;
  restore(body.style, saved.body);
  const originalBehavior = saved.html.filter(([name]) => name === 'scroll-behavior');
  restore(html.style, saved.html.filter(([name]) => name !== 'scroll-behavior'));
  if (!saved.bodyClass) body.classList.remove('dialog-scroll-locked');
  if (!saved.htmlClass) html.classList.remove('dialog-scroll-locked');
  // Keep scroll-behavior:auto until the exact pre-modal position is restored.
  window.scrollTo(saved.x, saved.y);
  restore(html.style, originalBehavior);
}

function stopAnimation(record) {
  clearTimeout(record.timer); record.timer = null;
  const animation = record.animation, frameAnimation = record.frameAnimation;
  record.animation = null; record.frameAnimation = null;
  animation?.cancel(); frameAnimation?.cancel();
}

function settle(record, value) {
  const resolve = record.resolve; record.resolve = null;
  resolve?.(value);
}

function dispose(record, value = true) {
  if (records.get(record.dialog) !== record) return;
  stopAnimation(record); records.delete(record.dialog);
  record.dialog.removeEventListener('close', record.onClose);
  delete record.dialog.dataset.dialogState; delete record.dialog.dataset.dialogKind;
  unlockBody(record.dialog); settle(record, value);
}

function finishOpening(record) {
  if (records.get(record.dialog) !== record || record.state !== 'opening') return;
  stopAnimation(record); record.state = 'open'; record.dialog.dataset.dialogState = 'open';
}

function finishClosing(record) {
  if (records.get(record.dialog) !== record) return;
  stopAnimation(record);
  if (record.dialog.open) record.dialog.close();
  dispose(record, true);
}

function adopt(dialog, kind) {
  const record = { dialog, kind, state: 'open', animation: null, frameAnimation: null, timer: null, closePromise: null, resolve: null };
  record.onClose = () => {
    // Native close events are queued: a previously closed dialog may already
    // have reopened by delivery. Never release the new lifecycle's lock.
    if (records.get(dialog) === record && !dialog.open) dispose(record, true);
  };
  records.set(dialog, record); dialog.addEventListener('close', record.onClose);
  lockBody(dialog); dialog.dataset.dialogKind = kind; dialog.dataset.dialogState = 'open';
  return record;
}

function animate(record, closing) {
  const complete = closing ? finishClosing : finishOpening;
  if (reducedMotion.matches || document.hidden || typeof Element.prototype.animate !== 'function') { complete(record); return; }
  const sheet = record.kind === 'sheet', mobile = matchMedia('(max-width: 960px)').matches;
  // Filter dialog itself stays free of transforms, preserving nested fixed
  // popovers. Window-capture interruption removes form motion before controls
  // handle any pointer, keyboard, or programmatic click interaction.
  const target = sheet ? record.dialog.querySelector('.filter-sheet-form') || record.dialog : record.dialog;
  const duration = closing ? (sheet ? 200 : 220) : (sheet ? 300 : 320);
  const resting = { opacity: 1, transform: 'translateY(0) scale(1)' };
  const displaced = closing
    ? { opacity: 0, transform: sheet || mobile ? `translateY(${sheet ? 28 : 30}px)` : 'translateY(10px) scale(.97)' }
    : { opacity: .55, transform: sheet || mobile ? `translateY(${sheet ? 36 : 40}px)` : 'translateY(12px) scale(.94)' };
  try {
    const animation = target.animate(closing ? [resting, displaced] : [displaced, resting], {
      duration, easing: closing ? 'cubic-bezier(.4,0,1,1)' : 'cubic-bezier(.16,1,.3,1)'
    });
    record.animation = animation;
    if (sheet && target !== record.dialog) {
      // Fade the opaque frame too, without transforming the dialog ancestor
      // used by fixed child popovers. Keep the last fade frame until close.
      record.frameAnimation = record.dialog.animate(closing ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: .75 }, { opacity: 1 }], {
        duration, easing: 'ease-out', fill: 'forwards'
      });
    }
    const done = () => { if (records.get(record.dialog) === record && record.animation === animation) complete(record); };
    animation.addEventListener('finish', done, { once: true });
    animation.addEventListener('cancel', done, { once: true });
    // A bounded fallback also settles the lifecycle if a browser pauses an
    // otherwise valid animation without delivering its finish/cancel event.
    record.timer = setTimeout(done, duration + 100);
  } catch { complete(record); }
}

export function isDialogClosing(dialog) { return records.get(dialog)?.state === 'closing'; }

export function openDialog(dialog, { kind = 'entry' } = {}) {
  if (!dialog?.isConnected) return false;
  let record = records.get(dialog);
  if (record && dialog.open) {
    if (record.state === 'closing') {
      stopAnimation(record); settle(record, false); record.closePromise = null;
      record.state = 'open'; dialog.dataset.dialogState = 'open';
    }
    return true;
  }
  if (record) dispose(record, true);
  // Acquire before showModal's autofocus can move the underlying document.
  record = adopt(dialog, kind);
  try { if (!dialog.open) dialog.showModal(); }
  catch { dispose(record, true); return false; }
  record.state = 'opening'; dialog.dataset.dialogState = 'opening';
  animate(record, false);
  return true;
}

export function closeDialog(dialog, { immediate = false } = {}) {
  let record = records.get(dialog);
  if (!record) {
    if (!dialog?.open) return Promise.resolve(true);
    record = adopt(dialog, dialog.dataset.dialogKind || 'entry');
  }
  if (record.state === 'closing') {
    const pending = record.closePromise;
    if (immediate) finishClosing(record);
    return pending;
  }
  stopAnimation(record); record.state = 'closing'; dialog.dataset.dialogState = 'closing';
  record.closePromise = new Promise(resolve => { record.resolve = resolve; });
  const pending = record.closePromise;
  if (immediate || !dialog.open) finishClosing(record);
  else animate(record, true);
  return pending;
}

function interruptOpening(event) {
  if (!(event.target instanceof Node)) return;
  for (const record of records.values()) {
    if (record.state === 'opening' && record.dialog.contains(event.target)) finishOpening(record);
  }
}

function finishTransientStates() {
  for (const record of [...records.values()]) {
    if (record.state === 'closing') finishClosing(record);
    else if (record.state === 'opening') finishOpening(record);
  }
}

// Window capture precedes document-level custom-control listeners regardless
// of their registration order. It never prevents native gestures or selection.
window.addEventListener('pointerdown', interruptOpening, { capture: true, passive: true });
window.addEventListener('keydown', interruptOpening, true);
window.addEventListener('click', interruptOpening, true);
window.addEventListener('blur', finishTransientStates);
reducedMotion.addEventListener('change', finishTransientStates);
document.addEventListener('visibilitychange', () => { if (document.hidden) finishTransientStates(); });
