'use strict';

// Vercel imports this file and uses the exported app.
// On a computer, `npm start` runs it directly and it listens on localhost.

const path = require('node:path');
const express = require('express');
const { attachDatabasePool } = require('@vercel/functions');
const { createAuth } = require('./src/auth.js');
const { databaseUrlProblem } = require('./src/database-config.js');
const { createRoutes } = require('./src/routes.js');
const { createStore } = require('./src/store.js');

const runDirectly = require.main === module;
const onVercel = Boolean(process.env.VERCEL);

if (runDirectly) {
  try {
    process.loadEnvFile(path.join(__dirname, '.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

const { DATABASE_URL, APP_PASSWORD = '' } = process.env;
const problems = [databaseUrlProblem(DATABASE_URL)].filter(Boolean);
if (APP_PASSWORD.length < 12) problems.push('APP_PASSWORD must be set to at least 12 characters.');

const app = express();
app.disable('x-powered-by');

if (problems.length > 0) {
  console.error('Setup is incomplete (see README.md):\n  ' + problems.join('\n  '));
  if (runDirectly) process.exit(1);
  app.use('/api', (req, res) => res.status(503).json({ error: 'setup_incomplete' }));
} else {
  const store = createStore(DATABASE_URL);
  if (onVercel) attachDatabasePool(store.pool);
  app.use('/api', createRoutes({
    store,
    auth: createAuth(APP_PASSWORD, { secureCookie: onVercel }),
    // Vercel sets this header itself; elsewhere a visitor could forge it.
    clientAddress: (req) => (onVercel && req.headers['x-real-ip']) || req.socket.remoteAddress || 'unknown',
  }));
}

// Vercel serves public/ itself and ignores this line.
app.use(express.static(path.join(__dirname, 'public')));

if (runDirectly) {
  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, '127.0.0.1');
  server.on('listening', () => console.log(`Offering Count is running: http://localhost:${port}  (Ctrl + C to stop)`));
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : error);
    process.exit(1);
  });
}

module.exports = app;
