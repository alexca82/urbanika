const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(500);
  await p.fill('#ngName', 'T'); await p.click('#ngStart'); await p.click('#wStart').catch(() => {});
  const r = await p.evaluate(() => { const g = __quartieri, P = (t, a, b) => g.apply(t, g.plan(t, a, b));
    P('road',{x:52,y:65},{x:52,y:52}); P('R',{x:53,y:59},{x:60,y:63});
    for (let y = 52; y < 66; y++){ const pl = g.plan('power',{x:51,y},{x:51,y}); if (pl.ok.length){ g.apply('power',pl); break; } }
    g.S.money = 999999; const o = {}, n = t => g.S.tiles.filter(q => q === t).length;
    g.S.stats.pop = 100; g.S.best = 100; P('library',{x:53,y:57},{x:53,y:57}); o.sotto = n(30);
    g.S.stats.pop = 6000; g.S.best = 6000; P('library',{x:53,y:57},{x:53,y:57}); P('museum',{x:53,y:56},{x:53,y:56}); P('theatre',{x:53,y:55},{x:53,y:55});
    o.tiles = [n(30), n(31), n(32)]; refreshAll(); o.act = Object.values(CULX.culAct).join(); o.idx = CULX.idx; o.cult = IND.cult;
    return o; });
  console.log(JSON.stringify(r), 'errors', errs);
  const ok = !errs.length && r.sotto === 0 && r.tiles.join() === '1,1,1' && r.idx >= 0 && r.cult === r.idx;
  console.log(ok ? 'OK' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
