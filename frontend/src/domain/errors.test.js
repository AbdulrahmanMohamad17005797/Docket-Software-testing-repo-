import { describe, expect, test } from 'vitest';
import { fieldForError } from './errors';

describe('mapping backend validation messages to form fields', () => {
  test.each([
    ['Title is required', 'title'],
    ['A valid due date is required', 'dueDate'],
    ['Due date cannot be in the past', 'dueDate'],
    ['Assignee must be a member of the project', 'assigneeId'],
    ['Priority must be low, medium or high', 'priority'],
    ['Recurrence must be none, daily or weekly', 'recurrence'],
  ])('%s -> %s', (message, field) => expect(fieldForError(message)).toBe(field));

  test('an unrelated or missing message maps to no field', () => {
    expect(fieldForError('Cannot reach the server.')).toBeNull();
    expect(fieldForError()).toBeNull();
  });
});
