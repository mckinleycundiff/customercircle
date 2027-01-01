import { createClient } from '@supabase/supabase-js';
import { formatAnswersForDisplay } from './format-answers.js';
import { mountEnvChrome } from './env-chrome.js';
import { savePushToken, setPushNotifyAssessment } from './push-prefs.js';

const CC = window.CC_CONFIG || {};
const sb = createClient(CC.supabaseUrl, CC.supabaseAnonKey);

const PERSONA_LABELS = {
  already_investing: 'Already investing',
  ready_to_start: 'Ready to start',
  casual_interest: 'Casual interest',
  not_ready: 'Not ready',
};

let user = null;
let profile = null;
let route = 'loading';

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function assessmentUrl(token) {
  const base = CC.assessmentPublicBase || `${location.origin}/../assess/dist/index.html`;
  if (base.includes('index.html')) {
    return `${base.replace(/index\.html.*$/, '')}index.html#/r/${token}`;
  }
  return `${base.replace(/\/$/, '')}/r/${token}`;
}

/** Share link for prospects — use assess app URL configured at deploy time */
function shareLink(token) {
  if (CC.assessmentShareBase) {
    return `${CC.assessmentShareBase.replace(/\/$/, '')}/#/r/${token}`;
  }
  return `https://YOUR-ASSESS-HOST/#/r/${token}`;
}

const PHOTO_BUCKET = 'profile-photos';

async function uploadProfilePhoto(file) {
  if (!file || !user) throw new Error('Choose a photo first.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${user.id}/avatar.${ext}`;
  const { error: upErr } = await sb.storage.from(PHOTO_BUCKET).upload(path, file, {
    upsert: true,
    contentType: file.type || 'image/jpeg',
  });
  if (upErr) {
    throw new Error(
      upErr.message?.includes('Bucket')
        ? 'Photo storage is not set up yet. Apply the profile-photos migration in Supabase.'
        : upErr.message || 'Upload failed.',
    );
  }
  const { data } = sb.storage.from(PHOTO_BUCKET).getPublicUrl(path);
  const photo_url = data.publicUrl;
  const { error } = await sb.from('profiles').update({ photo_url }).eq('id', user.id);
  if (error) throw error;
  profile.photo_url = photo_url;
  return photo_url;
}

async function ensureProfile() {
  const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  profile = data;
  if (!profile) {
    await sb.from('profiles').insert({ id: user.id });
    const { data: again } = await sb.from('profiles').select('*').eq('id', user.id).single();
    profile = again;
  }
}

function needsOnboarding() {
  return !profile?.onboarding_complete || !profile?.first_name?.trim() || !profile?.amway_id?.trim();
}

async function signInGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.href.split('#')[0] },
  });
  if (error) alert(error.message);
}

async function saveOnboarding(form) {
  const patch = {
    first_name: form.first_name,
    last_name: form.last_name || null,
    amway_id: form.amway_id,
    onboarding_complete: true,
  };
  if (form.photo_url) patch.photo_url = form.photo_url;
  const { error } = await sb.from('profiles').update(patch).eq('id', user.id);
  if (error) {
    if (error.message?.includes('unique') || error.code === '23505') {
      throw new Error('That Amway IBO number is already linked to another account.');
    }
    throw error;
  }
  await ensureProfile();
}

async function loadLeads() {
  const { data: subs } = await sb
    .from('assessment_submissions')
    .select('id, persona, created_at, is_update, ibo_seen_at, customer_id, customers(id, name, email, phone, latest_persona)')
    .order('created_at', { ascending: false })
    .limit(50);
  return subs || [];
}

async function loadLeadDetail(customerId) {
  const { data: customer } = await sb.from('customers').select('*').eq('id', customerId).single();
  const { data: subs } = await sb
    .from('assessment_submissions')
    .select('*, assessment_versions(questions_json)')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  const unseen = (subs || []).filter((s) => !s.ibo_seen_at);
  for (const s of unseen) {
    await sb.from('assessment_submissions').update({ ibo_seen_at: new Date().toISOString() }).eq('id', s.id);
  }
  return { customer, subs: subs || [] };
}

