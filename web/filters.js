import { closeControls, dateControl, selectControl } from './controls.js';
import { cancelPageEntrance } from './entrance.js';
import { openDialog, closeDialog } from './dialogs.js';

const compact = matchMedia('(max-width: 960px)');
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const closeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
let dialog = null, active = null, initialized = false, callbacks = {}, revision = 0;

export function filterButton({ view, count = 0 }) {
  const total = Math.max(0, Math.floor(Number(count) || 0));
  return `<button type="button" class="filter-toggle${total ? ' has-filters' : ''}" data-filter-view="${escape(view)}" aria-haspopup="dialog" aria-controls="mobile-filter-dialog" aria-expanded="false" aria-label="Filters${total ? `, ${total} active` : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/></svg><span class="filter-count" aria-hidden="true"${total ? '' : ' hidden'}>${total}</span></button>`;
}

export const isFilterOpen = () => Boolean(active && dialog?.open);

export function closeFilters({ restoreFocus = false, immediate = true } = {}) {
  const state = active;
  closeControls();
  if (immediate) {
    // Rendering or navigation invalidates any pending staged Apply.
    revision++;
    active = null;
    if (state) state.trigger.setAttribute('aria-expanded', 'false');
    const closing = dialog ? closeDialog(dialog, { immediate: true }) : Promise.resolve(false);
    if (restoreFocus && state?.trigger.isConnected) state.trigger.focus({ preventScroll: true });
    return closing;
  }
  if (!state) return Promise.resolve(false);
  state.restoreFocus ||= restoreFocus;
  if (state.closePromise) return state.closePromise;
  const version = revision;
  dialog.querySelector('.filter-sheet-form').inert = true;
  state.closePromise = closeDialog(dialog).then(closed => {
    if (!closed || active !== state || revision !== version) return false;
    active = null;
    state.trigger.setAttribute('aria-expanded', 'false');
    if (state.restoreFocus && state.trigger.isConnected) state.trigger.focus({ preventScroll: true });
    return true;
  });
  return state.closePromise;
}

function positionSheet() {
  // Keyboard dismissal must not move a sheet while its exit is animating.
  if (!dialog?.open || active?.closePromise) return;
  const viewport = window.visualViewport, style = getComputedStyle(dialog);
  const safe = side => Math.max(12, parseFloat(style.getPropertyValue(`--filter-safe-${side}`)) || 0);
  const width = viewport?.width || document.documentElement.clientWidth;
  const height = viewport?.height || innerHeight;
  const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
  const available = Math.max(1, width - safe('left') - safe('right'));
  const panelWidth = Math.min(440, available);
  dialog.style.width = `${panelWidth}px`;
  dialog.style.left = `${left + safe('left') + (available - panelWidth) / 2}px`;
  dialog.style.bottom = `${Math.max(0, innerHeight - top - height) + safe('bottom')}px`;
  dialog.style.maxHeight = `${Math.max(1, height - safe('top') - safe('bottom'))}px`;
}

function fieldsMarkup() {
  const { view, draft } = active;
  const search = `<label class="filter-search-label" for="mobile-filter-query">Search</label><input id="mobile-filter-query" class="filter-query" type="search" placeholder="${view === 'notebook' ? 'Search your notes…' : 'Words, definitions, or examples…'}" value="${escape(draft.query)}" autocomplete="off">`;
  if (view === 'notebook') return search + dateControl({ id: 'mobile-filter-date', label: 'Notebook date', value: draft.date });
  if (view === 'vocabulary') return search + selectControl({ id: 'mobile-filter-type', label: 'Type', value: draft.kind, options: [{ value: '', label: 'All types' }, ...draft.kinds.map(kind => ({ value: kind, label: kind.replaceAll('-', ' ') }))] });
  return selectControl({ id: 'mobile-filter-mode', label: 'Practice range', value: draft.mode, options: [{ value: 'due', label: 'Due & new cards' }, { value: 'all', label: 'All cards' }] });
}

function renderFields() {
  closeControls();
  dialog.querySelector('.filter-sheet-fields').innerHTML = fieldsMarkup();
  positionSheet();
}

