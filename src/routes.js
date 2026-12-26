'use strict';

const express = require('express');
const { validate } = require('../public/offering.js');
const { toCsv } = require('./csv.js');

const MAX_LOGIN_ATTEMPTS = 10; // per address, every 15 minutes

function createRoutes({ store, auth, clientAddress }) {
  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(express.json({ limit: '20kb' }));

  api.post('/login', async (req, res) => {
    const address = clientAddress(req);
    if (await store.countLoginAttempt(address) > MAX_LOGIN_ATTEMPTS) {
      return res.status(429).json({ error: 'too_many_attempts' });
    }
    if (!auth.passwordMatches(req.body?.password)) return res.status(401).json({ error: 'wrong_password' });
    await store.clearLoginAttempts(address);
    res.set('Set-Cookie', auth.sessionCookie()).json({ ok: true });
  });

  api.post('/logout', (req, res) => {
    res.set('Set-Cookie', auth.clearCookie()).json({ ok: true });
  });

  // Called daily by Vercel (see vercel.json). It reveals and changes nothing.
  api.get('/keep-awake', async (req, res) => {
    await store.keepAwake();
    res.json({ ok: true });
  });

  // Everything below this line needs a signed-in user.
  api.use((req, res, next) => {
    if (auth.isSignedIn(req.headers.cookie)) return next();
    res.status(401).json({ error: 'sign_in_required' });
  });

  api.get('/session', (req, res) => res.json({ ok: true }));

  api.post('/offerings', async (req, res) => {
    // Any total sent by the browser is ignored; validate() recalculates it.
    const { errors, record } = validate(req.body);
    if (!record) return res.status(400).json({ errors });

    const { duplicate, existing } = await store.save(record, {
      confirmDuplicate: req.body.confirmDuplicate === true,
    });
    if (duplicate) return res.status(409).json({ duplicate, existing });
    res.status(201).json({ date: record.date, total: record.total });
  });

  api.get('/offerings.csv', async (req, res) => {
    const csv = toCsv(await store.list());
    res.attachment('offerings.csv').type('text/csv; charset=utf-8').send(csv);
  });

  api.use((req, res) => res.status(404).json({ error: 'not_found' }));

  // Express needs all four parameters to recognise an error handler.
  api.use((error, req, res, next) => {
    const badRequest = error.status >= 400 && error.status < 500;
    if (!badRequest) console.error(error);
    res.status(badRequest ? error.status : 500).json({ error: badRequest ? 'bad_request' : 'server_error' });
  });

  return api;
}

module.exports = { createRoutes };
