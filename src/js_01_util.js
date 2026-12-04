// ======================= utilità =======================
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (x, y, s = 0) => { let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 2246822519 + s, 3266489917); h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
const fmt = n => Math.round(n).toLocaleString("it-IT");
const money = n => (n < 0 ? "−€ " : "€ ") + fmt(Math.abs(n));
// Registro moduli: ogni modulo aggiunge { id, newGame(S), day(), refresh(), draw(ctx,ox,oy,z,x0,x1,y0,y1), save(), load(d) }
const MODS = [];
const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch(e){} },
};

