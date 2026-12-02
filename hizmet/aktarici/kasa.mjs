// KCD aktarıcı: the vault and the keys. Where the office approval and the model keys are kept (a file on a developer's
// computer, a secret in Secret Manager on the host), the small JSON helpers they use and the one-writer-at-a-time lock.
// Moved out of aktarici.mjs unchanged (17-S-01).
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { SAGLAYICILAR, saglayiciTani } from "./modelAdaptor.mjs";

const kucuk = (s) => String(s ?? "").trim().toLowerCase();

export function jsonOku(yol) {
  try {
    return JSON.parse(readFileSync(yol, "utf8"));
  } catch {
    return null;
  }
}

export function jsonYaz(yol, deger) {
  mkdirSync(dirname(yol), { recursive: true });
  // private from the first byte (audit R-10): created with mode 0600, never readable by others for a moment
  writeFileSync(yol, JSON.stringify(deger, null, 1), { mode: 0o600 });
  chmodSync(yol, 0o600);
}

/**
 * Where the office approval is kept. On a developer's computer: a file. On Google Cloud Run the disk is wiped at every
 * restart, so it is a secret in Secret Manager, read and written with the service's own identity (no key file anywhere).
 */
/** The secret store could not be read or written: nothing was changed. */
/** The name Secret Manager gives a new version: projects/<project>/secrets/<secret>/versions/<number>. */
const ADLI_SURUM = /^projects\/[^/]+\/secrets\/[^/]+\/versions\/\d+$/;
const kasaHatasi = () => Object.assign(new Error("anahtar_kasasi"), { kod: "anahtar_kasasi" });

