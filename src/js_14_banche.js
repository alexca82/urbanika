// ======================= banche =======================
// Edificio che richiede strada e corrente. Nel raggio, negozi e industrie rendono di più (entrate e crescita);
// più banche sullo stesso lotto hanno rendimenti decrescenti (1, 1/2, 1/4...). Prestito semplice per uscire da una crisi.
T.BANK ??= 22;
const BANCA = { nome: "Banca", cost: 1800, mensile: 90, raggio: 10, col: "#e8c547", maxInc: 0.25, maxDom: 0.15, prestito: 3000, rata: 290, rate: 12 };
let bankCov = new Float32Array(N), bankN = 0, bankAct = 0, bankShare = 0;   // copertura 0..1.2, banche totali/attive, quota pesata di lavoro coperto
const loan = { left: 0 };                                                   // rate residue del prestito
const bankCost = () => Math.round(BANCA.cost * diffMul());
const bankOk = i => roadDist[i] <= ROAD_REACH && !!powered[i];
function bankCompute(){
  if (bankCov.length !== N) bankCov = new Float32Array(N);
  bankCov.fill(0); bankN = 0; bankAct = 0;
  const banks = [];
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.BANK){ bankN++; if (bankOk(i)) banks.push(i); }
  bankAct = banks.length;
  if (!bankAct){ bankShare = 0; return; }
  const r = BANCA.raggio, lst = [];
  const seen = new Map();
  for (const b of banks){
    const cx = b % W, cy = (b / W) | 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++)
      for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
        const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
        const i = y * W + x, v = 1 - 0.5 * d / r; (seen.get(i) || seen.set(i, []).get(i)).push(v);
      }
  }
  for (const [i, a] of seen){ a.sort((p, q) => q - p); let w = 1, s = 0; for (const v of a){ s += v * w; w /= 2; } bankCov[i] = Math.min(1.2, s); }
  bankShareCalc();
}
function bankShareCalc(){
  let num = 0, den = 0;
  if (bankAct) for (let i = 0; i < N; i++){
    const t = S.tiles[i], l = S.level[i]; if ((t !== T.C && t !== T.I) || !l) continue;
    const j = (t === T.C ? JOB_C : JOB_I)[l]; den += j; num += j * bankCov[i];
  }
  bankShare = den ? num / den : 0;
}
// aggancio alla simulazione
{
  const cd = computeDemand;
  computeDemand = function(){ cd(); if (bankShare > 0){ const b = BANCA.maxDom * bankShare; demand.C = clamp(demand.C + b, -1, 1); demand.I = clamp(demand.I + b, -1, 1); } };
  const mi = monthlyIncome; monthlyIncome = () => Math.round(mi() * (1 + BANCA.maxInc * bankShare));
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), banche: Math.round(bankN * BANCA.mensile * diffMul()) });
  const pl = plan;
  plan = function(tl, a, b){
    if (tl !== "bank") return pl(tl, a, b);
    const x = b.x, y = b.y, ok = [], bad = [];
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok, bad, cost: 0 };
    const i = y * W + x, t = S.tiles[i];
    if (isFlat(t) || t === T.TREE) return { ok: [i], bad, cost: bankCost() + (t === T.TREE ? 5 : 0) };
    return { ok, bad: [i], cost: 0 };
  };
  const ap = apply;
  apply = function(tl, p){
    if (tl !== "bank") return ap(tl, p);
    if (!p.ok.length) return;
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; const i = p.ok[0]; S.tiles[i] = T.BANK; S.level[i] = 0; refreshAll();
    toast(bankOk(i) ? "Banca costruita: negozi e industrie vicini rendono di più." : "Banca: serve una strada vicina e la corrente per funzionare.");
  };
  const pc = previewColor; previewColor = () => (tool === "bank" && preview && preview.cost <= S.money) ? BANCA.col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse)/.test(h)) return h;
    const jobs = (S.stats.cj || 0) + (S.stats.ij || 0);
    if (jobs > 120 && !bankN) return "Molti negozi e industrie: una Banca vicina ne aumenta le entrate (tasto B).";
    if (jobs > 400 && bankAct && bankShare < 0.35) return "Poche attività sono coperte dalle banche: costruiscine un'altra dove negozi e industrie sono più fitti.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    const rows = $("bRows"), L = S.last;
    rows.insertAdjacentHTML("beforeend", `<span>Banche · ${bankN}</span><span>${bankAct ? "+" + Math.round(BANCA.maxInc * bankShare * 100) + "% entrate attività" : "nessuna attiva"} (${money(-Math.round(bankN * BANCA.mensile * diffMul()))}/mese)</span>`);
    if (loan.left) rows.insertAdjacentHTML("beforeend", `<span>Prestito bancario</span><span class="no">${loan.left} rate da ${money(BANCA.rata)}</span>`);
    else if (bankAct && !(window.COMMISSARIO && COMMISSARIO.attivo()) && S.money < 2000)
      rows.insertAdjacentHTML("beforeend", `<span>Prestito bancario</span><span><button class="btn" id="loanBtn">Ottieni ${money(BANCA.prestito)}</button> <small>${BANCA.rate} rate da ${money(BANCA.rata)}</small></span>`);
  };
  $("bRows").addEventListener("click", e => {
    if (e.target.id !== "loanBtn" || loan.left || !bankAct) return;
    S.money += BANCA.prestito; loan.left = BANCA.rate; toast(`Prestito di ${money(BANCA.prestito)}: ${BANCA.rate} rate mensili da ${money(BANCA.rata)}.`); fillBudget(); dirtyHud = true;
  });
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, t = S.tiles[i], yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`;
    if (t === T.BANK){
      $("infoTitle").textContent = BANCA.nome;
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Raggio</span><span>${BANCA.raggio} caselle</span><span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}<span>Corrente</span>${yn(powered[i], "collegata", "assente")}<span>Effetto</span><span>fino a +${Math.round(BANCA.maxInc * 100)}% entrate e più crescita a negozi/industrie</span><span>Costo mensile</span><span>${money(Math.round(BANCA.mensile * diffMul()))}</span>`);
    } else if (t === T.C || t === T.I) $("infoRows").insertAdjacentHTML("beforeend", `<span>Copertura bancaria</span><span>${Math.round(Math.min(1, bankCov[i]) * 100)}%</span>`);
  };
}
function bankDraw(px, py, z, i){
  ctx.fillStyle = "#8b8f8f"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  const m = z * 0.1;
  box(px + m, py + z * 0.36, z * 0.8, z * 0.48, z * 0.4, "#e8e2d2", "#c9c2ae");
  ctx.fillStyle = "#b9a35a"; ctx.fillRect(px + m, py + z * 0.36 - z * 0.4 - z * 0.06, z * 0.8, z * 0.06);       // cornice
  ctx.fillStyle = "#f4efe6"; for (let k = 0; k < 4; k++) ctx.fillRect(px + z * (0.17 + k * 0.2), py + z * 0.84 - z * 0.34, z * 0.07, z * 0.34);   // colonne
  ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.43, py + z * 0.7, z * 0.14, z * 0.14);
  if (z >= 14){ ctx.fillStyle = "#c9a227"; ctx.font = `bold ${Math.round(z * 0.3)}px sans-serif`; ctx.textAlign = "center"; ctx.fillText("$", px + z * 0.5, py + z * 0.34 - z * 0.12); ctx.textAlign = "start"; }
  if (z >= 12 && !bankOk(i)) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
