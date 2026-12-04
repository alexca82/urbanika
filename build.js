// Unisce src/ in dist/index.html (file unico, pronto da pubblicare). Uso: node build.js
const fs = require('fs'), path = require('path');
const d = path.join(__dirname, 'src');
const files = fs.readdirSync(d);
const js = files.filter(f => /^js_.*\.js$/.test(f)).sort().map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('\n');
const body = fs.readFileSync(path.join(d, 'body.html'), 'utf8');
const css = fs.readFileSync(path.join(d, 'style.css'), 'utf8');
const html = body.replace('/*CSS*/', css).replace('/*JS*/', js);
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
for (const f of fs.readdirSync(path.join(d, 'pwa'))) fs.copyFileSync(path.join(d, 'pwa', f), path.join(__dirname, 'dist', f));
console.log('dist/index.html', html.length, 'byte');
