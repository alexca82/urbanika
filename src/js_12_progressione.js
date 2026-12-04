// ======================= progressione e mercato =======================
// Cicli di boom/crisi (DIFF.vol: morbidi a Facile, duri a Difficile) e sblocchi legati alla popolazione.
{
  const UNLOCK = { hospital: [400, "Ospedale"], school: [800, "Scuola"] };           // attrezzo -> [abitanti, nome]
  const GOALS = [[400, "Sbloccato: Ospedale."], [800, "Sbloccata: Scuola."], [2000, "Centrali elettriche potenziate: +50% di energia."], [5000, "Città vera: +10% di entrate fiscali."]];
  // mercato: onda deterministica (seme + giorno), da -1 (crisi) a +1 (boom)
  const mk = () => { const d = S.day, p = (S.seed % 628) / 100; return Math.sin(d / 95 + p) * 0.65 + Math.sin(d / 37 + p * 2.3) * 0.35; };
  let state = 0, lastS = null;
  window.mercato = () => (DIFF.vol ?? 0) * mk();
  const cd = computeDemand;
  computeDemand = function(){ cd(); const m = window.mercato() * 0.8; if (m) for (const k of ["R","C","I"]) demand[k] = clamp(demand[k] + m, -1, 1); };
  const mi = monthlyIncome;
  monthlyIncome = () => Math.round(mi() * (1 + window.mercato() * 0.8) * (S.best >= 5000 ? 1.1 : 1));
  MODS.push({ id: "progressione", day(){
    if (lastS !== S){ lastS = S; state = 0; }
    const m = mk(), v = DIFF.vol ?? 0; if (v < 0.1 || S.day % 5) return;
    const st = m < -0.55 ? -1 : m > 0.55 ? 1 : 0;
    if (st !== state){ state = st; if (st < 0) toast("Crisi economica: consumi e imprese in calo."); else if (st > 0) toast("Boom economico: la domanda è in crescita."); }
  } });
  const ap = apply;
  apply = function(tl, p){
    const u = UNLOCK[tl];
    if (u && S.stats.pop < u[0] && S.best < u[0]){ toast(`${u[1]}: si sblocca a ${fmt(u[0])} abitanti.`); return; }
    return ap(tl, p);
  };
  const ms = milestones;
  milestones = function(){ const b = S.best; ms(); for (const [n, msg] of GOALS) if (b < n && S.best >= n) toast(msg); };
}
