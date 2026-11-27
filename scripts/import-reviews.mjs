import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mergeReviewExport } from './reviews.mjs';
import { updateData } from './write-data.mjs';

try {
  if (!process.argv[2] || process.argv.length !== 3) throw new Error('Usage: npm run import-reviews -- path/to/reviews.json');
  const source = JSON.parse(await readFile(resolve(process.argv[2]), 'utf8'));
  const result = await updateData(({ entries, sessions }) => mergeReviewExport(entries, sessions, source));
  console.log(`Imported ${result.imported} new review events. Previously imported event IDs were skipped.`);
} catch (error) {
  console.error(`Review import failed: ${error.message}`);
  process.exitCode = 1;
}
