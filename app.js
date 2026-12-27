const CC = window.CC_CONFIG || {};
const CC_ENV = CC.env || 'development';
const IS_DEV = CC_ENV === 'development';
const IS_PROD = CC_ENV === 'production';
const SUPABASE_URL = CC.supabaseUrl || 'https://igfzsivcupfcigzrmltw.supabase.co';
const SUPABASE_ANON_KEY = CC.supabaseAnonKey || 'sb_publishable_m6SeJ_f2BPMUvGdR80xyow_zOvMFCp4';
const DEV_PROJECT_REF = CC.projectRef || 'igfzsivcupfcigzrmltw';
// Bump x on each PR. beta 2.2.10 = security fixes.
const APP_VERSION = 'beta 2.2.10';

function applyEnvironmentChrome() {
  const ver = document.getElementById('app-version');
  if (ver) ver.textContent = 'Version ' + APP_VERSION + (IS_DEV ? ' · Dev' : '');
  const emailForm = document.getElementById('login-email-form');
  if (emailForm && !IS_DEV) emailForm.remove();
  if (!IS_DEV) return;
  if (emailForm) emailForm.style.display = '';
  const blurb = document.getElementById('login-blurb');
  if (blurb) blurb.textContent = 'Sign in with Google, or with email and password.';
  document.body.classList.add('env-dev');
  document.title = 'CustomerCircle (Dev)';
  const appTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appTitle) appTitle.setAttribute('content', 'CustomerCircle Dev');
  ['header-dev-pill', 'login-dev-pill'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'inline-block';
  });
  const loginBar = document.getElementById('login-dev-banner');
  if (loginBar) {
    loginBar.style.display = 'block';
    loginBar.setAttribute('aria-hidden', 'false');
  }
  const app = document.getElementById('app');
  if (app && !document.getElementById('env-banner')) {
    const banner = document.createElement('div');
    banner.id = 'env-banner';
    banner.className = 'env-dev-banner';
    banner.textContent = 'DEV · ' + APP_VERSION + ' — Development database (test data OK)';
    app.insertBefore(banner, app.firstChild);
  }
  const loginNote = document.getElementById('login-env-note');
  if (loginNote) {
    loginNote.style.display = 'block';
    loginNote.textContent = 'You are signing in to the development environment.';
  }
}
applyEnvironmentChrome();
function previewShareRows() {
  return previewShares.map(s => ({
    owner_id: s.owner_id,
    owner_label: s.owner_label,
    shared_at: s.shared_at,
    customer_count: (s.customers || []).length,
    permission: s.permission === 'log' ? 'log' : 'view'
  }));
}
function previewSharedCircle(ownerId) {
  const share = previewShares.find(s => String(s.owner_id) === String(ownerId));
  if (!share) return null;
  return {
    customers: (share.customers || []).map(c => ({ ...c })),
    activities: (share.activities || []).map(a => ({ ...a })),
    permission: share.permission === 'log' ? 'log' : 'view'
  };
}
function seedPreviewShares() {
  const now = new Date().toISOString();
  previewShares = [
    {
      owner_id: 'preview-owner-jordan',
      owner_label: 'Jordan Hale',
      shared_at: now,
      permission: 'view',
      customers: [
        { id: 'jh-1', name: 'Avery Lane', phone: '555-0190', email: 'avery@email.com', preferred: 'Text', how_met: 'School', amway_id: '', last_contact: addDays(-4), notes: '' },
        { id: 'jh-2', name: 'Morgan Ellis', phone: '', email: 'morgan@email.com', preferred: 'Email', how_met: 'Meeting', amway_id: '', last_contact: addDays(-11), notes: '' }
      ],
      activities: [
        { id: 'jh-a1', customer_id: 'jh-1', date: addDays(-4), type: 'Text', notes: 'Checked in' },
        { id: 'jh-a2', customer_id: 'jh-2', date: addDays(-11), type: 'Email', notes: 'Sent catalog' }
      ]
    },
    {
      owner_id: 'preview-owner-riley',
      owner_label: 'Riley Nguyen',
      shared_at: now,
      permission: 'log',
      customers: [
        { id: 'rn-1', name: 'Casey Patel', phone: '555-0177', email: '', preferred: 'Call', how_met: 'Gym', amway_id: '', last_contact: addDays(-2), notes: '' },
        { id: 'rn-2', name: 'Quinn Brooks', phone: '', email: 'quinn@email.com', preferred: 'Text', how_met: 'Neighbor', amway_id: '', last_contact: addDays(-8), notes: '' }
      ],
      activities: [
        { id: 'rn-a1', customer_id: 'rn-1', date: addDays(-2), type: 'Call', notes: 'Talked about samples' }
      ]
    }
  ];
}
function previewClient() {
  const bags = () => ({ customers, activities, reminders });
  return {
    auth: { getSession: async () => ({ data: { session: null } }), signInWithOAuth: async () => ({ error: null }), signInWithPassword: async () => ({ data: { session: null, user: null }, error: { message: 'Email sign-in is not available in preview.', code: 'preview' } }), signOut: async () => ({}) },
    rpc: async (fn, params) => {
      if (fn === 'find_ibo') return { data: 'preview-user', error: null };
      if (fn === 'create_share') return { data: { ok: true }, error: null };
      if (fn === 'list_shares_received') {
        return { data: previewShareRows(), error: null };
      }
      if (fn === 'get_shared_circle') {
        const circle = previewSharedCircle(params && params.p_owner_id);
        if (!circle) return { data: null, error: { message: 'not_shared' } };
        return { data: circle, error: null };
      }
      return { data: null, error: { message: 'Unknown rpc' } };
    },
    functions: {
      invoke: async (name) => {
        if (name === 'extract-orders') return { data: { orders: previewExtractedOrders() }, error: null };
        if (name === 'smooth-function') return { data: { actions: [] }, error: null };
        return { data: null, error: { message: 'Unknown function' } };
      }
    },
    from(name) {
      const state = { op: 'select', row: null, patch: null, filters: [] };
      const api = {
        select() { return api; },
        insert(row) { state.op = 'insert'; state.row = row; return api; },
        update(row) { state.op = 'update'; state.patch = row; return api; },
        delete() { state.op = 'delete'; return api; },
        eq(key, value) { state.filters.push([key, value]); return api; },
        order() { return api; },
        limit() { return api; },
        maybeSingle() { return Promise.resolve({ data: { amway_id: myIbo }, error: null }); },
        single() { return api._run(true); },
        then(resolve, reject) { return api._run(false).then(resolve, reject); },
        _run(single) {
          const bag = bags()[name];
          if (state.op === 'insert') {
            const row = { id: 'p' + Date.now() + Math.random().toString(36).slice(2, 8), created_at: new Date().toISOString(), customer_type: 'prospect', amway_member: false, ...state.row };
            if (name === 'profiles') myIbo = row.amway_id || myIbo;
            return Promise.resolve({ data: single ? row : [row], error: null });
          }
          if (state.op === 'update' && bag) {
            bag.forEach(item => {
              if (state.filters.every(([k, v]) => item[k] === v)) Object.assign(item, state.patch);
            });
            if (name === 'profiles') myIbo = state.patch.amway_id ?? myIbo;
            return Promise.resolve({ data: null, error: null });
          }
          if (state.op === 'delete' && bag) {
            for (let i = bag.length - 1; i >= 0; i--) {
              if (state.filters.every(([k, v]) => bag[i][k] === v)) bag.splice(i, 1);
            }
            return Promise.resolve({ data: null, error: null });
          }
          const rows = (bag || []).filter(item => state.filters.every(([k, v]) => item[k] === v));
          return Promise.resolve({ data: single ? (rows[0] || null) : rows, error: null });
        }
      };
      return api;
    }
  };
}
const MOCK_PREVIEW = new URLSearchParams(location.search).has('preview');
let sb;
try {
  sb = MOCK_PREVIEW ? previewClient() : window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} catch (e) {
  sb = previewClient();
}

let currentUser = null;
let customers = [];
let activities = [];
let reminders = [];
let completedReminders = [];
let currentView = 'home';
let myIbo = '';
let sharesReceived = [];
let sharedSession = null;
let sharedCircles = [];
let expandedShareOwners = new Set();
let previewShares = [];
let orderImport = null;
let csvImport = null;
let uploadNotice = '';
let pending = null;
let helperOpen = false;
let homeActivityExpanded = false;
let chatUiCleared = false;
let pendingReminderDoneId = null;
const SCHEMA_CACHE_COL = /Could not find the '([^']+)' column of '([^']+)'/i;
const tableColumns = { customers: null, activities: null, reminders: null };
const missingColumns = { customers: new Set(), activities: new Set(), reminders: new Set() };
const OUTREACH_SQL_HINT = 'Run supabase/migrations/20261123120000_customer_outreach_protocols.sql in the Supabase SQL editor, then reload.';
const ORDER_FIELDS_SQL_HINT = 'Run supabase/migrations/20261205220000_activity_order_fields.sql in the Supabase SQL editor, then reload.';

function rememberTableColumns(table, rows) {
  if (!tableColumns[table] && rows && rows[0]) tableColumns[table] = new Set(Object.keys(rows[0]));
}
function dropColumn(table, col) {
  if (!missingColumns[table]) missingColumns[table] = new Set();
  missingColumns[table].add(col);
  if (tableColumns[table]) tableColumns[table].delete(col);
}
function hasColumn(table, col) {
  if (missingColumns[table] && missingColumns[table].has(col)) return false;
  const set = tableColumns[table];
  if (!set) return true;
  return set.has(col);
}
function pickColumns(table, patch) {
  const out = {};
  Object.keys(patch).forEach(k => { if (hasColumn(table, k)) out[k] = patch[k]; });
  return out;
}
function schemaCacheMiss(message) {
  const m = String(message || '').match(SCHEMA_CACHE_COL);
  return m ? { column: m[1], table: m[2] } : null;
}
function sqlHintForColumn(table, column) {
  if (table === 'customers' && /^(outreach_protocol|protocol_anchor|protocol_meta)$/.test(column)) return OUTREACH_SQL_HINT;
  if (table === 'reminders' && /^(source|protocol_step)$/.test(column)) return OUTREACH_SQL_HINT;
  if (table === 'activities' && /^(order_number|amount|pv)$/.test(column)) return ORDER_FIELDS_SQL_HINT;
  return '';
}
async function updateRow(table, id, patch) {
  let payload = pickColumns(table, patch);
  if (!Object.keys(payload).length) return { error: null, payload };
  for (let i = 0; i < 8; i++) {
    const { error } = await sb.from(table).update(payload).eq('id', id);
    if (!error) return { error: null, payload };
    const miss = schemaCacheMiss(error.message);
    if (!miss || miss.table !== table || !(miss.column in payload)) return { error, payload };
    dropColumn(table, miss.column);
    delete payload[miss.column];
    if (!Object.keys(payload).length) return { error: null, payload };
  }
  return { error: { message: 'Could not save.' }, payload };
}
async function insertRow(table, row) {
  let payload = pickColumns(table, row);
  for (let i = 0; i < 8; i++) {
    if (!Object.keys(payload).length) return { data: null, error: { message: 'Could not save.' } };
    const { data, error } = await sb.from(table).insert(payload).select().single();
    if (!error) {
      if (data) rememberTableColumns(table, [data]);
      return { data, error: null };
    }
    const miss = schemaCacheMiss(error.message);
    if (!miss || miss.table !== table || !(miss.column in payload)) return { data: null, error };
    dropColumn(table, miss.column);
    delete payload[miss.column];
  }
  return { data: null, error: { message: 'Could not save.' } };
}
async function clearChatForSession() {
  if (!confirm('Clear messages from this screen for now? Nothing is deleted from your account — refresh the page to see your history again.')) return;
  chatUiCleared = true;
  const chat = document.getElementById('chat');
  chat.innerHTML = '<div class="chat-cleared-note">Chat cleared for now. Refresh the page to see your saved messages again.</div>';
}
function bindChrome() {
  document.querySelectorAll('label.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => showView(btn.getAttribute('for').replace('tab-', '')));
  });
  bindHomeKpiTips();
  if (!document.body.dataset.helperBound) {
    document.body.dataset.helperBound = '1';
    document.addEventListener('click', (e) => {
      if (!helperOpen) return;
      if (e.target.closest('#helper-pop') || e.target.closest('#chat-plus')) return;
      closeHelper();
    });
  }
}
bindChrome();

function today() { return new Date().toISOString().slice(0, 10); }
function formatDate(d) {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function daysBetween(a, b) { return Math.floor((new Date(b) - new Date(a)) / 86400000); }

const OUTREACH = {
  monthly: { warnDays: 25 },
  quarterly: { warnDays: 80 },
  firstTimeOrder: { day7: 7, day30: 30 }
};
const OUTREACH_LABELS = {
  none: 'None',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  first_time_order: 'First time order'
};

function parseProtocolMeta(c) {
  const m = c && c.protocol_meta;
  if (!m) return {};
  if (typeof m === 'object') return { ...m };
  try { return JSON.parse(m); } catch (e) { return {}; }
}
function lastCrmTouchDate(customerId) {
  const last = lastContactForCustomer(customerId);
  const touch = last && last.date ? last.date : null;
  const c = customerById(customerId);
  const ack = c ? parseProtocolMeta(c).last_protocol_done : null;
  if (!touch && !ack) return null;
  if (!touch) return ack;
  if (!ack) return touch;
  return touch > ack ? touch : ack;
}
function latestPurchaseDate(customerId) {
  const buys = activities.filter(a => a.customer_id === customerId && a.type === 'Purchase' && a.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  return buys.length ? buys[0].date : null;
}
function protocolOrderAnchor(c) {
  if (c.protocol_anchor) return c.protocol_anchor;
  return latestPurchaseDate(c.id);
}
function addDaysFrom(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function computeProtocolDue(c, asOf) {
  const t = asOf || today();
  const proto = c.outreach_protocol || 'none';
  if (proto === 'monthly') {
    const touch = lastCrmTouchDate(c.id);
    const base = touch || c.last_contact;
    if (!base) return { step: 'monthly', action: 'Monthly touch base', dueDate: t };
    if (daysBetween(base, t) < OUTREACH.monthly.warnDays) return null;
    return { step: 'monthly', action: 'Monthly touch base', dueDate: addDaysFrom(base, OUTREACH.monthly.warnDays) };
  }
  if (proto === 'quarterly') {
    const touch = lastCrmTouchDate(c.id);
    const base = touch || c.last_contact;
    if (!base) return { step: 'quarterly', action: 'Quarterly touch base', dueDate: t };
    if (daysBetween(base, t) < OUTREACH.quarterly.warnDays) return null;
    return { step: 'quarterly', action: 'Quarterly touch base', dueDate: addDaysFrom(base, OUTREACH.quarterly.warnDays) };
  }
  if (proto === 'first_time_order') {
    const anchor = protocolOrderAnchor(c);
    if (!anchor) return null;
    const meta = parseProtocolMeta(c);
    if (!meta.fto_7_done && daysBetween(anchor, t) >= OUTREACH.firstTimeOrder.day7) {
      return { step: 'fto_7', action: 'Check if products arrived', dueDate: addDaysFrom(anchor, OUTREACH.firstTimeOrder.day7) };
    }
    if (meta.fto_7_done && !meta.fto_30_done && daysBetween(anchor, t) >= OUTREACH.firstTimeOrder.day30) {
      return { step: 'fto_30', action: 'How are products working?', dueDate: addDaysFrom(anchor, OUTREACH.firstTimeOrder.day30) };
    }
  }
  return null;
}
function outreachProtocolLabel(c) {
  return OUTREACH_LABELS[c.outreach_protocol || 'none'] || '';
}
function reminderProtocolBadge(r) {
  if ((r.source || 'manual') !== 'protocol') return '';
  const map = { monthly: 'Monthly', quarterly: 'Quarterly', fto_7: 'First order · day 7', fto_30: 'First order · day 30' };
  const label = map[r.protocol_step] || 'Protocol';
  return '<span class="protocol-badge">' + esc(label) + '</span>';
}
async function reconcileProtocolReminders() {
  if (!currentUser) return;
  if (!hasColumn('customers', 'outreach_protocol') || !hasColumn('reminders', 'source')) return;
  const t = today();
  for (const c of customers) {
    const proto = c.outreach_protocol || 'none';
    const openProto = reminders.filter(r => r.customer_id === c.id && (r.source || 'manual') === 'protocol');
    if (proto === 'none') {
      for (const r of openProto) {
        await sb.from('reminders').delete().eq('id', r.id);
        reminders = reminders.filter(x => x.id !== r.id);
      }
      continue;
    }
    const due = computeProtocolDue(c, t);
    if (!due) {
      for (const r of openProto) {
        await sb.from('reminders').delete().eq('id', r.id);
        reminders = reminders.filter(x => x.id !== r.id);
      }
      continue;
    }
    const match = openProto.find(r => r.protocol_step === due.step);
    if (match) {
      if (match.reminder_date !== due.dueDate || (match.action || '') !== due.action) {
        const { error } = await sb.from('reminders').update({ reminder_date: due.dueDate, action: due.action }).eq('id', match.id);
        if (!error) { match.reminder_date = due.dueDate; match.action = due.action; }
      }
      for (const r of openProto.filter(x => x.id !== match.id)) {
        await sb.from('reminders').delete().eq('id', r.id);
        reminders = reminders.filter(x => x.id !== r.id);
      }
    } else {
      for (const r of openProto) {
        await sb.from('reminders').delete().eq('id', r.id);
        reminders = reminders.filter(x => x.id !== r.id);
      }
      const row = {
        user_id: currentUser.id,
        customer_id: c.id,
        reminder_date: due.dueDate,
        action: due.action,
        completed: false,
        source: 'protocol',
        protocol_step: due.step
      };
      const { data, error } = await insertRow('reminders', row);
      if (!error && data) {
        reminders.push(data);
      } else if (error) {
        console.warn('Protocol reminder sync:', error.message);
      }
    }
  }
  if (currentView === 'followup') renderFollowUp();
  if (currentView === 'home') renderHome();
}
function startLogContact(customerId) {
  const c = customerById(customerId);
  if (!c) return;
  pendingReminderDoneId = null;
  openChatSheet(true);
  const input = document.getElementById('chat-input');
  input.value = 'Called ' + c.name + ' ';
  input.focus();
}
function activityTypeForReminder(r) {
  const a = String(r.action || '').toLowerCase();
  if (/\bcall/.test(a)) return 'Call';
  if (/\btext/.test(a)) return 'Text';
  if (/\bemail/.test(a)) return 'Email';
  if (/\bmeet/.test(a)) return 'Meeting';
  return 'Follow-up';
}
async function maybeCompletePendingReminder(customerId) {
  const id = pendingReminderDoneId;
  if (!id) return;
  const r = reminders.find(x => x.id === id);
  if (!r || r.customer_id !== customerId) return;
  pendingReminderDoneId = null;
  await finalizeReminderComplete(id);
}
async function finalizeReminderComplete(id) {
  const r = reminders.find(x => x.id === id);
  if (!r) return;
  if ((r.source || 'manual') === 'protocol') {
    const c = customerById(r.customer_id);
    if (c) {
      const meta = parseProtocolMeta(c);
      if (r.protocol_step === 'fto_7') meta.fto_7_done = true;
      else if (r.protocol_step === 'fto_30') meta.fto_30_done = true;
      else meta.last_protocol_done = today();
      const { error } = await updateRow('customers', c.id, { protocol_meta: meta });
      if (!error) c.protocol_meta = meta;
    }
  }
  await sb.from('reminders').update({ completed: true }).eq('id', id);
  reminders = reminders.filter(x => x.id !== id);
  completedReminders = [{ ...r, completed: true }].concat(completedReminders.filter(x => x.id !== id));
  await reconcileProtocolReminders();
  refreshFollowUpViews();
}
async function doneReminder(id) {
  const r = reminders.find(x => x.id === id);
  const c = customerById(r && r.customer_id);
  if (!r || !c) return;
  pendingReminderDoneId = id;
  openChatSheet(true);
  const note = r.action && r.action !== 'Check in' ? r.action : '';
  await finishActivity(c, activityTypeForReminder(r), note);
}
function daysUntilWeekday(target) {
  const diff = target - new Date().getDay();
  return diff <= 0 ? diff + 7 : diff;
}
function addDays(n) {
  const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10);
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, function (c) {
    return '&#' + c.charCodeAt(0) + ';';
  });
}
function escAttr(s) { return esc(s); }
function safeTelHref(phone) {
  const cleaned = String(phone ?? '').replace(/[^\d+().\-\s]/g, '');
  return cleaned.trim() ? 'tel:' + cleaned : '';
}
function safeSmsHref(phone) {
  const tel = safeTelHref(phone);
  return tel ? 'sms:' + tel.slice(4) : '';
}
function safeMailHref(email) {
  const cleaned = String(email ?? '').trim();
  if (!/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(cleaned)) return '';
  return 'mailto:' + cleaned;
}
function displayName() {
  const m = currentUser?.user_metadata || {};
  return (m.full_name || m.name || '').trim();
}
function timeOfDayGreeting(d) {
  const h = (d || new Date()).getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}
function homeGreetingText() {
  const name = displayName();
  const first = name ? name.split(' ')[0] : '';
  return first ? timeOfDayGreeting() + ', ' + first : 'Welcome back';
}
function paintHomeGreeting() {
  const greet = document.getElementById('home-greeting');
  if (greet) greet.textContent = homeGreetingText();
}

function setLoginError(message) {
  const el = document.getElementById('login-error');
  if (el) el.textContent = message || '';
}
function passwordSignInMessage(error) {
  const code = String((error && (error.code || error.error_code)) || '');
  const message = String((error && error.message) || '');
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'Email or password is incorrect.';
  }
  return message || 'Could not sign in.';
}
async function signIn() {
  setLoginError('');
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname }
  });
  if (error) setLoginError(error.message);
}
async function signInWithPassword(event) {
  if (event) event.preventDefault();
  if (!IS_DEV) return;
  setLoginError('');
  const emailEl = document.getElementById('login-email');
  const passwordEl = document.getElementById('login-password');
  const email = (emailEl && emailEl.value ? emailEl.value : '').trim();
  const password = passwordEl && passwordEl.value ? passwordEl.value : '';
  if (!email || !password) {
    setLoginError('Enter your email and password.');
    return;
  }
  const button = event && event.target && event.target.querySelector
    ? event.target.querySelector('button[type="submit"]')
    : null;
  if (button) button.disabled = true;
  try {
    const { error } = await sb.auth.signInWithPassword({ email: email, password: password });
    if (error) {
      setLoginError(passwordSignInMessage(error));
      if (button) button.disabled = false;
      return;
    }
    location.reload();
  } catch (err) {
    setLoginError('Could not sign in. Check your connection and try again.');
    if (button) button.disabled = false;
  }
}
async function signOut() { await sb.auth.signOut(); location.reload(); }

async function boot() {
  if (MOCK_PREVIEW) {
    currentUser = { id: 'preview', user_metadata: { full_name: 'McKinley' } };
    myIbo = '1234567';
    const previewMonth = new Date().toISOString().slice(0, 7) + '-01T12:00:00.000Z';
    customers = [
      { id: '1', name: 'Sarah Johnson', phone: '555-0101', email: 'sarah@email.com', preferred: 'Text', how_met: 'School', amway_id: '', last_contact: today(), notes: '', customer_type: 'customer', amway_member: false, created_at: previewMonth },
      { id: '2', name: 'Mike Chen', phone: '555-0144', email: '', preferred: 'Call', how_met: 'Coffee shop', amway_id: '88921', last_contact: addDays(-21), notes: '', customer_type: 'customer', amway_member: true, amway_membership_start: addDays(-60), amway_membership_confirmed_at: addDays(-32), amway_membership_snooze_until: null, created_at: addDays(-60) + 'T12:00:00.000Z' },
      { id: '3', name: 'Wes Jones', phone: '', email: 'wes@email.com', preferred: 'Email', how_met: 'Meeting', amway_id: '', last_contact: addDays(-3), notes: '', customer_type: 'prospect', amway_member: false, created_at: new Date().toISOString() },
      { id: '4', name: 'Carter Cundiff', phone: '', email: '', preferred: 'Text', how_met: 'Family', amway_id: '', last_contact: addDays(-20), notes: '', customer_type: 'customer', amway_member: false, created_at: addDays(-90) + 'T12:00:00.000Z' },
      { id: '5', name: 'Pat Rivera', phone: '555-0188', email: 'pat@email.com', preferred: 'Text', how_met: 'Gym', amway_id: '', last_contact: addDays(-40), notes: '', customer_type: 'customer', amway_member: false, created_at: addDays(-140) + 'T12:00:00.000Z' }
    ];
    activities = [
      { id: 'a1', customer_id: '1', date: today(), type: 'Call', notes: 'Talked about samples' },
      { id: 'a5', customer_id: '1', date: addDays(-12), type: 'Purchase', notes: 'Monthly order' },
      { id: 'a2', customer_id: '2', date: addDays(-21), type: 'Text', notes: 'Checked in' },
      { id: 'a6', customer_id: '2', date: addDays(-5), type: 'Purchase', notes: 'Reorder', order_number: '110259366', amount: 204.89, pv: 40.1 },
      { id: 'a3', customer_id: '3', date: addDays(-2), type: 'Email', notes: 'Follow-up on order' },
      { id: 'a4', customer_id: '1', date: addDays(-4), type: 'Text', notes: 'Quick check-in' },
      { id: 'a7', customer_id: '5', date: addDays(-130), type: 'Purchase', notes: 'Nutrilite Daily', order_number: '108100111', amount: 86.40, pv: 22.0 },
      { id: 'a8', customer_id: '5', date: addDays(-85), type: 'Purchase', notes: 'Nutrilite Daily', order_number: '109200222', amount: 86.40, pv: 22.0 },
      { id: 'a9', customer_id: '5', date: addDays(-40), type: 'Purchase', notes: 'Nutrilite Daily', order_number: '110300333', amount: 86.40, pv: 22.0 },
      { id: 'a10', customer_id: '4', date: addDays(-1), type: 'Purchase', notes: 'Family order', order_number: '111768131', amount: 360.44, pv: 87.76 }
    ];
    reminders = [
      { id: 'r1', customer_id: '2', reminder_date: today(), action: 'Check in', completed: false }
    ];
    completedReminders = [
      { id: 'r-done-1', customer_id: '1', reminder_date: addDays(-1), action: 'Check in after samples', completed: true }
    ];
    seedPreviewShares();
    rememberTableColumns('customers', customers);
    rememberTableColumns('activities', activities);
    rememberTableColumns('reminders', reminders.concat(completedReminders));
    document.getElementById('login-screen').style.display = 'none';
    document.body.classList.add('in'); document.getElementById('app').style.display = '';
    renderHelper();
    await addMessage('Welcome back McKinley', 'bot', false, false);
    await addMessage('Called Sarah Johnson about samples', 'user', false, false);
    await addMessage('Logged <strong>Call</strong> for Sarah Johnson: Talked about samples.', 'bot', true, false);
    showView('home');
    document.getElementById('chat-input').addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });
    await runMembershipNotifications();
    tipsWorkflow();
    return;
  }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  currentUser = session.user;
  document.getElementById('login-screen').style.display = 'none';
  document.body.classList.add('in'); document.getElementById('app').style.display = '';
  await loadData();
  renderHelper();
  await restoreChat();
  syncChatComposerPlacement();
  showView('home');
  document.getElementById('chat-input').addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });
  tipsWorkflow();
}

async function loadData() {
  const uid = currentUser.id;
  const [c, a, r, done] = await Promise.all([
    sb.from('customers').select('*').eq('user_id', uid).order('name'),
    sb.from('activities').select('*').eq('user_id', uid).order('date', { ascending: false }),
    sb.from('reminders').select('*').eq('user_id', uid).eq('completed', false).order('reminder_date'),
    sb.from('reminders').select('*').eq('user_id', uid).eq('completed', true).order('reminder_date', { ascending: false }).limit(80)
  ]);
  if (c.error) { await addMessage('Could not load customers. Run the SQL setup in Supabase first. ' + c.error.message); }
  customers = c.data || [];
  activities = a.data || [];
  reminders = r.data || [];
  completedReminders = done.data || [];
  rememberTableColumns('customers', customers);
  rememberTableColumns('activities', activities);
  rememberTableColumns('reminders', reminders);
  const profile = await sb.from('profiles').select('amway_id').eq('id', uid).maybeSingle();
  myIbo = profile.data?.amway_id || '';
  await reconcileProtocolReminders();
  await runMembershipNotifications();
}

