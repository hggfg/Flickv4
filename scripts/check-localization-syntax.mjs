import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const changed = execFileSync('git', ['diff', '--name-only', 'origin/v2.x.x...HEAD'], {
  encoding: 'utf8',
}).trim().split('\n').filter(Boolean);

const sourceFiles = changed.filter((file) => /\.(tsx?|mts|cts)$/.test(file));
if (sourceFiles.length === 0) {
  console.log('No changed TypeScript source files to validate.');
  process.exit(0);
}

let failed = false;
for (const file of sourceFiles) {
  const source = readFileSync(file, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  });
  const errors = (result.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length) {
    failed = true;
    for (const error of errors) {
      const message = ts.flattenDiagnosticMessageText(error.messageText, '\n');
      console.error(`${file}: ${message}`);
    }
  }
}

const hookPath = 'src/hooks/useAppLanguage.tsx';
const hook = readFileSync(hookPath, 'utf8');
const languageLines = hook.split('\n').filter((line) => /^\s*(en|ar|fr):/.test(line));
const available = new Set();
for (const line of languageLines) {
  const keys = [...line.matchAll(/([A-Za-z][A-Za-z0-9_]*)\s*:/g)].map((match) => match[1]);
  const seen = new Set();
  for (const key of keys) {
    if (seen.has(key)) {
      failed = true;
      console.error(`Duplicate translation key in ${line.trim().slice(0, 2)}: ${key}`);
    }
    seen.add(key);
    available.add(key);
  }
}
for (const file of sourceFiles) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/\bt\(['"]([A-Za-z0-9_]+)['"]\)/g)) {
    if (!available.has(match[1])) {
      failed = true;
      console.error(`${file}: missing translation key "${match[1]}"`);
    }
  }
}

if (failed) process.exit(1);
console.log(`Validated syntax in ${sourceFiles.length} changed TypeScript files and checked translation keys.`);
