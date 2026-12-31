const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createApiApp } = require('../server/api');
const app = require('../server');
const { files } = require('../server/frontend');
const vercelHandler = require('../api/health');

async function withServer(handler, callback) {
  const server = handler.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    await callback(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('health reports a successful database check without caching', async () => {
  await withServer(createApiApp(async () => {}), async base => {
    const response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { status: 'ok' });
  });
});

test('health does not disclose database errors', async () => {
  await withServer(createApiApp(async () => { throw new Error('sensitive database error'); }), async base => {
    const response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: 'unavailable' });
  });
});

test('shop data APIs require authentication and use optimistic versions', async () => {
  const previous = {
    username: process.env.SHOP_USERNAME,
    password: process.env.SHOP_PASSWORD,
    secret: process.env.SESSION_SECRET
  };
  Object.assign(process.env, {
    SHOP_USERNAME: 'shop-owner',
    SHOP_PASSWORD: 'test-password',
    SESSION_SECRET: 'test-session-secret-that-is-long-enough'
  });
  let version = 1;
  const data = { products: [], customers: [], credits: [], entries: [], sales: [], settings: {} };
  const store = {
    readShopData: async () => ({ data, version }),
    writeShopData: async (next, expected) => {
      if (expected !== version) return null;
      version++;
      Object.assign(data, next);
      return version;
    },
    migrateShopData: async migrated => {
      Object.assign(data, migrated);
      version++;
      return version;
    }
  };
  try {
    await withServer(createApiApp(async () => {}, store), async base => {
      const denied = await fetch(`${base}/api/data`);
      assert.equal(denied.status, 401);

      const badLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'shop-owner', password: 'wrong-password' })
      });
      assert.equal(badLogin.status, 401);

      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'shop-owner', password: 'test-password' })
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie').split(';')[0];

      const crossOrigin = await fetch(`${base}/api/data`, {
        method: 'PUT',
        headers: { Cookie: cookie, Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1, data })
      });
      assert.equal(crossOrigin.status, 403);

      const loaded = await fetch(`${base}/api/data`, { headers: { Cookie: cookie } });
      assert.equal(loaded.status, 200);
      assert.equal((await loaded.json()).version, 1);

      const updated = await fetch(`${base}/api/data`, {
        method: 'PUT',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1, data: { ...data, products: [{ id: 'one' }] } })
      });
      assert.equal(updated.status, 200);
      assert.equal((await updated.json()).version, 2);

      const stale = await fetch(`${base}/api/data`, {
        method: 'PUT',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1, data })
      });
      assert.equal(stale.status, 409);

      const migrated = await fetch(`${base}/api/data/migrate`, {
        method: 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      });
      assert.equal(migrated.status, 200);
      assert.equal((await migrated.json()).version, 3);
    });
  } finally {
    for (const [key, value] of Object.entries({
      SHOP_USERNAME: previous.username,
      SHOP_PASSWORD: previous.password,
      SESSION_SECRET: previous.secret
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('Vercel health handler responds when database is not configured', async () => {
  const original = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try {
    await withServer(vercelHandler, async base => {
      const response = await fetch(`${base}/api/health`);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { status: 'unavailable' });
    });
  } finally {
    if (original !== undefined) process.env.DATABASE_URL = original;
  }
});

test('local server serves frontend files but not backend or configuration', async () => {
  await withServer(app, async base => {
    for (const file of ['/', ...files.map(name => `/${name}`)]) {
      const response = await fetch(`${base}${file}`);
      assert.equal(response.status, 200, file);
    }
    for (const file of ['/package.json', '/.env', '/server/database.js']) {
      assert.equal((await fetch(`${base}${file}`)).status, 404, file);
    }
  });
});
