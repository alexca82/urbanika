# Quartieri: note per chi sviluppa
City-builder web (desktop+mobile), interfaccia in italiano, canvas 2D, zero librerie.
- Sorgenti in `src/`: `body.html` (HTML), `style.css`, `js_NN_*.js` (script classici, scope globale condiviso, caricati in ordine di nome). Non toccare `dist/`: si genera con `node build.js` (file unico da pubblicare).
- Nuove funzioni: preferire un NUOVO file `src/js_NN_nome.js` (NN tra 10 e 89) che si registra con `MODS.push({id,newGame,day,refresh,draw,save,load})`. Modificare i file core solo con piccoli aggancio.
- Test rapido: `node tests/smoke.js` (playwright è già installato; deve finire senza errori).
- Risparmia token: leggi solo i file che ti servono (`grep -n`), niente riscritture di file interi, nessuna dipendenza nuova.
- Commit in italiano, piccoli. Non pushare, non creare PR.
