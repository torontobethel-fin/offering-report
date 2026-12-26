'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { BILLS } = require('../public/offering.js');

const HEADER = [
  'Date', 'Saved At',
  ...BILLS.map((value) => `$${value} Bills`),
  'Bills Total', 'Number of Cheques', 'Cheque Amount', 'Total Offering',
  '헌금 계수 위원 1', '헌금 계수 위원 2',
];

const pad = (number) => String(number).padStart(2, '0');

function localTimestamp(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const money = (cents) => `${Math.floor(cents / 100)}.${pad(cents % 100)}`;

function csvCell(value) {
  let text = String(value);
  // Stop spreadsheet programs from running typed text as a formula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvLine = (cells) => cells.map(csvCell).join(',') + '\r\n';

function readFile(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

function createStore(file) {
  return {
    file,

    countForDate(date) {
      return readFile(file).split(/\r?\n/).filter((line) => line.startsWith(`${date},`)).length;
    },

    append(record, now = new Date()) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const existing = readFile(file);
      let text = csvLine([
        record.date, localTimestamp(now),
        ...BILLS.map((value) => record.bills[value]),
        money(record.billsTotal), record.chequeCount, money(record.chequeCents), money(record.total),
        record.counter1, record.counter2,
      ]);
      // The byte-order mark lets Excel recognise the Korean text.
      if (existing === '') text = '\uFEFF' + csvLine(HEADER) + text;
      else if (!existing.endsWith('\n')) text = '\r\n' + text;
      fs.appendFileSync(file, text, { encoding: 'utf8', flush: true });
    },
  };
}

module.exports = { createStore };
