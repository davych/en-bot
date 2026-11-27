import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const KINDS = ['word', 'phrase', 'idiom', 'phrasal-verb', 'grammar', 'usage'];
export const RESULTS = ['again', 'hard', 'good', 'easy'];
export const MAX_NOTE_ENTRIES = 5;
const own = (object, key) => Object.hasOwn(object, key);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const object = (value, path) => assert(value && typeof value === 'object' && !Array.isArray(value), `${path} must be an object.`);
const string = (value, path) => assert(typeof value === 'string' && value.trim().length > 0, `${path} must be a nonempty string.`);
const array = (value, path) => assert(Array.isArray(value), `${path} must be an array.`);
const enumeration = (value, allowed, path) => assert(allowed.includes(value), `${path} must be one of: ${allowed.join(', ')}.`);
const id = (value, path) => assert(typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), `${path} must be a lowercase slug.`);
const strings = (value, path) => { array(value, path); value.forEach((item, index) => string(item, `${path}[${index}]`)); };
const unique = (value, path) => assert(new Set(value).size === value.length, `${path} contains duplicates.`);
const knownKeys = (value, allowed, path) => assert(Object.keys(value).every(key => allowed.includes(key)), `${path} contains an unknown field. Allowed: ${allowed.join(', ')}.`);

export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function validTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  return validDate(value.slice(0, 10)) && !Number.isNaN(Date.parse(value)) && Number(value.slice(11, 13)) < 24 && Number(value.slice(14, 16)) < 60 && Number(value.slice(17, 19)) < 60;
}

export function normalizeTerm(term) {
  return term.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
}

export function entryKey(entry) { return `${entry.kind}:${normalizeTerm(entry.term)}`; }

export function validateEntry(entry, path = 'entry') {
  object(entry, path);
  knownKeys(entry, ['id', 'term', 'kind', 'pronunciation', 'partOfSpeech', 'definition', 'examples', 'notes', 'tags', 'origin', 'relatedIds', 'createdAt', 'updatedAt'], path);
  id(entry.id, `${path}.id`);
  string(entry.term, `${path}.term`);
  enumeration(entry.kind, KINDS, `${path}.kind`);
  for (const field of ['pronunciation', 'partOfSpeech']) if (own(entry, field)) string(entry[field], `${path}.${field}`);
  string(entry.definition, `${path}.definition`);
  for (const field of ['examples', 'notes', 'tags', 'relatedIds']) { strings(entry[field], `${path}.${field}`); unique(entry[field], `${path}.${field}`); }
  assert(entry.examples.length > 0, `${path}.examples must include at least one example.`);
  entry.relatedIds.forEach((ref, index) => id(ref, `${path}.relatedIds[${index}]`));
  assert(!entry.relatedIds.includes(entry.id), `${path} cannot relate to itself.`);
  enumeration(entry.origin, ['user', 'assistant'], `${path}.origin`);
  assert(validTimestamp(entry.createdAt), `${path}.createdAt must be an ISO timestamp with a timezone.`);
  assert(validTimestamp(entry.updatedAt), `${path}.updatedAt must be an ISO timestamp with a timezone.`);
  assert(Date.parse(entry.updatedAt) >= Date.parse(entry.createdAt), `${path}.updatedAt cannot precede createdAt.`);
  return entry;
}

