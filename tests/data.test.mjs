import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { validateData, mergeDraft, normalizeTerm, validDate, validTimestamp } from '../scripts/lib.mjs';
import { mergeReviewExport } from '../scripts/reviews.mjs';
import { updateData } from '../scripts/write-data.mjs';
import { build } from '../scripts/build.mjs';

const timestamp = '2026-11-27T08:00:00Z';
const entry = (overrides = {}) => ({ id: 'follow-through', term: 'follow through', kind: 'phrasal-verb', definition: 'To complete an action that you have started or promised.', examples: ['I will follow through on my plan.'], notes: [], tags: ['work'], origin: 'user', relatedIds: [], createdAt: timestamp, updatedAt: timestamp, ...overrides });
const session = (overrides = {}) => ({ id: '2026-11-27-first-session', date: '2026-11-27', title: 'Keeping a promise', summary: 'Practiced follow through in context.', entryIds: ['follow-through'], exchanges: [{ role: 'user', text: 'What does follow through mean?' }, { role: 'assistant', text: 'It means completing an action that you have started or promised.' }], ...overrides });
const notebook = () => ({ entries: { schemaVersion: 1, entries: [entry()] }, sessions: { schemaVersion: 1, sessions: [session()] } });
const empty = () => ({ entries: { schemaVersion: 1, entries: [] }, sessions: { schemaVersion: 1, sessions: [] } });
const reviewExport = (events = [{ id: 'event-00000001', entryId: 'follow-through', result: 'good', reviewedAt: '2026-11-27T16:30:00Z' }]) => ({ schemaVersion: 1, exportedAt: '2026-11-28T00:00:00Z', source: 'en-bot-browser', events });

test('empty notebooks and complete records are valid without fabricated data', () => {
  const blank = empty();
  assert.deepEqual(validateData(blank.entries, blank.sessions), { entries: 0, sessions: 0 });
  const data = notebook();
  assert.deepEqual(validateData(data.entries, data.sessions), { entries: 1, sessions: 1 });
});

test('normalization folds Unicode width, case and whitespace without dropping punctuation', () => {
  assert.equal(normalizeTerm('  ＦＯＬＬＯＷ\t through  '), 'follow through');
  assert.notEqual(normalizeTerm('follow-through'), normalizeTerm('follow through'));
});

test('invalid calendar dates, invalid times and reversed timestamps fail', () => {
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validTimestamp('2026-11-27T24:00:00Z'), false);
  assert.equal(validTimestamp('2026-11-27T08:00:00'), false);
  assert.equal(validTimestamp('2026-02-30T08:00:00Z'), false);
  const data = notebook();
  data.entries.entries[0].updatedAt = '2026-11-26T08:00:00Z';
  assert.throws(() => validateData(data.entries, data.sessions), /cannot precede/);
});

test('dangling relationships, missing session references and orphan entries fail', () => {
  const data = notebook();
  data.entries.entries[0].relatedIds = ['missing'];
  assert.throws(() => validateData(data.entries, data.sessions), /missing related/);
  data.entries.entries[0].relatedIds = [];
  data.sessions.sessions[0].entryIds = ['missing'];
  assert.throws(() => validateData(data.entries, data.sessions), /missing entry/);
  data.sessions.sessions = [];
  assert.throws(() => validateData(data.entries, data.sessions), /no session history/);
});

test('normalized duplicate terms, duplicate IDs, unknown fields and empty examples fail', () => {
  const data = notebook();
  data.entries.entries.push(entry({ id: 'alternate-id', term: ' FOLLOW   THROUGH ' }));
  assert.throws(() => validateData(data.entries, data.sessions), /Normalized term/);
  data.entries.entries.pop();
  data.entries.entries[0].extra = true;
  assert.throws(() => validateData(data.entries, data.sessions), /unknown field/);
  delete data.entries.entries[0].extra;
  data.entries.entries[0].examples = [];
  assert.throws(() => validateData(data.entries, data.sessions), /at least one/);
});

test('new drafts add entries and sessions without mutating previous history', () => {
  const blank = empty();
  const result = mergeDraft(blank.entries, blank.sessions, { entries: [entry()], session: session() });
  assert.equal(result.entries.entries.length, 1);
  assert.equal(result.sessions.sessions.length, 1);
  assert.equal(blank.entries.entries.length, 0);
  assert.equal(blank.sessions.sessions.length, 0);
});

