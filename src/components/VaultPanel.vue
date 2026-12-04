<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { formatBits, formatWhen, strengthName } from '../domain/format.js';
import PasswordText from './PasswordText.vue';

const props = defineProps({
  entries: { type: Array, required: true },
  categories: { type: Array, required: true },
  filterId: { type: String, required: true },
  revealed: { type: Object, required: true },
  highlightedId: { type: String, default: '' },
  overlay: { type: Boolean, required: true },
  open: { type: Boolean, required: true },
  now: { type: Number, required: true },
});

const emit = defineEmits(['close', 'filter', 'copy', 'remove', 'clear', 'reveal']);

const panel = ref(null);
const closeButton = ref(null);
const confirming = ref(false);
const copiedId = ref('');
let copiedTimer = 0;

const shown = computed(() => {
  if (props.filterId === 'all') return props.entries;
  return props.entries.filter((entry) => entry.categoryId === props.filterId);
});

const counts = computed(() => {
  const map = { all: props.entries.length };
  for (const entry of props.entries) {
    map[entry.categoryId] = (map[entry.categoryId] ?? 0) + 1;
  }
  return map;
});

watch(
  () => props.entries.length,
  (length) => {
    if (length === 0) confirming.value = false;
  },
);

watch(
  () => props.overlay && props.open,
  async (isDialog) => {
    if (!isDialog) return;
    await nextTick();
    closeButton.value?.focus();
  },
);

watch(
  [() => props.highlightedId, () => props.open],
  async ([id, isOpen]) => {
    if (!id) return;
    if (props.overlay && !isOpen) return;
    await nextTick();
    const items = panel.value?.querySelectorAll('.entry[data-entry-id]') ?? [];
    const target = [...items].find((item) => item.dataset.entryId === id);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  },
);

function onKeydown(event) {
  if (!props.overlay || !props.open) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;
  const items = [...panel.value.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter(
    (item) => !item.disabled && item.tabIndex !== -1,
  );
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(copiedTimer);
});

function copyEntry(entry) {
  emit('copy', entry);
  copiedId.value = entry.id;
  window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    if (copiedId.value === entry.id) copiedId.value = '';
  }, 1200);
}

function mask() {
  return '•••• •••• ••••';
}
</script>

<template>
  <aside
    ref="panel"
    class="vault"
    :class="{ open: overlay && open }"
    :inert="overlay && !open"
    :role="overlay && open ? 'dialog' : 'complementary'"
    :aria-modal="overlay && open ? 'true' : undefined"
    aria-labelledby="vault-title"
  >
    <header class="vault-head">
      <div class="vault-title-row">
        <h2 id="vault-title">已保存</h2>
        <span class="vault-count">{{ entries.length }} 筆</span>
        <button
          v-if="overlay"
          ref="closeButton"
          type="button"
          class="vault-close"
          aria-label="關閉"
          @click="emit('close')"
        >
          <X :size="22" aria-hidden="true" />
        </button>
      </div>
      <p class="vault-note">只存在這個瀏覽器裡，沒有加密，也沒有上傳。</p>
      <div class="chips" role="toolbar" aria-label="依類別篩選">
        <button
          type="button"
          class="chip"
          :aria-pressed="filterId === 'all'"
          @click="emit('filter', 'all')"
        >
          全部 {{ counts.all }}
        </button>
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          class="chip"
          :aria-pressed="filterId === category.id"
          @click="emit('filter', category.id)"
        >
          {{ category.name }} {{ counts[category.id] ?? 0 }}
        </button>
      </div>
      <div class="vault-tools">
        <Transition name="fade-slide" mode="out-in">
          <div v-if="!confirming" key="idle" class="vault-tools-row">
            <button type="button" class="text-button" :disabled="entries.length === 0" @click="confirming = true">
              清空
            </button>
          </div>
          <div v-else key="confirm" class="vault-tools-row">
            <button type="button" class="text-button" @click="confirming = false">取消</button>
            <button type="button" class="text-button danger" @click="emit('clear')">確定清空</button>
          </div>
        </Transition>
      </div>
    </header>

    <div class="vault-list">
      <p v-if="shown.length === 0" class="empty">
        {{ entries.length === 0 ? '還沒有保存的密碼。點任一格，就會複製並出現在這裡。' : '這一類還沒有保存。' }}
      </p>
      <TransitionGroup v-else name="entry-list" tag="ol" class="vault-entries">
        <li
          v-for="entry in shown"
          :key="entry.id"
          :data-entry-id="entry.id"
          class="entry"
          :class="{ 'is-highlighted': highlightedId === entry.id }"
        >
          <div class="entry-head">
            <span class="entry-cat">{{ entry.categoryName }}</span>
            <span class="entry-label">{{ entry.label }}</span>
            <time class="entry-time" :datetime="new Date(entry.createdAt).toISOString()">
              {{ formatWhen(entry.createdAt, now) }}
            </time>
          </div>
          <p class="entry-grade">{{ strengthName(entry.bits) }} · {{ formatBits(entry.bits) }}</p>
          <p class="secret" :class="{ masked: !revealed[entry.id] }">
            <Transition name="secret-flip" mode="out-in">
              <span v-if="revealed[entry.id]" key="plain"><PasswordText :text="entry.password" /></span>
              <span v-else key="masked">{{ mask() }}</span>
            </Transition>
          </p>
          <div class="row-actions">
            <button
              type="button"
              :aria-pressed="Boolean(revealed[entry.id])"
              @click="emit('reveal', entry.id)"
            >
              {{ revealed[entry.id] ? '隱藏' : '顯示' }}
            </button>
            <button
              type="button"
              :class="{ 'is-copied': copiedId === entry.id }"
              @click="copyEntry(entry)"
            >
              {{ copiedId === entry.id ? '✓ 已複製' : '複製' }}
            </button>
            <button type="button" class="danger" @click="emit('remove', entry.id)">刪除</button>
          </div>
        </li>
      </TransitionGroup>
    </div>
  </aside>
</template>
