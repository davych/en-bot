const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const calendarIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>';
const monthLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const fullDateLabel = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
let current = null, initialized = false;

function makeDate(year, month, day) {
  const date = new Date(0); date.setUTCHours(12, 0, 0, 0); date.setUTCFullYear(year, month, day); return date;
}
const supported = date => date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999;
const keyOf = date => supported(date) ? date.toISOString().slice(0, 10) : '';
function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const [year, month, day] = value.split('-').map(Number), date = makeDate(year, month - 1, day);
  return keyOf(date) === value ? date : null;
}
function today() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type).value;
  return parseDate(`${part('year')}-${part('month')}-${part('day')}`);
}
const firstOfMonth = date => makeDate(date.getUTCFullYear(), date.getUTCMonth(), 1);
function plusDays(date, amount) { const next = new Date(date); next.setUTCDate(next.getUTCDate() + amount); return supported(next) ? next : date; }
function plusMonths(date, amount) {
  const next = makeDate(date.getUTCFullYear(), date.getUTCMonth() + amount, 1);
  if (!supported(next)) return date;
  const last = makeDate(next.getUTCFullYear(), next.getUTCMonth() + 1, 0).getUTCDate();
  next.setUTCDate(Math.min(date.getUTCDate(), last)); return next;
}

function controlMarkup({ id, label, value, kind, text, options }) {
  return `<div class="custom-field"><span id="${escape(id)}-label" class="custom-field-label">${escape(label)}</span><button type="button" class="custom-control" id="${escape(id)}" data-control-kind="${kind}" data-value="${escape(value)}"${options ? ` data-options="${escape(JSON.stringify(options))}"` : ''} aria-haspopup="${kind === 'select' ? 'listbox' : 'dialog'}" aria-expanded="false" aria-controls="${escape(id)}-popup" aria-labelledby="${escape(id)}-label ${escape(id)}-value">${kind === 'date' ? calendarIcon : ''}<span id="${escape(id)}-value" class="custom-control-value">${escape(text)}</span>${chevron}</button></div>`;
}
export function selectControl({ id, label, value = '', options = [] }) {
  const selected = options.find(option => String(option.value) === String(value));
  return controlMarkup({ id, label, value, kind: 'select', text: selected?.label || 'Choose an option', options });
}
export function dateControl({ id, label, value = '' }) {
  const date = parseDate(value);
  return controlMarkup({ id, label, value: date ? value : '', kind: 'date', text: date ? dateLabel.format(date) : 'All dates' });
}
export function closeControls({ restoreFocus = false } = {}) {
  const state = current;
  if (!state) return;
  current = null; state.observer?.disconnect();
  if (state.geometryFrame) cancelAnimationFrame(state.geometryFrame);
  state.trigger.setAttribute('aria-expanded', 'false');
  try { if (state.usesPopover) state.popup.hidePopover(); } catch { /* The browser may have already closed it. */ }
  state.popup.remove();
  if (restoreFocus && state.trigger.isConnected && (!state.parentDialog || state.parentDialog.open)) state.trigger.focus({ preventScroll: true });
}


