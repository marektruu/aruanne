import { looZip } from './zip.mjs';

const kodeerija = new TextEncoder();
const VERSIOON = 1;

async function sha256(baidid) {
  const ryasi = await crypto.subtle.digest('SHA-256', baidid);
  return Array.from(new Uint8Array(ryasi), bait => bait.toString(16).padStart(2, '0')).join('');
}

function base64(baidid) {
  const osad = [];
  for (let algus = 0; algus < baidid.length; algus += 16384) {
    osad.push(String.fromCharCode(...baidid.subarray(algus, algus + 16384)));
  }
  return btoa(osad.join(''));
}

export async function koostaEksport(paevad, fotod, vorming, aeg = new Date()) {
  if (vorming !== 'zip' && vorming !== 'json') throw new Error('Tundmatu ekspordivorming.');
  if (!Array.isArray(paevad) || !Array.isArray(fotod)) throw new Error('Ekspordi andmed puuduvad.');
  if (!paevad.length && !fotod.length) throw new Error('Eksporditavaid päevi ega fotosid ei ole.');

  const fotoandmed = [];
  const failid = [];
  for (const { kuupaev, liik, tyyp, puhver } of fotod) {
    if (tyyp !== 'image/jpeg' || !(puhver instanceof ArrayBuffer) || !puhver.byteLength) {
      throw new Error('Eksporditav foto peab olema JPEG-fail.');
    }
    const andmed = new Uint8Array(puhver);
    const fail = `fotod/${fotoandmed.length + 1}.jpg`;
    const foto = { kuupaev, liik, tyyp, fail, sha256: await sha256(andmed) };
    if (vorming === 'json') foto.base64 = base64(andmed);
    else failid.push({ nimi: fail, andmed, aeg });
    fotoandmed.push(foto);
  }

  const loodud = aeg.toISOString();
  const sisu = JSON.stringify({ loodud, paevad, fotod: fotoandmed });
  const manifest = JSON.stringify({
    vorming: 'aruanne-sp-mobiil',
    versioon: VERSIOON,
    kontrollsumma: await sha256(kodeerija.encode(sisu)),
    sisu,
  });
  const nimi = `aruanne-sp-${loodud.slice(0, 19).replaceAll(':', '-')}.${vorming}`;

  if (vorming === 'json') return new File([manifest], nimi, { type: 'application/json' });
  failid.unshift({ nimi: 'eksport.json', andmed: kodeerija.encode(manifest), aeg });
  return new File(looZip(failid), nimi, { type: 'application/zip' });
}
