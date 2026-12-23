// Service worker — guarda o app no aparelho para abrir sem internet.
// Arquivos do app: tenta a internet primeiro (para pegar atualizações) e, sem sinal, usa a cópia guardada.
const CACHE = "macena-app-v17";
const APP = [
  "./", "index.html", "style.css", "app.js", "calc.js", "db.js", "pdf.js", "esboco.js", "config.js",
  "logo-macena-pdf.png", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "logo-m.png", "favicon.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(APP.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function comLimite(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("tempo")), ms))]); }

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Dados do Supabase não passam por aqui (o app cuida deles); fotos do Supabase ficam guardadas
  const ehFotoSupabase = /supabase\.co$/.test(url.hostname) && url.pathname.includes("/storage/v1/object/public/");
  if (/supabase\.co$/.test(url.hostname) && !ehFotoSupabase) return;
  const fixo = ehFotoSupabase || /fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.hostname);
  if (fixo) {
    // Fotos, fontes e biblioteca: usa a cópia guardada; se não tiver, baixa e guarda
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
      return res;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Arquivos do app: internet primeiro (até 5 s), senão cópia guardada
  e.respondWith(comLimite(fetch(req), 5000).then((res) => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