function placePopup(state) {
  const { popup, trigger } = state, rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport, style = getComputedStyle(popup);
  const safe = edge => Math.max(12, parseFloat(style.getPropertyValue(`--control-safe-${edge}`)) || 0);
  const width = viewport?.width || document.documentElement.clientWidth, height = viewport?.height || innerHeight;
  const offsetLeft = viewport?.offsetLeft || 0, offsetTop = viewport?.offsetTop || 0;
  const leftBound = offsetLeft + safe('left'), rightBound = offsetLeft + width - safe('right');
  const topBound = offsetTop + safe('top');
  let bottomBound = offsetTop + height - safe('bottom');
  const mobile = matchMedia('(max-width: 960px)').matches;
  // Leave the phone navigation reachable in portrait. Short landscape or a
  // keyboard-reduced viewport instead gives the internally scrolling calendar
  // all available space; it remains nonmodal and never locks page scrolling.
  if (mobile && bottomBound - topBound - 72 >= (state.kind === 'date' ? 320 : 140)) bottomBound -= 72;
  const availableWidth = Math.max(1, rightBound - leftBound), availableHeight = Math.max(1, bottomBound - topBound);
  const preferredWidth = state.kind === 'date' ? (mobile ? 354 : 326) : Math.max(mobile ? 208 : 180, rect.width);
  popup.style.width = `${Math.min(preferredWidth, availableWidth)}px`;
  popup.style.maxWidth = `${availableWidth}px`;
  popup.style.maxHeight = `${Math.min(state.kind === 'date' ? 520 : 420, availableHeight)}px`;
  const box = popup.getBoundingClientRect();
  const left = Math.max(leftBound, Math.min(rect.left, rightBound - box.width));
  const below = rect.bottom + 8, above = rect.top - box.height - 8;
  const top = below + box.height <= bottomBound && below >= topBound ? below : above >= topBound && above + box.height <= bottomBound ? above : Math.max(topBound, bottomBound - box.height);
  popup.style.left = `${left}px`; popup.style.top = `${top}px`;
}

function revealCalendarNode(node) {
  if (!node?.matches('.calendar-day')) return;
  const grid = node.closest('.calendar-grid'), day = node.getBoundingClientRect(), box = grid.getBoundingClientRect();
  const headingHeight = grid.querySelector('.calendar-weekdays')?.getBoundingClientRect().height || 0;
  if (day.top < box.top + headingHeight) grid.scrollTop -= box.top + headingHeight - day.top + 2;
  else if (day.bottom > box.bottom) grid.scrollTop += day.bottom - box.bottom + 2;
}

function focusCalendarNode(node) {
  if (!node) return;
  node.focus({ preventScroll: true }); revealCalendarNode(node);
}

function revealOption(button, popup) {
  const top = button.offsetTop, bottom = top + button.offsetHeight;
  if (top < popup.scrollTop) popup.scrollTop = top;
  else if (bottom > popup.scrollTop + popup.clientHeight) popup.scrollTop = bottom - popup.clientHeight;
}

function dismissForGeometry() {
  const state = current;
  if (!state) return;
  if (!state.parentDialog?.open) { closeControls({ restoreFocus: state.popup.contains(document.activeElement) }); return; }
  // Keyboard dismissal can resize/pan the visual viewport after a date trigger
  // opens. Wait until the parent sheet's geometry handlers finish, then reflow
  // its child once without refocusing search or reopening the keyboard.
  if (state.geometryFrame) return;
  state.geometryFrame = requestAnimationFrame(() => {
    state.geometryFrame = 0;
    if (current !== state) return;
    if (!state.parentDialog.open || !state.trigger.isConnected || !state.popup.isConnected) { closeControls(); return; }
    placePopup(state);
    const focused = document.activeElement;
    if (!state.popup.contains(focused)) return;
    if (focused.matches('.calendar-day')) revealCalendarNode(focused);
    else if (focused.matches('.control-option')) revealOption(focused, state.popup);
  });
}

function focusOption(index) {
  if (!current || current.kind !== 'select') return;
  const buttons = [...current.popup.querySelectorAll('.control-option')];
  current.index = Math.max(0, Math.min(buttons.length - 1, index));
  buttons.forEach((button, position) => { button.tabIndex = position === current.index ? 0 : -1; });
  const button = buttons[current.index];
  if (button) {
    button.focus({ preventScroll: true });
    revealOption(button, current.popup);
  } else current.popup.focus({ preventScroll: true });
}

function renderSelect(state) {
  state.popup.setAttribute('role', 'listbox');
  state.popup.setAttribute('aria-labelledby', `${state.trigger.id}-label`);
  state.popup.innerHTML = state.options.map((option, index) => `<button type="button" class="control-option" role="option" aria-selected="${String(option.value === state.value)}" tabindex="-1" data-option-index="${index}"><span>${escape(option.label)}</span>${option.value === state.value ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>' : ''}</button>`).join('');
}

