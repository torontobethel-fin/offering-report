'use strict';

const { BILLS, calculate, formatCents, formatErrors, validate } = window.Offering;

const $ = (id) => document.getElementById(id);
const form = $('offering-form');
const submitButton = $('submit');
const message = $('message');
const dialog = $('duplicate-dialog');
const inputs = [...form.querySelectorAll('input')];

let submitAttempted = false;
let saving = false;

function today() {
  const now = new Date(); // local time, not UTC
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const readForm = () => Object.fromEntries(inputs.map((input) => [input.name, input.value]));
const display = (cents) => (cents === null ? '—' : formatCents(cents));

function showErrors(errors) {
  for (const name of [...inputs.map((input) => input.name), 'total']) {
    const element = $(`${name}-error`);
    element.textContent = errors[name] || '';
    element.hidden = !errors[name];
    if (name !== 'total') $(name).setAttribute('aria-invalid', String(Boolean(errors[name])));
  }
}

function refresh() {
  const values = readForm();
  const result = calculate(values);
  for (const value of BILLS) $(`bill${value}-subtotal`).textContent = display(result.subtotals[value]);
  $('bills-total').textContent = display(result.billsTotal);
  $('total').textContent = display(result.total);
  // Missing fields are only pointed out once the user has tried to submit.
  showErrors(submitAttempted ? validate(values).errors : formatErrors(values));
}

function showMessage(kind, text) {
  message.className = `message ${kind}`;
  message.textContent = text;
  message.hidden = false;
  message.focus();
  window.scrollTo({ top: 0 });
}

function resetForm() {
  form.reset();
  $('date').value = today();
  submitAttempted = false;
  refresh();
}

function focusFirstError(errors) {
  const first = inputs.find((input) => errors[input.name]);
  (first || $('bill100')).focus();
}

function askAboutDuplicate(date, existing) {
  $('duplicate-text').textContent =
    `${date} 날짜의 기록이 이미 ${existing}건 있습니다. 한 건 더 저장하시겠습니까? / ` +
    `Records already saved for ${date}: ${existing}. Save another one?`;
  return new Promise((resolve) => {
    let confirmed = false;
    $('duplicate-confirm').onclick = () => { confirmed = true; dialog.close(); };
    $('duplicate-cancel').onclick = () => dialog.close();
    dialog.onclose = () => resolve(confirmed); // also covers the Esc key
    dialog.showModal();
    $('duplicate-cancel').focus();
  });
}

async function send(values) {
  const response = await fetch('/api/offerings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  return { status: response.status, body: await response.json() };
}

async function submit() {
  if (saving) return;
  submitAttempted = true;
  message.hidden = true;
  refresh();
  const values = readForm();
  const { errors } = validate(values);
  if (Object.keys(errors).length > 0) return focusFirstError(errors);

  saving = true;
  submitButton.disabled = true;
  // Lock the fields so what is on screen is always what is being saved.
  for (const input of inputs) input.readOnly = true;
  try {
    let result = await send(values);
    if (result.status === 409) {
      if (!(await askAboutDuplicate(values.date, result.body.existing))) return;
      result = await send({ ...values, confirmDuplicate: true });
    }
    if (result.status === 201) {
      resetForm();
      showMessage('success',
        `저장되었습니다. / Saved. ${result.body.date} · ${formatCents(result.body.total)}`);
    } else if (result.status === 400 && result.body.errors) {
      showErrors(result.body.errors);
      focusFirstError(result.body.errors);
    } else {
      showMessage('failure',
        '저장하지 못했습니다. CSV 파일이 Excel에서 열려 있으면 닫고 다시 제출하세요. 입력한 내용은 그대로 있습니다. / ' +
        'Not saved. If the CSV file is open in Excel, close it and submit again. Your entries are still here.');
    }
  } catch {
    showMessage('failure',
      '앱에서 응답이 없습니다. 앱이 켜져 있는지 확인한 뒤 다시 제출하세요. 입력한 내용은 그대로 있습니다. / ' +
      'No response from the app. Check that it is running, then submit again. Your entries are still here.');
  } finally {
    saving = false;
    submitButton.disabled = false;
    for (const input of inputs) input.readOnly = false;
  }
}

form.addEventListener('input', refresh);
form.addEventListener('submit', (event) => event.preventDefault());
submitButton.addEventListener('click', submit);

form.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  if (event.target === submitButton) {
    // Holding Enter down in the last field must not run on into a submit.
    if (event.repeat) event.preventDefault();
    return;
  }
  // While Korean text is being composed, Enter only finishes the syllable.
  if (event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (event.repeat) return;
  const next = inputs[inputs.indexOf(event.target) + 1] || submitButton;
  next.focus();
  if (next.type === 'text') next.select();
});

resetForm();