async function applyFilters() {
  const state = active;
  if (!state || state.applying || state.closePromise) return;
  state.applying = true;
  const { view, draft } = state;
  const version = revision;
  const values = { query: draft.query, date: draft.date, kind: draft.kind, mode: draft.mode };
  const closed = await closeFilters({ immediate: false });
  if (!closed || revision !== version || active) return;
  callbacks.onApply?.(view, values);
  queueMicrotask(() => {
    if (!isFilterOpen() && (!document.activeElement || document.activeElement === document.body || document.activeElement === dialog)) {
      document.querySelector(`[data-filter-view="${view}"]`)?.focus({ preventScroll: true });
    }
  });
}

function ensureDialog() {
  if (dialog) return;
  dialog = document.createElement('dialog');
  dialog.id = 'mobile-filter-dialog'; dialog.className = 'filter-sheet';
  dialog.setAttribute('aria-labelledby', 'mobile-filter-title');
  dialog.innerHTML = `<form class="filter-sheet-form"><header class="filter-sheet-header"><h2 id="mobile-filter-title">Filters</h2><button type="button" class="filter-sheet-close" data-filter-action="close" aria-label="Close filters" autofocus>${closeIcon}</button></header><div class="filter-sheet-fields"></div><footer class="filter-sheet-footer"><button type="button" class="button secondary" data-filter-action="reset">Reset</button><button type="submit" class="button primary">Apply filters</button></footer></form>`;
  dialog.addEventListener('submit', event => { event.preventDefault(); applyFilters(); });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (dialog.querySelector('.control-popover')) closeControls({ restoreFocus: true });
    else closeFilters({ restoreFocus: true, immediate: false });
  });
  dialog.addEventListener('click', event => {
    const action = event.target.closest('[data-filter-action]')?.dataset.filterAction;
    if (action === 'close') closeFilters({ restoreFocus: true, immediate: false });
    if (action === 'reset' && active && !active.closePromise) {
      Object.assign(active.draft, { query: '', date: '', kind: '', mode: 'due' });
      renderFields();
      dialog.querySelector('[data-filter-action="reset"]')?.focus({ preventScroll: true });
    }
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeFilters({ restoreFocus: true, immediate: false });
    }
  });
  document.body.append(dialog);
}

function openFilters(trigger) {
  if (!compact.matches || !callbacks.getState) return;
  closeFilters(); cancelPageEntrance(); ensureDialog();
  const view = trigger.dataset.filterView;
  if (!['notebook', 'vocabulary', 'practice'].includes(view)) return;
  const supplied = callbacks.getState(view) || {};
  active = { view, trigger, draft: { query: supplied.query || '', date: supplied.date || '', kind: supplied.kind || '', mode: supplied.mode === 'all' ? 'all' : 'due', kinds: supplied.kinds || [] } };
  dialog.querySelector('.filter-sheet-form').inert = false;
  renderFields();
  trigger.setAttribute('aria-expanded', 'true');
  openDialog(dialog, { kind: 'sheet' }); positionSheet();
  dialog.querySelector('.filter-sheet-close').focus({ preventScroll: true });
}

export function initFilters({ getState, onApply }) {
  callbacks = { getState, onApply };
  if (initialized) return;
  initialized = true;
  document.addEventListener('click', event => {
    const trigger = event.target instanceof Element ? event.target.closest('[data-filter-view]') : null;
    if (trigger) openFilters(trigger);
  });
  document.addEventListener('input', event => {
    if (active && !active.closePromise && event.target.id === 'mobile-filter-query') active.draft.query = event.target.value;
  });
  document.addEventListener('notebook-control-change', event => {
    if (!active || active.closePromise) return;
    const field = { 'mobile-filter-date': 'date', 'mobile-filter-type': 'kind', 'mobile-filter-mode': 'mode' }[event.detail.id];
    if (field) active.draft[field] = event.detail.value;
  });
  compact.addEventListener('change', () => { if (!compact.matches) closeFilters(); });
  window.addEventListener('hashchange', () => closeFilters());
  window.addEventListener('resize', positionSheet, { passive: true });
  window.visualViewport?.addEventListener('resize', positionSheet, { passive: true });
  window.visualViewport?.addEventListener('scroll', positionSheet, { passive: true });
}