function renderCalendar(state, focus = 'day') {
  const month = state.month, selected = state.value, now = keyOf(today());
  const start = makeDate(month.getUTCFullYear(), month.getUTCMonth(), 1 - (month.getUTCDay() + 6) % 7);
  const titleId = `${state.trigger.id}-month`;
  const unchangedMonth = (left, right) => left.getUTCFullYear() === right.getUTCFullYear() && left.getUTCMonth() === right.getUTCMonth();
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
  state.popup.setAttribute('role', 'dialog'); state.popup.setAttribute('aria-modal', 'false');
  state.popup.setAttribute('aria-labelledby', titleId);
  let weeks = '';
  for (let row = 0; row < 6; row++) {
    let cells = '';
    for (let column = 0; column < 7; column++) {
      const day = new Date(start); day.setUTCDate(start.getUTCDate() + row * 7 + column);
      const value = keyOf(day), adjacent = day.getUTCMonth() !== month.getUTCMonth();
      cells += `<div class="calendar-cell" role="gridcell" aria-selected="${String(value !== '' && value === selected)}"><button type="button" class="calendar-day${adjacent ? ' is-adjacent' : ''}" data-date="${value}" tabindex="${value === keyOf(state.focusDate) ? '0' : '-1'}" aria-label="${escape(fullDateLabel.format(day))}"${value === now ? ' aria-current="date"' : ''}${value ? '' : ' disabled'}>${day.getUTCDate()}</button></div>`;
    }
    weeks += `<div class="calendar-week" role="row">${cells}</div>`;
  }
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  state.popup.innerHTML = `<div class="calendar-header"><button type="button" class="calendar-nav" data-calendar-action="prev" aria-label="Previous month"${unchangedMonth(plusMonths(month, -1), month) ? ' disabled' : ''}>${arrow}</button><h2 class="calendar-title" id="${escape(titleId)}" aria-live="polite">${escape(monthLabel.format(month))}</h2><button type="button" class="calendar-nav calendar-next" data-calendar-action="next" aria-label="Next month"${unchangedMonth(plusMonths(month, 1), month) ? ' disabled' : ''}>${arrow}</button></div><div class="calendar-grid" role="grid" aria-labelledby="${escape(titleId)}"><div class="calendar-week calendar-weekdays" role="row">${weekdays.map(day => `<span role="columnheader" aria-label="${day}">${day.slice(0, 3)}</span>`).join('')}</div>${weeks}</div><div class="calendar-footer"><button type="button" data-calendar-action="today">Today</button><button type="button" data-calendar-action="clear">Clear date</button></div>`;
  if (state.popup.isConnected) {
    placePopup(state);
    const target = focus === 'day' ? state.popup.querySelector('.calendar-day[tabindex="0"]') : state.popup.querySelector(`[data-calendar-action="${focus}"]:not(:disabled)`);
    focusCalendarNode(target || state.popup.querySelector('.calendar-day[tabindex="0"]'));
  }
}

function openControl(trigger, initial = 'selected') {
  closeControls();
  if (!trigger.isConnected) return;
  const popup = document.createElement('div');
  popup.id = `${trigger.id}-popup`; popup.className = 'control-popover'; popup.tabIndex = -1;
  const kind = trigger.dataset.controlKind;
  const parentDialog = trigger.closest('dialog[open]');
  const state = { trigger, popup, kind, parentDialog, value: trigger.dataset.value || '', usesPopover: false, typed: '', typedAt: 0, geometryFrame: 0 };
  if (kind === 'select') {
    try { state.options = JSON.parse(trigger.dataset.options).map(option => ({ value: String(option.value), label: String(option.label) })); }
    catch { return; }
    popup.classList.add('control-list'); renderSelect(state);
  } else {
    popup.classList.add('calendar-popover');
    state.focusDate = parseDate(state.value) || today(); state.month = firstOfMonth(state.focusDate); renderCalendar(state);
  }
  current = state; trigger.setAttribute('aria-expanded', 'true');
  if (typeof popup.showPopover === 'function') popup.setAttribute('popover', 'manual');
  (parentDialog || document.body).append(popup);
  try { if (typeof popup.showPopover === 'function') { popup.showPopover(); state.usesPopover = true; } }
  catch { popup.removeAttribute('popover'); }
  placePopup(state);
  if (kind === 'select') {
    const selected = state.options.findIndex(option => option.value === state.value);
    focusOption(initial === 'first' ? 0 : initial === 'last' ? state.options.length - 1 : Math.max(0, selected));
  } else focusCalendarNode(state.popup.querySelector('.calendar-day[tabindex="0"]'));
  state.observer = new MutationObserver(() => {
    if (current === state && (!trigger.isConnected || !popup.isConnected || (parentDialog && !parentDialog.open))) closeControls();
  });
  state.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
}

