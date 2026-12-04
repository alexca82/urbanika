// ======================= fattorie (zona agricola) =======================
// Si traccia a rettangolo su prato/sabbia/bosco. Niente corrente. Senza strada entro il raggio standard la resa cala (prodotti invendibili).
// Resa per scenario (pianura/fiume alte, montagna bassa, deserto bassissima senza acqua entro 4 caselle), ridotta dall'inquinamento.
// Produce cibo: fabbisogno = abitanti / 40. Se coperto: domanda residenziale e salute su; altrimenti si importa (costo mensile crescente).
T.FARM ??= 24;
const FARM = { nome: "Fattoria", cost: 6, mensile: 0.6, ricavo: 14, cibo: 1, lavoro: 1.6, col: "#b9a24a", acqua: 4 };
const FARM_BIOMA = { pianura: 1.2, fiume: 1.15, costa: 1, montagna: 0.45, deserto: 0.9 };
let farmN = 0, farmInc = 0, farmJobs = 0, farmFood = 0, farmNeed = 0, farmImp = 0, farmY = new Float32Array(N), farmW = new Uint8Array(N);
const farmCost = () => Math.round(FARM.cost * diffMul());
const farmMon = () => Math.round(FARM.mensile * farmN * diffMul());
const farmCover = () => farmNeed <= 0 ? 1 : farmFood / farmNeed;
function farmYield(i){
  const x = i % W, y = (i / W) | 0, sc = S.scenario || "fiume"; let wet = 0;
  for (let yy = Math.max(0, y - FARM.acqua); yy <= Math.min(H - 1, y + FARM.acqua) && !wet; yy++) for (let xx = Math.max(0, x - FARM.acqua); xx <= Math.min(W - 1, x + FARM.acqua); xx++) if (S.tiles[yy * W + xx] === T.WATER){ wet = 1; break; }
  farmW[i] = wet;
  let b = FARM_BIOMA[sc] ?? 1;
  if (sc === "deserto") b = wet ? 0.8 : 0.15; else if (wet) b += 0.1;
  const road = roadDist[i] <= ROAD_REACH ? 1 : 0.4, pf = clamp(1 - pollution[i] / 8, 0.25, 1);
  return b * road * pf;
}
function farmCompute(){
  if (farmY.length !== N){ farmY = new Float32Array(N); farmW = new Uint8Array(N); }
  farmN = 0; farmInc = 0; farmJobs = 0; farmFood = 0; farmImp = 0;
  const mul = DIFF.incMul ?? 1; let sy = 0;
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.FARM){ const y = farmY[i] = farmYield(i); farmN++; sy += y; }
  farmInc = Math.round(sy * FARM.ricavo * mul); farmJobs = Math.round(sy * FARM.lavoro); farmFood = sy * FARM.cibo;
  farmNeed = (S.stats.pop || 0) / 40;
  if (farmNeed > 2 && farmFood < farmNeed){ const d = farmNeed - farmFood, r = d / farmNeed; farmImp = Math.round(d * 4 * (1 + 1.5 * r) * (1 + (DIFF.costMul - 1) * 2)); }
}
{
  const rc = recount;
  recount = function(){ rc(); farmCompute(); S.stats.cj += farmJobs; };
  const cd = computeDemand;
  computeDemand = function(){ cd(); if (farmN && farmNeed > 2) demand.R = clamp(demand.R + (farmCover() >= 1 ? 0.12 : -0.08 * (1 - farmCover())), -1, 1); };
  const mi = monthlyIncome; monthlyIncome = () => mi() + farmInc;
  const mc = monthlyCosts; monthlyCosts = () => ({ ...mc(), agricoltura: farmMon(), cibo: farmImp });
  const pl = plan;
  plan = function(tl, a, b){
    if (tl !== "farm") return pl(tl, a, b);
    const ok = [], bad = []; let cost = 0;
    for (const [x, y] of rectTiles(a, b)){
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x, t = S.tiles[i];
      if (t === T.FARM) continue;
      if (isFlat(t) || t === T.TREE){ ok.push(i); cost += farmCost() + (t === T.TREE ? 5 : 0); } else bad.push(i);
    }
    return { ok, bad, cost };
  };
  const ap = apply;
  apply = function(tl, p){
    if (tl !== "farm") return ap(tl, p);
    if (!p.ok.length) return;
    if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
    S.money -= p.cost; for (const i of p.ok){ S.tiles[i] = T.FARM; S.level[i] = 0; } refreshAll();
    toast(S.scenario === "deserto" ? "Fattorie nel deserto: rendono solo con acqua vicina (entro 4 caselle)." : "Campi coltivati: producono cibo per la città se c'è una strada vicina.");
  };
  const pc = previewColor; previewColor = () => (tool === "farm" && preview && preview.cost <= S.money) ? FARM.col + "99" : pc();
  const hint = hintText;
  hintText = function(){
    const h = hint();
    if (S.stats.pop >= 120 && farmNeed > 2 && farmCover() < 1 && /^(La città cresce|Le case grandi|Tasse basse|Molti negozi)/.test(h)) return farmN ? "Cibo insufficiente: si importa a caro prezzo. Aggiungi Fattorie vicino a strade e acqua (tasto F)." : "La città ha fame: traccia dei campi con le Fattorie (tasto F) per produrre cibo.";
    return h;
  };
  const fb = fillBudget;
  fillBudget = function(){
    fb();
    if (!farmN && !farmImp) return;
    $("bRows").insertAdjacentHTML("beforeend", `<span>Agricoltura · ${farmN} lotti</span><span>+${money(farmInc)}/mese, ${farmJobs} posti; cibo ${farmFood.toFixed(0)}/${farmNeed.toFixed(0)}${farmImp ? ", import " + money(-farmImp) + "/mese" : ""}</span>`);
  };
  const si = showInfo;
  showInfo = function(x, y){
    si(x, y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (S.tiles[i] !== T.FARM) return;
    const yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`;
    $("infoTitle").textContent = FARM.nome;
    $("infoRows").insertAdjacentHTML("beforeend", `<span>Resa</span><span>${Math.round(farmY[i] * 100)}%${pollution[i] > 3 ? " (inquinamento)" : ""}</span><span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana: resa ridotta")}<span>Acqua</span>${S.scenario === "deserto" ? yn(farmW[i], "irrigazione ok (entro 4 caselle)", "nessuna acqua entro 4 caselle: resa bassissima") : `<span>${farmW[i] ? "vicina: resa +10%" : "non vicina (entro 4 caselle): niente bonus"}</span>`}<span>Cibo città</span><span>${farmFood.toFixed(0)} / ${farmNeed.toFixed(0)}</span>`);
  };
}
const FARM_COLS = [["#d8c35a", "#b8a23e"], ["#7fb04a", "#5f9138"], ["#c98a3c", "#a86f2c"], ["#e0b4c0", "#c4909f"]];
function farmDraw(px, py, z, x, y){
  const i = y * W + x, h = hash(x >> 1, y >> 1, 5), yl = farmY[i] ?? 1;
  const st = (S.day / 30 | 0) % 12, inv = st === 11 || st <= 1;          // inverno: campi spogli
  ctx.fillStyle = yl < 0.3 ? "#b9a77a" : "#8a6a3e"; ctx.fillRect(px, py, z + 0.5, z + 0.5);
  const cols = FARM_COLS[h & 3], horiz = (h >> 2) & 1, n = z >= 10 ? 4 : 2;
  for (let k = 0; k < n; k++){
    ctx.fillStyle = inv ? "#9b7a4a" : (yl < 0.3 ? "#c4b383" : cols[k & 1]);
    if (horiz) ctx.fillRect(px + z * 0.04, py + z * (k / n + 0.04), z * 0.92, z * (0.5 / n)); else ctx.fillRect(px + z * (k / n + 0.04), py + z * 0.04, z * (0.5 / n), z * 0.92);
  }
  if (z >= 12 && hash(x, y, 9) % 9 === 0){                                    // casolare con fienile e silo
    ctx.fillStyle = "#b5483a"; ctx.fillRect(px + z * 0.1, py + z * 0.35, z * 0.5, z * 0.4);
    ctx.fillStyle = "#e8dcc0"; ctx.fillRect(px + z * 0.1, py + z * 0.3, z * 0.5, z * 0.08);
    ctx.fillStyle = "#c9ced0"; ctx.fillRect(px + z * 0.68, py + z * 0.22, z * 0.2, z * 0.53);
    ctx.fillStyle = "#8d9498"; ctx.fillRect(px + z * 0.66, py + z * 0.18, z * 0.24, z * 0.06);
    if (roadDist[i] > ROAD_REACH) bolt(px + z * 0.5, py + z * 0.5, z * 0.18, "#ec6a52", true);
  }
}
MODS.push({
  id: "fattorie",
  refresh(){   // salute +6 se il cibo locale copre il fabbisogno (aggancio tardivo: js_20 carica dopo)
    if (typeof svcIndicators !== "function") return;
    if (!svcIndicators._farm){ const f = svcIndicators; svcIndicators = function(){ f(); if (farmN && farmNeed > 2 && farmCover() >= 1) IND.salute = Math.min(100, IND.salute + 6); }; svcIndicators._farm = 1; }
    svcIndicators();
  },
  draw(c, ox, oy, z, x0, x1, y0, y1){
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (S.tiles[y * W + x] === T.FARM) farmDraw(ox + x * z, oy + y * z, z, x, y);
  },
});
{
  TOOLS.push({ id: "farm", label: "Fattoria", key: "f", cost: FARM.cost });
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-farm"; b.dataset.tool = "farm"; b.setAttribute("aria-pressed", "false"); b.title = "Fattoria (f)";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" fill="#8a6a3e"/><path d="M6 4v16M10 4v16M14 4v16M18 4v16" stroke="#d8c35a" stroke-width="2"/></svg><b>Fattoria</b><small>€ ${fmt(FARM.cost)}/lotto</small>`;
  b.addEventListener("click", () => setTool("farm"));
  const bd = $("tool-bulldoze"); bd ? toolsEl.insertBefore(b, bd) : toolsEl.appendChild(b);
}