function customerTypeOf(c) {
  const t = (c && c.customer_type) || 'prospect';
  return t === 'customer' ? 'customer' : 'prospect';
}
function customerTypeLabel(c) {
  return customerTypeOf(c) === 'customer' ? 'Customer' : 'Prospect';
}
function newCustomerDefaults(extra) {
  return { customer_type: 'prospect', amway_member: false, amway_membership_start: null, amway_membership_confirmed_at: null, amway_membership_snooze_until: null, ...extra };
}
function calendarMonthPrefix(d) {
  const x = d || new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
}
function createdThisCalendarMonth(c) {
  const raw = c && c.created_at;
  if (!raw) return false;
  return String(raw).slice(0, 7) === calendarMonthPrefix();
}
function lastPurchaseDate(customerId) {
  const purchases = activities.filter(a => a.customer_id === customerId && String(a.type || '').toLowerCase() === 'purchase' && a.date);
  if (!purchases.length) return '';
  return purchases.map(a => a.date).sort().pop();
}
function hasPurchaseOnOrAfter(customerId, sinceDate) {
  return activities.some(a => a.customer_id === customerId && String(a.type || '').toLowerCase() === 'purchase' && a.date && a.date >= sinceDate);
}
function hasPurchaseThisCalendarMonth(customerId) {
  const month = calendarMonthPrefix();
  return activities.some(a => a.customer_id === customerId && String(a.type || '').toLowerCase() === 'purchase' && (a.date || '').slice(0, 7) === month);
}
function hasCommunicationOnOrAfter(customerId, sinceDate) {
  if (activities.some(a => a.customer_id === customerId && a.date && a.date >= sinceDate)) return true;
  const c = customerById(customerId);
  return !!(c && c.last_contact && c.last_contact >= sinceDate);
}
function homeKpiTile(value, label, tip) {
  return `<div class="home-kpi-tile"><div class="home-kpi-tile-top"><strong>${value}</strong><button type="button" class="home-kpi-info" data-kpi-tip="${escAttr(tip)}" aria-expanded="false" aria-label="Info: ${escAttr(label)}">ⓘ</button></div><span class="kpi-label">${esc(label)}</span></div>`;
}
function closeKpiTip() {
  const pop = document.getElementById('kpi-tip-popover');
  if (!pop) return;
  pop.classList.remove('show', 'tip-below', 'tip-above');
  pop.setAttribute('aria-hidden', 'true');
  pop.textContent = '';
  document.querySelectorAll('.home-kpi-info[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  if (window._kpiTipDismiss) {
    document.removeEventListener('click', window._kpiTipDismiss, true);
    document.removeEventListener('touchstart', window._kpiTipDismiss, true);
    window._kpiTipDismiss = null;
  }
}
function openKpiTip(btn) {
  const tip = btn.getAttribute('data-kpi-tip');
  if (!tip) return;
  const pop = document.getElementById('kpi-tip-popover');
  const same = btn.getAttribute('aria-expanded') === 'true';
  closeKpiTip();
  if (same) return;
  btn.setAttribute('aria-expanded', 'true');
  pop.textContent = tip;
  pop.setAttribute('aria-hidden', 'false');
  pop.classList.add('show', 'tip-below');
  pop.style.left = '-9999px';
  pop.style.top = '0';
  const r = btn.getBoundingClientRect();
  const margin = 12;
  const popW = pop.offsetWidth;
  const popH = pop.offsetHeight;
  let left = r.left + r.width / 2 - popW / 2;
  left = Math.max(margin, Math.min(window.innerWidth - popW - margin, left));
  let top = r.bottom + 8;
  let above = false;
  if (top + popH > window.innerHeight - margin) {
    top = r.top - popH - 8;
    above = true;
    pop.classList.remove('tip-below');
    pop.classList.add('tip-above');
  }
  pop.style.left = left + 'px';
  pop.style.top = Math.max(margin, top) + 'px';
  window._kpiTipDismiss = (e) => {
    if (e.target.closest('.home-kpi-info') || e.target.closest('#kpi-tip-popover')) return;
    closeKpiTip();
  };
  setTimeout(() => {
    document.addEventListener('click', window._kpiTipDismiss, true);
    document.addEventListener('touchstart', window._kpiTipDismiss, true);
  }, 0);
}
function bindHomeKpiTips() {
  const root = document.getElementById('home-kpis');
  if (!root || root.dataset.kpiTipsBound) return;
  root.dataset.kpiTipsBound = '1';
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.home-kpi-info');
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    openKpiTip(btn);
  });
}
function membershipAnchorDay(startStr) {
  if (!startStr) return 1;
  return parseInt(String(startStr).slice(8, 10), 10) || 1;
}
function membershipPeriodStart(startStr, refStr) {
  const ref = refStr || today();
  const [y, m, d] = ref.split('-').map(Number);
  const anchor = membershipAnchorDay(startStr);
  const dim = new Date(y, m, 0).getDate();
  const dayThis = Math.min(anchor, dim);
  if (d >= dayThis) {
    return y + '-' + String(m).padStart(2, '0') + '-' + String(dayThis).padStart(2, '0');
  }
  const prev = new Date(y, m - 1, 1);
  const py = prev.getFullYear();
  const pm = prev.getMonth() + 1;
  const dimPrev = new Date(py, pm, 0).getDate();
  const dayPrev = Math.min(anchor, dimPrev);
  return py + '-' + String(pm).padStart(2, '0') + '-' + String(dayPrev).padStart(2, '0');
}
function membershipConfirmationDue(c) {
  if (!c || !c.amway_member || !c.amway_membership_start) return false;
  if (c.amway_membership_snooze_until && new Date(c.amway_membership_snooze_until) > new Date()) return false;
  const periodStart = membershipPeriodStart(c.amway_membership_start, today());
  if (today() < periodStart) return false;
  const confirmed = c.amway_membership_confirmed_at ? String(c.amway_membership_confirmed_at).slice(0, 10) : '';
  return !confirmed || confirmed < periodStart;
}
function customersNeedingMembershipConfirm() {
  return customers.filter(membershipConfirmationDue).sort((a, b) => a.name.localeCompare(b.name));
}
function homeKpiStats() {
  const since90 = addDays(-90);
  const prospects = customers.filter(c => customerTypeOf(c) === 'prospect');
  const paying = customers.filter(c => customerTypeOf(c) === 'customer');
  const members = customers.filter(c => !!c.amway_member);
  const month = calendarMonthPrefix();
  return {
    prospectsActive90: prospects.filter(c => hasCommunicationOnOrAfter(c.id, since90)).length,
    prospectsNewMonth: prospects.filter(createdThisCalendarMonth).length,
    customersActive90: paying.filter(c => hasPurchaseOnOrAfter(c.id, since90)).length,
    customersOrderingMonth: paying.filter(c => hasPurchaseThisCalendarMonth(c.id)).length,
    membersActive90: members.filter(c => hasPurchaseOnOrAfter(c.id, since90)).length,
    membersNewMonth: members.filter(c => c.amway_membership_start && String(c.amway_membership_start).slice(0, 7) === month).length,
    openCount: openRemindersSorted().length
  };
}
async function applyActivityCustomerUpdates(person, type, activityDate) {
  const d = activityDate || today();
  await updateRow('customers', person.id, { last_contact: d });
  person.last_contact = d;
  if (String(type || '').toLowerCase() === 'purchase') {
    if (customerTypeOf(person) !== 'customer') {
      await updateRow('customers', person.id, { customer_type: 'customer' });
      person.customer_type = 'customer';
    }
    if (hasColumn('customers', 'protocol_anchor') && (person.outreach_protocol || 'none') === 'first_time_order' && !person.protocol_anchor) {
      await updateRow('customers', person.id, { protocol_anchor: d });
      person.protocol_anchor = d;
    }
  }
  await reconcileProtocolReminders();
  if (currentView === 'home') renderHome();
}
function closeNotifyModal() {
  const el = document.getElementById('notify-modal');
  if (el) { el.classList.remove('show'); el.innerHTML = ''; }
}
function showMembershipConfirmDialog(c) {
  return new Promise(resolve => {
    const el = document.getElementById('notify-modal');
    const anchor = formatDate(c.amway_membership_start);
    el.innerHTML = `<div class="modal-content" role="dialog" aria-labelledby="notify-title">
      <div class="heard-label">Notifications</div>
      <h3 id="notify-title" style="margin:6px 0 10px;">Amway membership check-in</h3>
      <p style="line-height:1.45;margin-bottom:14px;">Confirm whether <strong>${esc(c.name)}</strong> is still an active Amway member. Membership started ${esc(anchor)}; we can’t sync Amway automatically, so please confirm each month.</p>
      <button class="btn" style="margin-top:0;" data-act="membershipNotifyAction" data-id="${c.id}" data-arg="active">Still Active</button>
      <button class="btn ghost" data-act="membershipNotifyAction" data-id="${c.id}" data-arg="inactive">No Longer Active</button>
      <button class="btn ghost" data-act="membershipNotifyAction" data-id="${c.id}" data-arg="snooze">Confirm Later (24h)</button>
    </div>`;
    window._notifyResolve = resolve;
    el.classList.add('show');
  });
}
async function membershipNotifyAction(id, action) {
  const c = customerById(id);
  if (!c) { closeNotifyModal(); if (window._notifyResolve) { window._notifyResolve(); window._notifyResolve = null; } return; }
  let patch = {};
  if (action === 'active') {
    patch = { amway_member: true, amway_membership_confirmed_at: today(), amway_membership_snooze_until: null };
  } else if (action === 'inactive') {
    patch = { amway_member: false, amway_membership_snooze_until: null };
  } else {
    patch = { amway_membership_snooze_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() };
  }
  const { error, payload } = await updateRow('customers', id, patch);
  if (error) { alert(error.message); return; }
  Object.assign(c, payload);
  closeNotifyModal();
  if (currentView === 'home') renderHome();
  if (window._notifyResolve) { window._notifyResolve(); window._notifyResolve = null; }
}
async function runMembershipNotifications() {
  const due = customersNeedingMembershipConfirm();
  for (const c of due) await showMembershipConfirmDialog(c);
}

