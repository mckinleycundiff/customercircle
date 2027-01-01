import { mountEnvChrome } from './env-chrome.js';

const CC = window.CC_CONFIG || {};
mountEnvChrome(CC);
const SUPABASE_URL = CC.supabaseUrl || '';
const ANON_KEY = CC.supabaseAnonKey || '';

function fnUrl(name) {
  return `${SUPABASE_URL}/functions/v1/${name}`;
}

function parseToken() {
  const hash = (location.hash || '').replace(/^#\/?/, '');
  if (hash.toLowerCase().startsWith('r/')) return decodeURIComponent(hash.slice(2).split('/')[0]);
  const p = window.location.pathname.replace(/\/+$/, '');
  const m = p.match(/\/r\/([^/]+)$/i);
  if (m) return decodeURIComponent(m[1]);
  return new URLSearchParams(location.search).get('token');
}

const state = {
  token: parseToken(),
  ibo: null,
  versionId: null,
  questions: [],
  step: 0,
  answers: {},
};

function el(html) {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function render() {
  const root = document.getElementById('app');
  if (!state.token) {
    root.innerHTML = '<p class="err">Invalid link. Ask your wellness guide for a new assessment URL.</p>';
    return;
  }
  if (state.step === -1) return renderWelcome(root);
  if (state.step >= state.questions.length) return renderContact(root);
  if (state.step === state.questions.length + 1) return;
  return renderQuestion(root);
}

function iboHeader() {
  const name = state.ibo?.display_name || 'Your guide';
  const photo = state.ibo?.photo_url;
  const av = photo
    ? `<img class="avatar" src="${esc(photo)}" alt="" />`
    : `<div class="avatar-ph">${esc(name.charAt(0))}</div>`;
  return `<div class="hero">${av}<p class="lead">with <strong>${esc(name)}</strong></p></div>`;
}

function renderWelcome(root) {
  root.innerHTML = `
    ${iboHeader()}
    <h1>Your 2-minute wellness check</h1>
    <p class="lead" style="margin:12px 0 20px;">A few quick questions so ${esc(state.ibo?.display_name || 'your guide')} can personalize the conversation. This is not medical advice.</p>
    <button type="button" class="btn" id="start-btn">Start</button>
  `;
  document.getElementById('start-btn').onclick = () => {
    state.step = 0;
    render();
  };
}

function renderQuestion(root) {
  const q = state.questions[state.step];
  const opts = q.options
    .map((o) => {
      const selected =
        q.type === 'single'
          ? state.answers[q.id] === o.id
          : (state.answers[q.id] || []).includes(o.id);
      return `<button type="button" class="opt${selected ? ' selected' : ''}" data-id="${esc(o.id)}">${esc(o.label)}</button>`;
    })
    .join('');

  root.innerHTML = `
    ${iboHeader()}
    <p class="progress">Question ${state.step + 1} of ${state.questions.length}</p>
    <p class="q-title">${esc(q.prompt)}</p>
    ${opts}
    ${q.type === 'multi' ? '<button type="button" class="btn" id="next-btn">Continue</button>' : ''}
    <p class="err" id="q-err" hidden></p>
  `;

  root.querySelectorAll('.opt').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      if (q.type === 'single') {
        state.answers[q.id] = id;
        state.step += 1;
        render();
        return;
      }
      let sel = state.answers[q.id] || [];
      if (q.exclusive_option && id === q.exclusive_option) {
        sel = [id];
      } else {
        sel = sel.filter((x) => x !== q.exclusive_option);
        if (sel.includes(id)) sel = sel.filter((x) => x !== id);
        else sel.push(id);
      }
      state.answers[q.id] = sel;
      root.querySelectorAll('.opt').forEach((b) => {
        b.classList.toggle('selected', sel.includes(b.dataset.id));
      });
    };
  });

  const next = document.getElementById('next-btn');
  if (next) {
    next.onclick = () => {
      const sel = state.answers[q.id] || [];
      if (!sel.length) {
        const err = document.getElementById('q-err');
        err.hidden = false;
        err.textContent = 'Select at least one option.';
        return;
      }
      state.step += 1;
      render();
    };
  }
}

function renderContact(root) {
  const guide = esc(state.ibo?.display_name || 'your guide');
  root.innerHTML = `
    ${iboHeader()}
    <p class="q-title">Almost done</p>
    <p class="lead" style="margin-bottom:16px;">Where should we send your summary, and how can ${guide} reach you?</p>
    <label>First name</label>
    <input class="field" id="c-first" autocomplete="given-name" />
    <label>Last name (optional)</label>
    <input class="field" id="c-last" autocomplete="family-name" />
    <label>Phone</label>
    <input class="field" id="c-phone" type="tel" autocomplete="tel" />
    <label>Email</label>
    <input class="field" id="c-email" type="email" autocomplete="email" />
    <p class="note">By continuing, you agree that ${guide} may contact you about nutrition and wellness.</p>
    <button type="button" class="btn" id="submit-btn">See my results</button>
    <p class="err" id="c-err" hidden></p>
  `;
  document.getElementById('submit-btn').onclick = submitContact;
}

