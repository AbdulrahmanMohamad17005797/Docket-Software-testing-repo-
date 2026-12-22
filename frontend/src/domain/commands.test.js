import { describe, expect, test } from 'vitest';
import { filterPalette } from './commands';

const items = [
  { id: 'view-board', label: 'Go to Board', group: 'Views' },
  { id: 'task-1', label: 'Write launch docs', group: 'Tasks', hint: 'Alice Member · To Do', keywords: ['docs', 'handbook'] },
  { id: 'task-2', label: 'Design banner', group: 'Tasks', hint: 'Bob Member · In progress', keywords: ['art'] },
  { id: 'action-share', label: 'Share project', group: 'Actions', keywords: ['link public'] },
];

describe('v2 - command palette matching', () => {
  test('an empty or blank query returns every item in its original order', () => {
    expect(filterPalette(items, '')).toEqual(items);
    expect(filterPalette(items, '   ')).toEqual(items);
  });

  test('matches case-insensitively across label, group, hint and keywords', () => {
    expect(filterPalette(items, 'BOARD').map((i) => i.id)).toEqual(['view-board']);
    expect(filterPalette(items, 'handbook').map((i) => i.id)).toEqual(['task-1']);
    expect(filterPalette(items, 'bob').map((i) => i.id)).toEqual(['task-2']);
    expect(filterPalette(items, 'actions').map((i) => i.id)).toEqual(['action-share']);
  });

  test('every word of the query must match (AND)', () => {
    expect(filterPalette(items, 'write alice').map((i) => i.id)).toEqual(['task-1']);
    expect(filterPalette(items, 'write bob')).toEqual([]);
  });

  test('no match returns an empty list and the input is not modified', () => {
    const copy = [...items];
    expect(filterPalette(items, 'zzz')).toEqual([]);
    expect(items).toEqual(copy);
  });
});
