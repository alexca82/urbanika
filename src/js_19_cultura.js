// ======================= cultura: biblioteca, museo, teatro =======================
// Edifici 1x1 (tile 30, 31, 32) che richiedono strada vicina e corrente. Ognuno ha un raggio d'effetto.
// Biblioteca: istruzione e valore del suolo, serve tutti i quartieri. Museo: turismo, valore del suolo, bonus hotel e negozi vicini.
// Teatro: intrattenimento, turismo, valore alto in raggio. Indicatore cultura 0-100 = copertura x qualità (rendimenti decrescenti),
// che aiuta la crescita residenziale ad alta densità, uffici/negozi e turismo. Si integra con IND di js_20 senza riscriverlo.
T.LIB ??= 30; T.MUS ??= 31; T.THE ??= 32;
const CUL = {
  library: { t: 30, nome: "Biblioteca", key: "y", cost: 900, mensile: 35, raggio: 10, col: "#b5683a", sblocco: 600, peso: 1, lavoro: 6, desc: "istruzione e valore del suolo, serve tutti i quartieri" },
  museum:  { t: 31, nome: "Museo", key: "n", cost: 4500, mensile: 140, raggio: 13, col: "#2f9a9a", sblocco: 5000, peso: 1.5, lavoro: 12, desc: "turismo, valore del suolo e clienti a hotel e negozi vicini" },
  theatre: { t: 32, nome: "Teatro", key: "t", cost: 3200, mensile: 110, raggio: 12, col: "#c23a4e", sblocco: 3000, peso: 1.2, lavoro: 10, desc: "intrattenimento, turismo e valore alto del suolo" },
};
const CUL_IDS = Object.keys(CUL), culOf = t => CUL_IDS.find(k => CUL[k].t === t);
const culCov = { library: new Float32Array(N), museum: new Float32Array(N), theatre: new Float32Array(N) };
const culN = { library: 0, museum: 0, theatre: 0 }, culAct = { library: 0, museum: 0, theatre: 0 };
let culShare = 0, culIdx = 0, culJobs = 0, culQual = 0, culCover = 0, culShC = 0;
const culCost = k => Math.round(CUL[k].cost * diffMul());
const culMon = k => Math.round(CUL[k].mensile * diffMul());
const culOk = i => roadDist[i] <= ROAD_REACH && !!powered[i];
const culUnl = k => (S.stats?.pop || 0) >= CUL[k].sblocco || (S.best || 0) >= CUL[k].sblocco;
const culTot = () => culN.library + culN.museum + culN.theatre;
function culCompute(){
  for (const k of CUL_IDS){ if (culCov[k].length !== N) culCov[k] = new Float32Array(N); culCov[k].fill(0); culN[k] = 0; culAct[k] = 0; }
  culShare = 0; culIdx = 0; culJobs = 0; culQual = 0; culCover = 0; culShC = 0;
  const tl = S.tiles; let any = 0;
  for (let i = 0; i < N; i++){
    const k = culOf(tl[i]); if (!k) continue;
    culN[k]++; if (!culOk(i)) continue;
    culAct[k]++; any++; culJobs += CUL[k].lavoro;
    const r = CUL[k].raggio, cv = culCov[k], cx = i % W, cy = (i / W) | 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      const j = y * W + x, v = 1 - 0.5 * d / r; if (v > cv[j]) cv[j] = v;
    }
  }
  if (!any) return;
  // qualità: rendimenti decrescenti sulla somma pesata (ogni edificio in più vale meno)
  const pts = CUL_IDS.reduce((s, k) => s + CUL[k].peso * (1 - Math.pow(0.6, culAct[k])) / 0.4, 0);
  culQual = 1 - Math.exp(-pts / 2.2);
  let pop = 0, cov = 0, cs = 0, cn = 0;
  for (let i = 0; i < N; i++){
    const t = tl[i], l = S.level[i]; if (!l) continue;
    const c = Math.max(culCov.library[i], culCov.museum[i], culCov.theatre[i]);
    if (t === T.R){ const p = POP[l]; pop += p; cov += p * Math.min(1, c * 1.4); }
    else if (t === T.C){ cn += JOB_C[l]; cs += JOB_C[l] * Math.min(1, c * 1.4); }
  }
  culCover = pop ? cov / pop : 0; culShC = cn ? cs / cn : 0;
  culIdx = Math.round(100 * culCover * culQual);
}
const cult01 = () => culIdx / 100;
let culWrapped = false;
function culWrap(){   // js_20 è caricato dopo: aggancio a svcIndicators al primo refresh
  if (culWrapped || typeof svcIndicators !== "function") return;
  culWrapped = true;
  const f = svcIndicators;
  svcIndicators = function(){
    f();
    IND.cult = culIdx;
    if (culAct.library) IND.istr = Math.min(100, IND.istr + Math.round(14 * Math.min(1, culCover * 1.2) * (1 - Math.pow(0.6, culAct.library)) / 0.4 * 0.8 + 4 * Math.min(1, culAct.museum)));
  };
  svcIndicators();
}
{
  const rc = recount;
  recount = function(){ rc(); culCompute(); S.stats.cj += culJobs; };
  const cd = computeDemand;
  computeDemand = function(){
    cd(); const c = cult01(); if (!c) return;
    demand.R = clamp(demand.R + 0.1 * c, -1, 1);                       // case più desiderabili
    demand.C = clamp(demand.C + 0.18 * c + 0.08 * culShC * (culAct.museum ? 1 : 0), -1, 1);   // negozi e uffici
  };
  const ld = landValue;
  landValue = i => {
    const t = S.tiles[i], m = t === T.R ? 1 : 0.6;
    return ld(i) + m * (culCov.library[i] * 0.12 + culCov.museum[i] * 0.15 + culCov.theatre[i] * 0.18) + (t === T.R ? 0.15 * cult01() : 0);
  };
  const ha = hotAttrOf; hotAttrOf = i => { const o = ha(i); o.a += culCov.museum[i] * 0.3 + culCov.theatre[i] * 0.22 + 0.15 * cult01(); return o; };
  const mi = monthlyIncome; monthlyIncome = () => Math.round(mi() * (1 + 0.06 * cult01()));
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), cultura: CUL_IDS.reduce((s, k) => s + culN[k] * culMon(k), 0) });
  const pl = plan;
  plan = function(tl, a, b){
    if (!CUL[tl]) return pl(tl, a, b);
    const x = b.x, y = b.y, ok = [], bad = [];
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok, bad, cost: 0 };
    const i = y * W + x, t = S.tiles[i];
    if (isFlat(t) || t === T.TREE) return { ok: [i], bad, cost: culCost(tl) + (t === T.TREE ? 5 : 0) };
    return { ok, bad: [i], cost: 0 };
  };
  const ap = apply;
  apply = function(tl, p){
    if (!CUL[tl]) return ap(tl, p);
    if (!p.ok.length) return;
    const c = CUL[tl];
    if (!culUnl(tl)){ toast(`${c.nome}: si sblocca a ${fmt(c.sblocco)} abitanti.`); return; }
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; const i = p.ok[0]; S.tiles[i] = c.t; S.level[i] = 0; refreshAll();
    toast(culOk(i) ? `${c.nome} aperto: ${c.desc}.` : `${c.nome}: serve una strada vicina e la corrente per funzionare.`);
  };
  const pc = previewColor; previewColor = () => (CUL[tool] && preview && preview.cost <= S.money) ? CUL[tool].col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse|Molti negozi)/.test(h)) return h;
    const pop = S.stats.pop || 0;
    for (const k of CUL_IDS) if (culN[k] && culAct[k] < culN[k]) return `${k === "library" ? "Una" : "Un"} ${CUL[k].nome} è inattiv${k === "library" ? "a" : "o"}: serve una strada vicina e la corrente.`;
    if (pop >= CUL.library.sblocco && !culN.library) return "I cittadini chiedono cultura: una Biblioteca vicino alle case alza istruzione e valore del suolo (tasto L).";
    if (pop >= CUL.theatre.sblocco && !culN.theatre) return "La città è grande: un Teatro porta svago, visitatori e valore alto in zona (tasto T).";
    if (pop >= CUL.museum.sblocco && !culN.museum) return "Un Museo attira visitatori e fa salire il valore dei quartieri vicini (tasto M).";
    if (culTot() && pop >= 8000 && culIdx < 25) return "Poca cultura: la Biblioteca, il Teatro o il Museo non coprono abbastanza case, ampliane la zona.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    const n = culTot(), v = culIdx;
    $("bRows").insertAdjacentHTML("beforeend", `<span>Cultura</span><span class="${v < 30 && n ? "no" : v > 60 ? "ok" : ""}">${v} / 100 · ${n ? culN.library + " bibl., " + culN.museum + " musei, " + culN.theatre + " teatri" : "nessun edificio"} (${money(-CUL_IDS.reduce((s, k) => s + culN[k] * culMon(k), 0))}/mese)</span>`);
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, t = S.tiles[i], k = culOf(t), yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`;
    if (k){
      const c = CUL[k];
      $("infoTitle").textContent = c.nome;
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}<span>Corrente</span>${yn(powered[i], "collegata", "assente")}` +
        `<span>Effetto</span><span>${c.desc} entro ${c.raggio} caselle</span><span>Cultura città</span><span>${culIdx} / 100</span><span>Costo mensile</span><span>${money(culMon(k))}</span>`);
    } else if ((t === T.R || t === T.C) && CUL_IDS.some(q => culCov[q][i] > 0)){
      const c = Math.max(culCov.library[i], culCov.museum[i], culCov.theatre[i]);
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Cultura vicina</span><span>${Math.round(Math.min(1, c) * 100)}%</span>`);
    }
  };
}
function culDraw(px, py, z, i, k){
  ctx.fillStyle = "#9a9a90"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  if (k === "library"){          // casetta in mattoni con tetto a falde e libri
    ctx.fillStyle = "#b5683a"; ctx.fillRect(px + z * 0.14, py + z * 0.38, z * 0.72, z * 0.46);
    ctx.fillStyle = "#6e3b22"; ctx.beginPath(); ctx.moveTo(px + z * 0.08, py + z * 0.4); ctx.lineTo(px + z * 0.5, py + z * 0.14); ctx.lineTo(px + z * 0.92, py + z * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4e6b8"; for (let q = 0; q < 3; q++) ctx.fillRect(px + z * (0.2 + q * 0.19), py + z * 0.46, z * 0.12, z * 0.14);   // finestre
    ctx.fillStyle = "#3d7a4a"; ctx.fillRect(px + z * 0.2, py + z * 0.66, z * 0.1, z * 0.1); ctx.fillStyle = "#c9a227"; ctx.fillRect(px + z * 0.3, py + z * 0.66, z * 0.08, z * 0.1);
    ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.58, py + z * 0.62, z * 0.14, z * 0.22);
  } else if (k === "museum"){    // tempio bianco con timpano dorato, colonne e scalinata
    ctx.fillStyle = "#d9d4c4"; ctx.fillRect(px + z * 0.08, py + z * 0.78, z * 0.84, z * 0.12);
    ctx.fillStyle = "#f4f0e4"; ctx.fillRect(px + z * 0.14, py + z * 0.36, z * 0.72, z * 0.42);
    ctx.fillStyle = "#c9a227"; ctx.beginPath(); ctx.moveTo(px + z * 0.08, py + z * 0.36); ctx.lineTo(px + z * 0.5, py + z * 0.12); ctx.lineTo(px + z * 0.92, py + z * 0.36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2f9a9a"; for (let q = 0; q < 5; q++) ctx.fillRect(px + z * (0.18 + q * 0.15), py + z * 0.4, z * 0.07, z * 0.36);   // colonne
    if (z >= 12){ ctx.fillStyle = "#2f9a9a"; ctx.fillRect(px + z * 0.47, py + z * 0.02, z * 0.03, z * 0.12); ctx.fillRect(px + z * 0.5, py + z * 0.02, z * 0.14, z * 0.07); }   // bandiera
  } else {                       // teatro: facciata rossa con tetto tondo e luci
    ctx.fillStyle = "#c23a4e"; ctx.fillRect(px + z * 0.1, py + z * 0.4, z * 0.8, z * 0.44);
    ctx.fillStyle = "#7d2231"; ctx.beginPath(); ctx.ellipse(px + z * 0.5, py + z * 0.4, z * 0.42, z * 0.26, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#f5d36a"; ctx.fillRect(px + z * 0.22, py + z * 0.52, z * 0.56, z * 0.08);   // marquee luminosa
    if (z >= 12){ ctx.fillStyle = "#fff6d0"; for (let q = 0; q < 6; q++) ctx.fillRect(px + z * (0.24 + q * 0.1), py + z * 0.535, z * 0.04, z * 0.04); }
    ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.42, py + z * 0.66, z * 0.16, z * 0.18);
    ctx.fillStyle = "#f5d36a"; ctx.beginPath(); ctx.arc(px + z * 0.5, py + z * 0.3, z * 0.06, 0, 7); ctx.fill();
  }
  if (z >= 12 && !culOk(i)) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
MODS.push({
  id: "cultura",
  newGame(){ culWrap(); },
  refresh(){ culWrap(); culUpdateBtns(); },
  load(){ culWrap(); },
  save(){ return { v: 1 }; },   // gli edifici stanno nelle tessere (30-32), già salvate
  draw(c, ox, oy, z, x0, x1, y0, y1){
    if (culCov.library.length !== N) return;
    if (CUL[tool]){
      const cv = culCov[tool];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = cv[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.1 + Math.min(1, v) * 0.25; c.fillStyle = CUL[tool].col; c.fillRect(ox + x * z, oy + y * z, z, z); }
      c.globalAlpha = 1;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y * W + x, k = culOf(S.tiles[i]); if (k) culDraw(ox + x * z, oy + y * z, z, i, k); }
  },
});
function culUpdateBtns(){
  for (const k of CUL_IDS){
    const b = $("tool-" + k); if (!b) continue; const c = CUL[k], sm = b.querySelector("small");
    if (sm) sm.textContent = culUnl(k) ? "€ " + fmt(c.cost) : "da " + fmt(c.sblocco) + " ab.";
    b.title = `${c.nome} (${c.key}): ${c.desc}` + (culUnl(k) ? "" : ` (sblocco a ${fmt(c.sblocco)} abitanti)`);
  }
}
{
  const svg = {
    library: `<rect x="4" y="10" width="16" height="10" fill="#b5683a"/><path d="M2 11l10-7 10 7z" fill="#6e3b22"/><rect x="10" y="14" width="4" height="6" fill="#16202a"/>`,
    museum: `<path d="M2 9l10-6 10 6z" fill="#c9a227"/><path d="M5 11v7M9 11v7M15 11v7M19 11v7" stroke="#2f9a9a" stroke-width="2"/><rect x="3" y="19" width="18" height="2" fill="#d9d4c4"/>`,
    theatre: `<rect x="4" y="11" width="16" height="9" fill="#c23a4e"/><path d="M3 12a9 8 0 0 1 18 0z" fill="#7d2231"/><rect x="7" y="13" width="10" height="2" fill="#f5d36a"/>`,
  };
  for (const k of CUL_IDS){
    const c = CUL[k];
    TOOLS.push({ id: k, label: c.nome, key: c.key, cost: c.cost });
    const b = document.createElement("button");
    b.className = "tool"; b.id = "tool-" + k; b.dataset.tool = k; b.setAttribute("aria-pressed", "false"); b.title = `${c.nome} (${c.key})`;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${svg[k]}</svg><b>${c.nome}</b><small>€ ${fmt(c.cost)}</small>`;
    b.addEventListener("click", () => setTool(k));
    const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
  }
}
window.CULX = { CUL, culN, culAct, get idx(){ return culIdx; } };