function customerPicker(pickerId, selectedId) {
  const list = [...customers].sort((a, b) => a.name.localeCompare(b.name));
  const blank = selectedId ? '' : '<option value="" selected>Choose a customer</option>';
  const opts = list.map(c => '<option value="' + c.id + '"' + (c.id === selectedId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  return '<select class="who-pick" id="' + pickerId + '">' + blank + opts + '</select>';
}
function pickedCustomer(pickerId) {
  const el = document.getElementById(pickerId);
  return el ? customerById(el.value) : null;
}
function customerById(id) { return customers.find(c => c.id === id); }
function whoLink(id, label) {
  return '<a class="who" href="#" data-open-card="' + escAttr(id) + '">' + esc(label) + '</a>';
}
function findInText(text) {
  if (!text) return null;
  const lower = text.toLowerCase();
  const exact = [...customers].sort((a, b) => b.name.length - a.name.length).find(c => lower.includes(c.name.toLowerCase()));
  if (exact) return exact;
  const words = lower.match(/[a-z][a-z'-]*/g) || [];
  const scored = customers.map(c => {
    const parts = c.name.toLowerCase().split(/\s+/).filter(Boolean);
    let score = 0;
    parts.forEach(part => {
      if (words.includes(part)) score += 2;
      else if (part.length >= 4 && words.some(w => w.length >= 3 && (part.startsWith(w) || w.startsWith(part) || (Math.abs(w.length - part.length) <= 3 && w.slice(0, 3) === part.slice(0, 3))))) score += 1;
    });
    return { c, score, need: parts.length };
  }).filter(s => s.score >= 2 && s.score >= s.need);
  scored.sort((a, b) => b.score - a.score);
  if (!scored.length) return null;
  if (scored.length === 1 || scored[0].score > scored[1].score) return scored[0].c;
  return null;
}
function findByName(name) {
  const n = name.toLowerCase().trim();
  return customers.find(c => c.name.toLowerCase() === n) || customers.find(c => c.name.toLowerCase().includes(n)) || null;
}
function nameTokens(s) {
  return String(s || '').toLowerCase().replace(/,/g, ' ').split(/\s+/).filter(Boolean);
}
function displayNameFromAmway(raw) {
  const s = String(raw || '').trim().replace(/\s+/g, ' ');
  const comma = s.match(/^([^,]+),\s*(.+)$/);
  if (comma) return (comma[2].trim() + ' ' + comma[1].trim());
  return s;
}
function matchCustomerForOrder(extractedName) {
  const display = displayNameFromAmway(extractedName);
  const tokens = nameTokens(display);
  if (!tokens.length) return { customer: null, status: 'unmatched' };
  const exact = customers.find(c => c.name.toLowerCase().trim() === display.toLowerCase());
  if (exact) return { customer: exact, status: 'matched' };
  const scored = customers.map(c => {
    const parts = nameTokens(c.name);
    const overlap = tokens.filter(t => parts.some(p => p === t || (t.length >= 3 && p.startsWith(t)) || (p.length >= 3 && t.startsWith(p))));
    const allMatch = tokens.length && parts.length && tokens.every(t => parts.includes(t)) && parts.every(p => tokens.includes(p));
    return { c, score: allMatch ? 100 : overlap.length };
  }).filter(s => s.score >= 2).sort((a, b) => b.score - a.score);
  if (!scored.length) return { customer: null, status: 'unmatched' };
  if (scored.length === 1 || scored[0].score > scored[1].score) return { customer: scored[0].c, status: 'matched' };
  return { customer: null, status: 'ambiguous' };
}
function purchaseLine(a) {
  if (String(a.type || '').toLowerCase() !== 'purchase') return a.notes || '—';
  const bits = [];
  if (a.order_number) bits.push('#' + a.order_number);
  if (a.amount != null && a.amount !== '') {
    const n = Number(a.amount);
    bits.push('$' + (Number.isFinite(n) ? n.toFixed(2) : a.amount));
  }
  if (a.pv != null && a.pv !== '') bits.push(a.pv + ' PV');
  if (a.notes) bits.push(a.notes);
  return bits.join(' · ') || 'Purchase';
}
function previewExtractedOrders() {
  return [
    { last_name: 'Cundiff', first_name: 'Carter', name: 'Carter Cundiff', date: '2026-11-21', order_number: '111768131', amount: 360.44, pv: 87.76 },
    { last_name: 'Cundiff', first_name: 'Carter', name: 'Carter Cundiff', date: '2026-10-19', order_number: '110259366', amount: 204.89, pv: 40.1 },
    { last_name: 'Cundiff', first_name: 'Carter', name: 'Carter Cundiff', date: '2026-09-28', order_number: '109102333', amount: null, pv: 22.04 }
  ];
}

function showThinking() {
  if (document.getElementById('thinking')) return;
  const chat = document.getElementById('chat');
  const div = document.createElement('div');
  div.id = 'thinking';
  div.className = 'message bot thinking';
  div.innerHTML = '<span></span><span></span><span></span>';
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}
function hideThinking() {
  const el = document.getElementById('thinking');
  if (el) el.remove();
}
function decodeChatText(value) {
  const box = document.createElement('textarea');
  box.innerHTML = String(value || '');
  return box.value;
}
function sanitizeBotHtml(html) {
  const wrap = document.createElement('div');
  wrap.innerHTML = String(html || '');
  const out = document.createElement('div');
  function walk(node, dest) {
    node.childNodes.forEach(child => {
      if (child.nodeType === 3) {
        dest.appendChild(document.createTextNode(child.nodeValue));
        return;
      }
      if (child.nodeType !== 1) return;
      const tag = child.tagName.toLowerCase();
      if (tag === 'br') {
        dest.appendChild(document.createElement('br'));
        return;
      }
      if (tag === 'strong') {
        const strong = document.createElement('strong');
        walk(child, strong);
        dest.appendChild(strong);
        return;
      }
      if (tag === 'a' && child.classList.contains('who')) {
        let id = child.getAttribute('data-open-card') || '';
        const click = child.getAttribute('onclick') || '';
        const match = click.match(/openCard\('([0-9a-fA-F-]{8,36})'\)/);
        if (!id && match) id = match[1];
        if (/^[0-9a-fA-F-]{8,36}$/.test(id)) {
          const a = document.createElement('a');
          a.className = 'who';
          a.href = '#';
          a.setAttribute('data-open-card', id);
          walk(child, a);
          dest.appendChild(a);
          return;
        }
      }
      walk(child, dest);
    });
  }
  walk(wrap, out);
  return out.innerHTML;
}
function renderChatContent(div, role, content) {
  if (role === 'user') {
    div.textContent = decodeChatText(content);
    return;
  }
  const raw = String(content || '');
  if (/<[a-z][\s\S]*>/i.test(raw)) div.innerHTML = sanitizeBotHtml(raw);
  else div.textContent = raw;
}
async function addMessage(text, who = 'bot', html = false, persist = true) {
  if (who === 'bot') hideThinking();
  const chat = document.getElementById('chat');
  const div = document.createElement('div');
  div.className = 'message ' + who;
  const stored = who === 'user' ? String(text || '') : (html ? sanitizeBotHtml(text) : String(text || ''));
  renderChatContent(div, who === 'user' ? 'user' : 'assistant', stored);
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  if (persist && currentUser && !(MOCK_PREVIEW && who === 'bot' && String(text).startsWith('Welcome'))) {
    const { error } = await sb.from('chat_messages').insert({ user_id: currentUser.id, role: who === 'user' ? 'user' : 'assistant', content: stored });
    if (error) {
      const note = document.createElement('div');
      note.className = 'message bot';
      note.textContent = 'Not saved: ' + error.message;
      chat.appendChild(note);
    }
  }
}
async function restoreChat() {
  if (chatUiCleared) {
    document.getElementById('chat').innerHTML = '<div class="chat-cleared-note">Chat cleared for now. Refresh the page to see your saved messages again.</div>';
    return;
  }
  const { data, error } = await sb.from('chat_messages').select('*').order('created_at', { ascending: true }).limit(200);
  if (error || !data || !data.length) {
    const name = displayName();
    await addMessage(name ? 'Welcome back ' + name : 'Welcome Back');
    return;
  }
  data.forEach(m => {
    const div = document.createElement('div');
    div.className = 'message ' + (m.role === 'user' ? 'user' : 'bot');
    renderChatContent(div, m.role === 'user' ? 'user' : 'assistant', m.content);
    document.getElementById('chat').appendChild(div);
  });
  const chat = document.getElementById('chat');
  chat.scrollTop = chat.scrollHeight;
}

function mountPotdOnHome() {
  const tile = document.getElementById('product-tile');
  const slot = document.getElementById('home-potd-slot');
  if (tile && slot) slot.appendChild(tile);
}
function mountPotdOffHome() {
  const tile = document.getElementById('product-tile');
  const holder = document.getElementById('chat-composer-holder');
  if (tile && holder && tile.parentElement !== holder) holder.appendChild(tile);
}
function syncChatComposerPlacement() {
  const composer = document.getElementById('chat-composer');
  const holder = document.getElementById('chat-composer-holder');
  const sheetMount = document.getElementById('chat-sheet-mount');
  if (!composer) return;
  if (currentView === 'home') mountPotdOnHome();
  else mountPotdOffHome();
  if (document.body.classList.contains('chat-sheet-open') && sheetMount) {
    sheetMount.appendChild(composer);
  } else if (holder) {
    holder.appendChild(composer);
  }
}
function openChatSheet(focusInput) {
  document.body.classList.add('chat-sheet-open');
  syncChatComposerPlacement();
  if (focusInput) setTimeout(() => document.getElementById('chat-input')?.focus(), 50);
}
function closeChatSheet() {
  document.body.classList.remove('chat-sheet-open');
  syncChatComposerPlacement();
}
function activitiesNewestFirst() {
  return activities.map((a, i) => ({ a, i })).sort((x, y) => {
    const dx = String(y.a.date || '').localeCompare(String(x.a.date || ''));
    if (dx) return dx;
    const cx = String(y.a.created_at || '').localeCompare(String(x.a.created_at || ''));
    if (cx) return cx;
    return x.i - y.i;
  }).map(x => x.a);
}
function homeActivityRowHtml(a) {
  const person = customerById(a.customer_id);
  const name = person ? person.name : 'Unknown';
  const note = String(a.notes || '').trim();
  const open = person ? ` class="home-activity clickable" data-act="openCard" data-id="${esc(a.customer_id)}"` : ' class="home-activity"';
  return `<div${open}>
    <div class="home-activity-top">
      <div class="home-activity-who"><strong>${esc(name)}</strong><span class="badge">${esc(a.type || 'Activity')}</span></div>
      <span class="home-activity-date">${formatDate(a.date)}</span>
    </div>
    ${note ? `<div class="home-activity-note">${esc(note)}</div>` : ''}
  </div>`;
}
function renderHomeActivity() {
  const list = document.getElementById('home-activity-list');
  const toggle = document.getElementById('home-activity-toggle');
  if (!list) return;
  const sorted = activitiesNewestFirst();
  if (!sorted.length) {
    list.innerHTML = '<div class="empty" style="padding:28px 12px;">No activity logged yet.</div>';
    if (toggle) { toggle.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
    return;
  }
  const shown = homeActivityExpanded ? sorted : sorted.slice(0, 10);
  list.innerHTML = shown.map(homeActivityRowHtml).join('');
  if (toggle) {
    const more = sorted.length > 10;
    toggle.hidden = !more;
    toggle.textContent = homeActivityExpanded ? 'Show less' : 'Show all';
    toggle.setAttribute('aria-expanded', homeActivityExpanded ? 'true' : 'false');
  }
}
function toggleHomeActivity() {
  homeActivityExpanded = !homeActivityExpanded;
  renderHomeActivity();
}
function followUpReminderCardHtml(r) {
  const c = customerById(r.customer_id);
  const isProto = (r.source || 'manual') === 'protocol';
  const actions = isProto
    ? `<div class="followup-actions"><button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="doneReminder" data-id="${r.id}" data-stop="1">Done</button>
        <button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="startLogContact" data-id="${r.customer_id}" data-stop="1">Log contact</button></div>`
    : `<div class="followup-actions"><button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="doneReminder" data-id="${r.id}" data-stop="1">Done</button></div>`;
  return `<div class="attention-card" data-act="openCard" data-id="${r.customer_id}"><strong>${esc(c ? c.name : 'Customer')}</strong>${reminderProtocolBadge(r)}<br><span style="color:#b86e00;font-size:.85rem;">${formatDate(r.reminder_date)} · ${esc(r.action || 'Check in')}</span>
    ${actions}</div>`;
}
function ownCircleIds() {
  return new Set(customers.map(c => c.id));
}
function ownActivities() {
  const ids = ownCircleIds();
  return activities.filter(a => ids.has(a.customer_id));
}
function insightsStoreKey() {
  return 'cc-insights-' + ((currentUser && currentUser.id) || 'anon');
}
function readInsightsState() {
  try {
    const raw = localStorage.getItem(insightsStoreKey());
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}
function writeInsightsState(state) {
  try { localStorage.setItem(insightsStoreKey(), JSON.stringify(state)); } catch (e) {}
}
function insightIsClosed(key) {
  const state = readInsightsState();
  return !!(state[key] && (state[key] === 'done' || state[key] === 'reminder'));
}
function closeInsight(key, how) {
  const state = readInsightsState();
  state[key] = how;
  writeInsightsState(state);
}
function purchaseDatesFor(customerId) {
  return ownActivities()
    .filter(a => a.customer_id === customerId && String(a.type || '').toLowerCase() === 'purchase' && a.date)
    .map(a => a.date)
    .sort();
}
function typicalOrderGapDays(customerId) {
  const dates = purchaseDatesFor(customerId);
  if (dates.length < 2) return null;
  const gaps = [];
  for (let i = 1; i < dates.length; i++) {
    const gap = daysBetween(dates[i - 1], dates[i]);
    if (gap > 0) gaps.push(gap);
  }
  if (!gaps.length) return null;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}
function lastOwnPurchase(customerId) {
  return ownActivities()
    .filter(a => a.customer_id === customerId && String(a.type || '').toLowerCase() === 'purchase' && a.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}
function orderRhythmSignal(c) {
  const gap = typicalOrderGapDays(c.id);
  if (!gap || gap < 7) return null;
  const last = lastPurchaseDate(c.id);
  if (!last) return null;
  const elapsed = daysBetween(last, today());
  const lead = Math.max(5, Math.round(gap * 0.15));
  if (elapsed < Math.max(1, gap - lead)) return null;
  return { gap, elapsed, last };
}
function offerLineFor(c, rhythm) {
  const lastBuy = lastOwnPurchase(c.id);
  const product = productOfDay();
  if (rhythm && lastBuy) {
    const what = String(lastBuy.notes || '').trim() || (lastBuy.order_number ? 'order #' + lastBuy.order_number : 'their usual products');
    return 'Offer a reorder of ' + what + '.';
  }
  if (customerTypeOf(c) === 'prospect') return 'Offer samples of ' + product.name + '.';
  if (lastBuy && lastBuy.notes) return 'Ask how ' + lastBuy.notes + ' is working, and offer a reorder if they need it.';
  return 'Offer ' + product.name + '.';
}
function preferredActivityType(c) {
  const p = String((c && c.preferred) || '').toLowerCase();
  if (p === 'call') return 'Call';
  if (p === 'email') return 'Email';
  if (p === 'meeting') return 'Meeting';
  if (p === 'text') return 'Text';
  return 'Follow-up';
}
function weeklyInsightsHistory() {
  const week = weekBounds('this');
  const end = today() < week.end ? today() : week.end;
  const ids = ownCircleIds();
  const acts = ownActivities();
  const contacts = [];
  const seen = new Set();
  acts.filter(a => a.date && a.date >= week.start && a.date <= end && OUTREACH_TYPES.has(a.type))
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach(a => {
      if (seen.has(a.customer_id)) return;
      const person = customerById(a.customer_id);
      if (!person) return;
      seen.add(a.customer_id);
      contacts.push({ person, date: a.date, detail: a.type });
    });
  const finished = [];
  completedReminders.filter(r => ids.has(r.customer_id)).forEach(r => {
    const stamp = String(r.reminder_date || r.created_at || '').slice(0, 10);
    if (stamp && (stamp < addDays(-6) || stamp > end)) return;
    const person = customerById(r.customer_id);
    if (!person) return;
    finished.push({ person, date: stamp || today(), detail: r.action || 'Follow-up' });
  });
  acts.filter(a => a.date && a.date >= week.start && a.date <= end && a.type === 'Follow-up').forEach(a => {
    const person = customerById(a.customer_id);
    if (!person) return;
    if (finished.some(row => row.person.id === person.id && row.date === a.date)) return;
    finished.push({ person, date: a.date, detail: a.notes || 'Follow-up' });
  });
  const orders = acts.filter(a => a.date && a.date >= week.start && a.date <= end && String(a.type || '').toLowerCase() === 'purchase')
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(a => {
      const person = customerById(a.customer_id);
      return person ? { person, date: a.date, detail: purchaseLine(a) } : null;
    })
    .filter(Boolean);
  return { week, contacts, finished, orders };
}
function circleInsightSuggestions() {
  const openIds = reminderCustomerIds();
  const contactedToday = new Set(ownActivities().filter(a => a.date === today() && OUTREACH_TYPES.has(a.type)).map(a => a.customer_id));
  const notes = [];
  const used = new Set();
  customers.forEach(c => {
    const rhythm = orderRhythmSignal(c);
    if (!rhythm) return;
    const key = 'rhythm:' + c.id;
    if (insightIsClosed(key) || contactedToday.has(c.id)) return;
    used.add(c.id);
    notes.push({
      key,
      customer: c,
      kind: 'Order rhythm',
      action: 'Reach out about a reorder',
      text: 'Reach out to ' + c.name + '. They usually order about every ' + rhythm.gap + ' days, and it has been ' + rhythm.elapsed + ' days since the last order. ' + offerLineFor(c, rhythm)
    });
  });
  staleCustomers().forEach(c => {
    if (used.has(c.id) || contactedToday.has(c.id) || openIds.has(c.id)) return;
    const key = 'quiet:' + c.id;
    if (insightIsClosed(key)) return;
    used.add(c.id);
    const last = c.last_contact ? (' Last contact was ' + formatDate(c.last_contact) + '.') : ' You have not logged a contact yet.';
    notes.push({
      key,
      customer: c,
      kind: 'Who to contact',
      action: 'Check in',
      text: 'Reach out to ' + c.name + '.' + last + ' ' + offerLineFor(c, null)
    });
  });
  customers.filter(c => customerTypeOf(c) === 'prospect' && !lastOutreachForCustomer(c.id)).forEach(c => {
    if (used.has(c.id) || contactedToday.has(c.id) || openIds.has(c.id)) return;
    const key = 'prospect:' + c.id;
    if (insightIsClosed(key)) return;
    used.add(c.id);
    notes.push({
      key,
      customer: c,
      kind: 'Who to contact',
      action: 'Follow up',
      text: 'Reach out to ' + c.name + '. They are a prospect with no outreach logged yet. ' + offerLineFor(c, null)
    });
  });
  return notes.slice(0, 8);
}
function insightsHistoryCardHtml(label, rows, empty) {
  const list = rows.length
    ? rows.slice(0, 4).map(row => esc(row.person.name) + ' · ' + esc(formatDate(row.date))).join('<br>')
    : esc(empty);
  return `<div class="insights-hist-card"><strong>${rows.length}</strong><span class="insights-hist-label">${esc(label)}</span><div class="insights-hist-list">${list}</div></div>`;
}
function insightNoteHtml(note) {
  return `<div class="insights-note" data-insight="${escAttr(note.key)}">
    <div class="insights-note-kicker">${esc(note.kind)}</div>
    <p>${esc(note.text)}</p>
    <div class="insights-note-actions">
      <button type="button" class="btn ghost" data-act="insightToReminder" data-id="${escAttr(note.key)}">Turn into reminder</button>
      <button type="button" class="btn" data-act="insightMarkDone" data-id="${escAttr(note.key)}">Mark done</button>
    </div>
  </div>`;
}
function renderCircleInsights() {
  const root = document.getElementById('home-insights');
  if (!root) return;
  const history = weeklyInsightsHistory();
  const notes = circleInsightSuggestions();
  root.innerHTML = `
    <div class="home-section-head"><h3>History this week</h3></div>
    <div class="insights-history">
      ${insightsHistoryCardHtml('Weekly contacts', history.contacts, 'No contacts logged this week.')}
      ${insightsHistoryCardHtml('Finished follow-ups', history.finished, 'No finished follow-ups this week.')}
      ${insightsHistoryCardHtml('Orders', history.orders, 'No orders logged this week.')}
    </div>
    <div class="home-section-head"><h3>Suggestions</h3></div>
    ${notes.length ? notes.map(insightNoteHtml).join('') : '<div class="empty" style="padding:20px 12px;">No suggestions from your circle right now.</div>'}
  `;
}
function findInsightNote(key) {
  return circleInsightSuggestions().find(n => n.key === key) || null;
}
async function insightToReminder(key) {
  const note = findInsightNote(key);
  if (!note) return;
  const person = customerById(note.customer.id);
  if (!person) return;
  const { data, error } = await insertRow('reminders', {
    user_id: currentUser.id,
    customer_id: person.id,
    reminder_date: today(),
    action: note.action || 'Check in',
    source: 'manual',
    protocol_step: null,
    completed: false
  });
  if (error) { alert('Could not save reminder: ' + error.message); return; }
  reminders.push(data);
  closeInsight(key, 'reminder');
  refreshFollowUpViews();
}
async function insightMarkDone(key) {
  const note = findInsightNote(key);
  if (!note) return;
  const person = customerById(note.customer.id);
  if (!person) return;
  const type = preferredActivityType(person);
  const row = { user_id: currentUser.id, customer_id: person.id, date: today(), type, notes: note.text };
  const { data, error } = await insertRow('activities', row);
  if (error) { alert('Could not log activity: ' + error.message); return; }
  activities.unshift(data);
  closeInsight(key, 'done');
  await applyActivityCustomerUpdates(person, type, data.date);
  if (currentView === 'home') renderHome();
}
function renderHome() {
  paintHomeGreeting();
  const stats = homeKpiStats();
  const statsEl = document.getElementById('home-kpis');
  if (statsEl) {
    const tips = {
      pActive: 'Prospects with any logged activity or contact date in the last 90 days.',
      pNew: 'Prospects added to your circle this calendar month.',
      cActive: 'Customers with a purchase activity in the last 90 days.',
      cOrder: 'Customers with a purchase logged this calendar month.',
      mActive: 'Amway members with a purchase in the last 90 days.',
      mNew: 'Members whose current membership start date is this calendar month.'
    };
    statsEl.innerHTML = `
      <div class="home-kpi-grid">
        <div class="home-kpi-colhead">Prospects</div>
        <div class="home-kpi-colhead">Customers</div>
        <div class="home-kpi-colhead">Members</div>
        ${homeKpiTile(stats.prospectsActive90, 'Active', tips.pActive)}
        ${homeKpiTile(stats.customersActive90, 'Active', tips.cActive)}
        ${homeKpiTile(stats.membersActive90, 'Active', tips.mActive)}
        ${homeKpiTile(stats.prospectsNewMonth, 'New', tips.pNew)}
        ${homeKpiTile(stats.customersOrderingMonth, 'Ordering', tips.cOrder)}
        ${homeKpiTile(stats.membersNewMonth, 'New', tips.mNew)}
      </div>`;
  }
  renderCircleInsights();
  const title = document.getElementById('home-followup-title');
  if (title) title.textContent = stats.openCount ? `Follow up · ${stats.openCount} need you` : 'Follow up';
  const list = document.getElementById('home-followup-list');
  const open = openRemindersSorted().slice(0, 5);
  if (list) {
    list.innerHTML = open.length
      ? open.map(followUpReminderCardHtml).join('')
      : '<div class="empty" style="padding:28px 12px;">Nothing due on your reminders. See Follow up for going quiet.</div>';
  }
  renderHomeActivity();
  mountPotdOnHome();
  renderProductTile();
}
async function showView(view) {
  if (view === 'chat') {
    openChatSheet(true);
    return;
  }
  currentView = view;
  var radio = document.getElementById('tab-' + view);
  if (radio) radio.checked = true;
  syncChatComposerPlacement();
  if (view === 'home') renderHome();
  if (view === 'customers') await renderCustomers();
  if (view === 'followup') renderFollowUp();
  if (view === 'uploads') renderUploads();
  if (view === 'more') await renderMore();
}
function isWide() { return window.matchMedia('(min-width: 900px)').matches; }
function closeModal() {
  sharedSession = null;
  document.getElementById('modal').classList.remove('show');
  if (isWide()) document.getElementById('customer-pane-body').innerHTML = '<div class="pane-empty">Open a customer and they stay here.</div>';
}
function closeSharedView() {
  closeModal();
}
function openModal(html) {
  if (isWide()) { document.getElementById('customer-pane-body').innerHTML = html; return; }
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal').classList.add('show');
}


const PRODUCTS = [
  {
    name: 'Nutrilite Metabolic Pre & Postbiotic',
    line: 'Help support a healthy weight with a blend of gut-healthy ingredients.',
    blurb: 'Help support a healthy weight with a blend of gut-healthy ingredients. Nutrilite Metabolic Pre & Postbiotic contains prebiotics, botanicals, B vitamins and an award-winning postbiotic that may help support healthy body composition, a healthy waistline and normal metabolic function.',
    url: 'https://www.amway.com/en_US/Nutrilite%E2%84%A2-Metabolic-Pre-%26-Postbiotic-p-127620',
    img: 'https://www.amway.com/medias/127620-en-US-690px-01?context=bWFzdGVyfGltYWdlc3wyODEwMzN8aW1hZ2UvcG5nfHN5cy1tYXN0ZXIvaW1hZ2VzL2gwYS9oY2IvOTkwMzI3Mjg1MzUzNC8xMjc2MjAtZW4tVVMtNjkwcHgtMDF8MDNjZDZjZGJkYTJhZjcyN2M4ODNmOWE3OWQ2NGQzNDJiMzJhMzMwMGZjNTlkYjdlNTY2NDRhNmFmMmMwMjBmMQ'
  },
  {
    name: 'XS Sparkling Juiced Energy, Pink Grapefruit',
    line: 'All the energy plus 25% real fruit juice, 280% of your daily vitamin C and no added sugar.',
    blurb: 'All the energy plus 25% real fruit juice, 280% of your daily vitamin C and no added sugar. Contains 25% real fruit juice from concentrate. Made with a blend of premium ingredients, herbs and B vitamins. Contains 114 mg of caffeine, comparable to a 10 oz cup of coffee.',
    url: 'https://www.amway.com/en_US/XS%E2%84%A2-Sparkling-Juiced-Energy-12-oz---Pink-Grapefruit-p-126987',
    img: 'https://www.amway.com/medias/126987-en-US-690px-01?context=bWFzdGVyfGltYWdlc3wyMTM1ODl8aW1hZ2UvcG5nfHN5cy1tYXN0ZXIvaW1hZ2VzL2gwOS9oNWIvOTUzMjMzMTkxNzM0Mi8xMjY5ODctZW4tVVMtNjkwcHgtMDF8ZDIxODVhY2NhMTI2MmU0Yzk2MmYzZTdkNzQ0YWU4ZmQwMTM0ZmJjMDhhZWRlODRhZjU0OWI2MTVkYjEwYTNlYw'
  },
  {
    name: 'Nutrilite Complete Menopause Support',
    line: 'Helps alleviate common, natural symptoms associated with menopause, like hot flashes, night sweats, and mood swings.',
    blurb: 'Harnessing the power of clinically proven Siberian rhubarb, Nutrilite Complete Menopause Support helps alleviate common, natural symptoms associated with menopause, like hot flashes, night sweats, and mood swings, plus provides support for bone health.',
    url: 'https://www.amway.com/en_US/Nutrilite%E2%84%A2-Complete-Menopause-Support-p-126154',
    img: 'https://www.amway.com/medias/126154-en-US-690px-01?context=bWFzdGVyfGltYWdlc3wzMTA4Nzl8aW1hZ2UvcG5nfHN5cy1tYXN0ZXIvaW1hZ2VzL2hlZi9oM2YvOTYxNjMxNzA1NTAwNi8xMjYxNTQtZW4tVVMtNjkwcHgtMDF8YTk2ZGU5NmQ5YzI5OTk3YTI1ZTc0NjhkMjA2YzAzMDE5ZGJmYTFkZjk3MTkxNzM1OTNhZmI4YmQ2YzhkNGYzNg'
  },
  {
    name: 'Nutrilite Prostate Health',
    line: 'Helps men support normal prostate function and urinary flow.',
    blurb: 'Fueled by plant ingredients grown on our farms and partner farms, Nutrilite Prostate Health helps men support normal prostate function and urinary flow. Vitamin A, saw palmetto, pumpkin seed oil, and nettle root are combined in softgels made to help support men\u2019s health.',
    url: 'https://www.amway.com/en_US/Nutrilite%E2%84%A2-Prostate-Health-p-A8004',
    img: 'https://www.amway.com/medias/A8004-en-US-690px-01?context=bWFzdGVyfGltYWdlc3wzNjE3NjJ8aW1hZ2UvcG5nfHN5cy1tYXN0ZXIvaW1hZ2VzL2g4Ni9oODAvOTY4MTQ2MjAwMTY5NC9BODAwNC1lbi1VUy02OTBweC0wMXw2ZmE5ZTA4ZmEyZmYyYjIxZWM2MTEwMjA2OTk1OGVlZTIzMjlhMTVkNThjYmM0YmFjNGQwZWY5MzJjNDAxNzk4'
  }
];
function productOfDay() {
  const start = Date.UTC(2026, 0, 1);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.floor((today - start) / 86400000);
  return PRODUCTS[((day % PRODUCTS.length) + PRODUCTS.length) % PRODUCTS.length];
}
function renderProductTile() {
  const p = productOfDay();
  const img = document.getElementById('potd-img');
  img.src = p.img;
  img.alt = p.name;
  document.getElementById('potd-name').textContent = p.name;
  document.getElementById('potd-line').textContent = p.line;
  let collapsed = false;
  try { collapsed = localStorage.getItem('cc-potd-collapsed') === '1'; } catch (e) {}
  setProductTile(collapsed);
}
function setProductTile(collapsed) {
  const tile = document.getElementById('product-tile');
  tile.classList.toggle('collapsed', collapsed);
  const caret = document.getElementById('potd-caret');
  caret.textContent = collapsed ? '▸' : '▾';
  caret.setAttribute('aria-label', collapsed ? 'Show product of the day' : 'Collapse product of the day');
}
function toggleProductTile() {
  const collapsed = !document.getElementById('product-tile').classList.contains('collapsed');
  setProductTile(collapsed);
  try { localStorage.setItem('cc-potd-collapsed', collapsed ? '1' : '0'); } catch (e) {}
}
function openProductOfDay() {
  if (document.getElementById('product-tile').classList.contains('collapsed')) return;
  const p = productOfDay();
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <div class="potd-kicker">Product of the day</div>
    <h2 style="font-size:1.35rem;margin:8px 0 12px;">${esc(p.name)}</h2>
    <a class="potd-hero" href="${p.url}" target="_blank" rel="noopener">
      <img src="${p.img}" alt="${esc(p.name)}">
    </a>
    <p style="margin-top:14px;line-height:1.45;">${esc(p.blurb)}</p>
    <p style="color:var(--dim);font-size:.8rem;margin-top:8px;">Amway's description. Tap the picture to open this product.</p>
    <a class="btn" style="display:block;text-align:center;text-decoration:none;" href="${p.url}" target="_blank" rel="noopener">View on Amway.com</a>`);
}

const HELPER_ITEMS = [
  { group: 'Ask', label: 'When did I last contact…', fill: 'When did I last contact ' },
  { group: 'Ask', label: 'Who have I talked to this week?', send: 'Who have I talked to this week?' },
  { group: 'Ask', label: 'Who haven’t I contacted in 30 days?', send: 'Who haven’t I contacted in 30 days?' },
  { group: 'Ask', label: 'What reminders are due today?', send: 'What reminders are due today?' },
  { group: 'Ask', label: 'What’s coming up this week?', send: 'What’s coming up this week?' },
  { group: 'Ask', label: 'How did I meet…', fill: 'How did I meet ' },
  { group: 'Ask', label: 'How does … prefer to be contacted?', fill: 'How does  prefer to be contacted?', caret: 9 },
  { group: 'Ask', label: 'Is … a prospect or a customer?', fill: 'Is  a prospect or a customer?', caret: 3 },
  { group: 'Ask', label: 'Who are my Amway members?', send: 'Who are my Amway members?' },
  { group: 'Ask', label: 'When is …’s membership anniversary?', fill: 'When is  membership anniversary?', caret: 8 },
  { group: 'Ask', label: 'What did … buy, and what was the PV?', fill: 'What did  buy, and what was the PV?', caret: 9 },
  { group: 'Ask', label: 'Which orders did I log this month?', send: 'Which orders did I log this month?' },
  { group: 'Ask', label: 'Who became a customer this month?', send: 'Who became a customer this month?' },
  { group: 'Ask', label: 'Which prospects have I not followed up with?', send: 'Which prospects have I not followed up with?' },
  { group: 'Ask', label: 'What did I log for … last time?', fill: 'What did I log for ' },
  { group: 'Log', label: 'Add', fill: 'Add customer ' },
  { group: 'Log', label: 'Called', fill: 'Called ' },
  { group: 'Log', label: 'Texted', fill: 'Texted ' },
  { group: 'Log', label: 'Emailed', fill: 'Emailed ' },
  { group: 'Log', label: 'Met', fill: 'Met with ' },
  { group: 'Log', label: 'Bought', fill: 'Bought ' },
  { group: 'Log', label: 'Sampled', fill: 'Sampled ' },
  { group: 'Log', label: 'Followed up', fill: 'Followed up ' },
  { group: 'Log', label: 'Reminder', fill: 'Set reminder ' },
  { group: 'Log', label: 'Share', fill: 'Share with ' }
];
function renderHelper() {
  const pop = document.getElementById('helper-pop');
  if (!pop || pop.dataset.ready) return;
  let group = '';
  pop.innerHTML = HELPER_ITEMS.map((item, i) => {
    const head = item.group !== group ? (group = item.group, '<div class="helper-label">' + esc(item.group) + '</div>') : '';
    return head + '<button type="button" class="helper-row" data-helper="' + i + '">' + esc(item.label) + '</button>';
  }).join('');
  pop.dataset.ready = '1';
  pop.onclick = (e) => {
    const row = e.target.closest('[data-helper]');
    if (!row) return;
    pickHelper(Number(row.getAttribute('data-helper')));
  };
}
function toggleHelper() {
  renderHelper();
  helperOpen = !helperOpen;
  const pop = document.getElementById('helper-pop');
  const btn = document.getElementById('chat-plus');
  if (pop) pop.hidden = !helperOpen;
  if (btn) btn.setAttribute('aria-expanded', helperOpen ? 'true' : 'false');
}
function closeHelper() {
  helperOpen = false;
  const pop = document.getElementById('helper-pop');
  const btn = document.getElementById('chat-plus');
  if (pop) pop.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
function pickHelper(i) {
  const item = HELPER_ITEMS[i];
  closeHelper();
  const input = document.getElementById('chat-input');
  if (!input || !item) return;
  if (item.send) {
    input.value = item.send;
    sendMessage();
    return;
  }
  input.value = item.fill || '';
  input.focus();
  const caret = item.caret == null ? input.value.length : item.caret;
  try { input.setSelectionRange(caret, caret); } catch (e) {}
}
function showActivityMenu() {
  const opts = ['Called', 'Texted', 'Emailed', 'Met with', 'Purchased', 'Sampled', 'Followed up', 'Open contact'];
  openModal(`<button class="modal-close" data-act="closeModal">×</button><h3 style="margin-bottom:12px;">Log activity</h3>` +
    opts.map(o => `<button class="btn ghost" data-act="pickActivity" data-arg="${o}">${o}</button>`).join(''));
}
function pickActivity(label) {
  closeModal();
  const input = document.getElementById('chat-input');
  input.value = label + ' ';
  input.focus();
}

const OUTREACH_TYPES = new Set(['Call', 'Text', 'Email', 'Meeting', 'Follow-up']);
const LOGGED_TYPES = new Set(['Call', 'Text', 'Email', 'Meeting', 'Purchase', 'Sample', 'Follow-up', 'Note']);
const QUERY_KINDS = new Set([
  'reached_in_range', 'last_contact', 'last_activity_detail', 'activity_count', 'customer_count',
  'reach_count', 'never_contacted', 'not_contacted_in', 'reminders_due', 'reminder_for',
  'customer_info', 'coming_up', 'customer_type', 'amway_members', 'amway_member_status',
  'membership_anniversary', 'purchases_for', 'orders_in_range', 'became_customers', 'prospects_no_followup'
]);

function normalizeQuestion(text) {
  let t = String(text || '')
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  const swaps = [
    [/\bwhat's\b/gi, 'what is'],
    [/\bwhats\b/gi, 'what is'],
    [/\bwhere's\b/gi, 'where is'],
    [/\bwhen's\b/gi, 'when is'],
    [/\bhow'd\b/gi, 'how did'],
    [/\bwhere'd\b/gi, 'where did'],
    [/\bwho'd\b/gi, 'who did'],
    [/\bhaven't\b/gi, "haven't"],
    [/\bhavent\b/gi, "haven't"]
  ];
  swaps.forEach(([re, to]) => { t = t.replace(re, to); });
  return t;
}

function isWriteCommand(text) {
  const spoken = normalizeUtterance(normalizeQuestion(text));
  return /^(add\b|called\b|texted\b|emailed\b|met with\b|purchased\b|bought\b|sampled\b|followed up\b|follow-up\b|log\b|remind\b|set reminder\b|check in\b|open contact\b|share with\b|suggest\b)/i.test(spoken);
}

function cleanCapturedName(raw) {
  return String(raw || '')
    .replace(/[?.!,]+$/g, '')
    .replace(/\b(?:'s|’s)\b/g, '')
    .replace(/\s+(?:last time|the last time|this week|this month|today|yesterday|please|thanks|thank you)$/i, '')
    .replace(/^(?:my|the|our|a)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function rejectCapturedName(name) {
  return !name || /^(i|we|me|someone|somebody|anybody|anyone|something|everybody|everyone|people|customers?|prospects?|members?)$/i.test(name);
}

function weekBounds(which) {
  const t = today();
  const day = new Date(t + 'T12:00:00').getDay();
  const startThis = addDaysFrom(t, -day);
  const endThis = addDaysFrom(startThis, 6);
  if (which === 'next') {
    const start = addDaysFrom(endThis, 1);
    return { start, end: addDaysFrom(start, 6), label: 'next week' };
  }
  return { start: startThis, end: endThis, label: 'this week' };
}

function comingUpWindow(text) {
  const lower = normalizeQuestion(text).toLowerCase();
  if (/\bnext week\b/.test(lower)) return weekBounds('next');
  if (/\btoday\b/.test(lower) && !/\bweek\b/.test(lower)) return { start: today(), end: today(), label: 'today' };
  const w = weekBounds('this');
  return { start: today(), end: w.end < today() ? today() : w.end, label: 'this week' };
}

function formatDateWithYear(d) {
  if (!d) return '—';
  return new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMoney(amount) {
  if (amount == null || amount === '') return null;
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  return '$' + n.toFixed(2);
}

function formatPv(pv) {
  if (pv == null || pv === '') return null;
  const n = Number(pv);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n * 100) / 100;
  return String(rounded) + ' PV';
}

function nextYearlyAnniversary(startStr, refStr) {
  const start = String(startStr).slice(0, 10);
  const ref = refStr || today();
  const parts = start.split('-').map(Number);
  const refParts = ref.split('-').map(Number);
  if (parts.length < 3 || refParts.length < 3) return null;
  const sm = parts[1];
  const sd = parts[2];
  const ry = refParts[0];
  const dim = new Date(ry, sm, 0).getDate();
  let candidate = ry + '-' + String(sm).padStart(2, '0') + '-' + String(Math.min(sd, dim)).padStart(2, '0');
  if (candidate < ref) {
    const ny = ry + 1;
    const dim2 = new Date(ny, sm, 0).getDate();
    candidate = ny + '-' + String(sm).padStart(2, '0') + '-' + String(Math.min(sd, dim2)).padStart(2, '0');
  }
  return candidate;
}

function activityTypesForQuery(text) {
  const lower = text.toLowerCase();
  if (/\b(sampled|samples?\b)/.test(lower) && !/\bsuggest\b/.test(lower)) return new Set(['Sample']);
  if (/\b(purchased|purchases?|bought)\b/.test(lower)) return new Set(['Purchase']);
  if (/\bemailed\b/.test(lower)) return new Set(['Email']);
  if (/\b(called|calls)\b/.test(lower) && /\b(how many|who|list|what customer)/.test(lower)) return new Set(['Call']);
  if (/\b(texted|texts)\b/.test(lower)) return new Set(['Text']);
  if (/\b(any activity|all activit|everything i logged)\b/.test(lower)) return LOGGED_TYPES;
  return OUTREACH_TYPES;
}

function isReachListQuestion(text) {
  const lower = text.toLowerCase();
  if (extractPersonFromQuery(text)) return false;
  if (/\bhow many\b/.test(lower)) return false;
  if (!/\b(talk|talked|speak|spoke|reach|reached|contact|contacted|call|called|text|texted|email|emailed|communicat|touch|followed up|outreach|sampled|purchased|bought)\b/.test(lower)) return false;
  return /\b(who|what|which|list|show|name|customer|people|contact)\b/.test(lower);
}

function parseInactiveDays(text) {
  const m = text.match(/(\d+)\s+days?/);
  if (m) return Math.min(parseInt(m[1], 10), 365);
  if (/\bmonth\b/.test(text.toLowerCase())) return 30;
  if (/\bweek\b/.test(text.toLowerCase())) return 14;
  return 14;
}

function parseTimeRange(text) {
  const lower = normalizeQuestion(text).toLowerCase();
  const end = today();
  if (/\btoday\b/.test(lower) && !/\bthis week\b/.test(lower) && !/\bthis month\b/.test(lower)) {
    return { start: end, end, label: 'today' };
  }
  if (/\byesterday\b/.test(lower)) {
    const start = addDays(-1);
    return { start, end: start, label: 'yesterday' };
  }
  if (/\bthis month\b/.test(lower)) {
    return { start: calendarMonthPrefix() + '-01', end, label: 'this month' };
  }
  if (/\bnext week\b/.test(lower)) return weekBounds('next');
  if (/\bthis week\b/.test(lower)) {
    const w = weekBounds('this');
    return { start: w.start, end: end < w.end ? end : w.end, label: 'this week' };
  }
  if (/\b(past|last)\s+week\b/.test(lower) || /\bpast 7 days\b/.test(lower) || /\blast 7 days\b/.test(lower)) {
    return { start: addDays(-6), end, label: 'the past week' };
  }
  const lastN = lower.match(/\b(?:past|last)\s+(\d+)\s+days?\b/);
  if (lastN) {
    const n = Math.min(parseInt(lastN[1], 10) || 7, 365);
    return { start: addDays(-(n - 1)), end, label: 'the past ' + n + ' days' };
  }
  const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  for (let m = 0; m < months.length; m++) {
    if (new RegExp('\\b' + months[m] + '\\b').test(lower)) {
      const y = new Date().getFullYear();
      const last = new Date(y, m + 1, 0);
      const start = y + '-' + String(m + 1).padStart(2, '0') + '-01';
      const endMo = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(last.getDate()).padStart(2, '0');
      return { start, end: endMo > end ? end : endMo, label: months[m].charAt(0).toUpperCase() + months[m].slice(1) };
    }
  }
  return { start: addDays(-6), end, label: 'the past week' };
}

function activitiesInRange(start, end, types) {
  const typeSet = types || OUTREACH_TYPES;
  return activities.filter(a => a.date && a.date >= start && a.date <= end && typeSet.has(a.type));
}

function customersReachedInRange(start, end, types) {
  const byCustomer = new Map();
  for (const a of activitiesInRange(start, end, types)) {
    const prev = byCustomer.get(a.customer_id);
    if (!prev || a.date > prev.date) byCustomer.set(a.customer_id, a);
  }
  return [...byCustomer.entries()]
    .map(([id, latest]) => ({ customer: customerById(id), latest }))
    .filter(row => row.customer)
    .sort((a, b) => a.customer.name.localeCompare(b.customer.name));
}

function lastContactForCustomer(customerId) {
  const acts = activities.filter(a => a.customer_id === customerId && a.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (acts.length) return { date: acts[0].date, type: acts[0].type, notes: acts[0].notes || '' };
  const c = customerById(customerId);
  return c?.last_contact ? { date: c.last_contact, type: null, notes: null } : null;
}

function lastOutreachForCustomer(customerId) {
  const acts = activities.filter(a => a.customer_id === customerId && a.date && OUTREACH_TYPES.has(a.type))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  return acts[0] || null;
}

function contactStamp(c) {
  if (!c) return null;
  const outreach = lastOutreachForCustomer(c.id);
  const stamp = c.last_contact ? String(c.last_contact).slice(0, 10) : '';
  if (outreach && (!stamp || outreach.date >= stamp)) {
    return { date: outreach.date, type: outreach.type, notes: outreach.notes || '', fromActivity: true };
  }
  if (stamp) {
    const same = outreach && outreach.date === stamp;
    return { date: stamp, type: same ? outreach.type : null, notes: same ? (outreach.notes || '') : '', fromActivity: !!same };
  }
  return null;
}

function latestLoggedActivity(customerId) {
  const acts = activities.filter(a => a.customer_id === customerId && a.date)
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  return acts[0] || null;
}

function purchaseActivities(customerId) {
  return activities.filter(a => {
    if (String(a.type || '').toLowerCase() !== 'purchase' || !a.date) return false;
    if (customerId && a.customer_id !== customerId) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
}

function purchaseFacts(a) {
  const bits = [];
  if (a.order_number) bits.push('receipt ' + esc(a.order_number));
  const money = formatMoney(a.amount);
  bits.push(money ? esc(money) : 'amount not logged');
  const pv = formatPv(a.pv);
  bits.push(pv ? esc(pv) : 'PV not logged');
  if (a.notes) bits.push(esc(a.notes));
  return bits.join(' · ');
}

function articleType(type) {
  const word = String(type || '').toLowerCase() === 'follow-up' ? 'follow-up' : String(type || '').toLowerCase();
  if (!word) return '';
  return (/^[aeiou]/.test(word) ? 'an ' : 'a ') + word;
}

function resolveNamedCustomer(name) {
  const cleaned = cleanCapturedName(name);
  if (rejectCapturedName(cleaned)) return { customer: null, name: cleaned, ambiguous: [] };
  const exact = customers.find(c => c.name.toLowerCase() === cleaned.toLowerCase());
  if (exact) return { customer: exact, name: exact.name, ambiguous: [] };
  const qTokens = cleaned.toLowerCase().split(/\s+/).filter(t => t.length >= 2);
  if (!qTokens.length) return { customer: null, name: cleaned, ambiguous: [] };
  const hits = customers.filter(c => {
    const parts = c.name.toLowerCase().split(/\s+/).filter(Boolean);
    return qTokens.every(t => parts.some(p => p === t || p.startsWith(t)));
  });
  if (hits.length === 1) return { customer: hits[0], name: hits[0].name, ambiguous: [] };
  return { customer: null, name: cleaned, ambiguous: hits };
}

function missingCustomerHtml(name) {
  const found = resolveNamedCustomer(name);
  if (found.ambiguous && found.ambiguous.length > 1) {
    return 'More than one person matches <strong>' + esc(found.name) + '</strong>: ' + found.ambiguous.map(c => whoLink(c.id, c.name)).join(', ') + '.';
  }
  const label = found.name || cleanCapturedName(name) || String(name || 'that person');
  return 'I don\'t see <strong>' + esc(label) + '</strong> in your circle.';
}

function dateInRange(value, start, end) {
  const d = String(value || '').slice(0, 10);
  return !!(d && start && end && d >= start && d <= end);
}

function extractPersonFromQuery(text) {
  const q = normalizeQuestion(text);
  const patterns = [
    /\bwhen\s+(?:was|did)\s+(?:the\s+)?last\s+(?:time\s+)?(?:i|we)\s+(?:contact(?:ed)?|called|texted|emailed|spoke(?:\s+with)?|talked(?:\s+to|\s+with)?|reached(?:\s+out\s+to)?)\s+(.+?)\s*\??$/i,
    /\blast\s+time\s+(?:i|we)\s+(?:contact(?:ed)?|called|texted|emailed|spoke(?:\s+with)?|talked(?:\s+to|\s+with)?|reached)\s+(.+?)\s*\??$/i,
    /\bwhen\s+did\s+(?:i|we)\s+last\s+(?:contact|call|text|email|talk to|speak with|reach out to|see)\s+(.+?)\s*\??$/i,
    /\blast\s+contact\s+with\s+(.+?)\s*\??$/i,
    /\bwhat\s+did\s+(?:i|we)\s+last\s+(?:talk|speak)\s+(?:to|with)\s+(.+?)\s+about\s*\??$/i,
    /\bwhat\s+did\s+(?:i|we)\s+last\s+say\s+to\s+(.+?)\s*\??$/i
  ];
  for (const re of patterns) {
    const m = q.match(re);
    if (m) return cleanCapturedName(m[1]);
  }
  return null;
}

function isCommandUtterance(t) {
  return /^(add\b|called\b|texted\b|emailed\b|met with\b|purchased\b|bought\b|sampled\b|followed up\b|follow-up\b|log\b|remind\b|set reminder\b|check in\b|open contact\b|find\b|search\b|show\b|share with\b|suggest\b|who needs\b)/i.test(t.trim());
}

function looksLikeCircleQuestion(text) {
  const t = normalizeQuestion(text);
  if (/^(help|\?)$/i.test(t)) return false;
  if (/\bwho needs attention\b/i.test(t)) return false;
  const inquiry = /\?$/.test(t) || /^(who|when|what|whats|what's|how|which|is|are|list|do|did|have|has)\b/i.test(t);
  const topic = /\b(last time|reach|reached|contact|contacted|called|texted|talk|talked|spoke|speak|activity|activities|logged|log|outreach|reminder|reminders|coming up|upcoming|customer|customers|prospect|prospects|haven't|havent|never|meet|met|prefer|preferred|preference|sample|sampled|purchas|buy|bought|order|orders|pv|amway|member|members|membership|anniversary|follow|followed|due|in touch)\b/i.test(t);
  return inquiry && topic;
}

function looksLikeAssistantQuestion(text) {
  return looksLikeCircleQuestion(text);
}

function asksOrdersLogged(q) {
  if (/\b(which|what|list|show)\b[\s\S]{0,48}\b(orders|purchases)\b/i.test(q) && /\b(i|we)\b/i.test(q)) return true;
  if (/\borders?\b[\s\S]{0,40}\b(did i|i)\s+log/i.test(q)) return true;
  if (/\bwhat did i (?:buy|purchase|order)\b/i.test(q)) return true;
  if (/\bpurchases i logged\b/i.test(q)) return true;
  return false;
}

function matchPurchasesFor(q) {
  if (asksOrdersLogged(q)) return null;
  const patterns = [
    /\bwhat did\s+(.+?)\s+buy\b/i,
    /\bwhat has\s+(.+?)\s+(?:bought|purchased|ordered)\b/i,
    /\bwhat did\s+(.+?)\s+(?:purchase|order|bought)\b/i,
    /\b(?:pv|amount)\b[\s\S]{0,48}\b(?:for|on)\s+(.+?)\s*\??$/i
  ];
  for (const re of patterns) {
    const m = q.match(re);
    if (!m) continue;
    const name = cleanCapturedName(m[1]);
    if (!rejectCapturedName(name)) return { kind: 'purchases_for', name };
  }
  if (/\b(buy|bought|purchase|purchased|pv)\b/i.test(q) && !/\b(who|which|list)\b/i.test(q)) {
    const known = findInText(q);
    if (known) return { kind: 'purchases_for', name: known.name };
  }
  return null;
}

function matchPreferred(q) {
  if (!/\b(prefer|prefers|preferred|preference|best way to (?:contact|reach)|how should i contact|contact method)\b/i.test(q)) return null;
  const m = q.match(/\bhow does\s+(.+?)\s+prefer\b/i)
    || q.match(/\b(.+?)['’]s\s+(?:preferred|preference|contact preference)\b/i)
    || q.match(/\b(?:for|of)\s+(.+?)\s*\??$/i);
  let name = m ? cleanCapturedName(m[1]) : '';
  if (rejectCapturedName(name)) {
    const known = findInText(q);
    if (known) name = known.name;
  }
  if (rejectCapturedName(name)) return null;
  return { kind: 'customer_info', name, field: 'preferred' };
}

function matchHowMet(q) {
  const m = q.match(/\bhow (?:did|do) i (?:meet|know)\s+(.+?)\s*\??$/i)
    || q.match(/\bwhere did i meet\s+(.+?)\s*\??$/i)
    || q.match(/\bhow did we meet\s+(.+?)\s*\??$/i);
  if (!m) return null;
  const name = cleanCapturedName(m[1]);
  if (rejectCapturedName(name)) return null;
  return { kind: 'customer_info', name, field: 'how_met' };
}

function matchCustomerType(q) {
  const m = q.match(/\bis\s+(.+?)\s+(?:a\s+)?(?:prospect|customer)\b/i);
  if (!m) return null;
  const name = cleanCapturedName(m[1]);
  if (rejectCapturedName(name)) return null;
  return { kind: 'customer_type', name };
}

function matchLastLog(q) {
  const patterns = [
    /\bwhat did (?:i|we) log for\s+(.+?)(?:\s+last time|\s+the last time)?\s*\??$/i,
    /\blast (?:thing|activity|note) (?:i|we) logged for\s+(.+?)\s*\??$/i,
    /\bwhat did (?:i|we) last log for\s+(.+?)\s*\??$/i,
    /\bwhat did (?:i|we) log last time for\s+(.+?)\s*\??$/i
  ];
  for (const re of patterns) {
    const m = q.match(re);
    if (!m) continue;
    const name = cleanCapturedName(m[1]);
    if (!rejectCapturedName(name)) return { kind: 'last_activity_detail', name };
  }
  return null;
}

function matchAnniversary(q) {
  if (!/\banniversary\b/i.test(q) && !(/\bmembership\b/i.test(q) && /\bwhen\b/i.test(q))) return null;
  const m = q.match(/\bwhen is\s+(.+?)['’]s\s+membership\b/i)
    || q.match(/\bmembership anniversary (?:for|of)\s+(.+?)\s*\??$/i)
    || q.match(/\bwhen is\s+(.+?)\s+membership anniversary\b/i);
  if (!m) return null;
  const name = cleanCapturedName(m[1]);
  if (rejectCapturedName(name)) return null;
  return { kind: 'membership_anniversary', name };
}

function matchLocalQuery(text) {
  const q = normalizeQuestion(text);
  const lower = q.toLowerCase();
  if (/\bwho needs attention\b/.test(lower) || (/\bneeds attention\b/.test(lower) && /\bwho\b/.test(lower))) return null;
  const types = activityTypesForQuery(q);
  const range = parseTimeRange(q);

  if (/\bhow many\s+customers?\b/i.test(q)) return { kind: 'customer_count' };

  if (/\bhow many\s+(calls?|texts?|emails?|meetings?)\b/i.test(q)) {
    const typeMap = { call: 'Call', calls: 'Call', text: 'Text', texts: 'Text', email: 'Email', emails: 'Email', meeting: 'Meeting', meetings: 'Meeting' };
    const m = lower.match(/\bhow many\s+(calls?|texts?|emails?|meetings?)\b/);
    return { kind: 'activity_count', start: range.start, end: range.end, label: range.label, type: typeMap[m[1]] || 'Call' };
  }

  if (/\bhow many\s+(people|customers?|contacts?)\b.*\b(reach|contact|talk|spoke|call)\b/i.test(q)) {
    return { kind: 'reach_count', start: range.start, end: range.end, label: range.label, types };
  }

  if (/\bprospects?\b/i.test(q) && /\bfollow/i.test(q) && /\b(not|haven'?t|havent|have not|without|no)\b/i.test(q)) {
    return { kind: 'prospects_no_followup' };
  }

  if (/\b(became a customer|became customers|new customers|turned into a customer)\b/i.test(q)) {
    const assumed = !/\b(today|yesterday|week|month|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(q);
    const window = assumed ? parseTimeRange('this month') : range;
    return { kind: 'became_customers', start: window.start, end: window.end, label: assumed ? 'this month' : window.label };
  }

  if (asksOrdersLogged(q)) {
    return { kind: 'orders_in_range', start: range.start, end: range.end, label: range.label };
  }

  if (/\b(never contacted|never talked|never reached)\b/i.test(q) || /\bwho\b.*\bnever\b.*\b(contact|talked|reached)/.test(lower)) {
    return { kind: 'never_contacted' };
  }

  if (/\b(haven'?t|havent|have not)\s+(?:i\s+)?(?:contacted|talked|spoken|reached|called|texted|emailed)\b/i.test(q)
    || /\bnot\s+contacted\b/i.test(q)
    || /\bwho\b.*\b(?:haven'?t|havent|have not|not)\b.*\b(?:contact|talked|reached)\b/i.test(q)) {
    return { kind: 'not_contacted_in', days: parseInactiveDays(q) };
  }

  if (/\b(reminders?\s+(?:are\s+)?(?:due|today)|what reminders|due today|what(?:'s| is) due today)\b/i.test(q)) {
    return { kind: 'reminders_due', on: /\btoday\b/.test(lower) ? today() : null };
  }

  if (/\b(coming up|upcoming)\b/i.test(q) || /\bwhat(?:'s| is) on (?:my )?(?:calendar|schedule|plate)\b/i.test(q)) {
    const w = comingUpWindow(q);
    return { kind: 'coming_up', start: w.start, end: w.end, label: w.label };
  }

  if (/\b(when is|what is)\s+(?:my\s+)?reminder\b/i.test(q) || (/\breminder\s+for\b/i.test(q) && /\?\s*$/.test(q))) {
    const name = cleanCapturedName(q.replace(/.*\breminder\s+(?:for|with)\s+/i, ''));
    if (name && name.length < 80 && !rejectCapturedName(name)) return { kind: 'reminder_for', name };
  }

  const howMet = matchHowMet(q);
  if (howMet) return howMet;
  const preferred = matchPreferred(q);
  if (preferred) return preferred;
  const customerType = matchCustomerType(q);
  if (customerType) return customerType;

  const amwayOne = q.match(/\bis\s+(.+?)\s+(?:an?\s+)?amway\s+member\b/i);
  if (amwayOne) {
    const name = cleanCapturedName(amwayOne[1]);
    if (!rejectCapturedName(name)) return { kind: 'amway_member_status', name };
  }
  if (/\bamway\b/i.test(q) && /\bmembers?\b/i.test(q) && !/\banniversary\b/i.test(q)) {
    return { kind: 'amway_members' };
  }

  const anniversary = matchAnniversary(q);
  if (anniversary) return anniversary;

  const purchases = matchPurchasesFor(q);
  if (purchases) return purchases;

  const lastLog = matchLastLog(q);
  if (lastLog) return lastLog;

  if (isReachListQuestion(q)) {
    return { kind: 'reached_in_range', start: range.start, end: range.end, label: range.label, types };
  }

  const personName = extractPersonFromQuery(q);
  if (personName && !rejectCapturedName(personName)) {
    if (/\bwhat\b.*\b(about|say)\b/i.test(q)) return { kind: 'last_activity_detail', name: personName };
    return { kind: 'last_contact', name: personName };
  }
  return null;
}

function runQuery(spec) {
  if (spec.kind === 'reached_in_range') {
    const rows = customersReachedInRange(spec.start, spec.end, spec.types || OUTREACH_TYPES);
    if (!rows.length) {
      return { html: 'No outreach logged for <strong>' + esc(spec.label) + '</strong>.' };
    }
    const lines = rows.map(({ customer, latest }) =>
      '• ' + whoLink(customer.id, customer.name) + ' — ' + esc(latest.type) + ', ' + formatDate(latest.date)
    );
    const onlyPurchase = spec.types && spec.types.size === 1 && spec.types.has('Purchase');
    const onlySample = spec.types && spec.types.size === 1 && spec.types.has('Sample');
    const lead = onlyPurchase ? 'Purchases logged' : onlySample ? 'Samples logged' : 'You talked with ' + rows.length + ' ' + (rows.length === 1 ? 'person' : 'people');
    return { html: lead + ' ' + esc(spec.label) + ' (' + formatDate(spec.start) + ' – ' + formatDate(spec.end) + '):<br>' + lines.join('<br>') };
  }
  if (spec.kind === 'last_contact' || spec.kind === 'last_activity_detail') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    if (spec.kind === 'last_activity_detail') {
      const last = latestLoggedActivity(found.customer.id);
      if (!last) return { html: 'I don\'t have anything logged for ' + who + '.' };
      let html = 'The last thing you logged for ' + who + ' was ' + articleType(last.type) + ' on <strong>' + formatDate(last.date) + '</strong>.';
      if (String(last.type || '').toLowerCase() === 'purchase') html += '<br>' + purchaseFacts(last);
      else if (last.notes) html += ' You noted: ' + esc(last.notes);
      else html += ' No note was logged.';
      return { html };
    }
    const touch = contactStamp(found.customer);
    if (!touch) return { html: 'I don\'t have a contact logged for ' + who + '.' };
    let html = 'You last contacted ' + who + ' on <strong>' + formatDate(touch.date) + '</strong>';
    if (touch.type) html += ' — ' + articleType(touch.type);
    html += '.';
    if (touch.notes) html += ' You noted: ' + esc(touch.notes);
    else if (!touch.fromActivity) html += ' That date is saved on the customer, and there isn\'t an activity with a type or note for it.';
    return { html };
  }
  if (spec.kind === 'activity_count') {
    const n = activitiesInRange(spec.start, spec.end, new Set([spec.type])).length;
    return { html: '<strong>' + n + '</strong> ' + esc(spec.type.toLowerCase() + (n === 1 ? '' : 's')) + ' logged for ' + esc(spec.label) + ' (' + formatDate(spec.start) + ' – ' + formatDate(spec.end) + ').' };
  }
  if (spec.kind === 'customer_count') {
    return { html: 'You have <strong>' + customers.length + '</strong> customer' + (customers.length === 1 ? '' : 's') + ' in your circle.' };
  }
  if (spec.kind === 'reach_count') {
    const n = customersReachedInRange(spec.start, spec.end, spec.types || OUTREACH_TYPES).length;
    return { html: 'You reached <strong>' + n + '</strong> ' + (n === 1 ? 'person' : 'people') + ' ' + esc(spec.label) + '.' };
  }
  if (spec.kind === 'never_contacted') {
    const touched = new Set(activities.map(a => a.customer_id));
    const list = customers.filter(c => !touched.has(c.id) && !c.last_contact);
    if (!list.length) return { html: 'Everyone in your circle has at least one logged touch or last-contact date.' };
    return { html: '<strong>Never logged</strong><br>' + list.map(c => '• ' + whoLink(c.id, c.name)).join('<br>') };
  }
  if (spec.kind === 'not_contacted_in') {
    const t = today();
    const days = spec.days || 14;
    const list = customers.filter(c => {
      const touch = contactStamp(c);
      if (!touch) return true;
      return daysBetween(touch.date, t) >= days;
    }).sort((a, b) => {
      const da = contactStamp(a);
      const db = contactStamp(b);
      if (!da && !db) return a.name.localeCompare(b.name);
      if (!da) return -1;
      if (!db) return 1;
      return da.date.localeCompare(db.date) || a.name.localeCompare(b.name);
    });
    if (!list.length) return { html: 'Everyone has a contact within the last ' + days + ' days.' };
    return { html: 'No contact in ' + days + ' days or more:<br>' + list.map(c => {
      const touch = contactStamp(c);
      const when = touch ? 'last ' + formatDate(touch.date) + (touch.type ? ' · ' + esc(touch.type) : '') : 'no contact logged';
      return '• ' + whoLink(c.id, c.name) + ' — ' + when;
    }).join('<br>') };
  }
  if (spec.kind === 'reminders_due') {
    const t = spec.on || today();
    const due = reminders.filter(r => r.reminder_date <= t);
    if (!due.length) return { html: 'No reminders due' + (spec.on ? ' today' : '') + '.' };
    return { html: '<strong>Reminders due</strong><br>' + due.map(r => {
      const c = customerById(r.customer_id);
      return '• ' + (c ? whoLink(c.id, c.name) : 'Customer') + ' — ' + formatDate(r.reminder_date) + ' · ' + esc(r.action || 'Check in');
    }).join('<br>') };
  }
  if (spec.kind === 'reminder_for') {
    const foundReminder = resolveNamedCustomer(spec.name);
    const customer = foundReminder.customer;
    if (!customer) return { html: missingCustomerHtml(spec.name) };
    const rs = reminders.filter(r => r.customer_id === customer.id).sort((a, b) => a.reminder_date.localeCompare(b.reminder_date));
    if (!rs.length) return { html: 'No open reminder for ' + whoLink(customer.id, customer.name) + '.' };
    const r = rs[0];
    return { html: 'Next reminder for ' + whoLink(customer.id, customer.name) + ': <strong>' + formatDate(r.reminder_date) + '</strong> · ' + esc(r.action || 'Check in') };
  }
  if (spec.kind === 'customer_info') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    if (spec.field === 'how_met') {
      if (!found.customer.how_met) return { html: 'I don\'t have how you met ' + who + '.' };
      return { html: 'You met ' + who + ' through <strong>' + esc(found.customer.how_met) + '</strong>.' };
    }
    if (!found.customer.preferred) return { html: 'I don\'t have a contact preference for ' + who + '.' };
    return { html: who + ' prefers <strong>' + esc(found.customer.preferred) + '</strong>.' };
  }
  if (spec.kind === 'coming_up') {
    const due = reminders.filter(r => r.reminder_date && r.reminder_date >= spec.start && r.reminder_date <= spec.end)
      .sort((a, b) => a.reminder_date.localeCompare(b.reminder_date));
    const earlier = reminders.filter(r => r.reminder_date && r.reminder_date < spec.start);
    const lines = due.map(r => {
      const c = customerById(r.customer_id);
      return '• ' + (c ? whoLink(c.id, c.name) : 'Someone no longer in your circle') + ' — ' + formatDate(r.reminder_date) + ' · ' + esc(r.action || 'Check in');
    });
    const span = spec.start === spec.end
      ? formatDate(spec.start)
      : esc(spec.label) + ' (' + formatDate(spec.start) + ' – ' + formatDate(spec.end) + ')';
    let html = due.length
      ? 'Coming up ' + span + ':<br>' + lines.join('<br>')
      : 'Nothing is on your reminders for ' + span + '.';
    if (earlier.length) {
      html += '<br><br>Still open from before that:<br>' + earlier.map(r => {
        const c = customerById(r.customer_id);
        return '• ' + (c ? whoLink(c.id, c.name) : 'Someone no longer in your circle') + ' — ' + formatDate(r.reminder_date) + ' · ' + esc(r.action || 'Check in');
      }).join('<br>');
    }
    return { html };
  }
  if (spec.kind === 'customer_type') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    if (!found.customer.customer_type) return { html: 'I don\'t have a customer type saved for ' + who + '.' };
    return { html: who + ' is a <strong>' + esc(customerTypeLabel(found.customer).toLowerCase()) + '</strong>.' };
  }
  if (spec.kind === 'amway_members') {
    const members = customers.filter(c => !!c.amway_member).sort((a, b) => a.name.localeCompare(b.name));
    if (!members.length) return { html: 'Nobody in your circle is marked as an Amway member.' };
    return { html: 'Your Amway members:<br>' + members.map(c => {
      const since = c.amway_membership_start
        ? 'since ' + formatDateWithYear(c.amway_membership_start)
        : 'start date not logged';
      return '• ' + whoLink(c.id, c.name) + ' — ' + since;
    }).join('<br>') };
  }
  if (spec.kind === 'amway_member_status') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    if (!found.customer.amway_member) return { html: who + ' is not marked as an Amway member.' };
    if (!found.customer.amway_membership_start) return { html: who + ' is marked as an Amway member. The membership start date is not logged.' };
    return { html: who + ' is marked as an Amway member, since ' + formatDateWithYear(found.customer.amway_membership_start) + '.' };
  }
  if (spec.kind === 'membership_anniversary') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    if (!found.customer.amway_member) return { html: who + ' is not marked as an Amway member, so there is no membership anniversary on file.' };
    if (!found.customer.amway_membership_start) return { html: who + ' is marked as an Amway member, but the membership start date is not logged, so I can\'t give an anniversary.' };
    const start = String(found.customer.amway_membership_start).slice(0, 10);
    const next = nextYearlyAnniversary(start, today());
    if (!next) return { html: 'The membership start date for ' + who + ' is not a date I can read.' };
    const when = next === today() ? 'today' : formatDateWithYear(next);
    return { html: who + '\'s membership started <strong>' + formatDateWithYear(start) + '</strong>. The next anniversary is <strong>' + when + '</strong>.' };
  }
  if (spec.kind === 'purchases_for') {
    const found = resolveNamedCustomer(spec.name);
    if (!found.customer) return { html: missingCustomerHtml(spec.name) };
    const who = whoLink(found.customer.id, found.customer.name);
    const rows = purchaseActivities(found.customer.id);
    if (!rows.length) return { html: 'I don\'t have a purchase logged for ' + who + '.' };
    const missingPv = rows.filter(a => formatPv(a.pv) == null).length;
    let html = 'Purchases logged for ' + who + ':<br>' + rows.map(a => '• ' + formatDate(a.date) + ' — ' + purchaseFacts(a)).join('<br>');
    if (rows.length > 1 && missingPv === 0) {
      const total = Math.round(rows.reduce((sum, a) => sum + Number(a.pv), 0) * 100) / 100;
      html += '<br>PV on these orders adds up to <strong>' + esc(formatPv(total)) + '</strong>.';
    } else if (missingPv && missingPv < rows.length) {
      html += '<br>I can\'t total the PV because ' + missingPv + ' of these orders don\'t have PV logged.';
    }
    return { html };
  }
  if (spec.kind === 'orders_in_range') {
    const rows = purchaseActivities().filter(a => dateInRange(a.date, spec.start, spec.end));
    if (!rows.length) return { html: 'You haven\'t logged any orders for ' + esc(spec.label) + ' (' + formatDate(spec.start) + ' – ' + formatDate(spec.end) + ').' };
    return { html: 'Orders you logged ' + esc(spec.label) + ':<br>' + rows.map(a => {
      const c = customerById(a.customer_id);
      const name = c ? whoLink(c.id, c.name) : 'Someone no longer in your circle';
      return '• ' + name + ' — ' + formatDate(a.date) + ' — ' + purchaseFacts(a);
    }).join('<br>') };
  }
  if (spec.kind === 'became_customers') {
    const added = customers.filter(c => customerTypeOf(c) === 'customer' && dateInRange(c.created_at, spec.start, spec.end))
      .sort((a, b) => a.name.localeCompare(b.name));
    const addedIds = new Set(added.map(c => c.id));
    const firstPurchase = customers.filter(c => {
      if (customerTypeOf(c) !== 'customer' || addedIds.has(c.id)) return false;
      const dates = purchaseActivities(c.id).map(a => a.date).sort();
      if (!dates.length || !dateInRange(dates[0], spec.start, spec.end)) return false;
      const created = String(c.created_at || '').slice(0, 10);
      return created && created < spec.start;
    }).sort((a, b) => a.name.localeCompare(b.name));
    if (!added.length && !firstPurchase.length) {
      return { html: 'Nobody added ' + esc(spec.label) + ' is marked Customer. I don\'t store a separate date for when a prospect became a customer.' };
    }
    let html = added.length
      ? 'Added ' + esc(spec.label) + ' and marked Customer:<br>' + added.map(c => '• ' + whoLink(c.id, c.name)).join('<br>')
      : 'Nobody added ' + esc(spec.label) + ' is marked Customer.';
    if (firstPurchase.length) {
      html += '<br><br>These people were already in your circle, and the first purchase you\'ve logged for them is ' + esc(spec.label) + '. I don\'t store a became-a-customer date, so this is the first order on file:<br>';
      html += firstPurchase.map(c => {
        const first = purchaseActivities(c.id).map(a => a.date).sort()[0];
        return '• ' + whoLink(c.id, c.name) + ' — ' + formatDate(first);
      }).join('<br>');
    }
    return { html };
  }
  if (spec.kind === 'prospects_no_followup') {
    const list = customers.filter(c => customerTypeOf(c) === 'prospect' && !activities.some(a => a.customer_id === c.id && OUTREACH_TYPES.has(a.type)))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return { html: 'Every prospect has a call, text, email, meeting, or follow-up logged.' };
    return { html: 'Prospects with no follow-up logged:<br>' + list.map(c => {
      const extra = c.last_contact
        ? ' — last-contact date is ' + formatDate(c.last_contact) + ', and no call, text, email, meeting, or follow-up is logged'
        : ' — no follow-up logged';
      return '• ' + whoLink(c.id, c.name) + extra;
    }).join('<br>') };
  }
  return { html: 'I couldn\'t answer that from your circle, so I didn\'t guess.' };
}

async function logUnansweredAssistant(question) {
  const trimmed = String(question || '').trim().slice(0, 2000);
  if (!trimmed || !currentUser) return;
  const message = '[assistant-unanswered] v2.1.0 — ' + trimmed;
  if (MOCK_PREVIEW) {
    console.info(message);
    return;
  }
  try {
    await sb.from('feedback').insert({ user_id: currentUser.id, message, screenshot_url: null });
  } catch (e) { /* best-effort */ }
}

function sanitizeQuerySpec(query, originalText) {
  if (!query || typeof query !== 'object') return null;
  const kind = String(query.kind || '');
  if (!QUERY_KINDS.has(kind)) return null;
  const spec = { kind };
  const name = cleanCapturedName(query.name || '');
  if (name && !rejectCapturedName(name)) spec.name = name;
  if (query.field === 'how_met' || query.field === 'preferred') spec.field = query.field;
  const range = parseTimeRange(originalText);
  if (kind === 'not_contacted_in') spec.days = parseInactiveDays(originalText);
  if (kind === 'reached_in_range' || kind === 'reach_count') {
    spec.start = range.start;
    spec.end = range.end;
    spec.label = range.label;
    spec.types = activityTypesForQuery(originalText);
  }
  if (kind === 'orders_in_range' || kind === 'activity_count' || kind === 'became_customers') {
    spec.start = range.start;
    spec.end = range.end;
    spec.label = range.label;
  }
  if (kind === 'activity_count') {
    const typeMap = { call: 'Call', text: 'Text', email: 'Email', meeting: 'Meeting' };
    spec.type = typeMap[String(query.type || '').toLowerCase()] || 'Call';
  }
  if (kind === 'reminders_due') spec.on = /\btoday\b/i.test(originalText) ? today() : null;
  if (kind === 'coming_up') {
    const w = comingUpWindow(originalText);
    spec.start = w.start;
    spec.end = w.end;
    spec.label = w.label;
  }
  if (kind === 'customer_info' && !spec.field) spec.field = 'preferred';
  const needsName = new Set(['last_contact', 'last_activity_detail', 'reminder_for', 'customer_info', 'customer_type', 'amway_member_status', 'membership_anniversary', 'purchases_for']);
  if (needsName.has(kind) && !spec.name) return null;
  return spec;
}

const GROK_LIMIT_MESSAGE = 'Grok limit reached for today. Try again tomorrow.';
const GROK_FAIL_MESSAGE = 'Too many failed Grok tries today. Try again tomorrow.';
const GROK_DAILY_LIMIT = 15;
const PHOTO_DAILY_LIMIT = 10;
function grokCreditNote(used, limit) {
  const x = Number(used);
  const y = Number(limit) || GROK_DAILY_LIMIT;
  if (!Number.isFinite(x) || x < 1) return '';
  return 'Used ' + x + ' of ' + y + ' Grok credits for the day';
}
function photoCreditNote(used, limit) {
  const x = Number(used);
  const y = Number(limit) || PHOTO_DAILY_LIMIT;
  if (!Number.isFinite(x) || x < 1) return '';
  return 'Used ' + x + ' photo uploads out of ' + y + ' for the day';
}
let grokFlight = false;
let sendBusy = false;
function grokUtcDay() { return new Date().toISOString().slice(0, 10); }
function grokBlockKey() {
  const uid = currentUser && currentUser.id ? currentUser.id : 'anon';
  return 'cc-grok-block:' + uid;
}
function grokBlockedToday() {
  try { if (sessionStorage.getItem(grokBlockKey()) === grokUtcDay()) return true; } catch (e) {}
  return false;
}
function blockGrokToday() {
  try { sessionStorage.setItem(grokBlockKey(), grokUtcDay()); } catch (e) {}
}
function grokLimitError() {
  let message = GROK_LIMIT_MESSAGE;
  try { message = sessionStorage.getItem(grokBlockKey() + ':msg') || GROK_LIMIT_MESSAGE; } catch (e) {}
  const err = new Error(message);
  err.code = 'limit';
  return err;
}
function rememberGrokBlock(message) {
  blockGrokToday();
  try { sessionStorage.setItem(grokBlockKey() + ':msg', message || GROK_LIMIT_MESSAGE); } catch (e) {}
}
async function noteGrokCreditUsed(kind, used, limit) {
  if (kind === 'photo') {
    const note = photoCreditNote(used, limit);
    if (note) await addMessage(note);
    return;
  }
  const note = grokCreditNote(used, limit);
  if (note) await addMessage(note);
}
async function readFunctionError(error) {
  let message = 'Grok could not read that. Try one command at a time.';
  let status = 0;
  let code = '';
  try {
    if (error && error.context) {
      status = error.context.status || 0;
      if (typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body && body.message) message = body.message;
        if (body && body.code) code = body.code;
      }
    }
  } catch (e) {}
  if (status === 429 || code === 'limit' || code === 'failures' || /limit reached|failed Grok tries/i.test(message)) {
    rememberGrokBlock(message);
  }
  return message;
}
async function classifyQuestionWithGrok(text) {
  if (MOCK_PREVIEW) return null;
  if (grokBlockedToday()) return { error: grokLimitError().message };
  if (grokFlight) return null;
  grokFlight = true;
  try {
    const { data, error } = await sb.functions.invoke('smooth-function', {
      body: { mode: 'classify-question', text: String(text || '').slice(0, 1000), customers: customers.map(c => c.name).slice(0, 200) }
    });
    if (error) {
      const message = await readFunctionError(error);
      if (/limit reached|failed Grok tries|limit could not/i.test(message)) return { error: message };
      return null;
    }
    if (data && data.credit_used) await noteGrokCreditUsed('chat', data.grok_calls, data.grok_limit);
    if (!data || !data.query) return null;
    return sanitizeQuerySpec(data.query, text);
  } catch (e) {
    return null;
  } finally {
    grokFlight = false;
  }
}

async function answerAssistantQuery(text) {
  let spec = matchLocalQuery(text);
  if (!spec) {
    const classified = await classifyQuestionWithGrok(text);
    if (classified && classified.error) {
      await addMessage(esc(classified.error));
      return;
    }
    spec = classified;
  }
  if (!spec) {
    await logUnansweredAssistant(text);
    await addMessage(
      'I don\'t have that in your circle, so I didn\'t guess. I saved the question.<br><br>I can answer from people, contacts, reminders, orders, and Amway membership you\'ve already logged.',
      'bot', true);
    return;
  }
  const result = runQuery(spec);
  await addMessage(result.html, 'bot', true);
}

async function sendMessage() {
  if (sendBusy) return;
  closeHelper();
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text) return;
  sendBusy = true;
  input.value = '';
  await addMessage(text, 'user', false);
  showThinking();
  try {
    if (pending && pending.kind === 'confirm') {
      const yes = /^(yes|y|confirm|ok|okay|go)$/i.test(text);
      const no = /^(no|n|cancel|stop)$/i.test(text);
      if (yes || no) { await confirmHeard(yes, false); return; }
      pending = null;
      await addMessage('Cancelled that. Reading this as a new request.');
    }
    if (pending && text.toLowerCase() !== 'cancel') { await pending.handle(text); return; }
    if (text.toLowerCase() === 'cancel') { pending = null; await addMessage('Cancelled. Nothing was saved.'); return; }
    const spoken = normalizeUtterance(text);
    // Circle questions are answered from loaded data before any command or save path.
    if (!isWriteCommand(text) && (matchLocalQuery(text) || looksLikeCircleQuestion(text))) {
      await answerAssistantQuery(text);
      return;
    }
    const clauses = splitClauses(spoken);
    const parsed = planSequence(clauses);
    if (parsed.plans.length > 1 || (parsed.plans.length && clauses.length > 1)) {
      await askPlan(parsed.plans);
      if (parsed.missed.length) await addMessage(parsed.missed.join('<br>'), 'bot', true);
      return;
    }
    const cmd = clauses.length === 1 ? registry.find(c => c.match(spoken)) : null;
    if (cmd) { await cmd.run(spoken); return; }
    if (parsed.missed.length) { await addMessage(parsed.missed.join('<br>'), 'bot', true); return; }
    const words = spoken.trim().split(/\s+/).length;
    if (words >= 8 && !/\?\s*$/.test(text.trim())) {
      const grok = await interpretWithGrok(text);
      if (grok.error) {
        if (grok.limit) { await addMessage(esc(grok.error)); return; }
      } else {
        if (grok.credit_used) await noteGrokCreditUsed('chat', grok.grok_calls, grok.grok_limit);
        const fromGrok = plansFromActions(grok.actions || []);
        if (fromGrok && fromGrok.length) { await askPlan(fromGrok); return; }
      }
    }
    const person = findByName(spoken);
    if (person) openCard(person.id);
    else await addMessage("Try Add customer, Called, Set reminder, Who needs attention, or ask Who have I reached out to this past week? Type help for the list.");
  } catch (err) {
    await addMessage('Something went wrong: ' + esc(err.message));
  } finally {
    sendBusy = false;
    hideThinking();
  }
}
async function askConfirm(summaryHtml, action) {
  await addMessage(
    '<div class="heard-label">I heard this</div>' + summaryHtml +
    '<div class="heard-actions"><button type="button" class="btn heard-yes" data-act="confirmHeard" data-ok="1">Confirm</button>' +
    '<button type="button" class="btn ghost heard-no" data-act="confirmHeard" data-ok="0">Cancel</button></div>' +
    '<div style="color:var(--dim);font-size:.78rem;margin-top:8px;">Or type confirm or cancel.</div>',
    'bot', true);
  pending = { kind: 'confirm', run: action };
}
async function confirmHeard(ok, fromButton) {
  if (!pending || pending.kind !== 'confirm') return;
  const job = pending;
  pending = null;
  document.querySelectorAll('.heard-yes, .heard-no').forEach(b => { b.disabled = true; b.style.opacity = '.45'; });
  if (fromButton) await addMessage(ok ? 'Confirm' : 'Cancel', 'user');
  if (!ok) { pendingReminderDoneId = null; await addMessage('Cancelled. Nothing was saved.'); return; }
  showThinking();
  try { await job.run(); }
  catch (err) { await addMessage('Something went wrong: ' + esc(err.message)); }
  finally { hideThinking(); }
}


function normalizeUtterance(text) {
  let spoken = text.trim().replace(/^(i|we|just)\s+/i, '');
  spoken = spoken.replace(/,\s*and\s+(i|we)\s+/gi, '. ');
  spoken = spoken.replace(/,\s*(?=(i\s+)?(called|texted|emailed|met with|bought|purchased|sampled|followed up|remind|set reminder)\b)/gi, '. ');
  spoken = spoken.replace(/\s+\band\s+(i|we)\s+/gi, '. ');
  spoken = spoken.replace(/\s+\band\s+(?=(called|texted|emailed|met with|bought|purchased|sampled|followed up|remind|set reminder)\b)/gi, '. ');
  return spoken.replace(/\s+/g, ' ').trim();
}
function missedClause(clause) {
  const who = (clause.match(/\b(?:called|texted|emailed|bought|purchased|sampled|met with)\s+(.+?)(?:\s+about\b|[.,]|$)/i) || [])[1];
  if (who) return "I don't see " + esc(who.replace(/[.,]+$/, '')) + " in your customers.";
  return 'I couldn\'t read "' + esc(clause) + '".';
}
function planSequence(clauses) {
  const plans = [];
  const missed = [];
  let last = null;
  for (const clause of clauses) {
    const plan = planClause(clause, last);
    if (!plan) { missed.push(missedClause(clause)); continue; }
    plans.push(plan);
    if (plan.customer) last = plan.customer;
  }
  return { plans, missed };
}
function splitClauses(text) {
  const lead = /^(add\b|called\b|texted\b|emailed\b|met with\b|purchased\b|bought\b|sampled\b|followed up\b|follow-up\b|log\b|remind\b|set reminder\b|check in\b|open contact\b|find\b|search\b|show\b|share with\b|suggest\b|who needs\b)/i;
  const raw = text.split(/\s*(?:\.|;|\n+|\bthen\b)\s*/i).map(s => s.trim()).filter(Boolean);
  const joined = [];
  raw.forEach(part => {
    if (joined.length && !lead.test(part)) joined[joined.length - 1] += '. ' + part;
    else joined.push(part);
  });
  const out = [];
  joined.forEach(part => {
    const bits = part.split(/\s+\band\b\s+/i);
    let current = bits[0];
    for (let i = 1; i < bits.length; i++) {
      if (lead.test(bits[i])) { out.push(current.trim()); current = bits[i]; }
      else current += ' and ' + bits[i];
    }
    if (current.trim()) out.push(current.trim());
  });
  return out;
}
function planAdd(text) {
  if (!/^(add\s+customer|add)\b/i.test(text)) return null;
  let cleaned = text.replace(/^(add\s+customer|add)\s+/i, '').trim();
  if (!cleaned) return null;
  let preferred = 'Text';
  const pref = cleaned.match(/primary\s+contact\s+(call|text|email|app)|preferred\s+(call|text|email|app)/i);
  if (pref) { preferred = (pref[1] || pref[2]); preferred = preferred[0].toUpperCase() + preferred.slice(1).toLowerCase(); cleaned = cleaned.replace(pref[0], ''); }
  let howMet = '';
  const met = cleaned.match(/met\s+(?:at|through|via|from)\s+(.+?)(?:\.|$)/i);
  if (met) { howMet = met[1].trim(); cleaned = cleaned.replace(met[0], ''); }
  const name = cleaned.split(/[.\n]/)[0].replace(/\s+/g, ' ').trim();
  if (!name) return null;
  const row = newCustomerDefaults({ user_id: currentUser.id, name, preferred, how_met: howMet, sponsor_id: null, phone: '', email: '', notes: '' });
  return {
    summary: 'Add <strong>' + esc(name) + '</strong>' + (howMet ? ' · met ' + esc(howMet) : ''),
    run: async () => {
      const { data, error } = await insertRow('customers', row);
      if (error) { await addMessage('Could not add customer: ' + error.message); return; }
      customers.push(data);
      await addMessage('Added ' + whoLink(data.id, data.name) + (howMet ? ' (met at ' + esc(howMet) + ')' : '') + '.', 'bot', true);
      renderCustomers();
    }
  };
}
function planLog(customer, type, notes) {
  const pickerId = 'pick' + Math.random().toString(36).slice(2, 8);
  return {
    customer: customer || null,
    summary: 'Log ' + esc(type) + ' for ' + customerPicker(pickerId, customer && customer.id) + (notes ? '<br>Note: ' + esc(notes) : ''),
    run: async () => {
      const person = pickedCustomer(pickerId);
      if (!person) { await addMessage('Choose a customer, or cancel.'); return; }
      const row = { user_id: currentUser.id, customer_id: person.id, date: today(), type, notes: notes || '' };
      const { data, error } = await insertRow('activities', row);
      if (error) { await addMessage('Could not log activity: ' + error.message); return; }
      activities.unshift(data);
      await applyActivityCustomerUpdates(person, type, data.date);
      await maybeCompletePendingReminder(person.id);
      await addMessage('Logged ' + whoLink(person.id, type) + ' for ' + whoLink(person.id, person.name) + (notes ? ': ' + esc(notes) : '') + '.', 'bot', true);
    }
  };
}
function planReminder(customer, when, action) {
  const pickerId = 'pick' + Math.random().toString(36).slice(2, 8);
  return {
    customer: customer || null,
    summary: 'Remind ' + customerPicker(pickerId, customer && customer.id) + ' on ' + esc(formatDate(when)) + (action ? ' · ' + esc(action) : ''),
    run: async () => {
      const person = pickedCustomer(pickerId);
      if (!person) { await addMessage('Choose a customer, or cancel.'); return; }
      const { data, error } = await insertRow('reminders', {
        user_id: currentUser.id, customer_id: person.id, reminder_date: when, action: action || 'Check in',
        source: 'manual', protocol_step: null
      });
      if (error) { await addMessage('Could not save reminder: ' + error.message); return; }
      reminders.push(data);
      await addMessage('Reminder set for ' + whoLink(person.id, person.name) + ' on ' + formatDate(when) + '.', 'bot', true);
      refreshFollowUpViews();
    }
  };
}
function planClause(text, inherited) {
  const add = planAdd(text);
  if (add) return add;
  if (/^(log\b|activity\b|called\b|texted\b|emailed\b|met with\b|purchased\b|bought\b|sampled\b|followed up\b|follow-up\b)/i.test(text)) {
    const parsed = extractActivity(text);
    if (!parsed.type) return null;
    const customer = findInText(parsed.rest);
    const plan = planLog(customer, parsed.type, cleanNotes(parsed.rest, customer ? customer.name : ''));
    plan.customer = customer;
    return plan;
  }
  if (/\b(remind|reminder|check in)\b/i.test(text)) {
    const cleaned = text.replace(/^(set\s+)?(reminder|remind me|check in)\s*(to|with|about|for)?\s*/i, '').trim();
    const customer = findInText(cleaned) || inherited || null;
    const action = customer ? cleaned.replace(new RegExp(customer.name, 'i'), '').replace(/\b(on|in|tomorrow|today|me|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week)\b/ig, '').replace(/\s+/g, ' ').trim() : '';
    const plan = planReminder(customer, parseWhen(cleaned), action);
    plan.customer = customer;
    return plan;
  }
  if (/^open\s+contact\b/i.test(text)) {
    const match = findByName(text.replace(/^open\s+contact\s*/i, '')) || findInText(text);
    if (!match) return null;
    return { summary: 'Open <strong>' + esc(match.name) + '</strong>', run: async () => { showView('customers'); openCard(match.id); await addMessage('Opened ' + whoLink(match.id, match.name) + '.', 'bot', true); } };
  }
  return null;
}
function normType(value) {
  const key = String(value || '').toLowerCase().replace(/\s+/g, '');
  return { call:'Call', text:'Text', email:'Email', meeting:'Meeting', purchase:'Purchase', sample:'Sample', 'follow-up':'Follow-up', followup:'Follow-up', note:'Note' }[key] || 'Note';
}
function plansFromActions(actions) {
  if (!Array.isArray(actions) || !actions.length) return null;
  const plans = [];
  for (const a of actions) {
    if (a.kind === 'add-customer' && a.name) { const plan = planAdd('Add customer ' + a.name + (a.how_met ? '. Met at ' + a.how_met : '')); if (!plan) return null; plans.push(plan); continue; }
    const customer = findByName(a.name || '') || findInText(a.name || '');
    if (!customer) return null;
    if (a.kind === 'log-activity') plans.push(planLog(customer, normType(a.type), a.notes || ''));
    else if (a.kind === 'reminder') plans.push(planReminder(customer, parseWhen(a.when || ''), a.action || ''));
    else if (a.kind === 'open-contact') plans.push({ summary: 'Open <strong>' + esc(customer.name) + '</strong>', run: async () => { showView('customers'); openCard(customer.id); } });
    else return null;
  }
  return plans;
}
let planItems = [];
async function askPlan(items) {
  planItems = items.map((item, i) => ({ ...item, i, on: true }));
  await addMessage(
    '<div class="heard-label">I heard this</div>' + planItems.map(item =>
      '<div class="plan-row" id="plan-' + item.i + '"><div>' + item.summary + '</div><button type="button" class="plan-x" data-act="dropPlan" data-id="' + item.i + '" aria-label="Drop this">×</button></div>'
    ).join('') +
    '<div class="heard-actions"><button type="button" class="btn heard-yes" data-act="confirmHeard" data-ok="1">Confirm</button>' +
    '<button type="button" class="btn ghost heard-no" data-act="confirmHeard" data-ok="0">Cancel</button></div>' +
    '<div style="color:var(--dim);font-size:.78rem;margin-top:8px;">Drop a line with ×. Or type confirm or cancel.</div>',
    'bot', true);
  pending = { kind: 'confirm', run: async () => {
    const chosen = planItems.filter(item => item.on);
    if (!chosen.length) { await addMessage('Nothing left to save.'); return; }
    for (const item of chosen) await item.run();
  }};
}
function dropPlan(i) {
  const item = planItems.find(x => x.i === i);
  if (item) item.on = false;
  const row = document.getElementById('plan-' + i);
  if (row) row.remove();
}
async function interpretWithGrok(text) {
  if (grokBlockedToday()) return { error: grokLimitError().message, limit: true };
  if (grokFlight) return { error: 'Grok is already working on a request.' };
  grokFlight = true;
  try {
    const { data, error } = await sb.functions.invoke('smooth-function', {
      body: { text: text.slice(0, 1000), customers: customers.map(c => c.name).slice(0, 200) }
    });
    if (error) {
      const message = await readFunctionError(error);
      return { error: message, limit: /limit reached|failed Grok tries|limit could not/i.test(message) };
    }
    return data || {};
  } finally {
    grokFlight = false;
  }
}

const registry = [];
function register(cmd) { registry.push(cmd); }

register({
  id: 'help',
  match: t => /^(help|\?)$/i.test(t.trim()),
  run: async () => addMessage('Commands:<br>• Add customer Jane Doe. Met at school.<br>• Called Jane Doe about samples<br>• Set reminder to call Jane on Tuesday<br>• Who needs attention<br>• Suggest products for Jane<br>• Find Jane<br>• Share with name@email.com<br>• Share with IBO 123456<br>Open contact Jane Doe<br>You can put more than one in a sentence: Called Jane about samples. Remind me Friday.<br><br>Tabs: Follow up, Uploads. People lists your circle first, then a collapsed section for each person who shared with you. More → Share your circle, and choose view only or allow logging.<br><br>Questions (answered from your circle, no confirm):<br>• When did I last contact Jane?<br>• Who have I talked to this week?<br>• Who haven\'t I contacted in 30 days?<br>• What reminders are due today?<br>• What\'s coming up this week?<br>• How did I meet Jane?<br>• How does Jane prefer to be contacted?<br>• Is Jane a prospect or a customer?<br>• Who are my Amway members?<br>• When is Jane\'s membership anniversary?<br>• What did Jane buy, and what was the PV?<br>• Which orders did I log this month?<br>• Who became a customer this month?<br>• Which prospects have I not followed up with?<br>• What did I log for Jane last time?<br><br>Actions wait for Confirm before saving. Type skip when a note is optional. Type cancel to stop.', 'bot', true)
});

register({
  id: 'attention',
  match: t => /needs attention|who needs|inactive/i.test(t),
  run: async () => showAttentionInChat()
});

register({
  id: 'suggest',
  match: t => /^suggest\b|products?\s+for/i.test(t),
  run: async (text) => {
    const cleaned = text.replace(/^(suggest\s+products?\s*(for)?|products?\s+for)\s*/i, '').trim();
    const customer = findInText(cleaned) || findByName(cleaned);
    const pickerId = 'pick' + Math.random().toString(36).slice(2, 8);
    await askConfirm('Suggest products for ' + customerPicker(pickerId, customer && customer.id) + '.', async () => {
      const person = pickedCustomer(pickerId);
      if (!person) { await addMessage('Choose a customer, or cancel.'); return; }
      const buys = activities.filter(a => a.customer_id === person.id && /purchase|sample/i.test(a.type));
      const history = buys.map(b => b.notes).filter(Boolean).join(', ') || 'no purchases logged';
      await addMessage('I don\'t have a live product catalog yet. Based on what you\'ve logged for ' + whoLink(person.id, person.name) + ' (' + esc(history) + '), ask them what they\'re using up and offer a sample of something adjacent. Paste a recent order if you want a tighter suggestion.', 'bot', true);
    });
  }
});


register({
  id: 'open-contact',
  match: t => /^open\s+contact\b/i.test(t),
  run: async (text) => {
    const name = text.replace(/^open\s+contact\s*/i, '').trim();
    if (!name) {
      await addMessage('Which customer?');
      pending = { handle: async n => { pending = null; await registry.find(c => c.id === 'open-contact').run('Open contact ' + n); } };
      return;
    }
    const match = findByName(name) || findInText(name);
    if (!match) { await addMessage('No customer found with that name.'); return; }
    showView('customers');
    openCard(match.id);
    await addMessage('Opened ' + whoLink(match.id, match.name) + '.', 'bot', true);
  }
});

register({
  id: 'search',
  match: t => /^(show|find|search)\b/i.test(t),
  run: async (text) => {
    const name = text.replace(/^(show|find|search)\s+/i, '').trim();
    const match = findByName(name) || findInText(name);
    if (match) await askConfirm('Open the card for ' + whoLink(match.id, match.name) + '.', async () => openCard(match.id));
    else await addMessage('No customer found with that name.');
  }
});

register({
  id: 'share',
  match: t => /^share with\b/i.test(t),
  run: async (text) => {
    const lookup = text.replace(/^share with\b/i, '').replace(/^ibo\b/i, '').trim();
    if (!lookup) { await addMessage('Use Share with name@email.com or Share with IBO 123456.'); return; }
    if (!currentUser) { await addMessage('Sign in first.'); return; }
    openSharePermissionModal(lookup);
  }
});

register({
  id: 'add-customer',
  match: t => /^(add\s+customer|add)\b/i.test(t),
  run: async (text) => {
    let cleaned = text.replace(/^(add\s+customer|add)\s+/i, '').trim();
    if (!cleaned) {
      await addMessage("What's the customer's name?");
      pending = { handle: async n => { pending = null; await registry.find(c => c.id === 'add-customer').run('Add customer ' + n); } };
      return;
    }
    let preferred = 'Text';
    const pref = cleaned.match(/primary\s+contact\s+(call|text|email|app)|preferred\s+(call|text|email|app)/i);
    if (pref) { preferred = (pref[1] || pref[2]); preferred = preferred[0].toUpperCase() + preferred.slice(1).toLowerCase(); cleaned = cleaned.replace(pref[0], ''); }
    let howMet = '';
    const met = cleaned.match(/met\s+(?:at|through|via|from)\s+(.+?)(?:\.|$)/i);
    if (met) { howMet = met[1].trim(); cleaned = cleaned.replace(met[0], ''); }
    let sponsorId = null;
    const sponsor = cleaned.match(/sponsor(?:ed)?\s+(?:by\s+)?([A-Za-z][A-Za-z .'-]+)/i);
    if (sponsor) {
      const s = findByName(sponsor[1].trim());
      if (s) sponsorId = s.id;
      cleaned = cleaned.replace(sponsor[0], '');
    }
    const name = cleaned.split(/[.\n]/)[0].replace(/\s+/g, ' ').trim();
    if (!name) { await addMessage("I need a name."); return; }
    const row = newCustomerDefaults({ user_id: currentUser.id, name, preferred, how_met: howMet, sponsor_id: sponsorId, phone: '', email: '', notes: '' });
    await askConfirm(
      'Add customer <strong>' + esc(name) + '</strong><br>Met: ' + esc(howMet || '—') + '<br>Preferred: ' + esc(preferred) + (sponsorId ? '<br>Sponsor linked' : ''),
      async () => {
        const { data, error } = await insertRow('customers', row);
        if (error) { await addMessage('Could not add customer: ' + error.message); return; }
        customers.push(data);
        await addMessage('Added ' + whoLink(data.id, data.name) + (howMet ? ' (met at ' + esc(howMet) + ')' : '') + '. Preferred: ' + esc(preferred) + '.', 'bot', true);
        renderCustomers();
      }
    );
  }
});

function extractActivity(text) {
  let cleaned = text.replace(/^(log\s+(an?\s+)?(activity\s+)?|activity\s+)/i, '').trim();
  const verbs = [
    [/^(followed\s+up|follow[\s-]?up)\b/i, 'Follow-up'],
    [/^texted\b/i, 'Text'], [/^called\b/i, 'Call'], [/^emailed\b/i, 'Email'],
    [/^met\s+with\b/i, 'Meeting'], [/^purchased\b/i, 'Purchase'], [/^bought\b/i, 'Purchase'],
    [/^sampled\b/i, 'Sample'], [/^meeting\b/i, 'Meeting'], [/^purchase\b/i, 'Purchase'],
    [/^sample\b/i, 'Sample'], [/^email\b/i, 'Email'], [/^call\b/i, 'Call'], [/^text\b/i, 'Text']
  ];
  let type = null;
  for (const [re, label] of verbs) {
    if (re.test(cleaned)) { type = label; cleaned = cleaned.replace(re, '').trim(); break; }
  }
  cleaned = cleaned.replace(/^(with|for|to|about)\s+/i, '').replace(/^[-–—:,]+\s*/, '').trim();
  return { type, rest: cleaned };
}
function cleanNotes(text, name) {
  const parts = String(name || '').toLowerCase().split(/\s+/).filter(Boolean);
  const kept = String(text || '').split(/\s+/).filter(word => {
    const w = word.toLowerCase().replace(/[^a-z'-]/g, '');
    if (!w || /^(with|for|to|about|and)$/i.test(w)) return false;
    return !parts.some(part => w === part || (w.length >= 3 && part.length >= 4 && w.length <= part.length && part.slice(0, 3) === w.slice(0, 3)));
  });
  const notes = kept.join(' ').replace(/[.,;:]+$/g, '').trim();
  if (/^(ed|ing|s|a|the)$/i.test(notes) || notes.length < 2) return '';
  return notes;
}
async function finishActivity(customer, type, notes) {
  const pickerId = 'pick' + Math.random().toString(36).slice(2, 8);
  await askConfirm(
    'Log ' + esc(type) + ' for ' + customerPicker(pickerId, customer && customer.id) + '<br>Note: ' + esc(notes || '—'),
    async () => {
      const person = pickedCustomer(pickerId);
      if (!person) { await addMessage('Choose a customer, or cancel.'); return; }
      const row = { user_id: currentUser.id, customer_id: person.id, date: today(), type, notes: notes || '' };
      const { data, error } = await insertRow('activities', row);
      if (error) { await addMessage('Could not log activity: ' + error.message); return; }
      activities.unshift(data);
      await applyActivityCustomerUpdates(person, type, data.date);
      await maybeCompletePendingReminder(person.id);
      await addMessage('Logged ' + whoLink(person.id, type) + ' for ' + whoLink(person.id, person.name) + (notes ? ': ' + esc(notes) : '') + '.', 'bot', true);
    }
  );
}

register({
  id: 'log-activity',
  match: t => /^(log\b|activity\b|called\b|texted\b|emailed\b|met with\b|purchased\b|bought\b|sampled\b|followed up\b|follow-up\b)/i.test(t),
  run: async (text) => {
    const parsed = extractActivity(text);
    if (!parsed.type && !parsed.rest) {
      showActivityMenu();
      return;
    }
    const customer = findInText(parsed.rest);
    const notes = cleanNotes(parsed.rest, customer ? customer.name : '');
    if (customer && !notes) {
      await addMessage(`Add a note for this ${parsed.type || 'activity'} with ${customer.name}? Type it, or skip.`);
      pending = { handle: async note => finishActivity(customer, parsed.type || 'Note', /^(skip|none|no|n\/a|-)$/i.test(note.trim()) ? '' : note.trim()) };
      return;
    }
    await finishActivity(customer, parsed.type || 'Note', notes);
  }
});

function parseWhen(text) {
  const lower = text.toLowerCase();
  if (lower.includes('tomorrow')) return addDays(1);
  if (lower.includes('today')) return today();
  const inDays = lower.match(/in\s+(\d+)\s+days?/);
  if (inDays) return addDays(parseInt(inDays[1], 10));
  const days = { sunday:0, monday:1, tuesday:2, wednesday:3, thursday:4, friday:5, saturday:6 };
  for (const [name, n] of Object.entries(days)) if (lower.includes(name)) return addDays(daysUntilWeekday(n));
  return addDays(7);
}
register({
  id: 'reminder',
  match: t => /\b(remind|reminder|check in)\b/i.test(t),
  run: async (text) => {
    let cleaned = text.replace(/^(set\s+)?(reminder|remind me|check in)\s*(to|with|about|for)?\s*/i, '').trim();
    const customer = findInText(cleaned);
    const when = parseWhen(cleaned);
    const action = customer ? cleaned.replace(new RegExp(customer.name, 'i'), '').replace(/\b(on|in|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week)\b/ig, '').replace(/\s+/g, ' ').trim() : '';
    const pickerId = 'pick' + Math.random().toString(36).slice(2, 8);
    await askConfirm(
      'Set a reminder for ' + customerPicker(pickerId, customer && customer.id) + '<br>When: ' + esc(formatDate(when)) + '<br>Action: ' + esc(action || 'Check in'),
      async () => {
        const person = pickedCustomer(pickerId);
        if (!person) { await addMessage('Choose a customer, or cancel.'); return; }
        const { data, error } = await insertRow('reminders', {
          user_id: currentUser.id, customer_id: person.id, reminder_date: when, action: action || 'Check in',
          source: 'manual', protocol_step: null
        });
        if (error) { await addMessage('Could not save reminder: ' + error.message); return; }
        reminders.push(data);
        await addMessage('Reminder set for ' + whoLink(person.id, person.name) + ' on ' + formatDate(when) + '.', 'bot', true);
        refreshFollowUpViews();
      }
    );
  }
});

function openRemindersSorted() {
  return [...reminders].sort((a, b) => (a.reminder_date || '').localeCompare(b.reminder_date || ''));
}

function reminderCustomerIds() {
  return new Set(reminders.map(r => r.customer_id));
}

function staleCustomers() {
  const t = today();
  const hasReminder = reminderCustomerIds();
  return customers.filter(c => {
    if (hasReminder.has(c.id)) return false;
    const proto = c.outreach_protocol || 'none';
    if (proto !== 'none') return false;
    return !c.last_contact || daysBetween(c.last_contact, t) >= (c.inactivity_days || 14);
  }).sort((a, b) => a.name.localeCompare(b.name));
}

async function showAttentionInChat() {
  const open = openRemindersSorted();
  const stale = staleCustomers();
  if (!open.length && !stale.length) {
    await addMessage('No one needs attention right now.');
    return;
  }
  const parts = [];
  if (open.length) {
    parts.push('<strong>Reminders</strong><br>' + open.map(r => {
      const c = customerById(r.customer_id);
      const name = c ? esc(c.name) : 'Customer';
      return '• ' + name + ' — ' + formatDate(r.reminder_date) + ' · ' + esc(r.action || 'Check in');
    }).join('<br>'));
  }
  if (stale.length) {
    parts.push('<strong>Going quiet</strong><br>' + stale.map(c => '• ' + esc(c.name) + ' — last ' + formatDate(c.last_contact)).join('<br>'));
  }
  await addMessage(parts.join('<br><br>'), 'bot', true);
}

function ownCustomerCardHtml(c) {
  return `<div class="customer-card" data-own-customer="${esc(c.id)}">
        <strong>${esc(c.name)}</strong> <span class="badge">${esc(customerTypeLabel(c))}</span> <span class="badge">${esc(c.preferred || 'Text')}</span>${c.amway_member ? ' <span class="protocol-badge">Amway member</span>' : ''}${(c.outreach_protocol || 'none') !== 'none' ? ' <span class="protocol-badge">' + esc(outreachProtocolLabel(c)) + '</span>' : ''}
        <div style="color:var(--dim);font-size:.85rem;margin-top:4px;">Last: ${formatDate(c.last_contact)}</div>
      </div>`;
}
function sharedCustomerCardHtml(ownerId, c) {
  return `<div class="customer-card" data-shared-owner="${esc(ownerId)}" data-shared-person="${esc(c.id)}">
        <strong>${esc(c.name)}</strong> <span class="badge">${esc(c.preferred || 'Text')}</span>
        <div style="color:var(--dim);font-size:.85rem;margin-top:4px;">Last: ${formatDate(c.last_contact)}</div>
      </div>`;
}
function sharePermissionLabel(permission) {
  return permission === 'log' ? 'Can log activity' : 'View only';
}
function shareInitials(label) {
  const parts = String(label || 'IBO').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'IB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
async function renderCustomers() {
  const view = document.getElementById('customers-view');
  await loadSharedPeopleSections();
  const own = customers.length
    ? customers.map(ownCustomerCardHtml).join('')
    : '<div class="empty">No customers yet.</div>';
  const shared = sharedCircles.map(circle => {
    const open = expandedShareOwners.has(String(circle.ownerId));
    const people = (circle.customers || []).length
      ? circle.customers.map(c => sharedCustomerCardHtml(circle.ownerId, c)).join('')
      : '<div class="empty" style="padding:20px 12px;">No people in this shared circle.</div>';
    const sharer = circle.ownerLabel || 'IBO';
    return `<section class="people-share">
      <button type="button" class="people-share-toggle" data-share-toggle="${esc(circle.ownerId)}" aria-expanded="${open ? 'true' : 'false'}">
        <span class="people-share-who">
          <span class="people-share-avatar" aria-hidden="true">${esc(shareInitials(sharer))}</span>
          <span>
            <span class="people-share-kicker">Shared by</span>
            <strong>${esc(sharer)}</strong>
            <span class="people-share-meta">${(circle.customers || []).length} shared · ${esc(sharePermissionLabel(circle.permission))}</span>
          </span>
        </span>
        <span class="people-share-caret" aria-hidden="true">${open ? '▾' : '▸'}</span>
      </button>
      <div class="people-share-body"${open ? '' : ' hidden'}>${people}</div>
    </section>`;
  }).join('');
  view.innerHTML = `<div class="people-toolbar">
      <button class="btn ghost" style="width:auto;padding:10px 14px;margin:0;" data-act="showImportOptions">Import</button>
      <button class="btn" style="width:auto;padding:10px 14px;margin:0;" data-act="exportData">Export</button>
    </div>
    <div class="people-section-label">Your people</div>
    ${own}
    ${shared}`;
  bindPeopleListClicks(view);
}
function bindPeopleListClicks(root) {
  if (!root) return;
  root.querySelectorAll('[data-own-customer]').forEach(el => {
    el.addEventListener('click', () => openCard(el.getAttribute('data-own-customer')));
  });
  root.querySelectorAll('[data-share-toggle]').forEach(el => {
    el.addEventListener('click', () => {
      const id = String(el.getAttribute('data-share-toggle') || '');
      if (!id) return;
      if (expandedShareOwners.has(id)) expandedShareOwners.delete(id);
      else expandedShareOwners.add(id);
      renderCustomers();
    });
  });
  root.querySelectorAll('[data-shared-person]').forEach(el => {
    el.addEventListener('click', () => {
      openSharedPersonFromList(el.getAttribute('data-shared-owner'), el.getAttribute('data-shared-person'));
    });
  });
}
function refreshFollowUpViews() {
  renderFollowUp();
  if (currentView === 'home') renderHome();
}
function renderFollowUp() {
  const view = document.getElementById('followup-view');
  const open = openRemindersSorted();
  const stale = staleCustomers();
  let html = '';
  if (open.length) {
    html += '<div class="followup-section">Reminders</div>' + open.map(r => {
      const c = customerById(r.customer_id);
      const isProto = (r.source || 'manual') === 'protocol';
      const actions = isProto
        ? `<div class="followup-actions"><button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="doneReminder" data-id="${r.id}" data-stop="1">Done</button>
          <button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="startLogContact" data-id="${r.customer_id}" data-stop="1">Log contact</button></div>`
        : `<div class="followup-actions"><button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="doneReminder" data-id="${r.id}" data-stop="1">Done</button></div>`;
      return `<div class="attention-card" data-act="openCard" data-id="${r.customer_id}"><strong>${esc(c ? c.name : 'Customer')}</strong>${reminderProtocolBadge(r)}<br><span style="color:#b86e00;font-size:.85rem;">${formatDate(r.reminder_date)} · ${esc(r.action || 'Check in')}</span>
      ${actions}</div>`;
    }).join('');
  }
  if (stale.length) {
    html += '<div class="followup-section">Going quiet</div>' + stale.map(c => `
    <div class="attention-card" data-act="openCard" data-id="${c.id}"><strong>${esc(c.name)}</strong><br>
    <span style="color:var(--dim);font-size:.85rem;">Last contact ${formatDate(c.last_contact)}</span></div>`).join('');
  }
  if (!html) html = '<div class="empty">Nothing due. Your circle looks current.</div>';
  view.innerHTML = html;
}
function existingOrderNumbers() {
  return new Set(activities.map(a => String(a.order_number || '').trim()).filter(Boolean));
}
function compressOrderPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 640;
      let w = img.width, h = img.height;
      if (Math.max(w, h) > max) {
        const scale = max / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let quality = 0.5;
      let data = canvas.toDataURL('image/jpeg', quality);
      while (data.length > 270_000 && quality > 0.32) {
        quality -= 0.06;
        data = canvas.toDataURL('image/jpeg', quality);
      }
      if (data.length > 270_000) {
        reject(new Error('That photo is too large. Crop to the order list and try again.'));
        return;
      }
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo.')); };
    img.src = url;
  });
}
function dataUrlToJpegBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: 'image/jpeg' });
}
function formatExtractError(body, fallback, httpStatus) {
  const code = body && body.code;
  let message = (body && (body.message || body.error)) || fallback;
  const bits = [];
  if (body && body.hop) bits.push(body.hop);
  if (body && body.grok_status) bits.push('http ' + body.grok_status);
  if (body && body.grok_error) {
    const ge = String(body.grok_error).slice(0, 120);
    if (ge && !message.includes(ge.slice(0, 48))) bits.push(ge);
  }
  if (body && body.detail) bits.push(String(body.detail).slice(0, 120));
  const tail = bits.length ? ' (' + bits.join(' · ') + ')' : '';
  if (code === 'upstream') {
    return message + (message.includes('(hop:') ? '' : tail);
  }
  if (httpStatus === 400 && code) return '[' + code + '] ' + message + tail;
  if (code) return message + ' (' + [code].concat(bits).join(' · ') + ')';
  return message + tail;
}
function buildOrderReviewRows(orders) {
  const seen = existingOrderNumbers();
  return (orders || []).map((o, i) => {
    const name = displayNameFromAmway(o.name || [o.last_name, o.first_name].filter(Boolean).join(', '));
    const match = matchCustomerForOrder(name);
    const orderNumber = String(o.order_number || '').replace(/\D/g, '');
    const dup = !!(orderNumber && seen.has(orderNumber));
    let status = dup ? 'duplicate' : match.status;
    return {
      i,
      include: !dup && match.status === 'matched',
      name,
      date: o.date || '',
      order_number: orderNumber,
      amount: o.amount == null || o.amount === '' ? '' : o.amount,
      pv: o.pv == null || o.pv === '' ? '' : o.pv,
      customerId: match.customer ? match.customer.id : '',
      status
    };
  });
}
async function removeOrderScreenshot(path) {
  if (!path) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { error } = await sb.storage.from('order-screenshots').remove([path]);
      if (!error) return;
    } catch (rm) {}
  }
}
async function extractOrdersFromPhoto(image) {
  if (MOCK_PREVIEW) {
    return { orders: previewExtractedOrders(), code: 'ok', message: '' };
  }
  if (grokBlockedToday()) throw grokLimitError();
  if (grokFlight) {
    const err = new Error('Grok is already working on a request.');
    err.code = 'busy';
    throw err;
  }
  grokFlight = true;
  try {
  let session = null;
  try {
    const first = await sb.auth.getSession();
    session = first.data && first.data.session;
    if (!session || !session.access_token) {
      const refreshed = await sb.auth.refreshSession();
      session = refreshed.data && refreshed.data.session;
    }
  } catch (e) {}
  if (!session || !session.access_token) {
    const err = new Error('Sign in first. The order reader did not get your session.');
    err.code = 'auth';
    throw err;
  }
  const uid = session.user && session.user.id;
  if (!uid) {
    const err = new Error('Sign in first. The order reader did not get your session.');
    err.code = 'auth';
    throw err;
  }
  const path = uid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
  const blob = dataUrlToJpegBlob(image);
  const up = await sb.storage.from('order-screenshots').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) {
    const err = new Error(up.error.message || 'Could not store that screenshot. Apply the order-screenshots storage migration.');
    err.code = 'storage';
    throw err;
  }
  let res;
  try {
  try {
    res = await fetch(String(SUPABASE_URL).replace(/\/$/, '') + '/functions/v1/extract-orders', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + session.access_token,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ path })
    });
  } catch (e) {
    const err = new Error('Could not reach the order reader. Try again in a moment.');
    err.code = 'network';
    throw err;
  }
  const text = await res.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch (e) {
    body = { message: String(text).slice(0, 280), code: 'bad_json' };
  }
  if (!res.ok) {
    const gateway = res.status === 502 || res.status === 413 || res.status === 546;
    let fallback = res.status === 401
      ? 'Sign in first.'
      : gateway
        ? 'The order reader did not start. Crop tighter — the photo may still be too large.'
        : 'Could not reach the order reader. Try again in a moment.';
    if (res.status === 400 && body.code === 'bad_image' && String(body.detail || '').includes('path')) {
      fallback = 'The order reader is outdated: it ignored your Storage path. Redeploy extract-orders on DEV (storage-path build).';
    } else if (res.status === 400 && body.code === 'bad_path') {
      fallback = body.message || 'Invalid screenshot path.';
    }
    if (res.status === 429 || body.code === 'limit' || body.code === 'failures') rememberGrokBlock(body.message || GROK_LIMIT_MESSAGE);
    const err = new Error(formatExtractError(body, res.status === 429 ? (body.message || GROK_LIMIT_MESSAGE) : fallback, res.status));
    err.code = body.code || (res.status === 429 ? 'limit' : (gateway ? 'gateway' : (res.status === 401 ? 'auth' : 'api')));
    throw err;
  }
  if (body.code && body.code !== 'ok' && body.code !== 'empty' && body.message) {
    return {
      orders: body.orders || [],
      code: body.code,
      message: body.message,
      detail: body.detail || '',
      hop: body.hop || '',
      grok_status: body.grok_status,
      grok_error: body.grok_error || '',
      credit_used: !!body.credit_used,
      photo_uploads: body.photo_uploads,
      photo_limit: body.photo_limit
    };
  }
  return {
    orders: (body && body.orders) || [],
    code: (body && body.code) || '',
    message: (body && body.message) || '',
    detail: (body && body.detail) || '',
    hop: (body && body.hop) || '',
    grok_status: body && body.grok_status,
    grok_error: (body && body.grok_error) || '',
    credit_used: !!(body && body.credit_used),
    photo_uploads: body && body.photo_uploads,
    photo_limit: body && body.photo_limit
  };
  } finally {
    await removeOrderScreenshot(path);
  }
  } finally {
    grokFlight = false;
  }
}
function resetOrderImport() {
  orderImport = null;
  uploadNotice = '';
  renderUploads();
}
function orderMatchBadge(row) {
  if (row.status === 'duplicate') return '<span class="order-match dup">Already imported</span>';
  if (row.status === 'matched') return '<span class="order-match ok">Matched</span>';
  if (row.status === 'ambiguous') return '<span class="order-match miss">Pick customer</span>';
  return '<span class="order-match miss">No match</span>';
}
function renderOrderReview() {
  const rows = (orderImport && orderImport.rows) || [];
    const cards = rows.length ? rows.map(row => {
    const pickerId = 'oi-cust-' + row.i;
    return `<div class="order-review-card">
      <div class="order-review-top">
        <label style="margin:0;color:inherit;font-size:.95rem;display:flex;align-items:center;gap:8px;">
          <input type="checkbox" id="oi-on-${row.i}" ${row.include ? 'checked' : ''}> Save
        </label>
        ${orderMatchBadge(row)}
      </div>
      <label>Customer</label>
      ${customerPicker(pickerId, row.customerId)}
      <div class="order-review-grid">
        <div><label>Date</label><input id="oi-date-${row.i}" class="field" type="date" value="${escAttr(row.date)}"></div>
        <div><label>Order number</label><input id="oi-num-${row.i}" class="field" inputmode="numeric" value="${escAttr(row.order_number)}"></div>
        <div><label>Amount</label><input id="oi-amt-${row.i}" class="field" inputmode="decimal" placeholder="$" value="${escAttr(row.amount)}"></div>
        <div><label>PV</label><input id="oi-pv-${row.i}" class="field" inputmode="decimal" placeholder="VCS PV" value="${escAttr(row.pv)}"></div>
      </div>
    </div>`;
  }).join('') : (orderImport.error ? '' : '<div class="empty">No customer receipts found in that photo.</div>');
  return `
    <h2 style="font-size:1.2rem;margin-bottom:8px;">Review orders</h2>
    <p style="color:var(--dim);font-size:.9rem;line-height:1.45;">Nothing is saved until you confirm. Uncheck rows you do not want. Match each order to someone in your circle.</p>
    ${orderImport.preview ? '<img class="order-thumb" alt="Uploaded screenshot" src="' + orderImport.preview + '">' : ''}
    ${orderImport.creditNote ? '<p style="color:var(--dim);font-size:.85rem;margin-bottom:12px;">' + esc(orderImport.creditNote) + '</p>' : ''}
    ${orderImport.error ? '<p style="color:#b42318;font-size:.9rem;margin-bottom:12px;">' + esc(orderImport.error) + '</p>' : ''}
    ${cards}
    <div class="upload-row-actions">
      <button type="button" class="btn" ${rows.length ? '' : 'disabled style="opacity:.45;"'} data-act="saveReviewedOrders">Save selected</button>
      <button type="button" class="btn ghost" data-act="resetOrderImport">Choose another</button>
    </div>`;
}
function syncOrderReviewFromForm() {
  if (!orderImport || orderImport.phase !== 'review' || !orderImport.rows.length) return;
  if (!document.getElementById('oi-date-' + orderImport.rows[0].i)) return;
  const collected = collectReviewedOrders();
  orderImport.rows = orderImport.rows.map((row, i) => {
    const c = collected[i];
    if (!c) return row;
    const person = customerById(c.customerId);
    const status = row.status === 'duplicate' ? 'duplicate' : (person ? 'matched' : row.status);
    return {
      ...row,
      include: c.include,
      customerId: c.customerId,
      date: c.date,
      order_number: c.order_number,
      amount: c.amount == null || Number.isNaN(c.amount) ? '' : c.amount,
      pv: c.pv == null || Number.isNaN(c.pv) ? '' : c.pv,
      status
    };
  });
}
function collectReviewedOrders() {
  return ((orderImport && orderImport.rows) || []).map(row => {
    const on = document.getElementById('oi-on-' + row.i);
    const date = document.getElementById('oi-date-' + row.i);
    const num = document.getElementById('oi-num-' + row.i);
    const amt = document.getElementById('oi-amt-' + row.i);
    const pv = document.getElementById('oi-pv-' + row.i);
    const person = pickedCustomer('oi-cust-' + row.i);
    const amountRaw = amt ? amt.value.trim() : '';
    const pvRaw = pv ? pv.value.trim() : '';
    return {
      include: !!(on && on.checked),
      customerId: person ? person.id : '',
      date: date ? date.value : row.date,
      order_number: num ? String(num.value || '').replace(/\D/g, '') : row.order_number,
      amount: amountRaw === '' ? null : Number(amountRaw.replace(/[^0-9.-]/g, '')),
      pv: pvRaw === '' ? null : Number(pvRaw.replace(/[^0-9.-]/g, ''))
    };
  });
}
async function applyImportedPurchase(person, activityDate) {
  const d = activityDate || today();
  if (!person.last_contact || d >= person.last_contact) {
    await updateRow('customers', person.id, { last_contact: d });
    person.last_contact = d;
  }
  if (customerTypeOf(person) !== 'customer') {
    await updateRow('customers', person.id, { customer_type: 'customer' });
    person.customer_type = 'customer';
  }
  if (hasColumn('customers', 'protocol_anchor') && (person.outreach_protocol || 'none') === 'first_time_order' && (!person.protocol_anchor || d < person.protocol_anchor)) {
    await updateRow('customers', person.id, { protocol_anchor: d });
    person.protocol_anchor = d;
  }
}
async function saveReviewedOrders() {
  const picked = collectReviewedOrders().filter(r => r.include);
  if (!picked.length) { alert('Select at least one order to save.'); return; }
  const missing = picked.filter(r => !r.customerId);
  if (missing.length) { alert('Choose a customer for every selected order.'); return; }
  const badDate = picked.filter(r => !r.date);
  if (badDate.length) { alert('Each selected order needs a date.'); return; }
  const seen = existingOrderNumbers();
  let saved = 0, skipped = 0, failed = 0;
  for (const row of picked) {
    if (row.order_number && seen.has(row.order_number)) { skipped++; continue; }
    const person = customerById(row.customerId);
    if (!person) { failed++; continue; }
    const payload = {
      user_id: currentUser.id,
      customer_id: person.id,
      date: row.date,
      type: 'Purchase',
      notes: '',
      order_number: row.order_number || null,
      amount: row.amount == null || Number.isNaN(row.amount) ? null : row.amount,
      pv: row.pv == null || Number.isNaN(row.pv) ? null : row.pv
    };
    const { data, error } = await insertRow('activities', payload);
    if (error) {
      const miss = schemaCacheMiss(error.message);
      if (miss) {
        failed++;
        if (failed === 1) alert(error.message + (sqlHintForColumn(miss.table, miss.column) ? '\n\n' + sqlHintForColumn(miss.table, miss.column) : ''));
        continue;
      }
      if (/duplicate|unique|activities_/i.test(error.message || '')) { skipped++; continue; }
      failed++;
      if (failed === 1) alert(error.message);
      continue;
    }
    activities.unshift(data);
    if (row.order_number) seen.add(row.order_number);
    await applyImportedPurchase(person, row.date);
    saved++;
  }
  await reconcileProtocolReminders();
  const bits = ['Saved ' + saved + ' order' + (saved === 1 ? '' : 's') + '.'];
  if (skipped) bits.push('Skipped ' + skipped + ' already imported.');
  if (failed) bits.push(failed + ' could not be saved.');
  orderImport = null;
  uploadNotice = bits.join(' ');
  renderUploads();
  if (currentView === 'home') renderHome();
  await addMessage(uploadNotice);
}
let orderReadBusy = false;
async function handleOrderPhoto(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || orderReadBusy) return;
  orderReadBusy = true;
  orderImport = { phase: 'reading', preview: '', error: '', rows: [] };
  renderUploads();
  try {
    const image = await compressOrderPhoto(file);
    orderImport.preview = image;
    renderUploads();
    const result = await extractOrdersFromPhoto(image);
    const orders = result.orders || [];
    const failedRead = !orders.length && result.code && result.code !== 'ok' && result.code !== 'empty';
    orderImport = {
      phase: 'review',
      preview: image,
      error: failedRead ? formatExtractError(result, 'Grok replied but we could not read the order list. Try the screenshot again.') : '',
      creditNote: result.credit_used ? photoCreditNote(result.photo_uploads, result.photo_limit) : '',
      rows: buildOrderReviewRows(orders)
    };
    if (result.credit_used) await noteGrokCreditUsed('photo', result.photo_uploads, result.photo_limit);
  } catch (err) {
    orderImport = {
      phase: 'review',
      preview: orderImport.preview || '',
      error: err.message || 'Could not reach the order reader. Try again in a moment.',
      rows: []
    };
  } finally {
    orderReadBusy = false;
  }
  renderUploads();
}
function renderUploads() {
  syncOrderReviewFromForm();
  const view = document.getElementById('uploads-view');
  if (orderImport && orderImport.phase === 'reading') {
    view.innerHTML = `
      <h2 style="font-size:1.2rem;margin-bottom:8px;">Reading screenshot</h2>
      <p style="color:var(--dim);font-size:.9rem;line-height:1.45;">Looking for customer receipts — name, order number, date, amount, and VCS PV.</p>
      ${orderImport.preview ? '<img class="order-thumb" alt="Uploaded screenshot" src="' + orderImport.preview + '">' : ''}
      <div class="empty" style="padding:24px 12px;">This can take a few seconds.</div>`;
    return;
  }
  if (orderImport && orderImport.phase === 'review') {
    view.innerHTML = renderOrderReview();
    return;
  }
  view.innerHTML = `
    <h2 style="font-size:1.2rem;margin-bottom:8px;">Uploads</h2>
    ${uploadNotice ? '<p class="order-match ok" style="display:block;margin:0 0 12px;padding:10px 12px;">' + esc(uploadNotice) + '</p>' : ''}
    <p style="color:var(--dim);font-size:.9rem;line-height:1.45;margin-bottom:20px;">CustomerCircle does not connect to Amway. Upload a screenshot of My Customers → Customer Lists &amp; Orders to log purchases.</p>
    <div class="attention-card upload-placeholder">
      <strong>Customer list export</strong>
      <p style="color:var(--dim);font-size:.85rem;margin-top:6px;">CSV or spreadsheet from My Office → Customers</p>
      <span class="badge" style="margin-left:0;margin-top:8px;">Coming soon</span>
    </div>
    <div class="attention-card upload-live">
      <strong>Order screenshots</strong>
      <p style="color:var(--dim);font-size:.85rem;margin-top:6px;margin-bottom:10px;">Photo of account.amway.com Customer Lists &amp; Orders. We read name, receipt number, date, amount, and VCS PV. You review before anything is saved.</p>
      <button type="button" class="btn" style="margin-top:0;" data-act="pickOrderPhoto">Upload screenshot</button>
      <input type="file" id="order-photo-input" accept="image/*" style="display:none" data-change="handleOrderPhoto">
    </div>
    <p style="color:var(--dim);font-size:.8rem;margin-top:16px;">For contacts today, use Import on the Customers tab (CSV or vCard).</p>`;
}
async function loadSharesReceived() {
  if (MOCK_PREVIEW) {
    const res = await sb.rpc('list_shares_received');
    sharesReceived = res.data || [];
    return;
  }
  const { data, error } = await sb.rpc('list_shares_received');
  if (error) {
    sharesReceived = [];
    return;
  }
  sharesReceived = data || [];
}
async function loadSharedPeopleSections() {
  await loadSharesReceived();
  const next = [];
  for (const row of sharesReceived) {
    const { data, error } = await sb.rpc('get_shared_circle', { p_owner_id: row.owner_id });
    if (error || !data) continue;
    next.push({
      ownerId: row.owner_id,
      ownerLabel: row.owner_label || 'IBO',
      permission: (data.permission || row.permission) === 'log' ? 'log' : 'view',
      customers: data.customers || [],
      activities: data.activities || []
    });
  }
  sharedCircles = next;
}
function sharedCircleByOwner(ownerId) {
  return sharedCircles.find(c => String(c.ownerId) === String(ownerId)) || null;
}
function openSharedPersonFromList(ownerId, customerId) {
  const circle = sharedCircleByOwner(ownerId);
  if (!circle) return;
  sharedSession = {
    ownerId: circle.ownerId,
    ownerLabel: circle.ownerLabel,
    permission: circle.permission,
    customers: circle.customers,
    activities: circle.activities,
    fromPeopleList: true
  };
  openSharedCustomerCard(customerId);
}

function sharedLastLine(customerId) {
  if (!sharedSession) return '—';
  const acts = sharedSession.activities.filter(a => a.customer_id === customerId && a.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (acts.length) return formatDate(acts[0].date) + ' · ' + acts[0].type;
  const c = sharedSession.customers.find(x => x.id === customerId);
  if (c && c.last_contact) return formatDate(c.last_contact) + ' · last contact';
  return 'No activity yet';
}

function bindSharedClicks(root) {
  if (!root) return;
  root.querySelectorAll('[data-shared-owner]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-shared-owner');
      const row = sharesReceived.find(s => String(s.owner_id) === id);
      openSharedCircle(id, row && row.owner_label);
    });
  });
  root.querySelectorAll('[data-shared-customer]').forEach(el => {
    el.addEventListener('click', () => openSharedCustomerCard(el.getAttribute('data-shared-customer')));
  });
}
function showSharedHtml(html) {
  openModal(html);
  const root = isWide() ? document.getElementById('customer-pane-body') : document.getElementById('modal-content');
  bindSharedClicks(root);
}
function renderSharedCircleListHtml() {
  const label = esc(sharedSession.ownerLabel);
  const canLog = sharedSession.permission === 'log';
  const list = sharedSession.customers.length ? sharedSession.customers.map(c =>
    `<div class="attention-card" data-shared-customer="${esc(c.id)}"><strong>${esc(c.name)}</strong>
    <p style="color:var(--dim);font-size:.85rem;margin-top:4px;">Last · ${esc(sharedLastLine(c.id))}</p></div>`
  ).join('') : '<div class="empty">No customers in this circle.</div>';
  return `<button class="modal-close" data-act="closeSharedView">×</button>
    <div class="heard-label">Shared · ${label}</div>
    <h2 style="font-size:1.2rem;margin:8px 0;">${label}&apos;s circle</h2>
    <p style="color:var(--dim);font-size:.82rem;margin-bottom:12px;">${canLog ? 'You can log activity. You cannot edit or delete these people.' : 'View only. You cannot edit, log activity, or complete reminders.'}</p>
    ${list}`;
}

function openSharedCircleFromSession() {
  if (!sharedSession) return;
  showSharedHtml(renderSharedCircleListHtml());
}

async function openSharedCircle(ownerId, ownerLabel) {
  const label = ownerLabel || 'Shared circle';
  const { data, error } = await sb.rpc('get_shared_circle', { p_owner_id: ownerId });
  if (error || !data) {
    alert((error && error.message) || 'Could not load shared circle.');
    return;
  }
  sharedSession = {
    ownerId,
    ownerLabel: label,
    permission: data.permission === 'log' ? 'log' : 'view',
    customers: data.customers || [],
    activities: data.activities || [],
    fromPeopleList: false
  };
  showSharedHtml(renderSharedCircleListHtml());
}

function openSharedCustomerCard(customerId) {
  if (!sharedSession) return;
  const c = sharedSession.customers.find(x => x.id === customerId);
  if (!c) return;
  const canLog = sharedSession.permission === 'log';
  const acts = sharedSession.activities.filter(a => a.customer_id === customerId).slice(0, 10);
  const tel = safeTelHref(c.phone);
  const sms = safeSmsHref(c.phone);
  const phone = tel ? `<a href="${esc(tel)}">Call</a> · <a href="${esc(sms)}">Text</a>` : '';
  const rows = acts.length ? acts.map(a =>
    `<div class="history-head" style="padding:10px 0;border-bottom:1px solid var(--border);font-size:.86rem;grid-template-columns:78px 78px 1fr;">
      <span>${esc(formatDate(a.date))}</span><span>${esc(a.type)}</span><span>${esc(purchaseLine(a))}</span></div>`
  ).join('') : '<div style="color:var(--dim);padding:16px 0;">No activity yet</div>';
  const back = sharedSession.fromPeopleList
    ? ''
    : `<button class="btn ghost" style="width:auto;padding:8px 12px;margin-top:0;" data-act="openSharedCircleFromSession">Back</button>`;
  const logBlock = canLog
    ? `<button type="button" class="btn" data-shared-log="${esc(c.id)}">Log activity</button>
       <p style="color:var(--dim);font-size:.75rem;margin-top:8px;">You can log activity. You cannot edit or delete this person.</p>`
    : `<p style="color:var(--dim);font-size:.75rem;margin-top:12px;">View only. You cannot edit, log activity, or complete reminders for this person.</p>`;
  showSharedHtml(`<button class="modal-close" data-act="closeSharedView">×</button>
    ${back}
    <div class="heard-label">Shared · ${esc(sharedSession.ownerLabel)}</div>
    <h2 style="font-size:1.3rem;">${esc(c.name)}</h2>
    <p style="color:var(--dim);font-size:.85rem;margin:6px 0 8px;">This person is shared by ${esc(sharedSession.ownerLabel)}.</p>
    <div style="color:var(--dim);font-size:.85rem;margin:6px 0 12px;">Preferred: ${esc(c.preferred || '—')} · Met: ${esc(c.how_met || '—')}${c.amway_id ? ' · Amway ' + esc(c.amway_id) : ''}</div>
    <div style="margin-bottom:10px;">${phone}</div>
    ${logBlock}
    <div class="history-head"><span>Date</span><span>Activity</span><span>Notes</span></div>
    ${rows}`);
  const root = isWide() ? document.getElementById('customer-pane-body') : document.getElementById('modal-content');
  const logBtn = root && root.querySelector('[data-shared-log]');
  if (logBtn) logBtn.addEventListener('click', () => startSharedActivityLog(logBtn.getAttribute('data-shared-log')));
}
function startSharedActivityLog(customerId) {
  if (!sharedSession || sharedSession.permission !== 'log') return;
  const c = sharedSession.customers.find(x => x.id === customerId);
  if (!c) return;
  const types = ['Call', 'Text', 'Email', 'Meeting', 'Follow-up', 'Note'];
  showSharedHtml(`<button class="modal-close" data-act="closeSharedView">×</button>
    <div class="heard-label">Shared · ${esc(sharedSession.ownerLabel)}</div>
    <h3 style="margin-bottom:12px;">Log activity for ${esc(c.name)}</h3>
    <label>Activity</label>
    <select id="shared-log-type" class="field">${types.map(t => `<option>${esc(t)}</option>`).join('')}</select>
    <label>Note</label>
    <textarea id="shared-log-note" class="field" rows="3" placeholder="Optional note"></textarea>
    <button type="button" class="btn" id="shared-log-save">Save activity</button>
    <button type="button" class="btn ghost" id="shared-log-back">Back</button>`);
  const root = isWide() ? document.getElementById('customer-pane-body') : document.getElementById('modal-content');
  const saveBtn = root && root.querySelector('#shared-log-save');
  const backBtn = root && root.querySelector('#shared-log-back');
  if (saveBtn) saveBtn.addEventListener('click', () => saveSharedActivityLog(customerId));
  if (backBtn) backBtn.addEventListener('click', () => openSharedCustomerCard(customerId));
}
async function saveSharedActivityLog(customerId) {
  if (!sharedSession || sharedSession.permission !== 'log') return;
  const c = sharedSession.customers.find(x => x.id === customerId);
  if (!c) return;
  const typeEl = document.getElementById('shared-log-type');
  const noteEl = document.getElementById('shared-log-note');
  const type = typeEl ? typeEl.value : 'Note';
  const notes = noteEl ? noteEl.value.trim() : '';
  if (MOCK_PREVIEW) {
    const share = previewShares.find(s => String(s.owner_id) === String(sharedSession.ownerId));
    if (!share || share.permission !== 'log') {
      alert('This share is view only.');
      return;
    }
    const row = { id: 'sha-' + Date.now(), customer_id: customerId, date: today(), type, notes };
    share.activities = [row].concat(share.activities || []);
    const person = (share.customers || []).find(x => x.id === customerId);
    if (person) person.last_contact = today();
    await loadSharedPeopleSections();
    const circle = sharedCircleByOwner(sharedSession.ownerId);
    if (circle) {
      sharedSession.customers = circle.customers;
      sharedSession.activities = circle.activities;
    }
    openSharedCustomerCard(customerId);
    if (currentView === 'customers') renderCustomers();
    return;
  }
  const { data, error } = await insertRow('activities', {
    user_id: sharedSession.ownerId,
    customer_id: customerId,
    date: today(),
    type,
    notes
  });
  if (error) {
    alert(error.message || 'Could not log activity.');
    return;
  }
  if (data) sharedSession.activities.unshift(data);
  c.last_contact = today();
  openSharedCustomerCard(customerId);
  if (currentView === 'customers') renderCustomers();
}
function selectedSharePermission(groupName) {
  const checked = document.querySelector('input[name="' + groupName + '"]:checked');
  return checked && checked.value === 'log' ? 'log' : 'view';
}
function sharePermissionFieldsHtml(groupName) {
  const name = groupName || 'share-permission';
  return `<div class="share-perm">
    <label><input type="radio" name="${esc(name)}" value="view" checked> View only</label>
    <label><input type="radio" name="${esc(name)}" value="log"> Allow logging activity</label>
  </div>`;
}
function openSharePermissionModal(lookup) {
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <h3 style="margin-bottom:8px;">Share your circle</h3>
    <p style="color:var(--dim);font-size:.9rem;">Share with ${esc(lookup)}. View only is the default.</p>
    ${sharePermissionFieldsHtml('share-permission-modal')}
    <button type="button" class="btn" id="share-confirm-btn">Share</button>`);
  const root = isWide() ? document.getElementById('customer-pane-body') : document.getElementById('modal-content');
  const btn = root && root.querySelector('#share-confirm-btn');
  if (btn) btn.addEventListener('click', () => confirmShareCircle(lookup, selectedSharePermission('share-permission-modal')));
}
async function confirmShareCircle(lookup, permission) {
  const perm = permission === 'log' ? 'log' : 'view';
  const { data, error } = await sb.rpc('create_share', { p_lookup: lookup, p_permission: perm });
  if (error) {
    await addMessage('Sharing is not ready yet. Apply the security SQL in Supabase, then try again.');
    return;
  }
  if (!data || !data.ok) {
    await addMessage('No account found for that email or IBO number.');
    return;
  }
  closeModal();
  await addMessage('Shared your customer circle with ' + esc(lookup) + ' (' + (perm === 'log' ? 'allow logging' : 'view only') + ').', 'bot', true);
}

async function renderMore() {
  await loadSharesReceived();
  const sharedBlock = sharesReceived.length
    ? sharesReceived.map(s => {
        const sharedLabel = s.shared_at ? formatDate(String(s.shared_at).slice(0, 10)) : '—';
        return `<div class="attention-card" data-shared-owner="${esc(s.owner_id)}">
        <strong>${esc(s.owner_label || 'IBO')}</strong>
        <p style="color:var(--dim);font-size:.85rem;margin-top:4px;">${Number(s.customer_count) || 0} customer${Number(s.customer_count) === 1 ? '' : 's'} · ${esc(sharePermissionLabel(s.permission))} · shared ${esc(sharedLabel)}</p>
      </div>`;
      }).join('')
    : '<div class="empty" style="padding:24px 16px;">No one has shared a circle with you yet.</div>';
  const moreRoot = document.getElementById('more-view');
  moreRoot.innerHTML = `
    <h3 style="margin-bottom:8px;">Your IBO number</h3>
    <p style="color:var(--dim);font-size:.9rem;">Save this so another IBO can share with you by number.</p>
    <input id="my-ibo" class="field" placeholder="Your IBO number" value="${esc(myIbo)}">
    <button class="btn" data-act="saveMyIbo">Save IBO number</button>
    <h3 style="margin:28px 0 8px;">Share your circle</h3>
    <p style="color:var(--dim);font-size:.9rem;">Share by their email or their IBO number. Nothing is sent to Amway. View only is the default.</p>
    <input id="share-lookup" class="field" placeholder="Email or IBO number">
    ${sharePermissionFieldsHtml('share-permission-more')}
    <button class="btn" data-act="shareFromForm">Share</button>
    <h3 style="margin:28px 0 8px;">Shared with me</h3>
    <p style="color:var(--dim);font-size:.9rem;">Shared people also appear on the People tab, in a section for each person who shared with you.</p>
    ${sharedBlock}
    <h3 style="margin:28px 0 8px;">Feedback</h3>
    <p style="color:var(--dim);font-size:.9rem;">Tell me what broke. A screenshot of this screen is attached when the browser allows it.</p>
    <textarea id="feedback-text" class="field" rows="4" placeholder="What happened?"></textarea>
    <button class="btn" data-act="sendFeedback">Send feedback</button>
    <button class="btn ghost" data-act="signOut">Sign out</button>`;
  bindSharedClicks(moreRoot);
}
async function saveMyIbo() {
  const amway_id = document.getElementById('my-ibo').value.trim();
  const { error } = await sb.from('profiles').update({ amway_id: amway_id || null }).eq('id', currentUser.id);
  if (error) {
    const taken = error.code === '23505' || /duplicate|unique/i.test(error.message || '');
    alert(taken ? 'That IBO number is already saved on another account.' : error.message);
    return;
  }
  myIbo = amway_id;
  alert('IBO number saved.');
}
async function shareFromForm() {
  const lookup = document.getElementById('share-lookup').value.trim();
  if (!lookup) { alert('Enter an email or IBO number.'); return; }
  if (!currentUser) { alert('Sign in first.'); return; }
  const permission = selectedSharePermission('share-permission-more');
  await confirmShareCircle(lookup, permission);
}
async function sendFeedback() {
  const message = document.getElementById('feedback-text').value.trim();
  if (!message) return;
  let screenshot_url = null;
  try {
    if (window.html2canvas) {
      const canvas = await html2canvas(document.body, { scale: 0.5, useCORS: true });
      screenshot_url = canvas.toDataURL('image/jpeg', 0.6);
      if (screenshot_url.length > 500000) screenshot_url = null;
    }
  } catch (e) { screenshot_url = null; }
  const { error } = await sb.from('feedback').insert({ user_id: currentUser.id, message, screenshot_url });
  openChatSheet(true);
  await addMessage(error ? 'Feedback failed: ' + error.message : 'Feedback saved. Thank you.');
}

function customerContactLine(c) {
  const bits = [];
  const tel = safeTelHref(c.phone);
  const sms = safeSmsHref(c.phone);
  const mail = safeMailHref(c.email);
  if (tel) bits.push('<a href="' + esc(tel) + '">Call</a> · <a href="' + esc(sms) + '">Text</a>');
  if (mail) bits.push('<a href="' + esc(mail) + '">' + esc(c.email) + '</a>');
  else if (c.email) bits.push(esc(c.email));
  return bits.length ? bits.join(' · ') : '<span style="color:var(--dim);">No phone or email</span>';
}
function customerDetailHeader(c) {
  const notes = c.notes ? '<p style="color:var(--dim);font-size:.85rem;margin:8px 0 12px;">' + esc(c.notes) + '</p>' : '';
  const proto = (c.outreach_protocol || 'none') !== 'none'
    ? '<div style="margin:4px 0 8px;"><span class="protocol-badge">' + esc(outreachProtocolLabel(c)) + ' outreach</span></div>' : '';
  const memberLine = c.amway_member
    ? '<div style="margin:4px 0 8px;"><span class="protocol-badge">Amway member</span>' + (c.amway_membership_start ? ' · since ' + esc(formatDate(c.amway_membership_start)) : '') + '</div>'
    : '';
  return `<h2 style="font-size:1.3rem;">${esc(c.name)}</h2>
    <div style="margin:4px 0 6px;"><span class="badge">${esc(customerTypeLabel(c))}</span></div>
    ${proto}
    ${memberLine}
    <div style="color:var(--dim);font-size:.85rem;margin:6px 0 8px;">Preferred: ${esc(c.preferred || '—')} · Met: ${esc(c.how_met || '—')}${c.amway_id ? ' · Amway ID ' + esc(c.amway_id) : ''}</div>
    <div style="margin-bottom:12px;">${customerContactLine(c)}</div>
    ${notes}
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      <button class="btn ghost" style="width:auto;padding:8px 12px;margin:0;" data-act="editCustomer" data-id="${c.id}">Edit customer</button>
    </div>`;
}
function preferredOptions(current) {
  const types = ['Call', 'Text', 'Email', 'App'];
  if (current && !types.includes(current)) types.unshift(current);
  return types.map(t => `<option${t === current ? ' selected' : ''}>${esc(t)}</option>`).join('');
}
function outreachProtocolOptions(current) {
  return ['none', 'monthly', 'quarterly', 'first_time_order'].map(p => {
    const sel = (current || 'none') === p ? ' selected' : '';
    return `<option value="${p}"${sel}>${esc(OUTREACH_LABELS[p])}</option>`;
  }).join('');
}
function customerTypeOptions(current) {
  return ['prospect', 'customer'].map(v => {
    const label = v === 'customer' ? 'Customer' : 'Prospect';
    const sel = customerTypeOf({ customer_type: current || 'prospect' }) === v ? ' selected' : '';
    return `<option value="${v}"${sel}>${label}</option>`;
  }).join('');
}
function toggleAmwayMemberFields() {
  const on = document.getElementById('edit-cust-amway-member') && document.getElementById('edit-cust-amway-member').checked;
  ['edit-cust-membership-start-wrap', 'edit-cust-membership-start'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = on ? 'block' : 'none';
  });
}
function editCustomer(id) {
  const c = customerById(id);
  if (!c) return;
  const anchor = c.protocol_anchor || protocolOrderAnchor(c) || '';
  const proto = c.outreach_protocol || 'none';
  const member = !!c.amway_member;
  const memberStart = c.amway_membership_start || '';
  const canProtocol = hasColumn('customers', 'outreach_protocol');
  const anchorBlock = canProtocol ? `<label id="edit-cust-anchor-wrap" style="display:${proto === 'first_time_order' ? 'block' : 'none'};">Order date (first purchase)</label>
    <input id="edit-cust-protocol-anchor" class="field" type="date" value="${escAttr(anchor)}" style="display:${proto === 'first_time_order' ? 'block' : 'none'};" data-change="toggleProtocolAnchorField">` : '<input id="edit-cust-protocol-anchor" type="hidden" value="">';
  const protocolBlock = canProtocol ? `<label>Outreach protocol</label>
    <select id="edit-cust-protocol" class="field" data-change="toggleProtocolAnchorField">${outreachProtocolOptions(proto)}</select>
  <p style="color:var(--dim);font-size:.78rem;margin-top:4px;">Monthly: reminder at 25 days since last note. Quarterly: 80 days. First order: day 7 and 30 check-ins.</p>
    ${anchorBlock}` : `<input id="edit-cust-protocol" type="hidden" value="none">
    ${anchorBlock}
    <p style="color:var(--dim);font-size:.78rem;margin-top:8px;">Outreach protocols need a one-time SQL update (${esc(OUTREACH_SQL_HINT)})</p>`;
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <h3>Edit customer</h3>
    <label>Customer type</label><select id="edit-cust-type" class="field">${customerTypeOptions(c.customer_type)}</select>
    <label>Name</label><input id="edit-cust-name" class="field" value="${escAttr(c.name)}">
    <label>How you met</label><input id="edit-cust-how-met" class="field" value="${escAttr(c.how_met || '')}">
    <label>Phone</label><input id="edit-cust-phone" class="field" type="tel" value="${escAttr(c.phone || '')}">
    <label>Email</label><input id="edit-cust-email" class="field" type="email" value="${escAttr(c.email || '')}">
    <label>Preferred contact</label><select id="edit-cust-preferred" class="field">${preferredOptions(c.preferred || 'Text')}</select>
    <label>Amway customer ID</label><input id="edit-cust-amway" class="field" value="${escAttr(c.amway_id || '')}">
    <label style="display:flex;align-items:center;gap:8px;margin-top:12px;"><input type="checkbox" id="edit-cust-amway-member" ${member ? 'checked' : ''} data-change="toggleAmwayMemberFields"> Amway member</label>
    <p style="color:var(--dim);font-size:.78rem;margin-top:4px;">Confirm membership monthly in notifications—we can’t sync Amway automatically.</p>
    <label id="edit-cust-membership-start-wrap" style="display:${member ? 'block' : 'none'};">Current membership start date</label>
    <input id="edit-cust-membership-start" class="field" type="date" value="${escAttr(memberStart)}" style="display:${member ? 'block' : 'none'};">
    <label>Notes</label><textarea id="edit-cust-notes" class="field" rows="3">${esc(c.notes || '')}</textarea>
    ${protocolBlock}
    <button class="btn" data-act="reviewCustomerEdit" data-id="${c.id}">Save</button>
    <button class="btn ghost" style="color:#b42318;border-color:#b42318;" data-act="reviewCustomerDelete" data-id="${c.id}">Delete customer</button>
    <button class="btn ghost" data-act="openCard" data-id="${c.id}">Back</button>`);
}
function toggleProtocolAnchorField() {
  const protoEl = document.getElementById('edit-cust-protocol');
  const proto = protoEl ? protoEl.value : 'none';
  const show = proto === 'first_time_order';
  const wrap = document.getElementById('edit-cust-anchor-wrap');
  const input = document.getElementById('edit-cust-protocol-anchor');
  if (wrap) wrap.style.display = show ? 'block' : 'none';
  if (input && input.type !== 'hidden') input.style.display = show ? 'block' : 'none';
}
function readCustomerEditForm() {
  const proto = document.getElementById('edit-cust-protocol').value;
  let anchor = document.getElementById('edit-cust-protocol-anchor').value || null;
  if (proto !== 'first_time_order') anchor = null;
  const amwayMember = document.getElementById('edit-cust-amway-member').checked;
  let membershipStart = document.getElementById('edit-cust-membership-start').value || null;
  if (!amwayMember) membershipStart = null;
  else if (!membershipStart) membershipStart = today();
  return {
    customer_type: document.getElementById('edit-cust-type').value === 'customer' ? 'customer' : 'prospect',
    amway_member: amwayMember,
    amway_membership_start: membershipStart,
    name: document.getElementById('edit-cust-name').value.trim(),
    how_met: document.getElementById('edit-cust-how-met').value.trim(),
    phone: document.getElementById('edit-cust-phone').value.trim(),
    email: document.getElementById('edit-cust-email').value.trim(),
    preferred: document.getElementById('edit-cust-preferred').value,
    amway_id: document.getElementById('edit-cust-amway').value.trim(),
    notes: document.getElementById('edit-cust-notes').value.trim(),
    outreach_protocol: proto,
    protocol_anchor: anchor
  };
}
function reviewCustomerEdit(id) {
  const draft = readCustomerEditForm();
  if (!draft.name) { alert('Name is required.'); return; }
  window._customerDraft = { id, ...draft };
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <div class="heard-label">I heard this</div>
    <div>Update <strong>${esc(draft.name)}</strong><br>
    Type: ${esc(draft.customer_type === 'customer' ? 'Customer' : 'Prospect')}<br>
    Amway member: ${draft.amway_member ? 'Yes' + (draft.amway_membership_start ? ' · since ' + esc(formatDate(draft.amway_membership_start)) : '') : 'No'}<br>
    Met: ${esc(draft.how_met || '—')}<br>
    Phone: ${esc(draft.phone || '—')}<br>
    Email: ${esc(draft.email || '—')}<br>
    Preferred: ${esc(draft.preferred)}<br>
  Amway ID: ${esc(draft.amway_id || '—')}<br>
    Notes: ${esc(draft.notes || '—')}${hasColumn('customers', 'outreach_protocol') ? '<br>Outreach: ' + esc(OUTREACH_LABELS[draft.outreach_protocol] || 'None') + (draft.protocol_anchor ? '<br>Order date: ' + esc(formatDate(draft.protocol_anchor)) : '') : ''}</div>
    <button class="btn" data-act="saveCustomerEdit">Confirm</button>
    <button class="btn ghost" data-act="editCustomer" data-id="${id}">Back</button>`);
}
async function saveCustomerEdit() {
  const draft = window._customerDraft;
  if (!draft) return;
  const prev = customerById(draft.id);
  const patch = {
    customer_type: draft.customer_type,
    amway_member: draft.amway_member,
    amway_membership_start: draft.amway_membership_start,
    name: draft.name,
    how_met: draft.how_met,
    phone: draft.phone,
    email: draft.email,
    preferred: draft.preferred,
    amway_id: draft.amway_id,
    notes: draft.notes,
    outreach_protocol: draft.outreach_protocol || 'none',
    protocol_anchor: draft.protocol_anchor || null
  };
  if (draft.amway_member && (!prev || !prev.amway_member || prev.amway_membership_start !== draft.amway_membership_start)) {
    patch.amway_membership_confirmed_at = today();
    patch.amway_membership_snooze_until = null;
  }
  if (!draft.amway_member) {
    patch.amway_membership_snooze_until = null;
  }
  const { error, payload } = await updateRow('customers', draft.id, patch);
  if (error) {
    const miss = schemaCacheMiss(error.message);
    const hint = miss ? sqlHintForColumn(miss.table, miss.column) : '';
    alert(error.message + (hint ? '\n\n' + hint : ''));
    return;
  }
  const c = customerById(draft.id);
  if (c) Object.assign(c, payload);
  window._customerDraft = null;
  if (!hasColumn('customers', 'outreach_protocol') && (draft.outreach_protocol || 'none') !== 'none') {
    alert('Customer saved. Outreach protocol was not stored.\n\n' + OUTREACH_SQL_HINT);
  }
  await reconcileProtocolReminders();
  if (currentView === 'home') renderHome();
  openCard(draft.id);
  if (currentView === 'customers') renderCustomers();
}
function reviewCustomerDelete(id) {
  const c = customerById(id);
  if (!c) return;
  const actN = activities.filter(a => a.customer_id === id).length;
  const remN = reminders.filter(r => r.customer_id === id).length;
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <div class="heard-label">Delete customer?</div>
    <div>Remove <strong>${esc(c.name)}</strong> from your circle?<br>
    This deletes ${actN} activit${actN === 1 ? 'y' : 'ies'} and ${remN} reminder${remN === 1 ? '' : 's'}. This cannot be undone.</div>
    <button class="btn" style="background:#b42318;" data-act="deleteCustomer" data-id="${id}">Confirm delete</button>
    <button class="btn ghost" data-act="editCustomer" data-id="${id}">Back</button>`);
}
async function deleteCustomer(id) {
  const c = customerById(id);
  if (!c) return;
  const { error: e1 } = await sb.from('activities').delete().eq('customer_id', id);
  if (e1) { alert(e1.message); return; }
  const { error: e2 } = await sb.from('reminders').delete().eq('customer_id', id);
  if (e2) { alert(e2.message); return; }
  const { error: e3 } = await sb.from('customers').delete().eq('id', id);
  if (e3) { alert(e3.message); return; }
  activities = activities.filter(a => a.customer_id !== id);
  reminders = reminders.filter(r => r.customer_id !== id);
  customers = customers.filter(x => x.id !== id);
  closeModal();
  if (currentView === 'customers') renderCustomers();
  if (currentView === 'followup') renderFollowUp();
  await addMessage('Removed ' + esc(c.name) + ' from your circle.', 'bot', true);
}
function openCard(id) {
  const c = customerById(id);
  if (!c) return;
  const acts = activities.filter(a => a.customer_id === id).slice(0, 20);
  const rows = acts.length ? acts.map(a => `<button type="button" class="history-row" data-act="editActivity" data-id="${a.id}"><span>${formatDate(a.date)}</span><span>${esc(a.type)}</span><span>${esc(purchaseLine(a))}</span></button>`).join('') : '<div style="color:var(--dim);padding:16px 0;">No activity yet</div>';
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    ${customerDetailHeader(c)}
    <div class="history-head"><span>Date</span><span>Activity</span><span>Notes</span></div>
    ${rows}
    <div style="color:var(--dim);font-size:.75rem;margin-top:8px;">Tap a row to edit or delete it.</div>`);
}
function activityTypes(current) {
  const types = ['Call', 'Text', 'Email', 'Meeting', 'Purchase', 'Sample', 'Follow-up', 'Note'];
  if (current && !types.includes(current)) types.unshift(current);
  return types;
}
function editActivity(id) {
  const a = activities.find(x => x.id === id);
  if (!a) return;
  const options = activityTypes(a.type).map(type => `<option${type === a.type ? ' selected' : ''}>${esc(type)}</option>`).join('');
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <h3>Edit activity</h3>
    <label>Date</label><input id="edit-date" class="field" type="date" value="${a.date || ''}">
    <label>Activity</label><select id="edit-type" class="field">${options}</select>
    <label>Order number</label><input id="edit-order-number" class="field" inputmode="numeric" value="${escAttr(a.order_number || '')}">
    <label>Amount</label><input id="edit-amount" class="field" inputmode="decimal" value="${escAttr(a.amount == null ? '' : a.amount)}">
    <label>PV</label><input id="edit-pv" class="field" inputmode="decimal" value="${escAttr(a.pv == null ? '' : a.pv)}">
    <label>Note</label><textarea id="edit-note" class="field" rows="3">${esc(a.notes || '')}</textarea>
    <button class="btn" data-act="reviewActivityEdit" data-id="${a.id}">Save</button>
    <button class="btn ghost" style="color:#b42318;border-color:#b42318;" data-act="reviewActivityDelete" data-id="${a.id}">Delete</button>
    <button class="btn ghost" data-act="openCard" data-id="${a.customer_id}">Back</button>`);
}
function reviewActivityEdit(id) {
  const a = activities.find(x => x.id === id);
  if (!a) return;
  const date = document.getElementById('edit-date').value || a.date;
  const type = document.getElementById('edit-type').value;
  const notes = document.getElementById('edit-note').value.trim();
  const order_number = (document.getElementById('edit-order-number').value || '').replace(/\D/g, '');
  const amountRaw = (document.getElementById('edit-amount').value || '').trim();
  const pvRaw = (document.getElementById('edit-pv').value || '').trim();
  const amount = amountRaw === '' ? null : Number(amountRaw.replace(/[^0-9.-]/g, ''));
  const pv = pvRaw === '' ? null : Number(pvRaw.replace(/[^0-9.-]/g, ''));
  const person = customerById(a.customer_id);
  window._editDraft = { id, date, type, notes, order_number, amount, pv, customerId: a.customer_id };
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <div class="heard-label">I heard this</div>
    <div>Update <strong>${esc(person ? person.name : 'this customer')}</strong><br>Date: ${formatDate(date)}<br>Activity: ${esc(type)}${order_number ? '<br>Order: ' + esc(order_number) : ''}${amount != null && !Number.isNaN(amount) ? '<br>Amount: $' + amount.toFixed(2) : ''}${pv != null && !Number.isNaN(pv) ? '<br>PV: ' + pv : ''}<br>Note: ${esc(notes || '—')}</div>
    <button class="btn" data-act="saveActivityEdit">Confirm</button>
    <button class="btn ghost" data-act="editActivity" data-id="${id}">Back</button>`);
}
async function saveActivityEdit() {
  const draft = window._editDraft;
  if (!draft) return;
  const patch = {
    date: draft.date,
    type: draft.type,
    notes: draft.notes,
    order_number: draft.order_number || null,
    amount: draft.amount == null || Number.isNaN(draft.amount) ? null : draft.amount,
    pv: draft.pv == null || Number.isNaN(draft.pv) ? null : draft.pv
  };
  const { error, payload } = await updateRow('activities', draft.id, patch);
  if (error) {
    const miss = schemaCacheMiss(error.message);
    const hint = miss ? sqlHintForColumn(miss.table, miss.column) : '';
    alert(error.message + (hint ? '\n\n' + hint : ''));
    return;
  }
  const a = activities.find(x => x.id === draft.id);
  if (a) Object.assign(a, payload);
  await refreshLastContact(draft.customerId);
  const person = customerById(draft.customerId);
  if (person && String(draft.type || '').toLowerCase() === 'purchase') {
    await updateRow('customers', person.id, { customer_type: 'customer' });
    person.customer_type = 'customer';
    if (currentView === 'home') renderHome();
  }
  await reconcileProtocolReminders();
  openCard(draft.customerId);
}
function reviewActivityDelete(id) {
  const a = activities.find(x => x.id === id);
  if (!a) return;
  const person = customerById(a.customer_id);
  openModal(`<button class="modal-close" data-act="closeModal">×</button>
    <div class="heard-label">Delete this?</div>
    <div><strong>${esc(a.type)}</strong> for ${esc(person ? person.name : 'this customer')} on ${formatDate(a.date)}<br>${esc(a.notes || 'No note')}</div>
    <button class="btn" style="background:#b42318;" data-act="deleteActivity" data-id="${id}">Confirm delete</button>
    <button class="btn ghost" data-act="editActivity" data-id="${id}">Back</button>`);
}
async function deleteActivity(id) {
  const a = activities.find(x => x.id === id);
  if (!a) return;
  const { error } = await sb.from('activities').delete().eq('id', id);
  if (error) { alert(error.message); return; }
  activities = activities.filter(x => x.id !== id);
  await refreshLastContact(a.customer_id);
  await reconcileProtocolReminders();
  openCard(a.customer_id);
}
async function refreshLastContact(customerId) {
  const dates = activities.filter(a => a.customer_id === customerId && a.date).map(a => a.date).sort();
  const last = dates.length ? dates[dates.length - 1] : null;
  const c = customerById(customerId);
  if (c) c.last_contact = last;
  await updateRow('customers', customerId, { last_contact: last });
}


function customerImportControlHtml() {
  return `<h3>Import</h3>
    <button class="btn" data-act="pickFile" data-arg="csv">CSV file</button>
    <button class="btn ghost" data-act="pickFile" data-arg="vcf">vCard (.vcf) file</button>
    <input type="file" id="import-file" style="display:none" data-change="handleImport">`;
}
function showImportOptions() {
  openModal(`<button class="modal-close" data-act="closeModal">×</button>` + customerImportControlHtml());
}
function pickFile(type) {
  const input = document.getElementById('import-file');
  input.accept = type === 'vcf' ? '.vcf' : '.csv';
  input.dataset.kind = type;
  input.click();
}
async function handleImport(event) {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  if (!event.target.closest('#tips-workflow')) closeModal();
  if ((event.target.dataset.kind || '') === 'vcf' || file.name.endsWith('.vcf')) await importVcf(text);
  else await importCsv(text);
  event.target.value = '';
}
function findOwnCustomerByName(name) {
  const n = csvPersonName(name).toLowerCase();
  if (!n) return null;
  return customers.find(c => csvPersonName(c.name).toLowerCase() === n) || null;
}
function csvBlank(value) {
  const t = String(value ?? '').replace(/\s+/g, ' ').trim();
  return !t || t === '-' || t === '--';
}
function csvField(value) {
  return csvBlank(value) ? '' : String(value ?? '').replace(/\s+/g, ' ').trim();
}
function csvPersonName(value) {
  return csvField(value);
}
function csvAmwayDisplayName(value) {
  const collapsed = csvPersonName(value);
  if (!collapsed) return '';
  const comma = collapsed.match(/^([^,]+),\s*(.+)$/);
  if (comma) return csvPersonName(comma[2] + ' ' + comma[1]);
  const parts = collapsed.split(' ').filter(Boolean);
  if (parts.length < 2) return collapsed;
  return parts.slice(1).join(' ') + ' ' + parts[0];
}
function parseCsvRecords(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; }
        else inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') { inQuotes = true; continue; }
    if (ch === ',') { row.push(cell); cell = ''; continue; }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = '';
      continue;
    }
    cell += ch;
  }
  if (inQuotes || cell.length || row.length) {
    row.push(cell);
    records.push(row);
  }
  return records;
}
function csvHeaderIndex(headers, test) {
  return headers.findIndex(h => test(h));
}
function isCsvFooterRecord(cells) {
  const joined = cells.join(' ').toUpperCase();
  return joined.includes('CONFIDENTIAL') && joined.includes('AMWAY');
}
function parseCsvCustomers(text) {
  const records = parseCsvRecords(text).filter(cells => cells.some(c => String(c || '').trim()));
  if (records.length < 2) return { empty: true, rows: [], phoneCol: false, emailCol: false, metCol: false, preferCol: false };
  const headers = records[0].map(h => String(h || '').replace(/^"|"$/g, '').trim().toLowerCase());
  const nameIdx = csvHeaderIndex(headers, h => h.includes('name') && !h.includes('number'));
  const phoneIdx = csvHeaderIndex(headers, h => h.includes('phone'));
  const emailIdx = csvHeaderIndex(headers, h => h.includes('email'));
  const metIdx = csvHeaderIndex(headers, h => h.includes('met') && !h.includes('name'));
  const preferIdx = csvHeaderIndex(headers, h => h.includes('prefer') && !h.includes('language'));
  const numberIdx = csvHeaderIndex(headers, h => h.includes('customer number') || h === 'number');
  const amwayName = headers.some(h => h === 'customer name' || h.includes('customer name'));
  const rows = [];
  for (let i = 1; i < records.length; i++) {
    const cells = records[i];
    if (isCsvFooterRecord(cells)) continue;
    if (numberIdx >= 0 && csvBlank(cells[numberIdx])) continue;
    const rawName = (nameIdx >= 0 ? cells[nameIdx] : '') || cells[0] || '';
    const name = amwayName ? csvAmwayDisplayName(rawName) : csvPersonName(rawName);
    if (!name || name.toUpperCase().includes('CONFIDENTIAL')) continue;
    const existing = findOwnCustomerByName(name);
    rows.push({
      i: rows.length,
      name,
      phone: phoneIdx >= 0 ? csvField(cells[phoneIdx]) : '',
      email: emailIdx >= 0 ? csvField(cells[emailIdx]) : '',
      how_met: metIdx >= 0 ? csvField(cells[metIdx]) : '',
      preferred: preferIdx >= 0 ? csvField(cells[preferIdx]) : '',
      existingId: existing ? existing.id : null,
      existing: !!existing,
      action: existing ? 'skip' : 'add'
    });
  }
  return {
    empty: false,
    rows,
    phoneCol: phoneIdx >= 0,
    emailCol: emailIdx >= 0,
    metCol: metIdx >= 0,
    preferCol: preferIdx >= 0,
    amwayFormat: amwayName
  };
}
function closeCsvConfirm() {
  csvImport = null;
  const root = document.getElementById('csv-confirm');
  if (root) root.remove();
}
function csvConfirmVisibleRows() {
  return ((csvImport && csvImport.rows) || []).filter(row => row.action !== 'drop');
}
function paintCsvConfirm() {
  if (!csvImport) { closeCsvConfirm(); return; }
  let root = document.getElementById('csv-confirm');
  if (!root) {
    root = document.createElement('div');
    root.id = 'csv-confirm';
    root.className = 'csv-confirm';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'csv-confirm-title');
    document.body.appendChild(root);
  }
  const rows = csvConfirmVisibleRows();
  const cards = rows.length ? rows.map(row => {
    const phone = row.phone ? esc(row.phone) : 'No phone';
    const email = row.email ? esc(row.email) : 'No email';
    const status = row.existing
      ? '<span class="csv-confirm-status existing">Already in your list</span>'
      : '<span class="csv-confirm-status new">New</span>';
    const controls = row.existing
      ? `<div class="csv-confirm-choice" role="group" aria-label="Skip or update ${escAttr(row.name)}">
          <button type="button" class="btn ghost" data-csv-action="skip" data-csv-row="${row.i}" aria-pressed="${row.action === 'skip' ? 'true' : 'false'}">Skip</button>
          <button type="button" class="btn ghost" data-csv-action="update" data-csv-row="${row.i}" aria-pressed="${row.action === 'update' ? 'true' : 'false'}">Update</button>
        </div>`
      : `<div class="csv-confirm-drop"><button type="button" class="btn ghost" data-csv-action="drop" data-csv-row="${row.i}">Drop</button></div>`;
    return `<article class="csv-confirm-card">
      <strong>${esc(row.name)}</strong>
      <div class="csv-confirm-meta">${phone}</div>
      <div class="csv-confirm-meta">${email}</div>
      ${status}
      ${controls}
    </article>`;
  }).join('') : '<div class="csv-confirm-empty">No customers left to save.</div>';
  root.innerHTML = `<div class="csv-confirm-head">
      <h2 id="csv-confirm-title">Confirm customers</h2>
      <p>Nothing is saved until you confirm. Drop anyone you do not want to add. For someone already in your list, choose skip or update.</p>
    </div>
    <div class="csv-confirm-body">${cards}</div>
    <div class="csv-confirm-actions">
      <button type="button" class="btn" id="csv-confirm-save">Confirm</button>
      <button type="button" class="btn ghost" id="csv-confirm-cancel">Cancel</button>
    </div>`;
  root.querySelectorAll('[data-csv-action]').forEach(btn => {
    btn.onclick = () => setCsvImportAction(Number(btn.getAttribute('data-csv-row')), btn.getAttribute('data-csv-action'));
  });
  root.querySelector('#csv-confirm-save').onclick = () => confirmCsvImport();
  root.querySelector('#csv-confirm-cancel').onclick = () => cancelCsvImport();
  if (!root.hasAttribute('tabindex')) root.tabIndex = -1;
  root.focus({ preventScroll: true });
}
function setCsvImportAction(index, action) {
  if (!csvImport) return;
  const row = csvImport.rows.find(r => r.i === index);
  if (!row) return;
  if (row.existing && (action === 'skip' || action === 'update')) row.action = action;
  if (!row.existing && action === 'drop') row.action = 'drop';
  paintCsvConfirm();
}
async function cancelCsvImport() {
  if (!csvImport && !document.getElementById('csv-confirm')) return;
  closeCsvConfirm();
  const note = 'Import canceled. Nothing was saved.';
  await addMessage(note);
  rememberTipsImport(note);
}
async function confirmCsvImport() {
  if (!csvImport) return;
  const pending = csvImport;
  closeCsvConfirm();
  let added = 0;
  let updated = 0;
  for (const row of pending.rows) {
    if (row.action === 'drop' || row.action === 'skip') continue;
    if (row.existing && row.action === 'update' && row.existingId) {
      const patch = {};
      if (pending.phoneCol) patch.phone = row.phone;
      if (pending.emailCol) patch.email = row.email;
      if (pending.metCol) patch.how_met = row.how_met;
      if (pending.preferCol && row.preferred) patch.preferred = row.preferred;
      if (pending.amwayFormat) patch.customer_type = 'customer';
      if (!Object.keys(patch).length) continue;
      const { error } = await updateRow('customers', row.existingId, patch);
      if (!error) {
        const person = customerById(row.existingId);
        if (person) Object.assign(person, patch);
        updated++;
      }
      continue;
    }
    if (row.existing) continue;
    const { data, error } = await insertRow('customers', newCustomerDefaults({
      user_id: currentUser.id, name: row.name,
      phone: row.phone,
      email: row.email,
      how_met: row.how_met,
      preferred: row.preferred || 'Text',
      customer_type: pending.amwayFormat ? 'customer' : 'prospect'
    }));
    if (!error && data) { customers.push(data); added++; }
  }
  const bits = [];
  if (added) bits.push(`Imported ${added} customer${added === 1 ? '' : 's'}.`);
  if (updated) bits.push(`Updated ${updated} customer${updated === 1 ? '' : 's'}.`);
  const importedNote = bits.length ? bits.join(' ') : 'No customers were saved.';
  await addMessage(importedNote);
  rememberTipsImport(importedNote);
  if (currentView === 'customers') renderCustomers();
}
async function importCsv(text) {
  const parsed = parseCsvCustomers(text);
  if (parsed.empty || !parsed.rows.length) {
    await addMessage('Import file is empty.');
    rememberTipsImport('Import file is empty.');
    return;
  }
  csvImport = parsed;
  paintCsvConfirm();
}
async function importVcf(text) {
  let added = 0;
  text.split('BEGIN:VCARD').forEach(async () => {});
  for (const card of text.split('BEGIN:VCARD')) {
    if (!card.includes('END:VCARD')) continue;
    const fn = card.match(/FN[;:]([^\r\n]+)/i);
    if (!fn) continue;
    let name = fn[1].trim();
    if (findByName(name)) continue;
    const phone = (card.match(/TEL[^:]*:([^\r\n]+)/i) || [])[1] || '';
    const email = (card.match(/EMAIL[^:]*:([^\r\n]+)/i) || [])[1] || '';
    const { data, error } = await insertRow('customers', newCustomerDefaults({
      user_id: currentUser.id, name, phone: phone.trim(), email: email.trim(), preferred: phone ? 'Call' : 'Text'
    }));
    if (!error && data) { customers.push(data); added++; }
  }
  const importedNote = `Imported ${added} contact${added === 1 ? '' : 's'} from vCard.`;
  await addMessage(importedNote);
  rememberTipsImport(importedNote);
  if (currentView === 'customers') renderCustomers();
}
function exportData() {
  const rows = [['Name','Phone','Email','How Met','Preferred','Amway ID','Last Contact','Activity Date','Activity Type','Activity Notes','Order Number','Amount','PV']];
  customers.forEach(c => {
    const acts = activities.filter(a => a.customer_id === c.id);
    if (!acts.length) rows.push([c.name, c.phone||'', c.email||'', c.how_met||'', c.preferred||'', c.amway_id||'', c.last_contact||'', '', '', '', '', '', '']);
    else acts.forEach(a => rows.push([c.name, c.phone||'', c.email||'', c.how_met||'', c.preferred||'', c.amway_id||'', c.last_contact||'', a.date||'', a.type||'', a.notes||'', a.order_number||'', a.amount ?? '', a.pv ?? '']));
  });
  const csv = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'CustomerCircle-export.csv';
  a.click();
}

