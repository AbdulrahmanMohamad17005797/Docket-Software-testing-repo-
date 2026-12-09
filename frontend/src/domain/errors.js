// The API reports validation problems as a single message; this finds the field it is about,
// so the error can be shown next to that field and announced with it.
const RULES = [
  [/title/i, 'title'],
  [/due date/i, 'dueDate'],
  [/assignee|member of the project/i, 'assigneeId'],
  [/priority/i, 'priority'],
  [/recurrence/i, 'recurrence'],
];

export function fieldForError(message = '') {
  const match = RULES.find(([pattern]) => pattern.test(message));
  return match ? match[1] : null;
}
