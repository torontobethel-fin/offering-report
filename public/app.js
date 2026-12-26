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

const UNREACHABLE = '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요. / ' +
  'Could not reach the server. Check the internet connection and try again.';
const SERVER_PROBLEM = '서버에 문제가 있습니다. 잠시 후 다시 시도하고, 계속되면 담당자에게 알려 주세요. / ' +
  'The server has a problem. Try again shortly, and tell the person in charge if it continues.';
const NOT_SAVED = '저장이 확인되지 않았습니다. 입력한 내용은 그대로 있습니다. / ' +
  'Saving was not confirmed. Your entries are still here. ';

function post(url, body) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// Shows the sign-in box and resolves once the password is accepted.
let signingIn = null;
function signIn() {
  signingIn ??= new Promise((resolve) => {
    let signedIn = false;
    const showError = (text) => {
      $('login-error').textContent = text;
      $('login-error').hidden = !text;
    };
    $('login-form').onsubmit = async (event) => {
      event.preventDefault();
      if ($('login-submit').disabled) return;
      $('login-submit').disabled = true;
      showError('');
      try {
        const { status } = await post('/api/login', { password: $('password').value });
        if (status === 200) {
          signedIn = true;
          $('login-dialog').close();
          resolve();
          return;
        }
        if (status === 401) showError('비밀번호가 맞지 않습니다. / The password is not correct.');
        else if (status === 429) showError('시도 횟수가 너무 많습니다. 15분 후 다시 시도하세요. / Too many attempts. Try again in 15 minutes.');
        else showError(SERVER_PROBLEM);
      } catch {
        showError(UNREACHABLE);
      } finally {
        $('login-submit').disabled = false;
      }
      $('password').select();
    };
    $('login-dialog').onclose = () => {
      $('password').value = '';
      // Some browsers close a dialog on a second Esc press; stay signed out.
      if (!signedIn) $('login-dialog').showModal();
    };
    $('login-dialog').oncancel = (event) => event.preventDefault();
    showError('');
    $('login-dialog').showModal();
    $('password').focus();
  }).finally(() => { signingIn = null; });
  return signingIn;
}

// Runs a request, asking for the password first if the session has ended.
// What was typed in the form stays in place meanwhile.
async function withSignIn(request) {
  let response = await request();
  while (response.status === 401) {
    await signIn();
    response = await request();
  }
  return response;
}

async function send(values) {
  const response = await withSignIn(() => post('/api/offerings', values));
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
      showMessage('failure', NOT_SAVED + SERVER_PROBLEM);
    }
  } catch {
    showMessage('failure', NOT_SAVED + UNREACHABLE);
  } finally {
    saving = false;
    submitButton.disabled = false;
    for (const input of inputs) input.readOnly = false;
  }
}

async function download() {
  $('download').disabled = true;
  message.hidden = true;
  try {
    const response = await withSignIn(() => fetch('/api/offerings.csv'));
    if (!response.ok) return showMessage('failure', SERVER_PROBLEM);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = `offerings-${today()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch {
    showMessage('failure', UNREACHABLE);
  } finally {
    $('download').disabled = false;
  }
}

async function signOut() {
  if (saving) return;
  try {
    const response = await post('/api/logout', {});
    if (!response.ok) return showMessage('failure', SERVER_PROBLEM);
  } catch {
    return showMessage('failure', UNREACHABLE);
  }
  message.hidden = true;
  resetForm();
  await signIn();
}

async function checkSession() {
  try {
    const response = await withSignIn(() => fetch('/api/session'));
    if (!response.ok) showMessage('failure', SERVER_PROBLEM);
  } catch {
    showMessage('failure', UNREACHABLE);
  }
}

$('download').addEventListener('click', download);
$('logout').addEventListener('click', signOut);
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
checkSession();
