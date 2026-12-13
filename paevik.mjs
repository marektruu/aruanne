import { sobivKuupaev } from './kuupaev.mjs';

const EESLIIDE = 'aruanne-sp:v1:';
const TAPSUS = 1e-8;

export const TANKLAD = Object.freeze({ A: 'Alexela', O: 'Olerex', CK: 'Circle K', M: 'Muu või teadmata' });

function arv(sisend, silt) {
  const tekst = sisend?.trim() ?? '';
  if (!tekst) return null;
  const tulemus = Number(tekst.replace(',', '.'));
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(tekst) || !Number.isFinite(tulemus)) {
    throw new Error(`${silt} peab olema mittenegatiivne arv.`);
  }
  return tulemus;
}

export function koostaPaev(kuupaev, sisend) {
  if (!sobivKuupaev(kuupaev)) throw new Error('Vali kehtiv kuupäev.');
  const algkm = arv(sisend.algkm, 'Alg-km');
  const loppkm = arv(sisend.loppkm, 'Lõpp-km');
  const km = arv(sisend.km, 'Läbisõit');
  const liitrid = arv(sisend.liitrid, 'Tangitud kogus');
  const jaak_l = arv(sisend.jaak_l, 'Kütusejääk');
  const markus = sisend.markus?.trim() ?? '';
  const tankla = liitrid ? (sisend.tankla || 'A') : null;
  if (tankla !== null && !Object.hasOwn(TANKLAD, tankla)) throw new Error('Vali tankla.');
  if (loppkm !== null) {
    if (algkm === null) throw new Error('Lõpp-km jaoks sisesta ka alg-km.');
    if (loppkm < algkm - TAPSUS) throw new Error('Lõpp-km peab olema vähemalt alg-km suurune.');
    if (km !== null && Math.abs(loppkm - algkm - km) > TAPSUS) {
      throw new Error('Lõpp-km ja läbisõit ei klapi.');
    }
  }
  if ([algkm, loppkm, km, liitrid, jaak_l].every((nait) => nait === null) && !markus) {
    throw new Error('Sisesta vähemalt üks näit või märkus.');
  }
  return { kuupaev, algkm, loppkm, km, liitrid, tankla, jaak_l, markus };
}

export function laebisoit(kirje) {
  return kirje.km ?? (kirje.loppkm == null || kirje.algkm == null
    ? null : Math.max(0, kirje.loppkm - kirje.algkm));
}

let uhendus;

function avaHoidla() {
  uhendus ??= new Promise((valmis, nurjus) => {
    const paring = indexedDB.open('aruanne-mobiil-paevik', 2);
    paring.onupgradeneeded = ({ oldVersion }) => {
      const db = paring.result;
      if (oldVersion < 1) {
        const paevad = db.createObjectStore('paevad', { keyPath: 'kuupaev' });
        for (const kirje of loeVanadPaevad(localStorage)) paevad.put(kirje);
      }
      if (oldVersion < 2) db.createObjectStore('tooaeg', { keyPath: 'kuupaev' });
    };
    paring.onsuccess = () => {
      const db = paring.result;
      db.onversionchange = () => { db.close(); uhendus = undefined; };
      db.onclose = () => { uhendus = undefined; };
      valmis(db);
    };
    paring.onerror = () => nurjus(paring.error);
  }).catch((viga) => {
    uhendus = undefined;
    throw viga;
  });
  return uhendus;
}

export function loeVanadPaevad(hoidla) {
  const paevad = [];
  for (let i = 0; i < hoidla.length; i++) {
    const voti = hoidla.key(i);
    if (!voti?.startsWith(EESLIIDE)) continue;
    const kuupaev = voti.slice(EESLIIDE.length);
    if (sobivKuupaev(kuupaev)) {
      const kirje = JSON.parse(hoidla.getItem(voti));
      if (kirje?.kuupaev === kuupaev) paevad.push(kirje);
    }
  }
  return paevad;
}

async function tehing(hoidlad, viis, toiming) {
  const db = await avaHoidla();
  return new Promise((valmis, nurjus) => {
    const tx = db.transaction(hoidlad, viis);
    tx.oncomplete = () => valmis(tulemus());
    tx.onabort = () => nurjus(tx.error ?? new Error('Päeviku salvestustoiming katkes.'));
    const tulemus = toiming(tx);
  });
}

export function salvestaPaev(kirje, hoidla) {
  if (hoidla) return hoidla.put(kirje);
  return tehing(['paevad'], 'readwrite', (tx) => {
    const paevad = tx.objectStore('paevad');
    const paring = paevad.get(kirje.kuupaev);
    paring.onsuccess = () => paevad.put({ ...paring.result, ...kirje });
    return () => undefined;
  });
}

export function loePaev(kuupaev) {
  return tehing(['paevad', 'tooaeg'], 'readonly', (tx) => {
    const paev = tx.objectStore('paevad').get(kuupaev);
    const tooaeg = tx.objectStore('tooaeg').get(kuupaev);
    return () => ({ ...paev.result, tooaeg: tooaeg.result?.read ?? [] });
  });
}

export function loePaevad(kuu = '') {
  return tehing(['paevad'], 'readonly', (tx) => {
    const vahemik = kuu ? IDBKeyRange.bound(`${kuu}-01`, `${kuu}-31`) : undefined;
    const paring = tx.objectStore('paevad').getAll(vahemik);
    return () => paring.result;
  });
}

export function impordiOtsus(vanaPaev, vanaTooaeg, kirjutaYle) {
  const olemas = vanaPaev !== undefined || vanaTooaeg !== undefined;
  return { olemas, asenda: !olemas || kirjutaYle };
}

export function impordiPaevad(paevad, { salvesta = false, kirjutaYle = false } = {}) {
  return tehing(['paevad', 'tooaeg'], salvesta ? 'readwrite' : 'readonly', (tx) => {
    const paevahoidla = tx.objectStore('paevad');
    const tooajahoidla = tx.objectStore('tooaeg');
    let konflikte = 0;
    let salvestatud = 0;
    for (const { kuupaev, arvuti, tooaeg } of paevad) {
      const vanaPaev = paevahoidla.getKey(kuupaev);
      const vanaTooaeg = tooajahoidla.getKey(kuupaev);
      vanaTooaeg.onsuccess = () => {
        const { olemas, asenda } = impordiOtsus(vanaPaev.result, vanaTooaeg.result, kirjutaYle);
        if (olemas) konflikte++;
        if (!salvesta || !asenda) return;
        salvestaPaev({ kuupaev, arvuti }, paevahoidla);
        if (tooaeg.length) tooajahoidla.put({ kuupaev, read: tooaeg });
        else tooajahoidla.delete(kuupaev);
        salvestatud++;
      };
    }
    return () => ({ olemas: konflikte, salvestatud });
  });
}
