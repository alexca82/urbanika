// ======================= logo e identità =======================
// Logo SVG inline (skyline con i colori delle zone) iniettato nella schermata Nuova partita e in "Come si gioca".
{
  const SVG = `<svg viewBox="0 0 270 64" width="210" role="img" aria-label="Quartieri" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="30" width="22" height="26" rx="2" fill="var(--res)"/><rect x="12" y="35" width="5" height="5" fill="#16202a" opacity=".35"/><rect x="21" y="35" width="5" height="5" fill="#16202a" opacity=".35"/><rect x="12" y="45" width="5" height="5" fill="#16202a" opacity=".35"/>
    <rect x="34" y="14" width="24" height="42" rx="2" fill="var(--com)"/><rect x="39" y="20" width="5" height="5" fill="#16202a" opacity=".35"/><rect x="48" y="20" width="5" height="5" fill="#16202a" opacity=".35"/><rect x="39" y="31" width="5" height="5" fill="#16202a" opacity=".35"/><rect x="48" y="31" width="5" height="5" fill="#16202a" opacity=".35"/>
    <path d="M62 56V34l10-8v8l10-8v8l10-8v30z" fill="var(--ind)"/><rect x="88" y="14" width="5" height="14" fill="var(--ind)"/>
    <rect x="98" y="38" width="22" height="18" rx="2" fill="var(--res)"/><path d="M96 38l13-11 13 11z" fill="var(--accent)"/>
    <path d="M4 58h116" stroke="var(--muted)" stroke-width="2" stroke-linecap="round"/>
    <text x="128" y="40" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="26" fill="currentColor" letter-spacing="-.5">Quartieri</text>
    <text x="129" y="55" font-family="IBM Plex Sans,sans-serif" font-size="9" fill="var(--muted)" letter-spacing="1.4">COSTRUISCI LA CITTÀ</text>
  </svg>`;
  const mk = sub => { const d = document.createElement("div"); d.className = "logo"; d.innerHTML = SVG + `<p class="logo-s">${sub}</p>`; return d; };
  for (const [id, sub] of [["newgame", "Disegna strade, zone e servizi: dal villaggio alla metropoli."], ["welcome", "Un piccolo city-builder: ogni quartiere comincia da una strada."]]){
    const c = document.querySelector(`#${id} .card`); if (c) c.insertBefore(mk(sub), c.firstChild);
  }
}
