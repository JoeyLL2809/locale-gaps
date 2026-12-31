import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, compare, flatten, placeholders } from '../src/index.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const examples = fileURLToPath(new URL('../examples/locales', import.meta.url));
const diff = (a, b, locale = 'no') => compare(flatten(a), flatten(b), locale);
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('finds missing, empty and extra keys', () => {
  assert.deepEqual(diff({ a: { b: 'x' }, c: 'y' }, { c: ' ', d: 'z' }), [
    { type: 'missing', key: 'a.b' }, { type: 'empty', key: 'c' }, { type: 'extra', key: 'd' },
  ]);
});
test('identical structure has no issues', () => {
  assert.deepEqual(diff({ a: 'Hi {name}' }, { a: 'Hei {name}' }), []);
});
test('reads placeholder styles', () => {
  assert.deepEqual(placeholders('{a} {{ b }} %s'), ['%s', 'a', 'b']);
  assert.deepEqual(placeholders('{n, plural, one {goal} other {# goals}}'), ['n']);
  assert.deepEqual(placeholders('100 % sikker'), []);
});
test('finds a renamed placeholder', () => {
  assert.equal(diff({ a: '{name}' }, { a: '{navn}' })[0].type, 'placeholder');
});
test('uses the plural forms of each language', () => {
  const en = { g_one: '1', g_other: 'n' };
  assert.deepEqual(diff(en, { g_other: 'n' }, 'ja'), []);
  assert.deepEqual(diff(en, { g_one: '1', g_few: '2', g_other: 'n' }, 'pl'), [{ type: 'missing', key: 'g_many' }]);
});
test('ordinary keys ending in _one are not plurals', () => {
  assert.deepEqual(diff({ player_one: 'A' }, {}), [{ type: 'missing', key: 'player_one' }]);
});
test('supports a folder per language', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gaps-'));
  try {
    for (const l of ['en', 'no']) mkdirSync(join(dir, l));
    writeFileSync(join(dir, 'en/common.json'), '{"a":"x"}');
    writeFileSync(join(dir, 'no/common.json'), '{}');
    assert.deepEqual(check(dir).locales.no.map((i) => i.key), ['common:a']);
  } finally { rmSync(dir, { recursive: true }); }
});
test('cli exit codes and JSON', () => {
  const bad = run(examples, '--json');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).locales.no.length, 2);
  assert.equal(run(examples, '--base', 'xx').status, 2);
  assert.equal(run('--help').status, 0);
});
