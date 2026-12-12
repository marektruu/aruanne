export function sobivKuupaev(kuupaev) {
  if (typeof kuupaev !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(kuupaev)) return false;
  const aeg = new Date(kuupaev);
  return !kuupaev.startsWith('0000') && Number.isFinite(aeg.getTime())
    && aeg.toISOString().slice(0, 10) === kuupaev;
}

export function kohalikKuupaev(aeg = new Date(), nihe = 0) {
  const paev = new Date(aeg);
  paev.setDate(paev.getDate() + nihe);
  return [
    String(paev.getFullYear()).padStart(4, '0'),
    String(paev.getMonth() + 1).padStart(2, '0'),
    String(paev.getDate()).padStart(2, '0'),
  ].join('-');
}

export function nihutaKuud(kuu, nihe) {
  const aeg = new Date(`${kuu}-01`);
  aeg.setUTCMonth(aeg.getUTCMonth() + nihe);
  const paev = aeg.toISOString().split('T')[0];
  return sobivKuupaev(paev) ? paev.slice(0, 7) : null;
}
