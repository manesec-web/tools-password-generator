import { WORDS } from './words.js';

const RANGE = 0x100000000;

function randomIndex(size) {
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error('charset is empty');
  }
  const limit = RANGE - (RANGE % size);
  const buffer = new Uint32Array(1);
  let value = limit;
  while (value >= limit) {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  }
  return value % size;
}

function pick(charset) {
  return charset[randomIndex(charset.length)];
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = randomIndex(index + 1);
    const current = items[index];
    items[index] = items[swap];
    items[swap] = current;
  }
  return items;
}

export function charsetBits(length, charset) {
  return length * Math.log2(charset.length);
}

export function wordBits(count, wordCount) {
  return count * Math.log2(wordCount);
}

export function generatePassword(preset) {
  if (preset.kind === 'words') {
    const parts = [];
    for (let index = 0; index < preset.count; index += 1) {
      parts.push(WORDS[randomIndex(WORDS.length)]);
    }
    return parts.join('-');
  }

  if (preset.kind !== 'chars') {
    throw new Error(`unknown preset kind: ${preset.kind}`);
  }

  const required = preset.required ?? [];
  if (required.length > preset.length) {
    throw new Error(`${preset.id} is shorter than its required classes`);
  }

  const characters = required.map((charset) => pick(charset));
  while (characters.length < preset.length) {
    characters.push(pick(preset.charset));
  }
  return shuffle(characters).join('');
}

export function resolvePickedPassword(preset, shownPassword, generate = generatePassword) {
  if (typeof shownPassword === 'string' && shownPassword.length > 0) {
    return shownPassword;
  }
  return generate(preset);
}

export function findDuplicateEntry(entries, password) {
  if (!Array.isArray(entries) || typeof password !== 'string' || password.length === 0) {
    return null;
  }
  return entries.find((entry) => entry?.password === password) ?? null;
}

export function generateNextPassword(preset, previousPassword, generate = generatePassword) {
  let next = generate(preset);
  for (let attempt = 0; attempt < 5 && next === previousPassword; attempt += 1) {
    next = generate(preset);
  }
  return next;
}
