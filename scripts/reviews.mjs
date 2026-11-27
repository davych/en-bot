import { createHash } from 'node:crypto';
import { validTimestamp, validateData, withSessionNotes } from './lib.mjs';

const assert = (condition, message) => { if (!condition) throw new Error(message); };
const shanghaiDate = timestamp => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp));

export function mergeReviewExport(entriesDocument, sessionsDocument, source) {
  validateData(entriesDocument, sessionsDocument);
  assert(source && typeof source === 'object' && !Array.isArray(source), 'Review export must be an object.');
  assert(Object.keys(source).every(key => ['schemaVersion', 'source', 'exportedAt', 'events'].includes(key)), 'Review export contains an unknown field.');
  assert(source.schemaVersion === 1 && source.source === 'en-bot-browser', 'Unsupported review export. Expected schemaVersion: 1 and source: en-bot-browser.');
  assert(validTimestamp(source.exportedAt), 'exportedAt must be an ISO timestamp with a timezone.');
  assert(Array.isArray(source.events), 'Review events must be an array.');
  const knownEntries = new Set(entriesDocument.entries.map(entry => entry.id));
  const existingEvents = new Map(sessionsDocument.sessions.flatMap(session => (session.reviews ?? []).filter(review => review.eventId).map(review => [review.eventId, review])));
  const seen = new Map();
  const grouped = new Map();
  for (const event of source.events) {
    assert(event && typeof event === 'object' && !Array.isArray(event), 'Every review event must be an object.');
    assert(Object.keys(event).every(key => ['id', 'entryId', 'result', 'reviewedAt'].includes(key)), 'Review event contains an unknown field.');
    assert(typeof event.id === 'string' && /^[a-zA-Z0-9-]{8,100}$/.test(event.id), 'Review event ID must be a stable identifier (8–100 letters, digits, or hyphens).');
    assert(knownEntries.has(event.entryId), `Review event ${event.id} references missing entry ${event.entryId}.`);
    assert(['again', 'hard', 'good', 'easy'].includes(event.result), `Review event ${event.id} has an invalid result.`);
    assert(validTimestamp(event.reviewedAt), `Review event ${event.id} has an invalid reviewedAt timestamp.`);
    const fingerprint = JSON.stringify([event.entryId, event.result, event.reviewedAt]);
    assert(!seen.has(event.id) || seen.get(event.id) === fingerprint, `Review event ${event.id} appears with conflicting values.`);
    const existing = existingEvents.get(event.id);
    assert(!existing || (existing.entryId === event.entryId && existing.result === event.result && (!existing.reviewedAt || existing.reviewedAt === event.reviewedAt)), `Review event ${event.id} conflicts with a previously imported event.`);
    if (existingEvents.has(event.id) || seen.has(event.id)) continue;
    seen.set(event.id, fingerprint);
    const date = shanghaiDate(event.reviewedAt);
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date).push(event);
  }
  const entries = structuredClone(entriesDocument);
  const sessions = structuredClone(sessionsDocument);
  let imported = 0;
  for (const [date, events] of [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    events.sort((a, b) => Date.parse(a.reviewedAt) - Date.parse(b.reviewedAt) || a.id.localeCompare(b.id));
    const hash = createHash('sha256').update(events.map(event => event.id).sort().join('\n')).digest('hex').slice(0, 12);
    sessions.sessions.push(withSessionNotes({
      id: `browser-review-${date}-${hash}`,
      date,
      title: 'Flashcard practice',
      summary: `Imported ${events.length} self-rated flashcard review${events.length === 1 ? '' : 's'} from the browser.`,
      entryIds: [...new Set(events.map(event => event.entryId))],
      exchanges: [],
      reviews: events.map(event => ({ entryId: event.entryId, result: event.result, note: 'Self-rated during browser flashcard practice.', eventId: event.id, reviewedAt: event.reviewedAt }))
    }));
    imported += events.length;
  }
  validateData(entries, sessions);
  return { entries, sessions, imported };
}
