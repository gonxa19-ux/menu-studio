/* Serenata Menu · service worker · Made by GE
   Guarda a página no aparelho para funcionar sem internet. Para publicar uma nova versão, mude VERSAO. */
const VERSAO = "2.3.2";
const CACHE = "serenata-menu-" + VERSAO;
const FICHEIROS = ["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/apple-touch-icon.png","icons/favicon-32.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHEIROS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("serenata-menu-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  /* Páginas: tenta a rede (para ter a versão nova); sem internet usa a guardada */
  if(req.mode === "navigate"){
    e.respondWith(fetch(req, {cache: "reload"}).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put("index.html", c)); return r; })
      .catch(() => caches.match("index.html")));
    return;
  }
  /* Resto (ícones, letras do Google Fonts): usa o guardado e atualiza em segundo plano */
  const mesmo = url.origin === location.origin;
  const letras = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if(!mesmo && !letras) return;
  e.respondWith(caches.match(req).then(guardado => {
    const rede = fetch(req).then(r => { if(r && (r.ok || r.type === "opaque")){ const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => guardado);
    return guardado || rede;
  }));
});
