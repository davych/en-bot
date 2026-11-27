import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT, readData, validateData } from './lib.mjs';

// Rename replaces each file atomically; ordinary failures restore both originals.
// A process/machine crash between renames still requires inspection of Git's diff.
export async function updateData(transform, root = ROOT) {
  const lock = resolve(root, '.note-lock');
  let locked = false;
  let originals;
  const paths = ['entries', 'sessions'].map(name => resolve(root, 'data', `${name}.json`));
  const temporary = paths.map(path => `${path}.${process.pid}.tmp`);
  let replacing = false;
  try {
    try { await mkdir(lock); locked = true; }
    catch (error) { if (error.code === 'EEXIST') throw new Error('Another import is running. If it was interrupted, remove .note-lock only after confirming no import is active.'); throw error; }
    const current = await readData(root);
    const next = await transform(current);
    validateData(next.entries, next.sessions);
    originals = await Promise.all(paths.map(path => readFile(path)));
    await Promise.all([next.entries, next.sessions].map((document, index) => writeFile(temporary[index], `${JSON.stringify(document, null, 2)}\n`, { flag: 'wx' })));
    replacing = true;
    for (let index = 0; index < paths.length; index += 1) await rename(temporary[index], paths[index]);
    replacing = false;
    return next;
  } catch (error) {
    if (replacing && originals) {
      try { await Promise.all(paths.map((path, index) => writeFile(path, originals[index]))); }
      catch (rollbackError) { throw new Error(`${error.message} Rollback failed: ${rollbackError.message}. Inspect both data files before continuing.`); }
    }
    throw error;
  } finally {
    if (locked) {
      await Promise.all(temporary.map(path => rm(path, { force: true })));
      await rm(lock, { recursive: true, force: true });
    }
  }
}
