const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(500);
  await p.fill('#ngName', 'T'); await p.click('#ngStart'); await p.click('#wStart').catch(() => {});
  const r = await p.evaluate(() => { const g = __quartieri, P = (t, a, b) => g.apply(t, g.plan(t, a, b));
    P('road',{x:52,y:65},{x:52,y:52}); P('R',{x:53,y:59},{x:60,y:63});
    for (let y = 52; y < 66; y++){ const pl = g.plan('power',{x:51,y},{x:51,y}); if (pl.ok.length){ g.apply('power',pl); break; } }
    g.S.money = 999999; const o = {};
    const tryB = (x, y) => { const n = g.S.tiles.filter(t => t === 25).length; P('university', {x,y}, {x,y}); return g.S.tiles.filter(t => t === 25).length - n; };
    g.S.stats.pop = 1000; o.sotto = tryB(54, 54); o.toastSotto = document.getElementById('toast').textContent;
    g.S.stats.pop = 60000; o.ok = tryB(54, 54); g.S.stats.pop = 60000; o.limite = tryB(58, 54); o.toastLim = document.getElementById('toast').textContent;
    o.n = UNIVX.n; o.act = UNIVX.act; o.istr = IND.istr;
    g.S.stats.pop = 100000; o.seconda = tryB(58, 54);
    g.S.stats.pop = 10000; g.refreshAll && g.refreshAll(); o.resta = UNIVX.n;
    return o; });
  console.log(JSON.stringify(r), 'errors', errs);
  const ok = !errs.length && r.sotto === 0 && r.ok === 4 && r.limite === 0 && r.seconda === 4 && r.n === 1;
  console.log(ok ? 'OK' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
