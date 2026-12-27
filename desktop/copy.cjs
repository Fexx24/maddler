// Puts the built game where the program looks for it.
const fs = require('node:fs'), path = require('node:path'), to = path.join(__dirname, 'game');
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, '../dist'), to, { recursive: true });
