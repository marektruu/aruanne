export const SISENDI_PIIR = 20 * 1024 * 1024;
export const JPEG_PIIR = 1024 * 1024;
const PIKSLITE_PIIR = 50_000_000;

async function avaPilt(fail) {
  const url = URL.createObjectURL(fail);
  try {
    const pilt = new Image();
    pilt.src = url;
    await pilt.decode();
    return pilt;
  } catch {
    throw new Error('Brauser ei saa seda pilti avada. Proovi JPEG- või PNG-faili.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function pakiFoto(fail) {
  if (!fail.size || fail.size > SISENDI_PIIR) {
    throw new Error('Vali kuni 20 MiB suurune pildifail.');
  }
  const pilt = await avaPilt(fail);
  const { naturalWidth: laius, naturalHeight: korgus } = pilt;
  if (!laius || !korgus || laius * korgus > PIKSLITE_PIIR) {
    throw new Error('Pildi mõõtmed ületavad lubatud piiri (50 megapikslit).');
  }
  const louend = document.createElement('canvas');
  try {
    const kontekst = louend.getContext('2d', { alpha: false });
    if (!kontekst) throw new Error('Brauseris ei saa pilti pakkida.');
    for (const [pikim, kvaliteet] of [[1600, 0.87], [1600, 0.72], [1200, 0.75], [800, 0.7]]) {
      const tegur = Math.min(1, pikim / Math.max(laius, korgus));
      louend.width = Math.max(1, Math.round(laius * tegur));
      louend.height = Math.max(1, Math.round(korgus * tegur));
      kontekst.fillStyle = '#fff';
      kontekst.fillRect(0, 0, louend.width, louend.height);
      kontekst.drawImage(pilt, 0, 0, louend.width, louend.height);
      const jpeg = await new Promise((valmis) => louend.toBlob(valmis, 'image/jpeg', kvaliteet));
      if (!jpeg || jpeg.type !== 'image/jpeg' || !jpeg.size) {
        throw new Error('JPEG-faili loomine ebaõnnestus.');
      }
      if (jpeg.size <= JPEG_PIIR) return await jpeg.arrayBuffer();
    }
    throw new Error('Pilti ei õnnestunud pakkida 1 MiB piirini.');
  } finally {
    louend.width = louend.height = 0;
  }
}
