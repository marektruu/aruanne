import { pakiFoto } from './fotode-pakkimine.mjs';
import { sobivKuupaev } from './kuupaev.mjs';

export { sobivKuupaev };

export const FOTOLIIGID = Object.freeze({
  spidomeeter: 'Spidomeeter',
  tankimine: 'Tankimine',
});

let uhendus;

function avaHoidla() {
  uhendus ??= new Promise((valmis, nurjus) => {
    const paring = indexedDB.open('aruanne-mobiil-fotod', 1);
    paring.onupgradeneeded = () => {
      const hoidla = paring.result.createObjectStore('fotod', { keyPath: ['kuupaev', 'liik'] });
      hoidla.createIndex('kuupaev', 'kuupaev');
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

async function tehing(viis, toiming) {
  const db = await avaHoidla();
  return new Promise((valmis, nurjus) => {
    const tehing = db.transaction('fotod', viis);
    const paring = toiming(tehing.objectStore('fotod'));
    tehing.oncomplete = () => valmis(paring.result);
    tehing.onabort = () => nurjus(tehing.error ?? new Error('Fotode salvestusruumi toiming katkes.'));
  });
}

function kontrolliSihti(kuupaev, liik) {
  if (!sobivKuupaev(kuupaev)) throw new Error('Vali sobiv kuupäev.');
  if (!Object.hasOwn(FOTOLIIGID, liik)) throw new Error('Vali sobiv fotoliik.');
}

export async function lisaFoto(kuupaev, liik, fail) {
  kontrolliSihti(kuupaev, liik);
  const puhver = await pakiFoto(fail);
  await tehing('readwrite', (hoidla) => hoidla.put({ kuupaev, liik, tyyp: 'image/jpeg', puhver }));
}

export async function kustutaFoto(kuupaev, liik) {
  kontrolliSihti(kuupaev, liik);
  await tehing('readwrite', (hoidla) => hoidla.delete([kuupaev, liik]));
}

export async function loeFotod(kuupaev) {
  if (kuupaev === undefined) return tehing('readonly', (hoidla) => hoidla.getAll());
  if (!sobivKuupaev(kuupaev)) throw new Error('Vali sobiv kuupäev.');
  return tehing('readonly', (hoidla) => hoidla.index('kuupaev').getAll(kuupaev));
}