function profileInitial() {
  const n = profile?.first_name?.trim()?.[0] || user?.email?.[0] || '?';
  return n.toUpperCase();
}

function appHeaderHtml(titleInner) {
  const av = profile?.photo_url
    ? `<img class="user-menu-avatar" src="${esc(profile.photo_url)}" alt="" />`
    : `<span class="user-menu-avatar">${esc(profileInitial())}</span>`;
  return `<header class="app-header">
    <div class="app-header-title">${titleInner}</div>
    <div class="user-menu" id="user-menu">
      <button type="button" class="user-menu-btn" id="user-menu-btn" aria-expanded="false" aria-haspopup="menu" aria-label="Account menu">
        ${av}
        <span class="user-menu-chev" aria-hidden="true">▼</span>
      </button>
      <div class="user-menu-panel" id="user-menu-panel" role="menu" hidden>
        <button type="button" class="user-menu-item" id="menu-photo" role="menuitem">Update profile photo</button>
        <input type="file" id="menu-photo-input" accept="image/jpeg,image/png,image/webp" hidden />
        <p id="menu-photo-err" class="menu-err" hidden></p>
        <button type="button" class="user-menu-item danger" id="menu-sign-out" role="menuitem">Sign out</button>
      </div>
    </div>
  </header>`;
}

function closeUserMenu() {
  const panel = document.getElementById('user-menu-panel');
  const btn = document.getElementById('user-menu-btn');
  if (!panel || !btn) return;
  panel.hidden = true;
  btn.setAttribute('aria-expanded', 'false');
  document.getElementById('user-menu')?.classList.remove('open');
}

function wireUserMenu() {
  const menu = document.getElementById('user-menu');
  const btn = document.getElementById('user-menu-btn');
  const panel = document.getElementById('user-menu-panel');
  if (!menu || !btn || !panel) return;

  btn.onclick = (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu.classList.toggle('open', open);
  };

  const closeOnOutside = (e) => {
    if (!menu.contains(e.target)) closeUserMenu();
  };
  document.removeEventListener('click', wireUserMenu._outside);
  wireUserMenu._outside = closeOnOutside;
  document.addEventListener('click', closeOnOutside);

  document.getElementById('menu-photo').onclick = () => {
    document.getElementById('menu-photo-input').click();
  };

  document.getElementById('menu-photo-input').onchange = async (ev) => {
    const errEl = document.getElementById('menu-photo-err');
    errEl.hidden = true;
    errEl.textContent = '';
    try {
      await uploadProfilePhoto(ev.target.files[0]);
      closeUserMenu();
      await render();
    } catch (e) {
      errEl.hidden = false;
      errEl.textContent = e.message || 'Upload failed.';
    }
  };

  document.getElementById('menu-sign-out').onclick = () => {
    closeUserMenu();
    sb.auth.signOut();
  };
}

function submissionAnswersHtml(sub) {
  const questions = sub.assessment_versions?.questions_json || [];
  const rows = formatAnswersForDisplay(questions, sub.answers_json || {});
  if (!rows.length) return '<p class="lead">No answers stored for this submission.</p>';
  return rows
    .map(
      (r) => `<div style="margin:10px 0 0;">
      <p style="font-size:.78rem;color:var(--dim);">${esc(r.question)}</p>
      <p style="font-size:.9rem;margin-top:2px;">${esc(r.answer)}</p>
    </div>`,
    )
    .join('');
}

function renderLogin(root) {
  root.innerHTML = `
    <header><h1>CustomerCircle</h1></header>
    <main>
      <p class="lead" style="margin:16px 0 20px;">Sign in to manage assessment leads and share your wellness link.</p>
      <button type="button" class="btn block" id="google-btn">Sign in with Google</button>
    </main>
  `;
  document.getElementById('google-btn').onclick = signInGoogle;
}

