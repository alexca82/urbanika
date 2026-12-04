// ======================= nuova partita: scenari, difficoltà, schermata =======================
NAMES[T.ROCK] = "Roccia"; NAMES[T.SAND] = "Sabbia";
const SCENARI = [
  { id:"costa", label:"Costa", desc:"Mare lungo un lato, con spiagge." },
  { id:"pianura", label:"Pianura", desc:"Terreno aperto e facile da costruire." },
  { id:"montagna", label:"Montagna", desc:"Rilievi rocciosi: poca terra piana." },
  { id:"deserto", label:"Deserto", desc:"Sabbia, pochi alberi e qualche oasi." },
  { id:"fiume", label:"Fiume e laghi", desc:"Un fiume e un lago nella valle." },
];
const DIFF_DESC = {
  facile: "Quasi rilassato: fondi alti, costi bassi, tasse tollerate.",
  normale: "L'equilibrio di base del gioco.",
  difficile: "Fondi scarsi, costi alti, domanda esigente, tasse molto sensibili, crescita lenta, più avversità.",
};

// Genera il terreno di uno scenario (tutto erba tranne dove indicato). La zona di partenza al centro resta libera.
function genScenario(sc, tiles, rand, n1, n2, f1){
  const cx = W / 2 - 6, cy = H / 2, free = (x, y, r = 12) => Math.hypot(x - cx, y - cy) < r;
  const pond = (px, py, r) => { r = Math.ceil(r); for (let y = Math.max(0, py - r - 2); y <= Math.min(H - 1, py + r + 2); y++) for (let x = Math.max(0, px - r - 2); x <= Math.min(W - 1, px + r + 2); x++){
    if (Math.hypot((x - px) / 1.2, y - py) < r + n2(x, y) * 1.5) tiles[y * W + x] = T.WATER; } };
  const side = (rand() * 4) | 0, sx = rand() * 6;
  // soglia a percentile: roccia e deserto hanno sempre la stessa quota di terreno qualunque sia il seme
  const E = (x, y) => n1(x, y) * 0.65 + f1(x, y) * 0.35;
  let thr = 0.5;
  if (sc === "montagna" || sc === "deserto"){ const v = []; for (let k = 0; k < N; k += 3) v.push(E(k % W, (k / W) | 0)); v.sort((p, q) => p - q); thr = v[Math.floor(v.length * (sc === "montagna" ? 0.6 : 0.93))]; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const i = y * W + x, e = n1(x, y) * 0.65 + f1(x, y) * 0.35, dc = Math.hypot(x - cx, y - cy);
    const forest = f1(x, y) * 0.75 + n2(x, y) * 0.25;
    if (sc === "costa"){
      const u = side === 0 ? y : side === 1 ? H - 1 - y : side === 2 ? x : W - 1 - x, v = side < 2 ? x : y;
      const depth = 13 + n1(v, sx) * 8 + n2(x, y) * 5;
      if (u < depth) tiles[i] = T.WATER;
      else if (u < depth + 2.5 + n2(x, y) * 2) tiles[i] = T.SAND;
      else if (!free(x, y) && forest > 0.62) tiles[i] = T.TREE;
      else if (!free(x, y) && rand() < 0.02) tiles[i] = T.TREE;
    } else if (sc === "montagna"){
      if (!free(x, y) && forest > 0.58) tiles[i] = T.TREE;
      else if (!free(x, y) && rand() < 0.03) tiles[i] = T.TREE;
    } else if (sc === "deserto"){
      tiles[i] = !free(x, y) && e > thr ? T.ROCK : T.SAND;
      if (tiles[i] === T.SAND && !free(x, y, 8) && rand() < 0.004) tiles[i] = T.TREE;
    } else {   // pianura
      if (!free(x, y) && forest > 0.66) tiles[i] = T.TREE;
      else if (!free(x, y) && rand() < 0.015) tiles[i] = T.TREE;
    }
  }
  if (sc === "deserto"){
    for (let k = 0; k < 3; k++){
      const px = 14 + ((rand() * (W - 28)) | 0), py = 14 + ((rand() * (H - 28)) | 0);
      if (free(px, py, 18)) { k--; continue; }
      for (let y = py - 7; y <= py + 7; y++) for (let x = px - 7; x <= px + 7; x++){
        const d = Math.hypot(x - px, y - py), j = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (d < 2.6) tiles[j] = T.WATER; else if (d < 5.2) tiles[j] = rand() < 0.2 ? T.TREE : T.GRASS; else if (d < 6.5 && rand() < 0.3) tiles[j] = T.TREE;
      }
    }
  } else if (sc === "pianura"){
    for (let k = 0; k < 2; k++){ const px = 10 + ((rand() * (W - 20)) | 0), py = 10 + ((rand() * (H - 20)) | 0); if (!free(px, py, 22)) pond(px, py, 3 + rand() * 2); else k--; }
  } else if (sc === "montagna"){
    for (let k = 0; k < 4; k++){ const px = 12 + ((rand() * (W - 24)) | 0), py = 12 + ((rand() * (H - 24)) | 0); if (!free(px, py, 24)) pond(px, py, 2.5 + rand() * 2); else k--; }
    // niente roccia isolata sul laghetto: l'acqua sovrascrive già la roccia
  }
}

