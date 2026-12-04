// ======================= costruzione =======================
function linePath(a, b){
  const out = [];
  const hFirst = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
  let x = a.x, y = a.y; out.push([x, y]);
  if (hFirst){ while (x !== b.x){ x += sx; out.push([x, y]); } while (y !== b.y){ y += sy; out.push([x, y]); } }
  else { while (y !== b.y){ y += sy; out.push([x, y]); } while (x !== b.x){ x += sx; out.push([x, y]); } }
  return out;
}
function rectTiles(a, b){
  const out = [];
  for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) out.push([x, y]);
  return out;
}
function plan(tool, a, b){
  const cells = tool === "road" ? linePath(a, b) : tool === "power" ? [[b.x, b.y]] : rectTiles(a, b);
  const ok = [], bad = []; let cost = 0;
  for (const [x, y] of cells){
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = y * W + x, t = S.tiles[i], l = S.level[i], clear = t === T.TREE ? 5 : 0;
    let c = -1;
    if (tool === "road"){ if (t === T.ROAD) continue; if (isFlat(t) || t === T.TREE || (isZone(t) && l === 0)) c = 10 + clear; }
    else if (tool === "R" || tool === "C" || tool === "I"){ const zt = T[tool]; if (t === zt) continue; if (isFlat(t) || t === T.TREE || isZone(t)) c = 20 + clear; }
    else if (tool === "park"){ if (t === T.PARK) continue; if (isFlat(t) || t === T.TREE || (isZone(t) && l === 0)) c = 50 + clear; }
    else if (tool === "power"){ if (isFlat(t) || t === T.TREE) c = 2500 + clear; }
    else if (tool === "bulldoze"){ if (isFlat(t) || t === T.WATER || t === T.ROCK) continue; c = 5 + (isZone(t) ? l * 10 : t === T.POWER ? 200 : 0); }
    if (c > 0 && tool !== "bulldoze") c *= hillMul(i);
    if (c < 0) bad.push(i); else { ok.push(i); cost += c; }
  }
  return { ok, bad, cost: Math.round(cost * DIFF.costMul) };
}
function apply(tool, p){
  if (!p.ok.length) return;
  if (p.cost > S.money){ toast(`Fondi insufficienti: servono ${money(p.cost)}.`); return; }
  S.money -= p.cost;
  for (const i of p.ok){
    S.level[i] = 0;
    S.tiles[i] = tool === "road" ? T.ROAD : tool === "park" ? T.PARK : tool === "power" ? T.POWER : tool === "bulldoze" ? T.GRASS : T[tool];
  }
  refreshAll();
}

