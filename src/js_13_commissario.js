// ======================= amministrazione controllata =======================
// Se i fondi scendono sotto la soglia di debito (scalata per difficoltà) subentra un commissario: costruzione e tasse
// sono bloccate, la città va avanti con tasse di risanamento e spese ridotte, finché i fondi superano la soglia di uscita.
{
  const SOGLIE = { facile: [-12000, 2000], normale: [-4000, 1500], difficile: [-2500, 1500] };   // [entrata, uscita]
  const TASSA = 13, SPESE = 0.6;
  let st = { on: false, prev: 9, since: 0 }, lastS = null, loaded = false, installed = false, banner;
  const soglie = () => SOGLIE[DIFF.key] || SOGLIE.normale;
  window.COMMISSARIO = { attivo: () => st.on, soglie };
  const upd = () => {
    if (!banner) return;
    banner.hidden = !st.on;
    if (st.on) banner.textContent = `Amministrazione controllata: tasse ${TASSA}%, spese ridotte, costruzione bloccata fino a ${money(soglie()[1])}.`;
  };
  const bloccato = what => { toast(`Amministrazione controllata: ${what} è bloccato finché i fondi non tornano sopra ${money(soglie()[1])}.`); };
  function entra(){
    st = { on: true, prev: S.tax, since: S.day }; S.tax = TASSA; S.speed = Math.min(S.speed, 3);
    toast(`Fondi sotto ${money(soglie()[0])}: subentra un commissario. Tasse al ${TASSA}%, spese ridotte, costruzione bloccata.`);
    computeDemand(); dirtyHud = true; upd();
  }
  function esce(){
    S.tax = st.prev; st = { on: false, prev: 9, since: 0 };
    toast("Debito ripianato: il commissario lascia la città e il controllo torna a te.");
    computeDemand(); dirtyHud = true; upd();
  }
  function install(){
    installed = true;
    const ap = apply; apply = function(tl, p){ if (st.on && p && p.ok && p.ok.length){ bloccato("costruire o demolire"); return; } return ap(tl, p); };
    const mc = monthlyCosts; monthlyCosts = () => { const c = mc(); if (st.on) for (const k in c) c[k] = Math.round(c[k] * SPESE); return c; };
    const fb = fillBudget;
    fillBudget = function(){
      fb();
      if (st.on) $("bRows").insertAdjacentHTML("afterbegin", `<span class="no">Amministrazione controllata</span><span class="no">tasse ${TASSA}%, fino a ${money(soglie()[1])}</span>`);
      $("tax").disabled = st.on; upd();
    };
    $("tax").addEventListener("input", e => { if (st.on){ e.stopImmediatePropagation(); e.target.value = S.tax; bloccato("il cambio delle tasse"); } }, true);
    banner = document.createElement("div"); banner.id = "commBanner"; banner.hidden = true; banner.setAttribute("role", "status");
    banner.style.cssText = "pointer-events:auto;background:var(--bad);color:#2b0c06;border-radius:10px;padding:6px 10px;font-size:13px;font-weight:600;max-width:min(560px,100%);margin-top:6px";
    $("hint").parentNode.insertBefore(banner, $("hint"));
  }
  MODS.push({
    id: "commissario",
    refresh(){
      if (!installed) install();
      if (lastS !== S){ lastS = S; if (!loaded) st = { on: false, prev: 9, since: 0 }; loaded = false; }
      if (st.on) S.tax = TASSA;
      upd();
    },
    day(){
      if (lastS !== S) return;
      if (st.on){ S.tax = TASSA; if (S.money >= soglie()[1]) esce(); }
      else if (S.money < soglie()[0]) entra();
    },
    save(){ return st.on ? { on: 1, prev: st.prev, since: st.since } : null; },
    load(d){ st = d && d.on ? { on: true, prev: clamp(+d.prev || 9, 0, 20), since: +d.since || 0 } : { on: false, prev: 9, since: 0 }; loaded = true; },
  });
}
