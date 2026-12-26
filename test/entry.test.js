'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { databaseUrlProblem, poolConfig } = require('../src/database-config.js');

// Loads server.js the way Vercel does: imported, not run directly.
function load(env) {
  const script = `
    const app = require('./server.js');
    const server = require('node:http').createServer(app).listen(0, '127.0.0.1', async () => {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/session');
      console.log(typeof app, response.status);
      process.exit(0);
    });`;
  const { DATABASE_URL, APP_PASSWORD, ...rest } = process.env;
  return spawnSync(process.execPath, ['-e', script], {
    cwd: path.join(__dirname, '..'), env: { ...rest, VERCEL: '1', ...env }, encoding: 'utf8', timeout: 15000,
  });
}

test('exports an app that Vercel can run', () => {
  const { stdout, stderr } = load({ DATABASE_URL: 'postgresql://x:x@127.0.0.1:1/x', APP_PASSWORD: 'a-long-password' });
  assert.equal(stdout.trim(), 'function 401', stderr);
});

test('common DATABASE_URL mistakes are explained without revealing it', () => {
  for (const [url, expected] of [
    ['postgresql://postgres.abc:[YOUR-PASSWORD]@aws-0-ca-central-1.pooler.supabase.com:6543/postgres', /placeholder/],
    ['postgresql://postgres:hunter2secret@db.abc.supabase.co:5432/postgres', /Transaction pooler/],
    ['hunter2secret', /not a valid/],
  ]) {
    const problem = databaseUrlProblem(url);
    assert.match(problem, expected);
    assert.doesNotMatch(problem, /hunter2secret/);
  }
  assert.equal(databaseUrlProblem('postgresql://postgres.abc:pw@aws-0-ca-central-1.pooler.supabase.com:6543/postgres'), null);
});

test('Supabase connections always verify the certificate', () => {
  const config = poolConfig('postgresql://postgres.abc:pw@aws-0-ca-central-1.pooler.supabase.com:6543/postgres?sslmode=disable');
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.doesNotMatch(config.connectionString, /sslmode/);
});

test('incomplete setup gives a clear error instead of a crash', () => {
  const { stdout, stderr } = load({ APP_PASSWORD: 'short' });
  assert.equal(stdout.trim(), 'function 503');
  assert.match(stderr, /DATABASE_URL is not set/);
  assert.match(stderr, /APP_PASSWORD must be set/);
});
