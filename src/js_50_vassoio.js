// Vassoio attrezzi: scorrimento con rotella, trascinamento col mouse e tasti freccia sulla barra
{
  const el = $("tools");
  el.addEventListener("wheel", e => {
    if (el.scrollWidth <= el.clientWidth) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    el.scrollLeft += d; e.preventDefault();
  }, { passive: false });
  let drag = null;
  el.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, s: el.scrollLeft, moved: false }; });
  window.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6){ drag.moved = true; el.classList.add("dragging"); }
    if (drag.moved) el.scrollLeft = drag.s - dx;
  });
  window.addEventListener("pointerup", () => { drag = null; el.classList.remove("dragging"); });
}
// Categorie: Esplora (a sinistra) e Demolisci (a destra) restano sempre visibili; gli altri attrezzi si filtrano per gruppo
{
  const el = $("tools"), tray = el.parentElement;
  const CATS = [
    ["Città", ["road", "R", "C", "I", "park", "farm"]],
    ["Servizi", ["power", "police", "fire", "hospital", "school", "university", "cover"]],
    ["Economia", ["bank", "hotel", "market", "mall", "logistics", "offices"]],
    ["Cultura", ["library", "museum", "theatre"]],
    ["Trasporti", ["rail", "station", "tram", "stop", "port", "airport"]],
  ];
  const idOf = b => (b.dataset.tool || b.id || "").replace(/^tool-/, "");
  const catOf = id => CATS.findIndex(c => c[1].includes(id));
  let cur = 0;
  const bar = document.createElement("div"); bar.className = "cats"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "Categorie di attrezzi");
  CATS.forEach(([name], i) => { const b = document.createElement("button"); b.className = "cat"; b.textContent = name; b.dataset.cat = i; b.setAttribute("role", "tab");
    b.addEventListener("click", () => show(i)); bar.appendChild(b); });
  tray.insertBefore(bar, el);
  function show(i){
    cur = i;
    for (const b of el.children){ const id = idOf(b), c = catOf(id); b.classList.toggle("pin-l", id === "explore"); b.classList.toggle("pin-r", id === "bulldoze"); b.hidden = c !== -1 && c !== i; }
    for (const b of bar.children) b.setAttribute("aria-selected", +b.dataset.cat === i ? "true" : "false");
    el.scrollLeft = 0;
  }
  const sync = () => { for (const b of el.children){ const id = idOf(b); if (!b.classList.contains("pin-l") && !b.classList.contains("pin-r") && id !== "explore" && id !== "bulldoze" && catOf(id) === -1) b.hidden = false; } };
  show(0); sync();
  new MutationObserver(() => { const b = el.querySelector('[aria-pressed="true"]'); if (!b) return; const c = catOf(idOf(b)); if (c !== -1 && c !== cur) show(c); })
    .observe(el, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
  new MutationObserver(() => show(cur)).observe(el, { childList: true });
}
