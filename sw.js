// Rakenduse failide muutmisel suurenda versiooni.
const EESLIIDE = `aruanne-sp:${self.registration.scope}:`;
const PUHVER = EESLIIDE + 'v4';
const LEHT = new URL('./index.html', self.registration.scope).href;
const FAILID = new Set([
  './index.html', './stiil.css', './rakendus.mjs', './paevik.mjs', './kuupaev.mjs',
  './paevafotod.mjs', './paevafotod.css', './fotohoidla.mjs', './fotode-pakkimine.mjs',
  './ekspordivaade.mjs', './eksport.mjs', './zip.mjs', './arvuti-import.mjs',
  './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png',
].map((tee) => new URL(tee, self.registration.scope).href));

self.addEventListener('install', (sundmus) => {
  sundmus.waitUntil(caches.open(PUHVER).then((puhver) =>
    puhver.addAll([...FAILID].map((fail) => new Request(fail, { cache: 'reload' })))));
});

self.addEventListener('activate', (sundmus) => {
  sundmus.waitUntil((async () => {
    const vanad = (await caches.keys()).filter((nimi) => nimi.startsWith(EESLIIDE) && nimi !== PUHVER);
    await Promise.all(vanad.map((nimi) => caches.delete(nimi)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (sundmus) => {
  if (sundmus.request.method !== 'GET') return;
  const aadress = new URL(sundmus.request.url);
  aadress.search = '';
  const fail = aadress.href === self.registration.scope ? LEHT : aadress.href;
  if (!FAILID.has(fail)) return;
  sundmus.respondWith((async () => {
    const puhver = await caches.open(PUHVER);
    const vastus = await puhver.match(fail);
    return vastus ?? fetch(fail);
  })());
});
