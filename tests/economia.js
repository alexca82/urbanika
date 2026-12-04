const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(500);
  await p.fill('#ngName', 'T'); await p.click('#ngStart'); await p.click('#wStart').catch(() => {});
  const r = await p.evaluate(() => { const g = __quartieri, P = (t, a, b) => g.apply(t, g.plan(t, a, b));
    P('road',{x:52,y:65},{x:52,y:52}); P('road',{x:52,y:58},{x:68,y:58}); P('R',{x:53,y:59},{x:67,y:63}); P('C',{x:53,y:54},{x:60,y:57});
    for (let y = 52; y < 66; y++){ const pl = g.plan('power',{x:51,y},{x:51,y}); if (pl.ok.length){ g.apply('power',pl); break; } }
    g.S.money = 999999; for (let d = 0; d < 120; d++) g.dayTick();
    g.S.best = 9000; const out = {}, d0 = g.demand.R, tl = g.T;
    for (const [t, x, y] of [['market',62,57],['mall',64,55],['logistics',56,66],['offices',62,66]]){ const pl = g.plan(t,{x,y},{x,y}); out[t+'_plan'] = pl.ok.length; g.apply(t, pl); out[t] = g.S.tiles[y*128+x] === tl[{market:'MARKET',mall:'MALL',logistics:'LOGI',offices:'OFFICE'}[t]]; }
    g.S.best = 9000; g.S.stats.pop = 9000;
    const pl = g.plan('offices',{x:66,y:66},{x:66,y:66}); g.apply('offices', pl); out.sbloccoOk = g.S.tiles[66*128+66] !== 0;
    for (let d = 0; d < 40; d++) g.dayTick();
    out.bilancio = !!document.getElementById('bRows');
    document.getElementById('toast').textContent=''; const bd = g.plan('bulldoze',{x:62,y:57},{x:62,y:57}); g.apply('bulldoze', bd); out.demolito = g.S.tiles[57*128+62] === 0;
    return out; });
  console.log(JSON.stringify(r), 'errors', errs);
  if (errs.length || !r.market || !r.mall || !r.logistics || !r.offices || !r.demolito) { console.log('FAIL'); process.exit(1); }
  await b.close();
})();
