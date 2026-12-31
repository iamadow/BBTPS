const express = require('express');
const { checkDatabase, migrateShopData, readShopData, writeShopData } = require('./database');
const {
  authenticated,
  clearSessionCookie,
  configured,
  credentialsMatch,
  setSessionCookie
} = require('./auth');

const loginAttempts = new Map();

function validData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!['products', 'customers', 'credits', 'entries', 'sales'].every(
    key => Array.isArray(data[key]) && data[key].length <= 100000
  )) return false;
  if (data.settings !== undefined && (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings))) {
    return false;
  }
  try {
    return Buffer.byteLength(JSON.stringify(data)) <= 10 * 1024 * 1024;
  } catch {
    return false;
  }
}

function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== `${req.protocol}://${req.get('host')}`) {
        return res.status(403).json({ error: 'Request origin rejected' });
      }
    } catch {
      return res.status(403).json({ error: 'Request origin rejected' });
    }
  }
  next();
}

function createApiApp(databaseCheck = checkDatabase, store = { migrateShopData, readShopData, writeShopData }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use('/api', express.json({ limit: '12mb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', async (req, res) => {
    try {
      await databaseCheck();
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.get('/api/auth/session', (req, res) => {
    if (!configured()) return res.status(503).json({ error: 'Login is not configured' });
    if (!authenticated(req)) return res.status(401).json({ authenticated: false });
    res.json({ authenticated: true });
  });
  app.post('/api/auth/login', sameOrigin, (req, res) => {
    if (!configured()) return res.status(503).json({ error: 'Login is not configured' });
    const key = req.ip;
    const now = Date.now();
    const previous = loginAttempts.get(key);
    if (previous && previous.until > now && previous.count >= 5) {
      return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    }
    if (!credentialsMatch(req.body?.username, req.body?.password)) {
      const attempts = previous && previous.until > now ? previous : { count: 0, until: now + 15 * 60 * 1000 };
      attempts.count++;
      loginAttempts.set(key, attempts);
      return res.status(401).json({ error: 'Incorrect username or password' });
    }
    loginAttempts.delete(key);
    setSessionCookie(req, res);
    res.json({ authenticated: true });
  });
  app.post('/api/auth/logout', sameOrigin, (req, res) => {
    clearSessionCookie(req, res);
    res.status(204).end();
  });
  app.use('/api/data', (req, res, next) => {
    if (!configured()) return res.status(503).json({ error: 'Login is not configured' });
    if (!authenticated(req)) return res.status(401).json({ error: 'Authentication required' });
    next();
  });
  app.get('/api/data', async (req, res) => {
    try {
      res.json(await store.readShopData());
    } catch {
      res.status(503).json({ error: 'Shop data is unavailable' });
    }
  });
  app.put('/api/data', sameOrigin, async (req, res) => {
    const { data, version } = req.body || {};
    if (!validData(data) || !Number.isSafeInteger(version) || version < 1) {
      return res.status(400).json({ error: 'Invalid shop data or version' });
    }
    try {
      const nextVersion = await store.writeShopData(data, version);
      if (nextVersion === null) return res.status(409).json({ error: 'Shop data changed elsewhere. Reload before saving.' });
      res.json({ version: nextVersion });
    } catch {
      res.status(503).json({ error: 'Shop data could not be saved' });
    }
  });
  app.post('/api/data/migrate', sameOrigin, async (req, res) => {
    if (!validData(req.body?.data)) return res.status(400).json({ error: 'Invalid migration data' });
    try {
      const version = await store.migrateShopData(req.body.data);
      if (version === null) return res.status(409).json({ error: 'Migration was already completed or the shop has data.' });
      res.json({ version });
    } catch {
      res.status(503).json({ error: 'Shop data could not be migrated' });
    }
  });
  app.use((error, req, res, next) => {
    if (error instanceof SyntaxError || error.type === 'entity.too.large') {
      return res.status(error.type === 'entity.too.large' ? 413 : 400).json({ error: 'Invalid request body' });
    }
    next(error);
  });
  return app;
}

module.exports = { createApiApp };
