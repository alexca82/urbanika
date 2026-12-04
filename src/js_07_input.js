// ======================= input =======================
const ptrs = new Map();
let drag = null;
function pinchInfo(){
  const [a, b] = [...ptrs.values()];
  return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture?.(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2){
    const p = pinchInfo();
    drag = { mode: "pinch", d0: p.d, z0: cam.z, wx: (p.mx - vw / 2) / cam.z + cam.x, wy: (p.my - vh / 2) / cam.z + cam.y };
    preview = null; hideTip(); dirty = true; return;
  }
  if (ptrs.size > 2) return;
  const panning = e.button === 1 || e.button === 2 || tool === "explore";
  if (panning) drag = { mode: "pan", id: e.pointerId, lx: e.clientX, ly: e.clientY, moved: 0, tapInfo: e.button === 0 };
  else {
    const t = toTile(e.clientX, e.clientY);
    drag = { mode: "build", id: e.pointerId, a: t, b: t };
    updatePreview(e.clientX, e.clientY);
  }
});
cv.addEventListener("pointermove", e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!drag){
    if (e.pointerType === "mouse"){
      const t = toTile(e.clientX, e.clientY);
      if (!hover || t.x !== hover.x || t.y !== hover.y){ hover = t; dirty = true;
        if (tool !== "explore"){ const p = plan(tool, t, t); if (p.ok.length) showTip(e.clientX, e.clientY, money(p.cost), p.cost > S.money); else hideTip(); }
      } else if (!$("tip").hidden) showTip(e.clientX, e.clientY, $("tip").textContent, $("tip").classList.contains("bad"));
    }
    return;
  }
  if (drag.mode === "pinch" && ptrs.size >= 2){
    const p = pinchInfo();
    cam.z = clamp(drag.z0 * p.d / drag.d0, 7, 72);
    cam.x = drag.wx - (p.mx - vw / 2) / cam.z; cam.y = drag.wy - (p.my - vh / 2) / cam.z;
    clampCam(); dirty = true;
  } else if (drag.mode === "pan" && e.pointerId === drag.id){
    const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
    drag.moved += Math.abs(dx) + Math.abs(dy); drag.lx = e.clientX; drag.ly = e.clientY;
    cam.x -= dx / cam.z; cam.y -= dy / cam.z; clampCam(); dirty = true;
  } else if (drag.mode === "build" && e.pointerId === drag.id){
    const t = toTile(e.clientX, e.clientY);
    if (t.x !== drag.b.x || t.y !== drag.b.y){ drag.b = t; }
    updatePreview(e.clientX, e.clientY);
  }
});
function updatePreview(sx, sy){
  preview = plan(tool, drag.a, drag.b);
  if (preview.ok.length) showTip(sx, sy, `${money(preview.cost)} · ${preview.ok.length} ${preview.ok.length === 1 ? "casella" : "caselle"}`, preview.cost > S.money);
  else hideTip();
  dirty = true;
}
function endPointer(e, cancel){
  ptrs.delete(e.pointerId);
  if (!drag) return;
  if (drag.mode === "pinch"){
    if (ptrs.size === 1){ const [id, p] = [...ptrs.entries()][0]; drag = { mode: "pan", id, lx: p.x, ly: p.y, moved: 99 }; }
    else if (ptrs.size === 0) drag = null;
    return;
  }
  if (e.pointerId !== drag.id) return;
  if (drag.mode === "build" && !cancel){ apply(tool, plan(tool, drag.a, drag.b)); }
  if (drag.mode === "pan" && !cancel && drag.tapInfo && drag.moved < 8){ const t = toTile(e.clientX, e.clientY); showInfo(t.x, t.y); }
  drag = null; preview = null; if (e.pointerType !== "mouse") hideTip(); dirty = true;
}
cv.addEventListener("pointerup", e => endPointer(e, false));
cv.addEventListener("pointercancel", e => endPointer(e, true));
cv.addEventListener("pointerleave", e => { if (!drag && e.pointerType === "mouse"){ hover = null; hideTip(); dirty = true; } });
cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("wheel", e => {
  e.preventDefault();
  const wx = (e.clientX - vw / 2) / cam.z + cam.x, wy = (e.clientY - vh / 2) / cam.z + cam.y;
  cam.z = clamp(cam.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), 7, 72);
  cam.x = wx - (e.clientX - vw / 2) / cam.z; cam.y = wy - (e.clientY - vh / 2) / cam.z; clampCam(); dirty = true;
}, { passive: false });
const keysDown = new Set();
window.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  const t = TOOLS.find(t => t.key === e.key); if (t){ setTool(t.id); return; }
  if (e.key === " "){ e.preventDefault(); setSpeed(S.speed === 0 ? (S.prevSpeed || 1) : (S.prevSpeed = S.speed, 0)); return; }
  if (e.key === "Escape"){ if (!$("budget").hidden) $("budget").hidden = true; else if (!$("welcome").hidden) $("welcome").hidden = true; else { drag = null; preview = null; setTool("explore"); } return; }
  if (e.key === "+" || e.key === "="){ cam.z = clamp(cam.z * 1.2, 7, 72); dirty = true; }
  if (e.key === "-"){ cam.z = clamp(cam.z / 1.2, 7, 72); dirty = true; }
  keysDown.add(e.key.toLowerCase());
});
window.addEventListener("keyup", e => keysDown.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keysDown.clear());
window.addEventListener("resize", resize);

