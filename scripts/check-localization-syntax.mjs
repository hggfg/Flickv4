import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const changed = execFileSync('git', ['diff', '--name-only', 'origin/v2.x.x...HEAD'], {
  encoding: 'utf8',
}).trim().split('\n').filter(Boolean);

const changedSourceFiles = changed.filter((file) => /\.(tsx?|mts|cts)$/.test(file));
const trackedSourceFiles = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
  .trim()
  .split('\n')
  .filter((file) => /^(src|components)\/.*\.(tsx?|mts|cts)$/.test(file));

let failed = false;

// Transpile every changed TypeScript file to catch syntax and JSX errors.
for (const file of changedSourceFiles) {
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
  for (const error of errors) {
    failed = true;
    const message = ts.flattenDiagnosticMessageText(error.messageText, '\n');
    console.error(`${file}: ${message}`);
  }
}

// Each supported locale must expose exactly the same translation keys.
const hookPath = 'src/hooks/useAppLanguage.tsx';
const hook = readFileSync(hookPath, 'utf8');
const languageLines = hook.split('\n').filter((line) => /^\s*(en|ar|fr):/.test(line));
const localeKeys = new Map();

for (const line of languageLines) {
  const language = line.match(/^\s*(en|ar|fr):/)[1];
  const keys = [...line.matchAll(/([A-Za-z][A-Za-z0-9_]*)\s*:/g)].map((match) => match[1]);
  const seen = new Set();
  for (const key of keys) {
    if (seen.has(key)) {
      failed = true;
      console.error(`Duplicate translation key in ${language}: ${key}`);
    }
    seen.add(key);
  }
  localeKeys.set(language, seen);
}

const englishKeys = localeKeys.get('en') ?? new Set();
for (const language of ['ar', 'fr']) {
  const keys = localeKeys.get(language) ?? new Set();
  for (const key of englishKeys) {
    if (!keys.has(key)) {
      failed = true;
      console.error(`Missing ${language} translation: ${key}`);
    }
  }
  for (const key of keys) {
    if (!englishKeys.has(key)) {
      failed = true;
      console.error(`Unexpected ${language} translation key: ${key}`);
    }
  }
}

// Check translation calls across all app source, not only files changed in this PR.
for (const file of trackedSourceFiles) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/\bt\(['"]([A-Za-z0-9_]+)['"]\)/g)) {
    if (!englishKeys.has(match[1])) {
      failed = true;
      console.error(`${file}: missing translation key "${match[1]}"`);
    }
  }
}

if (failed) process.exit(1);
console.log(
  `Validated syntax in ${changedSourceFiles.length} changed TypeScript files, locale key parity, and translation references across ${trackedSourceFiles.length} app source files.`,
);
