'use strict';

const { BILLS } = require('../public/offering.js');

const HEADER = [
  'Date', 'Saved At (Toronto)',
  ...BILLS.map((value) => `$${value} Bills`),
  'Bills Total', 'Number of Cheques', 'Cheque Amount', 'Total Offering',
  '헌금 계수 위원 1', '헌금 계수 위원 2',
];

const money = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

function csvCell(value) {
  let text = String(value);
  // Stop spreadsheet programs from running typed text as a formula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvLine = (cells) => cells.map(csvCell).join(',') + '\r\n';

function toCsv(records) {
  // The byte-order mark lets Excel recognise the Korean text.
  return '\uFEFF' + csvLine(HEADER) + records.map((record) => csvLine([
    record.date, record.savedAt,
    ...BILLS.map((value) => record.bills[value]),
    money(record.billsTotal), record.chequeCount, money(record.chequeCents), money(record.total),
    record.counter1, record.counter2,
  ])).join('');
}

module.exports = { toCsv };