// Full-screen getting started. Opens on every signed-in load and from the header ?.
// Dismiss is not stored, so the next visit shows it again from the start.
let tipsWorkflowStep = 0;
let tipsImportNow = null;
let tipsImportNote = '';

function tipsWorkflow() {
  tipsWorkflowStep = 0;
  tipsImportNow = null;
  tipsImportNote = '';
  let root = document.getElementById('tips-workflow');
  if (!root) {
    root = document.createElement('div');
    root.id = 'tips-workflow';
    root.className = 'tips-workflow';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'tips-title');
    document.body.appendChild(root);
  }
  if (!document.body.dataset.tipsKeys) {
    document.body.dataset.tipsKeys = '1';
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (document.getElementById('csv-confirm')) { cancelCsvImport(); return; }
      if (document.getElementById('tips-workflow')) closeTipsWorkflow();
    });
  }
  paintTipsWorkflow();
}

function rememberTipsImport(text) {
  if (!document.getElementById('tips-workflow') || tipsWorkflowStep !== 1 || tipsImportNow !== true) return;
  tipsImportNote = String(text || '');
  paintTipsWorkflow();
}

function closeTipsWorkflow() {
  const root = document.getElementById('tips-workflow');
  if (root) root.remove();
}

function tipsPeopleIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
}

