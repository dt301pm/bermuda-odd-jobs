// Island Odd Jobs — demo server.
// Uses only what comes with Node.js (no extra downloads needed).
// Data is saved to data/db.json. Delete that file (or run `npm run reset`)
// to go back to the sample data.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { buildSeed } = require('./seed');

const PORT = Number(process.env.PORT) || 4300;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = process.env.DB_FILE || path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 2 * 1024 * 1024; // 2 MB (profile photos are resized in the browser)

const PARISHES = ['Devonshire', 'Hamilton', 'Paget', 'Pembroke', 'Sandys', 'Smith\'s', 'Southampton', 'St. George\'s', 'Warwick'];
const CATEGORIES = ['Babysitting', 'Cleaning', 'Events', 'Gardening', 'Handyman', 'Moving', 'Painting', 'Pet care', 'Tutoring', 'Other'];

// ---------- Data storage ----------
let db;
function loadDb() {
  if (process.argv.includes('--reset') && fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    db = buildSeed();
    saveDb();
    console.log('Loaded sample data.');
  } else {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    // Give the sample people the newer profile details if they were saved before those existed.
    const seedUsers = buildSeed().users;
    for (const u of db.users) {
      const s = seedUsers.find((x) => x.id === u.id && x.name === u.name);
      if (s && !u.ageGroup) { u.ageGroup = s.ageGroup; u.rightToWork = s.rightToWork; u.email = u.email || s.email; u.emailCopies = true; }
    }
  }
}
function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
function newId(prefix) { return prefix + (db.nextId++); }
function now() { return new Date().toISOString(); }

// ---------- Helpers ----------
function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
function fail(res, status, message) { send(res, status, { error: message }); }

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('bad_json')); }
    });
    req.on('error', reject);
  });
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
// DEMO ONLY: "who you are" is just a cookie holding a user id. There are no
// passwords. A real version needs proper sign-up and login.
function currentUser(req) {
  const id = cookies(req).demoUser;
  return db.users.find((u) => u.id === id) || null;
}

const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const userById = (id) => db.users.find((u) => u.id === id);

function ratingFor(workerId) {
  const rs = db.reviews.filter((r) => r.workerId === workerId);
  if (!rs.length) return { average: null, count: 0 };
  return { average: Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10, count: rs.length };
}
function publicUser(u) {
  if (!u) return null;
  const out = { id: u.id, role: u.role, name: u.name, parish: u.parish, headline: u.headline, categories: u.categories,
    bio: u.bio, background: u.background, qualifications: u.qualifications, photo: u.photo, joined: u.joined };
  if (u.role === 'worker') out.rating = ratingFor(u.id);
  if (u.business && u.business !== 'none' && u.businessName) { out.business = u.business; out.businessName = u.businessName; }
  return out;
}
// Everything, including private details (email, phone, age, guardian). Only ever sent to the person themselves.
function ownUser(u) {
  if (!u) return null;
  return { ...publicUser(u), email: u.email || '', phone: u.phone || '', ageGroup: u.ageGroup || '', dob: u.dob || '',
    guardianName: u.guardianName || '', guardianEmail: u.guardianEmail || '', guardianPhone: u.guardianPhone || '', rightToWork: !!u.rightToWork,
    business: u.business || 'none', businessName: u.businessName || '', emailCopies: u.emailCopies !== false };
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isPhoto = (p) => typeof p === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(p);
// Personal and legal details, shared by sign-up and the profile page.
function applyDetails(u, body) {
  if ('email' in body) u.email = str(body.email, 120);
  if ('phone' in body) u.phone = str(body.phone, 40);
  if (body.ageGroup === 'adult' || body.ageGroup === 'under18') u.ageGroup = body.ageGroup;
  if ('dob' in body) u.dob = /^\d{4}-\d{2}-\d{2}$/.test(body.dob || '') ? body.dob : '';
  if ('guardianName' in body) u.guardianName = str(body.guardianName, 80);
  if ('guardianEmail' in body) u.guardianEmail = str(body.guardianEmail, 120);
  if ('guardianPhone' in body) u.guardianPhone = str(body.guardianPhone, 40);
  if ('rightToWork' in body) u.rightToWork = !!body.rightToWork;
  if (['none', 'own', 'employee'].includes(body.business)) u.business = body.business;
  if ('businessName' in body) u.businessName = str(body.businessName, 120);
  if ('emailCopies' in body) u.emailCopies = !!body.emailCopies;
}
function signupProblem(body, role) {
  if (!EMAIL_RE.test(str(body.email, 120))) return 'Please enter a valid email address';
  if (body.ageGroup !== 'adult' && body.ageGroup !== 'under18') return 'Please tell us if you are over or under 18';
  if (body.ageGroup === 'under18') {
    if (role !== 'worker') return 'Under-18s can only sign up to offer their services';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dob || '')) return 'Please enter your date of birth';
    if (!str(body.guardianName)) return 'Please give your parent or guardian’s name';
    if (!EMAIL_RE.test(str(body.guardianEmail, 120))) return 'Please give your parent or guardian’s email address';
    if (!str(body.guardianPhone)) return 'Please give your parent or guardian’s phone number';
  }
  if (role === 'worker' && !isPhoto(body.photo)) return 'Please add a photo of yourself, so customers can see who they are hiring';
  if (role === 'worker' && !body.rightToWork) return 'You need to confirm you are legally allowed to work or seek work in Bermuda';
  return '';
}
function jobView(j) {
  return { ...j, customer: publicUser(userById(j.customerId)),
    applicationCount: db.applications.filter((a) => a.jobId === j.id).length };
}

