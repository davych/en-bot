import { readData } from './lib.mjs';

try {
  const { entries, sessions } = await readData();
  console.log(`Validated ${entries.entries.length} learning entries and ${sessions.sessions.length} sessions.`);
} catch (error) {
  console.error(`Validation failed: ${error.message}`);
  process.exitCode = 1;
}
