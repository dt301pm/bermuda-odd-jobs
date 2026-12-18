// Bermuda Odd Jobs — browser side. Plain JavaScript, no frameworks.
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
        <p class="meta">Or pick a sample person in the “Viewing as” box at the top right.</p></div>`;
    }
    if (role && state.me.role !== role) return `<div class="card empty"><h2>This page is for ${role}s</h2><p>You are viewing as ${esc(state.me.name)} (${esc(state.me.role)}). Switch person at the top right.</p></div>`;
    return '';
  }

  // ---------- Header ----------
  function renderHeader() {
    const me = state.me;
    const mode = getMode();
    const links = [];
    if (mode === 'work') {
      links.push(['#/work', 'Jobs']);
      if (me && me.role === 'worker') links.push(['#/my-applications', 'My applications']);
    } else if (mode === 'hire') {
      links.push(['#/hire', 'Find help'], ['#/jobs/new', 'Post a job']);
      if (me && me.role === 'customer') links.push(['#/my-jobs', 'My jobs']);
    }
    if (me) links.push(['#/messages', 'Messages'], ['#/profile', 'My profile']);
    const here = (location.hash || '#/').split('?')[0];
    let html = links.map(([h, t]) => `<a href="${h}" class="${here === h ? 'active' : ''}">${t}</a>`).join('');
    if (mode === 'work') html += '<a href="#/hire" class="switch">Need help instead?</a>';
    if (mode === 'hire') html += '<a href="#/work" class="switch">Looking for work instead?</a>';
    document.getElementById('nav').innerHTML = html;

    const workers = state.people.filter((p) => p.role === 'worker');
    const customers = state.people.filter((p) => p.role === 'customer');
    const opt = (p) => `<option value="${esc(p.id)}"${me && me.id === p.id ? ' selected' : ''}>${esc(p.name)}</option>`;
    document.getElementById('who').innerHTML = `
      <label for="who-select" style="margin:0;font-weight:500">Viewing as</label>
      <select id="who-select">
        <option value="">Nobody (visitor)</option>
        <optgroup label="Customers">${customers.map(opt).join('')}</optgroup>
        <optgroup label="Workers">${workers.map(opt).join('')}</optgroup>
      </select>`;
    document.getElementById('who-select').onchange = async (e) => {
      if (e.target.value) {
        state.me = (await api('/switch-user', { method: 'POST', body: { userId: e.target.value } })).user;
        const m = state.me.role === 'worker' ? 'work' : 'hire';
        setMode(m);
        if (location.hash === '#/' || location.hash === '' || location.hash.startsWith('#/work') || location.hash.startsWith('#/hire')) { location.hash = '#/' + m; return; }
      } else { await api('/logout', { method: 'POST' }); state.me = null; }
      route();
    };
  }

  // ---------- Pages ----------
  function jobCard(j) {
    return `<a class="card job-card" href="#/jobs/${esc(j.id)}">
      <div>${statusPill(j.status)}<span class="pill">${esc(j.category)}</span><span class="pill blue">${esc(j.parish)}</span></div>
      <h3>${esc(j.title)}</h3>
      <div class="when">📅 ${fmtDate(j.date)}${timeRange(j) ? ' · 🕗 ' + timeRange(j) : ''}</div>
      <div>${j.pay != null ? `<span class="pay">${money(j.pay)}</span>` : '<span class="meta">Pay: open to offers</span>'}
        <span class="meta"> · ${j.applicationCount} applied</span></div>
    </a>`;
  }
  function workerCard(u) {
    return `<a class="card" href="#/people/${esc(u.id)}">
      <div class="person">${avatar(u, 60)}<div><h3>${esc(u.name)}</h3><div class="meta">${esc(u.headline || '')}</div></div></div>
      <div style="margin-top:.6rem">${ratingLine(u.rating)}</div>
      <div style="margin-top:.4rem">${(u.categories || []).map((c) => `<span class="pill">${esc(c)}</span>`).join('')}<span class="pill blue">${esc(u.parish)}</span></div>
    </a>`;
  }

  function pageWelcome() {
    app.innerHTML = `
      <section class="hero welcome">
        <h1>Welcome to Bermuda Odd Jobs</h1>
        <p>Local help and local work, from St. George's to Sandys.</p>
        <h2 class="ask">What would you like to do?</h2>
        <div class="choices">
          <a class="choice" href="#/work">
            <span class="icon" aria-hidden="true">🧰</span>
            <strong>I'm looking for work</strong>
            <span>See jobs people have posted and apply for them.</span>
          </a>
          <a class="choice" href="#/hire">
            <span class="icon" aria-hidden="true">🏡</span>
            <strong>I need help with a job</strong>
            <span>See who is offering their services, or post a job.</span>
          </a>
        </div>
        <div class="cottages" aria-hidden="true"><div class="cottage c-pink"></div><div class="cottage c-yellow"></div><div class="cottage c-lilac"></div><div class="cottage c-blue"></div></div>
        <svg class="sand" viewBox="0 0 1200 70" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 30 C200 0 400 60 600 30 S1000 0 1200 30 V70 H0z" fill="#fbe3e1"/>
          <path d="M0 45 C250 25 450 70 700 45 S1050 25 1200 45 V70 H0z" fill="#f6c4c1"/>
        </svg>
      </section>`;
  }

  // Big call-to-action panel at the top of each dashboard
  function ctaPanel(title, text, btnHref, btnText) {
    return `<div class="cta-panel"><div><h2>${title}</h2><p>${text}</p></div>
      <a class="btn coral big" href="${btnHref}">${btnText}</a></div>`;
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
      <h1>Jobs available now</h1>
      <div class="filters">
        <select id="f-cat">${options(state.meta.categories, cat, 'All types of work')}</select>
        <select id="f-parish">${options(state.meta.parishes, parish, 'All parishes')}</select>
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
      <h1>People offering their services</h1>
      <div class="filters"><select id="f-cat">${options(state.meta.categories, cat, 'All types of work')}</select></div>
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
              <div id="rv-err"></div><button class="btn" id="rv-send" style="margin-top:.75rem">Post review</button></div>`;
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
          <div id="ap-err"></div><button class="btn coral" id="ap-send" style="margin-top:.75rem">Apply</button></div>`;
      } else side = '<div class="card"><p>This job is no longer taking applications.</p></div>';
    } else if (me) {
      side = '<div class="card"><p class="meta">Customers can’t apply for jobs. Switch to a worker at the top right to try applying.</p></div>';
    } else {
      side = `<div class="card"><h2>Want this job?</h2><p>Make your profile so ${esc(j.customer.name.split(' ')[0])} can see your experience and reviews, then apply.</p>
        <a class="btn coral big" href="#/join?role=worker">Make my profile</a>
        <p class="meta" style="margin-top:.75rem">Or pick a sample worker in the “Viewing as” box at the top right.</p></div>`;
    }
    app.innerHTML = `
      <p><a href="#/${getMode() === 'hire' ? 'my-jobs' : 'work'}">← Back</a></p>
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
        <button class="btn coral" id="post">Post job</button>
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
    app.innerHTML = `<div class="section-head" style="margin-top:0"><h1>My jobs</h1><a class="btn coral" href="#/jobs/new">Post a job</a></div>
      <div class="grid">${jobs.map(jobCard).join('') || '<div class="card empty">You haven’t posted any jobs yet.</div>'}</div>`;
  }

  async function pageMyApplications() {
    const block = needUser('worker'); if (block) { app.innerHTML = block; return; }
    const { conversations } = await api('/conversations');
    const { jobs } = await api('/jobs?status=all');
    const mine = conversations.map((c) => ({ c, j: jobs.find((x) => x.id === c.jobId) })).filter((x) => x.j);
    app.innerHTML = `<h1>My applications</h1>
      <div class="grid">${mine.map(({ c, j }) => `<a class="card" href="#/jobs/${esc(j.id)}">
        <div>${statusPill(j.status)}${j.hiredWorkerId === state.me.id ? '<span class="pill green">You were chosen</span>' : ''}</div>
        <h3>${esc(j.title)}</h3><div class="meta">📅 ${fmtDate(j.date)} · ${esc(j.parish)}</div>
        <div class="meta">Last message ${ago(c.last.createdAt)}</div></a>`).join('') || '<div class="card empty">You haven’t applied for anything yet. <a href="#/work">Find jobs</a></div>'}</div>`;
  }

  async function pageMessages(jobId, workerId) {
    const block = needUser(); if (block) { app.innerHTML = block; return; }
    const { conversations } = await api('/conversations');
    let thread = '<div class="card empty">Pick a conversation on the left.</div>';
    if (jobId && workerId) {
      const t = await api(`/conversations/${encodeURIComponent(jobId)}/${encodeURIComponent(workerId)}`);
      thread = `<div class="card">
        <div class="person" style="margin-bottom:.75rem">${avatar(t.other, 44)}<div>
          <a href="#/people/${esc(t.other.id)}"><strong>${esc(t.other.name)}</strong></a>
          <div class="meta">About: <a href="#/jobs/${esc(t.job.id)}">${esc(t.job.title)}</a> · ${fmtDate(t.job.date)}</div></div></div>
        <div class="thread" id="thread">${t.messages.map((m) => `<div class="bubble ${m.senderId === state.me.id ? 'mine' : ''}">${esc(m.text)}<span class="time">${ago(m.createdAt)}</span></div>`).join('')}</div>
        <div class="composer"><textarea id="msg" placeholder="Write a message..."></textarea><button class="btn" id="send">Send</button></div>
        <div id="err"></div></div>`;
    }
    app.innerHTML = `<h1>Messages</h1><div class="inbox">
      <div class="card conv-list">${conversations.map((c) => `<a href="#/messages/${esc(c.jobId)}/${esc(c.workerId)}" class="${c.jobId === jobId && c.workerId === workerId ? 'active' : ''}">
        <div class="person">${avatar(c.other, 38)}<div style="min-width:0"><strong>${esc(c.other.name)}</strong>
        <div class="meta" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.jobTitle)}</div>
        <div class="meta" style="font-size:.8rem">${ago(c.last.createdAt)}</div></div></div></a>`).join('') || '<p class="meta">No conversations yet. They start when a worker applies for a job.</p>'}</div>
      <div>${thread}</div></div>`;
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

  function pageProfile() {
    const block = needUser(); if (block) { app.innerHTML = block; return; }
    const me = state.me; let photo = me.photo; const worker = me.role === 'worker';
    app.innerHTML = `
      <div class="card" style="max-width:760px;margin:0 auto">
        <h1>My profile</h1>
        <div class="person" style="margin:1rem 0"><span id="ph">${avatar(me, 96)}</span>
          <div><label for="photo" style="margin-top:0">Profile photo</label><input type="file" id="photo" accept="image/*">
          <button class="btn small ghost" id="rm-photo" style="margin-top:.4rem">Remove photo</button></div></div>
        <div class="row">
          <div><label for="name">Name</label><input id="name" value="${esc(me.name)}" maxlength="80"></div>
          <div><label for="parish">Parish</label><select id="parish">${options(state.meta.parishes, me.parish)}</select></div>
        </div>
        ${worker ? `<label for="headline">Headline <span class="hint">one line, e.g. “Babysitter & after-school help”</span></label>
          <input id="headline" value="${esc(me.headline)}" maxlength="120">
          <label>What work do you offer?</label>
          <div>${state.meta.categories.map((c) => `<label style="display:inline-flex;gap:.3rem;font-weight:400;margin:.2rem .8rem .2rem 0">
            <input type="checkbox" value="${esc(c)}" class="cat" style="width:auto"${me.categories.includes(c) ? ' checked' : ''}>${esc(c)}</label>`).join('')}</div>` : ''}
        <label for="bio">About me</label><textarea id="bio">${esc(me.bio)}</textarea>
        ${worker ? `<label for="bg">Background and experience</label><textarea id="bg">${esc(me.background)}</textarea>
          <label for="q">Qualifications <span class="hint">one per line</span></label><textarea id="q">${esc((me.qualifications || []).join('\n'))}</textarea>` : ''}
        <div id="err"></div>
        <button class="btn" id="save" style="margin-top:1rem">Save profile</button>
        <a class="btn ghost" href="#/people/${esc(me.id)}" style="margin-top:1rem">View my public profile</a>
      </div>`;
    document.getElementById('photo').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { photo = await resizeImage(f); document.getElementById('ph').innerHTML = avatar({ ...me, photo }, 96); }
      catch (err) { document.getElementById('err').innerHTML = errorBox(err.message); }
    };
    document.getElementById('rm-photo').onclick = () => { photo = null; document.getElementById('ph').innerHTML = avatar({ ...me, photo: null }, 96); };
    document.getElementById('save').onclick = async () => {
      const v = (id) => (document.getElementById(id) ? document.getElementById(id).value : '');
      try {
        const body = { name: v('name'), parish: v('parish'), bio: v('bio'), photo, headline: v('headline'), background: v('bg') };
        if (worker) { body.categories = [...document.querySelectorAll('.cat:checked')].map((x) => x.value); body.qualifications = v('q').split('\n'); }
        state.me = (await api('/profile', { method: 'PUT', body })).user;
        await loadPeople(); location.hash = '#/people/' + state.me.id;
      } catch (e) { document.getElementById('err').innerHTML = errorBox(e.message); }
    };
  }

  function pageJoin(params) {
    const role = params.get('role') === 'worker' ? 'worker' : 'customer';
    app.innerHTML = `
      <div class="card" style="max-width:560px;margin:0 auto">
        <h1>${role === 'worker' ? 'Make your profile' : 'Get started'}</h1>
        <p class="meta">Demo only: this just creates a sample profile, no password needed.</p>
        <label for="name">Your name</label><input id="name" maxlength="80">
        <label for="role">I want to...</label>
        <select id="role"><option value="customer"${role === 'customer' ? ' selected' : ''}>Get help (post jobs)</option><option value="worker"${role === 'worker' ? ' selected' : ''}>Offer my services (apply for jobs)</option></select>
        <label for="parish">Parish</label><select id="parish">${options(state.meta.parishes, 'Pembroke')}</select>
        <div id="err"></div><button class="btn coral" id="go" style="margin-top:1rem">Create profile</button>
      </div>`;
    document.getElementById('go').onclick = async () => {
      try {
        state.me = (await api('/signup', { method: 'POST', body: { name: document.getElementById('name').value, role: document.getElementById('role').value, parish: document.getElementById('parish').value } })).user;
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
    window.scrollTo(0, 0);
    try {
      if (parts[0] === 'work' || parts[0] === 'jobs' && !parts[1]) setMode('work');
      if (parts[0] === 'hire' || parts[0] === 'workers') setMode('hire');
      renderHeader();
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
