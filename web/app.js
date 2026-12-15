import { STORAGE_KEY, intervals, validateProgress, latestReviews, isDue, makeExport } from './review.js';
import { initMotion, animateIn, celebrateReview } from './motion.js';
import { playPageEntrance, cancelPageEntrance } from './entrance.js';
import { selectControl, dateControl, initControls, closeControls } from './controls.js';
import { filterButton, initFilters, closeFilters, isFilterOpen } from './filters.js';
import { openDialog, closeDialog, isDialogClosing } from './dialogs.js';
import { readingText } from './reading.js';
import { mountGame } from './game.js';
import { shuffled } from './shuffle.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const searchIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
const bookIcon = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M11 13h15a8 8 0 0 1 8 8v32a11 11 0 0 0-11-7H11zM34 21a8 8 0 0 1 8-8h11v33H45a11 11 0 0 0-11 7M18 23h9M18 29h9M41 23h6M41 29h6"/></svg>';
let entries = [], sessions = [], notes = [], loaded = false, loading = false;
let renderedView = '';
let disposeGame;
let entryIndex = new Map(), sessionIndex = new Map();
const SESSION_BATCH_SIZE = 12;
let visibleSessionCount = SESSION_BATCH_SIZE;
const openSessions = new Set();
let progress = { version: 1, events: [] }, storageAvailable = true;
let deck = [], deckIndex = 0, revealed = false, practiceMode = 'due', practiceStarted = false;
let ratingBusy = false;
let filters = { notebook: { query: '', date: '' }, vocabulary: { query: '', kind: '' } };

function notify(text) { $('#notice').textContent = text; $('#notice').hidden = !text; }
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!validateProgress(parsed)) throw new Error('Invalid review data');
    progress = parsed;
  }
} catch {
  storageAvailable = false;
  notify('Browser review storage is unavailable or unreadable. Reviews stay in this tab; export them before closing it. Existing stored data has been left untouched.');
}

const dayLabel = date => new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'Asia/Shanghai' }).format(new Date(`${date}T12:00:00+08:00`));
const timestampDay = timestamp => new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'Asia/Shanghai' }).format(new Date(timestamp));
const timeLabel = timestamp => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai' }).format(new Date(timestamp));
const views = {
  notebook: { title: 'My notebook', content: notebook },
  vocabulary: { title: 'Vocabulary', content: vocabulary },
  practice: { title: 'Flashcards', content: practice },
  game: { title: 'Night Express', content: () => '<section class="express" aria-labelledby="express-title"></section>' }
};
function currentView() {
  const name = location.hash.slice(1).split('/')[0];
  return Object.hasOwn(views, name) ? name : 'notebook';
}
const entryById = id => entryIndex.get(id);
const allReviews = () => latestReviews(sessions, progress.events);
const dueEntries = () => { const latest = allReviews(); return entries.filter(entry => isDue(entry.id, latest)); };
const chip = id => { const entry = entryById(id); return entry ? `<button class="chip" data-entry="${escape(id)}">${escape(entry.term)}</button>` : ''; };

function updateCounters() {
  $('#nav-sessions').textContent = notes.length;
  $('#nav-entries').textContent = entries.length;
  $('#nav-due').textContent = dueEntries().length;
}