export function validateSession(session, path = 'session') {
  object(session, path);
  knownKeys(session, ['id', 'date', 'title', 'summary', 'entryIds', 'exchanges', 'reviews', 'notes'], path);
  id(session.id, `${path}.id`);
  assert(validDate(session.date), `${path}.date must be a real date in YYYY-MM-DD format.`);
  string(session.title, `${path}.title`);
  string(session.summary, `${path}.summary`);
  strings(session.entryIds, `${path}.entryIds`);
  unique(session.entryIds, `${path}.entryIds`);
  session.entryIds.forEach((ref, index) => id(ref, `${path}.entryIds[${index}]`));
  if (own(session, 'notes')) {
    array(session.notes, `${path}.notes`);
    assert(session.notes.length > 0, `${path}.notes must contain at least one note.`);
    session.notes.forEach((note, index) => {
      const p = `${path}.notes[${index}]`;
      object(note, p); knownKeys(note, ['id', 'title', 'entryIds', 'displayDate'], p);
      id(note.id, `${p}.id`); string(note.title, `${p}.title`);
      if (own(note, 'displayDate')) assert(validDate(note.displayDate), `${p}.displayDate must be a real date in YYYY-MM-DD format.`);
      strings(note.entryIds, `${p}.entryIds`); unique(note.entryIds, `${p}.entryIds`);
      assert(note.entryIds.length > 0 && note.entryIds.length <= MAX_NOTE_ENTRIES, `${p}.entryIds must contain 1 to ${MAX_NOTE_ENTRIES} entries.`);
      note.entryIds.forEach((ref, entryIndex) => {
        id(ref, `${p}.entryIds[${entryIndex}]`);
        assert(session.entryIds.includes(ref), `${p}.entryIds references an entry outside this session: ${ref}.`);
      });
    });
    unique(session.notes.map(note => note.id), `${path} note IDs`);
    const groupedIds = session.notes.flatMap(note => note.entryIds);
    unique(groupedIds, `${path} grouped entry IDs`);
    assert(groupedIds.length === session.entryIds.length, `${path}.notes must include every session entry exactly once.`);
  }
  array(session.exchanges, `${path}.exchanges`);
  session.exchanges.forEach((exchange, index) => {
    const p = `${path}.exchanges[${index}]`;
    object(exchange, p); knownKeys(exchange, ['role', 'text'], p);
    enumeration(exchange.role, ['user', 'assistant'], `${p}.role`);
    string(exchange.text, `${p}.text`);
  });
  if (own(session, 'reviews')) {
    array(session.reviews, `${path}.reviews`);
    session.reviews.forEach((review, index) => {
      const p = `${path}.reviews[${index}]`;
      object(review, p); knownKeys(review, ['entryId', 'result', 'note', 'eventId', 'reviewedAt'], p);
      id(review.entryId, `${p}.entryId`);
      enumeration(review.result, RESULTS, `${p}.result`);
      string(review.note, `${p}.note`);
      if (own(review, 'eventId')) string(review.eventId, `${p}.eventId`);
      if (own(review, 'reviewedAt')) assert(validTimestamp(review.reviewedAt), `${p}.reviewedAt must be an ISO timestamp with a timezone.`);
      assert(session.entryIds.includes(review.entryId), `${p}.entryId must also be in the session entryIds.`);
    });
  }
  return session;
}

// Reading groups do not create extra study sessions or change the source exchange.
export function withSessionNotes(session) {
  validateSession(session);
  if (session.notes || session.entryIds.length <= MAX_NOTE_ENTRIES) return session;
  const notes = [];
  for (let index = 0; index < session.entryIds.length; index += MAX_NOTE_ENTRIES) {
    const number = notes.length + 1;
    notes.push({ id: `${session.id}-note-${number}`, title: `${session.title} · ${number}`, entryIds: session.entryIds.slice(index, index + MAX_NOTE_ENTRIES) });
  }
  return { ...session, notes };
}

export function validateData(entriesDocument, sessionsDocument) {
  object(entriesDocument, 'entries document'); object(sessionsDocument, 'sessions document');
  knownKeys(entriesDocument, ['schemaVersion', 'entries'], 'entries document');
  knownKeys(sessionsDocument, ['schemaVersion', 'sessions'], 'sessions document');
  assert(entriesDocument.schemaVersion === 1 && sessionsDocument.schemaVersion === 1, 'Both documents must have schemaVersion: 1.');
  array(entriesDocument.entries, 'entries'); array(sessionsDocument.sessions, 'sessions');
  entriesDocument.entries.forEach((entry, index) => validateEntry(entry, `entries[${index}]`));
  sessionsDocument.sessions.forEach((session, index) => validateSession(session, `sessions[${index}]`));
  unique(entriesDocument.entries.map(entry => entry.id), 'Entry IDs');
  unique(entriesDocument.entries.map(entryKey), 'Normalized term + kind pairs');
  unique(sessionsDocument.sessions.map(session => session.id), 'Session IDs');
  unique(sessionsDocument.sessions.flatMap(session => [session.id, ...(session.notes ?? []).map(note => note.id)]), 'Session and note IDs');
  unique(sessionsDocument.sessions.flatMap(session => (session.reviews ?? []).filter(review => review.eventId).map(review => review.eventId)), 'Review event IDs');
  const ids = new Set(entriesDocument.entries.map(entry => entry.id));
  for (const entry of entriesDocument.entries) for (const ref of entry.relatedIds) assert(ids.has(ref), `Entry ${entry.id} references missing related entry ${ref}.`);
  const mentioned = new Set();
  for (const session of sessionsDocument.sessions) for (const ref of session.entryIds) { assert(ids.has(ref), `Session ${session.id} references missing entry ${ref}.`); mentioned.add(ref); }
  for (const entry of entriesDocument.entries) assert(mentioned.has(entry.id), `Entry ${entry.id} has no session history. Include it in a session entryIds.`);
  return { entries: entriesDocument.entries.length, sessions: sessionsDocument.sessions.length };
}

