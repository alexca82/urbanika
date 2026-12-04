const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(500);
  await p.fill('#ngName', 'T'); await p.click('#ngStart'); await p.click('#wStart').catch(() => {});
  const r = await p.evaluate(() => { const g = __quartieri, P = (t, a, b) => g.apply(t, g.plan(t, a, b));
    P('road',{x:52,y:65},{x:52,y:52}); P('road',{x:52,y:58},{x:68,y:58}); P('R',{x:53,y:59},{x:67,y:63}); P('I',{x:53,y:53},{x:62,y:57});
    for (let y = 52; y < 66; y++){ const pl = g.plan('power',{x:51,y},{x:51,y}); if (pl.ok.length){ g.apply('power',pl); break; } }
    g.S.money = 99999; for (let d = 0; d < 200; d++) g.dayTick();
    const o = {}; for (const t of ['incendio','alluvione','terremoto']){ o[t] = g.trigger(t); for (let d = 0; d < 8; d++) g.dayTick(); }
    return [o, g.S.money, document.getElementById('toast').textContent]; });
  console.log(JSON.stringify(r), 'errors', errs); await b.close();
})();
