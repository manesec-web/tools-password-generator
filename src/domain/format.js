export function characterClass(character) {
  if (character >= 'A' && character <= 'Z') return 'upper';
  if (character >= 'a' && character <= 'z') return 'lower';
  if (character >= '0' && character <= '9') return 'digit';
  return 'symbol';
}

export function formatBits(bits) {
  return `約 ${Math.round(bits)} bits`;
}

export function strengthRatio(bits) {
  return Math.min(1, Math.max(0, bits / 128));
}

export function strengthName(bits) {
  if (bits < 28) return '極弱';
  if (bits < 45) return '弱';
  if (bits < 65) return '中';
  if (bits < 90) return '強';
  return '極強';
}

export function formatWhen(timestamp, now = Date.now()) {
  const delta = Math.max(0, now - timestamp);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (delta < 45_000) return '剛剛';
  if (delta < hour) return `${Math.round(delta / minute)} 分鐘前`;
  if (delta < day) return `${Math.round(delta / hour)} 小時前`;
  if (delta < 7 * day) return `${Math.round(delta / day)} 天前`;
  return new Intl.DateTimeFormat('zh-Hant', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}
