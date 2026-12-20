// Inline scripts and data into one self-contained page: dist/index.html
const fs = require('fs'), path = require('path');
const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f));
const data = `window.__TORSO_DATA__={meta:${src('data.json')},bin:"${src('data.bin').toString('base64')}"};`;
const people = `window.__PEOPLE__=${src('people.json')};`;
let html = src('index.html').toString();
html = html.replace('<script src="core.js"></script>', () => `<script>${data}</script>\n<script>${people}</script>\n<script>${src('core.js')}</script>`)
  .replace('<script src="gpucloth.js"></script>', () => `<script>${src('gpucloth.js')}</script>`)
  .replace('<script src="app.js"></script>', () => `<script>${src('app.js')}</script>`);
fs.mkdirSync(path.join(__dirname, '../dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../dist/index.html'), html);
fs.writeFileSync(path.join(__dirname, '../dist/data.b64.txt'), src('data.bin').toString('base64'));
console.log('dist/index.html', (html.length / 1e6).toFixed(2) + ' MB');
