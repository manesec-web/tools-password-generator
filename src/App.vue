<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import PasswordText from './components/PasswordText.vue';
import PresetBoard from './components/PresetBoard.vue';
import VaultPanel from './components/VaultPanel.vue';
import { categories, presets } from './domain/catalog.js';
import { findDuplicateEntry, generateNextPassword, generatePassword, resolvePickedPassword } from './domain/generate.js';
import { formatBits } from './domain/format.js';
import { copyText } from './browser/copy.js';
import { isInIframe } from './browser/iframe.js';
import { addEntry, clearEntries, deleteEntry, listEntries } from './browser/vault.js';
import { installMobileZoomGuard } from './browser/zoom-guard.js';

const inIframe = isInIframe();

const entries = ref([]);
const filterId = ref('all');
const vaultOpen = ref(false);
const overlay = ref(false);
const toast = ref('');
const toastKey = ref(0);
const last = ref(null);
const pending = ref({});
const rerolledId = ref('');
const refreshSpin = ref(false);
const latestPulsed = ref(false);
const recopied = ref(false);
const revealed = ref({});
const highlightedId = ref('');
const samples = ref({});
const now = ref(Date.now());
const nextRefreshAt = ref(Date.now() + 30_000);
const loadError = ref('');
const toggleButton = ref(null);
const theme = ref(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

const secondsLeft = computed(() => {
  const left = Math.ceil((nextRefreshAt.value - now.value) / 1000);
  return left > 0 ? left : 30;
});

const refreshProgress = computed(() => Math.max(0, Math.min(1, secondsLeft.value / 30)));

let toastTimer = 0;
let rerollTimer = 0;
let refreshSpinTimer = 0;
let latestPulseTimer = 0;
let recopyTimer = 0;
let clockTimer = 0;
let highlightTimer = 0;
let highlightFrame = 0;
let media;
let schemeMedia;
let stopZoomGuard = null;

function storedTheme() {
  try {
    const value = localStorage.getItem('mishu-theme');
    return value === 'light' || value === 'dark' ? value : '';
  } catch {
    return '';
  }
}

function paintTheme(next) {
  theme.value = next;
  document.documentElement.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    next === 'dark' ? '#1c1916' : '#e7e1d6',
  );
}

function toggleTheme() {
  const next = theme.value === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('mishu-theme', next);
  } catch {
    // 隱私模式寫不進去時，這一頁仍然切換。
  }
  paintTheme(next);
}

function syncSystemTheme() {
  if (storedTheme()) return;
  paintTheme(schemeMedia.matches ? 'dark' : 'light');
}

function notify(text) {
  toast.value = text;
  toastKey.value += 1;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = '';
  }, 2800);
}

function clearHighlight() {
  highlightedId.value = '';
  window.clearTimeout(highlightTimer);
  window.cancelAnimationFrame(highlightFrame);
}

function highlightEntry(id) {
  clearHighlight();
  highlightFrame = window.requestAnimationFrame(() => {
    highlightFrame = window.requestAnimationFrame(() => {
      highlightedId.value = id;
      highlightTimer = window.setTimeout(() => {
        if (highlightedId.value === id) highlightedId.value = '';
      }, 2200);
    });
  });
}

function animateReroll(presetId) {
  rerolledId.value = '';
  window.clearTimeout(rerollTimer);
  nextTick(() => {
    rerolledId.value = presetId;
    rerollTimer = window.setTimeout(() => {
      if (rerolledId.value === presetId) rerolledId.value = '';
    }, 360);
  });
}

function syncOverlay() {
  overlay.value = media.matches;
}

function refreshSamples() {
  const next = { ...samples.value };
  for (const preset of presets) {
    if (pending.value[preset.id]) continue;
    try {
      next[preset.id] = generatePassword(preset);
    } catch {
      // 這一格保留上一組，其他格照常換新。
    }
  }
  samples.value = next;
}

refreshSamples();

function refreshNow() {
  refreshSamples();
  const stamp = Date.now();
  now.value = stamp;
  nextRefreshAt.value = stamp + 30_000;
  refreshSpin.value = false;
  window.clearTimeout(refreshSpinTimer);
  nextTick(() => {
    refreshSpin.value = true;
    refreshSpinTimer = window.setTimeout(() => {
      refreshSpin.value = false;
    }, 460);
  });
}