function commit(value) {
  const state = current;
  if (!state) return;
  const { trigger, kind } = state;
  const parsed = kind === 'date' ? parseDate(value) : null;
  if (kind === 'date' && value !== '' && !parsed) return;
  trigger.dataset.value = value;
  trigger.querySelector('.custom-control-value').textContent = kind === 'date' ? (parsed ? dateLabel.format(parsed) : 'All dates') : state.options.find(option => option.value === value)?.label || 'Choose an option';
  closeControls({ restoreFocus: true });
  trigger.dispatchEvent(new CustomEvent('notebook-control-change', { bubbles: true, detail: { id: trigger.id, value } }));
  // A consumer may replace the entire view during the event; avoid losing the
  // keyboard position while respecting any focus it explicitly chose itself.
  queueMicrotask(() => { if (!current && document.activeElement === document.body) document.getElementById(trigger.id)?.focus({ preventScroll: true }); });
}

function tabPastTrigger(event) {
  const state = current;
  if (!state) return;
  const scope = state.parentDialog?.open ? state.parentDialog : document;
  const focusable = [...scope.querySelectorAll('a[href], button, summary, input, textarea, select, [tabindex]')].filter(element => element.tabIndex >= 0
    && !element.matches(':disabled, [aria-disabled="true"]') && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')
    && !state.popup.contains(element) && element.getClientRects().length && !['hidden', 'collapse'].includes(getComputedStyle(element).visibility));
  const index = focusable.indexOf(state.trigger), step = event.shiftKey ? -1 : 1;
  const nextIndex = scope === document ? index + step : (index + step + focusable.length) % focusable.length;
  const next = index >= 0 ? focusable[nextIndex] : null;
  closeControls({ restoreFocus: true });
  if (next) { event.preventDefault(); next.focus({ preventScroll: true }); }
}

function typeahead(event) {
  const state = current, now = performance.now();
  state.typed = now - state.typedAt > 650 ? event.key : state.typed + event.key; state.typedAt = now;
  const text = [...state.typed].every(letter => letter.toLowerCase() === state.typed[0].toLowerCase()) ? event.key.toLowerCase() : state.typed.toLowerCase();
  for (let step = 1; step <= state.options.length; step++) {
    const index = (state.index + step) % state.options.length;
    if (state.options[index].label.toLowerCase().startsWith(text)) { focusOption(index); break; }
  }
}

