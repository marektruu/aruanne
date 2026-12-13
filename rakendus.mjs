import { lisaImpordivaade } from './arvuti-import.mjs';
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
let paevaParing = 0;
let kuuParing = 0;

function naitaTeadet(tekst, viga = false) {
  teade.textContent = tekst;
  teade.dataset.viga = viga;
}

function sulgeLisaplokid() {
  for (const plokk of [lisainfo, kuuVaade, ekspordiVaade, leia('import')]) plokk.open = false;
}

async function avaPaev(valik, uuenda = false) {
  kuupaev.value = paev ?? '';
  if (!sobivKuupaev(valik)) {
    naitaTeadet('Vali kehtiv kuupäev.', true);
    return false;
  }
  if (valik === paev && !uuenda) {
    sulgeLisaplokid();
    return true;
  }
  if (!uuenda && muudetud && !window.confirm('Kas loobud salvestamata muudatustest?')) return false;

  const paring = ++paevaParing;
  leia('sisestus').disabled = true;
  let kirje;
  try {
    kirje = await loePaev(valik);
  } catch {
    if (paring === paevaParing) {
      leia('sisestus').disabled = !paev;
      naitaTeadet('Päeva andmeid ei saanud kohalikust salvestusruumist lugeda.', true);
    }
    return false;
  }
  if (paring !== paevaParing) return false;
  const sailitaVorm = uuenda && valik === paev && muudetud;
  paev = valik;
  sulgeLisaplokid();
  kuupaev.value = paev;
  paevafotod.setAttribute('kuupaev', paev);
  if (!sailitaVorm) {
    vorm.reset();
    for (const nimi of ['algkm', 'loppkm', 'km', 'liitrid', 'tankla', 'jaak_l', 'markus']) {
      const vaartus = kirje[nimi];
      if (vaartus != null) vorm.elements.namedItem(nimi).value =
        typeof vaartus === 'number' ? sisendiArv.format(vaartus) : vaartus;
    }
    muudetud = false;
  }
  leia('sisestus').disabled = false;
  naitaLisainfo(kirje);
  for (const nupp of kiirvalikud) {
    nupp.setAttribute('aria-pressed', paev === kohalikKuupaev(new Date(), Number(nupp.dataset.nihe)));
  }
  naitaTeadet('');
  if (!uuenda) naitaKuud(paev.slice(0, 7));
  return true;
}

function tekstirida(tekst) {
  const rida = document.createElement('li');
  rida.textContent = tekst;
  return rida;
}

function arvutiSoiduTekst(kanne, naitaKuuAlgust = false) {
  const osad = [kanne.nimi ? `${kanne.nimi} (${kanne.soiduk})` : kanne.soiduk];
  if (kanne.algkm != null) osad.push(`algus ${arv.format(kanne.algkm)} km`);
  if (kanne.loppkm != null) osad.push(`lõpp ${arv.format(kanne.loppkm)} km`);
  if (kanne.km != null) osad.push(`läbisõit ${arv.format(kanne.km)} km`);
  for (const { liitrid, tankla } of kanne.tankimised) {
    osad.push(`tangitud ${arv.format(liitrid)} l${tankla ? ` (${tankla})` : ''}`);
  }
  if (kanne.jaak_l != null) osad.push(`jääk ${arv.format(kanne.jaak_l)} l`);
  if (naitaKuuAlgust && kanne.kuuAlgkm != null) osad.push(`kuu algnäit ${arv.format(kanne.kuuAlgkm)} km`);
  if (naitaKuuAlgust && kanne.kuuAlgjaak != null) osad.push(`kuu algjääk ${arv.format(kanne.kuuAlgjaak)} l`);
  if (kanne.markus) osad.push(kanne.markus);
  return osad.join(' · ');
}

function naitaLisainfo(kirje) {
  const soidud = leia('arvuti-soidud');
  soidud.hidden = !kirje.arvuti?.length;
  soidud.querySelector('ul').replaceChildren(
    ...(kirje.arvuti ?? []).map((kanne) => tekstirida(arvutiSoiduTekst(kanne, true))),
  );
  const tooaeg = leia('tooaeg');
  tooaeg.hidden = !kirje.tooaeg.length;
  tooaeg.open = false;
  tooaeg.querySelector('ul').replaceChildren(...kirje.tooaeg.map(({ tunnid, projekt, kirjeldus, markus }) =>
    tekstirida([tunnid == null ? '' : `${arv.format(tunnid)} h`, projekt, kirjeldus, markus]
      .filter(Boolean).join(' · '))));
}

