import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mergeDraft } from './lib.mjs';
import { updateData } from './write-data.mjs';

try {
  if (!process.argv[2] || process.argv.length !== 3) throw new Error('Usage: npm run note -- path/to/draft.json');
  const draft = JSON.parse(await readFile(resolve(process.argv[2]), 'utf8'));
  const merged = await updateData(({ entries, sessions }) => mergeDraft(entries, sessions, draft));
  console.log(`Saved session ${draft.session.id}. Notebook now contains ${merged.entries.entries.length} entries and ${merged.sessions.sessions.length} sessions.`);
  const remapped = Object.entries(merged.aliases).filter(([from, to]) => from !== to);
  if (remapped.length) console.log(`Merged existing entries: ${remapped.map(([from, to]) => `${from} → ${to}`).join(', ')}.`);
} catch (error) {
  console.error(`Import failed: ${error.message}`);
  process.exitCode = 1;
}
