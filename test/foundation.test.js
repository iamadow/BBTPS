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
