// ======================= trasporti: ferrovia, tram, porto, aeroporto =======================
// Binari/stazioni/fermate/porto/aeroporto. Tile propri (TRK binari liberi, TRB edifici); ponti e tram su strada sono
// "sovrapposizioni" (trKind sopra WATER / ROAD). Copertura -> meno traffico, suolo piu' caro, crescita; costi mensili.
T.TRK ??= 20; T.TRB ??= 21;
const TRC = { rail:{ cost:25, bridge:80, mensile:0.6 }, station:{ cost:1200, mensile:90, raggio:10 }, tram:{ cost:15, mensile:0.4 }, stop:{ cost:150, mensile:25, raggio:5 },
  port:{ cost:3000, mensile:130, raggio:11 }, airport:{ cost:12000, mensile:450, raggio:8, w:4, h:3, pop:2000 } };
const TR_NOMI = { 1:"Binari", 2:"Stazione ferroviaria", 3:"Binari del tram", 4:"Fermata del tram", 5:"Porto", 6:"Aeroporto", 7:"Ponte ferroviario", 8:"Passaggio a livello", 9:"Binari con tram", 10:"Passaggio a livello con tram" };
let trKind = new Uint8Array(N);                      // 1 binari, 2 stazione, 3 tram, 4 fermata, 5 porto, 6 aeroporto, 7 ponte (su acqua)
let trAir = [];                                      // caselle in alto a sinistra degli aeroporti
let trCov = new Float32Array(N), trPort = new Float32Array(N), trNoise = new Float32Array(N);
let trSt = { rail:0, tram:0, st:0, stA:0, sp:0, spA:0, port:0, portA:0, air:0, airA:0, share:0, bonus:0 };
{
  let curS = null, keep = false;
  const tc = k => Math.round(TRC[k].cost * diffMul());
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const okOf = { [T.TRK]: [1, 3, 4, 9], [T.TRB]: [2, 5, 6], [T.ROAD]: [3, 4, 8, 10], [T.WATER]: [7] };
  const stamp = (f, cx, cy, r, k, lin) => {
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      const j = y * W + x; f[j] = Math.min(1, f[j] + (lin ? 1 - d / r : 1 - 0.6 * d / r) * k);
    }
  };
  const nearWater = i => { const x = i % W, y = (i / W) | 0; for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (inb(xx, yy) && S.tiles[yy * W + xx] === T.WATER) return true; return false; };
  const memb = (k, f) => f === 1 ? (k === 1 || k === 2 || k === 7 || k === 8 || k === 9 || k === 10) : (k === 3 || k === 4 || k === 9 || k === 10);
  const fam = k => k === 1 || k === 2 || k === 7 || k === 8 || k === 9 || k === 10 ? 1 : k === 3 || k === 4 ? 2 : 0;
  const comp = new Int32Array(N), comp2 = new Int32Array(N);

  function trCompute(){
    if (trKind.length !== N) trKind = new Uint8Array(N);
    if (S !== curS){ curS = S; if (!keep){ trKind.fill(0); trAir = []; } keep = false; }
    // aeroporti: footprint completo, altrimenti i resti spariscono
    const A = TRC.airport, inAir = new Uint8Array(N), goodAir = [];
    for (const a of trAir){
      const ax = a % W, ay = (a / W) | 0; let ok = ax + A.w <= W && ay + A.h <= H;
      for (let y = 0; ok && y < A.h; y++) for (let x = 0; x < A.w; x++){ const j = (ay + y) * W + ax + x; if (S.tiles[j] !== T.TRB || trKind[j] !== 6 || inAir[j]) ok = false; }
      if (ok){ goodAir.push(a); for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) inAir[(ay + y) * W + ax + x] = 1; }
    }
    trAir = goodAir;
    const s = { rail:0, tram:0, st:0, stA:0, sp:0, spA:0, port:0, portA:0, air:goodAir.length, airA:0, share:0, bonus:0 };
    for (let i = 0; i < N; i++){
      const t = S.tiles[i], k = trKind[i];
      if (t === T.TRK || t === T.TRB){ if (!k || !(okOf[t] || []).includes(k) || (k === 6 && !inAir[i])){ S.tiles[i] = T.GRASS; S.level[i] = 0; trKind[i] = 0; } }
      else if (k && !(okOf[t] || []).includes(k)) trKind[i] = 0;
    }
    // componenti connesse (rete ferroviaria / rete tram): una stazione serve solo se la rete ne collega almeno due
    comp.fill(0); comp2.fill(0); const cnt = [0]; let nc = 0;
    for (const f of [1, 2]) for (let i = 0; i < N; i++){
      const cp = f === 1 ? comp : comp2;
      if (!memb(trKind[i], f) || cp[i]) continue;
      nc++; let n = 0; const q = [i]; cp[i] = nc;
      for (let h = 0; h < q.length; h++){
        const c = q[h], x = c % W, y = (c / W) | 0; if (trKind[c] === 2 || trKind[c] === 4) n++;
        for (const [dx, dy] of nb4){ if (!inb(x + dx, y + dy)) continue; const j = (y + dy) * W + x + dx; if (!cp[j] && memb(trKind[j], f)){ cp[j] = nc; q.push(j); } }
      }
      cnt[nc] = n;
    }
    trCov.fill(0); trPort.fill(0); trNoise.fill(0);
    const portTiles = [];
    for (let i = 0; i < N; i++){
      const k = trKind[i]; if (!k) continue;
      const x = i % W, y = (i / W) | 0, work = roadDist[i] <= ROAD_REACH;
      if (k === 1 || k === 7 || k === 9) s.rail++; else if (k === 3 || k === 10) s.tram++;
      else if (k === 2){ s.st++; if (work && cnt[comp[i]] >= 2){ s.stA++; stamp(trCov, x, y, TRC.station.raggio, 1); } }
      else if (k === 4){ s.sp++; if (cnt[comp2[i]] >= 2){ s.spA++; stamp(trCov, x, y, TRC.stop.raggio, 0.8); } }
      else if (k === 5){ s.port++; if (work && powered[i]){ s.portA++; stamp(trPort, x, y, TRC.port.raggio, 1, true); portTiles.push(i); } }
    }
    for (const a of goodAir){
      let ok = false; const ax = a % W, ay = (a / W) | 0;
      for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++){ const j = (ay + y) * W + ax + x; if (roadDist[j] <= ROAD_REACH && powered[j]) ok = true; }
      if (ok){ s.airA++; stamp(trNoise, ax + 1, ay + 1, A.raggio, 1, true); }
    }
    let pop = 0, cov = 0;
    for (let i = 0; i < N; i++){
      const t = S.tiles[i], l = S.level[i]; if (!l) continue;
      if (t === T.R){ pop += POP[l]; cov += POP[l] * Math.min(1, trCov[i]); }
      else if (t === T.I) s.bonus += JOB_I[l] * trPort[i] * 0.4; else if (t === T.C) s.bonus += JOB_C[l] * trPort[i] * 0.4;
    }
    s.share = pop ? cov / pop : 0; trSt = s;
  }
  const airOn = () => trSt.airA > 0 && S.stats.pop >= TRC.airport.pop * 0.75;
  const trMonthly = () => Math.round((trSt.rail * TRC.rail.mensile + trSt.tram * TRC.tram.mensile + trSt.st * TRC.station.mensile + trSt.sp * TRC.stop.mensile + trSt.port * TRC.port.mensile + trSt.air * TRC.airport.mensile) * diffMul());
  window.TRASPORTI = { get stat(){ return trSt; }, TRC, compute: trCompute };

  // ---- aggancio alla simulazione ----
  const ct = computeTraffic;
  computeTraffic = function(){
    trCompute(); ct();
    if (trSt.share > 0 || trSt.spA){ for (let i = 0; i < N; i++) if (jamF[i] > 0 && trCov[i] > 0) jamF[i] *= 1 - 0.7 * Math.min(1, trCov[i]); derived.jam = (derived.jam || 0) * (1 - 0.6 * trSt.share); }
    if (trSt.portA){   // le merci intasano le strade attorno ai porti
      for (let i = 0; i < N; i++) if (trKind[i] === 5 && trPort[i] > 0){ const x = i % W, y = (i / W) | 0;
        for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 3; xx <= x + 3; xx++) if (inb(xx, yy) && S.tiles[yy * W + xx] === T.ROAD){ const j = yy * W + xx, v = 0.35 * (1 - Math.hypot(xx - x, yy - y) / 4); if (jamF[j] < v) jamF[j] = v; } }
      derived.jam = Math.min(1, (derived.jam || 0) + 0.015 * trSt.portA);
    }
  };
  const ld = landValue; landValue = i => ld(i) + trCov[i] * 0.12 - trNoise[i] * 0.3;
  const cd = computeDemand;
  computeDemand = function(){
    cd();
    const a = airOn(), p = trSt.portA > 0;
    demand.R = clamp(demand.R + trSt.share * 0.12 + (a ? 0.1 : 0), -1, 1);
    demand.C = clamp(demand.C + (a ? 0.2 : 0) + (p ? 0.06 : 0), -1, 1);
    if (p) demand.I = clamp(demand.I + 0.08, -1, 1);
  };
  const mi = monthlyIncome;
  monthlyIncome = () => {
    const b = trSt.bonus * 1.7 * S.tax / 100 * (DIFF.incMul ?? 1) * (S.scenario === "costa" ? 1.5 : 1);
    const air = airOn() ? Math.round((350 + S.stats.pop * 0.1) * trSt.airA) : 0;
    return mi() + Math.round(b) + air;
  };
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), transport: trMonthly() });
  const fb = fillBudget;
  fillBudget = function(){
    fb(); const L = S.last, c = trMonthly();
    $("bRows").insertAdjacentHTML("beforeend", `<span>Trasporti</span><span>${L ? money(-(L.transport ?? 0)) : ""} <span style="color:var(--muted)">(${money(-c)})</span></span>`);
  };

  // ---- pianificazione e costruzione ----
  const TT = { rail:1, station:1, tram:1, stop:1, port:1, airport:1 };
  const pl = plan;
  plan = function(tl, a, b){
    if (tl === "bulldoze"){
      const p = pl(tl, a, b);
      for (const [x, y] of rectTiles(a, b)){ if (!inb(x, y)) continue; const i = y * W + x; if (S.tiles[i] === T.WATER && trKind[i] === 7){ p.ok.push(i); p.cost += Math.round(5 * DIFF.costMul); } }
      return p;
    }
    if (tl === "road"){ // la strada può incrociare i binari: passaggio a livello
      const p = pl(tl, a, b);
      for (const [x, y] of linePath(a, b)){ if (!inb(x, y)) continue; const i = y * W + x;
        if (S.tiles[i] === T.TRK && (trKind[i] === 1 || trKind[i] === 9)){ p.bad = p.bad.filter(j => j !== i); p.ok.push(i); p.cost += Math.round(10 * DIFF.costMul); } }
      return p;
    }
    if (!TT[tl]) return pl(tl, a, b);
    const ok = [], bad = []; let cost = 0, anchor = -1;
    if (tl === "airport"){
      const A = TRC.airport; let allOk = true; const cells = [];
      for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++){
        const xx = b.x + x, yy = b.y + y; if (!inb(xx, yy)){ allOk = false; continue; }
        const i = yy * W + xx, t = S.tiles[i]; cells.push(i);
        if (!(isFlat(t) || t === T.TREE)) allOk = false; else if (t === T.TREE) cost += 5;
      }
      if (!allOk) return { ok, bad: cells, cost: 0 };
      return { ok: cells, bad, cost: Math.round((tc("airport") + cost * DIFF.costMul)), anchor: cells[0] };
    }
    const cells = tl === "rail" || tl === "tram" ? linePath(a, b) : [[b.x, b.y]];
    for (const [x, y] of cells){
      if (!inb(x, y)) continue;
      const i = y * W + x, t = S.tiles[i], k = trKind[i], clear = t === T.TREE ? 5 : 0, free = isFlat(t) || t === T.TREE || (isZone(t) && S.level[i] === 0);
      let c = -1;
      if (tl === "rail"){ if (k === 1 || k === 7 || k === 2 || k === 8 || k === 9 || k === 10) continue; if (t === T.ROAD && (!k || k === 3)) c = TRC.rail.cost; else if (free) c = TRC.rail.cost + clear; else if (t === T.WATER) c = TRC.rail.bridge; }
      else if (tl === "tram"){ if (k === 3 || k === 4 || k === 9 || k === 10) continue; if (t === T.ROAD || (t === T.TRK && k === 1)) c = TRC.tram.cost; else if (free) c = TRC.tram.cost + clear; }
      else if (tl === "station"){ if (k === 2) continue; if (free || (t === T.TRK && k === 1)) c = TRC.station.cost + clear; }
      else if (tl === "stop"){ if (k === 4) continue; if ((t === T.ROAD && k !== 8 && k !== 10) || free || (t === T.TRK && k === 3)) c = TRC.stop.cost + clear; }
      else if (tl === "port"){ if (free && nearWater(i)) c = TRC.port.cost + clear; }
      if (c < 0) bad.push(i); else { ok.push(i); cost += c; }
    }
    return { ok, bad, cost: Math.round(cost * DIFF.costMul) };
  };
  const ap = apply;
  apply = function(tl, p){
    if (tl === "bulldoze"){
      const w = p.ok.filter(i => S.tiles[i] === T.WATER);
      if (!w.length) return ap(tl, p);
      if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
      for (const i of w) trKind[i] = 0;
      const rest = p.ok.filter(i => S.tiles[i] !== T.WATER);
      if (rest.length) return ap(tl, { ...p, ok: rest });
      S.money -= p.cost; refreshAll(); return;
    }
    if (tl === "road"){
      const cr = p.ok.filter(i => S.tiles[i] === T.TRK && (trKind[i] === 1 || trKind[i] === 9)), was = cr.map(i => trKind[i]), m0 = S.money;
      ap(tl, p);
      if (cr.length && S.money < m0){ cr.forEach((i, n) => { if (S.tiles[i] === T.ROAD) trKind[i] = was[n] === 9 ? 10 : 8; }); refreshAll(); }
      return;
    }
    if (!TT[tl]) return ap(tl, p);
    if (!p.ok.length){ if (tl === "port") toast("Il porto va costruito su un lotto libero vicino all'acqua."); else if (tl === "airport") toast(`L'aeroporto richiede un'area libera piana di ${TRC.airport.w}x${TRC.airport.h} caselle.`); return; }
    if (tl === "airport" && S.stats.pop < TRC.airport.pop && S.best < TRC.airport.pop){ toast(`Aeroporto: si sblocca a ${fmt(TRC.airport.pop)} abitanti.`); return; }
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost;
    for (const i of p.ok){
      const t = S.tiles[i];
      if (tl === "rail"){ if (t === T.WATER) trKind[i] = 7; else if (t === T.ROAD) trKind[i] = trKind[i] === 3 ? 10 : 8; else { S.tiles[i] = T.TRK; S.level[i] = 0; trKind[i] = 1; } }
      else if (tl === "tram" || tl === "stop"){ const k = tl === "tram" ? 3 : 4; if (t === T.ROAD) trKind[i] = (tl === "tram" && trKind[i] === 8) ? 10 : k; else if (tl === "tram" && t === T.TRK && trKind[i] === 1) trKind[i] = 9; else { S.tiles[i] = T.TRK; S.level[i] = 0; trKind[i] = k; } }
      else { S.tiles[i] = T.TRB; S.level[i] = 0; trKind[i] = tl === "station" ? 2 : tl === "port" ? 5 : 6; }
    }
    if (tl === "airport") trAir.push(p.anchor);
    refreshAll();
    const i = p.ok[0];
    if (tl === "station") toast("Stazione costruita: serve una seconda stazione collegata dai binari e una strada vicina.");
    else if (tl === "stop") toast("Fermata costruita: ne servono almeno due collegate dal tram.");
    else if (tl === "port") toast(roadDist[i] <= ROAD_REACH && powered[i] ? "Porto costruito: più merci per industria e commercio." : "Porto: serve una strada vicina e la corrente per funzionare.");
    else if (tl === "airport") toast(roadDist[i] <= ROAD_REACH && powered[i] ? "Aeroporto aperto: turismo e lavoro, ma attenzione al rumore." : "Aeroporto: serve una strada vicina e la corrente per funzionare.");
  };
  const pc = previewColor;
  previewColor = () => (TT[tool] && preview && preview.cost <= S.money) ? { rail:"#b9a98f99", tram:"#d6a84f99", station:"#e0705899", stop:"#e8c54799", port:"#5aa0e099", airport:"#9ad0e899" }[tool] : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse)/.test(h)) return h;
    const pop = S.stats.pop;
    if (pop > 500 && (derived.jam || 0) > 0.1 && !trSt.stA && !trSt.spA) return "Strade intasate: due Stazioni collegate da Binari, o due Fermate del tram, riducono il traffico.";
    if (pop > 900 && !trSt.port && S.scenario === "costa") return "Hai il mare: un Porto vicino all'acqua dà impulso a industria e commercio.";
    if (pop > 1200 && !trSt.port && derived.zones > 40) return "Un Porto vicino all'acqua aumenta il rendimento di industria e negozi.";
    if (pop >= TRC.airport.pop && !trSt.air) return "La città è grande: un Aeroporto porta turismo e lavoro (ma rumore alle case vicine).";
    if (trSt.st === 1 || trSt.sp === 1) return "Una sola stazione/fermata non serve: costruiscine una seconda collegata dai binari.";
    return h;
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (!inb(x, y)) return;
    const i = y * W + x, k = trKind[i], rows = [], yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`, pc = v => Math.round(v * 100) + "%";
    if (k){
      $("infoTitle").textContent = TR_NOMI[k] + (k === 3 || k === 4 ? (S.tiles[i] === T.ROAD ? " · su strada" : "") : "");
      if (k === 2 || k === 4){
        let on = k === 2 ? roadDist[i] <= ROAD_REACH : true;
        const q = [i], seen = new Set(q); let n = 0;
        for (let h = 0; h < q.length; h++){ const c = q[h]; if (trKind[c] === k) n++; for (const [dx, dy] of nb4){ const xx = c % W + dx, yy = ((c / W) | 0) + dy; if (!inb(xx, yy)) continue; const j = yy * W + xx; if (!seen.has(j) && memb(trKind[j], fam(k))){ seen.add(j); q.push(j); } } }
        rows.push(`<span>Raggio</span><span>${TRC[k === 2 ? "station" : "stop"].raggio} caselle</span>`, `<span>Rete collegata</span>${yn(n >= 2, n + " fermate", "serve una seconda")}`);
        if (k === 2) rows.push(`<span>Strada</span>${yn(on, "raggiungibile", "troppo lontana")}`);
        rows.push(`<span>Costo mensile</span><span>${money(Math.round(TRC[k === 2 ? "station" : "stop"].mensile * diffMul()))}</span>`);
      } else if (k === 5 || k === 6){
        rows.push(`<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}`, `<span>Corrente</span>${yn(powered[i], "collegata", "assente")}`);
        if (k === 5) rows.push(`<span>Effetto</span><span>+ rendimento industria/negozi</span>`, `<span>Costo mensile</span><span>${money(Math.round(TRC.port.mensile * diffMul()))}</span>`);
        else rows.push(`<span>Effetto</span><span>${S.stats.pop >= TRC.airport.pop * 0.75 ? "turismo e lavoro" : "serve più popolazione"}</span>`, `<span>Rumore</span><span>case vicine meno ambite</span>`, `<span>Costo mensile</span><span>${money(Math.round(TRC.airport.mensile * diffMul()))}</span>`);
      } else rows.push(`<span>Costo mensile</span><span>${money(Math.round((k === 3 ? TRC.tram.mensile : TRC.rail.mensile) * diffMul() * 100) / 100)}</span>`);
    }
    if (S.tiles[i] !== T.WATER || k) rows.push(`<span>Trasporto pubblico</span><span>${pc(trCov[i])}</span>`);
    if (trNoise[i] > 0.05) rows.push(`<span>Rumore aeroporto</span><span class="no">${pc(trNoise[i])}</span>`);
    $("infoRows").insertAdjacentHTML("beforeend", rows.join(""));
  };

  // ---- grafica ----
  const F = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function crossing(px, py, z, x, y){ // binari sopra la strada + segnali
    const nb = (dx, dy) => inb(x + dx, y + dy) && memb(trKind[(y + dy) * W + x + dx], 1), h = nb(1, 0) || nb(-1, 0), lw = Math.max(1, z * 0.07);
    for (const o of [0.36, 0.6]){ if (h) F("#cfc8ba", px, py + z * o, z, lw); else F("#cfc8ba", px + z * o, py, lw, z); }
    if (z >= 12) for (let s = 0.1; s < 1; s += 0.2){ if (h) F("#5a4636", px + z * s, py + z * 0.3, z * 0.06, z * 0.4); else F("#5a4636", px + z * 0.3, py + z * s, z * 0.4, z * 0.06); }
    if (z >= 14){ F("#ec6a52", px + z * 0.04, py + z * 0.04, z * 0.14, z * 0.14); F("#ec6a52", px + z * 0.82, py + z * 0.82, z * 0.14, z * 0.14); }
  }
  function track(px, py, z, x, y, k){
    const f = fam(k), tram = f === 2, onRoad = S.tiles[y * W + x] === T.ROAD, bridge = k === 7, a = [];
    for (const [dx, dy] of dirs) a.push(inb(x + dx, y + dy) && memb(trKind[(y + dy) * W + x + dx], f) ? 1 : 0);
    if (!a[0] && !a[1] && !a[2] && !a[3]) a[1] = a[3] = 1;
    const bw = tram ? 0.36 : 0.56, r0 = tram ? 0.4 : 0.34, r1 = tram ? 0.6 : 0.66, lw = Math.max(1, z * 0.045);
    if (!onRoad) { const col = bridge ? "#8d7458" : tram ? "#8f8a7d" : "#8a7f73"; const m = (1 - bw) / 2;
      F(col, px + z * m, py + z * m, z * bw, z * bw);
      if (a[0]) F(col, px + z * m, py, z * bw, z * m + 1); if (a[2]) F(col, px + z * m, py + z * (1 - m) - 1, z * bw, z * m + 1);
      if (a[3]) F(col, px, py + z * m, z * m + 1, z * bw); if (a[1]) F(col, px + z * (1 - m) - 1, py + z * m, z * m + 1, z * bw); }
    if (z >= 12 && !onRoad && !tram) for (let s = 0.12; s < 1; s += 0.2){ // traversine
      if (a[1] || a[3]) F("#5a4636", px + z * s, py + z * 0.3, z * 0.07, z * 0.4); if (a[0] || a[2]) F("#5a4636", px + z * 0.3, py + z * s, z * 0.4, z * 0.07); }
    const rc = tram ? "#c9d0d6" : "#e4e7ea";
    const H1 = (x0, x1) => { F(rc, px + z * x0, py + z * r0, z * (x1 - x0), lw); F(rc, px + z * x0, py + z * r1, z * (x1 - x0), lw); };
    const V1 = (y0, y1) => { F(rc, px + z * r0, py + z * y0, lw, z * (y1 - y0)); F(rc, px + z * r1, py + z * y0, lw, z * (y1 - y0)); };
    if (a[3]) H1(0, 0.5 + 0.2); if (a[1]) H1(0.5 - 0.2, 1); if (a[0]) V1(0, 0.7); if (a[2]) V1(0.3, 1);
    if (!a[3] && !a[1] && (a[0] || a[2])) { /* solo verticale */ }
    if (bridge){ const e = Math.max(1, z * 0.06); if (a[1] || a[3]){ F("#4a3a2a", px, py + z * 0.2, z, e); F("#4a3a2a", px, py + z * 0.8 - e, z, e); } if (a[0] || a[2]){ F("#4a3a2a", px + z * 0.2, py, e, z); F("#4a3a2a", px + z * 0.8 - e, py, e, z); } }
  }
  function station(px, py, z){
    F("#b8b1a3", px + z * 0.06, py + z * 0.06, z * 0.88, z * 0.88);
    box(px + z * 0.12, py + z * 0.34, z * 0.76, z * 0.5, z * 0.3, "#c8483a", "#e9e2d2");
    windows(px + z * 0.12, py + z * 0.84 - z * 0.3, z * 0.76, z * 0.3, 3, 1, "#5d6f84", z);
    F("#f2f0ea", px + z * 0.4, py + z * 0.06, z * 0.2, z * 0.16); F("#2b5fa8", px + z * 0.43, py + z * 0.09, z * 0.14, z * 0.1);
    F("#d9dde0", px + z * 0.06, py + z * 0.9, z * 0.88, Math.max(1, z * 0.04));
  }
  function stopDraw(px, py, z){
    F("#6b7078", px + z * 0.62, py + z * 0.56, z * 0.3, z * 0.04);
    F("#e8c547", px + z * 0.64, py + z * 0.26, z * 0.26, z * 0.3); F("#4a4f58", px + z * 0.62, py + z * 0.22, z * 0.3, z * 0.06);
    F("#5d6f84", px + z * 0.68, py + z * 0.32, z * 0.18, z * 0.14);
  }
  function port(px, py, z, i){
    F("#9aa0a3", px + z * 0.03, py + z * 0.03, z * 0.94, z * 0.94);
    const cols = ["#d9573f", "#3f7fd9", "#e8c547", "#4fa66b"], h = hash(i % W, (i / W) | 0, 9);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) F(cols[(h >> (r * 2 + c)) & 3], px + z * (0.1 + c * 0.24), py + z * (0.45 + r * 0.2), z * 0.2, z * 0.16);
    ctx.strokeStyle = "#e5533d"; ctx.lineWidth = Math.max(1.5, z * 0.07); ctx.beginPath(); ctx.moveTo(px + z * 0.65, py + z * 0.9); ctx.lineTo(px + z * 0.65, py + z * 0.18); ctx.lineTo(px + z * 0.96, py + z * 0.18); ctx.stroke();
    ctx.lineWidth = Math.max(1, z * 0.03); ctx.strokeStyle = "#2f3a44"; ctx.beginPath(); ctx.moveTo(px + z * 0.9, py + z * 0.18); ctx.lineTo(px + z * 0.9, py + z * 0.42); ctx.stroke();
    F("#2f3a44", px + z * 0.86, py + z * 0.42, z * 0.08, z * 0.08);
  }
  function airport(px, py, z){
    const w = z * 4, h = z * 3;
    F("#7f8588", px + z * 0.04, py + z * 0.04, w - z * 0.08, h - z * 0.08);
    F("#3a3e43", px + z * 0.15, py + z * 1.95, w - z * 0.3, z * 0.75);
    ctx.fillStyle = "#f2f2ee"; for (let x = 0.3; x < 3.7; x += 0.5) ctx.fillRect(px + z * x, py + z * 2.3 - Math.max(1, z * 0.025), z * 0.28, Math.max(1.5, z * 0.05));
    box(px + z * 0.2, py + z * 0.85, z * 2.2, z * 0.7, z * 0.5, "#dfe5ea", "#a9b4bd");
    windows(px + z * 0.2, py + z * 1.55 - z * 0.5, z * 2.2, z * 0.5, 8, 2, "#4f7aa0", z);
    box(px + z * 3.0, py + z * 0.9, z * 0.35, z * 0.35, z * 1.0, "#7fb2d0", "#dfe5ea");
    F("#e5533d", px + z * 3.1, py + z * 0.9 - z * 1.0 - z * 0.12, z * 0.15, z * 0.12);
    F("#ffffff", px + z * 1.2, py + z * 2.28, z * 0.9, z * 0.14); F("#ffffff", px + z * 1.55, py + z * 2.1, z * 0.18, z * 0.5); F("#e5533d", px + z * 1.2, py + z * 2.28, z * 0.1, z * 0.14);
  }
  MODS.push({
    id: "trasporti",
    save(){ const a = []; for (let i = 0; i < N; i++) if (trKind[i]) a.push([i, trKind[i]]); return { k: a, a: trAir }; },
    load(d){ if (trKind.length !== N) trKind = new Uint8Array(N); trKind.fill(0); trAir = []; keep = true; if (!d) return;
      for (const [i, k] of d.k || []) if (i >= 0 && i < N && TR_NOMI[k]) trKind[i] = k; for (const a of d.a || []) if (a >= 0 && a < N) trAir.push(a); },
    draw(c, ox, oy, z, x0, x1, y0, y1){
      const ov = { rail:trCov, tram:trCov, station:trCov, stop:trCov, port:trPort, airport:trNoise }[tool];
      if (ov){
        const col = tool === "airport" ? "#e5533d" : tool === "port" ? "#5aa0e0" : "#c9a0ff";
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = ov[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.1 + v * 0.35; c.fillStyle = col; c.fillRect(ox + x * z, oy + y * z, z, z); }
        c.globalAlpha = 1;
      }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
        const i = y * W + x, k = trKind[i]; if (!k || k === 6) continue;
        const px = ox + x * z, py = oy + y * z;
        if (k === 5) port(px, py, z, i);
        else { if (k === 8 || k === 10) crossing(px, py, z, x, y); else track(px, py, z, x, y, k === 9 ? 1 : k); if (k === 9 || k === 10) track(px, py, z, x, y, 3); if (k === 2) station(px, py, z); else if (k === 4) stopDraw(px, py, z); }
        if (z >= 12 && ((k === 2 && roadDist[i] > ROAD_REACH) || (k === 5 && !(roadDist[i] <= ROAD_REACH && powered[i])))) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
      }
      for (const a of trAir){
        const ax = a % W, ay = (a / W) | 0; if (ax > x1 || ay > y1 || ax + 4 < x0 || ay + 3 < y0) continue;
        airport(ox + ax * z, oy + ay * z, z);
        let ok = false; for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 4; xx++){ const j = (ay + yy) * W + ax + xx; if (roadDist[j] <= ROAD_REACH && powered[j]) ok = true; }
        if (z >= 12 && !ok) bolt(ox + (ax + 2) * z, oy + (ay + 1.5) * z, z * 0.3, "#ec6a52", true);
      }
    },
  });

  // ---- attrezzi nel vassoio ----
  const ICON = {
    rail:'<path d="M3 20L9 4M21 20L15 4" stroke="#c9d0d6" stroke-width="2" fill="none"/><path d="M5 16h14M6.5 11h11M8 6.5h8" stroke="#8a6a48" stroke-width="2.2"/>',
    station:'<rect x="3" y="9" width="18" height="11" fill="#e9e2d2"/><path d="M2 9l10-6 10 6z" fill="#c8483a"/><rect x="10" y="13" width="4" height="7" fill="#16202a"/><rect x="5" y="12" width="3" height="3" fill="#5d6f84"/><rect x="16" y="12" width="3" height="3" fill="#5d6f84"/>',
    tram:'<rect x="5" y="4" width="14" height="13" rx="3" fill="#e8c547"/><rect x="7" y="7" width="10" height="5" fill="#16202a"/><path d="M12 4V2M8 21l2-4M16 21l-2-4" stroke="#c9d0d6" stroke-width="2" fill="none"/>',
    stop:'<path d="M8 21V4" stroke="#c9d0d6" stroke-width="2"/><rect x="8" y="4" width="11" height="8" fill="#e8c547"/><path d="M11 8h5" stroke="#16202a" stroke-width="2"/>',
    port:'<path d="M3 20h18M7 20V6h10M17 6v6" stroke="#e5533d" stroke-width="2.2" fill="none"/><rect x="4" y="14" width="5" height="4" fill="#3f7fd9"/><rect x="10" y="14" width="5" height="4" fill="#e8c547"/>',
    airport:'<path d="M12 2l2 7 8 4v2l-8-2-1 6 3 2v1l-4-1-4 1v-1l3-2-1-6-8 2v-2l8-4z" fill="#dfe5ea"/>',
  };
  const DEF = [["rail","Binari",TRC.rail.cost],["station","Stazione",TRC.station.cost],["tram","Tram",TRC.tram.cost],["stop","Fermata",TRC.stop.cost],["port","Porto",TRC.port.cost],["airport","Aeroporto",TRC.airport.cost]];
  const tips = { rail:"Binari (trascina; sull'acqua fanno un ponte)", station:"Stazione ferroviaria (su binari o terreno libero)", tram:"Binari del tram (su strade o terreno libero)", stop:"Fermata del tram (su strada o tram)", port:"Porto (solo vicino all'acqua)", airport:"Aeroporto (4x3 caselle, sblocco a 2.000 abitanti)" };
  for (const [id, label, cost] of DEF){
    const b = document.createElement("button");
    b.className = "tool"; b.id = "tool-" + id; b.dataset.tool = id; b.setAttribute("aria-pressed", "false"); b.title = tips[id];
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg><b>${label}</b><small>€ ${fmt(cost)}</small>`;
    b.addEventListener("click", () => setTool(id));
    toolsEl.appendChild(b);
  }
}
