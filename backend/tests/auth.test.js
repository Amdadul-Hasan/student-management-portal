process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

test('login with correct credentials succeeds and sets session', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = request.agent(app);

  const loginRes = await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });
  assert.equal(loginRes.status, 200);

  const meRes = await agent.get('/api/me');
  assert.equal(meRes.body.isAdmin, true);
  db.close();
});

test('login with wrong password fails', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).post('/api/login').send({ username: 'prof', password: 'wrong' });
  assert.equal(res.status, 401);
  db.close();
});

test('GET /api/me without login reports isAdmin false', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).get('/api/me');
  assert.equal(res.body.isAdmin, false);
  db.close();
});

test('logout clears the session', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const agent = request.agent(app);
  await agent.post('/api/login').send({ username: 'prof', password: 'secret123' });
  await agent.post('/api/logout');
  const meRes = await agent.get('/api/me');
  assert.equal(meRes.body.isAdmin, false);
  db.close();
});

test('login with empty-string username and password fails', async () => {
  const db = createDb(':memory:');
  const app = createApp(db);
  const res = await request(app).post('/api/login').send({ username: '', password: '' });
  assert.equal(res.status, 401);
  db.close();
});

test('app rejects load when ADMIN_USERNAME is unset', async () => {
  // Clear the env var and try to reload the module
  const savedUsername = process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_USERNAME;

  try {
    // Clear require cache for the auth routes module
    delete require.cache[require.resolve('../src/routes/auth')];

    // Attempting to require should throw
    assert.throws(() => {
      require('../src/routes/auth');
    }, /ADMIN_USERNAME/);
  } finally {
    // Restore env var and reload module
    process.env.ADMIN_USERNAME = savedUsername;
    delete require.cache[require.resolve('../src/routes/auth')];
    // Re-require to restore clean state for next tests
    require('../src/routes/auth');
  }
});

test('app rejects load when ADMIN_PASSWORD is unset', async () => {
  // Clear the env var and try to reload the module
  const savedPassword = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;

  try {
    // Clear require cache for the auth routes module
    delete require.cache[require.resolve('../src/routes/auth')];

    // Attempting to require should throw
    assert.throws(() => {
      require('../src/routes/auth');
    }, /ADMIN_PASSWORD/);
  } finally {
    // Restore env var and reload module
    process.env.ADMIN_PASSWORD = savedPassword;
    delete require.cache[require.resolve('../src/routes/auth')];
    // Re-require to restore clean state for next tests
    require('../src/routes/auth');
  }
});
