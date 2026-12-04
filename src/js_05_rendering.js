// ======================= rendering =======================
const cv = $("map"), ctx = cv.getContext("2d");
let vw = 0, vh = 0, dpr = 1, dirty = true, dirtyHud = true;
const cam = { x: W / 2 - 6, y: H / 2, z: 26 };
function resize(){
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  dirty = true;
}
const toScreen = (tx, ty) => [(tx - cam.x) * cam.z + vw / 2, (ty - cam.y) * cam.z + vh / 2];
const toTile = (sx, sy) => ({ x: Math.floor((sx - vw / 2) / cam.z + cam.x), y: Math.floor((sy - vh / 2) / cam.z + cam.y) });
function clampCam(){ cam.z = clamp(cam.z, 7, 72); cam.x = clamp(cam.x, 0, W); cam.y = clamp(cam.y, 0, H); }

const GRASS = ["#5e8f4a","#62944d","#5a8a47","#66984f"];
const PAL = {
  R: { lot:"#77a65e", roof:["#c4674b","#cf7a52","#b85d47"], wall:"#e7d9c3", dark:"#a7927a", hi:"#ead7a5" },
  C: { lot:"#9097a0", roof:["#8fc0ea","#a7cdee","#7eb2e0"], wall:"#3e6e9e", dark:"#2f5680", hi:"#d6ecff" },
  I: { lot:"#9b927f", roof:["#c99a4a","#b98b44","#d3a65a"], wall:"#8a7552", dark:"#6c5b40", hi:"#f6d389" },
};
const ZCOL = { 4:"#6cc070", 5:"#5aa0e0", 6:"#e0a43c" };

function tileAt(x, y){ return x < 0 || y < 0 || x >= W || y >= H ? -1 : S.tiles[y * W + x]; }

