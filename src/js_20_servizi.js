// ======================= servizi cittadini =======================
// Commissariato, Caserma, Ospedale, Scuola: copertura, indicatori (criminalità/salute/istruzione), grafica, overlay.
T.SERV ??= 11;
const SVC = [null,
  { id:"police",   nome:"Commissariato",       cost:600,  mensile:40,  raggio:9,  cap:600,  col:"#4f86e8", ind:"crim" },
  { id:"fire",     nome:"Caserma dei pompieri", cost:700,  mensile:45,  raggio:8,  cap:0,    col:"#e5533d", ind:null },
  { id:"hospital", nome:"Ospedale",            cost:1500, mensile:120, raggio:11, cap:1000, col:"#5fd3b0", ind:"salute" },
  { id:"school",   nome:"Scuola",              cost:900,  mensile:70,  raggio:10, cap:800,  col:"#f2c744", ind:"istr" },
];
const svcByTool = Object.fromEntries(SVC.slice(1).map((s, k) => [s.id, k + 1]));
const diffMul = () => (typeof DIFF !== "undefined" ? DIFF.costMul : 1) ?? 1;
let svcKind = new Uint8Array(N);                    // tipo di servizio per casella (0 = nessuno)
let svcCov = [null, ...[1, 2, 3, 4].map(() => new Float32Array(N))];
let svcActive = [0, 0, 0, 0, 0];                    // servizi attivi per tipo (strada + corrente)
let svcCount = [0, 0, 0, 0, 0];
const IND = { crim: 20, salute: 50, istr: 0 };      // indicatori 0..100
let svcOverlay = 0;                                 // 0 = spento, 1..4 = tipo mostrato dal pulsante

function svcEnsure(){ if (svcKind.length !== N){ svcKind = new Uint8Array(N); svcCov = [null, ...[1, 2, 3, 4].map(() => new Float32Array(N))]; } }
function svcCost(k){ return Math.round(SVC[k].cost * diffMul()); }
function svcMonthly(){ let m = 0; for (let k = 1; k <= 4; k++) m += svcCount[k] * SVC[k].mensile; return Math.round(m * diffMul()); }
function svcOk(i){ return roadDist[i] <= ROAD_REACH && !!powered[i]; }

function svcCompute(){
  svcEnsure();
  svcActive.fill(0); svcCount.fill(0);
  for (let k = 1; k <= 4; k++) svcCov[k].fill(0);
  for (let i = 0; i < N; i++){
    if (S.tiles[i] !== T.SERV){ svcKind[i] = 0; continue; }
    const k = svcKind[i];
    if (!k){ S.tiles[i] = T.GRASS; continue; }
    svcCount[k]++;
    if (!svcOk(i)) continue;
    svcActive[k]++;
    const cx = i % W, cy = (i / W) | 0, r = SVC[k].raggio, f = svcCov[k];
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++)
      for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
        const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
        f[y * W + x] = Math.min(1, f[y * W + x] + 1 - 0.6 * d / r);
      }
  }
  svcIndicators();
}
function svcIndicators(){
  const pop = S.stats?.pop || 0, q = [0, 0, 0, 0, 0];
  if (pop > 0){
    const cov = [0, 0, 0, 0, 0];
    for (let i = 0; i < N; i++) if (S.tiles[i] === T.R && S.level[i]) for (let k = 1; k <= 4; k++) cov[k] += POP[S.level[i]] * svcCov[k][i];
    for (let k = 1; k <= 4; k++) q[k] = Math.min(1, cov[k] / pop) * Math.min(1, svcActive[k] * SVC[k].cap / pop);
  }
  IND.crim = Math.round(8 + 80 * (1 - q[1]) * Math.min(1, pop / 500));
  IND.salute = Math.round(100 * q[3]);
  IND.istr = Math.round(100 * q[4]);
}
const svcScale = () => clamp(((S.stats?.pop || 0) - 100) / 600, 0, 1);

// copertura globale (0..1), usate anche dal futuro modulo Avversità
function svcAt(k, x, y){ x |= 0; y |= 0; return x < 0 || y < 0 || x >= W || y >= H || !svcCov[k] || svcCov[k].length !== N ? 0 : svcCov[k][y * W + x]; }
function policeCoverage(x, y){ return svcAt(1, x, y); }
function fireCoverage(x, y){ return svcAt(2, x, y); }
function healthCoverage(x, y){ return svcAt(3, x, y); }
function schoolCoverage(x, y){ return svcAt(4, x, y); }
Object.assign(window, { policeCoverage, fireCoverage, healthCoverage, schoolCoverage, SERVIZI: { IND, SVC } });

