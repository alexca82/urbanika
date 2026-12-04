// ======================= interfaccia =======================
let tool = "explore", hover = null, preview = null, selected = null;
const toolsEl = $("tools");
for (const t of TOOLS){
  const b = document.createElement("button");
  b.className = "tool"; b.id = "tool-" + t.id; b.dataset.tool = t.id; b.setAttribute("aria-pressed", "false");
  b.title = `${t.label} (${t.key})`;
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${t.icon}</svg><b>${t.label}</b><small>${t.cost == null ? "mappa" : "€ " + fmt(t.cost)}</small>`;
  b.addEventListener("click", () => setTool(t.id));
  toolsEl.appendChild(b);
}
function setTool(id){
  tool = id; preview = null; hideTip();
  for (const b of toolsEl.children) b.setAttribute("aria-pressed", b.dataset.tool === id ? "true" : "false");
  cv.classList.toggle("panning", id === "explore");
  if (id !== "explore"){ selected = null; $("info").hidden = true; }
  dirty = true;
}
function setSpeed(s){
  S.speed = s;
  for (let k = 0; k < 4; k++) $("sp" + k).setAttribute("aria-pressed", k === s ? "true" : "false");
}
document.querySelectorAll(".speed button").forEach(b => b.addEventListener("click", () => setSpeed(+b.dataset.speed)));

function setDemandBar(el, v){
  const h = Math.abs(v) * 50;
  el.style.height = h + "%";
  if (v >= 0){ el.style.bottom = "50%"; el.style.top = "auto"; } else { el.style.top = "50%"; el.style.bottom = "auto"; }
  el.style.opacity = v >= 0 ? 1 : 0.55;
}
function hintText(){
  if (S.money < 0) return "Bilancio in rosso: alza un po' le tasse o demolisci strade inutili.";
  if (derived.roads === 0) return "Traccia una strada: scegli Strada e trascina sulla mappa.";
  if (derived.zones === 0) return "Disegna una zona Residenze accanto alla strada (entro 3 caselle).";
  if (derived.plants === 0) return "Senza corrente non cresce nulla: costruisci una Centrale che tocchi strade o lotti.";
  if (derived.powerCap && derived.powerUsed >= derived.powerCap) return "La centrale è al limite (500 lotti): costruiscine un'altra.";
  if (derived.zonesNoRoad > 0) return `${derived.zonesNoRoad} lotti sono troppo lontani dalle strade.`;
  if (derived.zonesNoPower > 0) return `${derived.zonesNoPower} lotti senza corrente: collegali alla rete con strade o altri lotti.`;
  if (demand.I > 0.5 && derived.freeI === 0) return "Gli abitanti cercano lavoro: aggiungi zone Industria.";
  if (demand.C > 0.5 && derived.freeC === 0) return "La gente vuole fare acquisti: aggiungi zone Negozi.";
  if (demand.R > 0.5 && derived.freeR === 0) return "Le aziende cercano lavoratori: aggiungi zone Residenze.";
  if (S.stats.pop > 300 && derived.parks === 0) return "Le case grandi nascono vicino ai parchi e lontano dalle fabbriche.";
  if (S.tax < 6 && S.stats.pop > 200) return "Tasse basse: la città cresce in fretta ma le casse si svuotano.";
  return "La città cresce. Tieni d'occhio la domanda R · N · I in alto.";
}
let lastHint = "";
function updateHud(){
  const m = (S.day / 30 | 0) % 12, yr = (S.day / 360 | 0) + 1;
  $("cityName").textContent = S.name;
  $("date").textContent = `${MONTHS[m]} · Anno ${yr}`;
  const mo = $("money"); mo.textContent = money(S.money); mo.classList.toggle("neg", S.money < 0);
  $("pop").textContent = fmt(S.stats.pop);
  setDemandBar($("dR"), demand.R); setDemandBar($("dC"), demand.C); setDemandBar($("dI"), demand.I);
  const h = hintText(); if (h !== lastHint){ $("hint").textContent = h; lastHint = h; }
  if (!$("budget").hidden) fillBudget();
  if (selected && !$("info").hidden) showInfo(selected.x, selected.y);
}
function fillBudget(){
  const L = S.last, c = monthlyCosts(), inc = monthlyIncome();
  $("bMonth").textContent = L ? `Ultimo mese chiuso: ${L.month}. Tra parentesi la stima per il mese in corso.` : "Il primo mese non è ancora chiuso: questa è la stima.";
  const r = (lbl, a, b) => `<span>${lbl}</span><span>${L ? money(a) : ""} <span style="color:var(--muted)">(${money(b)})</span></span>`;
  const rows = [
    r("Tasse incassate", L?.inc ?? 0, inc),
    r(`Strade · ${fmt(derived.roads)} caselle`, -(L?.roads ?? 0), -c.roads),
    r(`Centrali · ${derived.plants}`, -(L?.power ?? 0), -c.power),
    r(`Parchi · ${derived.parks}`, -(L?.parks ?? 0), -c.parks),
    r("Servizi cittadini", -(L?.services ?? 0), -(c.services || 0)),
  ];
  const net = inc - Object.values(c).reduce((a, b) => a + b, 0);
  rows.push(`<span class="sum">Saldo mensile</span><span class="sum ${ (L ? L.net : net) < 0 ? "no" : "ok"}">${L ? money(L.net) : ""} <span style="color:var(--muted)">(${money(net)})</span></span>`);
  rows.push(`<span>Corrente usata</span><span>${fmt(derived.powerUsed)} / ${fmt(derived.powerCap)}</span>`);
  rows.push(`<span>Posti di lavoro</span><span>${fmt(S.stats.cj + S.stats.ij)}</span>`);
  $("bRows").innerHTML = rows.join("");
  $("tax").value = S.tax; $("taxOut").textContent = S.tax + "%";
}
$("budgetBtn").addEventListener("click", () => { fillBudget(); $("confirmNew").hidden = true; $("budget").hidden = false; });
$("bClose").addEventListener("click", () => { $("budget").hidden = true; });
$("budget").addEventListener("click", e => { if (e.target.id === "budget") $("budget").hidden = true; });
$("tax").addEventListener("input", e => { S.tax = +e.target.value; computeDemand(); fillBudget(); dirtyHud = true; });
$("newCityBtn").addEventListener("click", () => openNewGame(false));   // schermata in js_10_nuova_partita.js
$("helpBtn").addEventListener("click", () => { $("budget").hidden = true; $("welcome").hidden = false; });
$("wStart").addEventListener("click", () => { $("welcome").hidden = true; store.set("quartieri.seenHelp", "1"); setTool("road"); });
$("infoClose").addEventListener("click", () => { $("info").hidden = true; selected = null; dirty = true; });

const NAMES = { 0:"Prato", 1:"Acqua", 2:"Bosco", 3:"Strada", 4:"Residenze", 5:"Negozi", 6:"Industria", 7:"Parco", 8:"Centrale elettrica" };
const LEVELS = { 4:["Lotto libero","Villette","Palazzine","Condomini"], 5:["Lotto libero","Botteghe","Uffici","Torre commerciale"], 6:["Lotto libero","Officine","Capannoni","Stabilimento"] };
function showInfo(x, y){
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x, t = S.tiles[i], l = S.level[i];
  selected = { x, y };
  $("infoTitle").textContent = isZone(t) ? `${NAMES[t]} · ${LEVELS[t][l]}` : NAMES[t];
  const rows = [];
  const yn = (b, a, c) => `<span class="${b ? "ok" : "no"}">${b ? a : c}</span>`;
  if (isZone(t)){
    rows.push(t === T.R ? `<span>Abitanti</span><span>${POP[l]}</span>` : `<span>Posti di lavoro</span><span>${(t === T.C ? JOB_C : JOB_I)[l]}</span>`);
    rows.push(`<span>Strada</span>${yn(roadDist[i] <= ROAD_REACH, "raggiungibile", "troppo lontana")}`);
    rows.push(`<span>Corrente</span>${yn(powered[i], "collegata", "assente")}`);
    rows.push(`<span>Domanda</span><span>${Math.round(demand[t === T.R ? "R" : t === T.C ? "C" : "I"] * 100)}</span>`);
  } else if (t === T.POWER){
    rows.push(`<span>Capacità</span><span>${POWER_CAP} lotti</span>`, `<span>Rete totale</span><span>${derived.powerUsed} / ${derived.powerCap}</span>`, `<span>Costo mensile</span><span>€ 60</span>`);
  } else if (t === T.ROAD){
    rows.push(`<span>Corrente</span>${yn(powered[i], "porta la rete", "non collegata")}`, `<span>Costo mensile</span><span>€ 0,50</span>`);
  }
  if (t !== T.WATER){
    rows.push(`<span>Inquinamento</span><span>${pollution[i] < 1 ? "nullo" : pollution[i] < 5 ? "basso" : pollution[i] < 12 ? "medio" : "alto"}</span>`);
    const lv = landValue(i); rows.push(`<span>Valore del suolo</span><span>${lv > 0.35 ? "alto" : lv > 0.08 ? "medio" : lv > -0.3 ? "basso" : "molto basso"}</span>`);
  }
  $("infoRows").innerHTML = rows.join("");
  $("info").hidden = false; dirty = true;
}

let toastTimer = 0;
function toast(msg){
  const el = $("toast"); el.textContent = msg; el.hidden = false; el.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.hidden = true, 260); }, 3200);
}
function showTip(sx, sy, text, bad){
  const el = $("tip"); el.textContent = text; el.hidden = false; el.classList.toggle("bad", !!bad);
  const w = el.offsetWidth; el.style.left = clamp(sx + 14, 8, vw - w - 8) + "px"; el.style.top = clamp(sy - 34, 8, vh - 30) + "px";
}
function hideTip(){ $("tip").hidden = true; }

