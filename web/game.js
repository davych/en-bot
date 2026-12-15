import { readingText } from './reading.js';
import { shuffled } from './shuffle.js';

const stopsPerJourney = 5;
const seenKey = 'en-bot:game:seen:v1';
const playableKinds = new Set(['word', 'phrase', 'phrasal-verb', 'idiom']);
const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5 5 .9 7-5.9-3.3-6 3.3 1-7-5-5 7-1Z"/></svg>';
const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 6"/></svg>';
const bulb = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8ZM10 21h4"/></svg>';
const shuffleIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 3-3 5-3h2m-3-3 3 3-3 3"/></svg>';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';

// Like the flashcard deck, the current journey survives switching notebook sections.
let journey;
let seen;

function loadSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(seenKey));
    if (Array.isArray(saved)) return new Set(saved);
  } catch {
    // Private browsing or unreadable storage can still use a fresh in-memory cycle.
  }
  return new Set();
}

function rememberStop(id) {
  if (seen.has(id)) return;
  seen.add(id);
  try {
    localStorage.setItem(seenKey, JSON.stringify([...seen]));
  } catch {
    // Keep rotating through the catalog for the lifetime of this tab.
  }
}

function selectEntries(catalog, { reviews, recentIds = [], count = stopsPerJourney }) {
  const available = catalog.filter(entry => !seen.has(entry.id));
  if (!available.length) {
    const lastId = [...seen].at(-1);
    seen.clear();
    return shuffled(catalog, catalog.find(entry => entry.id === lastId)).slice(0, count);
  }
  const pool = shuffled(available);
  const selected = pool.slice(0, count);
  if (!reviews) return selected;

  // Reserve at most one spot for a difficult or newly collected expression.
  const focus = pool.find(entry => ['again', 'hard'].includes(reviews.get(entry.id)?.result))
    ?? pool.find(entry => !reviews.has(entry.id) && recentIds.includes(entry.id));
  if (focus && !selected.includes(focus)) selected[Math.floor(Math.random() * selected.length)] = focus;
  return selected;
}

function makeClues(entry) {
  // An inflected or separated verb makes a misleading gap. Keep that example for the reveal.
  const literal = entry.term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
  const pattern = new RegExp('(?<![\\p{L}\\p{N}])' + literal + '(?![\\p{L}\\p{N}])', 'giu');
  const mask = text => text.replace(pattern, '_____');
  const match = entry.examples.find(text => mask(text) !== text);
  return { clue: mask(entry.definition), gap: match && mask(match), example: match || entry.examples[0] };
}

function makeStop(entry, extras) {
  const words = entry.term.trim().split(/\s+/);
  const spelling = words.length === 1;
  const pieces = spelling ? [...words[0]] : words;
  const decoyCount = spelling ? 0 : Math.max(0, 5 - words.length);
  const decoys = decoyCount ? shuffled(extras.filter(word => !words.includes(word))).slice(0, decoyCount) : [];
  const tiles = shuffled([...pieces, ...decoys]);
  if (pieces.every((piece, i) => piece === tiles[i])) {
    const different = tiles.findIndex(tile => tile !== tiles[0]);
    if (different > 0) [tiles[0], tiles[different]] = [tiles[different], tiles[0]];
  }
  return { entry, pieces, tiles, spelling, used: [], perfect: true, ...makeClues(entry) };
}

function startJourney(catalog, selected, { completed = [], retry = false } = {}) {
  const extras = [...new Set(catalog.flatMap(entry => entry.term.split(/\s+/)).filter(word => /^[a-z]+$/.test(word)))];
  const upcoming = selected.map(entry => makeStop(entry, extras));
  journey = { stops: [...completed, ...upcoming], index: completed.length, retry };
}

const solved = stop => stop.used.length === stop.pieces.length;
const earnedStar = stop => solved(stop) && stop.perfect;

function updateRoute(root) {
  const { stops } = journey;
  const progress = root.querySelector('.express-route');
  const completed = stops.filter(solved).length;
  const stars = stops.filter(earnedStar).length;
  progress.setAttribute('aria-label', `${completed} of ${stops.length} stops complete, ${stars} ${stars === 1 ? 'star' : 'stars'}`);
  progress.innerHTML = stops.map((stop, index) => {
    if (earnedStar(stop)) return `<span class="earned">${star}</span>`;
    if (solved(stop)) return `<span class="complete">${check}</span>`;
    return `<span class="${index === journey.index ? 'current' : ''}">${star}</span>`;
  }).join('');
}

