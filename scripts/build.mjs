import { mkdir, cp, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, readData } from './lib.mjs';

export async function build(root = ROOT) {
  const { entries, sessions } = await readData(root);
  const output = resolve(root, 'dist');
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await cp(resolve(root, 'web'), resolve(output, 'web'), { recursive: true });
  await cp(resolve(root, 'index.html'), resolve(output, 'index.html'));
  await mkdir(resolve(output, 'data'), { recursive: true });
  for (const [name, document] of Object.entries({ entries, sessions })) await writeFile(resolve(output, 'data', `${name}.json`), `${JSON.stringify(document, null, 2)}\n`);
  await writeFile(resolve(output, 'data', 'meta.json'), `${JSON.stringify({ builtAt: new Date().toISOString(), entryCount: entries.entries.length, sessionCount: sessions.sessions.length }, null, 2)}\n`);
  await writeFile(resolve(output, '.nojekyll'), '');
  return output;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(`Built GitHub Pages site in ${await build()}`); }
  catch (error) { console.error(`Build failed: ${error.message}`); process.exitCode = 1; }
}
