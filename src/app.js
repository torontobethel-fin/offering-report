'use strict';

const path = require('node:path');
const express = require('express');
const { validate } = require('../public/offering.js');

function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.post('/api/offerings', (req, res) => {
    // Any total sent by the browser is ignored; validate() recalculates it.
    const { errors, record } = validate(req.body);
    if (!record) return res.status(400).json({ errors });

    const existing = store.countForDate(record.date);
    if (existing > 0 && req.body.confirmDuplicate !== true) {
      return res.status(409).json({ duplicate: true, existing });
    }

    store.append(record);
    res.status(201).json({ date: record.date, total: record.total });
  });

  // Express needs all four parameters to recognise an error handler.
  app.use((error, req, res, next) => {
    const badRequest = error.status >= 400 && error.status < 500;
    if (!badRequest) console.error(error);
    res.status(badRequest ? error.status : 500).json({ error: badRequest ? 'bad_request' : 'save_failed' });
  });

  return app;
}

module.exports = { createApp };