function puzzle(stop, escape, total) {
  const pieces = stop.pieces.map((piece, i) => {
    const placed = i < stop.used.length;
    return `<span class="express-slot" style="--length:${piece.length}">${placed ? escape(piece) : ''}</span>`;
  }).join('');
  const tiles = stop.tiles.map((tile, i) =>
    `<button class="express-tile" data-tile="${i}" ${stop.used.includes(i) ? 'disabled' : ''}>${escape(tile)}</button>`
  ).join('');
  const canShuffle = !journey.retry && seen.size < total;
  return `<div class="express-puzzle ${stop.spelling ? 'spelling' : ''}">
    <div class="express-meta">
      <span>Stop ${journey.index + 1} of ${journey.stops.length} · ${escape(stop.entry.kind.replaceAll('-', ' '))}
        <small>${journey.retry ? 'Retry' : `${seen.size} of ${total} seen`}</small>
      </span>
      ${canShuffle ? `<button class="button quiet" data-play="shuffle" title="Skip this stop and shuffle the remaining stops">${shuffleIcon} Shuffle</button>` : ''}
      <button class="button quiet" data-play="hint" title="Place the next tile">${bulb} Hint</button>
    </div>
    <div class="express-clue" tabindex="-1">${readingText(stop.clue)}</div>
    ${stop.gap ? `<div class="express-example">${readingText(stop.gap)}</div>` : ''}
    <div class="express-answer" aria-hidden="true">${pieces}</div>
    <p class="express-instruction" role="status" aria-atomic="true"><span class="sr-only"></span><span></span></p>
    <div class="express-bank">${tiles}</div>
    <p class="express-rule">Solve without hints or mistakes to earn a star.</p>
  </div>`;
}

function arrival(stop, escape) {
  const { entry } = stop;
  const last = journey.index === journey.stops.length - 1;
  return `<div class="express-arrival">
    <p class="express-stamp ${stop.perfect ? 'earned' : ''}">${stop.perfect ? star + ' Perfect stop' : check + ' Stop complete'}</p>
    <h2 tabindex="-1">${escape(entry.term)}</h2>
    ${entry.pronunciation ? `<p class="muted">${escape(entry.pronunciation)}</p>` : ''}
    <div class="express-definition">${readingText(entry.definition)}</div>
    <div class="express-example">${readingText(stop.example)}</div>
    <div class="express-actions">
      <button class="button quiet" data-entry="${escape(entry.id)}">Full note</button>
      <button class="button primary" data-play="next">${last ? 'See results' : 'Next stop'} ${arrow}</button>
    </div>
  </div>`;
}

function results(escape) {
  const { stops } = journey;
  const count = stops.filter(earnedStar).length;
  const missed = stops.length - count;
  return `<div class="express-arrival">
    <p class="express-stamp earned">${star} ${count} of ${stops.length} stars</p>
    <h2 tabindex="-1">${missed ? 'Journey complete' : 'A perfect journey'}</h2>
    <div class="express-recap">${stops.map(({ entry, perfect }) => `
      <button data-entry="${escape(entry.id)}">
        <span class="${perfect ? 'earned' : ''}">${perfect ? star : check}<span class="sr-only">${perfect ? 'Perfect' : 'For review'}</span></span>
        <strong>${escape(entry.term)}</strong><span>${escape(entry.definition)}</span>${arrow}
      </button>`).join('')}
    </div>
    <div class="express-actions">
      ${missed ? `<button class="button secondary" data-play="retry">Retry ${missed} ${missed === 1 ? 'stop' : 'stops'}</button>` : ''}
      <button class="button primary" data-play="new">New journey ${arrow}</button>
    </div>
  </div>`;
}

function updateInstruction(board, stop, feedback = '') {
  const placed = stop.used.length;
  const status = board.querySelector('.express-instruction');
  const unit = stop.spelling ? 'letters' : 'words';
  const answer = stop.pieces.slice(0, placed).join(stop.spelling ? '' : ' ');
  const count = `${placed} of ${stop.pieces.length} ${unit} placed.`;
  const instruction = feedback || (placed ? '' : `Tap the ${unit} in order.`);
  status.firstElementChild.textContent = [answer, instruction && count].filter(Boolean).join('. ') + ' ';
  status.lastElementChild.textContent = instruction || count;
}

function placeTile(board, stop, button, hint) {
  const index = Number(button.dataset.tile);
  const next = stop.used.length;
  board.querySelector('.incorrect')?.classList.remove('incorrect');
  if (stop.tiles[index] !== stop.pieces[next]) {
    stop.perfect = false;
    button.classList.add('incorrect');
    return `Try a different ${stop.spelling ? 'letter' : 'word'}.`;
  }
  if (hint) stop.perfect = false;
  stop.used.push(index);
  button.disabled = true;
  const slot = board.querySelectorAll('.express-slot')[next];
  slot.textContent = stop.tiles[index];
  slot.classList.add('placed');
  return hint ? 'Hint used. Keep going.' : '';
}

