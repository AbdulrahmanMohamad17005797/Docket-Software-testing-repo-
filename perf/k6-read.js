import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/*
 * Read-only load test for the Docket API.
 *
 * It logs in once in setup(), then every virtual user repeats the reads a real
 * person makes: open the docket, open a project, open a task, check the inbox,
 * open the report. Nothing is written, so it is safe to point at production.
 *
 *   k6 run perf/k6-read.js                                  # smoke, live URL
 *   k6 run -e SCENARIO=load perf/k6-read.js                 # 10 users
 *   k6 run -e BASE_URL=http://localhost:5000 perf/k6-read.js
 *
 * SCENARIO: smoke (1 user) | load (10 users) | stress (25 -> 50 users)
 */

const BASE_URL = (__ENV.BASE_URL || 'https://docket-lac.vercel.app').replace(/\/+$/, '');
const EMAIL = __ENV.EMAIL || 'manager@example.com';
const PASSWORD = __ENV.PASSWORD || 'password123';
const SCENARIO = __ENV.SCENARIO || 'smoke';

const readFailures = new Rate('read_failures');
const apiLatency = new Trend('api_latency', true);

const profiles = {
  smoke: { executor: 'constant-vus', vus: 1, duration: '30s' },
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 10 },
      { duration: '1m', target: 10 },
      { duration: '15s', target: 0 },
    ],
    gracefulRampDown: '10s',
  },
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 25 },
      { duration: '1m', target: 25 },
      { duration: '30s', target: 50 },
      { duration: '1m', target: 50 },
      { duration: '20s', target: 0 },
    ],
    gracefulRampDown: '10s',
  },
};

export const options = {
  scenarios: { [SCENARIO]: profiles[SCENARIO] },
  thresholds: {
    http_req_failed: ['rate<0.01'], // < 1 % errors
    http_req_duration: ['p(95)<2000', 'p(99)<4000'], // Vercel cold starts included
    read_failures: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// Runs once, before the load. Returns the ids every virtual user needs.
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
  check(projects, { 'setup: the seeded project exists': (p) => Array.isArray(p) && p.length > 0 });
  const projectId = projects[0].id;

  const tasks = http
    .get(`${BASE_URL}/api/projects/${projectId}/tasks`, { headers, tags: { name: 'GET /api/projects/:id/tasks' } })
    .json();
  const taskIds = (tasks || []).map((t) => t.id);

  return { token, projectId, taskIds };
}

export default function (data) {
  const headers = { Authorization: `Bearer ${data.token}` };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // 1. the docket: every project the user belongs to
  let res = http.get(`${BASE_URL}/api/projects`, { headers, tags: { name: 'GET /api/projects' } });
  check(res, { 'projects: 200': (r) => r.status === 200 });
  readFailures.add(res.status !== 200);
  apiLatency.add(res.timings.duration);

  // 2. the tasks of the project
  res = http.get(`${BASE_URL}/api/projects/${data.projectId}/tasks`, {
    headers,
    tags: { name: 'GET /api/projects/:id/tasks' },
  });
  check(res, { 'tasks: 200': (r) => r.status === 200 });
  readFailures.add(res.status !== 200);
  apiLatency.add(res.timings.duration);

  // 3. open one task and read its comments (FR3)
  if (data.taskIds.length > 0) {
    res = http.get(`${BASE_URL}/api/tasks/${pick(data.taskIds)}/comments`, {
      headers,
      tags: { name: 'GET /api/tasks/:id/comments' },
    });
    check(res, { 'comments: 200': (r) => r.status === 200 });
    readFailures.add(res.status !== 200);
    apiLatency.add(res.timings.duration);
  }

  // 4. the inbox (FR4)
  res = http.get(`${BASE_URL}/api/notifications`, { headers, tags: { name: 'GET /api/notifications' } });
  check(res, { 'notifications: 200': (r) => r.status === 200 });
  readFailures.add(res.status !== 200);
  apiLatency.add(res.timings.duration);

  // 5. the manager report (FR6, manager only)
  res = http.get(`${BASE_URL}/api/projects/${data.projectId}/report`, {
    headers,
    tags: { name: 'GET /api/projects/:id/report' },
  });
  check(res, { 'report: 200': (r) => r.status === 200 });
  readFailures.add(res.status !== 200);
  apiLatency.add(res.timings.duration);

  // a person does not hammer the server; think for 1-2 s between screens
  sleep(1 + Math.random());
}