function tipsWorkflowBody(step) {
  if (step === 0) {
    return '<svg class="tips-logo" width="72" height="72" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="none" stroke="#38539A" stroke-width="6"/><circle cx="42" cy="50" r="14" fill="#38539A" opacity="0.55"/><circle cx="58" cy="50" r="14" fill="#38539A" opacity="0.75"/></svg>'
      + '<h2 id="tips-title">Welcome to CustomerCircle</h2>'
      + '<p class="tips-tagline">A CRM designed exclusively for Amway business owners.</p>';
  }
  if (step === 1) {
    const hops = ['Login to Amway', 'Business Center', 'Customer List', 'Export All'];
    const yesOn = tipsImportNow === true;
    const noOn = tipsImportNow === false;
    let html = '<h2 id="tips-title">Import your customers.</h2>'
      + '<p class="tips-kicker">How to</p>'
      + '<ol class="tips-path">' + hops.map(h => '<li>' + h + '</li>').join('') + '</ol>';
    if (!noOn) {
      html += '<p class="tips-ask" id="tips-import-ask">Would you like to import now?</p>'
        + '<div class="tips-choice" role="group" aria-labelledby="tips-import-ask">'
        + '<button type="button" class="btn ghost" id="tips-import-no" aria-pressed="false">No</button>'
        + '<button type="button" class="btn" id="tips-import-yes" aria-pressed="' + (yesOn ? 'true' : 'false') + '">Yes</button>'
        + '</div>';
    }
    if (yesOn) {
      html += '<div class="tips-import">' + customerImportControlHtml()
        + (tipsImportNote ? '<p class="tips-import-note">' + esc(tipsImportNote) + '</p>' : '')
        + '</div>';
    }
    return html;
  }
  if (step === 2) {
    const rows = [
      ['Home', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z"/></svg>', 'Stats, CircleInsights, follow-ups, and recent activity.'],
      ['People', tipsPeopleIcon(), 'Everyone in your circle. Tap a name, or Import to add customers.'],
      ['Follow up', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>', 'Reminders that are due, and people going quiet.'],
      ['Uploads', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0 4 4m-4-4-4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>', 'Save purchases from an Amway orders screenshot.'],
      ['Chat', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10h8M8 14h5"/><path d="M5 18.5 3 21v-3.5A8 8 0 1 1 12 20H7"/></svg>', 'The bar at the bottom. Ask a question or log a contact.']
    ];
    return '<h2 id="tips-title">Get familiar with the app.</h2><div class="tips-tour">'
      + rows.map(r => '<div class="tips-tour-row"><strong>' + r[1] + r[0] + '</strong><span>' + r[2] + '</span></div>').join('')
      + '</div>';
  }
  return '';
}

function paintTipsWorkflow() {
  const root = document.getElementById('tips-workflow');
  if (!root) return;
  const total = 3;
  const last = tipsWorkflowStep === total - 1;
  const align = tipsWorkflowStep === 2 ? 'tips-start' : 'tips-center';
  root.classList.toggle('tips-fit', tipsWorkflowStep === 1);
  let dots = '';
  for (let n = 0; n < total; n++) dots += '<i' + (n === tipsWorkflowStep ? ' class="on"' : '') + '></i>';
  root.innerHTML = '<div class="tips-top"><button type="button" class="tips-close" id="tips-close" aria-label="Close">×</button></div>'
    + '<div class="tips-body ' + align + '"><div class="tips-card">' + tipsWorkflowBody(tipsWorkflowStep) + '</div></div>'
    + '<div class="tips-foot">'
    + '<div class="tips-dots" role="status" aria-label="Screen ' + (tipsWorkflowStep + 1) + ' of ' + total + '">' + dots + '</div>'
    + '<div class="tips-actions">'
    + '<button type="button" class="btn ghost" id="tips-back"' + (tipsWorkflowStep ? '' : ' disabled') + '>Back</button>'
    + '<button type="button" class="btn" id="tips-next">' + (last ? 'Done' : 'Next') + '</button>'
    + '</div></div>';
  root.querySelector('#tips-close').onclick = closeTipsWorkflow;
  root.querySelector('#tips-back').onclick = () => {
    if (tipsWorkflowStep < 1) return;
    tipsWorkflowStep--;
    paintTipsWorkflow();
  };
  root.querySelector('#tips-next').onclick = () => {
    if (tipsWorkflowStep >= total - 1) { closeTipsWorkflow(); return; }
    tipsWorkflowStep++;
    paintTipsWorkflow();
  };
  const importYes = root.querySelector('#tips-import-yes');
  const importNo = root.querySelector('#tips-import-no');
  if (importYes) importYes.onclick = () => {
    if (tipsImportNow === true) return;
    tipsImportNow = true;
    paintTipsWorkflow();
  };
  if (importNo) importNo.onclick = () => {
    if (tipsImportNow === false) return;
    tipsImportNow = false;
    paintTipsWorkflow();
  };
  if (!root.hasAttribute('tabindex')) root.tabIndex = -1;
  root.focus({ preventScroll: true });
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !document.getElementById('csv-confirm')) return;
  e.stopImmediatePropagation();
  cancelCsvImport();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') paintHomeGreeting();
});
setInterval(paintHomeGreeting, 60 * 1000);


function bindDelegatedUi() {
  document.addEventListener('click', (event) => {
    const who = event.target.closest('[data-open-card]');
    if (who) {
      event.preventDefault();
      openCard(who.getAttribute('data-open-card'));
      return;
    }
    const el = event.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    if (el.getAttribute('data-stop') === '1') event.stopPropagation();
    const id = el.getAttribute('data-id') || '';
    const arg = el.getAttribute('data-arg') || '';
    if (act === 'modalBackdrop') {
      if (event.target.id === 'modal') closeModal();
      return;
    }
    if (act === 'signInWithPassword') return;
    const actions = {
      signIn, tipsWorkflow, toggleHomeActivity, clearChatForSession, toggleHelper, sendMessage,
      openProductOfDay, toggleProductTile, closeChatSheet, closeModal, closeSharedView,
      openSharedCircleFromSession, saveMyIbo, shareFromForm, sendFeedback, signOut,
      showImportOptions, exportData, saveReviewedOrders, resetOrderImport, saveCustomerEdit,
      saveActivityEdit
    };
    if (act === 'showView') { showView(arg); return; }
    if (act === 'openChatSheet') { openChatSheet(true); return; }
    if (act === 'pickOrderPhoto') { document.getElementById('order-photo-input').click(); return; }
    if (act === 'membershipNotifyAction') { membershipNotifyAction(id, arg); return; }
    if (act === 'openCard') { openCard(id); return; }
    if (act === 'doneReminder') { doneReminder(id); return; }
    if (act === 'startLogContact') { startLogContact(id); return; }
    if (act === 'insightToReminder') { insightToReminder(id); return; }
    if (act === 'insightMarkDone') { insightMarkDone(id); return; }
    if (act === 'pickActivity') { pickActivity(arg); return; }
    if (act === 'dropPlan') { dropPlan(Number(id)); return; }
    if (act === 'confirmHeard') { confirmHeard(el.getAttribute('data-ok') === '1', true); return; }
    if (act === 'editCustomer') { editCustomer(id); return; }
    if (act === 'reviewCustomerEdit') { reviewCustomerEdit(id); return; }
    if (act === 'reviewCustomerDelete') { reviewCustomerDelete(id); return; }
    if (act === 'deleteCustomer') { deleteCustomer(id); return; }
    if (act === 'editActivity') { editActivity(id); return; }
    if (act === 'reviewActivityEdit') { reviewActivityEdit(id); return; }
    if (act === 'reviewActivityDelete') { reviewActivityDelete(id); return; }
    if (act === 'deleteActivity') { deleteActivity(id); return; }
    if (act === 'pickFile') { pickFile(arg); return; }
    if (actions[act]) actions[act]();
  });
  document.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-act="signInWithPassword"]');
    if (!form) return;
    event.preventDefault();
    signInWithPassword(event);
  });
  document.addEventListener('change', (event) => {
    const el = event.target.closest('[data-change]');
    if (!el) return;
    const change = el.getAttribute('data-change');
    if (change === 'handleOrderPhoto') handleOrderPhoto(event);
    if (change === 'handleImport') handleImport(event);
    if (change === 'toggleProtocolAnchorField') toggleProtocolAnchorField();
    if (change === 'toggleAmwayMemberFields') toggleAmwayMemberFields();
  });
}

bindDelegatedUi();
renderProductTile();
boot();