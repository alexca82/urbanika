// Registra il service worker solo quando il gioco è servito da http(s) (non nell'anteprima/file locale)
try {
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
} catch (e) {}
