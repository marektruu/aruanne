import { FOTOLIIGID, kustutaFoto, lisaFoto, loeFotod, sobivKuupaev } from './fotohoidla.mjs';

class Paevafotod extends HTMLElement {
  static observedAttributes = ['kuupaev'];

  #read = new Map();
  #teade;
  #laadimine = 0;
  #salvestab = false;

  constructor() {
    super();
    const juur = this.attachShadow({ mode: 'open' });
    const stiil = document.createElement('link');
    stiil.rel = 'stylesheet';
    stiil.href = new URL('./paevafotod.css', import.meta.url);
    this.#teade = document.createElement('p');
    this.#teade.setAttribute('role', 'status');
    juur.append(stiil, this.#teade);

    for (const [liik, nimetus] of Object.entries(FOTOLIIGID)) {
      const ryhm = document.createElement('fieldset');
      ryhm.disabled = true;
      ryhm.innerHTML = `
        <legend></legend>
        <img hidden>
        <p class="olek">Fotot pole.</p>
        <div class="nupud">
          <button type="button" class="kaamera">Pildista</button>
          <button type="button" class="fail">Vali fail</button>
          <button type="button" class="kustuta" hidden>Kustuta foto</button>
        </div>
        <input type="file" accept="image/*" capture="environment" hidden>
        <input type="file" accept="image/*" hidden>`;
      ryhm.querySelector('legend').textContent = nimetus;
      const pilt = ryhm.querySelector('img');
      pilt.alt = `${nimetus} · foto eelvaade`;
      const kaamera = ryhm.querySelector('.kaamera');
      const fail = ryhm.querySelector('.fail');
      const kustuta = ryhm.querySelector('.kustuta');
      const [kaameraSisend, failiSisend] = ryhm.querySelectorAll('input');
      this.#seoValik(kaamera, kaameraSisend, liik);
      this.#seoValik(fail, failiSisend, liik);
      kustuta.onclick = () => {
        const kuupaev = this.getAttribute('kuupaev');
        if (confirm(`Kas kustutada kuupäeva ${kuupaev} foto „${nimetus}“?`)) {
          void this.#muuda(kuupaev, () => kustutaFoto(kuupaev, liik), 'Foto kustutatud.');
        }
      };
      this.#read.set(liik, { ryhm, pilt, kaamera, fail, kustuta, olek: ryhm.querySelector('.olek') });
      juur.append(ryhm);
    }
  }

  connectedCallback() {
    void this.#uuenda();
  }

  attributeChangedCallback() {
    if (this.isConnected) void this.#uuenda();
  }

  disconnectedCallback() {
    this.#laadimine++;
    for (const rida of this.#read.values()) this.#kuvaFoto(rida);
  }

  #seoValik(nupp, sisend, liik) {
    let siht;
    nupp.onclick = () => {
      siht = this.getAttribute('kuupaev');
      sisend.click();
    };
    sisend.onchange = () => {
      const [fail] = sisend.files;
      sisend.value = '';
      const kuupaev = siht;
      siht = undefined;
      if (fail && kuupaev) {
        void this.#muuda(kuupaev, () => lisaFoto(kuupaev, liik, fail), 'Foto salvestatud.');
      }
    };
  }

  #kuvaFoto(rida, foto) {
    const { pilt, kaamera, fail, kustuta, olek } = rida;
    if (pilt.hasAttribute('src')) URL.revokeObjectURL(pilt.src);
    if (foto) pilt.src = URL.createObjectURL(new Blob([foto.puhver], { type: foto.tyyp }));
    else pilt.removeAttribute('src');
    pilt.hidden = kustuta.hidden = !foto;
    olek.hidden = Boolean(foto);
    kaamera.textContent = foto ? 'Pildista uuesti' : 'Pildista';
    fail.textContent = foto ? 'Asenda failist' : 'Vali fail';
  }

  async #uuenda(teade = '') {
    const laadimine = ++this.#laadimine;
    const kuupaev = this.getAttribute('kuupaev');
    for (const rida of this.#read.values()) {
      rida.ryhm.disabled = true;
      this.#kuvaFoto(rida);
      rida.olek.hidden = true;
    }
    this.#teade.textContent = teade;
    if (!sobivKuupaev(kuupaev)) {
      this.#teade.textContent = 'Fotode lisamiseks vali kuupäev.';
      return;
    }
    try {
      const fotod = await loeFotod(kuupaev);
      if (laadimine !== this.#laadimine) return;
      for (const [liik, rida] of this.#read) {
        this.#kuvaFoto(rida, fotod.find((foto) => foto.liik === liik));
        rida.ryhm.disabled = this.#salvestab;
      }
    } catch {
      if (laadimine === this.#laadimine) {
        this.#teade.textContent = [teade, 'Päeva fotosid ei saanud salvestusruumist lugeda.']
          .filter(Boolean).join(' ');
      }
    }
  }

  async #muuda(kuupaev, toiming, kinnitus) {
    if (this.#salvestab) return;
    this.#salvestab = true;
    for (const rida of this.#read.values()) rida.ryhm.disabled = true;
    this.#teade.textContent = `${kuupaev} · Töötlen fotot…`;
    let tulemus;
    try {
      await toiming();
      tulemus = kinnitus;
    } catch (viga) {
      tulemus = viga.name === 'QuotaExceededError'
        ? 'Fotode salvestusruum on täis.'
        : `Fototoiming ebaõnnestus. ${viga.message}`;
    } finally {
      this.#salvestab = false;
      if (this.isConnected) await this.#uuenda(`${kuupaev} · ${tulemus}`);
    }
  }
}

customElements.define('aruanne-paevafotod', Paevafotod);
