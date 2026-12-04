// Tutorial guidato per la prima partita: si completa rilevando le azioni reali (stato di S).
{
  const KEY = "quartieri.tutorial";                 // "1" = completato o saltato
  const cnt = t => { let c = 0; for (let i = 0; i < N; i++) if (S.tiles[i] === t) c++; return c; };
  const STEPS = [
    { tool: "road", txt: "1/7 · Scegli lo strumento <b>Strada</b> nel vassoio in basso.", ok: () => tool === "road" },
    { tool: "road", txt: "2/7 · Trascina sulla mappa (dito o mouse) per tracciare una <b>strada</b> di qualche casella.", base: () => cnt(T.ROAD), ok: b => cnt(T.ROAD) >= b + 3 },
    { tool: "R", txt: "3/7 · Scegli <b>Residenze</b> e disegna una zona accanto alla strada (entro 3 caselle).", base: () => cnt(T.R), ok: b => tool === "R" && cnt(T.R) > b },
    { tool: "I", txt: "4/7 · Scegli <b>Industria</b> e disegna una zona vicino alla strada: serve lavoro.", base: () => cnt(T.I), ok: b => tool === "I" && cnt(T.I) > b },
    { tool: "power", txt: "5/7 · Posa una <b>Centrale</b> che tocchi strada o zone: porta la corrente.", base: () => cnt(T.POWER), ok: b => cnt(T.POWER) > b },
    { txt: "6/7 · Osserva le barre di <b>domanda</b> R, N, I in alto: dicono cosa serve alla città. Attendi i primi abitanti.", next: 1, ok: () => S.stats.pop > 0 },
    { btn: "budgetBtn", txt: "7/7 · Apri il <b>Bilancio</b> per vedere entrate, spese e regolare le tasse.", ok: () => !$("budget").hidden },
  ];
  let step = -1, base = 0, timer = 0, lastS = null;
  const box = document.createElement("div"); box.id = "tutBox"; box.hidden = true;
  box.innerHTML = '<div id="tutTxt"></div><div class="tutAct"><button class="btn" id="tutNext" hidden>Avanti</button><button class="btn" id="tutSkip">Salta</button></div>';
  document.body.appendChild(box);
  const st = document.createElement("style");
  st.textContent = "#tutBox{position:fixed;z-index:12;left:50%;transform:translateX(-50%);width:min(440px,calc(100% - 24px));background:var(--panel-solid);border:1px solid var(--accent);border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.4;box-shadow:0 8px 24px rgba(0,0,0,.4)}#tutBox[hidden]{display:none}.tutAct{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}.tutAct .btn{height:30px}.tut-hi{outline:3px solid var(--accent)!important;outline-offset:2px;animation:tutp 1s ease-in-out infinite}@keyframes tutp{50%{outline-offset:5px}}@media (prefers-reduced-motion:reduce){.tut-hi{animation:none}}";
  document.head.appendChild(st);
  const clearHi = () => document.querySelectorAll(".tut-hi").forEach(e => e.classList.remove("tut-hi"));
  function place(){
    const tr = document.querySelector(".tray"), r = tr && tr.getBoundingClientRect();
    box.style.bottom = (r && r.height ? innerHeight - r.top + 8 : 90) + "px";
  }
  function hilite(){
    clearHi(); const s = STEPS[step]; if (!s) return;
    let b = s.btn ? $(s.btn) : s.tool ? document.querySelector('#tools [data-tool="' + s.tool + '"]') : null;
    if (!b) return;
    if (b.hidden){ for (const c of document.querySelectorAll(".cats .cat")){ c.click(); if (!b.hidden) break; } }   // cambia scheda del vassoio
    b.classList.add("tut-hi");
    if (!s.btn && b.scrollIntoView && !b.hidden) try { b.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch(e){}
  }
  function go(n){
    step = n; const s = STEPS[n];
    if (!s){ end(true); return; }
    base = s.base ? s.base() : 0;
    $("tutTxt").innerHTML = s.txt; $("tutNext").hidden = !s.next; place(); hilite();
  }
  function end(done){
    step = -1; clearInterval(timer); timer = 0; box.hidden = true; clearHi(); store.set(KEY, "1");
    if (done) try { toast("Tutorial completato: buon lavoro!"); } catch(e){}
  }
  function start(){
    if (timer) clearInterval(timer);
    box.hidden = false; lastS = S; go(0);
    timer = setInterval(() => {
      if (step < 0) return;
      if (S !== lastS){ lastS = S; go(step); return; }   // nuova città/caricamento: rileva di nuovo la base
      const s = STEPS[step]; if (s.ok(base)) go(step + 1); else hilite();
    }, 350);
  }
  $("tutSkip").addEventListener("click", () => end(false));
  $("tutNext").addEventListener("click", () => go(step + 1));
  addEventListener("resize", () => { if (step >= 0) place(); });
  // avvio dopo "Inizia a costruire" alla prima partita
  $("wStart").addEventListener("click", () => { if (!store.get(KEY)) start(); });
  // "Rivedi il tutorial" dal pannello "Come si gioca"
  const row = $("wStart").parentNode, b = document.createElement("button");
  b.className = "btn"; b.textContent = "Rivedi il tutorial";
  b.addEventListener("click", () => { $("welcome").hidden = true; setTool("explore"); start(); });
  row.insertBefore(b, $("wStart"));
  window.avviaTutorial = start;
}
