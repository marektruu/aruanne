import { lisaEkspordivaade } from './ekspordivaade.mjs';
import { loeFotod } from './fotohoidla.mjs';
import { kohalikKuupaev, nihutaKuud, sobivKuupaev } from './kuupaev.mjs';
import './paevafotod.mjs';
import { koostaPaev, laebisoit, loePaev, loePaevad, salvestaPaev, TANKLAD } from './paevik.mjs';

const leia = (id) => document.getElementById(id);
const vorm = leia('paevavorm');
const kuupaev = leia('kuupaev');
const paevafotod = leia('paevafotod');
const lisainfo = leia('lisainfo');
const kuuVaade = leia('kuu');
const ekspordiVaade = leia('eksport');
const teade = leia('teade');
const kiirvalikud = document.querySelectorAll('[data-nihe]');
const arv = new Intl.NumberFormat('et', { maximumFractionDigits: 3 });
const sisendiArv = new Intl.NumberFormat('et', { useGrouping: false, maximumSignificantDigits: 21 });
const kuuVorming = new Intl.DateTimeFormat('et', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const paevaVorming = new Intl.DateTimeFormat('et', { dateStyle: 'medium', timeZone: 'UTC' });
let paev;
let kuu;
let muudetud = false;

function naitaTeadet(tekst, viga = false) {
  teade.textContent = tekst;
  teade.dataset.viga = viga;
}

function sulgeLisaplokid() {
  for (const plokk of [lisainfo, kuuVaade, ekspordiVaade]) plokk.open = false;
}

function avaPaev(valik) {
  kuupaev.value = paev ?? '';
  if (!sobivKuupaev(valik)) {
    naitaTeadet('Vali kehtiv kuupäev.', true);
    return false;
  }
  if (valik === paev) {
    sulgeLisaplokid();
    return true;
  }
  if (muudetud && !window.confirm('Kas loobud salvestamata muudatustest?')) return false;

  let kirje;
  try {
    kirje = loePaev(valik);
  } catch {
    naitaTeadet('Päeva andmeid ei saanud kohalikust salvestusruumist lugeda.', true);
    return false;
  }
  paev = valik;
  sulgeLisaplokid();
  kuupaev.value = paev;
  paevafotod.setAttribute('kuupaev', paev);
  vorm.reset();
  for (const nimi of ['algkm', 'loppkm', 'km', 'liitrid', 'tankla', 'jaak_l', 'markus']) {
    const vaartus = kirje?.[nimi];
    if (vaartus != null) vorm.elements.namedItem(nimi).value =
      typeof vaartus === 'number' ? sisendiArv.format(vaartus) : vaartus;
  }
  muudetud = false;
  for (const nupp of kiirvalikud) {
    nupp.setAttribute('aria-pressed', paev === kohalikKuupaev(new Date(), Number(nupp.dataset.nihe)));
  }
  naitaTeadet('');
  naitaKuud(paev.slice(0, 7));
  return true;
}

function lisaKuuRida(kirje) {
  const rida = document.createElement('li');
  const nupp = document.createElement('button');
  nupp.type = 'button';
  nupp.className = 'paevanupp';
  nupp.textContent = paevaVorming.format(new Date(kirje.kuupaev));
  nupp.addEventListener('click', () => {
    if (avaPaev(kirje.kuupaev)) kuupaev.focus();
  });
  rida.append(nupp);

  const km = laebisoit(kirje);
  const andmed = [];
  if (km !== null) andmed.push(`${arv.format(km)} km`);
  if (kirje.algkm !== null) andmed.push(`algus ${arv.format(kirje.algkm)} km`);
  if (kirje.loppkm !== null) andmed.push(`lõpp ${arv.format(kirje.loppkm)} km`);
  if (kirje.liitrid !== null) {
    const tankla = kirje.tankla ? ` (${TANKLAD[kirje.tankla]})` : '';
    andmed.push(`tangitud ${arv.format(kirje.liitrid)} l${tankla}`);
  }
  if (kirje.jaak_l !== null) andmed.push(`jääk ${arv.format(kirje.jaak_l)} l`);
  if (andmed.length) {
    const naidud = document.createElement('p');
    naidud.className = 'kandeandmed';
    naidud.textContent = andmed.join(' · ');
    rida.append(naidud);
  }
  if (kirje.markus) {
    const markus = document.createElement('p');
    markus.className = 'kandemarkus';
    markus.textContent = kirje.markus;
    rida.append(markus);
  }
  return rida;
}

function naitaKuud(valik) {
  if (!valik) return;
  kuu = valik;
  leia('kuunimi').textContent = kuuVorming.format(new Date(`${kuu}-01`));
  leia('eelmine-kuu').disabled = !nihutaKuud(kuu, -1);
  leia('jargmine-kuu').disabled = !nihutaKuud(kuu, 1);
  const summa = leia('kuusumma');
  const loend = leia('kuukanded');
  loend.replaceChildren();

  let kirjed;
  try {
    kirjed = loePaevad(kuu);
  } catch {
    summa.textContent = 'Kuu andmeid ei saanud kohalikust salvestusruumist lugeda.';
    return;
  }
  if (!kirjed.length) {
    summa.textContent = 'Sel kuul pole päevakirjeid.';
    return;
  }
  const km = kirjed.reduce((kokku, kirje) => kokku + (laebisoit(kirje) ?? 0), 0);
  const liitrid = kirjed.reduce((kokku, kirje) => kokku + (kirje.liitrid ?? 0), 0);
  summa.textContent = `Läbitud ${arv.format(km)} km · Tangitud ${arv.format(liitrid)} l`;
  loend.append(...kirjed.map(lisaKuuRida));
}

vorm.addEventListener('input', () => {
  muudetud = true;
  naitaTeadet('');
});
vorm.addEventListener('submit', (sundmus) => {
  sundmus.preventDefault();
  let kirje;
  try {
    kirje = koostaPaev(paev, Object.fromEntries(new FormData(vorm)));
  } catch (viga) {
    naitaTeadet(viga.message, true);
    return;
  }
  try {
    salvestaPaev(kirje);
  } catch {
    naitaTeadet('Salvestamine ebaõnnestus. Kontrolli brauseri vaba salvestusruumi ja proovi uuesti.', true);
    return;
  }
  muudetud = false;
  naitaTeadet('Päev salvestatud.');
  naitaKuud(paev.slice(0, 7));
});
kuupaev.addEventListener('change', () => avaPaev(kuupaev.value));
for (const nupp of kiirvalikud) {
  nupp.addEventListener('click', () => avaPaev(kohalikKuupaev(new Date(), Number(nupp.dataset.nihe))));
}
document.querySelector('nav a[href="#paev"]').addEventListener('click', sulgeLisaplokid);
for (const vaade of [kuuVaade, ekspordiVaade]) {
  document.querySelector(`nav a[href="#${vaade.id}"]`).addEventListener('click', () => {
    vaade.open = true;
  });
}
leia('eelmine-kuu').addEventListener('click', () => naitaKuud(nihutaKuud(kuu, -1)));
leia('jargmine-kuu').addEventListener('click', () => naitaKuud(nihutaKuud(kuu, 1)));

for (const [kood, nimi] of Object.entries(TANKLAD)) {
  vorm.elements.namedItem('tankla').add(new Option(nimi, kood, kood === 'A'));
}
if (avaPaev(kohalikKuupaev())) {
  leia('paevavalik').disabled = false;
  leia('sisestus').disabled = false;
}
lisaEkspordivaade(leia('ekspordi-sisu'), { loePaevad, loeFotod });

const vorguta = leia('vorguta');
function naitaPuhvriOlekut() {
  vorguta.textContent = navigator.serviceWorker.controller
    ? 'Võrguta kasutamiseks valmis.'
    : 'Võrguta puhvri ettevalmistamine…';
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', naitaPuhvriOlekut);
  naitaPuhvriOlekut();
  navigator.serviceWorker.register('./sw.js').then((registreering) => {
    const paigaldaja = registreering.installing;
    paigaldaja?.addEventListener('statechange', () => {
      if (paigaldaja.state === 'redundant' && !navigator.serviceWorker.controller) {
        vorguta.textContent = 'Võrguta puhvri loomine ebaõnnestus. Laadi leht uuesti.';
      }
    });
  }).catch(() => {
    vorguta.textContent = 'Võrguta puhvri loomine ebaõnnestus. Laadi leht uuesti.';
  });
} else {
  vorguta.textContent = 'Võrguta puhver vajab HTTPS-i või kohalikku prooviserverit.';
}
