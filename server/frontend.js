const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const files = fs.readdirSync(root).filter(name => (
  /^[a-z0-9-]+\.html$/.test(name) || name === 'styles.css' || name === 'app.js'
));

module.exports = { root, files };
