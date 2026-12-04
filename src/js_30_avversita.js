// ======================= avversità: incendi, alluvioni, terremoti =======================
// Frequenza e gravità da DIFF.disaster (Facile rare/lievi, Difficile frequenti/gravi). Usa fireCoverage() (servizi).
{
  const fire = new Map(), flood = new Map(), cracks = new Map();   // casella -> giorni (fuoco: età) / giorni residui
  let wd = null, curS = null, pending = false, morale = 0, calm = 0, riskF = 0.5, riskW = 0, evM = { n: 0, cost: 0 }, evL = null, bannerTxt = "", bannerT = 0;
  const sev = () => 0.5 + 0.5 * (DIFF.disaster ?? 1);
  const aid = () => clamp(0.8 - 0.3 * (DIFF.disaster ?? 1), 0.1, 0.8);           // quota del danno coperta da aiuti
  const built = i => isZone(S.tiles[i]) && S.level[i] > 0;
  const ri = n => Math.floor(rand() * n);
  const near = (i, f) => { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of nb4){ const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) f(ny * W + nx); } };

  function calcWd(){            // distanza dall'acqua (per le zone alluvionabili)
    wd = new Uint8Array(N).fill(99); const q = [];
    for (let i = 0; i < N; i++) if (S.tiles[i] === T.WATER){ wd[i] = 0; q.push(i); }
    for (let h = 0; h < q.length; h++){ const i = q[h]; if (wd[i] >= 6) continue; near(i, j => { if (wd[j] > wd[i] + 1){ wd[j] = wd[i] + 1; q.push(j); } }); }
  }
  function banner(txt, days){
    let b = document.getElementById("avvBanner");
    if (!b){ b = document.createElement("div"); b.id = "avvBanner";
      b.style.cssText = "position:fixed;z-index:12;left:50%;transform:translateX(-50%);top:64px;background:#e5533d;color:#fff;font-weight:700;padding:6px 14px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.35);max-width:calc(100% - 32px);text-align:center;font-size:14px";
      document.body.appendChild(b); }
    b.textContent = txt; b.hidden = !txt;
  }
  function report(msg, dmg, extraMorale){
    const cost = Math.round(dmg * (1 - aid()));
    if (cost > lotCost(1) * 4) calm = Math.max(calm, Math.round(60 / sev()));   // tregua dopo un evento grave
    S.money -= cost; morale = Math.min(1, morale + extraMorale * sev());
    evM.n++; evM.cost += cost;
    toast(msg + (cost ? ` Ricostruzione: ${money(cost)} (aiuti ${Math.round(aid() * 100)}%).` : ""));
    dirtyHud = true; dirty = true;
  }
  function sampleRisk(){      // rischio reale: lotti scoperti dai pompieri e lotti vicini all'acqua (campione)
    if (!wd) calcWd(); let n = 0, unc = 0, wat = 0;
    for (let k = 0; k < 600; k++){ const i = ri(N); if (!built(i)) continue; n++; unc += 1 - fireCoverage(i % W, (i / W) | 0); if (wd[i] <= 3 && parkV[i] < 0.3) wat++; }
    riskF = n ? unc / n : 0.5; riskW = n ? wat / n : 0;
  }
  const lotCost = l => Math.round(60 * l * DIFF.costMul);
  function hit(i, lv){ const l = S.level[i]; const d = Math.min(l, lv); S.level[i] = l - d; return d * lotCost(1) * 1.5 + (l - d === 0 && l ? lotCost(1) : 0); }

  // ---- incendio ----
  function startFire(){
    let best = -1, bs = 0;
    for (let k = 0; k < 3000 && bs < 0.3; k++){
      const i = ri(N); if (!built(i) || fire.has(i)) continue;
      const s = (S.tiles[i] === T.I ? 2 : 1) * (1.2 - fireCoverage(i % W, (i / W) | 0)) * (0.5 + rand());
      if (s > bs){ bs = s; best = i; }
    }
    if (best < 0) return false;
    fire.set(best, 0); report("Incendio! Un lotto in fiamme.", 0, 0.1); bannerT = 99; return true;
  }
  function fireDay(){
    const s = sev();
    for (const [i, age] of [...fire]){
      const c = fireCoverage(i % W, (i / W) | 0);
      if (rand() < 0.12 + 0.6 * c){ fire.delete(i); report(`Incendio spento (${S.level[i] ? "danni limitati" : "lotto perso"}).`, hit(i, 1), 0.05); continue; }
      near(i, j => { if (built(j) && !fire.has(j) && rand() < (0.14 * s * (S.tiles[j] === T.I ? 1.5 : 1)) * (1 - 0.85 * fireCoverage(j % W, (j / W) | 0))) fire.set(j, 0); });
      if (age >= 2){ fire.delete(i); report("Un lotto è bruciato.", hit(i, 3), 0.08); } else fire.set(i, age + 1);
    }
  }
  // ---- alluvione ----
  function startFlood(){
    if (!wd) calcWd();
    let best = -1, bn = 0;
    for (let k = 0; k < 1500; k++){
      const i = ri(N); if (wd[i] !== 1 || S.tiles[i] === T.WATER || hgt(i) > 40) continue;
      let n = 0; const x = i % W, y = (i / W) | 0;
      for (let yy = y - 4; yy <= y + 4; yy++) for (let xx = x - 4; xx <= x + 4; xx++) if (xx >= 0 && yy >= 0 && xx < W && yy < H && built(yy * W + xx)) n++;
      if (n + rand() > bn){ bn = n + rand(); best = i; }
    }
    if (best < 0) return false;
    const h0 = hgt(best), lim = Math.round(20 + 40 * sev()), q = [best], seen = new Set(q); let dmg = 0, hits = 0;
    for (let h = 0; h < q.length && flood.size < lim; h++){
      const i = q[h]; if (S.tiles[i] === T.WATER || S.tiles[i] === T.ROCK || hgt(i) > h0 + 20 || hgt(i) > 100) continue;
      flood.set(i, 3 + Math.round(2 * sev()));
      if (built(i) && rand() < 0.55 * Math.min(1.2, sev()) * (parkV[i] > 0.3 ? 0.35 : 1)){ dmg += hit(i, 1); hits++; }
      near(i, j => { if (!seen.has(j) && wd[j] <= 4 + (rand() < 0.3 ? 1 : 0)){ seen.add(j); q.push(j); } });
    }
    if (!flood.size) return false;
    report(`Alluvione! ${flood.size} caselle allagate, ${hits} edifici danneggiati.`, dmg, 0.15); bannerT = 99; return true;
  }
  function floodDay(){
    for (const [i, d] of [...flood]){
      if (built(i) && rand() < 0.06 * sev() * (parkV[i] > 0.3 ? 0.3 : 1)){ evM.cost += 0; report("L'acqua ha danneggiato un altro edificio.", hit(i, 1), 0.02); }
      if (d <= 1) flood.delete(i); else flood.set(i, d - 1);
    }
  }
  // ---- terremoto ----
  function startQuake(){
    let c = -1; for (let k = 0; k < 40 && c < 0; k++){ const i = ri(N); if (built(i) || (k > 30 && S.tiles[i] !== T.WATER)) c = i; }
    if (c < 0) return false;
    const mag = (S.scenario === "montagna" ? 1.5 : 1) * sev(), r = Math.round(4 + 5 * mag), cx = c % W, cy = (c / W) | 0; let dmg = 0, n = 0, road = 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      const i = y * W + x, p = (1 - d / r) * 0.9 * Math.min(1.3, mag) * (1 + hgt(i) / 160);   // frane: più danni in quota
      if (built(i) && rand() < p + 0.1){ dmg += hit(i, rand() < p * 0.6 ? 3 : 1); n++; }
      else if (S.tiles[i] === T.ROAD && rand() < p * 0.5){ S.tiles[i] = T.GRASS; road++; dmg += 8 * DIFF.costMul; }
      else if (S.tiles[i] === T.SERV && rand() < p * 0.3){ S.tiles[i] = T.GRASS; svcKind[i] = 0; dmg += 300 * DIFF.costMul; }
      if (d < r * 0.8 && rand() < 0.35) cracks.set(i, 4);
    }
    refreshAll();
    report(`Terremoto! ${n} edifici colpiti, ${road} tratti di strada spezzati.`, dmg, 0.2); bannerT = 99; return true;
  }
  function trigger(tipo){
    if (!S) return false;
    const f = { incendio: startFire, fire: startFire, alluvione: startFlood, flood: startFlood, terremoto: startQuake, quake: startQuake }[tipo];
    if (!f) return false;
    const ok = f(); if (ok){ recount(); refreshAll(); } return ok;
  }
  window.avvTrigger = trigger;

  function banText(){
    const t = []; if (fire.size) t.push(`Incendio in corso: ${fire.size} lott${fire.size > 1 ? "i" : "o"}`); if (flood.size) t.push(`Alluvione: ${flood.size} caselle allagate`);
    if (cracks.size) t.push("Terremoto: scosse in corso"); return t.join(" · ");
  }
  MODS.push({
    id: "avversita",
    refresh(){ if (S !== curS){ curS = S; calcWd(); if (!pending){ fire.clear(); flood.clear(); cracks.clear(); morale = 0; evM = { n: 0, cost: 0 }; evL = null; } pending = false; banner("", 0); } },
    day(){
      if (S.day % 30 === 0){ evL = evM; evM = { n: 0, cost: 0 }; }
      morale = Math.max(0, morale - 0.012);
      fireDay(); floodDay();
      for (const [i, d] of [...cracks]) if (d <= 1) cracks.delete(i); else cracks.set(i, d - 1);
      if (calm > 0) calm--;
      if (S.day % 10 === 0) sampleRisk();
      const D = DIFF.disaster ?? 1;
      if (D > 0 && S.day > 60 && S.stats.pop >= 120 && calm <= 0){
        const r = rand(), pf = 0.0035 * D * (0.25 + 1.5 * riskF), pw = 0.0018 * D * Math.min(1, riskW * 4), pq = (S.scenario === "montagna" ? 0.0012 : 0.0003) * D;
        if (r < pq) startQuake() || startFire(); else if (r < pq + pw) startFlood() || startFire(); else if (r < pq + pw + pf) startFire();
      }
      banner(banText(), 0); recount(); dirty = true;
    },
    save(){ return { f: [...fire], w: [...flood], m: morale, e: evM, l: evL }; },
    load(d){ pending = true; fire.clear(); flood.clear(); cracks.clear(); if (!d) return; for (const [i, a] of d.f || []) fire.set(i, a); for (const [i, a] of d.w || []) flood.set(i, a); morale = d.m || 0; evM = d.e || { n: 0, cost: 0 }; evL = d.l || null; },
    draw(c, ox, oy, z, x0, x1, y0, y1){
      if (!fire.size && !flood.size && !cracks.size) return;
      const t = performance.now() / 1000;
      for (const [i] of flood){
        const x = i % W, y = (i / W) | 0; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        c.fillStyle = `rgba(64,140,220,${0.5 + 0.1 * Math.sin(t * 3 + x + y)})`; c.fillRect(ox + x * z, oy + y * z, z, z);
        c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = Math.max(1, z * 0.05); c.beginPath(); const w = Math.sin(t * 2 + x * 1.3) * z * 0.1; c.moveTo(ox + x * z + z * 0.15, oy + y * z + z * 0.5 + w); c.lineTo(ox + x * z + z * 0.85, oy + y * z + z * 0.5 - w); c.stroke();
      }
      for (const [i, d] of cracks){
        const x = i % W, y = (i / W) | 0; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const px = ox + x * z, py = oy + y * z, h = ((x * 7 + y * 13) % 5) / 5;
        c.strokeStyle = `rgba(30,20,15,${0.3 + 0.15 * d})`; c.lineWidth = Math.max(1, z * 0.07); c.beginPath();
        c.moveTo(px + z * 0.1, py + z * (0.2 + h * 0.5)); c.lineTo(px + z * 0.45, py + z * 0.5); c.lineTo(px + z * 0.6, py + z * 0.4); c.lineTo(px + z * 0.9, py + z * (0.8 - h * 0.4)); c.stroke();
      }
      for (const [i] of fire){
        const x = i % W, y = (i / W) | 0; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const px = ox + x * z, py = oy + y * z;
        c.fillStyle = "rgba(60,20,10,.35)"; c.fillRect(px, py, z, z);
        for (let k = 0; k < 3; k++){
          const f = 0.5 + 0.5 * Math.sin(t * 9 + k * 2.1 + x), bx = px + z * (0.2 + k * 0.3), h = z * (0.35 + 0.35 * f);
          c.fillStyle = "#e5533d"; c.beginPath(); c.moveTo(bx - z * 0.14, py + z * 0.9); c.lineTo(bx, py + z * 0.9 - h); c.lineTo(bx + z * 0.14, py + z * 0.9); c.fill();
          c.fillStyle = "#f2b544"; c.beginPath(); c.moveTo(bx - z * 0.07, py + z * 0.9); c.lineTo(bx, py + z * 0.9 - h * 0.6); c.lineTo(bx + z * 0.07, py + z * 0.9); c.fill();
        }
      }
      dirty = true;      // animazione continua finché c'è qualcosa in corso
    },
  });
  // ---- aggancio: morale sulla domanda, riga nel Bilancio ----
  const cd = computeDemand;
  computeDemand = function(){ cd(); if (morale > 0) demand.R = clamp(demand.R - morale * 0.35, -1, 1), demand.C = clamp(demand.C - morale * 0.15, -1, 1); };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    const a = evM, l = evL;
    $("bRows").insertAdjacentHTML("beforeend", `<span>Eventi del mese</span><span>${a.n} · ${money(-a.cost)}${l ? ` <span style="color:var(--muted)">(scorso: ${l.n} · ${money(-l.cost)})</span>` : ""}</span>`);
  };
}
