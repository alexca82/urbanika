"use strict";
// ======================= costanti =======================
const W = 128, H = 128, N = W * H;
const T = { GRASS:0, WATER:1, TREE:2, ROAD:3, R:4, C:5, I:6, PARK:7, POWER:8, ROCK:9, SAND:10, SERV:11 };
const isFlat = t => t === T.GRASS || t === T.SAND;   // terreno edificabile libero (alberi esclusi)
const isZone = t => t >= 4 && t <= 6;
const POWER_CAP = 500;           // lotti alimentati da una centrale
const ROAD_REACH = 3;            // distanza massima dalla strada
const CITY_NAMES = ["Valfiorita","Pontebasso","Roccanova","Borgo Selva","Acquarossa","Castelfiume","Prato Alto","Lucemare"];
const MONTHS = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
const POP = [0, 8, 26, 70];      // abitanti per livello residenziale
const JOB_C = [0, 6, 16, 40];
const JOB_I = [0, 9, 20, 42];
const SPEED_MS = [Infinity, 380, 160, 60];

// Difficoltà: letta anche da altri moduli (DIFF.money fondi iniziali, costMul costi, taxSens sensibilità alle tasse,
// growthMul crescita, disaster frequenza/gravità avversità, need spostamento della domanda). Copia salvata in S.diff.
const DIFFS = {
  facile:   { key:"facile",   label:"Facile",   money:60000, costMul:0.6, taxSens:0.4, growthMul:1.5, disaster:0.4, need:0.15, vol:0.04, interest:0.005, incMul:1.05 },
  normale:  { key:"normale",  label:"Normale",  money:20000, costMul:1,   taxSens:1,   growthMul:1,   disaster:1,   need:0, vol:0.15, interest:0.015, incMul:1 },
  difficile:{ key:"difficile",label:"Difficile",money:15000, costMul:1.2, taxSens:1.4, growthMul:0.8, disaster:1.5, need:-0.06, vol:0.2, interest:0.017, incMul:1.15 },
};
const DIFF = Object.assign({}, DIFFS.normale);       // difficoltà attiva (aggiornata da applyDiff)
const applyDiff = s => Object.assign(DIFF, DIFFS.normale, s && s.diff);

const TOOLS = [
  { id:"explore", label:"Esplora", cost:null, key:"1", icon:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>' },
  { id:"road", label:"Strada", cost:10, key:"2", icon:'<path d="M8 3L5 21M16 3l3 18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 4v3M12 10.5v3M12 17v3" stroke="#f2b544" stroke-width="2" stroke-linecap="round"/>' },
  { id:"R", label:"Residenze", cost:20, key:"3", icon:'<path d="M4 11l8-6 8 6v9H4z" fill="#6cc070"/><rect x="10" y="14" width="4" height="6" fill="#16202a"/>' },
  { id:"C", label:"Negozi", cost:20, key:"4", icon:'<rect x="4" y="9" width="16" height="11" fill="#5aa0e0"/><path d="M3 9l2-5h14l2 5z" fill="#9cc8f0"/><rect x="7" y="12" width="4" height="4" fill="#16202a"/><rect x="13" y="12" width="4" height="8" fill="#16202a"/>' },
  { id:"I", label:"Industria", cost:20, key:"5", icon:'<path d="M3 20V11l5 3v-3l5 3v-3l5 3V4h3v16z" fill="#e0a43c"/>' },
  { id:"park", label:"Parco", cost:50, key:"6", icon:'<circle cx="9" cy="10" r="5" fill="#6cc070"/><circle cx="15.5" cy="12" r="4" fill="#4e9e55"/><path d="M9 14v6M15.5 15v5" stroke="#b7865a" stroke-width="2"/>' },
  { id:"power", label:"Centrale", cost:2500, key:"7", icon:'<path d="M13 2L5 13h6l-2 9 9-12h-6z" fill="#f2b544"/>' },
  { id:"police", label:"Polizia", cost:600, key:"9", icon:'<path d="M4 20V10l8-6 8 6v10z" fill="#4f86e8"/><path d="M12 8l1.5 3 3.3.4-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.4z" fill="#fff"/>' },
  { id:"fire", label:"Pompieri", cost:700, key:"0", icon:'<rect x="3" y="9" width="18" height="11" fill="#e5533d"/><rect x="6" y="12" width="5" height="8" fill="#f4efe6"/><rect x="13" y="12" width="5" height="8" fill="#f4efe6"/><rect x="16" y="3" width="4" height="6" fill="#c9442f"/>' },
  { id:"hospital", label:"Ospedale", cost:1500, key:"q", icon:'<rect x="4" y="5" width="16" height="15" fill="#f2f4f4"/><path d="M10.5 7.5h3v3h3v3h-3v3h-3v-3h-3v-3h3z" fill="#e5333d"/>' },
  { id:"school", label:"Scuola", cost:900, key:"e", icon:'<rect x="3" y="10" width="18" height="10" fill="#e8c547"/><path d="M3 10l9-6 9 6z" fill="#c9503c"/><rect x="10" y="14" width="4" height="6" fill="#6b4a2a"/>' },
  { id:"bulldoze", label:"Demolisci", cost:5, key:"8", icon:'<path d="M4 15h10l3-4h3v8H4z" fill="#ec6a52"/><path d="M6 15V9h6l2 6" stroke="#ec6a52" stroke-width="2" fill="none"/><circle cx="8" cy="20" r="1.6" fill="#eef1e8"/><circle cx="16" cy="20" r="1.6" fill="#eef1e8"/>' },
];

