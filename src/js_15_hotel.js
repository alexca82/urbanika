// ======================= hotel e turismo =======================
// Edificio che richiede strada e corrente. Rende in base all'attrattività del luogo (parchi, acqua/spiaggia, stazione, porto,
// aeroporto, poca criminalità e inquinamento, servizi); troppi hotel vicini hanno rendimenti decrescenti.
// Porta posti di lavoro e domanda ai negozi nel raggio. Sblocco a 300 abitanti; a Costa ricavi +25%.
T.HOTEL ??= 23;
const HOTEL = { nome: "Hotel", cost: 2200, mensile: 70, raggio: 8, col: "#d86aa8", ricavo: 260, lavoro: 14, sblocco: 300, maxDom: 0.12 };
let hotCov = new Float32Array(N), hotN = 0, hotAct = 0, hotShare = 0, hotJobs = 0, hotInc = 0, hotAvg = 0, hotAttr = new Map();
const hotCost = () => Math.round(HOTEL.cost * diffMul());
const hotMon = () => Math.round(HOTEL.mensile * diffMul());
const hotOk = i => roadDist[i] <= ROAD_REACH && !!powered[i];
const hotCosta = () => S.scenario === "costa";
// attrattività 0..~1.1 del luogo i, con i fattori per il pannello info
function hotAttrOf(i){
  const x = i % W, y = (i / W) | 0, f = {};
  f.parchi = Math.min(1, parkV[i]) * 0.25;
  let wc = 0;
  for (let yy = Math.max(0, y - 4); yy <= Math.min(H - 1, y + 4); yy++) for (let xx = Math.max(0, x - 4); xx <= Math.min(W - 1, x + 4); xx++){ const t = S.tiles[yy * W + xx]; if (t === T.WATER || t === T.SAND) wc++; }
  f.mare = Math.min(1, wc / 14) * 0.25;
  let hm = 0; for (let yy = y - 4; yy <= y + 4; yy += 2) for (let xx = x - 4; xx <= x + 4; xx += 2) hm = Math.max(hm, hAt(xx, yy));
  f.vista = clamp((hm - hgt(i)) / 120, 0, 1) * 0.12 + (hgt(i) >= 24 && hgt(i) < 110 ? 0.05 : 0);   // colline: vista e turismo
  f.trasporti = ((typeof trCov !== "undefined" && trCov[i] > 0) ? 0.12 : 0) + ((typeof trPort !== "undefined" && trPort[i] > 0) ? 0.08 : 0) + ((typeof trNoise !== "undefined" && trNoise[i] > 0) ? 0.12 : 0);
  f.sicurezza = typeof IND !== "undefined" ? clamp((60 - IND.crim) / 60, 0, 1) * 0.12 : 0.06;
  let sv = 0; if (typeof svcCov !== "undefined") for (let k = 1; k <= 4; k++) if (svcCov[k] && svcCov[k][i] > 0) sv += 0.03;
  f.servizi = sv;
  const pf = clamp(1 - pollution[i] / 6, 0, 1);
  const a = (0.08 + f.parchi + f.mare + f.vista + f.trasporti + f.sicurezza + f.servizi) * (0.25 + 0.75 * pf);
  return { a, pf, f };
}
function hotCompute(){
  if (hotCov.length !== N) hotCov = new Float32Array(N);
  hotCov.fill(0); hotN = 0; hotAct = 0; hotShare = 0; hotJobs = 0; hotInc = 0; hotAvg = 0; hotAttr = new Map();
  const hs = [];
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.HOTEL){ hotN++; if (hotOk(i)) hs.push(i); }
  hotAct = hs.length; if (!hotAct) return;
  const r = HOTEL.raggio, mul = (DIFF.incMul ?? 1) * (hotCosta() ? 1.25 : 1), cityF = clamp(0.5 + (S.stats.pop || 0) / 1200, 0.5, 1);
  for (const h of hs){
    const o = hotAttrOf(h); let n = 0;
    for (const g of hs) if (g !== h && Math.hypot(g % W - h % W, ((g / W) | 0) - ((h / W) | 0)) <= r) n++;
    const dec = 1 / (1 + 0.4 * n), eff = o.a * dec;
    hotAttr.set(h, { ...o, n, eff }); hotAvg += o.a; hotInc += HOTEL.ricavo * eff * mul * cityF;
    hotJobs += Math.round(HOTEL.lavoro * (0.5 + 0.5 * Math.min(1, o.a)) * (0.4 + 0.6 * o.pf) * dec + 2);
    const cx = h % W, cy = (h / W) | 0, pw = Math.min(1, eff * 1.4) * (0.3 + 0.7 * o.pf);
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      const i = y * W + x, v = pw * (1 - 0.5 * d / r); if (v > hotCov[i]) hotCov[i] = v;
    }
  }
  hotAvg /= hotAct; hotInc = Math.round(hotInc);
  let num = 0, den = 0;
  for (let i = 0; i < N; i++){ if (S.tiles[i] !== T.C || !S.level[i]) continue; const j = JOB_C[S.level[i]]; den += j; num += j * hotCov[i]; }
  hotShare = den ? num / den : 0;
}
{
  const rc = recount;
  recount = function(){ rc(); hotCompute(); S.stats.cj += hotJobs; };
  const cd = computeDemand;
  computeDemand = function(){ cd(); if (hotShare > 0) demand.C = clamp(demand.C + HOTEL.maxDom * hotShare, -1, 1); };
  const mi = monthlyIncome; monthlyIncome = () => mi() + hotInc;
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), hotel: hotN * hotMon() });
  const pl = plan;
  plan = function(tl, a, b){
    if (tl !== "hotel") return pl(tl, a, b);
    const x = b.x, y = b.y, ok = [], bad = [];
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok, bad, cost: 0 };
    const i = y * W + x, t = S.tiles[i];
    if (isFlat(t) || t === T.TREE) return { ok: [i], bad, cost: hotCost() + (t === T.TREE ? 5 : 0) };
    return { ok, bad: [i], cost: 0 };
  };
  const ap = apply;
  apply = function(tl, p){
    if (tl !== "hotel") return ap(tl, p);
    if (!p.ok.length) return;
    if (S.stats.pop < HOTEL.sblocco && S.best < HOTEL.sblocco){ toast(`Hotel: si sblocca a ${fmt(HOTEL.sblocco)} abitanti.`); return; }
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; const i = p.ok[0]; S.tiles[i] = T.HOTEL; S.level[i] = 0; refreshAll();
    toast(hotOk(i) ? "Hotel aperto: porta turisti, lavoro e clienti ai negozi vicini." : "Hotel: serve una strada vicina e la corrente per funzionare.");
  };
  const pc = previewColor; previewColor = () => (tool === "hotel" && preview && preview.cost <= S.money) ? HOTEL.col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse|Molti negozi)/.test(h)) return h;
    if (S.stats.pop >= HOTEL.sblocco && !hotN && ((derived.parks || 0) >= 2 || hotAttrOf(((H >> 1) * W) + (W >> 1)).f.mare > 0.15)) return "La città ha parchi e acqua: un Hotel vicino a strada e corrente porta turisti e lavoro (tasto H).";
    if (hotN && hotAct < hotN) return "Un Hotel è inattivo: serve una strada vicina e la corrente.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    $("bRows").insertAdjacentHTML("beforeend", `<span>Turismo · ${hotN} hotel</span><span>${hotAct ? "+" + money(hotInc) + "/mese, " + hotJobs + " posti di lavoro" : "nessun hotel attivo"} (${money(-hotN * hotMon())}/mese)</span>`);
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, t = S.tiles[i], yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`, pc = v => Math.round(v * 100) + "%";
    if (t === T.HOTEL){
      $("infoTitle").textContent = HOTEL.nome;
      const o = hotAttr.get(i), ok = hotOk(i);
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}<span>Corrente</span>${yn(powered[i], "collegata", "assente")}` +
        (ok && o ? `<span>Attrattività</span><span>${pc(Math.min(1, o.a))}${o.pf < 0.5 ? " (inquinamento)" : ""}</span><span>Hotel vicini</span><span>${o.n}${o.n ? " (rendimento " + pc(1 / (1 + 0.4 * o.n)) + ")" : ""}</span><span>Turismo</span><span>${money(Math.round(HOTEL.ricavo * o.eff * (DIFF.incMul ?? 1) * (hotCosta() ? 1.25 : 1)))}/mese</span>` : "") +
        `<span>Effetto</span><span>${HOTEL.lavoro}+ posti di lavoro e più clienti ai negozi entro ${HOTEL.raggio} caselle</span><span>Costo mensile</span><span>${money(hotMon())}</span>`);
    } else if (t === T.C && hotCov[i] > 0) $("infoRows").insertAdjacentHTML("beforeend", `<span>Clienti turisti</span><span>${pc(Math.min(1, hotCov[i]))}</span>`);
  };
}
function hotDraw(px, py, z, i){
  ctx.fillStyle = "#8b8f8f"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  const m = z * 0.1;
  box(px + m, py + z * 0.4, z * 0.8, z * 0.44, z * 0.56, "#d86aa8", "#f1ece2");           // palazzo alto
  ctx.fillStyle = "#3a6ea5"; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) ctx.fillRect(px + z * (0.17 + k * 0.18), py + z * (0.24 + r * 0.14), z * 0.1, z * 0.08);   // finestre
  ctx.fillStyle = "#a63f7b"; ctx.fillRect(px + z * 0.3, py + z * 0.72, z * 0.4, z * 0.06);  // tettoia ingresso
  ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.43, py + z * 0.74, z * 0.14, z * 0.1);
  if (z >= 12){ ctx.fillStyle = "#fff6d0"; ctx.fillRect(px + z * 0.62, py + z * 0.02, z * 0.3, z * 0.15); ctx.fillStyle = "#a63f7b"; ctx.font = `bold ${Math.round(z * 0.14)}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("H", px + z * 0.77, py + z * 0.14); ctx.textAlign = "start"; }   // insegna
  if (z >= 12 && !hotOk(i)) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
MODS.push({
  id: "hotel",
  draw(c, ox, oy, z, x0, x1, y0, y1){
    if (hotCov.length !== N) return;
    if (tool === "hotel"){
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = hotCov[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.1 + Math.min(1, v) * 0.3; c.fillStyle = HOTEL.col; c.fillRect(ox + x * z, oy + y * z, z, z); }
      c.globalAlpha = 1;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y * W + x; if (S.tiles[i] === T.HOTEL) hotDraw(ox + x * z, oy + y * z, z, i); }
  },
});
{
  TOOLS.push({ id: "hotel", label: "Hotel", key: "h", cost: HOTEL.cost });
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-hotel"; b.dataset.tool = "hotel"; b.setAttribute("aria-pressed", "false"); b.title = "Hotel (h)";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="16" fill="#d86aa8"/><path d="M8 8h2M12 8h2M8 12h2M12 12h2" stroke="#f1ece2" stroke-width="2"/><rect x="10" y="15" width="4" height="5" fill="#16202a"/><rect x="15" y="2" width="6" height="4" fill="#fff6d0"/></svg><b>Hotel</b><small>€ ${fmt(HOTEL.cost)}</small>`;
  b.addEventListener("click", () => setTool("hotel"));
  const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
}