// ---------- API routes ----------
async function api(req, res, url) {
  const me = currentUser(req);
  const parts = url.pathname.split('/').filter(Boolean).slice(1); // drop "api"
  const method = req.method;
  const body = method === 'POST' || method === 'PUT' ? await readBody(req) : {};

  // --- Demo "log in as" ---
  if (parts[0] === 'meta' && method === 'GET') return send(res, 200, { parishes: PARISHES, categories: CATEGORIES });
  if (parts[0] === 'me' && method === 'GET') return send(res, 200, { user: ownUser(me) });
  if (parts[0] === 'switch-user' && method === 'POST') {
    const u = userById(body.userId);
    if (!u) return fail(res, 404, 'User not found');
    res.setHeader('Set-Cookie', `demoUser=${encodeURIComponent(u.id)}; Path=/; HttpOnly; SameSite=Lax`);
    return send(res, 200, { user: ownUser(u) });
  }
  if (parts[0] === 'logout' && method === 'POST') {
    res.setHeader('Set-Cookie', 'demoUser=; Path=/; Max-Age=0; SameSite=Lax');
    return send(res, 200, { ok: true });
  }
  if (parts[0] === 'signup' && method === 'POST') {
    const name = str(body.name, 80);
    const role = body.role === 'worker' ? 'worker' : 'customer';
    if (!name) return fail(res, 400, 'Please enter your name');
    const problem = signupProblem(body, role);
    if (problem) return fail(res, 400, problem);
    const u = { id: newId('u'), role, name, parish: PARISHES.includes(body.parish) ? body.parish : 'Pembroke',
      headline: '', categories: [], bio: '', background: '', qualifications: [], photo: isPhoto(body.photo) ? body.photo : null, joined: now() };
    applyDetails(u, body);
    db.users.push(u); saveDb();
    res.setHeader('Set-Cookie', `demoUser=${encodeURIComponent(u.id)}; Path=/; HttpOnly; SameSite=Lax`);
    return send(res, 201, { user: ownUser(u) });
  }

  // --- People ---
  if (parts[0] === 'users' && method === 'GET' && !parts[1]) {
    let list = db.users;
    if (url.searchParams.get('role')) list = list.filter((u) => u.role === url.searchParams.get('role'));
    const cat = url.searchParams.get('category');
    if (cat) list = list.filter((u) => (u.categories || []).includes(cat));
    return send(res, 200, { users: list.map(publicUser) });
  }
  if (parts[0] === 'users' && parts[1] && method === 'GET') {
    const u = userById(parts[1]);
    if (!u) return fail(res, 404, 'Profile not found');
    const reviews = db.reviews.filter((r) => r.workerId === u.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({ ...r, customer: publicUser(userById(r.customerId)), job: db.jobs.find((j) => j.id === r.jobId) || null }));
    return send(res, 200, { user: publicUser(u), reviews });
  }
  if (parts[0] === 'profile' && method === 'PUT') {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    me.name = str(body.name, 80) || me.name;
    if (PARISHES.includes(body.parish)) me.parish = body.parish;
    me.headline = str(body.headline, 120);
    me.bio = str(body.bio);
    me.background = str(body.background);
    me.qualifications = Array.isArray(body.qualifications) ? body.qualifications.map((q) => str(q, 200)).filter(Boolean).slice(0, 20) : me.qualifications;
    me.categories = Array.isArray(body.categories) ? body.categories.filter((c) => CATEGORIES.includes(c)) : me.categories;
    // People offering services must keep a photo, so they can swap it but not remove it.
    if (body.photo === null && me.role !== 'worker') me.photo = null;
    else if (isPhoto(body.photo)) me.photo = body.photo;
    applyDetails(me, body);
    saveDb();
    return send(res, 200, { user: ownUser(me) });
  }

  if (parts[0] === 'profile' && method === 'DELETE') {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    // Remove the person and everything tied to them: their jobs, applications, messages and reviews.
    const myJobs = new Set(db.jobs.filter((j) => j.customerId === me.id).map((j) => j.id));
    db.jobs = db.jobs.filter((j) => !myJobs.has(j.id));
    db.jobs.forEach((j) => { if (j.hiredWorkerId === me.id) { j.hiredWorkerId = null; if (j.status === 'filled') j.status = 'open'; } });
    db.applications = db.applications.filter((a) => a.workerId !== me.id && !myJobs.has(a.jobId));
    db.messages = db.messages.filter((m) => m.workerId !== me.id && m.senderId !== me.id && !myJobs.has(m.jobId));
    db.reviews = db.reviews.filter((r) => r.workerId !== me.id && r.customerId !== me.id && !myJobs.has(r.jobId));
    db.users = db.users.filter((u) => u.id !== me.id);
    saveDb();
    res.setHeader('Set-Cookie', 'demoUser=; Path=/; Max-Age=0; SameSite=Lax');
    return send(res, 200, { ok: true });
  }

  // --- Jobs ---
  if (parts[0] === 'jobs' && !parts[1] && method === 'GET') {
    let list = db.jobs.slice();
    const status = url.searchParams.get('status') || 'open';
    if (status !== 'all') list = list.filter((j) => j.status === status);
    const cat = url.searchParams.get('category'); if (cat) list = list.filter((j) => j.category === cat);
    const parish = url.searchParams.get('parish'); if (parish) list = list.filter((j) => j.parish === parish);
    const mine = url.searchParams.get('mine');
    if (mine && me) list = db.jobs.filter((j) => j.customerId === me.id);
    list.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    return send(res, 200, { jobs: list.map(jobView) });
  }
  if (parts[0] === 'jobs' && !parts[1] && method === 'POST') {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    if (me.role !== 'customer') return fail(res, 403, 'Only customers can post jobs');
    const title = str(body.title, 120);
    const date = str(body.date, 10);
    if (!title) return fail(res, 400, 'Please give the job a title');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(res, 400, 'Please choose a date');
    const time = (t) => (/^\d{2}:\d{2}$/.test(t || '') ? t : '');
    let pay = null;
    if (body.pay !== undefined && body.pay !== null && body.pay !== '') {
      pay = Number(body.pay);
      if (!Number.isFinite(pay) || pay < 0 || pay > 100000) return fail(res, 400, 'Pay must be a sensible number');
      pay = Math.round(pay * 100) / 100;
    }
    const job = { id: newId('j'), customerId: me.id, title, category: CATEGORIES.includes(body.category) ? body.category : 'Other',
      description: str(body.description), parish: PARISHES.includes(body.parish) ? body.parish : me.parish,
      date, startTime: time(body.startTime), endTime: time(body.endTime), pay, status: 'open', hiredWorkerId: null, createdAt: now() };
    db.jobs.push(job); saveDb();
    return send(res, 201, { job: jobView(job) });
  }
  if (parts[0] === 'jobs' && parts[1] && !parts[2] && method === 'GET') {
    const job = db.jobs.find((j) => j.id === parts[1]);
    if (!job) return fail(res, 404, 'Job not found');
    const out = { job: jobView(job), hiredWorker: publicUser(userById(job.hiredWorkerId)), review: db.reviews.find((r) => r.jobId === job.id) || null };
    if (me && me.id === job.customerId) {
      out.applications = db.applications.filter((a) => a.jobId === job.id).map((a) => ({ ...a, worker: publicUser(userById(a.workerId)) }));
    } else if (me) {
      out.myApplication = db.applications.find((a) => a.jobId === job.id && a.workerId === me.id) || null;
    }
    return send(res, 200, out);
  }
  if (parts[0] === 'jobs' && parts[1] && parts[2] === 'apply' && method === 'POST') {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    if (me.role !== 'worker') return fail(res, 403, 'Only workers can apply for jobs');
    const job = db.jobs.find((j) => j.id === parts[1]);
    if (!job) return fail(res, 404, 'Job not found');
    if (job.status !== 'open') return fail(res, 400, 'This job is no longer taking applications');
    if (db.applications.some((a) => a.jobId === job.id && a.workerId === me.id)) return fail(res, 400, 'You have already applied');
    const message = str(body.message, 1000);
    if (!message) return fail(res, 400, 'Please write a short message to the customer');
    const app = { id: newId('a'), jobId: job.id, workerId: me.id, message, createdAt: now() };
    db.applications.push(app);
    db.messages.push({ id: newId('m'), jobId: job.id, workerId: me.id, senderId: me.id, text: message, createdAt: app.createdAt });
    saveDb();
    return send(res, 201, { application: app });
  }
  if (parts[0] === 'jobs' && parts[1] && parts[2] === 'hire' && method === 'POST') {
    const job = db.jobs.find((j) => j.id === parts[1]);
    if (!job) return fail(res, 404, 'Job not found');
    if (!me || me.id !== job.customerId) return fail(res, 403, 'Only the person who posted this job can do that');
    if (job.status !== 'open') return fail(res, 400, 'This job is no longer open');
    if (!db.applications.some((a) => a.jobId === job.id && a.workerId === body.workerId)) return fail(res, 400, 'That person has not applied');
    job.hiredWorkerId = body.workerId; job.status = 'filled'; saveDb();
    return send(res, 200, { job: jobView(job) });
  }
  if (parts[0] === 'jobs' && parts[1] && parts[2] === 'close' && method === 'POST') {
    const job = db.jobs.find((j) => j.id === parts[1]);
    if (!job) return fail(res, 404, 'Job not found');
    if (!me || me.id !== job.customerId) return fail(res, 403, 'Only the person who posted this job can do that');
    job.status = 'closed'; saveDb();
    return send(res, 200, { job: jobView(job) });
  }
  if (parts[0] === 'jobs' && parts[1] && parts[2] === 'review' && method === 'POST') {
    const job = db.jobs.find((j) => j.id === parts[1]);
    if (!job) return fail(res, 404, 'Job not found');
    if (!me || me.id !== job.customerId) return fail(res, 403, 'Only the person who posted this job can review it');
    if (!job.hiredWorkerId) return fail(res, 400, 'Choose who did the job before leaving a review');
    if (db.reviews.some((r) => r.jobId === job.id)) return fail(res, 400, 'You have already reviewed this job');
    const rating = Math.round(Number(body.rating));
    if (!(rating >= 1 && rating <= 5)) return fail(res, 400, 'Please choose 1 to 5 stars');
    const review = { id: newId('r'), workerId: job.hiredWorkerId, customerId: me.id, jobId: job.id, rating, text: str(body.text, 1500), createdAt: now() };
    db.reviews.push(review); saveDb();
    return send(res, 201, { review });
  }

  // --- Messages ---
  if (parts[0] === 'conversations' && !parts[1] && method === 'GET') {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    const convs = new Map();
    db.messages.forEach((m) => {
      const job = db.jobs.find((j) => j.id === m.jobId);
      if (!job) return;
      if (m.workerId !== me.id && job.customerId !== me.id) return;
      const key = m.jobId + ':' + m.workerId;
      const prev = convs.get(key);
      if (!prev || prev.last.createdAt < m.createdAt) {
        const other = me.id === m.workerId ? userById(job.customerId) : userById(m.workerId);
        convs.set(key, { jobId: job.id, workerId: m.workerId, jobTitle: job.title, other: publicUser(other), last: m });
      }
    });
    const list = [...convs.values()].sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
    return send(res, 200, { conversations: list });
  }
  if (parts[0] === 'conversations' && parts[1] && parts[2]) {
    if (!me) return fail(res, 401, 'Please choose who you are first');
    const job = db.jobs.find((j) => j.id === parts[1]);
    const worker = userById(parts[2]);
    if (!job || !worker) return fail(res, 404, 'Conversation not found');
    if (me.id !== job.customerId && me.id !== worker.id) return fail(res, 403, 'This is not your conversation');
    if (!db.applications.some((a) => a.jobId === job.id && a.workerId === worker.id)) return fail(res, 404, 'Conversation not found');
    if (method === 'POST') {
      const text = str(body.text, 2000);
      if (!text) return fail(res, 400, 'Message is empty');
      db.messages.push({ id: newId('m'), jobId: job.id, workerId: worker.id, senderId: me.id, text, createdAt: now() });
      saveDb();
    }
    const msgs = db.messages.filter((m) => m.jobId === job.id && m.workerId === worker.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const other = me.id === worker.id ? userById(job.customerId) : worker;
    return send(res, 200, { job: jobView(job), other: publicUser(other), worker: publicUser(worker), messages: msgs });
  }

  return fail(res, 404, 'Not found');
}

// ---------- Static files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      // Unknown paths fall back to the app page
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
        res.writeHead(e2 ? 404 : 200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' }); res.end(html || 'Not found');
      });
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

