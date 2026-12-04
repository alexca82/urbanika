// Bilanciamento: città fissa simulata 540 giorni per livello e aliquota, senza interventi. Uso: node build.js && node tests/balance.js
const { chromium } = require('playwright');
// Prima della revisione algoritmi (pop media / fine cassa media): facile 7%: 1337/58108, 12%: 853/58850; normale 7%: 891/13351, 12%: 542/13935; difficile 7%: 765/-615, 12%: 329/807 (con rosso in 4 casi su 9)
const PRIMA = { 'facile tasse 7%': 1337, 'facile tasse 12%': 853, 'normale tasse 7%': 891, 'normale tasse 12%': 542, 'difficile tasse 7%': 765, 'difficile tasse 12%': 329 };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(400);
  const rows = await p.evaluate(() => {
    const out = [];
    for (const dk of ['facile', 'normale', 'difficile']) for (const tax of [7, 9, 12]) for (const seed of [1, 2, 3]) {
      S = newCity(1000 + seed, { scenario: 'pianura', diff: dk }); applyDiff(S); S.tax = tax; rand = mulberry32(seed * 77);
      refreshAll();
      const P = (t, a, b) => apply(t, plan(t, a, b));
      P('road', { x: 52, y: 65 }, { x: 52, y: 52 }); P('road', { x: 52, y: 58 }, { x: 68, y: 58 }); P('road', { x: 68, y: 52 }, { x: 68, y: 68 });
      P('R', { x: 53, y: 59 }, { x: 67, y: 63 }); P('I', { x: 53, y: 53 }, { x: 62, y: 57 }); P('C', { x: 63, y: 53 }, { x: 67, y: 57 });
      P('R', { x: 53, y: 65 }, { x: 67, y: 67 }); P('park', { x: 60, y: 60 }, { x: 61, y: 61 });
      for (let y = 52; y < 66; y++) { const pl = plan('power', { x: 51, y }, { x: 51, y }); if (pl.ok.length) { apply('power', pl); break; } }
      P('police', {x:0,y:0}, {x:54,y:58}); P('fire', {x:0,y:0}, {x:56,y:58}); 
      let min = 1e9, red = 0; const m0 = S.money;
      for (let d = 0; d < 540; d++) { dayTick(); if (S.money < min) min = S.money; if (S.money < 0) red++; }
      out.push({ dk, tax, seed, start: m0, end: Math.round(S.money), min: Math.round(min), red, pop: S.stats.pop });
    }
    return out;
  });
  const agg = {};
  for (const r of rows) { const k = r.dk + ' tasse ' + r.tax + '%'; (agg[k] ||= []).push(r); }
  for (const [k, a] of Object.entries(agg)) console.log(k.padEnd(20), 'fine', a.map(r => r.end).join('/').padEnd(24), 'min', Math.min(...a.map(r => r.min)), 'giorni rosso', a.map(r => r.red).join('/'), 'pop', a.map(r => r.pop).join('/'), PRIMA[k] ? '(prima ' + PRIMA[k] + ')' : '');
  console.log('errori', errs); await b.close();
})();
