<script setup>
import { formatBits, strengthName, strengthRatio } from '../domain/format.js';
import PasswordText from './PasswordText.vue';

defineProps({
  categories: { type: Array, required: true },
  pending: { type: Object, required: true },
  flashedId: { type: String, default: '' },
  rerolledId: { type: String, default: '' },
  samples: { type: Object, required: true },
});

defineEmits(['pick', 'refresh']);

function rangeLabel(category) {
  const bits = category.presets.map((preset) => preset.bits);
  const low = strengthName(Math.min(...bits));
  const high = strengthName(Math.max(...bits));
  return low === high ? low : `${low} → ${high}`;
}
</script>

<template>
  <div class="board-list">
    <section
      v-for="(category, categoryIndex) in categories"
      :key="category.id"
      class="category"
      :style="{ '--ci': categoryIndex }"
    >
      <div class="category-body">
        <header class="category-head">
          <div class="category-title">
            <h2>{{ category.name }}</h2>
            <p class="range">{{ rangeLabel(category) }}</p>
          </div>
          <p class="blurb">{{ category.blurb }}</p>
        </header>
        <div class="preset-grid">
          <button
            v-for="preset in category.presets"
            :key="preset.id"
            type="button"
            class="preset"
            :class="{ 'is-last': flashedId === preset.id, 'is-rerolled': rerolledId === preset.id }"
            :style="{ '--p': strengthRatio(preset.bits) }"
            :disabled="pending[preset.id]"
            :aria-busy="pending[preset.id] ? 'true' : 'false'"
            @click="$emit('pick', preset)"
            @contextmenu.prevent="$emit('refresh', preset)"
          >
            <span class="preset-top">
              <span class="preset-label">{{ preset.label }}</span>
              <span class="grade">{{ strengthName(preset.bits) }}</span>
            </span>
            <span :key="samples[preset.id]" class="preset-pass"><PasswordText :text="samples[preset.id] || ''" /></span>
            <span class="preset-bits">{{ formatBits(preset.bits) }}</span>
            <span class="meter" aria-hidden="true"><span class="meter-fill"></span></span>
            <span class="preset-action">
              <strong>{{ pending[preset.id] ? '處理中' : flashedId === preset.id ? '✓ 已複製' : '複製並保存' }}</strong>
            </span>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
