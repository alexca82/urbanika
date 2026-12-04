// Consiglio cliccabile: porta la mappa sul punto indicato (se c'è) e seleziona l'attrezzo suggerito
{
  const hintEl = $("hint");
  const cells = f => { const out = []; for (let i = 0; i < N; i++) if (f(i, S.tiles[i], S.level[i])) out.push(i); return out; };
  const nearestToCam = list => { let b = -1, bd = 1e9; for (const i of list){ const d = Math.hypot((i % W) - cam.x, ((i / W) | 0) - cam.y); if (d < bd){ bd = d; b = i; } } return b; };
  const centroid = list => { if (!list.length) return -1; let sx = 0, sy = 0; for (const i of list){ sx += i % W; sy += (i / W) | 0; } return Math.round(sy / list.length) * W + Math.round(sx / list.length); };
  const worstCover = k => { let b = -1, bv = 2; for (let i = 0; i < N; i += 1){ if (S.tiles[i] !== T.R || !S.level[i]) continue; const v = svcAt(k, i % W, (i / W) | 0); if (v < bv){ bv = v; b = i; } } return b; };
  const hasZ = (i, t) => S.tiles[i] === t && S.level[i] > 0;
  // restituisce { tool, at (indice casella o -1), budget }
  function target(h){
    let m;
    if (/Bilancio in rosso/.test(h)) return { budget: true };
    if (/troppo lontani dalle strade/.test(h)) return { tool: "road", at: nearestToCam(cells((i, t) => isZone(t) && roadDist[i] > ROAD_REACH)) };
    if (/lotti senza corrente/.test(h)) return { tool: "power", at: nearestToCam(cells((i, t) => isZone(t) && roadDist[i] <= ROAD_REACH && !powered[i])) };
    if (/Senza corrente non cresce/.test(h)) return { tool: "power", at: centroid(cells((i, t) => t === T.ROAD || isZone(t))) };
    if (/centrale è al limite/.test(h)) return { tool: "power", at: nearestToCam(cells((i, t) => t === T.POWER)) };
    if (/Traccia una strada/.test(h)) return { tool: "road", at: -1 };
    if (/Disegna una zona/.test(h)) return { tool: "R", at: nearestToCam(cells((i, t) => t === T.ROAD)) };
    if (/cercano lavoro/.test(h)) return { tool: "I", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/fare acquisti/.test(h)) return { tool: "C", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/cercano lavoratori/.test(h)) return { tool: "R", at: centroid(cells((i, t, l) => (t === T.C || t === T.I) && l > 0)) };
    if (/vicino ai parchi/.test(h)) return { tool: "park", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/Commissariato|Criminalità alta/.test(h)) return { tool: "police", at: worstCover(1) };
    if (/Scuola/.test(h)) return { tool: "school", at: worstCover(4) };
    if (/pompieri/.test(h)) return { tool: "fire", at: worstCover(2) };
    if (/Ospedale|ospedale/.test(h)) return { tool: "hospital", at: worstCover(3) };
    if (/Banca/.test(h)) return { tool: "bank", at: centroid(cells((i, t, l) => (t === T.C || t === T.I) && l > 0)) };
    if (/Biblioteca/.test(h)) return { tool: "library", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/Teatro/.test(h)) return { tool: "theatre", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/Museo|Poca cultura/.test(h)) return { tool: "museum", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/Università/.test(h)) return { tool: "university", at: centroid(cells((i, t, l) => t === T.R && l > 0)) };
    if (/Mercato/.test(h)) return { tool: "market", at: centroid(cells((i, t, l) => (t === T.C || t === T.R) && l > 0)) };
    if (/Centro commerciale/.test(h)) return { tool: "mall", at: centroid(cells((i, t, l) => t === T.C && l > 0)) };
    if (/Magazzino logistico/.test(h)) return { tool: "logistics", at: centroid(cells((i, t, l) => t === T.I && l > 0)) };
    if (/Uffici direzionali/.test(h)) return { tool: "offices", at: centroid(cells((i, t) => t === T.BANK || t === T.HOTEL)) };
    if (/Hotel/.test(h)) return { tool: "hotel", at: centroid(cells((i, t) => t === T.PARK)) };
    if (/Fattorie/.test(h)) return { tool: "farm", at: nearestToCam(cells((i, t) => t === T.GRASS && roadDist[i] <= ROAD_REACH)) };
    if (/Porto/.test(h)) return { tool: "port", at: nearestToCam(cells((i, t) => t === T.GRASS && roadDist[i] <= ROAD_REACH && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => S.tiles[((i / W | 0) + dy) * W + (i % W) + dx] === T.WATER))) };
    if (/Aeroporto/.test(h)) return { tool: "airport", at: -1 };
    if (/Stazion|Fermat|Strade intasate/.test(h)){
      if (/Strade intasate/.test(h)){ let b = -1, bv = 0; for (let i = 0; i < N; i++) if (S.tiles[i] === T.ROAD && traf[i] > bv){ bv = traf[i]; b = i; } return { tool: "station", at: b }; }
      return { tool: /fermata/i.test(h) && !/stazione/i.test(h) ? "stop" : "station", at: -1 };
    }
    return null;
  }
  // animazione della camera + cerchio che pulsa
  let fly = null, ping = null;
  function goTo(i){
    const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
    fly = { x0: cam.x, y0: cam.y, z0: cam.z, x1: x, y1: y, z1: Math.max(cam.z, 22), t: 0 }; ping = { i, t: 0 };
    dirty = true; requestAnimationFrame(step);
  }
  let last = performance.now();
  function step(now){
    const dt = Math.min(now - last, 50); last = now;
    if (fly){ fly.t = Math.min(1, fly.t + dt / 600); const e = 1 - Math.pow(1 - fly.t, 3);
      cam.x = fly.x0 + (fly.x1 - fly.x0) * e; cam.y = fly.y0 + (fly.y1 - fly.y0) * e; cam.z = fly.z0 + (fly.z1 - fly.z0) * e; clampCam(); if (fly.t >= 1) fly = null; dirty = true; }
    if (ping){ ping.t += dt / 1800; if (ping.t >= 1) ping = null; dirty = true; }
    if (fly || ping) requestAnimationFrame(step);
  }
  MODS.push({ id: "consigli", draw(ctx, ox, oy, z){
    if (!ping) return; const x = ox + ((ping.i % W) + 0.5) * z, y = oy + (((ping.i / W) | 0) + 0.5) * z, k = ping.t;
    for (let n = 0; n < 2; n++){ const r = z * (0.6 + ((k * 2 + n * 0.5) % 1) * 2.2); ctx.strokeStyle = `rgba(242,181,68,${(1 - ((k * 2 + n * 0.5) % 1)) * (1 - k * 0.6)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
  } });
  // clic sul consiglio
  hintEl.addEventListener("click", () => {
    const t = target(hintEl.textContent);
    if (!t){ return; }
    if (t.budget){ $("budgetBtn").click(); return; }
    if (t.tool && TOOLS.some(x => x.id === t.tool)) setTool(t.tool);
    if (t.at >= 0) goTo(t.at);
    else if (!t.tool) toast("Per questo consiglio non c'è un punto preciso sulla mappa.");
  });
  // indicatore: il consiglio è cliccabile solo se ha un'azione
  const mark = () => { let ok = false; try { ok = !!target(hintEl.textContent); } catch (e) {} hintEl.classList.toggle("go", ok); };
  new MutationObserver(mark).observe(hintEl, { childList: true, characterData: true, subtree: true });
  hintEl.setAttribute("role", "button"); hintEl.tabIndex = 0;
  hintEl.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); hintEl.click(); } });
}
