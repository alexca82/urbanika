// ======================= loop =======================
let lastT = performance.now(), acc = 0;
function frame(now){
  const dt = Math.min(now - lastT, 250); lastT = now;
  const k = keysDown, sp = 0.5 * dt / cam.z * 1.2;
  if (k.has("arrowleft") || k.has("a")){ cam.x -= sp; dirty = true; }
  if (k.has("arrowright") || k.has("d")){ cam.x += sp; dirty = true; }
  if (k.has("arrowup") || k.has("w")){ cam.y -= sp; dirty = true; }
  if (k.has("arrowdown") || k.has("s")){ cam.y += sp; dirty = true; }
  clampCam();
  const step = SPEED_MS[S.speed];
  if (isFinite(step) && $("welcome").hidden){
    acc += dt; let n = 0;
    while (acc >= step && n < 6){ dayTick(); acc -= step; n++; }
    if (n === 6) acc = 0;
  }
  if (dirtyHud){ updateHud(); dirtyHud = false; }
  if (dirty){ draw(); dirty = false; }
  requestAnimationFrame(frame);
}
function fitZoom(){ cam.z = clamp(Math.min(vw, vh) / 20, 16, 34); }

// ======================= avvio =======================
function boot(data){
  resize();
  let s = deserialize(data && data.tiles ? data : null);
  if (!s){ try { s = deserialize(JSON.parse(store.get("quartieri.save") || "null")); } catch(e){ s = null; } }
  let fresh = false;
  if (!s){ s = newCity(20261122); fitZoom(); fresh = !(data && data.tiles); }
  S = s; applyDiff(S); clampCam();
  refreshAll(); setSpeed(S.speed); setTool("explore");
  if (fresh) openNewGame(true);
  else if (!store.get("quartieri.seenHelp") && !(data && data.tiles)) $("welcome").hidden = false;
  window.claude?.hot?.snapshot?.(() => serialize());
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  requestAnimationFrame(t => { lastT = t; frame(t); });
}
// accesso per i test
window.__quartieri = { get S(){ return S; }, plan, apply, dayTick, setTool, demand, derived, cam, T, trigger: t => window.avvTrigger(t) };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
