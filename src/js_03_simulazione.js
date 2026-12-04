// ======================= simulazione =======================
const nb4 = [[1,0],[-1,0],[0,1],[0,-1]];

function computePower(){
  powered.fill(0);
  const q = []; let cap = 0, used = 0;
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.POWER){ powered[i] = 1; q.push(i); cap += POWER_CAP * (S.best >= 2000 ? 1.5 : 1); }
  for (let h = 0; h < q.length; h++){
    const i = q[h], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of nb4){
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, t = S.tiles[j];
      if (powered[j] || t === T.GRASS || t === T.WATER || t === T.TREE || t === T.ROCK || t === T.SAND || t === T.TRK) continue;
      if (t !== T.ROAD && t !== T.POWER){ if (used >= cap) continue; used++; }
      powered[j] = 1; q.push(j);
    }
  }
  derived.powerUsed = used; derived.powerCap = cap;
}

function computeRoadDist(){
  roadDist.fill(255);
  const q = [];
  for (let i = 0; i < N; i++) if (S.tiles[i] === T.ROAD){ roadDist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++){
    const i = q[h], d = roadDist[i]; if (d >= ROAD_REACH) continue;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of nb4){
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx; if (roadDist[j] > d + 1){ roadDist[j] = d + 1; q.push(j); }
    }
  }
}

function spread(field, cx, cy, r, strength){
  for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++)
    for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++){
      const d = Math.hypot(x - cx, y - cy); if (d > r) continue;
      field[y * W + x] += strength * (1 - d / (r + 1));
    }
}
const traf = new Float32Array(N), jamF = new Float32Array(N);
function computeTraffic(){       // carico stradale: ogni lotto scarica i suoi spostamenti sulle strade vicine; strade molto servite = intasate
  traf.fill(0); jamF.fill(0); let roads = 0, jam = 0;
  for (let i = 0; i < N; i++){
    const t = S.tiles[i], l = S.level[i]; if (!l || !isZone(t)) continue;
    const x = i % W, y = (i / W) | 0, ld = t === T.R ? POP[l] * 0.55 : t === T.C ? JOB_C[l] : JOB_I[l] * 1.3; let n = 0;
    for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(W - 1, x + 2); xx++) if (S.tiles[yy * W + xx] === T.ROAD) n++;
    if (!n) continue; const a = ld / n;
    for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(W - 1, x + 2); xx++) if (S.tiles[yy * W + xx] === T.ROAD) traf[yy * W + xx] += a;
  }
  for (let i = 0; i < N; i++){
    if (S.tiles[i] !== T.ROAD) continue; roads++;
    const j = clamp((traf[i] - 130) / 130, 0, 1); if (j <= 0) continue; jam++;
    const x = i % W, y = (i / W) | 0;
    for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(W - 1, x + 2); xx++) if (jamF[yy * W + xx] < j) jamF[yy * W + xx] = j;
  }
  derived.jam = roads > 20 ? jam / roads : 0;
}
function computeEnv(){
  computeTraffic();
  pollution.fill(0); parkV.fill(0); waterV.fill(0);
  for (let i = 0; i < N; i++){
    const t = S.tiles[i], x = i % W, y = (i / W) | 0;
    if (t === T.I && S.level[i] > 0) spread(pollution, x, y, 5, 2.2 * S.level[i]);
    else if (t === T.POWER) spread(pollution, x, y, 6, 9);
    else if (t === T.PARK) spread(parkV, x, y, 4, 0.6);
    else if (t === T.WATER) spread(waterV, x, y, 2, 0.12);
  }
}

function landValue(i){ return parkV[i] * 0.5 + Math.min(waterV[i], 0.5) * 0.5 - pollution[i] * 0.06; }

function recount(){
  let pop = 0, cj = 0, ij = 0, zNR = 0, zNP = 0, fR = 0, fC = 0, fI = 0, plants = 0, roads = 0, parks = 0, zones = 0;
  for (let i = 0; i < N; i++){
    const t = S.tiles[i], l = S.level[i];
    if (t === T.R){ pop += POP[l]; } else if (t === T.C){ cj += JOB_C[l]; } else if (t === T.I){ ij += JOB_I[l]; }
    else if (t === T.POWER) plants++; else if (t === T.ROAD) roads++; else if (t === T.PARK) parks++;
    if (isZone(t)){
      zones++;
      if (roadDist[i] > ROAD_REACH) zNR++; else if (!powered[i]) zNP++;
      if (l < 3 && roadDist[i] <= ROAD_REACH && powered[i]){ if (t === T.R) fR++; else if (t === T.C) fC++; else fI++; }
    }
  }
  S.stats = { pop, cj, ij };
  Object.assign(derived, { zonesNoRoad: zNR, zonesNoPower: zNP, freeR: fR, freeC: fC, freeI: fI, plants, roads, parks, zones });
}