// ombreggiatura dei rilievi: luce da nord-ovest, curve di livello leggere, neve in cima
function hillFx(x, y, px, py, z, h, rock){
  const sh = hAt(x + 1, y) - hAt(x - 1, y) + hAt(x, y + 1) - hAt(x, y - 1), k = rock ? 90 : 150;
  const a = Math.min(rock ? 0.5 : 0.4, Math.abs(sh) / k);
  if (a > 0.02){ ctx.fillStyle = sh > 0 ? `rgba(255,252,240,${a})` : `rgba(15,25,40,${a * 1.1})`; ctx.fillRect(px, py, z + 0.6, z + 0.6); }
  if (z >= 11 && h > 0){
    const c = h >> 5; ctx.fillStyle = "rgba(30,25,15,.16)";
    if ((hAt(x + 1, y) >> 5) !== c) ctx.fillRect(px + z - 1, py, 1, z); if ((hAt(x, y + 1) >> 5) !== c) ctx.fillRect(px, py + z - 1, z, 1);
  }
}
function drawGround(x, y, px, py, z){
  const t = S.tiles[y * W + x], hh = S.height[y * W + x];
  if (t === T.WATER){
    ctx.fillStyle = (hash(x, y) & 3) === 0 ? "#3d81aa" : "#3a7ca5"; ctx.fillRect(px, py, z + 0.6, z + 0.6);
    if (z > 18 && (hash(x, y, 7) & 7) === 0){ ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px + z * 0.25, py + z * 0.45, z * 0.3, Math.max(1, z * 0.05)); }
    return;
  }
  if (t === T.ROCK || t === T.SAND){
    const h = hash(x, y, 5), r = t === T.ROCK;
    const snow = r && hh >= H_SNOW + (h & 3) * 6, grav = r && hh < 110;
    ctx.fillStyle = snow ? ["#f1f4f7","#e6ecf2"][h & 1] : r ? (grav ? ["#9b9585","#a39d8d","#928c7e","#a8a292"] : ["#7d7f80","#848685","#777a7c","#898a88"])[h & 3] : ["#d4bf86","#d9c58e","#cfb87e","#dcc994"][h & 3];
    ctx.fillRect(px, py, z + 0.6, z + 0.6);
    if (r && !snow && hh > 160){ ctx.fillStyle = `rgba(245,248,252,${Math.min(0.6, (hh - 160) / 60)})`; ctx.fillRect(px, py, z + 0.6, z + 0.6); }
    if (r) hillFx(x, y, px, py, z, hh, true);
    if (z > 12 && !snow && r && hh > 0 && !grav){
      ctx.fillStyle = "rgba(40,44,48,.28)"; ctx.beginPath(); ctx.moveTo(px + z * 0.2, py + z * 0.8); ctx.lineTo(px + z * (0.4 + (h >> 3 & 3) / 12), py + z * 0.25); ctx.lineTo(px + z * 0.85, py + z * 0.8); ctx.fill();
    } else if (z > 12 && !(r && hh > 0)){
      ctx.fillStyle = r ? "rgba(40,44,48,.35)" : "rgba(150,120,60,.22)";
      if (r){ ctx.beginPath(); ctx.moveTo(px + z * 0.2, py + z * 0.8); ctx.lineTo(px + z * (0.4 + (h >> 3 & 3) / 12), py + z * 0.25); ctx.lineTo(px + z * 0.85, py + z * 0.8); ctx.fill(); }
      else if (h & 4) ctx.fillRect(px + z * 0.2, py + z * (0.3 + (h >> 4 & 3) / 8), z * 0.5, Math.max(1, z * 0.05));
    }
    return;
  }
  ctx.fillStyle = t === T.PARK ? "#6fa553" : GRASS[hash(x, y) & 3];
  ctx.fillRect(px, py, z + 0.6, z + 0.6);
  if (hh > 0){ ctx.fillStyle = `rgba(150,135,80,${Math.min(0.4, hh / 300)})`; ctx.fillRect(px, py, z + 0.6, z + 0.6); hillFx(x, y, px, py, z, hh, false); }
  // rive
  const s = z * 0.14; ctx.fillStyle = "#c8b98a";
  if (tileAt(x, y - 1) === T.WATER) ctx.fillRect(px, py, z + 0.6, s);
  if (tileAt(x, y + 1) === T.WATER) ctx.fillRect(px, py + z - s, z + 0.6, s);
  if (tileAt(x - 1, y) === T.WATER) ctx.fillRect(px, py, s, z + 0.6);
  if (tileAt(x + 1, y) === T.WATER) ctx.fillRect(px + z - s, py, s, z + 0.6);

  if (t === T.ROAD){
    const m = z * 0.16, w = z - 2 * m;
    ctx.fillStyle = "#4b5059";
    ctx.fillRect(px + m, py + m, w, w);
    const n = tileAt(x, y - 1) === T.ROAD, so = tileAt(x, y + 1) === T.ROAD, we = tileAt(x - 1, y) === T.ROAD, ea = tileAt(x + 1, y) === T.ROAD;
    if (n) ctx.fillRect(px + m, py, w, m + 0.6);
    if (so) ctx.fillRect(px + m, py + z - m, w, m + 0.6);
    if (we) ctx.fillRect(px, py + m, m + 0.6, w);
    if (ea) ctx.fillRect(px + z - m, py + m, m + 0.6, w);
    if (z >= 16){
      ctx.fillStyle = "#d8cd96"; const lw = Math.max(1, z * 0.05), c = z / 2 - lw / 2, dash = z * 0.18;
      const links = (n?1:0) + (so?1:0) + (we?1:0) + (ea?1:0);
      if (links <= 2){
        if (n) ctx.fillRect(px + c, py, lw, dash); if (so) ctx.fillRect(px + c, py + z - dash, lw, dash);
        if (we) ctx.fillRect(px, py + c, dash, lw); if (ea) ctx.fillRect(px + z - dash, py + c, dash, lw);
        if ((n && so && !we && !ea) ) ctx.fillRect(px + c, py + z * 0.41, lw, dash);
        if ((we && ea && !n && !so)) ctx.fillRect(px + z * 0.41, py + c, dash, lw);
      }
    }
  } else if (isZone(t)){
    const l = S.level[y * W + x];
    if (l === 0){
      const m = z * 0.1; ctx.fillStyle = ZCOL[t] + "30"; ctx.fillRect(px + m, py + m, z - 2 * m, z - 2 * m);
      ctx.strokeStyle = ZCOL[t] + "cc"; ctx.lineWidth = Math.max(1, z * 0.05); ctx.setLineDash([z * 0.14, z * 0.1]);
      ctx.strokeRect(px + m, py + m, z - 2 * m, z - 2 * m); ctx.setLineDash([]);
    } else {
      const p = PAL[t === T.R ? "R" : t === T.C ? "C" : "I"];
      ctx.fillStyle = p.lot; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
      ctx.fillStyle = ZCOL[t]; ctx.fillRect(px + z * 0.04, py + z * 0.9, z * 0.92, Math.max(1, z * 0.06));
    }
  } else if (t === T.PARK){
    ctx.fillStyle = "#d7c79a"; const pw = Math.max(1, z * 0.1);
    ctx.fillRect(px + z / 2 - pw / 2, py, pw, z + 0.6); ctx.fillRect(px, py + z / 2 - pw / 2, z + 0.6, pw);
  } else if (t === T.POWER){
    ctx.fillStyle = "#8b8f8f"; ctx.fillRect(px + z * 0.04, py + z * 0.04, z * 0.92, z * 0.92);
  }
}

