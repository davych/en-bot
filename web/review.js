export const intervals = { again: 0, hard: 1, good: 3, easy: 7 };
export const STORAGE_KEY = 'en-bot:review:v1';

export function validateProgress(value) {
  return value && value.version === 1 && Array.isArray(value.events)
    && value.events.every(event => event && typeof event.id === 'string'
      && typeof event.entryId === 'string' && Object.hasOwn(intervals, event.result)
      && typeof event.reviewedAt === 'string' && Number.isFinite(Date.parse(event.reviewedAt)))
    && new Set(value.events.map(event => event.id)).size === value.events.length;
}

export function latestReviews(sessions, events) {
  const latest = new Map();
  const all = sessions.flatMap(session => (session.reviews || []).map(review => ({
    ...review, reviewedAt: review.reviewedAt || `${session.date}T12:00:00+08:00`,
  }))).concat(events);
  for (const event of all) {
    if (!Object.hasOwn(intervals, event.result)) continue;
    if (!latest.has(event.entryId) || Date.parse(event.reviewedAt) >= Date.parse(latest.get(event.entryId).reviewedAt)) latest.set(event.entryId, event);
  }
  return latest;
}

export function isDue(entryId, latest, now = Date.now()) {
  const event = latest.get(entryId);
  return !event || Date.parse(event.reviewedAt) + intervals[event.result] * 86400000 <= now;
}

export function makeExport(events, now = new Date()) {
  return { schemaVersion: 1, source: 'en-bot-browser', exportedAt: now.toISOString(), events };
}
