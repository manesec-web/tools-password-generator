import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { categories, presetById, presets } from '../src/domain/catalog.js';
import { generatePassword } from '../src/domain/generate.js';
import { characterClass } from '../src/domain/format.js';
import { WORDS } from '../src/domain/words.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const ambiguous = new Set(['0', 'O', 'o', '1', 'I', 'l']);

assert.equal(new Set(WORDS).size, WORDS.length);
assert.equal(WORDS.length, 256);
for (const word of WORDS) {
  assert.match(word, /^[a-z]{3,12}$/);
}

assert.deepEqual(
  categories.map((category) => category.id),
  ['common', 'symbols', 'readable', 'alnum', 'letters', 'words', 'digits'],
);
assert.equal(categories[0].name, '常見密碼組合');

assert.equal(characterClass('A'), 'upper');
assert.equal(characterClass('z'), 'lower');
assert.equal(characterClass('7'), 'digit');
assert.equal(characterClass('-'), 'symbol');
assert.equal(characterClass('!'), 'symbol');

const ids = new Set();
let ceiling = Infinity;
for (const category of categories) {
  assert.ok(category.presets.length >= 4);
  if (category.id !== 'common') {
    const minimum = Math.min(...category.presets.map((preset) => preset.bits));
    assert.ok(minimum <= ceiling, `${category.id} is out of strong-to-weak order`);
    ceiling = minimum;
  }

  for (const preset of category.presets) {
    assert.ok(!ids.has(preset.id), preset.id);
    ids.add(preset.id);
    assert.equal(preset.categoryId, category.id);
    assert.equal(preset.categoryName, category.name);
    assert.ok(Number.isFinite(preset.bits) && preset.bits > 0);
  }
}

assert.equal(presets.length, ids.size);

const source = readFileSync(new URL('../src/domain/generate.js', import.meta.url), 'utf8');
assert.equal(source.includes('Math.random'), false);

for (const preset of presets) {
  const samples = new Set();
  for (let index = 0; index < 12; index += 1) {
    const password = generatePassword(preset);
    samples.add(password);
    if (preset.kind === 'words') {
      const parts = password.split('-');
      assert.equal(parts.length, preset.count);
      for (const part of parts) assert.ok(WORDS.includes(part));
      continue;
    }

    assert.equal([...password].length, preset.length);
    for (const character of password) {
      assert.ok(preset.charset.includes(character), `${preset.id} emitted ${character}`);
    }
    for (const group of preset.required) {
      assert.ok([...group].every((character) => preset.charset.includes(character)));
      assert.ok(
        [...password].some((character) => group.includes(character)),
        `${preset.id} missed a required class`,
      );
    }
    if (preset.categoryId === 'readable') {
      for (const character of password) assert.equal(ambiguous.has(character), false);
    }
    if (preset.categoryId === 'digits') assert.match(password, /^\d+$/);
    if (preset.id.startsWith('lower-')) assert.match(password, /^[a-z]+$/);
  }
  assert.ok(samples.size > 1, `${preset.id} did not vary`);
}

assert.equal(presetById('missing'), null);
assert.equal(presetById('digits-4').length, 4);

function runGenerate(args) {
  return spawnSync(process.execPath, ['scripts/generate.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
  });
}

const listed = runGenerate([]);
assert.equal(listed.status, 0, listed.stderr);
assert.match(listed.stdout, /^digits-4\t純數字\t4 位\t/m);
assert.ok(listed.stdout.includes('symbol-32'));

const one = runGenerate(['digits-6']);
assert.equal(one.status, 0, one.stderr);
assert.match(one.stdout.trim(), /^\d{6}$/);

const missing = runGenerate(['nope']);
assert.notEqual(missing.status, 0);
assert.match(missing.stderr, /unknown preset/);

console.log(`ok ${presets.length} presets`);