function tree(cx, cy, r, con){
  if (con){
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(cx + r * 0.4, cy + r * 0.8, r * 0.8, r * 0.4, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 2; k++){ ctx.fillStyle = k ? "#2f6a40" : "#244f33"; ctx.beginPath(); ctx.moveTo(cx, cy - r * (1.25 - k * 0.45)); ctx.lineTo(cx + r * (0.85 - k * 0.15), cy + r * (0.7 - k * 0.5)); ctx.lineTo(cx - r * (0.85 - k * 0.15), cy + r * (0.7 - k * 0.5)); ctx.fill(); }
    return;
  }
  ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(cx + r * 0.35, cy + r * 0.55, r, r * 0.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#2f6b37"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = "#3f8546"; ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.55, 0, 7); ctx.fill();
}

function box(x, y, w, d, h, roof, wall){
  // tetto spostato in alto di h; facciata frontale sotto
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x + w, y + h * 0.15, Math.min(h * 0.45, w * 0.5), d - h * 0.15);
  ctx.fillStyle = wall; ctx.fillRect(x, y + d - h, w, h);
  ctx.fillStyle = roof; ctx.fillRect(x, y - h, w, d);
}

function drawObject(x, y, px, py, z){
  const i = y * W + x, t = S.tiles[i];
  if (t === T.TREE){
    const h = hash(x, y, 3);
    const con = S.height[i] >= 24;
    tree(px + z * (0.3 + (h & 7) / 40), py + z * (0.35 + (h >> 3 & 7) / 40), z * 0.26, con);
    if (h & 16) tree(px + z * 0.7, py + z * 0.68, z * 0.2, con);
    return;
  }
  if (t === T.PARK){
    const h = hash(x, y, 5);
    tree(px + z * 0.25, py + z * 0.27, z * 0.17); tree(px + z * 0.74, py + z * 0.72, z * 0.15);
    if (h & 1) tree(px + z * 0.75, py + z * 0.25, z * 0.13);
    else { ctx.fillStyle = "#7cc3e6"; ctx.beginPath(); ctx.arc(px + z * 0.5, py + z * 0.5, z * 0.12, 0, 7); ctx.fill(); }
    return;
  }
  if (t === T.POWER){
    const m = z * 0.12;
    box(px + m, py + z * 0.35, z * 0.5, z * 0.5, z * 0.3, "#6a737b", "#4f575e");
    for (const [ox, oy] of [[0.72, 0.32], [0.72, 0.68]]){
      ctx.fillStyle = "#c9cdcf"; ctx.beginPath(); ctx.arc(px + z * ox, py + z * oy - z * 0.12, z * 0.15, 0, 7); ctx.fill();
      ctx.fillStyle = "#3d4247"; ctx.beginPath(); ctx.arc(px + z * ox, py + z * oy - z * 0.12, z * 0.08, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(235,240,242,.55)"; ctx.beginPath(); ctx.arc(px + z * 0.78, py + z * 0.0, z * 0.13, 0, 7); ctx.arc(px + z * 0.9, py - z * 0.12, z * 0.1, 0, 7); ctx.fill();
    bolt(px + z * 0.36, py + z * 0.42, z * 0.24, "#f2b544");
    return;
  }
  if (!isZone(t)) return;
  const l = S.level[i];
  if (l > 0){
    const key = t === T.R ? "R" : t === T.C ? "C" : "I", p = PAL[key], hv = hash(x, y, 11), roof = p.roof[hv % 3];
    if (key === "R"){
      if (l === 1){
        // due casette
        box(px + z * 0.12, py + z * 0.22, z * 0.36, z * 0.32, z * 0.16, roof, p.wall);
        box(px + z * 0.56, py + z * 0.5, z * 0.32, z * 0.3, z * 0.14, p.roof[(hv + 1) % 3], p.wall);
        if (hv & 4) tree(px + z * 0.75, py + z * 0.24, z * 0.12);
      } else if (l === 2){
        box(px + z * 0.12, py + z * 0.3, z * 0.72, z * 0.5, z * 0.32, roof, p.wall);
        windows(px + z * 0.12, py + z * 0.8 - z * 0.32, z * 0.72, z * 0.32, 4, 2, "#5d6f84", z);
      } else {
        box(px + z * 0.14, py + z * 0.42, z * 0.66, z * 0.44, z * 0.72, "#d9cbb3", "#c2b196");
        windows(px + z * 0.14, py + z * 0.86 - z * 0.72, z * 0.66, z * 0.72, 4, 5, "#5d6f84", z);
      }
    } else if (key === "C"){
      if (l === 1){
        box(px + z * 0.12, py + z * 0.34, z * 0.76, z * 0.48, z * 0.2, roof, p.wall);
        ctx.fillStyle = "#f0e3b8"; ctx.fillRect(px + z * 0.12, py + z * 0.82 - z * 0.2, z * 0.76, z * 0.05);
      } else if (l === 2){
        box(px + z * 0.16, py + z * 0.42, z * 0.68, z * 0.44, z * 0.5, roof, p.wall);
        windows(px + z * 0.16, py + z * 0.86 - z * 0.5, z * 0.68, z * 0.5, 4, 3, p.hi, z);
      } else {
        box(px + z * 0.2, py + z * 0.55, z * 0.6, z * 0.36, z * 1.15, roof, p.wall);
        windows(px + z * 0.2, py + z * 0.91 - z * 1.15, z * 0.6, z * 1.15, 3, 8, p.hi, z);
      }
    } else {
      const hh = [0, 0.22, 0.3, 0.38][l];
      box(px + z * 0.1, py + z * 0.3, z * 0.62, z * 0.56, z * hh, roof, p.wall);
      ctx.strokeStyle = p.dark; ctx.lineWidth = Math.max(1, z * 0.04);
      for (let k = 1; k < 4; k++){ const sx = px + z * 0.1 + k * z * 0.155; ctx.beginPath(); ctx.moveTo(sx, py + z * 0.3 - z * hh); ctx.lineTo(sx, py + z * 0.86 - z * hh); ctx.stroke(); }
      const ch = z * (0.35 + l * 0.12);
      box(px + z * 0.76, py + z * 0.6, z * 0.12, z * 0.12, ch, "#6a6460", "#57524e");
      ctx.fillStyle = "rgba(220,220,215,.5)"; ctx.beginPath(); ctx.arc(px + z * 0.86, py + z * 0.6 - ch - z * 0.08, z * 0.1, 0, 7); ctx.arc(px + z * 0.98, py + z * 0.6 - ch - z * 0.18, z * 0.08, 0, 7); ctx.fill();
    }
  }
  if (S.stats && derived.plants > 0 && !powered[i] && roadDist[i] <= ROAD_REACH && z >= 12) bolt(px + z * 0.5, py + z * 0.45, z * 0.22, "#ec6a52", true);
}
function windows(x, y, w, h, cols, rows, col, z){
  if (z < 18) return;
  ctx.fillStyle = col;
  const gx = w / cols, gy = h / rows, ww = gx * 0.42, wh = gy * 0.42;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) ctx.fillRect(x + c * gx + (gx - ww) / 2, y + r * gy + (gy - wh) / 2, ww, wh);
}
function bolt(cx, cy, s, col, ring){
  if (ring){ ctx.fillStyle = "rgba(22,32,42,.85)"; ctx.beginPath(); ctx.arc(cx, cy, s * 0.75, 0, 7); ctx.fill(); }
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(cx + s * 0.1, cy - s * 0.6); ctx.lineTo(cx - s * 0.35, cy + s * 0.08); ctx.lineTo(cx - s * 0.02, cy + s * 0.08);
  ctx.lineTo(cx - s * 0.12, cy + s * 0.6); ctx.lineTo(cx + s * 0.35, cy - s * 0.08); ctx.lineTo(cx + s * 0.02, cy - s * 0.08); ctx.closePath(); ctx.fill();
}

function draw(){
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#1a2c3a"; ctx.fillRect(0, 0, vw, vh);
  const z = cam.z;
  const x0 = Math.max(0, Math.floor(cam.x - vw / 2 / z) - 1), x1 = Math.min(W - 1, Math.ceil(cam.x + vw / 2 / z) + 1);
  const y0 = Math.max(0, Math.floor(cam.y - vh / 2 / z) - 1), y1 = Math.min(H - 1, Math.ceil(cam.y + vh / 2 / z) + 2);
  const ox = vw / 2 - cam.x * z, oy = vh / 2 - cam.y * z;
  // bordo mappa
  ctx.fillStyle = "#233a4a"; ctx.fillRect(ox - z * 0.3, oy - z * 0.3, W * z + z * 0.6, H * z + z * 0.6);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) drawGround(x, y, ox + x * z, oy + y * z, z);
  // anteprima sotto gli oggetti alti
  for (let y = y0; y <= Math.min(H - 1, y1 + 2); y++) for (let x = x0; x <= x1; x++) drawObject(x, y, ox + x * z, oy + y * z, z);
  for (const m of MODS) m.draw?.(ctx, ox, oy, z, x0, x1, y0, y1);
  // anteprima costruzione
  if (preview){
    for (const i of preview.ok){ const px = ox + (i % W) * z, py = oy + ((i / W) | 0) * z; ctx.fillStyle = previewColor(); ctx.fillRect(px + 1, py + 1, z - 2, z - 2); }
    for (const i of preview.bad){ const px = ox + (i % W) * z, py = oy + ((i / W) | 0) * z; ctx.fillStyle = "rgba(236,106,82,.45)"; ctx.fillRect(px + 1, py + 1, z - 2, z - 2); }
  } else if (hover && tool !== "explore" && hover.x >= 0 && hover.y >= 0 && hover.x < W && hover.y < H){
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.strokeRect(ox + hover.x * z + 1, oy + hover.y * z + 1, z - 2, z - 2);
  }
  if (selected){ ctx.strokeStyle = "#f2b544"; ctx.lineWidth = 2.5; ctx.strokeRect(ox + selected.x * z + 1, oy + selected.y * z + 1, z - 2, z - 2); }
}
function previewColor(){
  if (preview && preview.cost > S.money) return "rgba(236,106,82,.4)";
  return { road:"rgba(255,255,255,.35)", R:"rgba(108,192,112,.5)", C:"rgba(90,160,224,.5)", I:"rgba(224,164,60,.5)", park:"rgba(140,210,120,.5)", power:"rgba(242,181,68,.55)", bulldoze:"rgba(236,106,82,.45)" }[tool];
}