// ---- schermata ----
let ngScenario = "fiume", ngDiff = "normale", ngFirst = false;
(function buildNewGame(){
  const el = document.createElement("div");
  el.className = "sheet"; el.id = "newgame"; el.hidden = true;
  el.innerHTML = `<div class="card" role="dialog" aria-labelledby="ngTitle">
    <h2 id="ngTitle">Nuova partita</h2>
    <label class="ng-l" for="ngName">Nome della città</label>
    <input id="ngName" class="ng-in" maxlength="24" autocomplete="off" placeholder="Es. Valfiorita">
    <div class="ng-l">Scenario</div><div class="ng-opts" id="ngSc"></div><p class="ng-d" id="ngScD"></p>
    <div class="ng-l">Difficoltà</div><div class="ng-opts ng-3" id="ngDf"></div><p class="ng-d" id="ngDfD"></p>
    <div class="confirm" id="ngWarn" hidden><p>La città attuale verrà cancellata.</p></div>
    <div class="row-actions" style="margin-top:12px"><button class="btn" id="ngCancel">Annulla</button><button class="btn primary" id="ngStart" disabled>Fonda la città</button></div>
  </div>`;
  document.body.appendChild(el);
  const opt = (g, id, label) => `<button type="button" class="ng-o" data-g="${g}" data-id="${id}">${label}</button>`;
  $("ngSc").innerHTML = SCENARI.map(s => opt("sc", s.id, s.label)).join("");
  $("ngDf").innerHTML = Object.values(DIFFS).map(d => opt("df", d.key, d.label)).join("");
  el.addEventListener("click", e => {
    const b = e.target.closest(".ng-o"); if (!b) return;
    if (b.dataset.g === "sc") ngScenario = b.dataset.id; else ngDiff = b.dataset.id;
    ngRender();
  });
  $("ngName").addEventListener("input", ngRender);
  $("ngName").addEventListener("keydown", e => { if (e.key === "Enter" && !$("ngStart").disabled) startNewGame(); });
  $("ngCancel").addEventListener("click", () => { el.hidden = true; });
  $("ngStart").addEventListener("click", startNewGame);
})();
function ngRender(){
  for (const b of document.querySelectorAll("#newgame .ng-o")) b.classList.toggle("sel", b.dataset.id === (b.dataset.g === "sc" ? ngScenario : ngDiff));
  $("ngScD").textContent = SCENARI.find(s => s.id === ngScenario).desc;
  const d = DIFFS[ngDiff];
  $("ngDfD").textContent = `${DIFF_DESC[ngDiff]} Fondi iniziali: ${money(d.money)}.`;
  $("ngStart").disabled = !$("ngName").value.trim();
}
function openNewGame(first){
  ngFirst = !!first;
  $("ngCancel").hidden = ngFirst; $("ngWarn").hidden = ngFirst;
  $("ngName").value = CITY_NAMES[(Math.random() * CITY_NAMES.length) | 0];
  $("budget").hidden = true; $("welcome").hidden = true;
  $("newgame").hidden = false; ngRender();
}
function startNewGame(){
  const name = $("ngName").value.trim().slice(0, 24); if (!name) return;
  const seed = (Math.random() * 1e9) >>> 0;
  S = newCity(seed, { name, scenario: ngScenario, diff: ngDiff }); applyDiff(S);
  Object.assign(cam, { x: W / 2 - 6, y: H / 2 }); fitZoom();
  refreshAll(); setSpeed(1); save(); selected = null; $("info").hidden = true; $("newgame").hidden = true;
  if (ngFirst && !store.get("quartieri.seenHelp")) $("welcome").hidden = false; else toast(`Benvenuto a ${S.name}.`);
}
