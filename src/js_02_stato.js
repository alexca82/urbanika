// ======================= stato =======================
let S;                                   // stato salvabile
const powered = new Uint8Array(N);
const roadDist = new Uint8Array(N);
const pollution = new Float32Array(N);
const parkV = new Float32Array(N);
const waterV = new Float32Array(N);
const demand = { R:1, C:0, I:1 };
let derived = { plants:0, powerUsed:0, powerCap:0, zonesNoRoad:0, zonesNoPower:0, freeR:0, freeC:0, freeI:0, roads:0, parks:0, zones:0 };

function valueNoise(rand, scale){
  const gw = Math.ceil(W / scale) + 2, g = new Float32Array(gw * gw);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return (x, y) => {
    const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function newCity(seed, opts = {}){
  const rand = mulberry32(seed), scenario = opts.scenario || "fiume", diff = DIFFS[opts.diff] || DIFFS.normale;
  const tiles = new Uint8Array(N), level = new Uint8Array(N);
  const n1 = valueNoise(rand, 11), n2 = valueNoise(rand, 5), f1 = valueNoise(rand, 7);
  const riverX = W * (0.62 + rand() * 0.2), phase = rand() * 6, amp = 3 + rand() * 4;
  const lakeX = W * (0.15 + rand() * 0.2), lakeY = H * (0.15 + rand() * 0.25);
  if (scenario !== "fiume") genScenario(scenario, tiles, rand, n1, n2, f1);
  else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const i = y * W + x;
    const e = n1(x, y) * 0.7 + n2(x, y) * 0.3;
    const rx = riverX + Math.sin(y / 9 + phase) * amp + Math.sin(y / 3.7) * 0.8;
    const width = 1.3 + n2(x, y) * 0.9;
    const lake = Math.hypot((x - lakeX) / 1.3, y - lakeY) < 4.5 + e * 4;
    const centre = Math.hypot(x - W / 2 + 6, y - H / 2) < 12;
    if (Math.abs(x - rx) < width || (lake && !centre)) tiles[i] = T.WATER;
    else if (!centre && f1(x, y) * 0.75 + n2(x, y) * 0.25 > 0.6) tiles[i] = T.TREE;
    else if (!centre && rand() < 0.025) tiles[i] = T.TREE;
  }
  const height = genRilievi(scenario, tiles, rand, (x, y, r = 12) => Math.hypot(x - (W / 2 - 6), y - H / 2) < r);
  return {
    v: 1, seed, name: opts.name || CITY_NAMES[seed % CITY_NAMES.length], scenario, diff: { ...diff },
    tiles, level, height, money: diff.money, day: 0, tax: 9, speed: 1,
    stats: { pop: 0, cj: 0, ij: 0 },
    last: null, best: 0,
  };
}

// tile come un carattere ciascuno (cifre 0-9, poi : ; ...): 16 KB per mappa 128x128, il livello 16 KB di sole cifre
const encTiles = a => { let s = ""; for (let i = 0; i < a.length; i++) s += String.fromCharCode(48 + a[i]); return s; };
function serialize(){
  return {
    v: 1, seed: S.seed, name: S.name, money: S.money, day: S.day, tax: S.tax, speed: S.speed, best: S.best,
    ext: Object.fromEntries(MODS.filter(m => m.save).map(m => [m.id, m.save()])), last: S.last, scenario: S.scenario, diff: S.diff, tiles: encTiles(S.tiles), level: Array.from(S.level).join(""), height: encTiles(S.height.map(v => v >> 2)), cam: { x: cam.x, y: cam.y, z: cam.z },
  };
}
function deserialize(d){
  const old = d && typeof d.tiles === "string" && d.tiles.length === 64 * 64;   // salvataggi 64x64: centrati nella mappa nuova
  if (!d || d.v !== 1 || typeof d.tiles !== "string" || (d.tiles.length !== N && !old)) return null;
  const s = newCity(d.seed >>> 0, { scenario: "pianura", diff: "normale" });
  s.tiles.fill(0); s.scenario = d.scenario || "fiume"; s.diff = { ...DIFFS.normale, ...d.diff };
  if (old){
    const o = (H - 64) / 2 * W + (W - 64) / 2;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++){ const k = o + y * W + x; s.tiles[k] = d.tiles.charCodeAt(y * 64 + x) - 48 || 0; s.level[k] = +d.level[y * 64 + x] || 0; }
    if (d.cam){ d.cam.x += (W - 64) / 2; d.cam.y += (H - 64) / 2; }
  } else for (let i = 0; i < N; i++){ s.tiles[i] = d.tiles.charCodeAt(i) - 48 || 0; s.level[i] = +d.level[i] || 0; }
  if (typeof d.height === "string" && d.height.length === N && !old) for (let i = 0; i < N; i++) s.height[i] = (d.height.charCodeAt(i) - 48 || 0) << 2; else s.height.fill(0);
  Object.assign(s, { name: d.name || s.name, money: +d.money || 0, day: +d.day || 0, tax: clamp(+d.tax || 9, 0, 20), speed: clamp(d.speed ?? 1, 0, 3), best: d.best || 0, last: d.last || null });
  if (d.cam) Object.assign(cam, d.cam);
  for (const m of MODS) if (m.load) m.load(d.ext?.[m.id]);
  return s;
}
function save(){ store.set("quartieri.save", JSON.stringify(serialize())); }

