<script setup>
import { reactive, useId } from 'vue';
import { PRIORITIES } from '../priorities.js';
import { toLocalInput, fromLocalInput } from '../time.js';

// Used twice: to add a new task, and to edit an existing one (when `task` is set).
const props = defineProps({
  task: { type: Object, default: null },
  submitLabel: { type: String, default: 'Add task' },
  busy: { type: Boolean, default: false },
});
const emit = defineEmits(['submit', 'cancel']);

const id = useId(); // keeps radio groups of several forms apart
const form = reactive({
  title: props.task?.title ?? '',
  priority: props.task?.priority ?? 'important',
  due: toLocalInput(props.task?.due_date),
});

function submit() {
  const title = form.title.trim();
  if (!title) return;
  emit('submit', { title, priority: form.priority, due_date: fromLocalInput(form.due) });
}

function reset() {
  form.title = '';
  form.priority = 'important';
  form.due = '';
}
defineExpose({ reset });
</script>

<template>
  <form class="task-form" @submit.prevent="submit">
    <input
      v-model="form.title"
      class="input title-input"
      type="text"
      maxlength="200"
      placeholder="What do you need to do?"
      aria-label="Task title"
      required
    />
    <div class="form-row">
      <div class="priority-picker" role="radiogroup" aria-label="Priority">
        <label
          v-for="p in PRIORITIES"
          :key="p.value"
          class="priority-option"
          :class="{ selected: form.priority === p.value }"
          :style="{ '--p': p.color }"
          :title="p.hint"
        >
          <input v-model="form.priority" type="radio" :name="`priority-${id}`" :value="p.value" />
          <span class="dot" aria-hidden="true"></span>{{ p.label }}
        </label>
      </div>
      <label class="due-field">
        <span>Deadline</span>
        <input v-model="form.due" class="input" type="datetime-local" aria-label="Deadline (optional)" />
        <button v-if="form.due" type="button" class="link-btn" @click="form.due = ''">clear</button>
      </label>
      <div class="form-actions">
        <button v-if="task" type="button" class="btn ghost" @click="emit('cancel')">Cancel</button>
        <button type="submit" class="btn primary" :disabled="busy || !form.title.trim()">{{ submitLabel }}</button>
      </div>
    </div>
  </form>
</template>
