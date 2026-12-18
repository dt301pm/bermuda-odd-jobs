// Island Odd Jobs — browser side. Plain JavaScript, no frameworks.
(function () {
  'use strict';

  const app = document.getElementById('app');
  const state = { me: null, meta: { parishes: [], categories: [] }, people: [] };
  // "work" = looking for work, "hire" = needs help. Remembered in this browser.
  const getMode = () => localStorage.getItem('mode') || '';
  const setMode = (m) => localStorage.setItem('mode', m);

  // ---------- Small helpers ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(path, opts = {}) {
    const res = await fetch('/api' + path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : {},
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }
  const money = (n) => (n == null ? '' : 'BD$' + (Number.isInteger(n) ? n : n.toFixed(2)));
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }
  function fmtTime(t) {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    const ap = h >= 12 ? 'pm' : 'am'; const hh = h % 12 || 12;
    return hh + (m ? ':' + String(m).padStart(2, '0') : '') + ap;
  }
  const timeRange = (j) => [fmtTime(j.startTime), fmtTime(j.endTime)].filter(Boolean).join(' – ');
  function ago(iso) {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : d + ' days ago';
  }
  const COLOURS = ['#ef6b5b', '#0e8f9c', '#2f8f6b', '#9c6ade', '#e39b2d', '#d45d8c', '#3b7dd8'];
  function avatar(u, size = 48) {
    if (!u) return '';
    if (u.photo) return `<img class="avatar" src="${esc(u.photo)}" alt="" style="width:${size}px;height:${size}px">`;
    const initials = u.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    const col = COLOURS[[...u.id].reduce((s, c) => s + c.charCodeAt(0), 0) % COLOURS.length];
    return `<span class="avatar" style="width:${size}px;height:${size}px;background:${col};font-size:${Math.round(size / 2.6)}px">${esc(initials)}</span>`;
  }
  function stars(avg) {
    if (avg == null) return '<span class="meta">No reviews yet</span>';
    const full = Math.round(avg);
    return `<span class="stars" aria-label="${avg} out of 5">${'★'.repeat(full)}${'☆'.repeat(5 - full)}</span>`;
  }
  const ratingLine = (r) => (r && r.count ? `${stars(r.average)} <span class="meta">${r.average} (${r.count} review${r.count === 1 ? '' : 's'})</span>` : stars(null));
  const statusPill = (s) => ({ open: '<span class="pill green">Open</span>', filled: '<span class="pill blue">Filled</span>', closed: '<span class="pill grey">Closed</span>' }[s] || '');
  const options = (list, selected, blank) => (blank ? `<option value="">${esc(blank)}</option>` : '') +
    list.map((v) => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(v)}</option>`).join('');
  const errorBox = (msg) => `<div class="error">${esc(msg)}</div>`;
  function needUser(role) {
    if (!state.me) {
      const join = role === 'worker' ? ['#/join?role=worker', 'Make my profile'] : ['#/join?role=customer', 'Get started'];
      return `<div class="card empty"><h2>First, tell us who you are</h2>
        <p><a class="btn coral big" href="${join[0]}">${join[1]}</a></p>
        <p class="meta">Or pick a sample person in the account menu (tap the picture at the top right).</p></div>`;
    }
    if (role && state.me.role !== role) return `<div class="card empty"><h2>This page is for ${role}s</h2><p>You are viewing as ${esc(state.me.name)} (${esc(state.me.role)}). Switch person at the top right.</p></div>`;
    return '';
  }

  // ---------- App chrome: top bar, bottom tabs, account sheet ----------
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    jobs: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'),
    people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
    chat: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    send: svg('<path d="M4 12l16-8-6 16-3-7z"/>'),
    swap: svg('<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
    home: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  };

  const SOCIAL = {
    google: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>',
    apple: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.3-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8 2.2-1.2 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.2-4.1zM13.9 5c.7-.8 1.1-1.9 1-3-1 .1-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.4z"/></svg>',
  };
  // Title and back button for each screen. back: where the arrow goes (or 'history').
  function screenInfo(parts) {
    const mode = getMode(); const home = mode === 'hire' ? '#/hire' : mode === 'work' ? '#/work' : '#/';
    const p0 = parts[0];
    if (!p0) return { brand: true };
    if (p0 === 'work' || (p0 === 'jobs' && !parts[1])) return { brand: true };
    if (p0 === 'hire' || p0 === 'workers') return { brand: true };
    if (p0 === 'jobs' && parts[1] === 'new') return { title: 'Post a job' };
    if (p0 === 'jobs') return { title: 'Job details', back: 'history' };
    if (p0 === 'people') return { title: 'Profile', back: 'history' };
    if (p0 === 'messages' && parts[1]) return { title: 'Chat', back: '#/messages' };
    if (p0 === 'messages') return { title: 'Messages' };
    if (p0 === 'my-jobs') return { title: 'My jobs' };
    if (p0 === 'my-applications') return { title: 'My applications' };
    if (p0 === 'profile') return { title: 'Edit profile' };
    if (p0 === 'join') return { title: 'Sign up', back: home };
    return { title: 'Island Odd Jobs', back: home };
  }

  function renderChrome(parts) {
    const me = state.me; const mode = getMode();
    const info = screenInfo(parts);
    const bar = document.getElementById('appbar');
    const backBtn = info.back ? `<a class="icon-btn" id="back-btn" href="${info.back === 'history' ? '#' : info.back}" aria-label="Back">${ICON.back}</a>` : '';
    const left = info.brand
      ? `<a href="#/" class="brand" style="text-decoration:none;color:inherit"><img src="/logo.svg?v=cottage" alt="" width="32" height="32"><span>Island <strong>Odd Jobs</strong></span></a>`
      : `${backBtn}<div class="title">${esc(info.title)}</div>`;
    const right = `<button class="icon-btn me-btn" id="me-btn" aria-label="Account and switch person">${me ? avatar(me, 34) : ICON.user}</button>`;
    bar.innerHTML = left + right;
    const bb = document.getElementById('back-btn');
    if (bb && info.back === 'history') bb.onclick = (e) => { e.preventDefault(); if (history.length > 1) history.back(); else location.hash = '#/'; };
    document.getElementById('me-btn').onclick = openSheet;

    // Bottom tabs
    const tabs = [];
    if (mode === 'work') {
      tabs.push(['#/work', 'Jobs', ICON.jobs]);
      tabs.push(['#/my-applications', 'Applied', ICON.list]);
      tabs.push(['#/messages', 'Messages', ICON.chat]);
      tabs.push([me ? '#/people/' + me.id : '#/join?role=worker', 'Profile', ICON.user]);
    } else if (mode === 'hire') {
      tabs.push(['#/hire', 'Find help', ICON.people]);
      tabs.push(['#/my-jobs', 'My jobs', ICON.list]);
      tabs.push(['#/jobs/new', 'Post', ICON.plus, 'fab']);
      tabs.push(['#/messages', 'Messages', ICON.chat]);
      tabs.push([me ? '#/people/' + me.id : '#/join?role=customer', 'Profile', ICON.user]);
    }
    const here = '#/' + parts.join('/');
    const isActive = (h) => {
      const base = h.split('?')[0];
      if (base === here) return true;
      if (base === '#/messages' && parts[0] === 'messages') return true;
      if (base === '#/work' && parts[0] === 'jobs' && parts[1] && parts[1] !== 'new') return true;
      if (/^#\/(people|join)/.test(base) && (parts[0] === 'profile' || (me && here === '#/people/' + me.id))) return true;
      return false;
    };
    const tb = document.getElementById('tabbar');
    tb.hidden = !tabs.length;
    tb.innerHTML = tabs.map(([h, t, ic, cls]) => cls === 'fab'
      ? `<a href="${h}" class="fab ${isActive(h) ? 'active' : ''}"><span class="fab-circle">${ic}</span>${t}</a>`
      : `<a href="${h}" class="${isActive(h) ? 'active' : ''}">${ic}<span>${t}</span></a>`).join('');
  }

  function closeSheet() { document.getElementById('sheet').hidden = true; document.getElementById('sheet-backdrop').hidden = true; }
  function openSheet() {
    const me = state.me; const mode = getMode();
    const workers = state.people.filter((p) => p.role === 'worker');
    const customers = state.people.filter((p) => p.role === 'customer');
    const opt = (p) => `<option value="${esc(p.id)}"${me && me.id === p.id ? ' selected' : ''}>${esc(p.name)}</option>`;
    const sheet = document.getElementById('sheet');
    sheet.innerHTML = `<div class="grabber"></div>
      ${me ? `<div class="person" style="margin-bottom:.5rem">${avatar(me, 52)}<div><strong>${esc(me.name)}</strong><div class="meta">${me.role === 'worker' ? 'Offering services' : 'Customer'} · ${esc(me.parish)}</div></div></div>` : '<h2>Not signed in</h2>'}
      ${me ? `<a class="menu-item" href="#/profile">${ICON.user}Edit my profile</a>` : ''}
      ${mode === 'work' ? `<a class="menu-item" href="#/hire">${ICON.swap}Switch to: I need help</a>` : ''}
      ${mode === 'hire' ? `<a class="menu-item" href="#/work">${ICON.swap}Switch to: I'm looking for work</a>` : ''}
      <a class="menu-item" href="#/">${ICON.home}Back to the start screen</a>
      <label for="who-select">Demo: view the app as</label>
      <select id="who-select">
        <option value="">Nobody (visitor)</option>
        <optgroup label="Customers">${customers.map(opt).join('')}</optgroup>
        <optgroup label="Workers">${workers.map(opt).join('')}</optgroup>
      </select>
      <p class="meta" style="margin-top:.75rem">Demo version: no real accounts or payments. Payments are arranged directly between you and the worker.</p>`;
    sheet.hidden = false; document.getElementById('sheet-backdrop').hidden = false;
    sheet.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeSheet));
    document.getElementById('who-select').onchange = async (e) => {
      closeSheet();
      if (e.target.value) {
        state.me = (await api('/switch-user', { method: 'POST', body: { userId: e.target.value } })).user;
        const m = state.me.role === 'worker' ? 'work' : 'hire';
        setMode(m);
        if (location.hash === '#/' || location.hash === '' || location.hash.startsWith('#/work') || location.hash.startsWith('#/hire')) { location.hash = '#/' + m; return; }
      } else { await api('/logout', { method: 'POST' }); state.me = null; }
      route();
    };
  }
  document.getElementById('sheet-backdrop').onclick = closeSheet;

  // ---------- Pages ----------
  function jobCard(j) {
    return `<a class="card job-card" href="#/jobs/${esc(j.id)}">
      <div>${statusPill(j.status)}<span class="pill">${esc(j.category)}</span><span class="pill blue">📍 ${esc(j.parish)}</span></div>
      <h3>${esc(j.title)}</h3>
      <div class="when meta">📅 ${fmtDate(j.date)}${timeRange(j) ? ' · ' + timeRange(j) : ''}</div>
      <div class="foot">${j.pay != null ? `<span class="pay">${money(j.pay)}</span>` : '<span class="meta">Open to offers</span>'}
        <span class="meta">${j.applicationCount} applied ›</span></div>
    </a>`;
  }
  function workerCard(u) {
    return `<a class="card chev" href="#/people/${esc(u.id)}">
      <div class="person">${avatar(u, 56)}<div style="min-width:0"><h3 style="margin:0">${esc(u.name)}</h3><div class="meta">${esc(u.headline || '')}</div>
        <div style="margin-top:.2rem;font-size:.9rem">${ratingLine(u.rating)}</div></div></div>
      <div style="margin-top:.6rem">${(u.categories || []).map((c) => `<span class="pill">${esc(c)}</span>`).join('')}<span class="pill blue">📍 ${esc(u.parish)}</span></div>
    </a>`;
  }

  function pageWelcome() {
    app.classList.add('full');
    app.innerHTML = `
      <section class="welcome">
        <img class="logo" src="/logo.svg?v=cottage" alt="">
        <h1>Island Odd Jobs</h1>
        <p class="sub">Local help and local work,<br>from St. George's to Dockyard.</p>
        <div class="cottages" aria-hidden="true"><div class="cottage c-pink"></div><div class="cottage c-yellow"></div><div class="cottage c-lilac"></div><div class="cottage c-blue"></div></div>
        <svg class="sand" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 18 C70 0 140 34 210 16 S340 2 400 16 V40 H0z" fill="#f6c4c1"/>
          <path d="M0 28 C90 14 160 40 250 26 S360 16 400 26 V40 H0z" fill="#fbe3e1"/>
        </svg>
        <div class="welcome-bottom">
          <h2 class="ask">What would you like to do?</h2>
          <div class="choices">
            <a class="choice" href="#/work">
              <span class="icon" aria-hidden="true">🧰</span>
              <span><strong>I'm looking for work</strong><span class="desc">See jobs people have posted and apply.</span></span>
            </a>
            <a class="choice" href="#/hire">
              <span class="icon" aria-hidden="true">🏡</span>
              <span><strong>I need help with a job</strong><span class="desc">Find local people, or post a job.</span></span>
            </a>
          </div>
        </div>
      </section>`;
  }

  // Big call-to-action panel at the top of each dashboard
  function ctaPanel(title, text, btnHref, btnText) {
    return `<div class="cta-panel"><h2>${title}</h2><p>${text}</p>
      <a class="btn" href="${btnHref}">${btnText}</a></div>`;
  }

  async function pageJobs(params) {
    const cat = params.get('category') || ''; const parish = params.get('parish') || '';
    const q = new URLSearchParams(); if (cat) q.set('category', cat); if (parish) q.set('parish', parish);
    const { jobs } = await api('/jobs?' + q);
    const me = state.me;
    const cta = me && me.role === 'worker'
      ? ctaPanel(`Hi ${esc(me.name.split(' ')[0])}, here are the jobs you can apply for`, 'Open any job to read the details and apply with a short message.', '#/profile', 'Edit my profile')
      : ctaPanel('Want to apply for these jobs?', 'Make your profile first. Customers will see your photo, experience, qualifications and reviews when you apply.', '#/join?role=worker', 'Make my profile');
    app.innerHTML = `
      ${cta}
      <h1 class="page-title">Jobs near you</h1>
      <div class="filters">
        <select id="f-cat" class="${cat ? 'on' : ''}">${options(state.meta.categories, cat, 'All types of work')}</select>
        <select id="f-parish" class="${parish ? 'on' : ''}">${options(state.meta.parishes, parish, 'All parishes')}</select>
      </div>
      <div class="grid">${jobs.map(jobCard).join('') || '<div class="card empty">No open jobs match. Try another filter.</div>'}</div>`;
    const go = () => { const p = new URLSearchParams(); const c = document.getElementById('f-cat').value; const pa = document.getElementById('f-parish').value;
      if (c) p.set('category', c); if (pa) p.set('parish', pa); location.hash = '#/work' + (p.toString() ? '?' + p : ''); };
    document.getElementById('f-cat').onchange = go; document.getElementById('f-parish').onchange = go;
  }

  async function pageWorkers(params) {
    const cat = params.get('category') || '';
    const { users } = await api('/users?role=worker' + (cat ? '&category=' + encodeURIComponent(cat) : ''));
    const isCustomer = state.me && state.me.role === 'customer';
    app.innerHTML = `
      ${ctaPanel('Need something done?', 'Post a job and people offering their services will apply. Or browse the people below and see their reviews.',
        isCustomer ? '#/jobs/new' : '#/join?role=customer', 'Post a job')}
      <h1 class="page-title">People who can help</h1>
      <div class="filters"><select id="f-cat" class="${cat ? 'on' : ''}">${options(state.meta.categories, cat, 'All types of work')}</select></div>
      <div class="grid">${users.map(workerCard).join('') || '<div class="card empty">Nobody offers this yet.</div>'}</div>`;
    document.getElementById('f-cat').onchange = (e) => { location.hash = '#/hire' + (e.target.value ? '?category=' + encodeURIComponent(e.target.value) : ''); };
  }

  async function pagePerson(id) {
    const { user: u, reviews } = await api('/users/' + encodeURIComponent(id));
    const isMe = state.me && state.me.id === u.id;
    app.innerHTML = `
      <div class="card">
        <div class="profile-head">${avatar(u, 110)}
          <div><h1>${esc(u.name)}</h1>
            <div class="meta">${esc(u.headline || (u.role === 'customer' ? 'Customer' : ''))}</div>
            <div style="margin:.4rem 0">${u.role === 'worker' ? ratingLine(u.rating) : ''}</div>
            ${u.businessName ? `<div class="meta" style="margin-bottom:.4rem">🏢 ${u.business === 'employee' ? 'Works for ' : ''}<strong>${esc(u.businessName)}</strong>${u.business === 'own' ? ' · Registered Bermuda business' : ''}</div>` : ''}
            <div>${(u.categories || []).map((c) => `<span class="pill">${esc(c)}</span>`).join('')}<span class="pill blue">📍 ${esc(u.parish)}</span></div>
            ${isMe ? '<a class="btn small ghost" href="#/profile" style="margin-top:.5rem">Edit my profile</a>' : ''}
          </div>
        </div>
      </div>
      <div class="two-col" style="margin-top:1rem">
        <div>
          <div class="card"><h2>About</h2><p>${esc(u.bio) || '<span class="meta">Nothing written yet.</span>'}</p>
            ${u.background ? `<h3>Background</h3><p>${esc(u.background)}</p>` : ''}</div>
          ${u.role === 'worker' ? `<div class="card" style="margin-top:1rem"><h2>Reviews</h2>
            ${reviews.map((r) => `<div class="review">
              <div class="person">${avatar(r.customer, 36)}<div><strong>${esc(r.customer ? r.customer.name : 'Customer')}</strong> ${stars(r.rating)}
              <div class="meta">${r.job ? esc(r.job.title) + ' · ' : ''}${ago(r.createdAt)}</div></div></div>
              ${r.text ? `<p>${esc(r.text)}</p>` : ''}</div>`).join('') || '<p class="meta">No reviews yet.</p>'}
          </div>` : ''}
        </div>
        ${u.role === 'worker' ? `<div class="card"><h2>Qualifications</h2>
          ${u.qualifications && u.qualifications.length ? `<ul class="quals">${u.qualifications.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : '<p class="meta">None listed.</p>'}
          <p class="meta" style="margin-top:1rem">Member since ${new Date(u.joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
        </div>` : ''}
      </div>`;
  }

  async function pageJob(id) {
    const data = await api('/jobs/' + encodeURIComponent(id));
    const j = data.job; const me = state.me;
    const isOwner = me && me.id === j.customerId;
    let side = '';
    if (isOwner) {
      side = `<div class="card"><h2>Applications (${data.applications.length})</h2>
        ${data.applications.map((a) => `<div class="review">
          <div class="person">${avatar(a.worker, 44)}<div><a href="#/people/${esc(a.worker.id)}"><strong>${esc(a.worker.name)}</strong></a>
            <div>${ratingLine(a.worker.rating)}</div><div class="meta">Applied ${ago(a.createdAt)}</div></div></div>
          <p>“${esc(a.message)}”</p>
          <a class="btn small" href="#/messages/${esc(j.id)}/${esc(a.worker.id)}">Message</a>
          ${j.status === 'open' ? `<button class="btn small coral" data-hire="${esc(a.worker.id)}">Choose ${esc(a.worker.name.split(' ')[0])}</button>` : ''}
          ${j.hiredWorkerId === a.worker.id ? '<span class="pill green">Chosen</span>' : ''}
        </div>`).join('') || '<p class="meta">No applications yet. Check back soon.</p>'}
        ${j.status === 'open' ? '<button class="btn small ghost" id="close-job" style="margin-top:.75rem">Close this job</button>' : ''}
      </div>`;
      if (j.status === 'filled' && data.hiredWorker) {
        side += data.review
          ? `<div class="card" style="margin-top:1rem"><h2>Your review</h2>${stars(data.review.rating)}<p>${esc(data.review.text)}</p></div>`
          : `<div class="card" style="margin-top:1rem"><h2>Review ${esc(data.hiredWorker.name)}</h2>
              <p class="meta">Once the job is done, tell others how it went. Be fair and honest.</p>
              <div class="star-pick" id="star-pick">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
              <label for="rv-text">Your review</label><textarea id="rv-text" placeholder="What went well? Anything that could be better?"></textarea>
              <div id="rv-err"></div><button class="btn block" id="rv-send" style="margin-top:.75rem">Post review</button></div>`;
      }
    } else if (me && me.role === 'worker') {
      if (data.myApplication) {
        side = `<div class="card"><h2>You have applied</h2><p>“${esc(data.myApplication.message)}”</p>
          ${j.hiredWorkerId === me.id ? '<div class="notice">🎉 You were chosen for this job.</div>' : ''}
          <a class="btn" href="#/messages/${esc(j.id)}/${esc(me.id)}">Open conversation</a></div>`;
      } else if (j.status === 'open') {
        side = `<div class="card"><h2>Apply for this job</h2>
          <p class="meta">Send ${esc(j.customer.name.split(' ')[0])} a short message. They will see your profile and reviews, and can reply to you here.</p>
          <label for="ap-msg">Your message</label>
          <textarea id="ap-msg" placeholder="Hi! I would love to help. Here's why I'm a good fit..."></textarea>
          <div id="ap-err"></div><button class="btn coral block" id="ap-send" style="margin-top:.75rem">Apply</button></div>`;
      } else side = '<div class="card"><p>This job is no longer taking applications.</p></div>';
    } else if (me) {
      side = '<div class="card"><p class="meta">Customers can’t apply for jobs. Switch to a worker at the top right to try applying.</p></div>';
    } else {
      side = `<div class="card"><h2>Want this job?</h2><p>Make your profile so ${esc(j.customer.name.split(' ')[0])} can see your experience and reviews, then apply.</p>
        <a class="btn coral big" href="#/join?role=worker">Make my profile</a>
        <p class="meta" style="margin-top:.75rem">Or pick a sample worker in the account menu (tap the picture at the top right).</p></div>`;
    }
    app.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div>${statusPill(j.status)}<span class="pill">${esc(j.category)}</span><span class="pill blue">📍 ${esc(j.parish)}</span></div>
          <h1>${esc(j.title)}</h1>
          <p>📅 <strong>${fmtDate(j.date)}</strong>${timeRange(j) ? ' · 🕗 <strong>' + timeRange(j) + '</strong>' : ''}</p>
          <p>${j.pay != null ? `Expected pay: <span class="pay">${money(j.pay)}</span>` : '<span class="meta">No pay given. Open to offers.</span>'}</p>
          <h3>Details</h3><p style="white-space:pre-wrap">${esc(j.description) || '<span class="meta">No extra details.</span>'}</p>
          <h3>Posted by</h3>
          <div class="person">${avatar(j.customer, 40)}<div><strong>${esc(j.customer.name)}</strong><div class="meta">${esc(j.customer.parish)} · posted ${ago(j.createdAt)}</div></div></div>
          ${data.hiredWorker ? `<div class="notice" style="margin-top:1rem">Filled by <a href="#/people/${esc(data.hiredWorker.id)}">${esc(data.hiredWorker.name)}</a></div>` : ''}
        </div>
        <div>${side}</div>
      </div>`;

    app.querySelectorAll('[data-hire]').forEach((b) => b.onclick = async () => {
      if (!confirm('Choose this person for the job? The job will stop taking applications.')) return;
      await api(`/jobs/${j.id}/hire`, { method: 'POST', body: { workerId: b.dataset.hire } }); route();
    });
    const close = document.getElementById('close-job');
    if (close) close.onclick = async () => { if (confirm('Close this job without choosing anyone?')) { await api(`/jobs/${j.id}/close`, { method: 'POST' }); route(); } };
    const apSend = document.getElementById('ap-send');
    if (apSend) apSend.onclick = async () => {
      try { await api(`/jobs/${j.id}/apply`, { method: 'POST', body: { message: document.getElementById('ap-msg').value } }); route(); }
      catch (e) { document.getElementById('ap-err').innerHTML = errorBox(e.message); }
    };
    const pick = document.getElementById('star-pick');
    if (pick) {
      let rating = 0;
      pick.querySelectorAll('button').forEach((b) => b.onclick = () => {
        rating = Number(b.dataset.star);
        pick.querySelectorAll('button').forEach((x) => x.classList.toggle('on', Number(x.dataset.star) <= rating));
      });
      document.getElementById('rv-send').onclick = async () => {
        try { await api(`/jobs/${j.id}/review`, { method: 'POST', body: { rating, text: document.getElementById('rv-text').value } }); route(); }
        catch (e) { document.getElementById('rv-err').innerHTML = errorBox(e.message); }
      };
    }
  }

  function pageNewJob() {
    const block = needUser('customer'); if (block) { app.innerHTML = block; return; }
    const today = new Date().toISOString().slice(0, 10);
    app.innerHTML = `
      <div class="card" style="max-width:720px;margin:0 auto">
        <h1>Post a job</h1>
        <p class="meta">Describe what you need. Workers in Bermuda will see it and can apply with a message.</p>
        <label for="t">What do you need?</label><input id="t" placeholder="e.g. Babysitter needed Saturday night" maxlength="120">
        <div class="row">
          <div><label for="cat">Type of work</label><select id="cat">${options(state.meta.categories, 'Babysitting')}</select></div>
          <div><label for="parish">Parish</label><select id="parish">${options(state.meta.parishes, state.me.parish)}</select></div>
        </div>
        <div class="row3">
          <div><label for="date">Date</label><input type="date" id="date" min="${today}" value="${today}"></div>
          <div><label for="st">From</label><input type="time" id="st" value="20:00"></div>
          <div><label for="et">Until</label><input type="time" id="et" value="23:00"></div>
        </div>
        <label for="pay">What you expect to pay (BD$) <span class="hint">optional, leave blank if open to offers</span></label>
        <input id="pay" type="number" min="0" step="1" placeholder="e.g. 60">
        <label for="desc">Details <span class="hint">optional</span></label>
        <textarea id="desc" placeholder="Anything the worker should know"></textarea>
        <p class="meta">Don’t include your address here. You can share it privately by message once you have chosen someone.</p>
        <div id="err"></div>
        <button class="btn coral block" id="post" style="margin-top:1rem">Post job</button>
      </div>`;
    document.getElementById('post').onclick = async () => {
      const v = (id) => document.getElementById(id).value;
      try {
        const { job } = await api('/jobs', { method: 'POST', body: { title: v('t'), category: v('cat'), parish: v('parish'), date: v('date'),
          startTime: v('st'), endTime: v('et'), pay: v('pay'), description: v('desc') } });
        location.hash = '#/jobs/' + job.id;
      } catch (e) { document.getElementById('err').innerHTML = errorBox(e.message); }
    };
  }

  async function pageMyJobs() {
    const block = needUser('customer'); if (block) { app.innerHTML = block; return; }
    const { jobs } = await api('/jobs?mine=1');
    app.innerHTML = `<a class="btn coral block" href="#/jobs/new" style="margin-bottom:1rem">＋ Post a new job</a>
      <div class="grid">${jobs.map(jobCard).join('') || '<div class="card empty">You haven’t posted any jobs yet.</div>'}</div>`;
  }

  async function pageMyApplications() {
    const block = needUser('worker'); if (block) { app.innerHTML = block; return; }
    const { conversations } = await api('/conversations');
    const { jobs } = await api('/jobs?status=all');
    const mine = conversations.map((c) => ({ c, j: jobs.find((x) => x.id === c.jobId) })).filter((x) => x.j);
    app.innerHTML = `
      <div class="grid">${mine.map(({ c, j }) => `<a class="card chev" href="#/jobs/${esc(j.id)}">
        <div>${statusPill(j.status)}${j.hiredWorkerId === state.me.id ? '<span class="pill green">You were chosen</span>' : ''}</div>
        <h3>${esc(j.title)}</h3><div class="meta">📅 ${fmtDate(j.date)} · ${esc(j.parish)}</div>
        <div class="meta">Last message ${ago(c.last.createdAt)}</div></a>`).join('') || '<div class="card empty">You haven’t applied for anything yet. <a href="#/work">Find jobs</a></div>'}</div>`;
  }

  async function pageMessages(jobId, workerId) {
    const block = needUser(); if (block) { app.innerHTML = block; return; }
    if (jobId && workerId) {
      // Full-screen chat, like a messaging app
      const t = await api(`/conversations/${encodeURIComponent(jobId)}/${encodeURIComponent(workerId)}`);
      const title = document.querySelector('#appbar .title');
      if (title) title.innerHTML = `<a href="#/people/${esc(t.other.id)}" class="person" style="text-decoration:none;color:inherit;gap:.5rem">${avatar(t.other, 32)}<span style="overflow:hidden;text-overflow:ellipsis">${esc(t.other.name)}</span></a>`;
      app.classList.add('full');
      app.innerHTML = `<div class="chat">
        <div class="chat-head meta">About: <a href="#/jobs/${esc(t.job.id)}">${esc(t.job.title)}</a> · ${fmtDate(t.job.date)}</div>
        <div class="thread" id="thread">${t.messages.map((m) => `<div class="bubble ${m.senderId === state.me.id ? 'mine' : ''}">${esc(m.text)}<span class="time">${ago(m.createdAt)}</span></div>`).join('')}</div>
        <div id="err"></div>
        <div class="composer"><textarea id="msg" placeholder="Message" rows="1"></textarea><button class="btn" id="send" aria-label="Send">${ICON.send}</button></div>
      </div>`;
    } else {
      const { conversations } = await api('/conversations');
      app.innerHTML = `<div class="card conv-list" style="padding:0">${conversations.map((c) => `<a href="#/messages/${esc(c.jobId)}/${esc(c.workerId)}">
        <div class="person">${avatar(c.other, 46)}<div style="min-width:0;flex:1"><div style="display:flex;justify-content:space-between;gap:.5rem"><strong>${esc(c.other.name)}</strong>
        <span class="meta" style="font-size:.78rem;white-space:nowrap">${ago(c.last.createdAt)}</span></div>
        <div class="meta" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.jobTitle)}</div></div></div></a>`).join('') || '<p class="meta empty">No conversations yet. They start when a worker applies for a job.</p>'}</div>`;
    }
    const th = document.getElementById('thread'); if (th) th.scrollTop = th.scrollHeight;
    const send = document.getElementById('send');
    if (send) {
      const doSend = async () => {
        const text = document.getElementById('msg').value;
        if (!text.trim()) return;
        try { await api(`/conversations/${encodeURIComponent(jobId)}/${encodeURIComponent(workerId)}`, { method: 'POST', body: { text } }); route(); }
        catch (e) { document.getElementById('err').innerHTML = errorBox(e.message); }
      };
      send.onclick = doSend;
      document.getElementById('msg').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
    }
  }

  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image(); const r = new FileReader();
      r.onload = () => { img.src = r.result; };
      r.onerror = reject; img.onerror = () => reject(new Error('That file is not a picture we can read'));
      img.onload = () => {
        const size = 320; const c = document.createElement('canvas'); c.width = size; c.height = size;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      r.readAsDataURL(file);
    });
  }

  // Age question, with the parent or guardian panel for under-18s. Comes first on sign-up.
  function ageFields(u) {
    const age = u.ageGroup || '';
    return `
      <label>How old are you?</label>
      <div class="segmented" role="radiogroup">
        <label><input type="radio" name="ageGroup" value="adult"${age === 'adult' ? ' checked' : ''}><span>I’m 18 or over</span></label>
        <label><input type="radio" name="ageGroup" value="under18"${age === 'under18' ? ' checked' : ''}><span>I’m under 18</span></label>
      </div>
      <div id="u18" class="subpanel"${age === 'under18' ? '' : ' hidden'}>
        <div class="guardian-note"><strong>👪 Your parent or guardian will see your messages</strong>
          Because you are under 18, a copy of every message you send, and every message sent to you, will also go to your parent or guardian’s email.
          <span class="hint">(Coming soon: the demo can’t send emails yet.)</span></div>
        <label for="dob">Your date of birth</label><input id="dob" type="date" value="${esc(u.dob || '')}" max="${new Date().toISOString().slice(0, 10)}">
        <label for="guardianName">Parent or guardian’s name</label><input id="guardianName" value="${esc(u.guardianName || '')}" maxlength="80">
        <label for="guardianEmail">Parent or guardian’s email <span class="hint">message copies go here</span></label><input id="guardianEmail" type="email" inputmode="email" value="${esc(u.guardianEmail || '')}" maxlength="120">
        <label for="guardianPhone">Parent or guardian’s phone</label><input id="guardianPhone" type="tel" inputmode="tel" value="${esc(u.guardianPhone || '')}" placeholder="e.g. 441 555 1234" maxlength="40">
      </div>`;
  }
  function legalField(u) {
    return `<label class="check legal"><input type="checkbox" id="rightToWork"${u.rightToWork ? ' checked' : ''}>
        <span>I am legally allowed to work, or seek work, in Bermuda</span></label>`;
  }
  // Email, own phone (adults only) and business details
  function contactFields(u, role) {
    const worker = role === 'worker';
    const biz = u.business || 'none';
    return `
      <label for="email">Email</label>
      <input id="email" type="email" inputmode="email" autocomplete="email" value="${esc(u.email || '')}" placeholder="you@example.com" maxlength="120">
      <label class="check"><input type="checkbox" id="emailCopies"${u.emailCopies !== false ? ' checked' : ''}>
        <span>Also send copies of my messages to this email <span class="hint">(coming soon: the demo can’t send emails yet)</span></span></label>
      <div id="own-phone"${u.ageGroup === 'under18' ? ' hidden' : ''}>
        <label for="phone">Contact phone <span class="hint">${worker ? 'only shown to people you are working with' : 'optional'}</span></label>
        <input id="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(u.phone || '')}" placeholder="e.g. 441 555 1234" maxlength="40">
      </div>
      ${worker ? `
      <label>Are you a business?</label>
      <select id="business">
        <option value="none"${biz === 'none' ? ' selected' : ''}>No, I work for myself as an individual</option>
        <option value="own"${biz === 'own' ? ' selected' : ''}>Yes, I run a registered business in Bermuda</option>
        <option value="employee"${biz === 'employee' ? ' selected' : ''}>I work for a business</option>
      </select>
      <div id="biz" class="subpanel"${biz === 'none' ? ' hidden' : ''}>
        <label for="businessName" style="margin-top:0">Business name</label><input id="businessName" value="${esc(u.businessName || '')}" maxlength="120">
      </div>` : ''}`;
  }
  // The profile page shows them in the same order as sign-up
  const detailsFields = (u, role) => ageFields(u) + (role === 'worker' ? legalField(u) : '') + contactFields(u, role);
  function under18() { const r = document.querySelector('input[name="ageGroup"]:checked'); return !!r && r.value === 'under18'; }
  function wireDetails(onChange) {
    document.querySelectorAll('input[name="ageGroup"]').forEach((r) => r.onchange = () => {
      document.getElementById('u18').hidden = !under18();
      const op = document.getElementById('own-phone'); if (op) op.hidden = under18();
      onChange && onChange();
    });
    const biz = document.getElementById('business');
    if (biz) biz.addEventListener('change', () => { document.getElementById('biz').hidden = biz.value === 'none'; });
  }
  function readDetails() {
    const v = (id) => (document.getElementById(id) ? document.getElementById(id).value : '');
    const c = (id) => !!(document.getElementById(id) && document.getElementById(id).checked);
    const age = document.querySelector('input[name="ageGroup"]:checked');
    const out = { email: v('email'), phone: under18() ? '' : v('phone'), emailCopies: c('emailCopies'), ageGroup: age ? age.value : '',
      dob: v('dob'), guardianName: v('guardianName'), guardianEmail: v('guardianEmail'), guardianPhone: v('guardianPhone') };
    if (document.getElementById('rightToWork')) out.rightToWork = c('rightToWork');
    if (document.getElementById('business')) { out.business = v('business'); out.businessName = v('businessName'); }
    return out;
  }

  function pageProfile() {
    const block = needUser(); if (block) { app.innerHTML = block; return; }
    const me = state.me; let photo = me.photo; const worker = me.role === 'worker';
    app.innerHTML = `
      <div class="save-status" id="save-status" aria-live="polite">Changes save automatically</div>
      <div class="card">
        <div class="profile-head">
          <span id="ph">${avatar(me, 96)}</span>
          <label class="btn small ${photo ? 'ghost' : 'coral'}" for="photo" id="photo-btn" style="margin:0">${photo ? 'Change photo' : 'Add your photo'}</label>
          <input type="file" id="photo" accept="image/*" hidden>
          ${worker ? `<p class="meta" id="photo-need" style="margin:0">${photo ? '' : '⚠️ '}A clear photo of your face is required. Customers see it when you apply.</p>` : ''}
          <button class="btn small light" id="rm-photo" type="button"${photo && !worker ? '' : ' hidden'}>Remove photo</button>
        </div>
        <label for="name">Name</label><input id="name" value="${esc(me.name)}" maxlength="80">
        <label for="parish">Parish</label><select id="parish">${options(state.meta.parishes, me.parish)}</select>
        ${worker ? `<label for="headline">Headline <span class="hint">one line, e.g. “Babysitter & after-school help”</span></label>
          <input id="headline" value="${esc(me.headline)}" maxlength="120">` : ''}
      </div>
      ${worker ? `<div class="card"><h2>What work do you offer?</h2>
        <div class="chips">${state.meta.categories.map((c) => `<label class="chip"><input type="checkbox" value="${esc(c)}" class="cat"${me.categories.includes(c) ? ' checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div></div>` : ''}
      <div class="card">
        <label for="bio" style="margin-top:0">About me</label><textarea id="bio">${esc(me.bio)}</textarea>
        ${worker ? `<label for="bg">Background and experience</label><textarea id="bg">${esc(me.background)}</textarea>
          <label for="q">Qualifications <span class="hint">one per line</span></label><textarea id="q">${esc((me.qualifications || []).join('\n'))}</textarea>` : ''}
      </div>
      <div class="card"><h2>Your details</h2><p class="meta" style="margin-top:0">Only you can see these${worker ? ", apart from your business name" : ""}.</p>${detailsFields(me, me.role)}</div>
      <div id="err"></div>
      <a class="btn block" href="#/people/${esc(me.id)}" style="margin-top:1rem">View my public profile</a>
      <div class="danger-zone">
        <h2>Delete profile</h2>
        <p class="meta">This permanently removes your profile, ${worker ? 'your applications and reviews' : 'the jobs you posted'} and your messages. It can’t be undone.</p>
        <button class="btn danger block" id="del-profile" type="button">Delete my profile</button>
      </div>`;

    document.getElementById('del-profile').onclick = async () => {
      if (!confirm('Delete your profile for good? This can’t be undone.')) return;
      try {
        await api('/profile', { method: 'DELETE' });
        state.me = null; await loadPeople(); localStorage.removeItem('mode'); location.hash = '#/';
      } catch (e) { document.getElementById('err').innerHTML = errorBox(e.message); }
    };

    const status = document.getElementById('save-status');
    const v = (id) => (document.getElementById(id) ? document.getElementById(id).value : '');
    let timer = null; let pending = null;
    // Read the form now, while it is still on screen
    function collect() {
      const body = { name: v('name'), parish: v('parish'), bio: v('bio'), photo, headline: v('headline'), background: v('bg'), ...readDetails() };
      if (worker) { body.categories = [...document.querySelectorAll('.cat:checked')].map((x) => x.value); body.qualifications = v('q').split('\n'); }
      return body;
    }
    function save() {
      clearTimeout(timer); timer = null;
      const body = pending || collect(); pending = null;
      status.textContent = 'Saving…'; status.className = 'save-status';
      return api('/profile', { method: 'PUT', body }).then(async (r) => {
        state.me = r.user; await loadPeople();
        status.textContent = '✓ Saved'; status.className = 'save-status ok';
        const er = document.getElementById('err'); if (er) er.innerHTML = '';
        const btn = document.getElementById('me-btn'); if (btn) btn.innerHTML = avatar(state.me, 34);
      }).catch((e) => { status.textContent = 'Not saved'; status.className = 'save-status bad'; const er = document.getElementById('err'); if (er) er.innerHTML = errorBox(e.message); });
    }
    const soon = () => { pending = collect(); status.textContent = 'Saving…'; status.className = 'save-status'; clearTimeout(timer); timer = setTimeout(save, 700); };
    app.querySelectorAll('input:not([type=file]), textarea, select').forEach((el) => {
      el.addEventListener(el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', soon);
    });
    wireDetails();
    // Save straight away if they leave the page with changes waiting
    window.addEventListener('hashchange', () => { if (timer) save(); }, { once: true });

    document.getElementById('photo').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        photo = await resizeImage(f);
        document.getElementById('ph').innerHTML = avatar({ ...me, photo }, 96);
        document.getElementById('rm-photo').hidden = worker;
        const pb = document.getElementById('photo-btn'); pb.textContent = 'Change photo'; pb.className = 'btn small ghost';
        const pn = document.getElementById('photo-need'); if (pn) pn.textContent = 'A clear photo of your face is required. Customers see it when you apply.';
        pending = null; save();
      } catch (err) { document.getElementById('err').innerHTML = errorBox(err.message); }
    };
    document.getElementById('rm-photo').onclick = () => {
      photo = null; document.getElementById('ph').innerHTML = avatar({ ...me, photo: null }, 96);
      document.getElementById('rm-photo').hidden = true; pending = null; save();
    };
  }

  function pageJoin(params) {
    const role = params.get('role') === 'worker' ? 'worker' : 'customer';
    app.innerHTML = `
      <div class="card">
        <h1>${role === 'worker' ? 'Make your profile' : 'Get started'}</h1>
        <button class="btn social block" type="button" data-social="Google">${SOCIAL.google} Continue with Google</button>
        <button class="btn social block" type="button" data-social="Apple">${SOCIAL.apple} Continue with Apple</button>
        <div id="social-note"></div>
        <div class="or"><span>or sign up with your email</span></div>
        ${ageFields({})}
        <div id="role-block">
        <label>I want to...</label>
        <div class="segmented" role="radiogroup">
          <label><input type="radio" name="role" value="worker"${role === 'worker' ? ' checked' : ''}><span>Offer my services</span></label>
          <label id="get-help"><input type="radio" name="role" value="customer"${role === 'customer' ? ' checked' : ''}><span>Get help</span></label>
        </div>
        </div>
        <div id="legal-block"${role === 'worker' ? '' : ' hidden'}>${legalField({})}</div>
        <label for="name">Your name</label><input id="name" maxlength="80" autocomplete="name">
        <label for="parish">Parish</label><select id="parish">${options(state.meta.parishes, 'Pembroke')}</select>
        <div id="photo-block"${role === 'worker' ? '' : ' hidden'}>
          <label>Your photo <span class="hint">required, so customers can see who they are hiring</span></label>
          <div class="person"><span id="ph">${avatar({ id: 'new', name: '?' }, 72)}</span>
            <label class="btn small coral" for="photo" id="photo-btn" style="margin:0">Add your photo</label>
            <input type="file" id="photo" accept="image/*" hidden></div>
        </div>
        <div id="details">${contactFields({}, role)}</div>
        <div id="err"></div><button class="btn coral block" id="go" style="margin-top:1.25rem">Create profile</button>
      </div>`;
    const keep = () => readDetails();
    let photo = null;
    wireDetails();
    document.getElementById('photo').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        photo = await resizeImage(f);
        document.getElementById('ph').innerHTML = avatar({ id: 'new', name: '?', photo }, 72);
        const pb = document.getElementById('photo-btn'); pb.textContent = 'Change photo'; pb.className = 'btn small ghost';
      } catch (err) { document.getElementById('err').innerHTML = errorBox(err.message); }
    };
    // Demo only: real Google / Apple sign-in needs accounts with Google and Apple first
    app.querySelectorAll('[data-social]').forEach((b) => b.onclick = () => {
      document.getElementById('social-note').innerHTML = `<div class="notice">Signing up with ${b.dataset.social} isn’t switched on yet in this demo. For now, please fill in the form below.</div>`;
    });
    // Under-18s can only offer their services, so "Get help" goes away for them
    document.querySelectorAll('input[name="ageGroup"]').forEach((a) => a.addEventListener('change', () => {
      const young = under18();
      // They can only offer their services, so the whole "I want to..." question goes
      document.getElementById('role-block').hidden = young;
      const w = document.querySelector('input[name="role"][value="worker"]');
      if (young && !w.checked) { w.checked = true; w.dispatchEvent(new Event('change')); }
    }));
    // Switching between "offer my services" and "get help" shows the right questions, keeping what was typed
    document.querySelectorAll('input[name="role"]').forEach((r) => r.addEventListener('change', () => {
      const d = keep(); document.getElementById('details').innerHTML = contactFields(d, r.value); wireDetails();
      document.getElementById('photo-block').hidden = r.value !== 'worker';
      document.getElementById('legal-block').hidden = r.value !== 'worker';
    }));
    document.getElementById('go').onclick = async () => {
      const r = document.querySelector('input[name="role"]:checked').value;
      try {
        state.me = (await api('/signup', { method: 'POST', body: { name: document.getElementById('name').value, role: r, parish: document.getElementById('parish').value, photo: r === 'worker' ? photo : null, ...readDetails() } })).user;
        setMode(state.me.role === 'worker' ? 'work' : 'hire');
        await loadPeople(); location.hash = state.me.role === 'worker' ? '#/profile' : '#/jobs/new';
      } catch (e) { document.getElementById('err').innerHTML = errorBox(e.message); }
    };
  }

  // ---------- Router ----------
  async function route() {
    const raw = (location.hash || '#/').slice(1);
    const [pathPart, query] = raw.split('?');
    const parts = pathPart.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    app.scrollTop = 0; app.classList.remove('full'); app.classList.remove('screen-fade'); void app.offsetWidth; app.classList.add('screen-fade');
    closeSheet();
    try {
      if (parts[0] === 'work' || parts[0] === 'jobs' && !parts[1]) setMode('work');
      if (parts[0] === 'hire' || parts[0] === 'workers') setMode('hire');
      renderChrome(parts);
      if (!parts.length) pageWelcome();
      else if (parts[0] === 'jobs' && parts[1] === 'new') pageNewJob();
      else if (parts[0] === 'jobs' && parts[1]) await pageJob(parts[1]);
      else if (parts[0] === 'jobs' || parts[0] === 'work') await pageJobs(params);
      else if (parts[0] === 'workers' || parts[0] === 'hire') await pageWorkers(params);
      else if (parts[0] === 'people' && parts[1]) await pagePerson(parts[1]);
      else if (parts[0] === 'messages') await pageMessages(parts[1], parts[2]);
      else if (parts[0] === 'my-jobs') await pageMyJobs();
      else if (parts[0] === 'my-applications') await pageMyApplications();
      else if (parts[0] === 'profile') pageProfile();
      else if (parts[0] === 'join') pageJoin(params);
      else app.innerHTML = '<div class="card empty"><h2>Page not found</h2><a href="#/">Go home</a></div>';
    } catch (e) {
      app.innerHTML = errorBox(e.message);
    }
  }
  async function loadPeople() { state.people = (await api('/users')).users; }

  (async function start() {
    const [meta, me] = await Promise.all([api('/meta'), api('/me'), loadPeople()]);
    state.meta = meta; state.me = me.user;
    window.addEventListener('hashchange', route);
    route();
  })();
})();
