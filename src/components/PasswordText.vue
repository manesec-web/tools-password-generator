<script setup>
import { computed } from 'vue';
import { characterClass } from '../domain/format.js';

const props = defineProps({
  text: { type: String, default: '' },
});

const characters = computed(() => [...props.text]);
</script>

<template>
  <span class="password-text"><span v-for="(character, index) in characters" :key="index" :class="'char-' + characterClass(character)">{{ character }}</span></span>
</template>