test('duplicate imports preserve provenance, keep supplemental content and remap all references', () => {
  const data = notebook();
  const incoming = entry({ id: 'follow-through-again', term: 'Follow Through', definition: 'To finish a task or keep a commitment.', examples: ['She always follows through.'], notes: ['Often followed by on.'], tags: ['commitment'], origin: 'assistant', relatedIds: ['follow-up'], updatedAt: '2026-11-28T08:00:00Z' });
  const related = entry({ id: 'follow-up', term: 'follow up', definition: 'To take further action after an earlier event.', relatedIds: ['follow-through-again'], origin: 'assistant' });
  const result = mergeDraft(data.entries, data.sessions, { entries: [incoming, related], session: session({ id: '2026-11-28-review', date: '2026-11-28', entryIds: ['follow-through-again', 'follow-up'], reviews: [{ entryId: 'follow-through-again', result: 'good', note: 'Used the phrase accurately.' }] }) });
  const merged = result.entries.entries[0];
  assert.equal(merged.id, 'follow-through');
  assert.equal(merged.origin, 'user');
  assert.equal(merged.createdAt, timestamp);
  assert.equal(merged.definition, data.entries.entries[0].definition);
  assert.equal(merged.updatedAt, incoming.updatedAt);
  assert.deepEqual(merged.examples, ['I will follow through on my plan.', 'She always follows through.']);
  assert.ok(merged.notes.includes(incoming.definition));
  assert.deepEqual(merged.tags, ['work', 'commitment']);
  assert.deepEqual(result.entries.entries[1].relatedIds, ['follow-through']);
  assert.deepEqual(result.sessions.sessions[1].entryIds, ['follow-through', 'follow-up']);
  assert.equal(result.sessions.sessions[1].reviews[0].entryId, 'follow-through');
  assert.equal(data.entries.entries[0].notes.length, 0);
});

test('draft-internal aliases merge and drop self-relations after remapping', () => {
  const data = empty();
  const first = entry({ relatedIds: ['duplicate'] });
  const second = entry({ id: 'duplicate', origin: 'assistant' });
  const result = mergeDraft(data.entries, data.sessions, { entries: [first, second], session: session({ entryIds: ['follow-through', 'duplicate'] }) });
  assert.equal(result.entries.entries.length, 1);
  assert.deepEqual(result.entries.entries[0].relatedIds, []);
  assert.deepEqual(result.sessions.sessions[0].entryIds, ['follow-through']);
});

test('existing entry IDs cannot be repurposed and session history is append-only', () => {
  const data = notebook();
  assert.throws(() => mergeDraft(data.entries, data.sessions, { entries: [entry({ term: 'different' })], session: session({ id: 'another-session' }) }), /different term/);
  assert.throws(() => mergeDraft(data.entries, data.sessions, { entries: [], session: session() }), /append-only/);
  assert.throws(() => mergeDraft(data.entries, data.sessions, { entries: [entry({ id: 'new-word', term: 'new word' })], session: session({ id: 'another-session' }) }), /must be listed/);
});

test('review-only sessions append without changing entries', () => {
  const data = notebook();
  const result = mergeDraft(data.entries, data.sessions, { entries: [], session: session({ id: 'review-only', reviews: [{ entryId: 'follow-through', result: 'hard', note: 'Needed a prompt.' }] }) });
  assert.equal(result.sessions.sessions.length, 2);
  assert.deepEqual(result.entries, data.entries);
});

test('browser reviews import by Shanghai date and can be safely re-imported', () => {
  const data = notebook();
  const first = mergeReviewExport(data.entries, data.sessions, reviewExport());
  assert.equal(first.imported, 1);
  assert.equal(first.sessions.sessions[1].date, '2026-11-28');
  assert.equal(first.sessions.sessions[1].reviews[0].eventId, 'event-00000001');
  const second = mergeReviewExport(first.entries, first.sessions, reviewExport());
  assert.equal(second.imported, 0);
  assert.deepEqual(second.sessions, first.sessions);
});