function refreshPreset(preset) {
  if (pending.value[preset.id]) return;
  try {
    samples.value = { ...samples.value, [preset.id]: generatePassword(preset) };
    animateReroll(preset.id);
  } catch {
    notify('產生失敗。');
  }
}

function lockBody(locked) {
  document.body.classList.toggle('vault-lock', locked);
}

watch([overlay, vaultOpen], ([isOverlay, isOpen]) => {
  lockBody(isOverlay && isOpen);
});

onMounted(async () => {
  stopZoomGuard = installMobileZoomGuard();
  media = window.matchMedia('(max-width: 959px)');
  syncOverlay();
  media.addEventListener('change', syncOverlay);
  schemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
  schemeMedia.addEventListener('change', syncSystemTheme);
  clockTimer = window.setInterval(() => {
    const stamp = Date.now();
    now.value = stamp;
    if (stamp >= nextRefreshAt.value) refreshNow();
  }, 1000);
  try {
    entries.value = await listEntries();
  } catch {
    loadError.value = '讀不到已保存的密碼。產生與複製仍可使用。';
  }
});

onBeforeUnmount(() => {
  stopZoomGuard?.();
  stopZoomGuard = null;
  media?.removeEventListener('change', syncOverlay);
  schemeMedia?.removeEventListener('change', syncSystemTheme);
  window.clearTimeout(toastTimer);
  window.clearTimeout(rerollTimer);
  window.clearTimeout(refreshSpinTimer);
  window.clearTimeout(latestPulseTimer);
  window.clearTimeout(recopyTimer);
  window.clearInterval(clockTimer);
  clearHighlight();
  lockBody(false);
});

function resultMessage(copied, saved, duplicate = false) {
  if (duplicate && copied) return '已複製，這組密碼已存在，沒有重複保存。';
  if (duplicate) return '這組密碼已存在，沒有重複保存。剪貼簿無法使用，請在上方手動複製。';
  if (copied && saved) return '已複製，並保存到保險庫。';
  if (copied) return '已複製，但沒有保存成功。';
  if (saved) return '已保存。剪貼簿無法使用，請在上方手動複製。';
  return '沒有複製，也沒有保存。密碼顯示在上方。';
}

async function onPick(preset) {
  if (pending.value[preset.id]) return;
  pending.value = { ...pending.value, [preset.id]: true };
  let password = '';
  try {
    password = resolvePickedPassword(preset, samples.value[preset.id]);
  } catch {
    notify('產生失敗。');
    pending.value = { ...pending.value, [preset.id]: false };
    return;
  }

  if (samples.value[preset.id] !== password) {
    samples.value = { ...samples.value, [preset.id]: password };
  }

  const existing = findDuplicateEntry(entries.value, password);
  const duplicate = Boolean(existing);
  let saved = false;
  if (existing) {
    if (filterId.value !== 'all' && filterId.value !== existing.categoryId) {
      filterId.value = 'all';
    }
    revealed.value = { ...revealed.value, [existing.id]: true };
    highlightEntry(existing.id);
  } else {
    clearHighlight();
    try {
      const entry = await addEntry({
        password,
        presetId: preset.id,
        label: preset.label,
        categoryId: preset.categoryId,
        categoryName: preset.categoryName,
        bits: preset.bits,
      });
      entries.value = [entry, ...entries.value];
      revealed.value = { ...revealed.value, [entry.id]: true };
      saved = true;
    } catch {
      saved = false;
    }
  }

  let copied = false;
  try {
    await copyText(password);
    copied = true;
  } catch {
    copied = false;
  }

  last.value = {
    password,
    label: preset.label,
    categoryName: preset.categoryName,
    bits: preset.bits,
    presetId: preset.id,
    copied,
    saved,
    duplicate,
  };
  latestPulsed.value = false;
  window.clearTimeout(latestPulseTimer);
  nextTick(() => {
    latestPulsed.value = true;
    latestPulseTimer = window.setTimeout(() => {
      latestPulsed.value = false;
    }, 540);
  });
  notify(resultMessage(copied, saved, duplicate));
  try {
    const nextPassword = generateNextPassword(preset, password);
    samples.value = { ...samples.value, [preset.id]: nextPassword };
    animateReroll(preset.id);
  } catch {
    // 產生失敗時保留目前這一組，避免卡片空白。
  }
  pending.value = { ...pending.value, [preset.id]: false };
}