function handleKeys(event) {
  const target = event.target instanceof Element ? event.target : null;
  const trigger = target?.closest('[data-control-kind]');
  if (!current) {
    if (trigger?.dataset.controlKind === 'select' && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); openControl(trigger, event.key === 'Home' ? 'first' : ['ArrowUp', 'End'].includes(event.key) ? 'last' : 'selected');
    } else if (trigger?.dataset.controlKind === 'select' && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault(); openControl(trigger); if (current) typeahead(event);
    } else if (trigger?.dataset.controlKind === 'date' && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); openControl(trigger); }
    return;
  }
  if (!current.popup.contains(target) && target !== current.trigger) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeControls({ restoreFocus: true }); return; }
  if (event.key === 'Tab') {
    if (current.kind === 'select' || target === current.trigger) { tabPastTrigger(event); return; }
    const nodes = [...current.popup.querySelectorAll('button')].filter(button => !button.disabled && button.tabIndex >= 0);
    if ((!event.shiftKey && target === nodes.at(-1)) || (event.shiftKey && target === nodes[0])) tabPastTrigger(event);
    return;
  }
  if (current.kind === 'select') {
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Enter' || event.key === ' ') { if (current.options[current.index]) commit(current.options[current.index].value); }
      else focusOption(event.key === 'Home' ? 0 : event.key === 'End' ? current.options.length - 1 : current.index + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); typeahead(event); }
    return;
  }
  const day = target.closest('.calendar-day');
  if (!day) return;
  const date = parseDate(day.dataset.date);
  if (!date) return;
  let next;
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); commit(day.dataset.date); return; }
  if (event.key === 'ArrowLeft') next = plusDays(date, -1);
  if (event.key === 'ArrowRight') next = plusDays(date, 1);
  if (event.key === 'ArrowUp') next = plusDays(date, -7);
  if (event.key === 'ArrowDown') next = plusDays(date, 7);
  if (event.key === 'Home') next = plusDays(date, -(date.getUTCDay() + 6) % 7);
  if (event.key === 'End') next = plusDays(date, 6 - (date.getUTCDay() + 6) % 7);
  if (event.key === 'PageUp' || event.key === 'PageDown') next = plusMonths(date, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
  if (next) { event.preventDefault(); current.focusDate = next; current.month = firstOfMonth(next); renderCalendar(current); }
}

export function initControls() {
  if (initialized) return;
  initialized = true;
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    const trigger = target?.closest('[data-control-kind]');
    if (trigger && !trigger.disabled) {
      if (current?.trigger === trigger) closeControls({ restoreFocus: true });
      else openControl(trigger);
      return;
    }
    if (!current || !current.popup.contains(target)) return;
    const option = target.closest('[data-option-index]');
    if (option) { commit(current.options[Number(option.dataset.optionIndex)].value); return; }
    const day = target.closest('.calendar-day');
    if (day && !day.disabled) { commit(day.dataset.date); return; }
    const action = target.closest('[data-calendar-action]')?.dataset.calendarAction;
    if (action === 'today') commit(keyOf(today()));
    else if (action === 'clear') commit('');
    else if (action === 'prev' || action === 'next') {
      current.focusDate = plusMonths(current.focusDate, action === 'prev' ? -1 : 1);
      current.month = firstOfMonth(current.focusDate); renderCalendar(current, action);
    }
  });
  document.addEventListener('keydown', handleKeys, true);
  document.addEventListener('cancel', event => {
    // Android Back and other native close requests may bypass keydown. Only
    // consume the owning dialog's request while its nested control is open.
    if (!current?.parentDialog || event.target !== current.parentDialog) return;
    event.preventDefault(); event.stopPropagation(); closeControls({ restoreFocus: true });
  }, true);
  document.addEventListener('close', event => { if (current?.parentDialog === event.target) closeControls(); }, true);
  document.addEventListener('pointerdown', event => { if (current && !current.popup.contains(event.target) && !current.trigger.contains(event.target)) closeControls(); }, true);
  document.addEventListener('focusin', event => { if (current && !current.popup.contains(event.target) && event.target !== current.trigger) closeControls(); });
  document.addEventListener('scroll', event => { if (current && !current.popup.contains(event.target)) dismissForGeometry(); }, { passive: true, capture: true });
  window.addEventListener('resize', dismissForGeometry, { passive: true });
  window.addEventListener('scroll', dismissForGeometry, { passive: true });
  window.visualViewport?.addEventListener('resize', dismissForGeometry, { passive: true });
  window.visualViewport?.addEventListener('scroll', dismissForGeometry, { passive: true });
  window.addEventListener('hashchange', () => closeControls());
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeControls(); });
}
