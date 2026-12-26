// Calculation and validation rules, shared by the browser (window.Offering)
// and the server (require). All money is handled as integer cents.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Offering = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BILLS = [100, 50, 20, 10, 5];
  const MAX_NAME_LENGTH = 100;

  const MESSAGES = {
    count: '0 이상의 정수를 입력하세요 (최대 6자리). / Enter a whole number, 0 or more (up to 6 digits).',
    amount: '0 이상의 금액을 소수점 둘째 자리까지 입력하세요. / Enter an amount of 0 or more, with at most 2 decimal places.',
    chequeAmountMissing: '수표 금액을 입력하세요. / Enter the total cheque amount.',
    chequeCountMissing: '수표 개수를 입력하세요. / Enter the number of cheques.',
    date: '날짜를 선택하세요. / Choose a valid date.',
    counter1: '헌금 계수 위원 1의 이름을 입력하세요. / Enter the name of counter 1.',
    nameLength: '이름이 너무 깁니다 (최대 100자). / Name is too long (100 characters maximum).',
    total: '헌금 총액은 $0보다 커야 합니다. / The total offering must be above $0.',
  };

  // Korean keyboards can produce full-width digits; NFKC makes them ordinary.
  function numericText(value) {
    return String(value ?? '').normalize('NFKC').trim();
  }

  // Returns a whole number, or null if invalid. Blank means 0.
  function parseCount(value) {
    const text = numericText(value);
    if (text === '') return 0;
    return /^\d{1,6}$/.test(text) ? Number(text) : null;
  }

  // Returns integer cents, or null if invalid. Blank means 0.
  // Works on the digits directly, so no decimal arithmetic is involved.
  function parseCents(value) {
    const text = numericText(value);
    if (text === '') return 0;
    if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{0,2})?$/.test(text) || !/\d/.test(text)) return null;
    const [dollars, cents = ''] = text.replace(/,/g, '').split('.');
    if (dollars.length > 9) return null;
    return Number(dollars || '0') * 100 + Number(cents.padEnd(2, '0'));
  }

  function groupedDollars(cents) {
    return String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  }

  function formatCents(cents) {
    return '$' + groupedDollars(cents) + '.' + String(cents % 100).padStart(2, '0');
  }

  function isValidDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function cleanName(value) {
    if (typeof value !== 'string') return '';
    return value.normalize('NFC').replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim();
  }

  // Values that cannot be read are null, and so is any total that needs them.
  function calculate(input) {
    const bills = {};
    const subtotals = {};
    let billsTotal = 0;
    for (const value of BILLS) {
      const count = parseCount(input['bill' + value]);
      bills[value] = count;
      subtotals[value] = count === null ? null : count * value * 100;
      billsTotal = billsTotal === null || count === null ? null : billsTotal + subtotals[value];
    }
    const chequeCount = parseCount(input.chequeCount);
    const chequeCents = parseCents(input.chequeAmount);
    const total = billsTotal === null || chequeCents === null ? null : billsTotal + chequeCents;
    return { bills, subtotals, billsTotal, chequeCount, chequeCents, total };
  }

  // Problems with what was typed, as opposed to fields not filled in yet.
  function formatErrors(input) {
    const result = calculate(input);
    const errors = {};
    for (const value of BILLS) {
      if (result.bills[value] === null) errors['bill' + value] = MESSAGES.count;
    }
    if (result.chequeCount === null) errors.chequeCount = MESSAGES.count;
    if (result.chequeCents === null) errors.chequeAmount = MESSAGES.amount;
    return errors;
  }

  // Returns { errors, record }. record is null when there are errors.
  function validate(rawInput) {
    const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
    const result = calculate(input);
    const errors = formatErrors(input);
    const counter1 = cleanName(input.counter1);
    const counter2 = cleanName(input.counter2);

    if (!isValidDate(input.date)) errors.date = MESSAGES.date;
    if (result.chequeCount > 0 && result.chequeCents === 0) {
      errors.chequeAmount = MESSAGES.chequeAmountMissing;
    }
    if (result.chequeCents > 0 && result.chequeCount === 0) {
      errors.chequeCount = MESSAGES.chequeCountMissing;
    }
    if (!counter1) errors.counter1 = MESSAGES.counter1;
    else if (counter1.length > MAX_NAME_LENGTH) errors.counter1 = MESSAGES.nameLength;
    if (counter2.length > MAX_NAME_LENGTH) errors.counter2 = MESSAGES.nameLength;
    if (result.total === 0) errors.total = MESSAGES.total;

    if (Object.keys(errors).length > 0) return { errors, record: null };
    return { errors, record: { date: input.date, ...result, counter1, counter2 } };
  }

  return { BILLS, parseCount, parseCents, formatCents, calculate, formatErrors, validate };
});