function lisaKuuRida(kirje) {
  const rida = document.createElement('li');
  const nupp = document.createElement('button');
  nupp.type = 'button';
  nupp.className = 'paevanupp';
  nupp.textContent = paevaVorming.format(new Date(kirje.kuupaev));
  nupp.addEventListener('click', async () => {
    if (await avaPaev(kirje.kuupaev)) kuupaev.focus();
  });
  rida.append(nupp);

  const km = laebisoit(kirje);
  const andmed = [];
  if (km !== null) andmed.push(`${arv.format(km)} km`);
  if (kirje.algkm != null) andmed.push(`algus ${arv.format(kirje.algkm)} km`);
  if (kirje.loppkm != null) andmed.push(`lõpp ${arv.format(kirje.loppkm)} km`);
  if (kirje.liitrid != null) {
    const tankla = kirje.tankla ? ` (${TANKLAD[kirje.tankla]})` : '';
    andmed.push(`tangitud ${arv.format(kirje.liitrid)} l${tankla}`);
  }
  if (kirje.jaak_l != null) andmed.push(`jääk ${arv.format(kirje.jaak_l)} l`);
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
  for (const kanne of kirje.arvuti ?? []) {
    const naidud = document.createElement('p');
    naidud.className = 'kandeandmed kandemarkus';
    naidud.textContent = arvutiSoiduTekst(kanne);
    rida.append(naidud);
  }
  return rida;
}

async function naitaKuud(valik) {
  if (!valik) return;
  const paring = ++kuuParing;
  kuu = valik;
  leia('kuunimi').textContent = kuuVorming.format(new Date(`${kuu}-01`));
  leia('eelmine-kuu').disabled = !nihutaKuud(kuu, -1);
  leia('jargmine-kuu').disabled = !nihutaKuud(kuu, 1);
  const summa = leia('kuusumma');
  const loend = leia('kuukanded');
  loend.replaceChildren();
  summa.textContent = '';

  let kirjed;
  try {
    kirjed = await loePaevad(kuu);
  } catch {
    if (paring === kuuParing) summa.textContent = 'Kuu andmeid ei saanud kohalikust salvestusruumist lugeda.';
    return;
  }
  if (paring !== kuuParing) return;
  if (!kirjed.length) {
    summa.textContent = 'Sel kuul pole päevakirjeid.';
    return;
  }
  const soidud = kirjed.flatMap((kirje) => Object.hasOwn(kirje, 'km') ? [kirje] : kirje.arvuti ?? []);
  const km = soidud.reduce((kokku, kirje) => kokku + (kirje.tankimised ? kirje.km ?? 0 : laebisoit(kirje) ?? 0), 0);
  const liitrid = soidud.reduce((kokku, kirje) => kokku + (kirje.tankimised
    ? kirje.tankimised.reduce((summa, kanne) => summa + kanne.liitrid, 0) : kirje.liitrid ?? 0), 0);
  summa.textContent = `Läbitud ${arv.format(km)} km · Tangitud ${arv.format(liitrid)} l`;
  loend.append(...kirjed.map(lisaKuuRida));
}

vorm.addEventListener('input', () => {
  muudetud = true;
  naitaTeadet('');
});
vorm.addEventListener('submit', async (sundmus) => {
  sundmus.preventDefault();
  let kirje;
  try {
    kirje = koostaPaev(paev, Object.fromEntries(new FormData(vorm)));
  } catch (viga) {
    naitaTeadet(viga.message, true);
    return;
  }
  const salvestuspaev = paev;
  const paring = paevaParing;
  leia('sisestus').disabled = true;
  try {
    await salvestaPaev(kirje);
  } catch {
    if (paring === paevaParing) {
      naitaTeadet('Salvestamine ebaõnnestus. Kontrolli brauseri vaba salvestusruumi ja proovi uuesti.', true);
    }
    return;
  } finally {
    if (paring === paevaParing) leia('sisestus').disabled = false;
  }
  if (paring === paevaParing) {
    muudetud = false;
    naitaTeadet('Päev salvestatud.');
  }
  if (kuu === salvestuspaev.slice(0, 7)) naitaKuud(kuu);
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
avaPaev(kohalikKuupaev()).then((avatud) => {
  if (avatud) leia('paevavalik').disabled = false;
});
lisaEkspordivaade(leia('ekspordi-sisu'), {
  loePaevad: async () => (await loePaevad())
    .filter((kirje) => Object.hasOwn(kirje, 'km')).map(({ arvuti, ...kirje }) => kirje),
  loeFotod,
});
lisaImpordivaade(leia('import'), (imporditudKuu) => {
  if (paev?.startsWith(imporditudKuu)) avaPaev(paev, true);
  naitaKuud(imporditudKuu);
});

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
