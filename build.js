// Builds public/index.html (the single-file game) from src/shell.html, src/sim.js and src/client.js.
// Usage: node build.js [extra output path ...]
'use strict';
const fs = require('fs');
const path = require('path');
const S = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const sim = S('sim.js').replace("if(typeof module!=='undefined')module.exports=SIM;", '');
const html = S('shell.html').replace('/*SIM*/', () => sim).replace('/*CLIENT*/', () => S('client.js'));
for (const out of [path.join(__dirname, 'public', 'index.html'), ...process.argv.slice(2)]) fs.writeFileSync(out, html);
console.log('built', html.length, 'bytes');