function renderOnboarding(root) {
  root.innerHTML = `
    <header><h1>Your profile</h1></header>
    <main>
      <p class="lead" style="margin-bottom:16px;">Set up your assessment link. Your Amway IBO number is self-attested and must be unique.</p>
      <label>First name</label>
      <input class="field" id="f-first" value="${esc(profile?.first_name || '')}" />
      <label>Last name</label>
      <input class="field" id="f-last" value="${esc(profile?.last_name || '')}" />
      <label>Amway IBO number</label>
      <input class="field" id="f-amway" value="${esc(profile?.amway_id || '')}" />
      <label>Profile photo (optional)</label>
      <input type="file" id="f-photo" accept="image/jpeg,image/png,image/webp" class="field" style="padding:8px;" />
      <p class="lead" style="margin-bottom:12px;">Shown on your public assessment page.</p>
      <label style="display:flex;align-items:center;gap:8px;margin:12px 0;">
        <input type="checkbox" id="f-attest" /> I confirm this is my Amway IBO number.
      </label>
      <button type="button" class="btn block" id="save-prof">Continue</button>
      <p id="ob-err" class="lead" style="color:#c00;margin-top:8px;"></p>
    </main>
  `;
  document.getElementById('save-prof').onclick = async () => {
    const err = document.getElementById('ob-err');
    err.textContent = '';
    if (!document.getElementById('f-attest').checked) {
      err.textContent = 'Please confirm your IBO number.';
      return;
    }
    try {
      const photoFile = document.getElementById('f-photo').files[0];
      let photo_url;
      if (photoFile) photo_url = await uploadProfilePhoto(photoFile);
      await saveOnboarding({
        first_name: document.getElementById('f-first').value.trim(),
        last_name: document.getElementById('f-last').value.trim(),
        amway_id: document.getElementById('f-amway').value.trim(),
        photo_url,
      });
      route = 'home';
      render();
    } catch (e) {
      err.textContent = e.message || 'Could not save.';
    }
  };
}

async function renderHome(root) {
  const leads = await loadLeads();
  const unread = leads.filter((l) => !l.ibo_seen_at).length;
  const token = profile?.assessment_public_token;
  const link = token ? shareLink(token) : '—';

  root.innerHTML = `
    ${appHeaderHtml('<h1>CustomerCircle</h1>')}
    <main>
      <div class="card">
        <strong>Share your assessment</strong>
        <p class="lead" style="margin-top:6px;">Health interest · v1</p>
        <div class="link-box" id="share-link">${esc(link)}</div>
        <button type="button" class="btn block" id="copy-link">Copy link</button>
      </div>
      <div class="card">
        <strong>Notifications</strong>
        <label class="check-row">
          <input type="checkbox" id="push-notify" ${profile?.push_notify_assessment !== false ? 'checked' : ''} />
          Alert me when someone completes my assessment
        </label>
        <p class="lead" style="margin-top:8px;">Phone alerts need the Android app (Capacitor + Firebase). Your choice is saved now.</p>
        ${
          CC.env !== 'production'
            ? `<details class="qa-push">
          <summary>Dev QA — register FCM test token</summary>
          <input type="text" class="input" id="qa-fcm-token" placeholder="FCM device token" autocomplete="off" />
          <button type="button" class="btn secondary block" id="qa-save-token">Save test token</button>
          <p class="lead" id="qa-token-msg"></p>
        </details>`
            : ''
        }
      </div>
      <h2>Leads ${unread ? `<span class="badge">${unread} new</span>` : ''}</h2>
      ${
        leads.length
          ? leads
              .map((l) => {
                const c = l.customers;
                const name = c?.name || 'Prospect';
                const p = PERSONA_LABELS[l.persona] || l.persona;
                const un = !l.ibo_seen_at ? ' unread' : '';
                return `<a class="row card${un}" href="#lead/${c?.id || l.customer_id}" data-cid="${c?.id || l.customer_id}">
                  <strong>${esc(name)}</strong> <span class="badge">${esc(p)}</span>
                  <p class="lead">${new Date(l.created_at).toLocaleString()}${l.is_update ? ' · updated' : ''}</p>
                </a>`;
              })
              .join('')
          : '<p class="lead">No assessments yet. Share your link to get started.</p>'
      }
    </main>
  `;
  wireUserMenu();
  document.getElementById('copy-link').onclick = () => {
    navigator.clipboard.writeText(link);
  };
  document.getElementById('push-notify')?.addEventListener('change', async (ev) => {
    try {
      await setPushNotifyAssessment(sb, user.id, ev.target.checked);
      profile.push_notify_assessment = ev.target.checked;
    } catch (e) {
      alert(e.message || 'Could not save notification preference.');
      ev.target.checked = !ev.target.checked;
    }
  });
  document.getElementById('qa-save-token')?.addEventListener('click', async () => {
    const msg = document.getElementById('qa-token-msg');
    const input = document.getElementById('qa-fcm-token');
    msg.textContent = '';
    try {
      await savePushToken(sb, user.id, { platform: 'android', token: input.value, deviceLabel: 'dev QA' });
      msg.textContent = 'Token saved. Complete an assessment to test push (requires FCM_SERVER_KEY on Supabase).';
      input.value = '';
    } catch (e) {
      msg.textContent = e.message || 'Save failed.';
    }
  });
  root.querySelectorAll('a.row').forEach((a) => {
    a.onclick = (e) => {
      e.preventDefault();
      route = `lead:${a.dataset.cid}`;
      render();
    };
  });
}

