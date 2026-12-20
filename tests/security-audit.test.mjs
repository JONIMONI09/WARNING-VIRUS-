import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function listFiles(dir, extFilter) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, extFilter));
    else if (!extFilter || extFilter.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

test('CI Security: zero dangerous XSS/eval sinks across js/ and workers/', () => {
  const files = [
    ...listFiles(path.join(ROOT, 'js'), ['.js']),
    ...listFiles(path.join(ROOT, 'workers'), ['.js']),
  ];
  assert.ok(files.length >= 18, 'Expected modular JS files');

  const forbidden = [
    { name: 'innerHTML', pattern: /\.innerHTML\s*=/ },
    { name: 'outerHTML', pattern: /\.outerHTML\s*=/ },
    { name: 'document.write', pattern: /\bdocument\.write\s*\(/ },
    { name: 'eval()', pattern: /\beval\s*\(/ },
    { name: 'new Function', pattern: /\bnew\s+Function\s*\(/ },
  ];

  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const rule of forbidden) {
      assert.equal(rule.pattern.test(src), false, `${rel} must not use ${rule.name}`);
    }
  }
});

test('CI Security: strict CSP and zero inline scripts on index.html and setup-bot.html', () => {
  for (const page of ['index.html', 'setup-bot.html']) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.match(html, /http-equiv="Content-Security-Policy"/, `${page} must define CSP`);
    assert.match(html, /script-src 'self'/, `${page} must lock script-src to 'self'`);
    assert.match(html, /object-src 'none'/, `${page} must set object-src 'none'`);
    assert.equal(html.includes('wss://*'), false, `${page} must not use wss://* wildcard`);
    assert.equal(
      /<script(?![^>]*\bsrc=)/i.test(html),
      false,
      `${page} must not contain inline <script> blocks`
    );
  }
});

test('CI Integrity: every getElementById in js/main.js resolves in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const missing = [];

  for (const match of mainJs.matchAll(/document\.getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const id = match[1];
    if (!htmlIds.has(id)) missing.push(id);
  }
  assert.deepEqual(missing, [], `DOM IDs missing from index.html: ${missing.join(', ')}`);
});

test('CI Integrity: every relative ESM import in js/*.js resolves on disk', () => {
  const jsFiles = listFiles(path.join(ROOT, 'js'), ['.js']);
  const missing = [];

  for (const file of jsFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const dir = path.dirname(file);
    for (const match of src.matchAll(/(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.\.?\/[^'"]+)['"]/g)) {
      const cleanSpec = match[1].split('?')[0];
      const resolved = path.resolve(dir, cleanSpec);
      if (!fs.existsSync(resolved)) {
        missing.push(`${path.relative(ROOT, file)} -> ${cleanSpec}`);
      }
    }
  }
  assert.deepEqual(missing, [], `Unresolved relative imports: ${missing.join(', ')}`);
});

test('CI Security: data/*.json schemas are valid v1 JSON and repo has zero leaked secrets', () => {
  for (const name of ['users.json', 'clans.json', 'leaderboard.json']) {
    const raw = fs.readFileSync(path.join(ROOT, 'data', name), 'utf8');
    const parsed = JSON.parse(raw);
    assert.equal(parsed.schemaVersion, 1, `data/${name} must have schemaVersion 1`);
  }

  const scanFiles = [
    ...listFiles(path.join(ROOT, 'js'), ['.js']),
    ...listFiles(path.join(ROOT, 'scripts'), ['.mjs', '.js']),
    ...listFiles(path.join(ROOT, 'workers'), ['.js']),
    ...listFiles(path.join(ROOT, '.github'), ['.yml', '.yaml']),
  ];
  const secretPatterns = [
    /ghp_[A-Za-z0-9]{20,}/,
    /github_pat_[A-Za-z0-9_]{20,}/,
    /-----BEGIN (?:RSA )?PRIVATE KEY-----/,
  ];
  for (const file of scanFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const pat of secretPatterns) {
      assert.equal(pat.test(src), false, `Potential secret leaked in ${rel}`);
    }
  }
});
