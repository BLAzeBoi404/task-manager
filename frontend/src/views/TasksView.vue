<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { api } from '../api.js';
import { PRIORITIES } from '../priorities.js';
import TaskForm from '../components/TaskForm.vue';
import TaskItem from '../components/TaskItem.vue';

const tasks = ref([]);
const loading = ref(true);
const error = ref('');
const busy = ref(false);
const sort = ref('priority'); // priority | due | created (sorted by the API)
const filter = ref(''); // '' = all priorities (filtered by the API)
const hideDone = ref(false);
const editingId = ref(null);
const addForm = ref(null);
const now = ref(Date.now()); // refreshed every minute for "in 2 days" labels
let timer;

async function load() {
  try {
    tasks.value = await api.listTasks({ sort: sort.value, priority: filter.value });
    error.value = '';
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

watch([sort, filter], load);
onMounted(() => {
  load();
  timer = setInterval(() => {
    now.value = Date.now();
  }, 60 * 1000);
});
onUnmounted(() => clearInterval(timer));

const visible = computed(() => (hideDone.value ? tasks.value.filter((t) => !t.done) : tasks.value));

// With the default sort the list is split into the four priority groups.
const groups = computed(() => {
  if (sort.value !== 'priority') return [{ key: 'all', tasks: visible.value }];
  return PRIORITIES.map((p) => ({
    key: p.value,
    label: p.label,
    color: p.color,
    tasks: visible.value.filter((t) => t.priority === p.value),
  })).filter((g) => g.tasks.length > 0);
});

async function run(action) {
  busy.value = true;
  try {
    await action();
    await load();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

const addTask = (payload) =>
  run(async () => {
    await api.createTask(payload);
    addForm.value?.reset();
  });

const saveEdit = (task, payload) =>
  run(async () => {
    await api.updateTask(task.id, payload);
    editingId.value = null;
  });

const toggleDone = (task) => run(() => api.updateTask(task.id, { done: !task.done }));

const remove = (task) => {
  if (!window.confirm(`Delete "${task.title}"?`)) return;
  run(() => api.deleteTask(task.id));
};
</script>

<template>
  <section class="card">
    <h2 class="card-title">New task</h2>
    <TaskForm ref="addForm" :busy="busy" @submit="addTask" />
  </section>

  <section class="toolbar" aria-label="Filter and sort">
    <div class="chips">
      <button type="button" class="chip" :class="{ active: filter === '' }" @click="filter = ''">All</button>
      <button
        v-for="p in PRIORITIES"
        :key="p.value"
        type="button"
        class="chip"
        :class="{ active: filter === p.value }"
        :style="{ '--p': p.color }"
        @click="filter = p.value"
      >
        <span class="dot" aria-hidden="true"></span>{{ p.label }}
      </button>
    </div>
    <div class="toolbar-right">
      <label class="inline-label"><input v-model="hideDone" type="checkbox" /> Hide done</label>
      <label class="inline-label">
        Sort
        <select v-model="sort" class="input select">
          <option value="priority">Priority, then deadline</option>
          <option value="due">Nearest deadline</option>
          <option value="created">Newest first</option>
        </select>
      </label>
    </div>
  </section>

  <p v-if="error" class="error" role="alert">{{ error }}</p>
  <p v-if="loading" class="muted">Loading tasks…</p>
  <p v-else-if="visible.length === 0 && !error" class="empty">No tasks here. Add one above.</p>

  <div v-for="g in groups" :key="g.key" class="group">
    <h3 v-if="g.label" class="group-title" :style="{ '--p': g.color }">
      <span class="dot" aria-hidden="true"></span>{{ g.label }}
      <span class="count">{{ g.tasks.length }}</span>
    </h3>
    <ul class="task-list">
      <template v-for="t in g.tasks" :key="t.id">
        <li v-if="editingId === t.id" class="task editing">
          <TaskForm :task="t" submit-label="Save" :busy="busy" @submit="(p) => saveEdit(t, p)" @cancel="editingId = null" />
        </li>
        <TaskItem v-else :task="t" :now="now" @toggle="toggleDone(t)" @edit="editingId = t.id" @delete="remove(t)" />
      </template>
    </ul>
  </div>
</template>