async function copyPassword(password) {
  try {
    await copyText(password);
    notify('已複製。這筆沒有重複保存。');
    return true;
  } catch {
    notify('複製失敗，請手動選取密碼。');
    return false;
  }
}

async function copyLatest() {
  if (!last.value) return;
  const copied = await copyPassword(last.value.password);
  last.value = { ...last.value, copied };
  if (copied) {
    recopied.value = true;
    window.clearTimeout(recopyTimer);
    recopyTimer = window.setTimeout(() => {
      recopied.value = false;
    }, 1200);
  }
}

async function onCopySaved(entry) {
  await copyPassword(entry.password);
}

async function onRemove(id) {
  try {
    await deleteEntry(id);
    entries.value = entries.value.filter((entry) => entry.id !== id);
    if (highlightedId.value === id) clearHighlight();
    if (revealed.value[id]) {
      const next = { ...revealed.value };
      delete next[id];
      revealed.value = next;
    }
  } catch {
    notify('刪除失敗。');
    try {
      entries.value = await listEntries();
    } catch {
      loadError.value = '讀不到已保存的密碼。';
    }
  }
}

async function onClear() {
  try {
    await clearEntries();
    entries.value = [];
    revealed.value = {};
    clearHighlight();
    notify('已清空。');
  } catch {
    notify('清空失敗。');
  }
}

function toggleReveal(id) {
  revealed.value = { ...revealed.value, [id]: !revealed.value[id] };
}

function openVault() {
  vaultOpen.value = true;
}

function closeVault() {
  vaultOpen.value = false;
  if (overlay.value) toggleButton.value?.focus();
}
</script>

