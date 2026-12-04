// ======================= audio procedurale (WebAudio, senza file) =======================
// Parte solo dopo il primo gesto; livelli: muto / basso / medio / alto (ricordato). Da muto: nessun nodo attivo, nessun costo.
{
  const LIV = [0, 0.25, 0.5, 1], ETI = ["Muto", "Basso", "Medio", "Alto"], ICO = ["🔇", "🔈", "🔉", "🔊"];
  let liv = 1, ctx = null, master = null, amb = null, ambSc = "", gesto = false, last = {};
  try { const v = localStorage.getItem("quartieri.audio"); if (v !== null && LIV[+v] !== undefined) liv = +v; } catch (e) {}
  const on = () => liv > 0 && gesto;
  function init(){
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    master = ctx.createGain(); master.gain.value = LIV[liv] * 0.5; master.connect(ctx.destination);
    return ctx;
  }
  function nb(){ const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  // nota: freq (o [da,a]), durata, tipo, volume, ritardo
  function nota(f, dur, tipo = "sine", vol = 0.3, ritardo = 0){
    if (!on() || !init()) return;
    const t = ctx.currentTime + ritardo, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(Array.isArray(f) ? f[0] : f, t);
    if (Array.isArray(f)) o.frequency.exponentialRampToValueAtTime(f[1], t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function rumore(dur, freq, vol = 0.3, ritardo = 0, q = 1){
    if (!on() || !init()) return;
    const t = ctx.currentTime + ritardo, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nb(); f.type = "lowpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  // limita la frequenza degli stessi effetti
  const ok = (k, ms = 60) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
  const FX = {
    strada: () => { nota(180, 0.07, "triangle", 0.25); rumore(0.06, 900, 0.12); },
    zona: () => { nota(440, 0.09, "triangle", 0.2); nota(554, 0.1, "triangle", 0.18, 0.06); },
    edificio: () => { nota(220, 0.12, "square", 0.12); nota(330, 0.14, "triangle", 0.2, 0.07); rumore(0.08, 1500, 0.08); },
    demolisci: () => { rumore(0.35, 700, 0.5); nota([140, 50], 0.3, "sawtooth", 0.18); },
    errore: () => { nota(200, 0.14, "square", 0.15); nota(150, 0.2, "square", 0.15, 0.12); },
    traguardo: () => { [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.25, "triangle", 0.22, i * 0.11)); },
    incendio: () => { for (let i = 0; i < 3; i++){ nota(880, 0.12, "square", 0.12, i * 0.3); nota(660, 0.12, "square", 0.12, i * 0.3 + 0.14); } rumore(0.8, 2500, 0.1, 0, 0.5); },
    alluvione: () => { for (let i = 0; i < 3; i++) nota([300, 420], 0.5, "sine", 0.22, i * 0.45); rumore(1.1, 500, 0.25); },
    terremoto: () => { nota([60, 40], 1.2, "sawtooth", 0.3); rumore(1.2, 250, 0.5); },
    clic: () => nota(900, 0.035, "sine", 0.1),
    incasso: () => { nota(1319, 0.08, "triangle", 0.18); nota(1760, 0.18, "triangle", 0.16, 0.07); },
    perdita: () => { nota(392, 0.14, "triangle", 0.16); nota(294, 0.22, "triangle", 0.16, 0.1); },
  };
  const suona = (k, ms) => { if (on() && FX[k] && ok(k, ms)) FX[k](); };
  window.sfx = suona;

  // ---- ambiente leggerissimo: rumore filtrato con lenta modulazione, per scenario ----
  const AMB = { costa:[500, 0.07, 0.12], montagna:[900, 0.08, 0.07], deserto:[1100, 0.06, 0.05], pianura:[600, 0.05, 0.09], fiume:[420, 0.06, 0.1] };
  function ambiente(){
    if (!amb && !on()) return;
    const sc = (typeof S !== "undefined" && S && S.scenario) || "fiume";
    if (!on()){ if (amb){ amb.s.stop(); amb.o.stop(); amb = null; ambSc = ""; } return; }
    if (!init()) return;
    if (ctx.state === "suspended") ctx.resume();
    if (amb && ambSc === sc) return;
    if (amb){ amb.s.stop(); amb.o.stop(); amb = null; }
    const [fr, vol, lfo] = AMB[sc] || AMB.fiume;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain();
    s.buffer = nb(); s.loop = true; f.type = "lowpass"; f.frequency.value = fr; g.gain.value = vol * 0.35;
    o.frequency.value = lfo; og.gain.value = vol * 0.3; o.connect(og); og.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(master); s.start(); o.start(); amb = { s, o }; ambSc = sc;
  }

  // ---- pulsante nella barra ----
  const btn = document.createElement("button");
  btn.className = "btn"; btn.id = "audioBtn"; btn.type = "button";
  const bb = document.getElementById("budgetBtn"); if (bb) bb.parentNode.insertBefore(btn, bb);
  function agg(){
    btn.textContent = ICO[liv]; btn.title = `Audio: ${ETI[liv]} (clic per cambiare)`; btn.setAttribute("aria-label", btn.title);
    if (master) master.gain.setTargetAtTime(LIV[liv] * 0.5, ctx.currentTime, 0.05);
    if (ctx && liv === 0) ctx.suspend(); else if (ctx && ctx.state === "suspended" && gesto) ctx.resume();
    ambiente();
  }
  btn.addEventListener("click", e => {
    e.stopPropagation(); gesto = true;
    liv = (liv + 1) % LIV.length;
    try { localStorage.setItem("quartieri.audio", String(liv)); } catch (er) {}
    agg(); if (liv) { init(); if (ctx.state === "suspended") ctx.resume(); suona("clic", 0); }
  });
  agg();
  const primo = () => { if (gesto) return; gesto = true; if (liv){ init(); agg(); } };
  for (const ev of ["pointerdown", "keydown", "touchstart"]) addEventListener(ev, primo, { capture: true, once: false, passive: true });

  // clic UI (solo pulsanti, non l'attrezzo canvas)
  document.addEventListener("click", e => { if (on() && e.target.closest && e.target.closest("button:not(#audioBtn), .tool")) suona("clic", 40); }, true);

  // ---- aggancio agli eventi esistenti ----
  const ap = apply;
  apply = function(tl, p){
    const m0 = S.money, n = p && p.ok ? p.ok.length : 0;
    const r = ap.apply(this, arguments);
    if (on() && n && S.money < m0)
      suona(tl === "bulldoze" ? "demolisci" : tl === "road" || tl === "rail" || tl === "tram" ? "strada" : tl === "R" || tl === "C" || tl === "I" || tl === "park" ? "zona" : "edificio", 80);
    return r;
  };
  const ts = toast;
  toast = function(msg){
    ts.apply(this, arguments);
    if (!on() || typeof msg !== "string") return;
    if (/^Incendio!|bruciato|Incendio spento/.test(msg)) suona("incendio", 800);
    else if (/^Alluvione!|L'acqua ha danneggiato/.test(msg)) suona("alluvione", 800);
    else if (/^Terremoto!/.test(msg)) suona("terremoto", 800);
    else if (/Fondi insufficienti|si sblocca|richiede|va costruito|Crisi economica|casse sono in rosso|Debito:/.test(msg)) suona("errore", 400);
    else if (/abitanti:/.test(msg) && !/sblocca/.test(msg)) suona("traguardo", 1000);
  };
  const me = monthEnd;
  monthEnd = function(){
    const r = me.apply(this, arguments);
    if (on() && S.last) suona(S.last.net >= 0 ? "incasso" : "perdita", 500);
    return r;
  };
  MODS.push({ id: "audio", newGame: ambiente, load: ambiente, refresh(){ if (amb) ambiente(); } });
}
