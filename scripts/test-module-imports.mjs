import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsRoot = path.join(root, 'js');
const browserEntryModules = new Set(['app.js', 'ui.js']);
const files = fs.readdirSync(jsRoot, { withFileTypes: true })
  .filter(item => item.isFile() && item.name.endsWith('.js') && !browserEntryModules.has(item.name))
  .map(item => item.name);

for (const name of files) {
  await import(pathToFileURL(path.join(jsRoot, name)).href);
}
console.log(`FluentAI module import test passed: ${files.length} feature modules loaded without top-level browser errors.`);
