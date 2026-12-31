const express = require('express');
const path = require('node:path');
const { createApiApp } = require('./api');
const { root, files } = require('./frontend');

const app = createApiApp();
app.get('/', (req, res) => res.sendFile(path.join(root, 'index.html')));
for (const file of files) {
  app.get(`/${file}`, (req, res) => res.sendFile(path.join(root, file)));
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Listening on port ${port}`));
}

module.exports = app;