<template>
  <div class="shell">
    <main class="board" :inert="overlay && vaultOpen">
      <header class="top">
        <div class="top-layout">
          <div class="brand">
            <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 2.5h7.5v19H7z" fill="none" stroke="currentColor" stroke-width="1.5" />
              <path d="M7 7h7.5M7 11.5h4.5M7 16h7.5" stroke="currentColor" stroke-width="1.5" />
            </svg>
            <div class="brand-copy">
              <p class="eyebrow">Password Generator</p>
              <h1>密尺</h1>
            </div>
          </div>
          <div class="secondary">
            <button ref="toggleButton" type="button" class="vault-toggle" @click="openVault">
              已保存
              <span :key="entries.length" class="count">{{ entries.length }}</span>
            </button>
            <button
              type="button"
              class="refresh"
              :class="{ 'is-spinning': refreshSpin, 'is-soon': secondsLeft <= 5 }"
              :style="{ '--progress': refreshProgress }"
              :aria-label="`${secondsLeft} 秒後換新`"
              @click="refreshNow"
            >
              <svg class="refresh-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle class="refresh-track" cx="22" cy="22" r="20.5" pathLength="100" />
                <circle class="refresh-arc" cx="22" cy="22" r="20.5" pathLength="100" />
              </svg>
              <span class="refresh-num">{{ secondsLeft }}</span>
            </button>
          </div>
          <div class="pin">
            <button
              type="button"
              class="theme"
              :aria-pressed="theme === 'dark'"
              :aria-label="theme === 'dark' ? '切換為淺色' : '切換為深色'"
              :title="theme === 'dark' ? '切換為淺色' : '切換為深色'"
              @click="toggleTheme"
            >
              <Transition name="icon-spin" mode="out-in">
                <svg v-if="theme === 'dark'" key="sun" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="currentColor" d="M12 6.934L13 4a1.055 1.055 0 1 0-2 0zM4 11a1.055 1.055 0 1 0 0 2l2.934-1zm8 6.066L11 20a1.055 1.055 0 1 0 2 0zm9.341-5.409A1.055 1.055 0 0 0 20 10.998l-2.934 1l2.934 1a1.057 1.057 0 0 0 1.341-1.341M5.636 7.05l2.781 1.367L7.05 5.636A1.057 1.057 0 1 0 5.636 7.05m-.483 10.382a1.057 1.057 0 0 0 1.896.932l1.367-2.781l-2.781 1.367a1.06 1.06 0 0 0-.482.482m13.21-.483l-2.781-1.367l1.367 2.781a1.056 1.056 0 1 0 1.414-1.414m.481-10.383a1.057 1.057 0 0 0-1.895-.933L15.58 8.416l2.782-1.368c.202-.1.375-.264.482-.482M12 7.5c-2.481 0-4.5 2.019-4.5 4.5s2.019 4.5 4.5 4.5s4.5-2.019 4.5-4.5s-2.019-4.5-4.5-4.5" />
                </svg>
                <svg v-else key="moon" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="currentColor" d="M10.5 20c-.861 0-1.71-.151-2.523-.451l-1.317-.485l.89-1.087c1.275-1.56 1.95-3.454 1.95-5.477s-.675-3.917-1.951-5.477l-.89-1.087l1.317-.485A7.3 7.3 0 0 1 10.5 5c4.136 0 7.5 3.364 7.5 7.5S14.636 20 10.5 20m-.509-2.024q.254.024.509.024c3.032 0 5.5-2.468 5.5-5.5a5.507 5.507 0 0 0-6.009-5.476c.991 1.645 1.509 3.511 1.509 5.476s-.518 3.831-1.509 5.476" />
                </svg>
              </Transition>
            </button>
            <a class="portal" href="/" aria-label="返回應用首頁" title="返回應用首頁">
              <X v-if="inIframe" :size="22" aria-hidden="true" />
              <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="5" r="1" />
                <circle cx="19" cy="5" r="1" />
                <circle cx="5" cy="5" r="1" />
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
                <circle cx="12" cy="19" r="1" />
                <circle cx="19" cy="19" r="1" />
                <circle cx="5" cy="19" r="1" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      <p class="lede">
        <span>每一格都顯示密碼。</span>
        <span>每 30 秒全部換新。</span>
        <span>點一下複製並保存那一格的密碼。</span>
        <span>保存後會自動切換成新的一張。</span>
        <span>右鍵只換這一格的密碼。</span>
        <span>常見組合在最上面，其餘由強到弱。</span>
        <span>格上的 bits 是強度。</span>
      </p>
      <p class="class-legend" aria-label="字元顏色">
        <span class="char-upper">大寫</span>
        <span class="char-lower">小寫</span>
        <span class="char-digit">數字</span>
        <span class="char-symbol">符號</span>
      </p>
      <p v-if="loadError" class="load-error" role="alert">{{ loadError }}</p>

      <Transition name="latest-pop">
        <section v-if="last" class="latest" :class="{ 'is-pulsed': latestPulsed }" aria-labelledby="latest-title">
          <div class="latest-copy">
            <p id="latest-title" class="eyebrow">剛剛選取</p>
            <p class="latest-meta">{{ last.categoryName }} · {{ last.label }} · {{ formatBits(last.bits) }}</p>
          </div>
          <p :key="last.password" class="latest-pass"><PasswordText :text="last.password" /></p>
          <div class="latest-row">
            <p class="latest-state">
              {{ last.copied ? '已放入剪貼簿。' : '剪貼簿無法使用，請選取上面的密碼。' }}
              {{ last.duplicate ? '已在已保存中，沒有重複保存。' : last.saved ? '已寫進已保存。' : '沒有寫進已保存。' }}
            </p>
            <button type="button" class="ghost" :class="{ 'is-copied': recopied }" @click="copyLatest">
              {{ recopied ? '✓ 已複製' : '再複製' }}
            </button>
          </div>
        </section>
      </Transition>

      <PresetBoard
        :categories="categories"
        :pending="pending"
        :rerolled-id="rerolledId"
        :samples="samples"
        @pick="onPick"
        @refresh="refreshPreset"
      />

      <p class="footnote">
        <span>共 {{ presets.length }} 格。</span>
        <span>密碼在這台裝置上產生，</span>
        <span>用的是瀏覽器的加密亂數。</span>
        <span>清掉這個網站的資料，保存的密碼就會消失。</span>
      </p>
      <footer class="credit">
        Build with <span class="heart">❤</span> by Mane
      </footer>
    </main>

    <VaultPanel
      :entries="entries"
      :categories="categories"
      :filter-id="filterId"
      :revealed="revealed"
      :highlighted-id="highlightedId"
      :overlay="overlay"
      :open="vaultOpen"
      :now="now"
      @close="closeVault"
      @filter="filterId = $event"
      @copy="onCopySaved"
      @remove="onRemove"
      @clear="onClear"
      @reveal="toggleReveal"
    />
  </div>

  <div class="toast-region" role="status" aria-live="polite">
    <Transition name="toast-pop" mode="out-in">
      <p v-if="toast" :key="toastKey" class="toast">{{ toast }}</p>
    </Transition>
  </div>
</template>
