'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createAuth } = require('../src/auth.js');
const { createRoutes } = require('../src/routes.js');
const { createStore } = require('../src/store.js');
const { startDatabase } = require('./support/database.js');

const PASSWORD = '벧엘-correct-horse';
const valid = { date: '2026-12-27', bill100: '2', bill5: '1', chequeCount: '1', chequeAmount: '50.25', counter1: '김철수', counter2: '이영희' };

let database;
let store;
test.before(async () => {
  database = await startDatabase();
  store = createStore(database.url);
});
test.after(async () => {
  await store.pool.end();
  await database.stop();
});

async function start(t, routeStore = store) {
  await store.list(); // creates the tables
  await store.pool.query('TRUNCATE offerings, login_attempts');
  const auth = createAuth(PASSWORD, { secureCookie: true });
  const app = express().use('/api', createRoutes({ store: routeStore, auth, clientAddress: () => 'test' }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const cookie = auth.sessionCookie().split(';')[0];
  const request = (path, { body, headers = { cookie } } = {}) =>
    fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { auth, request, save: (body, headers) => request('/offerings', { body, headers }) };
}

test('saves a record, ignoring totals sent by the browser', async (t) => {
  const { save } = await start(t);
  const response = await save({ ...valid, total: 99999999, billsTotal: 1 });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { date: '2026-12-27', total: 25525 });
  const [record, ...others] = await store.list();
  assert.equal(others.length, 0);
  assert.match(record.savedAt, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  delete record.savedAt;
  assert.deepEqual(record, {
    date: '2026-12-27', bills: { 100: 2, 50: 0, 20: 0, 10: 0, 5: 1 }, billsTotal: 20500,
    chequeCount: 1, chequeCents: 5025, total: 25525, counter1: '김철수', counter2: '이영희',
  });
});

test('rejects invalid submissions without saving', async (t) => {
  const { save } = await start(t);
  const response = await save({ ...valid, counter1: ' ', bill100: '-1' });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['bill100', 'counter1']);
  assert.equal((await save('{broken')).status, 400);
  assert.equal((await store.list()).length, 0);
});

test('a repeated date needs confirmation', async (t) => {
  const { save } = await start(t);
  await save(valid);
  const response = await save(valid);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).existing, 1);
  assert.equal((await save({ ...valid, confirmDuplicate: 'yes' })).status, 409);
  assert.equal((await store.list()).length, 1);
  assert.equal((await save({ ...valid, confirmDuplicate: true })).status, 201);
  assert.equal((await save({ ...valid, date: '2027-01-03' })).status, 201);
  assert.equal((await store.list()).length, 3);
});

test('the largest amounts are stored exactly', async (t) => {
  const { save } = await start(t);
  const max = Object.fromEntries([100, 50, 20, 10, 5].map((value) => [`bill${value}`, '999999']));
  const response = await save({ ...valid, ...max, chequeCount: '999999', chequeAmount: '999999999.99' });
  const expected = 999999 * 185 * 100 + 99999999999;
  assert.equal((await response.json()).total, expected);
  assert.equal((await store.list())[0].total, expected);
});

test('CSV download: Excel-friendly, in date order, with names escaped', async (t) => {
  const { save, request } = await start(t);
  await save({ ...valid, date: '2027-01-03', counter1: '=1+1', counter2: 'Kim, "CS"' });
  await save(valid);
  const response = await request('/offerings.csv');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /attachment/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const rows = bytes.toString('utf8').trimEnd().split('\r\n');
  assert.equal(rows.length, 3);
  assert.match(rows[1], /^2026-12-27,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,2,0,0,0,1,205\.00,1,50\.25,255\.25,김철수,이영희$/);
  assert.ok(rows[2].endsWith(`,'=1+1,"Kim, ""CS"""`));
});

test('nothing can be read or saved without signing in', async (t) => {
  const { auth, request, save } = await start(t);
  const expired = auth.sessionCookie(Date.now() - 13 * 60 * 60 * 1000).split(';')[0];
  const current = auth.sessionCookie().split(';')[0];
  const extended = current.replace(/=\d+/, '=99999999999');
  const otherPassword = createAuth('some-other-password', { secureCookie: true }).sessionCookie().split(';')[0];
  for (const headers of [{}, ...[expired, extended, otherPassword, 'offering_session=x'].map((cookie) => ({ cookie }))]) {
    assert.equal((await request('/session', { headers })).status, 401);
    assert.equal((await request('/offerings.csv', { headers })).status, 401);
    assert.equal((await save(valid, headers)).status, 401);
  }
  assert.equal((await store.list()).length, 0);
});

test('the right password signs in with a protected cookie', async (t) => {
  const { request } = await start(t);
  const wrong = await request('/login', { body: { password: 'wrong' }, headers: {} });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get('set-cookie'), null);
  for (const body of [{}, { password: ['a'] }]) assert.equal((await request('/login', { body, headers: {} })).status, 401);
  const right = await request('/login', { body: { password: PASSWORD }, headers: {} });
  assert.equal(right.status, 200);
  const cookie = right.headers.get('set-cookie');
  for (const flag of ['HttpOnly', 'SameSite=Strict', 'Secure']) assert.ok(cookie.includes(flag), flag);
  assert.equal((await request('/session', { headers: { cookie: cookie.split(';')[0] } })).status, 200);
});

test('password guessing is blocked after 10 attempts', async (t) => {
  const { request } = await start(t);
  const login = (password) => request('/login', { body: { password }, headers: {} });
  for (let i = 0; i < 10; i++) assert.equal((await login('guess')).status, 401);
  assert.equal((await login(PASSWORD)).status, 429);
  await store.pool.query("UPDATE login_attempts SET attempted_at = now() - interval '16 minutes'");
  assert.equal((await login(PASSWORD)).status, 200);
});

test('a database failure is reported as an error, never as saved', async (t) => {
  t.mock.method(console, 'error', () => {});
  const broken = createStore('postgresql://x:x@127.0.0.1:1/x');
  t.after(() => broken.pool.end());
  const { save } = await start(t, broken);
  assert.equal((await save(valid)).status, 500);
});

test('other database roles cannot read the tables, even with access granted', async (t) => {
  const { save } = await start(t);
  await save(valid);
  await store.pool.query('CREATE ROLE anon; GRANT ALL ON offerings, login_attempts TO anon');
  const client = await store.pool.connect();
  try {
    await client.query('BEGIN; SET LOCAL ROLE anon');
    assert.equal((await client.query('SELECT * FROM offerings')).rowCount, 0);
    await assert.rejects(client.query("INSERT INTO login_attempts (address) VALUES ('x')"), /row-level security/);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

test('the daily keep-awake check works without signing in', async (t) => {
  const { request } = await start(t);
  const response = await request('/keep-awake', { headers: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});
