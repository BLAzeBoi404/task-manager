<script setup>
import { ref } from 'vue';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import { api } from '../api.js';
import { PRIORITIES, PRIORITY_BY_VALUE } from '../priorities.js';
import { formatDateTime } from '../time.js';

const error = ref('');
const selected = ref(null);

// Each task becomes up to two calendar entries:
// a dot on the day it was created, and a filled bar on its due date.
function toEvents(tasks) {
  const events = [];
  for (const t of tasks) {
    const color = PRIORITY_BY_VALUE[t.priority].color;
    const doneClass = t.done ? ['ev-done'] : [];
    events.push({
      id: `created-${t.id}`,
      title: `Added: ${t.title}`,
      start: t.created_at,
      color,
      display: 'list-item',
      classNames: ['ev-created', ...doneClass],
      extendedProps: { task: t, kind: 'created' },
    });
    if (t.due_date) {
      events.push({
        id: `due-${t.id}`,
        title: `Due: ${t.title}`,
        start: t.due_date,
        backgroundColor: color,
        borderColor: color,
        textColor: '#ffffff',
        display: 'block',
        classNames: ['ev-due', ...doneClass],
        extendedProps: { task: t, kind: 'due' },
      });
    }
  }
  return events;
}

const calendarOptions = {
  plugins: [dayGridPlugin, listPlugin],
  initialView: 'dayGridMonth',
  firstDay: 1, // weeks start on Monday
  height: 'auto',
  dayMaxEvents: 4,
  headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,listWeek' },
  buttonText: { today: 'Today', month: 'Month', list: 'Week list' },
  eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
  // FullCalendar calls this whenever the visible range changes and passes
  // the range in local time. The API returns tasks created or due in it.
  events(info, success, failure) {
    api
      .listTasks({ from: info.startStr, to: info.endStr, sort: 'due' })
      .then((tasks) => {
        error.value = '';
        success(toEvents(tasks));
      })
      .catch((e) => {
        error.value = e.message;
        failure(e);
      });
  },
  eventClick(info) {
    selected.value = info.event.extendedProps.task;
  },
};
</script>

<template>
  <section class="card calendar-card">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <FullCalendar :options="calendarOptions" />

    <div class="legend">
      <span><span class="legend-dot"></span> Day the task was added</span>
      <span><span class="legend-bar"></span> Deadline</span>
      <span v-for="p in PRIORITIES" :key="p.value" :style="{ '--p': p.color }">
        <span class="dot" aria-hidden="true"></span>{{ p.label }}
      </span>
    </div>
  </section>

  <section v-if="selected" class="card details" :style="{ '--p': PRIORITY_BY_VALUE[selected.priority].color }">
    <div class="details-head">
      <h2 class="card-title">{{ selected.title }}</h2>
      <button type="button" class="link-btn" @click="selected = null">Close</button>
    </div>
    <dl>
      <dt>Priority</dt>
      <dd><span class="badge"><span class="dot"></span>{{ PRIORITY_BY_VALUE[selected.priority].label }}</span></dd>
      <dt>Added</dt>
      <dd>{{ formatDateTime(selected.created_at) }}</dd>
      <dt>Due</dt>
      <dd>{{ selected.due_date ? formatDateTime(selected.due_date) : 'No deadline' }}</dd>
      <dt>Status</dt>
      <dd>{{ selected.done ? 'Done' : 'Open' }}</dd>
    </dl>
  </section>
</template>
