# Quartieri

Gioco di costruzione di città in italiano, per browser (desktop e telefono). Una sola pagina, nessuna dipendenza.

## Sviluppo
- Sorgenti in `src/`; `node build.js` genera `dist/` (pagina unica più file PWA).
- Prova rapida: `node tests/smoke.js` (serve Playwright).
- Per giocare in locale: servire `dist/` (`python3 -m http.server -d dist 8000`) e aprire http://localhost:8000.

## App installabile (PWA)
`dist/` contiene manifest, icone e service worker: da un indirizzo https il browser propone «Installa app» e il gioco funziona anche offline.
Quando rilasci una nuova versione cambia `VERSION` in `src/pwa/sw.js`, così gli utenti ricevono l'aggiornamento.

## Pubblicazione
Il workflow `.github/workflows/pages.yml` pubblica `dist/` su GitHub Pages a ogni push su `main`/`master`
(Impostazioni del repository → Pages → Source: GitHub Actions).
