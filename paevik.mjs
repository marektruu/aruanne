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
  return kirje.km ?? (kirje.loppkm === null ? null : Math.max(0, kirje.loppkm - kirje.algkm));
}

export function salvestaPaev(kirje, hoidla = localStorage) {
  hoidla.setItem(EESLIIDE + kirje.kuupaev, JSON.stringify(kirje));
}

export function loePaev(kuupaev, hoidla = localStorage) {
  return JSON.parse(hoidla.getItem(EESLIIDE + kuupaev));
}

export function loePaevad(kuu = '', hoidla = localStorage) {
  const paevad = [];
  for (let i = 0; i < hoidla.length; i++) {
    const voti = hoidla.key(i);
    if (!voti?.startsWith(EESLIIDE)) continue;
    const kuupaev = voti.slice(EESLIIDE.length);
    if (sobivKuupaev(kuupaev) && (!kuu || kuupaev.slice(0, 7) === kuu)) paevad.push(kuupaev);
  }
  return paevad.sort().map((kuupaev) => loePaev(kuupaev, hoidla)).filter(Boolean);
}