export async function readData(root = ROOT) {
  const [entries, sessions] = await Promise.all(['entries', 'sessions'].map(async name => JSON.parse(await readFile(resolve(root, 'data', `${name}.json`), 'utf8'))));
  validateData(entries, sessions);
  return { entries, sessions };
}

const mergeStrings = (left, right) => [...new Set([...left, ...right])];

export function mergeDraft(entriesDocument, sessionsDocument, draft) {
  validateData(entriesDocument, sessionsDocument);
  object(draft, 'draft'); knownKeys(draft, ['entries', 'session'], 'draft');
  array(draft.entries, 'draft.entries');
  draft.entries.forEach((entry, index) => validateEntry(entry, `draft.entries[${index}]`));
  validateSession(draft.session, 'draft.session');
  unique(draft.entries.map(entry => entry.id), 'Draft entry IDs');
  assert(!sessionsDocument.sessions.some(session => session.id === draft.session.id), `Session ${draft.session.id} already exists. Sessions are append-only; choose a new session ID.`);
  const entries = structuredClone(entriesDocument);
  const sessions = structuredClone(sessionsDocument);
  const byKey = new Map(entries.entries.map(entry => [entryKey(entry), entry]));
  const byId = new Map(entries.entries.map(entry => [entry.id, entry]));
  const aliases = new Map();
  for (const incoming of draft.entries) {
    const existingId = byId.get(incoming.id);
    assert(!existingId || entryKey(existingId) === entryKey(incoming), `Entry ID ${incoming.id} belongs to a different term or kind.`);
    const existing = byKey.get(entryKey(incoming));
    aliases.set(incoming.id, existing ? existing.id : incoming.id);
    if (!existing) { const copy = structuredClone(incoming); entries.entries.push(copy); byKey.set(entryKey(copy), copy); byId.set(copy.id, copy); }
  }
  // Resolve all aliases first, including relationships to entries later in the draft.
  const canonical = ref => aliases.get(ref) ?? ref;
  for (const incoming of draft.entries) {
    const target = byKey.get(entryKey(incoming));
    target.examples = mergeStrings(target.examples, incoming.examples);
    target.notes = mergeStrings(target.notes, incoming.notes);
    if (target.definition !== incoming.definition && !target.notes.includes(incoming.definition)) target.notes.push(incoming.definition);
    for (const field of ['pronunciation', 'partOfSpeech']) {
      if (incoming[field] && !target[field]) target[field] = incoming[field];
      else if (incoming[field] && incoming[field] !== target[field]) target.notes = mergeStrings(target.notes, [`${field === 'partOfSpeech' ? 'Part of speech' : 'Pronunciation'}: ${incoming[field]}`]);
    }
    target.tags = mergeStrings(target.tags, incoming.tags);
    target.relatedIds = mergeStrings(target.relatedIds.map(canonical), incoming.relatedIds.map(canonical)).filter(ref => ref !== target.id);
    // Original attribution and first appearance stay stable; history stores new contributions.
    if (Date.parse(incoming.updatedAt) > Date.parse(target.updatedAt)) target.updatedAt = incoming.updatedAt;
  }
  const session = structuredClone(draft.session);
  session.entryIds = [...new Set(session.entryIds.map(canonical))];
  if (session.notes) {
    const grouped = new Set();
    session.notes = session.notes.map(note => ({ ...note, entryIds: note.entryIds.map(canonical).filter(ref => {
      if (grouped.has(ref)) return false;
      grouped.add(ref); return true;
    }) })).filter(note => note.entryIds.length);
  }
  if (session.reviews) session.reviews = session.reviews.map(review => ({ ...review, entryId: canonical(review.entryId) }));
  for (const incoming of draft.entries) assert(session.entryIds.includes(canonical(incoming.id)), `Draft entry ${incoming.id} must be listed in the draft session entryIds.`);
  sessions.sessions.push(withSessionNotes(session));
  validateData(entries, sessions);
  return { entries, sessions, aliases: Object.fromEntries(aliases) };
}
