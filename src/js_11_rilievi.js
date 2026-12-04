// ======================= rilievi: catene montuose, altezza per casella (S.height, 0-252 a passi di 4) =======================
const H_ROCK = 150, H_SNOW = 196;   // sopra H_ROCK: roccia non edificabile; sopra H_SNOW: neve
const hgt = i => (S && S.height ? S.height[i] : 0);
const hAt = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : hgt(y * W + x);
const hillMul = i => 1 + hgt(i) / 128;   // costo di costruzione maggiorato sui pendii dolci
function genRilievi(sc, tiles, rand, free){
  const hh = new Uint8Array(N), ridge = (n, x, y) => 1 - Math.abs(2 * n(x, y) - 1);
  const nA = valueNoise(rand, 26), nB = valueNoise(rand, 12), nC = valueNoise(rand, 6), nD = valueNoise(rand, 9);
  const raw = new Float32Array(N);
  if (sc === "deserto"){   // mesas e rocce basse
    for (let i = 0; i < N; i++) if (tiles[i] === T.ROCK){ const x = i % W, y = (i / W) | 0; hh[i] = 56 + Math.round(nC(x, y) * 40 / 4) * 4; }
  } else {
    let band = null;
    if (sc !== "montagna"){   // lato con meno acqua = sfondo montuoso
      const cnt = [0, 0, 0, 0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x] === T.WATER){ if (y < 24) cnt[0]++; if (y >= H - 24) cnt[1]++; if (x < 24) cnt[2]++; if (x >= W - 24) cnt[3]++; }
      let s = 0; for (let k = 1; k < 4; k++) if (cnt[k] + rand() < cnt[s]) s = k;
      const depth = 15 + rand() * 7, amp = 0.55 + rand() * 0.45, sh = rand() * 20;
      band = (x, y) => { const u = s === 0 ? y : s === 1 ? H - 1 - y : s === 2 ? x : W - 1 - x, v = s < 2 ? x : y;
        return amp * clamp(1 - u / (depth + nA(v, sh) * 10 + nC(x, y) * 3), 0, 1); };
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const r = Math.pow(ridge(nA, x, y), 1.4) * 0.5 + ridge(nB, x, y) * 0.35 + ridge(nC, x, y) * 0.15;
      raw[y * W + x] = band ? band(x, y) * (0.3 + 0.9 * r) : r;
    }
    let lo = 0;
    if (sc === "montagna"){ const v = Array.from(raw).sort((p, q) => p - q); lo = v[Math.floor(N * 0.2)]; }
    let mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, raw[i]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const i = y * W + x; if (tiles[i] === T.WATER) continue;
      const dc = Math.hypot(x - (W / 2 - 6), y - H / 2), f = clamp((dc - 13) / 12, 0, 1);
      hh[i] = Math.min(252, Math.round(clamp((raw[i] - lo) / (mx - lo), 0, 1) * 255 * f / 4) * 4);
    }
    if (sc === "montagna"){   // laghetti alpini a quota media: acqua piatta
      for (let k = 0, tr = 0; k < 3 && tr < 400; tr++){
        const px = 8 + ((rand() * (W - 16)) | 0), py = 8 + ((rand() * (H - 16)) | 0), c = hh[py * W + px];
        if (c < 64 || c > 130 || free(px, py, 22)) continue; k++;
        for (let y = py - 3; y <= py + 3; y++) for (let x = px - 3; x <= px + 3; x++) if (Math.hypot((x - px) / 1.2, y - py) < 2.2 + nC(x, y)){ const j = y * W + x; tiles[j] = T.WATER; hh[j] = 0; }
      }
    }
    // roccia: cime e pendii ripidi; conifere sui versanti bassi
    const hl = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : hh[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
      const i = y * W + x, h = hh[i]; if (tiles[i] === T.WATER || h === 0) continue;
      const sl = Math.max(Math.abs(h - hl(x + 1, y)), Math.abs(h - hl(x - 1, y)), Math.abs(h - hl(x, y + 1)), Math.abs(h - hl(x, y - 1)));
      if (h >= H_ROCK || (h >= 70 && sl >= 32)) tiles[i] = T.ROCK;
      else if (tiles[i] === T.GRASS && h >= 16 && h < 112 && nD(x, y) * 0.7 + nC(x, y) * 0.3 > (sc === "montagna" ? 0.45 : 0.55)) tiles[i] = T.TREE;
    }
  }
  return hh;
}
