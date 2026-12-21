// The four priority groups, in the default sort order.
export const PRIORITIES = [
  { value: 'urgent', label: 'Urgent', color: '#c2362b', hint: 'The deadline is a few days away' },
  { value: 'important', label: 'Important', color: '#b8720a', hint: 'Matters a lot, but the deadline is not close yet' },
  { value: 'low', label: 'Low priority', color: '#3a6ea5', hint: 'Good to finish, nothing breaks if it waits a week' },
  { value: 'long_term', label: 'Long-term', color: '#3f8458', hint: 'A big goal with weeks or months to finish' },
];

export const PRIORITY_BY_VALUE = Object.fromEntries(PRIORITIES.map((p) => [p.value, p]));
