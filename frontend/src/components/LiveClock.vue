<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { localTimeZone, utcOffsetLabel } from '../time.js';

// Ticks once a second in the browser, so it always shows the user's local time.
const now = ref(new Date());
let timer;
onMounted(() => {
  timer = setInterval(() => {
    now.value = new Date();
  }, 1000);
});
onUnmounted(() => clearInterval(timer));

const time = computed(() => now.value.toLocaleTimeString('en-GB', { hour12: false }));
const date = computed(() =>
  now.value.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
);
const zone = computed(() => `${localTimeZone} · ${utcOffsetLabel(now.value)}`);
</script>

<template>
  <div class="clock">
    <div class="clock-time">{{ time }}</div>
    <div class="clock-date">{{ date }}</div>
    <div class="clock-zone">{{ zone }}</div>
  </div>
</template>