async function refresh(manual = false) {
  if (loading) return;
  loading = true;
  $('#refresh').disabled = true;
  try {
    const values = await Promise.all(['entries', 'sessions'].map(async name => {
      const response = await fetch(`./data/${name}.json`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Unable to load ${name} (${response.status})`);
      return response.json();
    }));
    const [entryData, sessionData] = values;
    if (entryData.schemaVersion !== 1 || sessionData.schemaVersion !== 1 || !Array.isArray(entryData.entries) || !Array.isArray(sessionData.sessions)) throw new Error('Unsupported notebook format');
    const nextSessions = sessionData.sessions.toSorted((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const changed = JSON.stringify(entries) !== JSON.stringify(entryData.entries) || JSON.stringify(sessions) !== JSON.stringify(nextSessions);
    entries = entryData.entries;
    sessions = nextSessions;
    entryIndex = new Map(entries.map(entry => [entry.id, entry]));
    notes = sessions.flatMap(sessionNotes).toSorted((a, b) => b.date.localeCompare(a.date));
    sessionIndex = new Map(notes.map(note => [note.id, note]));
    $('#sync-status').textContent = `Loaded ${timeLabel(new Date().toISOString())} · Shanghai`;
    $('#sync-status').title = 'Reads the repository’s published notes directly. Checks for updates every minute while this page is visible.';
    updateCounters();
    if (!loaded) { loaded = true; render(); }
    else if (changed) {
      const reading = document.querySelector('.session[open]') || $('#entry-dialog').open || isFilterOpen();
      notify('New published notes are ready. Open a section to see them.');
      if (currentView() !== 'practice' && (manual || !reading)) render();
    }
    else if (manual) notify('You are viewing the latest published notebook.');
  } catch (error) {
    $('#sync-status').textContent = 'Could not refresh';
    if (loaded) notify('Could not check for updates. Your loaded notes are still available. Use Refresh to try again.');
    else {
      cancelPageEntrance();
      closeControls();
      closeFilters();
      $('#view').innerHTML = `<section class="load-error"><h1>Your notebook could not load.</h1><p>Check your connection and try again. If you are running locally, start the preview with <code>npm run dev</code>.</p><button class="button primary" data-action="retry">Try again</button></section>`;
      playPageEntrance();
    }
  } finally { loading = false; $('#refresh').disabled = false; }
}

function activeFilterCount(view) {
  if (view === 'practice') return practiceMode === 'all' ? 1 : 0;
  return Object.values(filters[view]).filter(value => String(value).trim()).length;
}

function filterToggle(view) {
  if ((view === 'notebook' ? notes : entries).length === 0) return '';
  return filterButton({ view, count: activeFilterCount(view) });
}

function syncFilterBadge(view) {
  const button = document.querySelector(`[data-filter-view="${view}"]`);
  if (!button) return;
  const count = activeFilterCount(view), badge = button.querySelector('.filter-count');
  button.classList.toggle('has-filters', count > 0);
  button.setAttribute('aria-label', `Filters${count ? `, ${count} active` : ''}`);
  if (badge) { badge.textContent = count; badge.hidden = count === 0; }
}

function applyMobileFilters(view, values) {
  if (view !== currentView()) return;
  if (view === 'practice') {
    const mode = values.mode === 'all' ? 'all' : 'due';
    if (mode === practiceMode) return;
    practiceMode = mode; startPractice(); render('card');
    return;
  }
  const query = String(values.query || '').trim();
  const next = view === 'notebook' ? { query, date: values.date || '' } : { query, kind: values.kind || '' };
  if (JSON.stringify(filters[view]) === JSON.stringify(next)) return;
  filters[view] = next; visibleSessionCount = SESSION_BATCH_SIZE; render();
}

function heading(title, subtitle, action = '', view = '') {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${action}${view ? filterToggle(view) : ''}</div></div>`;
}
function noResults(noun) { return `<div class="no-results"><h2>No matching ${noun}.</h2><p>Try another search or clear your filters.</p><button class="button quiet" data-action="clear">Clear filters</button></div>`; }

function render(motion = '') {
  const view = currentView();
  document.querySelectorAll('[data-view]').forEach(link => {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  document.title = `${views[view].title} — en-bot`;
  if (!loaded) return;
  const firstPage = !renderedView;
  const entering = view !== renderedView;
  cancelPageEntrance();
  closeControls();
  closeFilters();
  disposeGame?.();
  disposeGame = undefined;
  if (entering && !firstPage) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  $('#view').innerHTML = `<div class="view-content">${views[view].content()}</div>`;
  if (view === 'notebook') renderSessions({ followLink: true });
  if (view === 'vocabulary') renderVocabulary();
  if (view === 'game') disposeGame = mountGame($('.express'), { entries, reviews: allReviews(), recentIds: sessions[0]?.entryIds, escape });
  renderedView = view;
  if (entering) playPageEntrance({ shell: firstPage });
  else if (motion && view === 'practice') animateIn($('.flashcard'), motion);
}

function notebook() {
  return `<section class="notebook-page" aria-labelledby="notebook-title">
    <div class="notebook-heading"><h1 id="notebook-title">My notebook</h1><div class="heading-actions"><a href="#practice" class="button secondary">Practice flashcards</a>${filterToggle('notebook')}</div></div>
    ${notes.length ? `<div class="toolbar"><label class="search">${searchIcon}<input id="session-search" type="search" aria-label="Search learning notes" placeholder="Search your notes…" value="${escape(filters.notebook.query)}"></label>${dateControl({ id: 'session-date', label: 'Notebook date', value: filters.notebook.date })}</div><p id="session-status" class="sr-only" role="status"></p><div id="session-results"></div>` : `<div class="empty-notebook"><h3>No notes yet.</h3><p>Bring a word or phrase to an AI conversation in this repository. Your saved lesson will appear here.</p></div>`}
  </section>`;
}

function sessionNotes(session) {
  // Old published data remains readable; new imports persist the same grouping.
  const groups = session.notes || (session.entryIds.length <= 5
    ? [{ id: session.id, title: session.title, entryIds: session.entryIds }]
    : Array.from({ length: Math.ceil(session.entryIds.length / 5) }, (_, index) => ({
      id: `${session.id}-note-${index + 1}`, title: `${session.title} · ${index + 1}`,
      entryIds: session.entryIds.slice(index * 5, index * 5 + 5)
    })));
  return groups.map((group, index) => ({
    ...group, date: group.displayDate || session.date, source: session, groupIndex: index, groupCount: groups.length,
    previousId: groups[index - 1]?.id, nextId: groups[index + 1]?.id,
    reviews: (session.reviews || []).filter(review => group.entryIds.includes(review.entryId))
  }));
}

function lessonWord(id) {
  const entry = entryById(id);
  if (!entry) return '';
  return `<section class="lesson-word"><h3><button class="lesson-term" data-entry="${escape(id)}" aria-label="Open details for ${escape(entry.term)}">${escape(entry.term)}</button></h3>`
    + `<p class="lesson-meta">${escape([entry.partOfSpeech || entry.kind.replaceAll('-', ' '), entry.pronunciation].filter(Boolean).join(' · '))}</p>`
    + `<div class="lesson-definition reading-content">${readingText(entry.definition)}</div>`
    + entry.examples.map(example => `<blockquote class="lesson-example reading-content">${readingText(example)}</blockquote>`).join('')
    + (entry.notes.length ? `<div class="lesson-usage reading-content">${entry.notes.map(note => readingText(note)).join('')}</div>` : '') + '</section>';
}

function sessionBody(note) {
  const source = note.source;
  return (note.displayDate ? `<p class="session-summary">Recorded ${escape(dayLabel(source.date))}</p>` : '')
    + (note.groupCount === 1 ? `<p class="session-summary">${escape(source.summary)}</p>` : '')
    + `<div class="note-lesson">${note.entryIds.map(lessonWord).join('')}</div>`
    + (note.reviews.length ? `<section class="note-reviews"><h3>Practice notes</h3>${note.reviews.map(review => `<p class="preserve-lines">${escape(entryById(review.entryId)?.term || review.entryId)} · ${escape(review.result)}${review.note ? ' — ' + escape(review.note) : ''}</p>`).join('')}</section>` : '')
    + (note.groupCount > 1 ? `<div class="note-navigation" role="navigation" aria-label="Notes from this conversation">${note.previousId ? `<a href="#notebook/${escape(note.previousId)}">Previous note</a>` : ''}<span>Part ${note.groupIndex + 1} of ${note.groupCount}</span>${note.nextId ? `<a href="#notebook/${escape(note.nextId)}">Next note</a>` : ''}</div>` : '');
}

function populateSession(detail) {
  const body = detail.querySelector('.session-body');
  const session = sessionIndex.get(detail.dataset.sessionId);
  if (!session || body.dataset.loaded) return;
  body.innerHTML = sessionBody(session);
  body.dataset.loaded = 'true';
}

function renderSessions({ followLink = false } = {}) {
  if (!$('#session-results')) return;
  cancelPageEntrance();
  closeControls();
  syncFilterBadge('notebook');
  const { query, date } = filters.notebook;
  const search = query.trim().toLowerCase();
  const matching = notes.filter(note => (!date || note.date === date) && (!search || JSON.stringify([note.title, note.source.title, note.groupCount === 1 ? note.source.exchanges : [], note.reviews, note.entryIds.map(id => { const entry = entryById(id); return entry ? [entry.term, entry.definition, entry.examples, entry.notes] : id; })]).toLowerCase().includes(search)));
  const linkedId = location.hash.split('/').slice(1).join('/');
  // Keep links to an original, unsplit session working after it gains note groups.
  const targetId = sessionIndex.has(linkedId) ? linkedId : notes.find(note => note.source.id === linkedId && note.groupIndex === 0)?.id || linkedId;
  if (followLink) {
    const targetIndex = matching.findIndex(session => session.id === targetId);
    if (targetIndex >= 0) visibleSessionCount = Math.max(visibleSessionCount, targetIndex + 1);
  }
  const visible = matching.slice(0, visibleSessionCount);
  $('#session-status').textContent = matching.length ? `Showing ${visible.length} of ${matching.length} ${matching.length === 1 ? 'note' : 'notes'}` : 'No matching notes.';
  let month = '';
  $('#session-results').innerHTML = visible.map(session => {
    const group = session.date.slice(0, 7);
    const heading = group !== month ? `<h2 class="year-heading">${escape(new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'Asia/Shanghai' }).format(new Date(`${session.date}T12:00:00+08:00`)))}</h2>` : '';
    month = group;
    const day = session.date.slice(8);
    const monthName = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'Asia/Shanghai' }).format(new Date(`${session.date}T12:00:00+08:00`));
    const open = openSessions.has(session.id);
    return `${heading}<details class="session" id="session-${escape(session.id)}" data-session-id="${escape(session.id)}"${open ? ' open' : ''}>
      <summary><time class="date-stamp" datetime="${escape(session.date)}" aria-label="${escape((session.displayDate ? 'Assigned notebook date: ' : '') + dayLabel(session.date))}"><span>${escape(monthName)}</span><strong>${escape(day)}</strong></time><div><h3 class="session-title">${escape(session.title)}</h3><p class="session-meta">${session.entryIds.length} learning ${session.entryIds.length === 1 ? 'point' : 'points'}${session.groupCount > 1 ? ` · Part ${session.groupIndex + 1} of ${session.groupCount}` : ''}${session.reviews.length ? ` · ${session.reviews.length} reviews` : ''}${session.displayDate ? ' · Notebook date' : ''}</p></div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>
      <div class="session-body"${open ? ' data-loaded="true"' : ''}>${open ? sessionBody(session) : ''}</div>
    </details>`;
  }).join('') || noResults('notes');
  if (matching.length > SESSION_BATCH_SIZE) {
    $('#session-results').insertAdjacentHTML('beforeend', `<div class="session-pagination"><p class="muted">Showing ${visible.length} of ${matching.length} notes</p>${visible.length < matching.length ? '<button class="button secondary" data-action="earlier-sessions">Show earlier notes</button>' : ''}</div>`);
  }
  if (followLink && targetId) {
    const detail = document.getElementById(`session-${targetId}`);
    if (detail) { openSessions.add(targetId); populateSession(detail); detail.open = true; detail.scrollIntoView({ block: 'start', behavior: 'instant' }); detail.querySelector(':scope > summary')?.focus({ preventScroll: true }); }
  }
}

function vocabulary() {
  const kinds = [...new Set(entries.map(entry => entry.kind))].sort();
  return heading('Vocabulary', 'Your saved words, phrases, and examples.', '<a href="#practice" class="button primary">Practice with flashcards</a>', 'vocabulary')
    + (entries.length ? `<div class="toolbar"><label class="search">${searchIcon}<input id="vocab-search" type="search" aria-label="Search vocabulary" placeholder="Search words, definitions, tags…" value="${escape(filters.vocabulary.query)}"></label>${selectControl({ id: 'kind-filter', label: 'Type', value: filters.vocabulary.kind, options: [{ value: '', label: 'All types' }, ...kinds.map(kind => ({ value: kind, label: kind.replaceAll('-', ' ') }))] })}</div><div id="vocabulary-results" aria-live="polite"></div>` : `<div class="empty-notebook"><div class="empty-symbol">${bookIcon}</div><h3>Make room for a new word.</h3><p>Words, phrases, grammar, and useful discoveries from your AI sessions will collect here, with examples and connections.</p><a class="button quiet" href="#notebook">Back to your notebook</a></div>`);
}

function renderVocabulary() {
  if (!$('#vocabulary-results')) return;
  cancelPageEntrance();
  closeControls();
  syncFilterBadge('vocabulary');
  const { query, kind } = filters.vocabulary;
  const search = query.trim().toLowerCase();
  const matching = entries.filter(entry => (!kind || entry.kind === kind) && JSON.stringify([entry.term, entry.definition, entry.tags, entry.notes, entry.examples, entry.partOfSpeech]).toLowerCase().includes(search)).toSorted((a, b) => a.term.localeCompare(b.term));
  $('#vocabulary-results').innerHTML = `<p class="muted">${matching.length} of ${entries.length} learning points</p><div class="vocab-list">${matching.map(entry => `<button class="vocab-row" data-entry="${escape(entry.id)}"><span><strong>${escape(entry.term)}</strong><small>${escape(entry.kind.replaceAll('-', ' '))}${entry.partOfSpeech ? ' · ' + escape(entry.partOfSpeech) : ''}</small></span><p>${escape(entry.definition)}</p><span class="origin">${entry.origin === 'user' ? 'From you' : 'An extra discovery'}</span></button>`).join('') || noResults('learning points')}</div>`;
}

function openEntry(id) {
  cancelPageEntrance();
  closeControls();
  closeFilters();
  const entry = entryById(id);
  if (!entry) return;
  const history = notes.filter(note => note.entryIds.includes(entry.id));
  $('#entry-content').innerHTML = `<h2 id="entry-title">${escape(entry.term)}</h2><p class="entry-meta">${escape([entry.pronunciation, entry.partOfSpeech, entry.kind.replaceAll('-', ' '), entry.origin === 'user' ? 'From you' : 'An extra discovery'].filter(Boolean).join(' · '))}</p><p class="definition preserve-lines">${escape(entry.definition)}</p>${entry.examples.length ? `<section class="entry-section"><h3>In a sentence</h3><ul>${entry.examples.map(example => `<li class="preserve-lines">${escape(example)}</li>`).join('')}</ul></section>` : ''}${entry.notes.length ? `<section class="entry-section"><h3>A closer look</h3><ul>${entry.notes.map(note => `<li class="preserve-lines">${escape(note)}</li>`).join('')}</ul></section>` : ''}${entry.relatedIds.length ? `<section class="entry-section"><h3>Make a connection</h3><div class="chips">${entry.relatedIds.map(chip).join('')}</div></section>` : ''}${entry.tags.length ? `<p class="entry-meta">${entry.tags.map(tag => '#' + escape(tag)).join(' · ')}</p>` : ''}<div class="entry-history">Collected ${escape(timestampDay(entry.createdAt))} · Updated ${escape(timestampDay(entry.updatedAt))}<br>${history.map(session => `<a href="#notebook/${escape(session.id)}" data-session-link>${escape(session.title)} · ${escape((session.displayDate ? 'Notebook date: ' : '') + dayLabel(session.date))}</a>`).join('')}</div>`;
  const dialog = $('#entry-dialog');
  const updating = dialog.open && !isDialogClosing(dialog);
  dialog.scrollTop = 0;
  $('#entry-content').scrollTop = 0;
  if (!updating) openDialog(dialog, { kind: 'entry' });
}

function closeEntry({ immediate = false } = {}) {
  closeControls();
  return closeDialog($('#entry-dialog'), { immediate });
}

function startPractice() {
  deck = shuffled(practiceMode === 'all' ? entries : dueEntries());
  deckIndex = 0; revealed = false; practiceStarted = true;
}

function shuffleRemainingCards() {
  if (ratingBusy || deckIndex + 1 >= deck.length) return;
  const remaining = shuffled(deck.slice(deckIndex), deck[deckIndex]);
  deck = [...deck.slice(0, deckIndex), ...remaining];
  revealed = false;
  render('card');
  $('[data-action="shuffle"]')?.focus({ preventScroll: true });
}

function practice() {
  if (!practiceStarted) startPractice();
  const entry = deck[deckIndex];
  const counter = entry ? `Card ${deckIndex + 1} of ${deck.length}` : `${dueEntries().length} ready to revisit`;
  const mode = selectControl({ id: 'practice-mode', label: 'Practice', value: practiceMode, options: [{ value: 'due', label: 'Due & new cards' }, { value: 'all', label: 'All cards' }] });
  const shuffle = deckIndex + 1 < deck.length ? '<button class="button secondary" data-action="shuffle" title="Shuffle remaining cards">Shuffle</button>' : '';
  const actions = `<div class="practice-actions"><button class="button quiet" data-action="export" ${progress.events.length ? '' : 'disabled'}>Export review history (${progress.events.length})</button><a class="button quiet" href="#notebook">Read your notes</a></div><p class="review-note">Ratings stay in this browser. Export your review history and give the file to an AI session in this repository to save it permanently. Review intervals are simple reminders: Again now, Hard in 1 day, Good in 3 days, Easy in 7 days.</p>`;
  return heading('Flashcards', 'Recall the meaning, then reveal the note.', '', 'practice')
    + `<div class="practice-shell"><div class="practice-top"><span>${counter}</span>${shuffle}${mode}</div>`
    + `${entry ? `<section class="flashcard" aria-live="polite"><span class="muted">${escape(entry.kind.replaceAll('-', ' '))}</span><h2 class="term">${escape(entry.term)}</h2>${entry.pronunciation ? `<p class="pronunciation">${escape(entry.pronunciation)}</p>` : ''}${revealed ? `<div class="answer"><p class="definition preserve-lines">${escape(entry.definition)}</p>${entry.examples[0] ? `<blockquote>${escape(entry.examples[0])}</blockquote>` : ''}<button class="button quiet" data-entry="${escape(entry.id)}">Read the full note</button></div>` : '<p class="muted">What does it mean? Try using it in a sentence.</p><button class="button primary" data-action="reveal" style="margin-top:24px">Reveal the note</button>'}</section>${revealed ? '<div class="ratings" aria-label="How well did you remember?"><button data-rating="again">Again<small>Revisit now</small></button><button data-rating="hard">Hard<small>1 day</small></button><button data-rating="good">Good<small>3 days</small></button><button data-rating="easy">Easy<small>7 days</small></button></div>' : ''}` : `<div class="empty-notebook"><div class="empty-symbol">${bookIcon}</div><h3>${!entries.length ? 'Your cards will grow with you.' : deck.length ? 'A little more familiar.' : 'All caught up for now.'}</h3><p>${!entries.length ? 'Save your first learning point in an AI session. Your words and phrases will become cards here automatically.' : deck.length ? `You revisited ${deck.length} learning ${deck.length === 1 ? 'point' : 'points'} in this round. Your ratings are recorded in this browser.` : 'Come back when your next cards are due, or practice all your words again.'}</p>${entries.length ? '<button class="button quiet" data-action="restart">Start another round</button>' : '<a class="button quiet" href="#notebook">Back to your notebook</a>'}</div>`}${actions}</div>`;
}

function mergeStoredProgress() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return;
  const other = JSON.parse(saved);
  if (!validateProgress(other)) throw new Error('Invalid stored review history');
  const merged = new Map(other.events.map(event => [event.id, event]));
  for (const event of progress.events) merged.set(event.id, event);
  progress.events = [...merged.values()];
}

async function rate(result) {
  const entry = deck[deckIndex];
  if (ratingBusy || !entry || !revealed || !Object.hasOwn(intervals, result)) return;
  ratingBusy = true;
  document.querySelectorAll('[data-rating], [data-action="shuffle"]').forEach(button => { button.disabled = true; });
  progress.events.push({ id: crypto.randomUUID(), entryId: entry.id, result, reviewedAt: new Date().toISOString() });
  if (storageAvailable) {
    try {
      const persist = () => { mergeStoredProgress(); localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); };
      if (navigator.locks) await navigator.locks.request('en-bot-review-write', persist);
      else persist();
    }
    catch { storageAvailable = false; notify('Your review is recorded in this tab, but browser storage is unavailable. Export your history before closing the page.'); }
  }
  deckIndex++; revealed = false; ratingBusy = false; updateCounters(); render('card');
  celebrateReview(result);
  const next = document.querySelector('[data-action="reveal"]') || document.querySelector('[data-action="restart"]');
  next?.focus();
}

function exportReviews() {
  const blob = new Blob([JSON.stringify(makeExport(progress.events), null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `en-bot-reviews-${new Date().toISOString().slice(0,10)}.json`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.addEventListener('click', event => {
  const summary = event.target.closest('.session > summary');
  if (summary && summary.parentElement.open && matchMedia('(max-width: 960px)').matches) {
    const detail = summary.parentElement;
    const stickyTop = parseFloat(getComputedStyle(summary).top) || 0;
    if (detail.getBoundingClientRect().top < stickyTop - 1) {
      // Keep the collapsed row in sight instead of landing in a distant
      // part of the list when a long lesson's height disappears.
      event.preventDefault();
      detail.open = false; openSessions.delete(detail.dataset.sessionId);
      const rowTop = window.scrollY + detail.getBoundingClientRect().top;
      window.scrollTo({ top: Math.max(0, rowTop - stickyTop - 12), behavior: 'instant' });
    }
  }
  const navigation = event.target.closest('nav [data-view]');
  if (navigation && matchMedia('(max-width: 960px)').matches && navigation.dataset.view === currentView()) {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const entry = event.target.closest('[data-entry]');
  if (entry) { openEntry(entry.dataset.entry); return; }
  if (event.target.closest('[data-session-link]')) { closeEntry({ immediate: true }); filters.notebook = { query: '', date: '' }; visibleSessionCount = SESSION_BATCH_SIZE; render(); return; }
  const rating = event.target.closest('[data-rating]');
  if (rating) { rate(rating.dataset.rating); return; }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'retry') refresh(true);
  if (action === 'reveal') { revealed = true; render('reveal'); $('.ratings button')?.focus(); }
  if (action === 'restart') { startPractice(); render('card'); }
  if (action === 'shuffle') shuffleRemainingCards();
  if (action === 'export') exportReviews();
  if (action === 'earlier-sessions') {
    const previousCount = $('#session-results').querySelectorAll('.session').length;
    visibleSessionCount += SESSION_BATCH_SIZE;
    renderSessions();
    $('#session-results').querySelectorAll('.session > summary')[previousCount]?.focus();
  }
  if (action === 'clear') { filters[currentView()] = currentView() === 'notebook' ? { query: '', date: '' } : { query: '', kind: '' }; visibleSessionCount = SESSION_BATCH_SIZE; render(); }
});
document.addEventListener('toggle', event => {
  const detail = event.target;
  if (!(detail instanceof HTMLDetailsElement) || !detail.isConnected || !detail.matches('.session[data-session-id]')) return;
  if (detail.open) {
    openSessions.add(detail.dataset.sessionId); populateSession(detail);
    if (!document.querySelector('.page-draw-layer')) animateIn(detail.querySelector('.session-body'), 'reveal');
  }
  else openSessions.delete(detail.dataset.sessionId);
}, true);
document.addEventListener('input', event => {
  if (event.target.id === 'session-search') { filters.notebook.query = event.target.value; visibleSessionCount = SESSION_BATCH_SIZE; renderSessions(); }
  if (event.target.id === 'vocab-search') { filters.vocabulary.query = event.target.value; renderVocabulary(); }
});
document.addEventListener('notebook-control-change', event => {
  const { id, value } = event.detail;
  if (id === 'session-date') { filters.notebook.date = value; visibleSessionCount = SESSION_BATCH_SIZE; renderSessions(); }
  if (id === 'kind-filter') { filters.vocabulary.kind = value; renderVocabulary(); }
  if (id === 'practice-mode') {
    practiceMode = value; startPractice(); render('card');
    $('#practice-mode')?.focus({ preventScroll: true });
  }
});
$('#close-entry').addEventListener('click', () => closeEntry());
$('#entry-dialog').addEventListener('cancel', event => { event.preventDefault(); closeEntry(); });
$('#entry-dialog').addEventListener('click', event => { if (event.target === $('#entry-dialog')) { const bounds = event.target.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeEntry(); } });
$('#refresh').addEventListener('click', () => refresh(true));
window.addEventListener('hashchange', () => {
  closeEntry({ immediate: true });
  if (location.hash.startsWith('#notebook/')) {
    // Following a note link must reveal its destination even after a search.
    filters.notebook = { query: '', date: '' }; visibleSessionCount = SESSION_BATCH_SIZE;
  }
  render('card');
});
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !storageAvailable) return;
  try { mergeStoredProgress(); updateCounters(); }
  catch { storageAvailable = false; notify('Stored reviews could not be read. Export this tab’s review history before closing it.'); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
initControls();
initFilters({
  getState: view => view === 'practice' ? { mode: practiceMode } : { ...filters[view], kinds: [...new Set(entries.map(entry => entry.kind))].sort() },
  onApply: applyMobileFilters
});
initMotion();
playPageEntrance({ shell: true });
render();
refresh();