// ---- aggancio alla simulazione (wrapper delle funzioni core) ----
{
  const ld = landValue; landValue = i => ld(i) + svcScale() * (((IND.salute - 50) / 50) * 0.08 - ((IND.crim - 25) / 75) * 0.1) + (svcCov[1][i] + svcCov[3][i]) * 0.02;
  const cd = computeDemand;
  computeDemand = function(){
    cd();
    const s = svcScale(), cm = (typeof DIFF !== "undefined" ? DIFF.crimeMul : 1) ?? 1;
    demand.R = clamp(demand.R - ((IND.crim - 25) / 75) * 0.3 * s * cm + ((IND.salute - 50) / 50) * 0.2 * s, -1, 1);
    demand.C = clamp(demand.C + ((IND.istr - 40) / 60) * 0.25 * s, -1, 1);
  };
  const mi = monthlyIncome;
  monthlyIncome = () => Math.round(mi() * (1 + svcScale() * (((IND.istr - 40) / 600) - ((IND.crim - 25) / 600))));
  const mc = monthlyCosts;
  monthlyCosts = () => ({ ...mc(), services: svcMonthly() });
  const pl = plan;
  plan = function(tl, a, b){
    const k = svcByTool[tl]; if (!k) return pl(tl, a, b);
    const ok = [], bad = [], x = b.x, y = b.y;
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok, bad, cost: 0 };
    const i = y * W + x, t = S.tiles[i];
    if (t === T.GRASS || t === T.TREE) return { ok: [i], bad, cost: svcCost(k) + (t === T.TREE ? 5 : 0) };
    return { ok, bad: [i], cost: 0 };
  };
  const ap = apply;
  apply = function(tl, p){
    const k = svcByTool[tl]; if (!k) return ap(tl, p);
    if (!p.ok.length) return;
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; const i = p.ok[0];
    S.tiles[i] = T.SERV; S.level[i] = 0; svcKind[i] = k;
    refreshAll();
    toast(svcOk(i) ? `${SVC[k].nome} costruito.` : `${SVC[k].nome}: serve una strada vicina e la corrente per funzionare.`);
  };
  const pc = previewColor;
  previewColor = () => (svcByTool[tool] && preview && preview.cost <= S.money) ? SVC[svcByTool[tool]].col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (!/^(La città cresce|Le case grandi|Tasse basse)/.test(h)) return h;
    const pop = S.stats.pop, n = svcCount;
    if (pop > 300 && !n[1]) return "Cresce la criminalità: costruisci un Commissariato vicino alle case.";
    if (pop > 400 && !n[4]) return "Gli uffici e i negozi vogliono cittadini istruiti: costruisci una Scuola.";
    if (pop > 500 && !n[2]) return "Un incendio sarebbe un disastro: costruisci una Caserma dei pompieri.";
    if (pop > 700 && !n[3]) return "La salute pubblica cala: costruisci un Ospedale.";
    if (pop > 800 && IND.crim > 60) return "Criminalità alta: serve un altro Commissariato o più copertura.";
    if (pop > 800 && IND.salute < 40) return "Pochi abitanti sono coperti dall'ospedale: ampliane la zona.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    const ind = (l, v, bad) => `<span>${l}</span><span class="${(bad ? v > 60 : v < 30) ? "no" : v > (bad ? 30 : 60) ? (bad ? "" : "ok") : ""}">${v} / 100</span>`;
    $("bRows").insertAdjacentHTML("beforeend", ind("Criminalità", IND.crim, true) + ind("Salute", IND.salute) + ind("Istruzione", IND.istr));
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x, t = S.tiles[i], rows = [], yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`;
    const pc = v => Math.round(v * 100) + "%";
    if (t === T.SERV){
      const k = svcKind[i], s = SVC[k];
      $("infoTitle").textContent = s.nome;
      rows.push(`<span>Raggio</span><span>${s.raggio} caselle</span>`, `<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}`, `<span>Corrente</span>${yn(powered[i], "collegata", "assente")}`);
      if (s.cap) rows.push(`<span>Serve fino a</span><span>${s.cap} abitanti</span>`);
      rows.push(`<span>Costo mensile</span><span>${money(Math.round(s.mensile * diffMul()))}</span>`);
    } else if (t !== T.WATER){
      rows.push(`<span>Polizia</span><span>${pc(svcAt(1, x, y))}</span>`, `<span>Pompieri</span><span>${pc(svcAt(2, x, y))}</span>`, `<span>Ospedale</span><span>${pc(svcAt(3, x, y))}</span>`, `<span>Scuola</span><span>${pc(svcAt(4, x, y))}</span>`);
    }
    $("infoRows").insertAdjacentHTML("beforeend", rows.join(""));
  };
}

// ---- grafica ----
function svcDraw(k, px, py, z, i){
  ctx.fillStyle = "#8b8f8f"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  const m = z * 0.1;
  if (k === 1){          // commissariato blu
    box(px + m, py + z * 0.34, z * 0.8, z * 0.5, z * 0.36, "#4f86e8", "#2f528a");
    windows(px + m, py + z * 0.84 - z * 0.36, z * 0.8, z * 0.36, 4, 2, "#cfe3ff", z);
    ctx.fillStyle = "#fff"; ctx.fillRect(px + m, py + z * 0.62 - z * 0.04, z * 0.8, Math.max(1, z * 0.06));
    ctx.fillStyle = "#16202a"; ctx.fillRect(px + z * 0.43, py + z * 0.66, z * 0.14, z * 0.18);
    ctx.fillStyle = "#e5533d"; ctx.fillRect(px + z * 0.4, py + z * 0.34 - z * 0.36 - z * 0.1, z * 0.1, z * 0.1);
    ctx.fillStyle = "#7fb2ff"; ctx.fillRect(px + z * 0.52, py + z * 0.34 - z * 0.36 - z * 0.1, z * 0.1, z * 0.1);
  } else if (k === 2){   // pompieri rosso
    box(px + m, py + z * 0.36, z * 0.8, z * 0.48, z * 0.34, "#e5533d", "#b83b2a");
    ctx.fillStyle = "#f4efe6"; ctx.fillRect(px + z * 0.2, py + z * 0.84 - z * 0.26, z * 0.28, z * 0.26); ctx.fillRect(px + z * 0.54, py + z * 0.84 - z * 0.26, z * 0.28, z * 0.26);
    ctx.fillStyle = "#b83b2a"; for (let r = 1; r < 4; r++){ ctx.fillRect(px + z * 0.2, py + z * 0.84 - z * 0.26 + r * z * 0.065, z * 0.28, Math.max(1, z * 0.02)); ctx.fillRect(px + z * 0.54, py + z * 0.84 - z * 0.26 + r * z * 0.065, z * 0.28, Math.max(1, z * 0.02)); }
    box(px + z * 0.76, py + z * 0.3, z * 0.14, z * 0.14, z * 0.55, "#c9442f", "#8f2c1e");
  } else if (k === 3){   // ospedale bianco con croce
    box(px + m, py + z * 0.3, z * 0.8, z * 0.54, z * 0.6, "#f2f4f4", "#cfd6d8");
    windows(px + m, py + z * 0.84 - z * 0.6, z * 0.8, z * 0.6, 4, 3, "#7fa6c9", z);
    const cx = px + z * 0.5, cy = py + z * 0.3 - z * 0.6 + z * 0.27, a = z * 0.2, w = z * 0.075;
    ctx.fillStyle = "#e5333d"; ctx.fillRect(cx - a, cy - w, 2 * a, 2 * w); ctx.fillRect(cx - w, cy - a, 2 * w, 2 * a);
  } else {               // scuola gialla
    box(px + m, py + z * 0.4, z * 0.8, z * 0.44, z * 0.32, "#c9503c", "#e8c547");
    windows(px + m, py + z * 0.84 - z * 0.32, z * 0.8, z * 0.32, 5, 2, "#5d6f84", z);
    ctx.fillStyle = "#6b4a2a"; ctx.fillRect(px + z * 0.45, py + z * 0.66, z * 0.1, z * 0.18);
    ctx.strokeStyle = "#57524e"; ctx.lineWidth = Math.max(1, z * 0.04); ctx.beginPath(); ctx.moveTo(px + z * 0.8, py + z * 0.4 - z * 0.32); ctx.lineTo(px + z * 0.8, py + z * 0.08); ctx.stroke();
    ctx.fillStyle = "#e5533d"; ctx.fillRect(px + z * 0.8, py + z * 0.08, z * 0.14, z * 0.1);
  }
  if (z >= 12 && !svcOk(i)) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
MODS.push({
  id: "servizi",
  refresh: svcCompute,
  day(){ svcIndicators(); },
  save(){ const a = []; for (let i = 0; i < N; i++) if (svcKind[i] && S.tiles[i] === T.SERV) a.push([i, svcKind[i]]); return a; },
  load(d){ svcEnsure(); svcKind.fill(0); if (Array.isArray(d)) for (const [i, k] of d) if (i >= 0 && i < N && SVC[k]) svcKind[i] = k; },
  draw(c, ox, oy, z, x0, x1, y0, y1){
    svcEnsure();
    const ov = svcByTool[tool] || svcOverlay;
    if (ov){
      const f = svcCov[ov], col = SVC[ov].col;
      c.globalAlpha = 0.5;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
        const v = f[y * W + x]; if (v <= 0) continue;
        c.globalAlpha = 0.12 + v * 0.38; c.fillStyle = col; c.fillRect(ox + x * z, oy + y * z, z, z);
      }
      c.globalAlpha = 1;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
      const i = y * W + x; if (S.tiles[i] === T.SERV && svcKind[i]) svcDraw(svcKind[i], ox + x * z, oy + y * z, z, i);
    }
  },
});

// ---- pulsante mappa di copertura ----
{
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-cover"; b.title = "Mappa di copertura (clic per cambiare servizio)";
  const lab = () => { b.classList.toggle("on", !!svcOverlay); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg><b>Copertura</b><small>${svcOverlay ? SVC[svcOverlay].id === "police" ? "polizia" : SVC[svcOverlay].id === "fire" ? "pompieri" : SVC[svcOverlay].id === "hospital" ? "ospedale" : "scuola" : "spenta"}</small>`; };
  b.addEventListener("click", () => { svcOverlay = (svcOverlay + 1) % 5; lab(); dirty = true; });
  lab(); toolsEl.appendChild(b);
}