// Only people on this computer or the same home Wi-Fi may use the app.
// Anyone else (the wider internet) is turned away.
function isLocalAddress(addr) {
  const a = String(addr || '').replace(/^::ffff:/, '');
  if (a === '::1' || a.startsWith('127.')) return true;
  if (a.startsWith('10.') || a.startsWith('192.168.') || a.startsWith('169.254.')) return true;
  const m = a.match(/^172\.(\d+)\./); if (m && +m[1] >= 16 && +m[1] <= 31) return true;
  return /^(f[cd]|fe80:)/i.test(a);
}
function wifiAddresses() {
  return Object.values(require('os').networkInterfaces()).flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal && n.address.startsWith('192.168.'))
    .map((n) => n.address);
}

function createServer() {
  return http.createServer(async (req, res) => {
    if (!isLocalAddress(req.socket.remoteAddress)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      return res.end('This app only works on your home network.');
    }
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      return serveStatic(req, res, url);
    } catch (e) {
      if (e.message === 'too_large') return fail(res, 413, 'That is too big to upload');
      if (e.message === 'bad_json') return fail(res, 400, 'Bad request');
      console.error(e);
      return fail(res, 500, 'Something went wrong');
    }
  });
}

loadDb();
if (require.main === module) {
  // 0.0.0.0 lets phones on the same Wi-Fi connect; isLocalAddress() keeps everyone else out.
  createServer().listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('  Island Odd Jobs demo is running.');
    console.log(`  Open this in your web browser:  http://localhost:${PORT}`);
    for (const ip of wifiAddresses()) console.log(`  On your phone (same Wi-Fi):     http://${ip}:${PORT}`);
    console.log('  To stop it, close this window (or press Ctrl + C).');
    console.log('');
  });
}

module.exports = { createServer };