async function renderLead(root, customerId) {
  const { customer, subs } = await loadLeadDetail(customerId);
  const latest = subs[0];
  const talk = {
    already_investing: 'Open with partnership and depth—they invest heavily already.',
    ready_to_start: 'Offer a simple structured plan; they want guidance.',
    casual_interest: 'Lead with value and starter options.',
    not_ready: 'Nurture only; education, no pressure.',
  };
  root.innerHTML = `
    ${appHeaderHtml('<h1><a href="#" id="back" style="color:var(--accent);text-decoration:none;">← Leads</a></h1>')}
    <main>
      <div class="card">
        <h2 style="margin:0 0 8px;">${esc(customer.name)}</h2>
        <p class="lead">${esc(customer.phone || '')} ${customer.email ? '· ' + esc(customer.email) : ''}</p>
        ${
          latest
            ? `<p style="margin-top:10px;"><span class="badge">${esc(PERSONA_LABELS[latest.persona] || latest.persona)}</span></p>
        <p class="lead" style="margin-top:8px;">${esc(talk[latest.persona] || '')}</p>`
            : ''
        }
        <p style="margin-top:14px;">
          ${customer.phone ? `<a class="btn" href="tel:${esc(customer.phone)}">Call</a> ` : ''}
          ${customer.phone ? `<a class="btn" href="sms:${esc(customer.phone)}">Text</a> ` : ''}
          ${customer.email ? `<a class="btn" href="mailto:${esc(customer.email)}">Email</a>` : ''}
        </p>
      </div>
      <h2>Submission history</h2>
      ${subs
        .map(
          (s) => `<div class="card">
        <span class="badge">${esc(PERSONA_LABELS[s.persona] || s.persona)}</span>
        <p class="lead">${new Date(s.created_at).toLocaleString()}</p>
        ${submissionAnswersHtml(s)}
      </div>`,
        )
        .join('')}
    </main>
  `;
  wireUserMenu();
  document.getElementById('back').onclick = (e) => {
    e.preventDefault();
    route = 'home';
    render();
  };
}

async function render() {
  const root = document.getElementById('app');
  if (route === 'loading') {
    root.innerHTML = '<main><p class="lead">Loading…</p></main>';
    return;
  }
  if (!user) return renderLogin(root);
  if (needsOnboarding()) return renderOnboarding(root);
  if (route.startsWith('lead:')) return renderLead(root, route.slice(5));
  return renderHome(root);
}

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  user = session?.user || null;
  if (user) {
    await ensureProfile();
    if (needsOnboarding()) route = 'onboarding';
    else route = 'home';
  } else route = 'login';
  await render();
}

sb.auth.onAuthStateChange(async (_ev, session) => {
  user = session?.user || null;
  if (user) {
    await ensureProfile();
    route = needsOnboarding() ? 'onboarding' : 'home';
  } else route = 'login';
  await render();
});

mountEnvChrome(CC);
boot();