/** One secret in Google's Secret Manager, read and written with the service's own identity. The newest version is the value. */
function gizliKasa(gizliAd, getir) {
  let bellek; // undefined = not read yet
  const META = "http://metadata.google.internal/computeMetadata/v1";
  const meta = async (yol) => (await getir(`${META}/${yol}`, { headers: { "metadata-flavor": "Google" } })).text();
  const cagir = async (yol, init = {}) => {
    const t = JSON.parse(await meta("instance/service-accounts/default/token")).access_token;
    const proje = await meta("project/project-id");
    return getir(`https://secretmanager.googleapis.com/v1/projects/${proje}/secrets/${gizliAd}${yol}`, { ...init, headers: { authorization: `Bearer ${t}`, "content-type": "application/json" } });
  };
  return {
    async oku() {
      if (bellek !== undefined) return bellek;
      const y = await cagir("/versions/latest:access");
      if (y.status === 404) return (bellek = null);
      // unreachable now is not "empty": a caller that took it for empty would write over what is there (review finding 5)
      if (y.status !== 200) throw kasaHatasi();
      const g = await y.json();
      return (bellek = Buffer.from(g.payload?.data ?? "", "base64").toString("utf8") || null);
    },
    async yaz(deger) {
      const y = await cagir(":addVersion", { method: "POST", body: JSON.stringify({ payload: { data: Buffer.from(deger).toString("base64") } }) });
      if (y.status !== 200) throw kasaHatasi();
      const cevap = await y.json().catch(() => null);
      const yeni = typeof cevap?.name === "string" ? cevap.name : "";
      // only an answer that names the new version lets anything older be destroyed: an empty or odd name destroys NOTHING
      // (otherwise every version, the one just written included, would be taken for "older")
      if (!ADLI_SURUM.test(yeni)) {
        bellek = undefined; // what the vault now holds is not known: the next read asks it again
        console.error("anahtar kasası: yeni sürümün adı okunamadı, eski sürümlere dokunulmadı");
        throw kasaHatasi();
      }
      // an older version would still hold a key someone replaced or removed: destroy every version but the new one, all pages
      const yokEdilemeyen = [];
      let sayfa = "";
      for (let tur = 0; tur < 50; tur++) {
        const l = await cagir(`/versions?filter=state:ENABLED&pageSize=100${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
        if (l.status !== 200) {
          yokEdilemeyen.push("liste");
          break;
        }
        const g = await l.json();
        for (const v of g.versions ?? []) {
          if (!v.name || v.name === yeni) continue;
          const d = await cagir(`/versions/${v.name.split("/").pop()}:destroy`, { method: "POST", body: "{}" });
          if (d.status !== 200) yokEdilemeyen.push(v.name);
        }
        sayfa = g.nextPageToken ?? "";
        if (!sayfa) break;
      }
      // a failed destroy is never ignored: it is logged (no key is in the line) and handed back to the caller
      if (yokEdilemeyen.length) console.error(`anahtar kasası: ${yokEdilemeyen.length} eski sürüm yok edilemedi (${yokEdilemeyen.join(", ")})`);
      bellek = deger;
      return { yokEdilemeyen };
    },
  };
}

export function ofisDeposu({ jetonYolu, gizliAd, getir }) {
  if (!gizliAd) {
    return {
      oku: async () => jsonOku(jetonYolu)?.yenileme ?? null,
      yaz: async (yenileme) => jsonYaz(jetonYolu, { yenileme, alindi: new Date().toISOString() }),
    };
  }
  const kasa = gizliKasa(gizliAd, getir);
  // an approval that cannot be read now is shown as "not connected"; the next request reads again
  return { oku: () => kasa.oku().catch(() => null), yaz: (yenileme) => kasa.yaz(yenileme) };
}

/**
 * Model keys, one per person and one for the office ("ofis"). A key goes in once and never comes out to a browser: the
 * screens get only its last four characters and the day it was saved. On a developer's computer: a file; hosted: a secret.
 */
export function anahtarDeposu({ yol, gizliAd, getir }) {
  const kasa = gizliAd ? gizliKasa(gizliAd, getir) : { oku: async () => (existsSync(yol) ? readFileSync(yol, "utf8") : null), yaz: async (d) => (mkdirSync(dirname(yol), { recursive: true }), writeFileSync(yol, d, { mode: 0o600 }), chmodSync(yol, 0o600)) };
  // every change reads the whole store, changes it and writes it back: one at a time, or two people saving at once lose a key (audit R-10)
  const sirali = kilitKur();
  const tek = (is) => sirali("anahtarlar", is);
  /** The whole store, or a refusal: only a store that was really read (or really does not exist) may be changed. */
  const kesinOku = async () => {
    let h;
    try {
      h = JSON.parse((await kasa.oku()) ?? "{}");
    } catch {
      throw kasaHatasi();
    }
    if (!h || typeof h !== "object" || Array.isArray(h)) throw kasaHatasi();
    return h;
  };
  /** For looking up a key to use: an unreadable store simply has none to give. */
  const hepsi = () => kesinOku().catch(() => ({}));
  /**
   * Every owner ("ofis" or a person's e-mail) holds a list of keys. A record written before lists existed is one
   * key; it is read as a list of one. Each key: { id, ad, saglayici, anahtar, model, taban?, tarih }.
   */
  const listesi = (h, kim) => {
    const k = h[kucuk(kim)];
    if (!k) return [];
    const ham = Array.isArray(k.anahtarlar) ? k.anahtarlar : k.anahtar ? [k] : [];
    return ham.filter((x) => x && typeof x.anahtar === "string").map((x, i) => ({ ...x, id: typeof x.id === "string" && x.id ? x.id : `k${i + 1}`, ad: typeof x.ad === "string" ? x.ad : "" }));
  };
  const yaz = async (h, kim, liste) => {
    if (liste.length) h[kucuk(kim)] = { anahtarlar: liste };
    else delete h[kucuk(kim)];
    await kasa.yaz(JSON.stringify(h));
  };
  const ozeti = (k) => ({ id: k.id, ad: k.ad, saglayici: k.saglayici ?? saglayiciTani(String(k.anahtar)) ?? "anthropic", model: k.model ?? "", son4: String(k.anahtar).slice(-4), tarih: k.tarih, ...(SAGLAYICILAR[k.saglayici]?.listeYok || k.liste === false ? { denemeYok: true } : {}) });
  return {
    /** Refuses when the store cannot be read, so a screen never says "no keys" about a store it could not see. */
    denetle: async () => void (await kesinOku()),
    /** One whole key, for the relay's own use only: the one with this id, else the owner's first. Never sent to a browser. */
    async al(kim, id) {
      const l = listesi(await hepsi(), kim);
      return (id ? l.find((x) => x.id === id) : l[0]) ?? null;
    },
    /** Every whole key of one owner, for the relay's own use only (a role looks for the key of a provider). Never sent to a browser. */
    async tamListe(kim) {
      return listesi(await hepsi(), kim);
    },
    /**
     * "Anahtarı yenile" (19-S-01): the secret of the key with this id is swapped for a new one; the id, the name, the provider and the
     * model stay, so every role that names the provider keeps working. `{ ok: true }` or `{ kod }`.
     */
    yenile: (kim, id, yeniAnahtar) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      const hedef = l.find((x) => x.id === id);
      if (!hedef) return { kod: "anahtar_yok" };
      if (l.some((x) => x !== hedef && x.anahtar === yeniAnahtar)) return { kod: "anahtar_var" };
      await yaz(h, kim, l.map((x) => (x === hedef ? { ...x, anahtar: yeniAnahtar, tarih: new Date().toISOString().slice(0, 10) } : x)));
      return { ok: true };
    }),
    /** What a browser may know of the first key: never the key itself. */
    async ozet(kim) {
      const l = listesi(await hepsi(), kim);
      return l[0] ? ozeti(l[0]) : null;
    },
    async ozetler(kim) {
      return listesi(await hepsi(), kim).map(ozeti);
    },
    /** Adds a key beside the others. Refuses the same key twice and more than `ANAHTAR_AZAMI` for one owner. */
    ekle: (kim, kayit) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      if (l.some((x) => x.anahtar === kayit.anahtar)) return { kod: "anahtar_var" };
      if (l.length >= ANAHTAR_AZAMI) return { kod: "anahtar_cok" };
      const id = randomBytes(4).toString("hex");
      await yaz(h, kim, [...l, { ...kayit, id }]);
      return { id };
    }),
    /** Replaces everything the owner has with this one key (the single-key behaviour older callers rely on). */
    koy: (kim, kayit) => tek(async () => {
      const h = await kesinOku();
      await yaz(h, kim, [{ ...kayit, id: typeof kayit.id === "string" && kayit.id ? kayit.id : randomBytes(4).toString("hex") }]);
    }),
    modelSec: (kim, model, id) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      const hedef = id ? l.find((x) => x.id === id) : l[0];
      if (!hedef) return false;
      await yaz(h, kim, l.map((x) => (x === hedef ? { ...x, model } : x)));
      return true;
    }),
    /** Removes one key by id; without an id, every key of the owner. */
    sil: (kim, id) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      if (!l.length) return false;
      const kalan = id ? l.filter((x) => x.id !== id) : [];
      if (kalan.length === l.length) return false;
      await yaz(h, kim, kalan);
      return true;
    }),
  };
}

/** How many keys one owner may hold. */
export const ANAHTAR_AZAMI = 8;
// ---------- write lock (PLAN 4a.3) ----------
// Cloud Run runs ONE instance of the relay (max instances = 1), so a lock in this process is enough. A second instance
// would need a lock kept in Firestore instead; until then the instance count must stay at one.

/** One writer at a time per key: the next call starts when the one before has ended, however it ended. */
export function kilitKur() {
  const son = new Map();
  return async function kilitli(anahtar, is) {
    const onceki = son.get(anahtar) ?? Promise.resolve();
    let birak;
    const bu = new Promise((r) => (birak = r));
    const kuyruk = onceki.then(() => bu);
    son.set(anahtar, kuyruk);
    await onceki;
    try {
      return await is();
    } finally {
      birak();
      if (son.get(anahtar) === kuyruk) son.delete(anahtar);
    }
  };
}
