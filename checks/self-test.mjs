import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { categories, presetById, presets } from '../src/domain/catalog.js';
import { findDuplicateEntry, generateNextPassword, generatePassword, resolvePickedPassword } from '../src/domain/generate.js';
import { characterClass } from '../src/domain/format.js';
import { WORDS } from '../src/domain/words.js';
import {
  detectMobile,
  installMobileZoomGuard,
  isMobileDevice,
} from '../src/browser/zoom-guard.js';
import { isInIframe } from '../src/browser/iframe.js';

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

{
  const digits6 = presetById('digits-6');
  let generatedCalls = 0;
  const picked = resolvePickedPassword(digits6, '123456', () => {
    generatedCalls += 1;
    return '000000';
  });
  assert.equal(picked, '123456');
  assert.equal(generatedCalls, 0);

  assert.match(resolvePickedPassword(digits6, ''), /^\d{6}$/);
  assert.match(resolvePickedPassword(digits6, undefined), /^\d{6}$/);

  const savedEntries = [
    { id: 'e1', password: 'alpha' },
    { id: 'e2', password: 'beta' },
  ];
  assert.equal(findDuplicateEntry(savedEntries, 'beta')?.id, 'e2');
  assert.equal(findDuplicateEntry(savedEntries, 'bet'), null);
  assert.equal(findDuplicateEntry(savedEntries, 'gamma'), null);
  assert.equal(findDuplicateEntry([], 'alpha'), null);
  assert.equal(findDuplicateEntry(savedEntries, ''), null);

  let nextCalls = 0;
  const swapped = generateNextPassword(digits6, '123456', () => {
    nextCalls += 1;
    return nextCalls === 1 ? '123456' : '654321';
  });
  assert.equal(swapped, '654321');
  assert.equal(nextCalls, 2);

  let boundedCalls = 0;
  const bounded = generateNextPassword(digits6, '111111', () => {
    boundedCalls += 1;
    return '111111';
  });
  assert.equal(bounded, '111111');
  assert.equal(boundedCalls, 6);

  assert.match(generateNextPassword(digits6, '000000'), /^\d{6}$/);
}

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

assert.equal(isMobileDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }), true);
assert.equal(isMobileDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36' }), true);
assert.equal(isMobileDevice({ userAgentDataMobile: true }), true);
assert.equal(isMobileDevice({ coarseHoverNone: true }), true);
assert.equal(
  isMobileDevice({
    coarseHoverNone: false,
    userAgentDataMobile: false,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  }),
  false,
);
assert.equal(detectMobile(undefined), false);

{
  const listeners = new Map();
  const mockDoc = {
    addEventListener(type, listener, options) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add({ listener, options });
    },
    removeEventListener(type, listener) {
      const set = listeners.get(type);
      if (!set) return;
      for (const entry of set) {
        if (entry.listener === listener) set.delete(entry);
      }
    },
  };
  const dispatch = (type, event) => {
    for (const entry of listeners.get(type) ?? []) {
      entry.listener(event);
    }
  };
  const createEvent = (overrides = {}) => {
    let prevented = false;
    return {
      cancelable: true,
      preventDefault() {
        prevented = true;
      },
      get prevented() {
        return prevented;
      },
      ...overrides,
    };
  };

  const mobileWin = {
    matchMedia: () => ({ matches: true }),
    navigator: { userAgent: 'iPhone' },
  };
  const cleanupMobile = installMobileZoomGuard(mockDoc, mobileWin);

  for (const eventName of ['gesturestart', 'gesturechange', 'touchmove']) {
    const entries = [...(listeners.get(eventName) ?? [])];
    assert.equal(entries.length, 1);
    assert.deepEqual(entries[0].options, { passive: false });
  }

  const gs = createEvent();
  dispatch('gesturestart', gs);
  assert.equal(gs.prevented, true);

  const gc = createEvent();
  dispatch('gesturechange', gc);
  assert.equal(gc.prevented, true);

  const twoFinger = createEvent({ touches: { length: 2 } });
  dispatch('touchmove', twoFinger);
  assert.equal(twoFinger.prevented, true);

  const oneFinger = createEvent({ touches: { length: 1 } });
  dispatch('touchmove', oneFinger);
  assert.equal(oneFinger.prevented, false);

  const nonCancelable = createEvent({ cancelable: false, touches: { length: 2 } });
  dispatch('touchmove', nonCancelable);
  assert.equal(nonCancelable.prevented, false);

  cleanupMobile();
  assert.equal(listeners.get('gesturestart').size, 0);
  assert.equal(listeners.get('gesturechange').size, 0);
  assert.equal(listeners.get('touchmove').size, 0);

  const desktopWin = {
    matchMedia: () => ({ matches: false }),
    navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' },
  };
  const cleanupDesktop = installMobileZoomGuard(mockDoc, desktopWin);
  const desktopGs = createEvent();
  dispatch('gesturestart', desktopGs);
  assert.equal(desktopGs.prevented, false);

  const desktopTwoFinger = createEvent({ touches: { length: 2 } });
  dispatch('touchmove', desktopTwoFinger);
  assert.equal(desktopTwoFinger.prevented, false);

  cleanupDesktop();
}

{
  assert.equal(isInIframe(undefined), false);
  assert.equal(isInIframe({}), false);

  const topWin = {};
  topWin.self = topWin;
  topWin.top = topWin;
  assert.equal(isInIframe(topWin), false);

  const parentWin = {};
  const frameWin = { top: parentWin };
  frameWin.self = frameWin;
  assert.equal(isInIframe(frameWin), true);
  assert.equal(isInIframe({ top: parentWin }), true);

  const crossOriginWin = {
    get top() {
      throw new Error('Blocked a frame with origin');
    },
  };
  assert.equal(isInIframe(crossOriginWin), true);

  const appSource = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
  assert.match(appSource, /<a\b[^>]*class="portal"[^>]*href="\/"/);
  assert.equal(/<a\b[^>]*class="portal"[^>]*target="_blank"/.test(appSource), false);
  assert.ok(appSource.includes('<X v-if="inIframe" :size="22" aria-hidden="true" />'));
  assert.ok(appSource.includes('<svg v-else viewBox="0 0 24 24" aria-hidden="true">'));
}

console.log(`ok ${presets.length} presets`);
