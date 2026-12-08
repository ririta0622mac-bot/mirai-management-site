'use strict';
/*
 * Form -> email via Web3Forms (https://web3forms.com). Submissions go to info@miraimgmt.com.
 * ACCESS_KEY is the public key Web3Forms emails to info@miraimgmt.com (safe to publish).
 * Until a real key is pasted here, forms show the mail fallback and do not send.
 */
const ACCESS_KEY = 'b2f0db4d-ec9c-4183-a65f-9f71ea40ae60';
const ENDPOINT = 'https://api.web3forms.com/submit';
const MAIL = 'info@miraimgmt.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function labelFor(form, field) {
  const label = field.id && form.querySelector('label[for="' + field.id + '"]');
  if (!label) return field.name;
  const clone = label.cloneNode(true);
  clone.querySelectorAll('span').forEach(s => s.remove());
  return clone.textContent.replace(/\s+/g, ' ').trim() || field.name;
}

function statusEl(form) {
  let el = form.querySelector('.form-status');
  if (!el) {
    el = document.createElement('p');
    el.className = 'form-status';
    form.appendChild(el);
  }
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  return el;
}

function showError(form, text) {
  const el = statusEl(form);
  el.style.color = '#a52d72';
  el.style.fontSize = '13px';
  el.style.lineHeight = '1.8';
  el.textContent = '';
  el.append(text + ' お手数ですが ');
  const a = document.createElement('a');
  a.href = 'mailto:' + MAIL;
  a.textContent = MAIL;
  a.style.textDecoration = 'underline';
  el.append(a, ' までメールでご連絡ください。');
}

function collect(form) {
  const name = form.dataset.formName || 'お問い合わせ';
  const payload = {
    access_key: ACCESS_KEY,
    subject: 'ミライマネジメントHPからのお問い合わせ（' + name + '）',
    from_name: 'ミライマネジメントHP（' + name + '）',
    botcheck: !!(form.querySelector('[name="botcheck"]') || {}).checked
  };
  const email = form.querySelector('input[type="email"]');
  if (email && email.value) payload.replyto = email.value;
  form.querySelectorAll('input, select, textarea').forEach(f => {
    if (!f.name || f.name === 'botcheck' || f.type === 'hidden' || f.type === 'submit' || f.disabled) return;
    if ((f.type === 'checkbox' || f.type === 'radio') && !f.checked) return;
    if (!f.value) return;
    let key = labelFor(form, f);
    while (key in payload) key += ' ';
    payload[key] = f.value;
  });
  return payload;
}

async function submit(form, event) {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  const status = statusEl(form);
  const thanks = form.dataset.thanks || 'thanks.html';
  if (form.querySelector('[name="botcheck"]') && form.querySelector('[name="botcheck"]').checked) {
    window.location.href = thanks; // bot: pretend success, send nothing
    return;
  }
  if (!UUID.test(ACCESS_KEY)) {
    showError(form, '現在このフォームからの送信をご利用いただけません。');
    return;
  }
  const original = button ? button.innerHTML : '';
  if (button) { button.disabled = true; button.textContent = '送信中…'; }
  status.style.color = '';
  status.textContent = '送信中です。しばらくお待ちください。';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(collect(form)),
      signal: controller.signal
    });
    clearTimeout(timer);
    let result = {};
    try { result = await response.json(); } catch (e) { /* non-JSON error page */ }
    if (response.ok && result.success) {
      window.location.href = thanks;
      return;
    }
    throw new Error(result.message || ('HTTP ' + response.status));
  } catch (error) {
    showError(form, '送信できませんでした。通信状況をご確認のうえ、もう一度お試しください。');
    if (button) { button.disabled = false; button.innerHTML = original; }
  }
}

document.querySelectorAll('form[data-form-name]').forEach(form => {
  form.removeAttribute('action');
  form.addEventListener('submit', event => submit(form, event));
});