export function mountGame(root, { entries, reviews, recentIds, escape }) {
  const catalog = entries.filter(entry => playableKinds.has(entry.kind) && entry.term.trim().length > 1);
  if (!catalog.length) {
    journey = null;
    root.innerHTML = '<div class="empty-notebook"><h1 id="express-title">Night Express</h1><h3>No stops yet.</h3><p>Save a word or phrase in your notebook to start a journey.</p><a class="button quiet" href="#notebook">Back to your notebook</a></div>';
    return;
  }
  const playableIds = new Set(catalog.map(entry => entry.id));
  seen ??= loadSeen();
  for (const id of seen) {
    if (!playableIds.has(id)) seen.delete(id);
  }
  if (!journey || journey.stops.some(stop => !playableIds.has(stop.entry.id))) {
    startJourney(catalog, selectEntries(catalog, { reviews, recentIds }));
  }
  root.classList.add('express-stage');
  root.innerHTML = `<div class="express-scene" aria-hidden="true">
      <div class="express-valley"><div class="express-track"><img src="./web/night-train.svg" alt=""></div></div>
    </div>
    <header class="express-heading">
      <h1 id="express-title">Night Express</h1>
      <div class="express-route" role="img" title="Solve a stop without hints or mistakes to earn a star."></div>
      <button class="express-camera" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11H2V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg><span></span></button>
      <button class="express-expand" aria-label="Hide navigation" title="Hide navigation" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/><path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/></svg>
      </button>
    </header>
    <div class="express-orbit"></div>
    <div class="express-deck"><div class="express-board"></div></div>`;
  const board = root.querySelector('.express-board');
  const expand = root.querySelector('.express-expand');
  const track = root.querySelector('.express-track');
  let scene, progress, disposed = false;

  function toggleNavigation() {
    const expanded = root.classList.toggle('expanded');
    expand.title = expanded ? 'Show navigation' : 'Hide navigation';
    expand.setAttribute('aria-label', expand.title);
    expand.setAttribute('aria-pressed', String(expanded));
  }
  expand.addEventListener('click', toggleNavigation);
  function exitFocus(event) {
    if (event.key === 'Escape' && root.classList.contains('expanded') && !document.querySelector('dialog[open]')) toggleNavigation();
  }
  document.addEventListener('keydown', exitFocus);

  function moveTrain(stop) {
    const fraction = stop ? stop.used.length / stop.pieces.length : 0;
    progress = (journey.index + fraction) / journey.stops.length;
    track.classList.toggle('departed', progress > 0);
    track.style.setProperty('--distance', progress);
    scene?.travel(progress, journey.stops.length, Boolean(stop && earnedStar(stop)));
  }

  function draw(moveFocus = false) {
    const stop = journey.stops[journey.index];
    updateRoute(root);
    moveTrain(stop);
    if (!stop) board.innerHTML = results(escape);
    else if (solved(stop)) board.innerHTML = arrival(stop, escape);
    else {
      if (!journey.retry) rememberStop(stop.entry.id);
      board.innerHTML = puzzle(stop, escape, catalog.length);
      updateInstruction(board, stop);
    }
    board.scrollTop = 0;
    if (moveFocus) {
      const prompt = board.querySelector('[tabindex="-1"]');
      prompt.focus({ preventScroll: true });
    }
  }

  board.addEventListener('click', event => {
    const button = event.target.closest('[data-play], [data-tile]');
    if (!button || button.disabled) return;
    const action = button.dataset.play;
    const stop = journey.stops[journey.index];
    if (action === 'new') startJourney(catalog, selectEntries(catalog, { reviews }));
    else if (action === 'shuffle') {
      const completed = journey.stops.slice(0, journey.index);
      const selected = selectEntries(catalog, { count: stopsPerJourney - completed.length });
      startJourney(catalog, selected, { completed });
    } else if (action === 'retry') {
      const missed = journey.stops.filter(item => !item.perfect).map(item => item.entry);
      startJourney(catalog, missed, { retry: true });
    } else if (action === 'next') journey.index++;
    else {
      const hint = action === 'hint';
      let tile = button;
      if (hint) {
        const next = stop.pieces[stop.used.length];
        const index = stop.tiles.findIndex((piece, i) => piece === next && !stop.used.includes(i));
        tile = board.querySelector(`[data-tile="${index}"]`);
      }
      const feedback = placeTile(board, stop, tile, hint);
      if (!solved(stop)) {
        moveTrain(stop);
        updateInstruction(board, stop, feedback);
        if (event.detail === 0 && button.disabled) board.querySelector('[data-tile]:enabled')?.focus();
        return;
      }
    }
    draw(true);
  });
  draw();
  import('./express/scene.js').then(({ openScene }) => {
    if (!disposed) scene = openScene(root, progress, journey.stops.length);
  }).catch(error => console.warn('Using the illustrated Night Express scene.', error));
  return () => {
    disposed = true;
    document.removeEventListener('keydown', exitFocus);
    scene?.dispose();
  };
}
