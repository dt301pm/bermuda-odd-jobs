// Quick end-to-end check of the main flow using a throwaway copy of the data.
const os = require('os'); const path = require('path'); const fs = require('fs'); const assert = require('assert');
process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'boj-')), 'db.json');
const { createServer } = require('../server');

(async () => {
  const server = createServer().listen(0); await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const jar = {};
  async function call(who, method, p, body) {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: jar[who] || '' }, body: body ? JSON.stringify(body) : undefined });
    const sc = res.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  }
  await call('cust', 'POST', '/switch-user', { userId: 'c1' });
  await call('work', 'POST', '/switch-user', { userId: 'u5' });

  let r = await call('work', 'POST', '/jobs', { title: 'x', date: '2030-01-01' });
  assert.strictEqual(r.status, 403, 'workers cannot post jobs');

  r = await call('cust', 'POST', '/jobs', { title: 'Babysitter Saturday', category: 'Babysitting', date: '2030-01-05', startTime: '20:00', endTime: '23:00', pay: '60' });
  assert.strictEqual(r.status, 201); const jobId = r.data.job.id; assert.strictEqual(r.data.job.pay, 60);

  r = await call('work', 'POST', `/jobs/${jobId}/apply`, { message: 'I can help!' });
  assert.strictEqual(r.status, 201);
  r = await call('work', 'POST', `/jobs/${jobId}/apply`, { message: 'again' });
  assert.strictEqual(r.status, 400, 'no double applying');

  r = await call('cust', 'POST', `/conversations/${jobId}/u5`, { text: 'Great, see you then. Address is 1 Front St.' });
  assert.strictEqual(r.data.messages.length, 2);
  r = await call('work', 'GET', `/conversations/${jobId}/u5`);
  assert.strictEqual(r.data.messages[1].senderId, 'c1');

  await call('other', 'POST', '/switch-user', { userId: 'u1' });
  r = await call('other', 'GET', `/conversations/${jobId}/u5`);
  assert.strictEqual(r.status, 403, 'others cannot read the conversation');

  r = await call('cust', 'POST', `/jobs/${jobId}/review`, { rating: 5, text: 'x' });
  assert.strictEqual(r.status, 400, 'must choose someone before reviewing');
  r = await call('cust', 'POST', `/jobs/${jobId}/hire`, { workerId: 'u5' });
  assert.strictEqual(r.data.job.status, 'filled');
  r = await call('cust', 'POST', `/jobs/${jobId}/hire`, { workerId: 'u5' });
  assert.strictEqual(r.status, 400, 'cannot re-hire on a filled job');
  r = await call('cust', 'POST', `/jobs/${jobId}/review`, { rating: 4, text: 'Lovely' });
  assert.strictEqual(r.status, 201);
  r = await call('cust', 'GET', '/users/u5');
  assert.strictEqual(r.data.user.rating.count, 1); assert.strictEqual(r.data.reviews[0].text, 'Lovely');

  console.log('All checks passed.');
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
