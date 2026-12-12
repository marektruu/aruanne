import { koostaEksport } from './eksport.mjs';

export function lisaEkspordivaade(koht, { loePaevad, loeFotod }) {
  koht.innerHTML = `
    <h2>Eksport</h2>
    <label>Failivorming
      <select>
        <option value="zip">ZIP</option>
        <option value="json">JSON</option>
      </select>
    </label>
    <button type="button" class="koosta">Koosta eksport</button>
    <button type="button" class="jaga" hidden>Jaga faili</button>
    <a hidden>Laadi alla</a>
    <p role="status"></p>`;

  const vorming = koht.querySelector('select');
  const koosta = koht.querySelector('.koosta');
  const jaga = koht.querySelector('.jaga');
  const laadi = koht.querySelector('a');
  const olek = koht.querySelector('[role=status]');
  let fail;
  let aadress;

  function tyhjenda() {
    fail = undefined;
    if (aadress) URL.revokeObjectURL(aadress);
    aadress = undefined;
    laadi.removeAttribute('href');
    laadi.hidden = true;
    jaga.hidden = true;
    olek.textContent = '';
  }

  vorming.addEventListener('change', tyhjenda);
  koosta.addEventListener('click', async () => {
    tyhjenda();
    koosta.disabled = vorming.disabled = true;
    olek.textContent = 'Koostan ekspordifaili…';
    try {
      const [paevad, fotod] = await Promise.all([loePaevad(), loeFotod()]);
      fail = await koostaEksport(paevad, fotod, vorming.value);
      aadress = URL.createObjectURL(fail);
      laadi.href = aadress;
      laadi.download = fail.name;
      laadi.hidden = false;
      olek.textContent = `Valmis: ${fail.name}`;
      jaga.hidden = !(navigator.share && navigator.canShare?.({ files: [fail] }));
    } catch (viga) {
      olek.textContent = `Eksport ebaõnnestus. ${viga.message}`;
    } finally {
      koosta.disabled = vorming.disabled = false;
    }
  });

  jaga.addEventListener('click', async () => {
    const jagatav = fail;
    jaga.disabled = true;
    try {
      await navigator.share({ files: [jagatav] });
    } catch (viga) {
      if (jagatav === fail && viga.name !== 'AbortError') {
        olek.textContent = 'Jagamine ebaõnnestus. Vali „Laadi alla“.';
      }
    } finally {
      jaga.disabled = false;
    }
  });
}
