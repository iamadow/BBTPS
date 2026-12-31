const express = require('express');
const { checkDatabase } = require('./database');

function createApiApp(databaseCheck = checkDatabase) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', async (req, res) => {
    try {
      await databaseCheck();
      res.set('Cache-Control', 'no-store').json({ status: 'ok' });
    } catch {
      res.set('Cache-Control', 'no-store').status(503).json({ status: 'unavailable' });
    }
  });
  return app;
}

module.exports = { createApiApp };