test('browser reviews handle duplicate exports and reject conflicting event IDs', () => {
  const data = notebook();
  const event = reviewExport().events[0];
  const result = mergeReviewExport(data.entries, data.sessions, reviewExport([event, event]));
  assert.equal(result.imported, 1);
  assert.throws(() => mergeReviewExport(data.entries, data.sessions, reviewExport([event, { ...event, result: 'hard' }])), /conflicting/);
  assert.throws(() => mergeReviewExport(result.entries, result.sessions, reviewExport([{ ...event, result: 'hard' }])), /conflicts with/);
});

test('review imports reject invalid data before returning a changed notebook', () => {
  const data = notebook();
  assert.throws(() => mergeReviewExport(data.entries, data.sessions, reviewExport([{ ...reviewExport().events[0], entryId: 'missing' }])), /missing entry/);
  assert.throws(() => mergeReviewExport(data.entries, data.sessions, { ...reviewExport(), source: 'unknown' }), /Unsupported/);
  const duplicate = session({ id: 'review-a', reviews: [{ entryId: 'follow-through', result: 'good', note: 'Recalled it.', eventId: 'event-00000001' }, { entryId: 'follow-through', result: 'good', note: 'Recalled it again.', eventId: 'event-00000001' }] });
  assert.throws(() => validateData(data.entries, { ...data.sessions, sessions: [...data.sessions.sessions, duplicate] }), /Review event IDs/);
});

async function temporaryNotebook(t) {
  const root = await mkdtemp(join(tmpdir(), 'en-bot-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'data'));
  const data = empty();
  await Promise.all(['entries', 'sessions'].map(name => writeFile(join(root, 'data', `${name}.json`), JSON.stringify(data[name]))));
  return root;
}

test('file updates validate first and leave both originals intact on rejection', async t => {
  const root = await temporaryNotebook(t);
  const before = await Promise.all(['entries', 'sessions'].map(name => readFile(join(root, 'data', `${name}.json`), 'utf8')));
  await assert.rejects(updateData(() => ({ entries: { schemaVersion: 1, entries: [entry()] }, sessions: { schemaVersion: 1, sessions: [] } }), root), /no session history/);
  const after = await Promise.all(['entries', 'sessions'].map(name => readFile(join(root, 'data', `${name}.json`), 'utf8')));
  assert.deepEqual(after, before);
  assert.ok(!(await readdir(root)).includes('.note-lock'));
});

test('file updates save validated data and concurrent writers are rejected', async t => {
  const root = await temporaryNotebook(t);
  await mkdir(join(root, '.note-lock'));
  await assert.rejects(updateData(() => empty(), root), /Another import/);
  await rm(join(root, '.note-lock'), { recursive: true });
  await updateData(({ entries, sessions }) => mergeDraft(entries, sessions, { entries: [entry()], session: session() }), root);
  const entries = JSON.parse(await readFile(join(root, 'data', 'entries.json'), 'utf8'));
  const sessions = JSON.parse(await readFile(join(root, 'data', 'sessions.json'), 'utf8'));
  assert.deepEqual(validateData(entries, sessions), { entries: 1, sessions: 1 });
  assert.deepEqual((await readdir(join(root, 'data'))).sort(), ['entries.json', 'sessions.json']);
});

test('build publishes only web assets and canonical data, replacing stale output', async t => {
  const root = await temporaryNotebook(t);
  await mkdir(join(root, 'web'));
  await writeFile(join(root, 'index.html'), '<!doctype html><title>English notebook</title>');
  await writeFile(join(root, 'web', 'app.js'), '// Static notebook assets');
  await writeFile(join(root, 'AGENTS.md'), 'Private implementation instructions.');
  const output = await build(root);
  await writeFile(join(output, 'stale.txt'), 'outdated');
  await build(root);
  assert.deepEqual((await readdir(output)).sort(), ['.nojekyll', 'data', 'index.html', 'web']);
  const meta = JSON.parse(await readFile(join(output, 'data', 'meta.json'), 'utf8'));
  assert.equal(meta.entryCount, 0);
  assert.equal(meta.sessionCount, 0);
  assert.equal(validTimestamp(meta.builtAt), true);
});
