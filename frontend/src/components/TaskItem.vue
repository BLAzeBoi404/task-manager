<script setup>
import { computed } from 'vue';
import { PRIORITY_BY_VALUE } from '../priorities.js';
import { formatDateTime, relativeTo } from '../time.js';

const props = defineProps({
  task: { type: Object, required: true },
  now: { type: Number, required: true },
});
const emit = defineEmits(['toggle', 'edit', 'delete']);

const priority = computed(() => PRIORITY_BY_VALUE[props.task.priority]);
const overdue = computed(
  () => Boolean(props.task.due_date) && !props.task.done && new Date(props.task.due_date).getTime() < props.now,
);
</script>

<template>
  <li class="task" :class="{ done: task.done, overdue }" :style="{ '--p': priority.color }">
    <input
      type="checkbox"
      class="check"
      :checked="task.done"
      :aria-label="`Mark '${task.title}' as ${task.done ? 'not done' : 'done'}`"
      @change="emit('toggle')"
    />
    <div class="task-body">
      <div class="task-title">{{ task.title }}</div>
      <div class="task-meta">
        <span class="badge"><span class="dot" aria-hidden="true"></span>{{ priority.label }}</span>
        <span>Added {{ formatDateTime(task.created_at) }}</span>
        <span v-if="task.due_date" class="due">
          Due {{ formatDateTime(task.due_date) }}
          <em>({{ overdue ? 'overdue, ' : '' }}{{ relativeTo(task.due_date, now) }})</em>
        </span>
        <span v-else class="muted">No deadline</span>
      </div>
    </div>
    <div class="task-actions">
      <button type="button" class="link-btn" @click="emit('edit')">Edit</button>
      <button type="button" class="link-btn danger" @click="emit('delete')">Delete</button>
    </div>
  </li>
</template>
