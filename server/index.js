const express = require('express');
const { createApiApp } = require('./api');
const { root, files } = require('./frontend');

const app = createApiApp();
const frontendPaths = new Set(['/', ...files.map(file => `/${file}`)]);
const serveFrontend = express.static(root);
app.use((req, res, next) => {
  if (!frontendPaths.has(req.path)) return next();
  return serveFrontend(req, res, next);
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Listening on port ${port}`));
}

module.exports = app;
