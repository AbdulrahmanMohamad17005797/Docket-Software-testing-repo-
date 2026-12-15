import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/*
 * Write-path load test: create a task, then delete it again (manager only).
 *
 * Every iteration cleans up after itself, so the database does not grow.
 * It still writes to the real database, so only run it against production when
 * that is acceptable, or point BASE_URL at a local backend.
 *
 *   k6 run perf/k6-write.js
 *   k6 run -e BASE_URL=http://localhost:5000 -e VUS=5 perf/k6-write.js
 */

const BASE_URL = (__ENV.BASE_URL || 'https://docket-lac.vercel.app').replace(/\/+$/, '');
const EMAIL = __ENV.EMAIL || 'manager@example.com';
const PASSWORD = __ENV.PASSWORD || 'password123';
const VUS = Number(__ENV.VUS || 3);
const DURATION = __ENV.DURATION || '20s';

const writeFailures = new Rate('write_failures');
const createLatency = new Trend('create_task_duration', true);
const deleteLatency = new Trend('delete_task_duration', true);

export const options = {
  scenarios: {
    writes: { executor: 'constant-vus', vus: VUS, duration: DURATION },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    write_failures: ['rate<0.01'],
    create_task_duration: ['p(95)<2500'],
    delete_task_duration: ['p(95)<2500'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  const login = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'POST /api/auth/login' } },
  );
  check(login, { 'setup: login returns 200': (r) => r.status === 200 });

  const token = login.json('token');
  const headers = { Authorization: `Bearer ${token}` };
  const projects = http.get(`${BASE_URL}/api/projects`, { headers, tags: { name: 'GET /api/projects' } }).json();
  const project = projects[0];

  return {
    token,
    projectId: project.id,
    assigneeId: project.members[0].id,
    dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
  };
}

export default function (data) {
  const headers = { Authorization: `Bearer ${data.token}`, 'Content-Type': 'application/json' };
  const title = `k6 write ${__VU}-${__ITER}-${Date.now()}`;

  const created = http.post(
    `${BASE_URL}/api/tasks`,
    JSON.stringify({
      projectId: data.projectId,
      title,
      assigneeId: data.assigneeId,
      dueDate: data.dueDate,
      priority: 'medium',
    }),
    { headers, tags: { name: 'POST /api/tasks' } },
  );
  const createOk = check(created, { 'create task: 201': (r) => r.status === 201 });
  writeFailures.add(!createOk);
  createLatency.add(created.timings.duration);

  const id = createOk ? created.json('id') : null;
  if (id) {
    const removed = http.del(`${BASE_URL}/api/tasks/${id}`, null, {
      headers,
      tags: { name: 'DELETE /api/tasks/:id' },
    });
    const deleteOk = check(removed, { 'delete task: 204': (r) => r.status === 204 });
    writeFailures.add(!deleteOk);
    deleteLatency.add(removed.timings.duration);
  }

  sleep(1);
}
