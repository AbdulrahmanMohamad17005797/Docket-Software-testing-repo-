import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { daysFromNow, makeTask } from '../test/fixtures';
import ProjectPulse from './ProjectPulse';

describe('v3 - ProjectPulse', () => {
  test('renders nothing when the project has no tasks', () => {
    const { container } = render(<ProjectPulse tasks={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('one beat per task with tone and blocked classes, plus an accessible readout', () => {
    const now = new Date();
    const tasks = [
      makeTask({ id: 'late', title: 'Late', status: 'To Do', dueDate: daysFromNow(-2) }),
      makeTask({ id: 'moving', title: 'Moving', status: 'In Progress', dueDate: daysFromNow(1) }),
      makeTask({ id: 'blocked', title: 'Blocked', status: 'To Do', dueDate: daysFromNow(2), blockedBy: ['moving'] }),
      makeTask({ id: 'done', title: 'Done', status: 'Done', dueDate: daysFromNow(-1), completedAt: daysFromNow(-1) }),
    ];
    const { container } = render(<ProjectPulse tasks={tasks} now={now} />);
    const strip = screen.getByRole('img', { name: 'Project pulse: 3 open, 1 late, 1 blocked, 1 done.' });
    expect(strip).toHaveClass('pulse__strip');
    const beats = container.querySelectorAll('.pulse__beat');
    expect(beats).toHaveLength(4);
    expect(container.querySelector('.pulse__beat--late')).not.toBeNull();
    expect(container.querySelector('.pulse__beat--doing')).not.toBeNull();
    expect(container.querySelector('.pulse__beat--todo.pulse__beat--blocked')).not.toBeNull();
    expect(container.querySelector('.pulse__beat--done')).not.toBeNull();
    expect(screen.getByText('Pulse')).toBeInTheDocument();
    expect(screen.getByText('1 blocked')).toBeInTheDocument();
  });

  test('does not show the blocked count when nothing is blocked', () => {
    const tasks = [makeTask({ id: 'a', status: 'To Do', dueDate: daysFromNow(3) })];
    render(<ProjectPulse tasks={tasks} now={new Date()} />);
    expect(screen.getByRole('img', { name: /0 blocked/ })).toBeInTheDocument();
    expect(screen.queryByText(/blocked/)).toBeNull();
  });
});
