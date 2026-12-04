// ======================= università =======================
// Edificio 2x2 (tutte le caselle T.UNI, ancora = angolo in alto a sinistra). Se ne può costruire una ogni 50.000 abitanti
// (sblocco a 50.000; se la popolazione scende le esistenti restano). Richiede strada vicina e corrente.
// Effetti nel raggio: istruzione molto più alta, domanda di negozi/uffici (C) e posti qualificati, valore del suolo
// (più alto per le case: giovani), turismo degli hotel, un po' di traffico di studenti sulle strade vicine.
T.UNI ??= 25;
const UNIV = { nome: "Università", cost: 15000, mensile: 600, raggio: 14, col: "#7a5cc0", ogni: 50000, lavoro: 60, istr: 45 };
let uniA = [], uniCov = new Float32Array(N), uniN = 0, uniAct = 0, uniJobs = 0, uniShare = 0;
const uniCost = () => Math.round(UNIV.cost * diffMul());
const uniMon = () => Math.round(UNIV.mensile * diffMul());
const uniMax = () => Math.floor((S.stats?.pop || 0) / UNIV.ogni);
const uniCells = a => [a, a + 1, a + W, a + W + 1];
const uniOk = a => uniCells(a).some(i => roadDist[i] <= ROAD_REACH) && !!powered[a];
const uniAt = i => { for (const a of uniA) if (i === a || i === a + 1 || i === a + W || i === a + W + 1) return a; return -1; };
function uniCompute(){
  if (uniCov.length !== N) uniCov = new Float32Array(N);
  uniCov.fill(0); uniAct = 0; uniJobs = 0; uniShare = 0;
  uniA = uniA.filter(a => a % W < W - 1 && uniCells(a).every(i => S.tiles[i] === T.UNI));   // demolita una casella: sparisce tutto
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.UNI && uniAt(i) < 0) S.tiles[i] = T.GRASS;
  uniN = uniA.length;
  const r = UNIV.raggio;
  for (const a of uniA){
    if (!uniOk(a)) continue;
    uniAct++; uniJobs += UNIV.lavoro;
    const cx = (a % W) + 1, cy = ((a / W) | 0) + 1;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      const i = y * W + x, v = 1 - 0.5 * d / r; if (v > uniCov[i]) uniCov[i] = v;
    }
  }
  const pop = S.stats?.pop || 0;
  if (uniAct && pop > 0){ let s = 0; for (let i = 0; i < N; i++) if (S.tiles[i] === T.R && S.level[i]) s += POP[S.level[i]] * uniCov[i]; uniShare = Math.min(1, s / pop); }
}
let uniWrapped = false;
function uniWrap(){   // js_20 è caricato dopo: aggancio all'indicatore istruzione al primo refresh
  if (uniWrapped || typeof svcIndicators !== "function") return;
  uniWrapped = true;
  const f = svcIndicators;
  svcIndicators = function(){ f(); if (uniAct) IND.istr = Math.min(100, IND.istr + Math.round(UNIV.istr * Math.min(1, uniShare * 1.3))); };
  svcIndicators();
}
{
  const rc = recount;
  recount = function(){ rc(); uniCompute(); S.stats.cj += uniJobs; };
  const cd = computeDemand;
  computeDemand = function(){ cd(); if (uniAct) demand.C = clamp(demand.C + 0.1 + 0.15 * uniShare, -1, 1); };
  const ld = landValue; landValue = i => ld(i) + uniCov[i] * (S.tiles[i] === T.R ? 0.2 : 0.12);
  const ha = hotAttrOf; hotAttrOf = i => { const o = ha(i); o.a += uniCov[i] * 0.25; return o; };
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), universita: uniN * uniMon() });
  const pl = plan;
  plan = function(tl, a, b){
    if (tl !== "university") return pl(tl, a, b);
    const x = b.x, y = b.y, ok = [], bad = []; let cost = 0;
    if (x < 0 || y < 0 || x + 1 >= W || y + 1 >= H) return { ok, bad: [Math.max(0, Math.min(N - 1, y * W + x))], cost: 0 };
    for (const i of uniCells(y * W + x)){ const t = S.tiles[i]; if (isFlat(t) || t === T.TREE){ ok.push(i); if (t === T.TREE) cost += 5; } else bad.push(i); }
    if (bad.length) return { ok: [], bad, cost: 0 };
    return { ok, bad, cost: uniCost() + Math.round(cost * diffMul()), anchor: ok[0] };
  };
  const ap = apply;
  apply = function(tl, p){
    if (tl !== "university") return ap(tl, p);
    if (!p.ok.length){ toast("L'università richiede un'area libera piana di 2x2 caselle."); return; }
    if ((S.stats.pop || 0) < UNIV.ogni && uniN === 0){ toast(`Università: sblocco a ${fmt(UNIV.ogni)} abitanti.`); return; }
    if (uniN >= uniMax()){ toast(`Università: ne puoi costruire una ogni ${fmt(UNIV.ogni)} abitanti (${uniN}/${uniMax()} costruite).`); return; }
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; for (const i of p.ok){ S.tiles[i] = T.UNI; S.level[i] = 0; } uniA.push(p.anchor); refreshAll();
    toast(uniOk(p.anchor) ? "Università aperta: più istruzione, lavoro qualificato e clienti ai negozi." : "Università: serve una strada vicina e la corrente per funzionare.");
  };
  const pc = previewColor; previewColor = () => (tool === "university" && preview && preview.cost <= S.money) ? UNIV.col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse|Molti negozi)/.test(h)) return h;
    if (uniN < uniMax()) return "Hai abbastanza abitanti: un'Università migliora l'istruzione e attira lavoro qualificato (tasto U).";
    if (uniN && uniAct < uniN) return "Un'Università è inattiva: serve una strada vicina e la corrente.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    $("bRows").insertAdjacentHTML("beforeend", `<span>Università · ${uniN}/${uniMax()}</span><span>${uniAct ? uniJobs + " posti qualificati" : "nessuna attiva"} (${money(-uniN * uniMon())}/mese)</span>`);
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, a = S.tiles[i] === T.UNI ? uniAt(i) : -1, yn = (b, s, c) => `<span class="${b ? "ok" : "no"}">${b ? s : c}</span>`;
    if (a >= 0){
      $("infoTitle").textContent = UNIV.nome;
      $("infoRows").insertAdjacentHTML("beforeend", `<span>Strada</span>${yn(uniCells(a).some(k => roadDist[k] <= ROAD_REACH), "raggiungibile", "troppo lontana")}<span>Corrente</span>${yn(powered[a], "collegata", "assente")}` +
        `<span>Costruite</span><span>${uniN} su ${uniMax()} consentite</span><span>Effetto</span><span>istruzione +${UNIV.istr}, ${UNIV.lavoro} posti qualificati, più negozi, valore del suolo e turismo entro ${UNIV.raggio} caselle</span><span>Costo mensile</span><span>${money(uniMon())}</span>`);
    } else if (uniCov[i] > 0 && (S.tiles[i] === T.R || S.tiles[i] === T.C)) $("infoRows").insertAdjacentHTML("beforeend", `<span>Vicino all'università</span><span>${Math.round(Math.min(1, uniCov[i]) * 100)}%</span>`);
  };
}
function uniDraw(px, py, z, a){
  const s = z * 2;
  ctx.fillStyle = "#c9c2ae"; ctx.fillRect(px + s * 0.03, py + s * 0.03, s * 0.94, s * 0.94);          // piazzale
  ctx.fillStyle = "#8fb06a"; ctx.fillRect(px + s * 0.12, py + s * 0.62, s * 0.76, s * 0.26);          // cortile
  ctx.fillStyle = "#e9e2cf"; ctx.fillRect(px + s * 0.1, py + s * 0.3, s * 0.8, s * 0.34);             // corpo
  ctx.fillStyle = "#7a5cc0"; ctx.beginPath(); ctx.moveTo(px + s * 0.06, py + s * 0.3); ctx.lineTo(px + s * 0.5, py + s * 0.08); ctx.lineTo(px + s * 0.94, py + s * 0.3); ctx.closePath(); ctx.fill();   // timpano
  ctx.fillStyle = "#fff6d0"; for (let k = 0; k < 6; k++) ctx.fillRect(px + s * (0.15 + k * 0.13), py + s * 0.34, s * 0.06, s * 0.28);   // colonne
  ctx.fillStyle = "#16202a"; ctx.fillRect(px + s * 0.45, py + s * 0.5, s * 0.1, s * 0.14);
  if (z >= 12){ ctx.fillStyle = "#fff6d0"; ctx.beginPath(); ctx.arc(px + s * 0.5, py + s * 0.22, s * 0.05, 0, 7); ctx.fill(); }
  if (z >= 8 && !uniOk(a)) bolt(px + s * 0.5, py + s * 0.5, s * 0.2, "#ec6a52", true);
}
MODS.push({
  id: "universita",
  newGame(){ uniA = []; uniWrap(); },
  refresh(){ uniWrap(); uniUpdateBtn(); },
  save(){ return { a: uniA.slice() }; },
  load(d){ uniA = Array.isArray(d?.a) ? d.a.filter(a => Number.isInteger(a) && a >= 0 && a < N) : []; uniWrap(); },
  draw(c, ox, oy, z, x0, x1, y0, y1){
    if (uniCov.length !== N) return;
    if (tool === "university"){
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const v = uniCov[y * W + x]; if (v <= 0) continue; c.globalAlpha = 0.08 + Math.min(1, v) * 0.22; c.fillStyle = UNIV.col; c.fillRect(ox + x * z, oy + y * z, z, z); }
      c.globalAlpha = 1;
    }
    for (const a of uniA){ const x = a % W, y = (a / W) | 0; if (x + 1 < x0 || x > x1 || y + 1 < y0 || y > y1) continue; uniDraw(ox + x * z, oy + y * z, z, a); }
  },
});
function uniUpdateBtn(){
  const b = $("tool-university"); if (!b) return;
  const pop = S.stats?.pop || 0, sm = b.querySelector("small");
  const txt = pop < UNIV.ogni && !uniN ? "da " + fmt(UNIV.ogni) + " ab." : `${uniN}/${uniMax()} · € ${fmt(UNIV.cost)}`;
  if (sm) sm.textContent = txt;
  b.title = `Università (u): 2x2 caselle, una ogni ${fmt(UNIV.ogni)} abitanti. Costruite ${uniN}/${uniMax()}` + (pop < UNIV.ogni && !uniN ? " (sblocco a 50.000 abitanti)" : "");
}
{
  TOOLS.push({ id: "university", label: "Università", key: "u", cost: UNIV.cost });
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-university"; b.dataset.tool = "university"; b.setAttribute("aria-pressed", "false"); b.title = "Università (u)";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9l10-6 10 6z" fill="#7a5cc0"/><path d="M5 11v7M9 11v7M15 11v7M19 11v7" stroke="#e9e2cf" stroke-width="2"/><rect x="3" y="19" width="18" height="2" fill="#c9c2ae"/></svg><b>Università</b><small>€ ${fmt(UNIV.cost)}</small>`;
  b.addEventListener("click", () => setTool("university"));
  const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
}
window.UNIVX = { UNIV, uniMax, get n(){ return uniN; }, get act(){ return uniAct; } };
