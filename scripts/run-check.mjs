import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import ts from 'typescript';

const root = process.cwd();
const outDir = path.join(root, '.tmp-check');
fs.mkdirSync(outDir, { recursive: true });

function emit(source, filename) {
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const dest = path.join(outDir, filename);
  fs.writeFileSync(dest, result.outputText);
  return dest;
}

emit(fs.readFileSync(path.join(root, 'src/engine/scheduleEngine.ts'), 'utf8'), 'scheduleEngine.js');
const testSource = fs
  .readFileSync(path.join(root, 'scripts/check-logic.ts'), 'utf8')
  .replace('../src/engine/scheduleEngine.ts', './scheduleEngine.js');
emit(testSource, 'check.js');
await import(pathToFileURL(path.join(outDir, 'check.js')).href);
