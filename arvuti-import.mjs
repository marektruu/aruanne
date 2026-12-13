import { sobivKuupaev } from './kuupaev.mjs';
import { impordiPaevad } from './paevik.mjs';

const objekt = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const tekst = (v) => v == null || typeof v === 'string';
const arv = (v) => v == null || Number.isFinite(v);

function kontrolliSisu(sisu) {
  const vigane = () => { throw new Error('Faili kuuandmed on vigased.'); };
  if (!objekt(sisu) || typeof sisu.kuu !== 'string' || !sobivKuupaev(`${sisu.kuu}-01`)
      || ![sisu.soidukid, sisu.paevad, sisu.tooaeg].every(Array.isArray)) vigane();
  const soidukid = new Map();
  for (const soiduk of sisu.soidukid) {
    if (!objekt(soiduk) || typeof soiduk.tunnus !== 'string' || !soiduk.tunnus
        || soidukid.has(soiduk.tunnus) || !tekst(soiduk.nimi)
        || !arv(soiduk.algkm) || !arv(soiduk.algjaak_l)) vigane();
    soidukid.set(soiduk.tunnus, soiduk);
  }
  const paevad = new Map();
  function paev(kirje) {
    if (!objekt(kirje) || !sobivKuupaev(kirje.kuupaev)
        || kirje.kuupaev.slice(0, 7) !== sisu.kuu) vigane();
    return paevad.get(kirje.kuupaev) ?? { kuupaev: kirje.kuupaev, arvuti: [], tooaeg: [] };
  }
  const nahtud = new Set();
  for (const kirje of sisu.paevad) {
    const rida = paev(kirje);
    const { soiduk, algkm, loppkm, km, jaak_l, markus, tankimised } = kirje;
    const andmed = soidukid.get(soiduk);
    const voti = JSON.stringify([rida.kuupaev, soiduk]);
    if (!andmed || nahtud.has(voti) || ![algkm, loppkm, km, jaak_l].every(arv)
        || !tekst(markus) || !Array.isArray(tankimised) || !tankimised.every((kanne) =>
          objekt(kanne) && Number.isFinite(kanne.liitrid) && kanne.liitrid >= 0
          && tekst(kanne.tankla))) vigane();
    nahtud.add(voti);
    if ([algkm, loppkm, km, jaak_l, markus].every((v) => v == null) && !tankimised.length) continue;
    rida.arvuti.push({ soiduk, nimi: andmed.nimi, algkm, loppkm, km, jaak_l, markus, tankimised,
      kuuAlgkm: andmed.algkm, kuuAlgjaak: andmed.algjaak_l });
    paevad.set(rida.kuupaev, rida);
  }
  for (const kirje of sisu.tooaeg) {
    const rida = paev(kirje);
    const { tunnid, projekt, kirjeldus, markus } = kirje;
    if (!arv(tunnid) || ![projekt, kirjeldus, markus].every(tekst)) vigane();
    rida.tooaeg.push({ tunnid, projekt, kirjeldus, markus });
    paevad.set(rida.kuupaev, rida);
  }
  return { kuu: sisu.kuu, paevad: [...paevad.values()] };
}

function loeJson(tekst) {
  try {
    return JSON.parse(tekst);
  } catch {
    throw new Error('Fail ei sisalda kehtivat JSON-i.');
  }
}

export async function loeArvutiEksport(tekst, subtle = globalThis.crypto?.subtle) {
  const ymbris = loeJson(tekst);
  if (!objekt(ymbris) || ymbris.vorming !== 'aruanne-arvuti-kuu') {
    throw new Error('Vali arvutis käsuga „ekspordi-telefoni“ loodud fail.');
  }
  if (ymbris.versioon !== 1) throw new Error('Arvutiekspordi versioon ei ole toetatud.');
  if (typeof ymbris.sisu !== 'string' || typeof ymbris.kontrollsumma !== 'string'
      || !/^[0-9a-f]{64}$/.test(ymbris.kontrollsumma)) throw new Error('Faili ümbris on vigane.');
  if (!subtle?.digest) {
    throw new Error('SHA-256 kontroll vajab brauseri SubtleCrypto tuge ja turvalist HTTPS-aadressi.');
  }
  const baidid = new TextEncoder().encode(ymbris.sisu);
  const rasi = new Uint8Array(await subtle.digest('SHA-256', baidid));
  const kontrollsumma = Array.from(rasi, (bait) => bait.toString(16).padStart(2, '0')).join('');
  if (kontrollsumma !== ymbris.kontrollsumma) throw new Error('Faili SHA-256 kontrollsumma ei klapi.');
  return kontrolliSisu(loeJson(ymbris.sisu));
}

export function lisaImpordivaade(koht, uuendaVaadet) {
  const vorm = koht.querySelector('form');
  const failivalik = vorm.elements.fail;
  const valikud = kohta('impordi-valikud');
  const kokkuvote = kohta('impordi-kokkuvote');
  const olek = kohta('impordi-olek');
  let andmed;
  let failiversioon = 0;

  function kohta(id) {
    return koht.querySelector(`#${id}`);
  }

  failivalik.addEventListener('change', async () => {
    const versioon = ++failiversioon;
    andmed = undefined;
    valikud.hidden = true;
    kokkuvote.textContent = '';
    const fail = failivalik.files[0];
    olek.textContent = fail ? 'Kontrollin faili…' : '';
    if (!fail) return;
    try {
      const sisu = await loeArvutiEksport(await fail.text());
      const { olemas } = await impordiPaevad(sisu.paevad);
      if (versioon !== failiversioon) return;
      andmed = sisu;
      vorm.elements.konflikt.value = 'sailita';
      kokkuvote.textContent = `${sisu.kuu} · Imporditavaid päevi ${sisu.paevad.length} · Telefonis juba olemas ${olemas}`;
      valikud.hidden = !sisu.paevad.length;
      olek.textContent = sisu.paevad.length ? '' : 'Failis pole salvestatavaid päevi.';
    } catch (viga) {
      if (versioon === failiversioon) olek.textContent = `Import ebaõnnestus. ${viga.message}`;
    }
  });

  vorm.addEventListener('submit', async (sundmus) => {
    sundmus.preventDefault();
    if (!andmed?.paevad.length || valikud.disabled) return;
    const { paevad, kuu } = andmed;
    const kirjutaYle = vorm.elements.konflikt.value === 'asenda';
    failivalik.disabled = valikud.disabled = true;
    try {
      const { salvestatud } = await impordiPaevad(paevad, { salvesta: true, kirjutaYle });
      olek.textContent = `Salvestatud päevi ${salvestatud} · Vahele jäetud ${paevad.length - salvestatud}`;
      vorm.reset();
      andmed = undefined;
      valikud.hidden = true;
      kokkuvote.textContent = '';
      uuendaVaadet(kuu);
    } catch (viga) {
      olek.textContent = `Import ebaõnnestus. ${viga.message}`;
    } finally {
      failivalik.disabled = valikud.disabled = false;
    }
  });
}
