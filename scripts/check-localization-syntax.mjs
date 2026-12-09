import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';

const changed = execFileSync('git', ['diff', '--name-only', 'origin/v2.x.x...HEAD'], {
  encoding: 'utf8',
}).trim().split('\n').filter(Boolean);

const changedSourceFiles = changed.filter((file) => /\.(tsx?|mts|cts)$/.test(file) && existsSync(file));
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
// Read object properties from the TypeScript AST so colons inside translated
// sentences and URL examples are never mistaken for translation keys.
const hookPath = 'src/hooks/useAppLanguage.tsx';
const hook = readFileSync(hookPath, 'utf8');
const hookAst = ts.createSourceFile(hookPath, hook, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let wordsObject;
for (const statement of hookAst.statements) {
  if (!ts.isVariableStatement(statement)) continue;
  for (const declaration of statement.declarationList.declarations) {
    if (ts.isIdentifier(declaration.name) && declaration.name.text === 'words' &&
        declaration.initializer) {
      let initializer = declaration.initializer;
      while (ts.isAsExpression(initializer) || ts.isSatisfiesExpression(initializer)) {
        initializer = initializer.expression;
      }
      if (ts.isObjectLiteralExpression(initializer)) wordsObject = initializer;
    }
  }
}

const getPropertyName = (property) => {
  if (!property.name) return null;
  if (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) return property.name.text;
  return null;
};
const localeKeys = new Map();
if (!wordsObject) {
  failed = true;
  console.error('Could not locate the words translation object.');
} else {
  for (const localeProperty of wordsObject.properties) {
    const language = getPropertyName(localeProperty);
    if (!['en', 'ar', 'fr'].includes(language) ||
        !ts.isPropertyAssignment(localeProperty) ||
        !ts.isObjectLiteralExpression(localeProperty.initializer)) continue;
    const keys = new Set();
    for (const property of localeProperty.initializer.properties) {
      const key = getPropertyName(property);
      if (!key) continue;
      if (keys.has(key)) {
        failed = true;
        console.error(`Duplicate translation key in ${language}: ${key}`);
      }
      keys.add(key);
    }
    localeKeys.set(language, keys);
  }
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