async function submitContact() {
  const err = document.getElementById('c-err');
  err.hidden = true;
  const contact = {
    first_name: document.getElementById('c-first').value.trim(),
    last_name: document.getElementById('c-last').value.trim(),
    phone: document.getElementById('c-phone').value.trim(),
    email: document.getElementById('c-email').value.trim(),
  };
  if (!contact.first_name || (!contact.phone && !contact.email)) {
    err.hidden = false;
    err.textContent = 'Please enter your first name and either phone or email.';
    return;
  }
  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.textContent = 'Saving…';
  try {
    const res = await fetch(fnUrl('submit-assessment'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
      },
      body: JSON.stringify({
        token: state.token,
        version_id: state.versionId,
        answers: state.answers,
        contact,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Submit failed');
    renderResults(data);
  } catch (e) {
    err.hidden = false;
    err.textContent = e.message || 'Something went wrong. Try again.';
    btn.disabled = false;
    btn.textContent = 'See my results';
  }
}

function answerRowsHtml(summary) {
  if (!summary?.length) return '';
  return `<div class="answers-review" style="margin:16px 0;text-align:left;">
    <p style="font-size:.8rem;font-weight:700;color:var(--accent);margin-bottom:8px;">Your responses</p>
    ${summary
      .map(
        (r) => `<div style="margin-bottom:10px;">
      <p style="font-size:.78rem;color:var(--dim);margin-bottom:2px;">${esc(r.question)}</p>
      <p style="font-size:.9rem;line-height:1.35;">${esc(r.answer)}</p>
    </div>`,
      )
      .join('')}
  </div>`;
}

function renderResults(data) {
  const root = document.getElementById('app');
  state.step = state.questions.length + 1;
  let summary = data.answer_summary || [];
  if (!summary.length && state.questions.length) {
    summary = state.questions
      .map((q) => {
        const raw = state.answers[q.id];
        if (raw == null) return null;
        let answer = '';
        if (q.type === 'single') answer = q.options.find((o) => o.id === raw)?.label || raw;
        else if (Array.isArray(raw)) answer = raw.map((id) => q.options.find((o) => o.id === id)?.label || id).join(', ');
        return { question: q.prompt, answer };
      })
      .filter(Boolean);
  }
  root.innerHTML = `
    ${iboHeader()}
    <div class="result-card">
      <span class="badge">${esc(data.persona_label)}</span>
      <p style="line-height:1.5;margin-bottom:8px;">${esc(data.insight)}</p>
      ${answerRowsHtml(summary)}
      <button type="button" class="btn secondary" id="print-btn">View / save summary</button>
    </div>
    <p class="note" style="margin-top:16px;">${esc(state.ibo?.display_name || 'Your guide')} will reach out soon.</p>
  `;
  document.getElementById('print-btn').onclick = () => {
    const w = window.open('', '_blank');
    const rows = summary
      .map(
        (r) => `<tr><td style="padding:8px 12px 8px 0;color:#666;vertical-align:top;font-size:14px;">${esc(r.question)}</td>
      <td style="padding:8px 0;font-size:14px;"><strong>${esc(r.answer)}</strong></td></tr>`,
      )
      .join('');
    w.document.write(`<html><head><title>Wellness summary</title></head><body style="font-family:sans-serif;padding:24px;max-width:560px">
      <h1>${esc(data.persona_label)}</h1>
      <p>${esc(data.insight)}</p>
      <h2 style="font-size:16px;margin-top:24px;">Your responses</h2>
      <table>${rows}</table>
      <p style="color:#666;font-size:14px;margin-top:24px;">Prepared for you by ${esc(state.ibo?.display_name || 'your guide')} via CustomerCircle.</p>
    </body></html>`);
    w.document.close();
    w.print();
  };
}

async function init() {
  const root = document.getElementById('app');
  root.innerHTML = '<p class="lead">Loading…</p>';
  try {
    const res = await fetch(`${fnUrl('assessment-public')}?token=${encodeURIComponent(state.token)}`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Not found');
    state.ibo = data.ibo;
    state.versionId = data.assessment.version_id;
    state.questions = data.assessment.questions || [];
    state.step = -1;
    render();
  } catch (e) {
    root.innerHTML = `<p class="err">${esc(e.message || 'Could not load assessment.')}</p>`;
  }
}

init();