const TAXW = { R: 1, C: 0.8, I: 0.6 };          // sensibilità alle tasse per zona
const dmem = { R: 1, C: 0, I: 1 }; let dmS = null, dmDay = -1;   // memoria della domanda: niente scatti bruschi
function computeDemand(){
  const { pop, cj, ij } = S.stats, jobs = cj + ij, workers = pop * 0.55, tg = {};
  const unemp = workers > 25 ? clamp(1 - jobs / workers, 0, 1) : 0; derived.unemp = unemp;
  const fx = k => (S.tax - 9) * 0.055 * DIFF.taxSens * TAXW[k];
  tg.R = clamp(((jobs + 40) - workers) / (workers * 0.25 + 30), -1, 1) - fx("R") - unemp * 0.4 - (derived.jam || 0) * 0.6;
  const wantC = pop * 0.22; tg.C = clamp((wantC - cj) / (wantC * 0.3 + 12), -1, 1) - fx("C");
  const wantI = pop * 0.3 + 24; tg.I = clamp((wantI - ij) / (wantI * 0.3 + 12), -1, 1) - fx("I");
  for (const k of ["R","C","I"]) tg[k] = clamp(tg[k] + DIFF.need, -1, 1);
  if (dmS !== S || S.day < dmDay){ dmS = S; Object.assign(dmem, tg); dmDay = S.day; }
  else if (S.day !== dmDay){ dmDay = S.day; for (const k in tg) dmem[k] += (tg[k] - dmem[k]) * 0.18; }
  for (const k in tg) demand[k] = clamp(dmem[k] + (tg[k] - dmem[k]) * 0.3, -1, 1);
}

let rand = Math.random;
function growth(){
  const svcF = typeof healthCoverage === "function";
  for (let i = 0; i < N; i++){
    const t = S.tiles[i]; if (!isZone(t)) continue;
    const l = S.level[i], rd = roadDist[i];
    if (rd > ROAD_REACH || !powered[i]){ if (l > 0 && rand() < 0.012) S.level[i] = l - 1; continue; }
    const lv = landValue(i), x = i % W, y = (i / W) | 0;
    let same = 0, ind = 0;                      // vicinato: stesso tipo (quartieri specializzati) e industrie accanto alle case
    for (const [dx, dy] of nb4){ const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx, tj = S.tiles[j]; if (tj === t) same++; else if (tj === T.I && S.level[j] > 1) ind++; }
    const sv = svcF ? (policeCoverage(x, y) + fireCoverage(x, y) + healthCoverage(x, y) + schoolCoverage(x, y)) / 4 : 0.3;
    let d = t === T.R ? demand.R + lv * 0.6 - ind * 0.06 + same * 0.02 : t === T.C ? demand.C + lv * 0.25 + same * 0.03 : demand.I + Math.min(lv, 0) * -0.1 + same * 0.04;
    const poll = pollution[i];
    if (d > 0 && l < 3){
      const need = l === 2 ? (t === T.R ? 0.35 + (lv < 0.05 ? 0.3 : 0) : 0.3) : 0;
      // soglie di livello: i lotti alti vogliono servizi, aria pulita e (le case) parchi
      if (l === 2 && t !== T.I && (sv < 0.18 || poll > 14 || (t === T.R && parkV[i] < 0.08))) continue;
      if (l === 1 && t === T.R && poll > 22) continue;
      const slow = (1 - 0.07 * rd) * (1 - 0.6 * jamF[i]) * (1 + (l === 2 ? sv * 0.4 : 0));
      if (d > need && rand() < 0.05 * d * DIFF.growthMul * slow) S.level[i] = l + 1;
    } else if (d < -0.25 && l > 0 && rand() < 0.02 * -d) S.level[i] = l - 1;
    else if (l > 0 && t === T.R && (poll > 20 || lv < -0.35) && rand() < 0.008) S.level[i] = l - 1;   // degrado graduale dei quartieri invivibili
  }
}

function dayTick(){
  S.day++;
  computePower(); recount(); computeDemand(); growth(); recount();
  for (const m of MODS) m.day?.();
  if (S.day % 5 === 0) computeEnv();
  if (S.day % 30 === 0) monthEnd();
  milestones();
  dirtyHud = true; dirty = true;
}

function monthlyCosts(){
  const m = DIFF.costMul, g = 1 + (S.stats.pop || 0) / 6000;      // la manutenzione cresce con la città
  return { roads: Math.round(derived.roads * 0.5 * m * g * (1 + 0.8 * (derived.jam || 0))), power: Math.round(derived.plants * 60 * m * g), parks: Math.round(derived.parks * 3 * m * g) };
}
function monthlyIncome(){
  const { pop, cj, ij } = S.stats;
  return Math.round((pop * 2 + cj * 1.7 + ij * 1.3) * S.tax / 100 * (DIFF.incMul ?? 1));
}
const interestRate = () => DIFF.interest ?? 0.015;
function monthEnd(){
  const inc = monthlyIncome(), c = monthlyCosts();
  const interest = S.money < 0 ? Math.round(-S.money * interestRate()) : 0;     // debito con interessi composti
  const exp = Object.values(c).reduce((a, b) => a + b, 0) + interest, wasPositive = S.money >= 0;
  S.money += inc - exp;
  S.last = { inc, ...c, net: inc - exp, month: MONTHS[((S.day / 30 | 0) - 1 + 12) % 12] };
  if (S.money < 0 && wasPositive) toast("Le casse sono in rosso: alza le tasse o riduci le spese.");
  else if (interest) toast(`Debito: ${money(interest)} di interessi questo mese.`);
  else if ((derived.jam || 0) > 0.12) toast("Strade intasate: la crescita rallenta. Aggiungi strade parallele.");
  save();
}
const MILESTONES = [[100,"Primi 100 abitanti: è nato un villaggio."],[500,"500 abitanti: ora sei un paese."],[2000,"2.000 abitanti: benvenuti in città."],[5000,"5.000 abitanti: una città vera."],[12000,"12.000 abitanti: è una metropoli in miniatura."]];
function milestones(){
  for (const [n, msg] of MILESTONES) if (S.stats.pop >= n && S.best < n){ S.best = n; toast(msg); }
}
function refreshAll(){ computeRoadDist(); computePower(); computeEnv(); recount(); computeDemand(); for (const m of MODS) m.refresh?.(); dirty = true; dirtyHud = true; }

