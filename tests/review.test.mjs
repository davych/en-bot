import test from 'node:test';
import assert from 'node:assert/strict';
import { isDue, latestReviews, makeExport, validateProgress } from '../web/review.js';

test('review schedule uses the latest actual result across repository and browser', () => {
  const sessions = [{ date: '2026-11-27', reviews: [{ entryId: 'word', result: 'easy', reviewedAt: '2026-11-27T10:00:00Z' }] }];
  const events = [{ id: 'event-1', entryId: 'word', result: 'hard', reviewedAt: '2026-11-28T10:00:00Z' }];
  const latest = latestReviews(sessions, events);
  assert.equal(latest.get('word').result, 'hard');
  assert.equal(isDue('new-word', latest, Date.parse('2026-11-28T10:00:00Z')), true);
  assert.equal(isDue('word', latest, Date.parse('2026-11-29T09:59:59Z')), false);
  assert.equal(isDue('word', latest, Date.parse('2026-11-29T10:00:00Z')), true);
});

test('again is due immediately and manual reviews use their Shanghai session date', () => {
  const latest = latestReviews([{ date: '2026-11-27', reviews: [{ entryId: 'again-word', result: 'again' }] }], []);
  assert.equal(isDue('again-word', latest, Date.parse('2026-11-27T04:00:00Z')), true);
});

test('unreadable storage and duplicate event IDs are rejected without inventing progress', () => {
  const event = { id: 'event-1', entryId: 'word', result: 'good', reviewedAt: '2026-11-27T10:00:00Z' };
  assert.equal(validateProgress({ version: 1, events: [event] }), true);
  assert.equal(validateProgress({ version: 1, events: [event, event] }), false);
  assert.equal(validateProgress({ version: 1, events: [{ ...event, result: 'unknown' }] }), false);
  assert.equal(validateProgress({ version: 1, events: [{ ...event, reviewedAt: 'yesterday' }] }), false);
});

test('export preserves event IDs and results for idempotent repository import', () => {
  const events = [{ id: 'event-1', entryId: 'word', result: 'good', reviewedAt: '2026-11-27T10:00:00Z' }];
  const exported = makeExport(events, new Date('2026-11-28T00:00:00Z'));
  assert.equal(exported.schemaVersion, 1);
  assert.equal(exported.source, 'en-bot-browser');
  assert.equal(exported.exportedAt, '2026-11-28T00:00:00.000Z');
  assert.deepEqual(exported.events, events);
});
