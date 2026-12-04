// Salvataggi: 3 slot nominati oltre all'autosave (quartieri.save). Pannello "Salva / Carica".
{
  const KEY = "quartieri.save", SK = n => "quartieri.slot." + n, AK = "quartieri.slotAttivo";
  let active = 0, pend = null, msg = "";           // slot attivo (0 = solo autosave), conferma in corso, messaggio nel pannello
  const rd = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const meta = n => { try { const o = JSON.parse(rd(SK(n)) || "null"); return o && o.meta && o.data ? o : null; } catch(e){ return null; } };
  const wr = (k, v) => { try { localStorage.setItem(k, v); return true; } catch(e){ return false; } };
  const fail = () => "Spazio di archiviazione del browser pieno o non disponibile: elimina uno slot e riprova.";
  let warned = 0;
  try { const a = +rd(AK); if (a >= 1 && a <= 3) active = a; } catch(e){}
  // migrazione: l'autosave esistente diventa slot 1 se vuoto
  try { const old = rd(KEY); if (old && !meta(1) && !rd("quartieri.migrato")){ const d = JSON.parse(old);
    if (d && d.tiles) wr(SK(1), JSON.stringify({ meta: { name: d.name || "Città", day: d.day || 0, pop: 0, ts: Date.now() }, data: d })); }
    wr("quartieri.migrato", "1"); } catch(e){}
  const pack = () => { const d = serialize(); return JSON.stringify({ meta: { name: S.name, day: S.day, pop: S.stats.pop | 0, ts: Date.now() }, data: d }); };
  // save() core: autosave + slot attivo aggiornato (anche al salvataggio mensile)
  save = function(){
    let ok = true;
    try { const d = JSON.stringify(serialize()); ok = wr(KEY, d); } catch(e){ ok = false; }
    if (active){ try { ok = wr(SK(active), pack()) && ok; } catch(e){ ok = false; } }
    if (!ok && Date.now() - warned > 60000){ warned = Date.now(); try { toast(fail()); } catch(e){} }
    return ok;
  };
  const fmt = o => { const t = new Date(o.meta.ts); return t.toLocaleDateString("it-IT") + " " + t.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); };
  const sh = document.createElement("div"); sh.className = "sheet"; sh.id = "slotSheet"; sh.hidden = true;
  sh.innerHTML = '<div class="card" role="dialog" aria-labelledby="slTitle"><h2 id="slTitle">Salva / Carica</h2><p id="slMsg"></p><div id="slRows"></div><div class="row-actions" style="margin-top:14px"><button class="btn primary" id="slClose">Chiudi</button></div></div>';
  document.body.appendChild(sh);
  const st = document.createElement("style");
  st.textContent = ".slrow{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:8px}.slrow.act{border-color:var(--accent)}.slrow b{display:block}.slrow small{color:var(--muted)}.slrow .row-actions{margin-top:6px;flex-wrap:wrap}";
  document.head.appendChild(st);
  const $s = id => document.getElementById(id);
  function render(){
    $s("slMsg").textContent = msg || "Tre slot manuali; lo slot attivo (evidenziato) si aggiorna da solo ogni mese.";
    let h = "";
    for (let n = 1; n <= 3; n++){
      const o = meta(n), p = pend && pend[0] === n ? pend[1] : "";
      h += `<div class="slrow${active === n ? " act" : ""}"><b>Slot ${n}${active === n ? " (attivo)" : ""}: ${o ? esc(o.meta.name) : "vuoto"}</b>`;
      if (o) h += `<small>${fmt(o)} · ${o.meta.pop} abitanti</small>`;
      h += '<div class="row-actions">';
      if (p === "del") h += `<span>Eliminare?</span><button class="btn danger" data-a="del!" data-n="${n}">Elimina</button><button class="btn" data-a="no">Annulla</button>`;
      else if (p === "ow") h += `<span>Sovrascrivere?</span><button class="btn danger" data-a="save!" data-n="${n}">Sovrascrivi</button><button class="btn" data-a="no">Annulla</button>`;
      else if (p === "ld") h += `<span>Caricare? Il progresso non salvato va perso.</span><button class="btn primary" data-a="load!" data-n="${n}">Carica</button><button class="btn" data-a="no">Annulla</button>`;
      else h += `<button class="btn" data-a="${o ? "ow" : "save!"}" data-n="${n}">Salva qui</button>` + (o ? `<button class="btn" data-a="ld" data-n="${n}">Carica</button><button class="btn" data-a="del" data-n="${n}">Elimina</button>` : "");
      h += "</div></div>";
    }
    $s("slRows").innerHTML = h;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function act(a, n){
    pend = null; msg = "";
    if (a === "ow" || a === "del" || a === "ld") pend = [n, a];
    else if (a === "save!"){
      if (wr(SK(n), pack())){ active = n; wr(AK, String(n)); save(); msg = `Salvato nello slot ${n}.`; } else msg = fail();
    } else if (a === "del!"){ try { localStorage.removeItem(SK(n)); } catch(e){} if (active === n){ active = 0; wr(AK, "0"); } msg = `Slot ${n} eliminato.`; }
    else if (a === "load!"){
      try {
        const s = deserialize(meta(n).data); if (!s) throw 0;
        S = s; applyDiff(S); clampCam(); selected = null; $("info").hidden = true; refreshAll(); setSpeed(S.speed); setTool("explore");
        active = n; wr(AK, String(n)); wr(KEY, JSON.stringify(serialize())); sh.hidden = true; toast(`Caricato: ${S.name}.`); return;
      } catch(e){ msg = "Salvataggio non leggibile."; }
    }
    render();
  }
  sh.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.id === "slClose"){ sh.hidden = true; return; } act(b.dataset.a === "no" ? "" : b.dataset.a, +b.dataset.n); });
  function open(){ $("budget").hidden = true; pend = null; msg = ""; render(); sh.hidden = false; }
  const mk = (txt, before) => { const b = document.createElement("button"); b.className = "btn"; b.textContent = txt; b.addEventListener("click", open); before.parentNode.insertBefore(b, before); };
  mk("Salva", $("budgetBtn")); mk("Salva / Carica", $("helpBtn"));
  window.apriSalvataggi = open;
}
