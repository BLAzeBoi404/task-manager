<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import LiveClock from './components/LiveClock.vue';
import TasksView from './views/TasksView.vue';
import CalendarView from './views/CalendarView.vue';
import { api } from './api.js';

const tab = ref(window.location.hash === '#calendar' ? 'calendar' : 'tasks');
function selectTab(name) {
  tab.value = name;
  window.history.replaceState(null, '', `#${name}`);
}

// The footer polls /api/health every 10 seconds. It shows which backend
// container answered and whether that container can reach the database.
const health = ref(null);
let timer;
async function checkHealth() {
  try {
    health.value = await api.health();
  } catch (e) {
    health.value = { status: 'error', error: e.message };
  }
}
onMounted(() => {
  checkHealth();
  timer = setInterval(checkHealth, 10 * 1000);
});
onUnmounted(() => clearInterval(timer));

const statusText = computed(() => {
  const h = health.value;
  if (!h) return 'Checking the API…';
  if (h.status === 'ok') return `API online · backend container ${h.container} · database reachable`;
  if (h.container) return `API online · backend container ${h.container} · database unreachable`;
  return `API unreachable (${h.error || 'no response'})`;
});
const statusClass = computed(() => {
  const h = health.value;
  if (!h) return '';
  if (h.status === 'ok') return 'ok';
  return h.container ? 'warn' : 'down';
});
</script>

<template>
  <div class="page">
    <header class="header">
      <div>
        <h1 class="brand">Task Manager</h1>
        <p class="tagline">Tasks with timestamps, a calendar and four priority levels</p>
      </div>
      <LiveClock />
    </header>

    <nav class="tabs" aria-label="Views">
      <button type="button" class="tab" :class="{ active: tab === 'tasks' }" @click="selectTab('tasks')">Tasks</button>
      <button type="button" class="tab" :class="{ active: tab === 'calendar' }" @click="selectTab('calendar')">
        Calendar
      </button>
    </nav>

    <main>
      <TasksView v-if="tab === 'tasks'" />
      <CalendarView v-else />
    </main>

    <footer class="footer">
      <span class="status" :class="statusClass"><span class="status-dot" aria-hidden="true"></span>{{ statusText }}</span>
      <span>Basics of Virtualization · Lytvyn &amp; Arbuzov</span>
    </footer>
  </div>
</template>
