// ======================= economia: mercato, centro commerciale, logistica, uffici direzionali =======================
// Edifici singoli (tile 35-38). Mercato: bancarelle di prossimità (negozi e residenze vicini), economico, serve la strada, la corrente lo potenzia, bonus se c'è una Fattoria vicina.
// Centro commerciale: grande, sblocco 4000 ab., forte domanda C, traffico, richiama da lontano. Logistica: bonus a industrie, porto e ferrovia vicini, camion.
// Uffici direzionali: sblocco 8000 ab., posti qualificati, bonus a banche e hotel vicini. Più edifici dello stesso tipo vicini rendono meno (1, 1/2, 1/4...).
T.MARKET ??= 35; T.MALL ??= 36; T.LOGI ??= 37; T.OFFICE ??= 38;
const ECO = {
  market:   { t: T.MARKET, nome: "Mercato rionale", key: "m", cost: 350,   mensile: 12,  raggio: 6,  col: "#e8a33c", sblocco: 0,    ricavo: 0,   lavoro: 4,  needPow: false },
  mall:     { t: T.MALL,   nome: "Centro commerciale", key: "k", cost: 9000, mensile: 380, raggio: 14, col: "#5aa0e0", sblocco: 4000, ricavo: 650, lavoro: 60, needPow: true },
  logistics:{ t: T.LOGI,   nome: "Magazzino logistico", key: "l", cost: 4500, mensile: 200, raggio: 9, col: "#9a8f7a", sblocco: 1500, ricavo: 300, lavoro: 28, needPow: true },
  offices:  { t: T.OFFICE, nome: "Uffici direzionali", key: "o", cost: 16000, mensile: 600, raggio: 12, col: "#7a8fd8", sblocco: 8000, ricavo: 900, lavoro: 80, needPow: true },
};
const ECO_IDS = Object.keys(ECO);
let ecoCov = {}, ecoN = {}, ecoAct = {}, ecoInfo = new Map(), ecoInc = 0, ecoJobs = 0, ecoShR = 0, ecoShC = 0, ecoShI = 0, ecoDem = { C: 0, I: 0, R: 0 };
for (const k of ECO_IDS){ ecoCov[k] = new Float32Array(N); ecoN[k] = 0; ecoAct[k] = 0; }
const ecoCost = k => Math.round(ECO[k].cost * diffMul());
const ecoMon = k => Math.round(ECO[k].mensile * diffMul());
const ecoOk = (k, i) => roadDist[i] <= ROAD_REACH && (!ECO[k].needPow || !!powered[i]);
const ecoKind = t => ECO_IDS.find(k => ECO[k].t === t);
function ecoNear(i, r, f){   // conta le caselle entro r che soddisfano f
  const x = i % W, y = (i / W) | 0; let n = 0;
  for (let yy = Math.max(0, y - r); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(W - 1, x + r); xx++) if (f(yy * W + xx)) n++;
  return n;
}
function ecoCompute(){
  ecoInfo = new Map(); ecoInc = 0; ecoJobs = 0; ecoDem = { C: 0, I: 0, R: 0 };
  const lists = {}, mul = DIFF.incMul ?? 1, pop = S.stats.pop || 0, cityF = clamp(0.5 + pop / 3000, 0.5, 1);
  for (const k of ECO_IDS){ if (ecoCov[k].length !== N) ecoCov[k] = new Float32Array(N); ecoCov[k].fill(0); ecoN[k] = 0; lists[k] = []; }
  for (let i = 0; i < N; i++){ const k = ecoKind(S.tiles[i]); if (k){ ecoN[k]++; if (ecoOk(k, i)) lists[k].push(i); } }
  for (const k of ECO_IDS){
    const E = ECO[k], ls = lists[k], r = E.raggio; ecoAct[k] = ls.length;
    const seen = new Map();
    for (const b of ls){
      const cx = b % W, cy = (b / W) | 0;
      let n = 0; for (const g of ls) if (g !== b && Math.hypot(g % W - cx, ((g / W) | 0) - cy) <= r) n++;
      const dec = 1 / (1 + 0.5 * n); let q = 1, extra = "", own = 0;
      if (k === "market"){ q = (powered[b] ? 1.4 : 1) * (ecoNear(b, r + 2, j => S.tiles[j] === T.FARM) ? 1.3 : 1); extra = (powered[b] ? "corrente: +40%" : "senza corrente: bancarelle") + (q > 1.4 || (!powered[b] && q > 1) ? ", prodotti agricoli +30%" : ""); }
      else if (k === "mall"){ q = 1 + 0.1 * Math.min(4, ecoNear(b, 3, j => S.tiles[j] === T.ROAD) / 4); own = E.ricavo * dec * cityF * mul; extra = "richiama clienti entro " + r + " caselle"; }
      else if (k === "logistics"){
        const tr = ecoNear(b, r, j => typeof trKind !== "undefined" && (S.tiles[j] === T.TRK || S.tiles[j] === T.TRB) && (trKind[j] === 5 || trKind[j] === 2)), ind = ecoNear(b, r, j => S.tiles[j] === T.I && S.level[j] > 0);
        q = 1 + 0.35 * Math.min(1, tr / 3); own = E.ricavo * dec * (0.4 + Math.min(1, ind / 8)) * (1 + 0.5 * Math.min(1, tr / 3)) * mul; extra = `${ind} industrie, ${tr ? "porto/ferrovia vicini +" : "nessun porto/ferrovia"}`;
      } else {
        const bk = ecoNear(b, r, j => S.tiles[j] === T.BANK), ht = ecoNear(b, r, j => S.tiles[j] === T.HOTEL);
        q = 1 + 0.15 * Math.min(3, bk) + 0.1 * Math.min(3, ht); own = E.ricavo * dec * cityF * (1 + 0.3 * Math.min(3, bk) + 0.2 * Math.min(3, ht)) * mul; extra = `${bk} banche, ${ht} hotel vicini`;
      }
      const jobs = Math.round(E.lavoro * dec + 1); ecoJobs += jobs; ecoInc += own;
      ecoInfo.set(b, { n, dec, q, own, extra, jobs });
      for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
        const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
        const i = y * W + x, v = (1 - 0.5 * d / r) * q * dec; (seen.get(i) || seen.set(i, []).get(i)).push(v);
      }
    }
    for (const [i, a] of seen){ a.sort((p, q) => q - p); let w = 1, s = 0; for (const v of a){ s += v * w; w /= 2; } ecoCov[k][i] = Math.min(1.4, s); }
  }
  // quote pesate e effetti aggregati
  let nC = 0, dC = 0, nI = 0, dI = 0, nR = 0, dR = 0, inc = 0;
  for (let i = 0; i < N; i++){
    const t = S.tiles[i], l = S.level[i]; if (!l) continue;
    if (t === T.C){ const j = JOB_C[l], v = Math.min(1.4, ecoCov.market[i] + ecoCov.mall[i]); dC += j; nC += j * v; inc += j * 0.5 * (ecoCov.market[i] + 0.8 * ecoCov.mall[i]); }
    else if (t === T.I){ const j = JOB_I[l], v = ecoCov.logistics[i]; dI += j; nI += j * v; inc += j * 0.4 * v; }
    else if (t === T.R){ const j = POP[l]; dR += j; nR += j * Math.min(1.4, ecoCov.market[i] + 0.5 * ecoCov.offices[i]); }
  }
  ecoShC = dC ? nC / dC : 0; ecoShI = dI ? nI / dI : 0; ecoShR = dR ? nR / dR : 0;
  ecoInc = Math.round((ecoInc + inc * 0.35) * 1); ecoInc = Math.round(ecoInc);
  ecoDem.C = 0.1 * Math.min(1.4, ecoShC) + 0.12 * Math.min(2, ecoAct.mall); ecoDem.I = 0.1 * Math.min(1.4, ecoShI); ecoDem.R = 0.1 * Math.min(1.4, ecoShR) + (ecoAct.offices ? 0.06 : 0);
}
const ecoTot = () => ECO_IDS.reduce((s, k) => s + ecoN[k], 0);
const ecoMonTot = () => ECO_IDS.reduce((s, k) => s + ecoN[k] * ecoMon(k), 0);
{
  const rc = recount;
  recount = function(){ rc(); ecoCompute(); S.stats.cj += ecoJobs; };
  const ct = computeTraffic;
  computeTraffic = function(){
    ct();
    for (const k of ["mall", "logistics"]) for (let i = 0; i < N; i++) if (S.tiles[i] === ECO[k].t && ecoOk(k, i)){
      const x = i % W, y = (i / W) | 0, a = k === "mall" ? 60 : 45;
      for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(W - 1, x + 2); xx++) if (S.tiles[yy * W + xx] === T.ROAD) traf[yy * W + xx] += a / 3;
    }
  };
  const cd = computeDemand;
  computeDemand = function(){ cd(); demand.C = clamp(demand.C + ecoDem.C, -1, 1); demand.I = clamp(demand.I + ecoDem.I, -1, 1); demand.R = clamp(demand.R + ecoDem.R, -1, 1); };
  const mi = monthlyIncome; monthlyIncome = () => mi() + ecoInc;
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), economia: ecoMonTot() });
  const pl = plan;
  plan = function(tl, a, b){
    if (!ECO[tl]) return pl(tl, a, b);
    const x = b.x, y = b.y, ok = [], bad = [];
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok, bad, cost: 0 };
    const i = y * W + x, t = S.tiles[i];
    if (isFlat(t) || t === T.TREE) return { ok: [i], bad, cost: ecoCost(tl) + (t === T.TREE ? 5 : 0) };
    return { ok, bad: [i], cost: 0 };
  };
  const ap = apply;
  apply = function(tl, p){
    if (!ECO[tl]) return ap(tl, p);
    if (!p.ok.length) return;
    const E = ECO[tl];
    if (E.sblocco && S.stats.pop < E.sblocco && S.best < E.sblocco){ toast(`${E.nome}: si sblocca a ${fmt(E.sblocco)} abitanti.`); return; }
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; const i = p.ok[0]; S.tiles[i] = E.t; S.level[i] = 0; refreshAll();
    toast(ecoOk(tl, i) ? { market: "Mercato aperto: negozi e case vicini ne approfittano.", mall: "Centro commerciale aperto: forte richiamo, ma attenzione al traffico.", logistics: "Magazzino logistico attivo: industrie, porto e ferrovia vicini rendono di più.", offices: "Uffici direzionali attivi: posti qualificati e bonus a banche e hotel." }[tl] : `${E.nome}: serve una strada vicina${E.needPow ? " e la corrente" : ""} per funzionare.`);
  };
  const pc = previewColor; previewColor = () => (ECO[tool] && preview && preview.cost <= S.money) ? ECO[tool].col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse|Molti negozi)/.test(h)) return h;
    const pop = S.stats.pop || 0;
    for (const k of ECO_IDS) if (ecoN[k] > ecoAct[k]) return `${ECO[k].nome} inattivo: serve una strada vicina${ECO[k].needPow ? " e la corrente" : ""}.`;
    if (pop >= 150 && !ecoN.market) return "Un Mercato rionale (tasto M) è economico: più clienti ai negozi e case più ambite.";
    if (pop >= ECO.mall.sblocco && !ecoN.mall) return "Centro commerciale sbloccato (tasto K): forte richiamo per i negozi, ma porta traffico.";
    if (pop >= ECO.logistics.sblocco && !ecoN.logistics) return "Un Magazzino logistico (tasto L) aiuta industrie, porto e ferrovia.";
    if (pop >= ECO.offices.sblocco && !ecoN.offices) return "Uffici direzionali sbloccati (tasto O): lavoro qualificato e bonus a banche e hotel.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    if (!ecoTot()) return;
    const part = ECO_IDS.filter(k => ecoN[k]).map(k => `${ecoN[k]} ${ECO[k].nome.split(" ")[0].toLowerCase()}`).join(", ");
    $("bRows").insertAdjacentHTML("beforeend", `<span>Economia · ${part}</span><span>+${money(ecoInc)}/mese, ${ecoJobs} posti; negozi ${Math.round(ecoShC * 100)}%, industrie ${Math.round(ecoShI * 100)}%, case ${Math.round(ecoShR * 100)}% serviti (${money(-ecoMonTot())}/mese)</span>`);
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, t = S.tiles[i], k = ecoKind(t), yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`, pc = v => Math.round(v * 100) + "%";
    if (k){
      const E = ECO[k], o = ecoInfo.get(i);
      $("infoTitle").textContent = E.nome;
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}<span>Corrente</span>${E.needPow ? yn(powered[i], "collegata", "assente") : `<span>${powered[i] ? "collegata: resa +40%" : "non necessaria"}</span>`}` +
        (o ? `<span>Vicini uguali</span><span>${o.n}${o.n ? " (rendimento " + pc(o.dec) + ")" : ""}</span><span>Effetto</span><span>${o.extra}</span>${o.own ? `<span>Entrate proprie</span><span>${money(Math.round(o.own))}/mese</span>` : ""}<span>Posti di lavoro</span><span>${o.jobs}</span>` : "") +
        `<span>Raggio</span><span>${E.raggio} caselle</span><span>Costo mensile</span><span>${money(ecoMon(k))}</span>`);
    } else if (t === T.C || t === T.R || t === T.I){
      const v = t === T.C ? ecoCov.market[i] + ecoCov.mall[i] : t === T.I ? ecoCov.logistics[i] : ecoCov.market[i] + 0.5 * ecoCov.offices[i];
      if (v > 0) $("infoRows").insertAdjacentHTML("beforeend", `<span>Servizi economici</span><span>${pc(Math.min(1, v))}${t === T.C ? " (mercato, centro comm.)" : t === T.I ? " (logistica)" : " (mercato, uffici)"}</span>`);
    }
  };
}
function ecoDraw(k, px, py, z, i){
  ctx.fillStyle = "#8b8f8f"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  if (k === "market"){   // tettoie a strisce
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++){ const x = px + z * (0.1 + c * 0.45), y = py + z * (0.12 + r * 0.45);
      ctx.fillStyle = (r + c) & 1 ? "#e5533d" : "#f4efe6"; ctx.fillRect(x, y, z * 0.38, z * 0.18); ctx.fillStyle = "#e5533d"; ctx.fillRect(x + z * 0.08, y, z * 0.08, z * 0.18); ctx.fillRect(x + z * 0.24, y, z * 0.08, z * 0.18);
      ctx.fillStyle = "#b7865a"; ctx.fillRect(x + z * 0.04, y + z * 0.18, z * 0.3, z * 0.1); if (z >= 12){ ctx.fillStyle = (r * 2 + c) & 1 ? "#6cc070" : "#e8a33c"; ctx.fillRect(x + z * 0.08, y + z * 0.19, z * 0.1, z * 0.06); } }
  } else if (k === "mall"){   // blocco largo con insegna e parcheggio
    ctx.fillStyle = "#4a4f55"; ctx.fillRect(px + z * 0.06, py + z * 0.72, z * 0.88, z * 0.22);
    box(px + z * 0.06, py + z * 0.34, z * 0.88, z * 0.38, z * 0.22, "#5aa0e0", "#e8edf0");
    ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.4, py + z * 0.5, z * 0.2, z * 0.22);
    ctx.fillStyle = "#e8c547"; ctx.fillRect(px + z * 0.1, py + z * 0.1, z * 0.8, z * 0.14);
    if (z >= 12){ ctx.fillStyle = "#16202a"; ctx.font = `bold ${Math.round(z * 0.12)}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("SHOP", px + z * 0.5, py + z * 0.21); ctx.textAlign = "start"; }
  } else if (k === "logistics"){   // capannone con portoni e container
    box(px + z * 0.08, py + z * 0.3, z * 0.84, z * 0.5, z * 0.2, "#7c8590", "#c9ced0");
    ctx.fillStyle = "#4a4f55"; for (let c = 0; c < 3; c++) ctx.fillRect(px + z * (0.16 + c * 0.26), py + z * 0.58, z * 0.18, z * 0.22);
    ctx.fillStyle = "#e5533d"; ctx.fillRect(px + z * 0.1, py + z * 0.06, z * 0.24, z * 0.12); ctx.fillStyle = "#3a6ea5"; ctx.fillRect(px + z * 0.36, py + z * 0.06, z * 0.24, z * 0.12); ctx.fillStyle = "#e8a33c"; ctx.fillRect(px + z * 0.62, py + z * 0.06, z * 0.24, z * 0.12);
  } else {   // torre di vetro
    box(px + z * 0.16, py + z * 0.4, z * 0.68, z * 0.42, z * 0.62, "#7a8fd8", "#b9c6e8");
    ctx.fillStyle = "#e8f2ff"; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) ctx.fillRect(px + z * (0.24 + c * 0.2), py + z * (0.14 + r * 0.12), z * 0.12, z * 0.07);
    ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.43, py + z * 0.72, z * 0.14, z * 0.1);
  }
  if (z >= 12 && !ecoOk(k, i)) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
MODS.push({
  id: "economia",
  draw(c, ox, oy, z, x0, x1, y0, y1){
    if (ecoCov.market.length !== N) return;
    if (ECO[tool]){
      const cv = ecoCov[tool];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = cv[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.1 + Math.min(1, v) * 0.3; c.fillStyle = ECO[tool].col; c.fillRect(ox + x * z, oy + y * z, z, z); }
      c.globalAlpha = 1;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y * W + x, k = ecoKind(S.tiles[i]); if (k) ecoDraw(k, ox + x * z, oy + y * z, z, i); }
  },
});
{
  const ICONS = {
    market: '<path d="M3 9l2-5h14l2 5z" fill="#e5533d"/><path d="M7 9v-5M12 9v-5M17 9v-5" stroke="#f4efe6" stroke-width="2"/><rect x="4" y="11" width="16" height="3" fill="#b7865a"/><circle cx="8" cy="17" r="2" fill="#6cc070"/><circle cx="14" cy="17" r="2" fill="#e8a33c"/>',
    mall: '<rect x="3" y="9" width="18" height="11" fill="#5aa0e0"/><rect x="3" y="4" width="18" height="4" fill="#e8c547"/><rect x="10" y="14" width="4" height="6" fill="#16202a"/>',
    logistics: '<path d="M3 20V10l9-5 9 5v10z" fill="#7c8590"/><rect x="6" y="13" width="3" height="7" fill="#4a4f55"/><rect x="10.5" y="13" width="3" height="7" fill="#4a4f55"/><rect x="15" y="13" width="3" height="7" fill="#4a4f55"/>',
    offices: '<rect x="6" y="3" width="12" height="17" fill="#7a8fd8"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" stroke="#e8f2ff" stroke-width="2"/>',
  };
  for (const k of ECO_IDS){
    const E = ECO[k];
    TOOLS.push({ id: k, label: E.nome.split(" ")[0], key: E.key, cost: E.cost });
    const b = document.createElement("button");
    b.className = "tool"; b.id = "tool-" + k; b.dataset.tool = k; b.setAttribute("aria-pressed", "false"); b.title = `${E.nome} (${E.key})`;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><b>${E.nome.split(" ")[0]}</b><small>€ ${fmt(E.cost)}</small>`;
    b.addEventListener("click", () => setTool(k));
    const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
  }
}
