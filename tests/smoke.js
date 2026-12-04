const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [name, opts] of [['desk',{viewport:{width:1280,height:800}}],['phone',devices['iPhone 13']]]) {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    const errs=[]; p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{if(m.type()==='error')errs.push(m.text())});
    await p.goto('file://'+process.cwd()+'/dist/index.html'); await p.waitForTimeout(800);
    await p.screenshot({path:name+'-welcome.png'});
    if (name==='desk') {
      await p.fill('#ngName','Prova'); await p.click('#ngSc [data-id=pianura]'); await p.click('#ngStart'); await p.click('#wStart');
      // real mouse drag to build a road
      const r = await p.evaluate(()=>{const g=window.__quartieri;const c=g.cam;return {z:c.z,x:c.x,y:c.y}});
      const toS=(tx,ty)=>[(tx+0.5-r.x)*r.z+640,(ty+0.5-r.y)*r.z+400];
      let [a1,a2]=toS(52,64),[b1,b2]=toS(66,64);
      await p.mouse.move(a1,a2); await p.mouse.down(); await p.mouse.move(b1,b2,{steps:5}); await p.mouse.up();
      await p.keyboard.press('3'); [a1,a2]=toS(52,61);[b1,b2]=toS(66,63);
      await p.mouse.move(a1,a2); await p.mouse.down(); await p.mouse.move(b1,b2,{steps:5}); await p.mouse.up();
      console.log('after drag', await p.evaluate(()=>{const S=__quartieri.S;return {money:S.money, roads:__quartieri.derived.roads, zones:__quartieri.derived.zones}}));
    } else {
      await p.fill('#ngName','Prova'); await p.tap('#ngStart'); await p.tap('#wStart');
    }
    // build a town via API
    const out = await p.evaluate(()=>{
      const g=__quartieri, S=g.S, P=(t,a,b)=>g.apply(t,g.plan(t,a,b));
      P('road',{x:52,y:65},{x:52,y:52}); P('road',{x:52,y:58},{x:68,y:58});P('road',{x:68,y:52},{x:68,y:68});
      P('R',{x:53,y:59},{x:67,y:63}); P('I',{x:53,y:53},{x:62,y:57}); P('C',{x:63,y:53},{x:67,y:57});
      P('R',{x:53,y:65},{x:67,y:67}); P('park',{x:60,y:60},{x:61,y:61});
      for(let y=52;y<66;y++){const pl=g.plan('power',{x:51,y},{x:51,y}); if(pl.ok.length){g.apply('power',pl);break;}}
      const log=[];
      for(let d=0;d<720;d++){ g.dayTick(); if(d%90==0) log.push([S.day,S.stats.pop,S.stats.cj,S.stats.ij,Math.round(S.money),g.demand.R.toFixed(2),g.demand.C.toFixed(2),g.demand.I.toFixed(2)].join(' ')); }
      return log;
    });
    console.log(name, out.join('\n'));
    await p.waitForTimeout(300);
    await p.screenshot({path:name+'-city.png'});
    if (name==='phone'){
      // touch pan via explore tool + tap info
      await p.evaluate(()=>__quartieri.setTool('explore'));
      await p.touchscreen.tap(200,420); await p.waitForTimeout(200);
      await p.screenshot({path:name+'-info.png'});
      const sw = await p.evaluate(()=>document.documentElement.scrollWidth); console.log('scrollWidth',sw);
    }
    console.log(name,'errors',errs);
  }
  await b.close();
})();
