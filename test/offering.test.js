'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCount, parseCents, formatCents, calculate, validate } = require('../public/offering.js');

const valid = { date: '2026-12-27', bill20: '3', counter1: '김철수' };
const errorsFor = (changes) => Object.keys(validate({ ...valid, ...changes }).errors);

test('counts: whole numbers, blank means 0', () => {
  for (const [text, expected] of [['', 0], ['  ', 0], [undefined, 0], ['0', 0], ['007', 7], [' 12 ', 12], ['１２', 12]]) {
    assert.equal(parseCount(text), expected);
  }
  for (const text of ['-1', '1.5', '1.0', 'abc', '1e3', '+1', '1 2', '1234567', {}]) {
    assert.equal(parseCount(text), null, String(text));
  }
});

test('cheque amounts become exact integer cents', () => {
  for (const [text, expected] of [
    ['', 0], ['0', 0], ['5', 500], ['5.', 500], ['.5', 50], ['0.07', 7], ['19.99', 1999],
    ['1.10', 110], ['4.35', 435], ['1,234.50', 123450], ['999999999.99', 99999999999],
  ]) assert.equal(parseCents(text), expected, text);
  for (const text of ['-1', '1.234', '1.000', '.', ',', '1,23', '1e3', '$5', 'abc', '1.2.3', '1000000000']) {
    assert.equal(parseCents(text), null, text);
  }
});

test('money is formatted with commas and two decimals', () => {
  assert.equal(formatCents(0), '$0.00');
  assert.equal(formatCents(5), '$0.05');
  assert.equal(formatCents(123450), '$1,234.50');
  assert.equal(formatCents(123456789), '$1,234,567.89');
});

test('subtotals and total', () => {
  const result = calculate({
    bill100: '1', bill50: '2', bill20: '3', bill10: '4', bill5: '5', chequeCount: '2', chequeAmount: '150.35',
  });
  assert.deepEqual(result.subtotals, { 100: 10000, 50: 10000, 20: 6000, 10: 4000, 5: 2500 });
  assert.equal(result.billsTotal, 32500);
  assert.equal(result.total, 47535);
});

test('an unreadable entry gives no total rather than a wrong one', () => {
  assert.equal(calculate({ bill100: '1', bill5: 'x' }).total, null);
});

test('valid input gives a cleaned record', () => {
  const { errors, record } = validate({ ...valid, counter1: '  김철수\n', counter2: ' ' });
  assert.deepEqual(errors, {});
  assert.equal(record.total, 6000);
  assert.equal(record.counter1, '김철수');
  assert.equal(record.counter2, '');
});

test('date is required and must exist', () => {
  for (const date of ['', undefined, '2026-02-30', '2026-13-01', '12/27/2026']) {
    assert.deepEqual(errorsFor({ date }), ['date'], String(date));
  }
  assert.deepEqual(errorsFor({ date: '2028-02-29' }), []);
});

test('counter 1 is required; spaces do not count', () => {
  for (const counter1 of ['', '   ', '\u3000', undefined, 5]) assert.deepEqual(errorsFor({ counter1 }), ['counter1']);
});

test('cheque count and amount must go together', () => {
  assert.deepEqual(errorsFor({ chequeCount: '2' }), ['chequeAmount']);
  assert.deepEqual(errorsFor({ chequeAmount: '50' }), ['chequeCount']);
  assert.deepEqual(errorsFor({ chequeCount: '2', chequeAmount: '50' }), []);
  assert.deepEqual(errorsFor({ chequeCount: '0', chequeAmount: '0.00' }), []);
});

test('total must be above zero', () => {
  assert.deepEqual(errorsFor({ bill20: '' }), ['total']);
});

test('invalid numbers are reported on their own field', () => {
  assert.deepEqual(errorsFor({ bill20: '-3' }), ['bill20']);
  assert.deepEqual(errorsFor({ chequeCount: '1', chequeAmount: '1.234' }), ['chequeAmount']);
});

test('missing or malformed input does not crash', () => {
  for (const input of [undefined, null, 'text', []]) assert.equal(validate(input).record, null);
});
