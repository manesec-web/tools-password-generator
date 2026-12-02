import { WORDS } from './words.js';
import { charsetBits, wordBits } from './generate.js';

const DIGITS = '0123456789';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LETTERS = LOWER + UPPER;
const ALNUM = LETTERS + DIGITS;
const SYMBOLS = '!@#$%^&*-_=+?';
const FULL = ALNUM + SYMBOLS;

const READ_LOWER = 'abcdefghijkmnpqrstuvwxyz';
const READ_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const READ_DIGITS = '23456789';
const READABLE = READ_LOWER + READ_UPPER + READ_DIGITS;

function chars(id, label, length, charset, required = []) {
  return {
    id,
    label,
    kind: 'chars',
    length,
    charset,
    required,
    bits: charsetBits(length, charset),
  };
}

function words(count, id = `words-${count}`) {
  return {
    id,
    label: `${count} 個詞`,
    kind: 'words',
    count,
    bits: wordBits(count, WORDS.length),
  };
}

function category(id, name, blurb, presetList) {
  const items = [...presetList];
  for (const preset of items) {
    preset.categoryId = id;
    preset.categoryName = name;
  }
  return { id, name, blurb, presets: items };
}

export const categories = [
  category('common', '常見密碼組合', '網站最常要求的幾種。點一下就產生、複製，並保存。', [
    chars('common-symbol-8', '8 位含符號', 8, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('common-symbol-12', '12 位含符號', 12, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('common-alnum-10', '10 位字母數字', 10, ALNUM, [LOWER, UPPER, DIGITS]),
    words(4, 'common-words-4'),
    chars('common-lower-8', '8 位小寫數字', 8, LOWER + DIGITS, [LOWER, DIGITS]),
    chars('common-digits-6', '6 位數字', 6, DIGITS),
  ]),
  category('symbols', '含特殊符號', '大寫、小寫、數字，再加上 !@#$%^&*-_=+?。', [
    chars('symbol-12', '12 位', 12, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('symbol-16', '16 位', 16, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('symbol-20', '20 位', 20, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('symbol-24', '24 位', 24, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('symbol-28', '28 位', 28, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
    chars('symbol-32', '32 位', 32, FULL, [LOWER, UPPER, DIGITS, SYMBOLS]),
  ]),
  category('readable', '易讀', '拿掉 0、O、o、1、I、l，抄寫時比較不容易看錯。', [
    chars('read-10', '10 位', 10, READABLE, [READ_LOWER, READ_UPPER, READ_DIGITS]),
    chars('read-12', '12 位', 12, READABLE, [READ_LOWER, READ_UPPER, READ_DIGITS]),
    chars('read-16', '16 位', 16, READABLE, [READ_LOWER, READ_UPPER, READ_DIGITS]),
    chars('read-20', '20 位', 20, READABLE, [READ_LOWER, READ_UPPER, READ_DIGITS]),
    chars('read-24', '24 位', 24, READABLE, [READ_LOWER, READ_UPPER, READ_DIGITS]),
  ]),
  category('alnum', '字母 + 數字', '大寫、小寫與數字都會出現。', [
    chars('alnum-8', '8 位', 8, ALNUM, [LOWER, UPPER, DIGITS]),
    chars('alnum-10', '10 位', 10, ALNUM, [LOWER, UPPER, DIGITS]),
    chars('alnum-12', '12 位', 12, ALNUM, [LOWER, UPPER, DIGITS]),
    chars('alnum-16', '16 位', 16, ALNUM, [LOWER, UPPER, DIGITS]),
    chars('alnum-20', '20 位', 20, ALNUM, [LOWER, UPPER, DIGITS]),
    chars('alnum-24', '24 位', 24, ALNUM, [LOWER, UPPER, DIGITS]),
  ]),
  category('letters', '純字母', '只有字母。小寫與大小寫混在一起，依強度由低到高排。', [
    chars('lower-8', '8 位小寫', 8, LOWER),
    chars('lower-10', '10 位小寫', 10, LOWER),
    chars('lower-12', '12 位小寫', 12, LOWER),
    chars('lower-14', '14 位小寫', 14, LOWER),
    chars('lower-16', '16 位小寫', 16, LOWER),
    chars('mixed-8', '8 位大小寫', 8, LETTERS, [LOWER, UPPER]),
    chars('mixed-10', '10 位大小寫', 10, LETTERS, [LOWER, UPPER]),
    chars('mixed-12', '12 位大小寫', 12, LETTERS, [LOWER, UPPER]),
    chars('mixed-16', '16 位大小寫', 16, LETTERS, [LOWER, UPPER]),
  ]),
  category('words', '好記詞組', '256 個英文單字，用連字號接起來，可以讀出來。', [
    words(4),
    words(5),
    words(6),
    words(7),
  ]),
  category('digits', '純數字', '只含 0–9。短的適合作 PIN，拉長才會變強。', [
    chars('digits-4', '4 位', 4, DIGITS),
    chars('digits-6', '6 位', 6, DIGITS),
    chars('digits-8', '8 位', 8, DIGITS),
    chars('digits-10', '10 位', 10, DIGITS),
    chars('digits-12', '12 位', 12, DIGITS),
    chars('digits-14', '14 位', 14, DIGITS),
    chars('digits-16', '16 位', 16, DIGITS),
  ]),
];

export const presets = categories.flatMap((group) => group.presets);

export function presetById(id) {
  return presets.find((preset) => preset.id === id) ?? null;
}