MODS.push({
  id: "banche",
  refresh: bankCompute,
  day(){
    bankShareCalc();
    if (loan.left && S.day % 30 === 1){ S.money -= BANCA.rata; if (!--loan.left) toast("Prestito bancario estinto."); }
  },
  save(){ return { loan: loan.left }; },
  load(d){ loan.left = clamp(+(d && d.loan) || 0, 0, BANCA.rate); },
  draw(c, ox, oy, z, x0, x1, y0, y1){
    if (bankCov.length !== N) return;
    if (tool === "bank"){
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = bankCov[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.1 + Math.min(1, v) * 0.3; c.fillStyle = BANCA.col; c.fillRect(ox + x * z, oy + y * z, z, z); }
      c.globalAlpha = 1;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y * W + x; if (S.tiles[i] === T.BANK) bankDraw(ox + x * z, oy + y * z, z, i); }
  },
});
{
  const t = { id: "bank", label: "Banca", key: "b", cost: BANCA.cost };
  TOOLS.push(t);
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-bank"; b.dataset.tool = "bank"; b.setAttribute("aria-pressed", "false"); b.title = "Banca (b)";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-5 9 5z" fill="#e8c547"/><path d="M5 11v7M10 11v7M14 11v7M19 11v7" stroke="#e8e2d2" stroke-width="2"/><rect x="3" y="19" width="18" height="2" fill="#e8e2d2"/></svg><b>Banca</b><small>€ ${fmt(BANCA.cost)}</small>`;
  b.addEventListener("click", () => setTool("bank"));
  const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
}
