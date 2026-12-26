'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app.js');
const { createStore } = require('../src/csv-store.js');

const valid = { date: '2026-12-27', bill100: '2', bill5: '1', chequeCount: '1', chequeAmount: '50.25', counter1: '김철수', counter2: '이영희' };

async function start(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'offering-'));
  const file = path.join(folder, 'data', 'offerings.csv');
  const server = createApp(createStore(file)).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/offerings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const rows = () => fs.readFileSync(file, 'utf8').trimEnd().split('\r\n');
  return { file, post, rows };
}

test('saves a row, ignoring totals sent by the browser', async (t) => {
  const { file, post, rows } = await start(t);
  const response = await post({ ...valid, total: 99999999, billsTotal: 1 });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { date: '2026-12-27', total: 25525 });
  assert.deepEqual([...fs.readFileSync(file).subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.equal(rows().length, 2);
  assert.match(rows()[1], /^2026-12-27,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,2,0,0,0,1,205\.00,1,50\.25,255\.25,김철수,이영희$/);
});

test('rejects invalid submissions without writing', async (t) => {
  const { file, post } = await start(t);
  const response = await post({ ...valid, counter1: ' ', bill100: '-1' });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['bill100', 'counter1']);
  assert.equal((await post('{broken')).status, 400);
  assert.equal(fs.existsSync(file), false);
});

test('a repeated date needs confirmation', async (t) => {
  const { post, rows } = await start(t);
  await post(valid);
  const response = await post(valid);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).existing, 1);
  assert.equal(rows().length, 2);
  assert.equal((await post({ ...valid, confirmDuplicate: true })).status, 201);
  assert.equal((await post({ ...valid, date: '2027-01-03' })).status, 201);
  assert.equal(rows().length, 4);
});

test('names are escaped for CSV and spreadsheet formulas', async (t) => {
  const { post, rows } = await start(t);
  await post({ ...valid, counter1: '=1+1', counter2: 'Kim, "CS"' });
  assert.ok(rows()[1].endsWith(`,'=1+1,"Kim, ""CS"""`));
});

test('a new row starts on its own line if the file lost its last newline', async (t) => {
  const { file, post, rows } = await start(t);
  await post(valid);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').trimEnd());
  await post({ ...valid, date: '2027-01-03' });
  assert.equal(rows().length, 3);
});

test('a failed write is reported as not saved', async (t) => {
  const { file, post } = await start(t);
  t.mock.method(console, 'error', () => {});
  fs.mkdirSync(file, { recursive: true }); // a folder where the file should be
  assert.equal((await post(valid)).status, 500);
});
