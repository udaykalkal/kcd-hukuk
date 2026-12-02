// The office database's door (docs/VERITABANI.md §1 rule 8: only the relay reads and writes). Firestore over REST with
// the service's own identity (no key file): the identity, the day's write ceiling and the one place a commit leaves.
//
// SAFETY: there is no delete here, with ONE narrow exception added for 19-S-04 (the integrator's decision, to be confirmed by the owner):
// `parcaSil` removes the parts of an OLD VERSION of a table tab (`tablo/<dosya>~<sekmeId>~v<n>~<part>`) once the pointer has moved to a
// newer one, and refuses a name of any other shape (never today's part names, never a workbook, a record, a photo, a history line or
// anything outside the `tablo` collection). Nothing in Drive is touched. A daily ceiling on writes keeps the database inside Google's free allowance
// (owner, 24.11.2026: nothing that can produce a bill is switched on by the program on its own).

const META = "http://metadata.google.internal/computeMetadata/v1";
const TABAN = "https://firestore.googleapis.com/v1";

/** Environments the program knows. `canli` is refused unless the configuration opens it (`KCD_DB_CANLI=1`). */
export const ORTAMLAR = ["deneme", "canli"];

/** The office's folder, used where no variable says otherwise; the same name as the page's (src/google/ortamAdi.ts). */
export const OFIS_ORTAMI = "canli";

/** Google's free allowance is 20,000 writes a day; the program stops well before it. */
export const GUNLUK_YAZMA_SINIRI = 18_000;
/** The only names `parcaSil` may remove: a part of a numbered VERSION of a tab, in the `tablo` collection of a known environment. */
export const SURUMLU_PARCA = /^ortam\/(deneme|canli)\/tablo\/[A-Za-z0-9_-]{1,100}~\d{1,10}~v[1-9]\d{0,8}~\d{1,6}$/;

/** A JavaScript value as a Firestore value. Dates stay text (`YYYY-MM-DD`), money is whole kuruş (an integer). */
export function degerYaz(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return { nullValue: null };
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(degerYaz) } };
  if (typeof v === "object") return { mapValue: { fields: alanlarYaz(v) } };
  return { stringValue: String(v) };
}

export function alanlarYaz(kayit) {
  const f = {};
  for (const [k, v] of Object.entries(kayit)) if (v !== undefined) f[k] = degerYaz(v);
  return f;
}

/** The reverse, for reading a record back. */
export function degerOku(d) {
  if (!d || typeof d !== "object") return null;
  if ("nullValue" in d) return null;
  if ("booleanValue" in d) return d.booleanValue;
  if ("integerValue" in d) return Number(d.integerValue);
  if ("doubleValue" in d) return d.doubleValue;
  if ("stringValue" in d) return d.stringValue;
  if ("timestampValue" in d) return d.timestampValue;
  if ("arrayValue" in d) return (d.arrayValue.values ?? []).map(degerOku);
  if ("mapValue" in d) return Object.fromEntries(Object.entries(d.mapValue.fields ?? {}).map(([k, v]) => [k, degerOku(v)]));
  return null;
}

/**
 * The door. `getir` is injected for tests; `saat` gives today's date so the daily ceiling can be tested.
 */
export function veritabaniKapisi({ getir = fetch, saat = () => new Date(), sinir = GUNLUK_YAZMA_SINIRI } = {}) {
  let gun = "";
  let yazilan = 0;
  let okundu = false; // whether today's count was read from the database since this process started
  const bugun = () => saat().toISOString().slice(0, 10);
  const sayacYenile = () => {
    if (gun !== bugun()) {
      gun = bugun();
      yazilan = 0;
      okundu = false;
    }
  };
  // The day's count is kept in the database itself (`kota/<gün>`), added to in the same commit as the records, so a
  // restart of the service cannot start the allowance again. Read once per day per process.
  const kotaYolu = (k) => `${k.kok}/kota/${gun}`;
  const sayaciOku = async (k) => {
    if (okundu) return true;
    let y;
    try {
      y = await getir(`${TABAN}/${kotaYolu(k)}`, { headers: { authorization: `Bearer ${k.t}` } });
    } catch {
      return false;
    }
    if (y.status === 200) yazilan = Math.max(yazilan, Number((await y.json()).fields?.yazilan?.integerValue ?? 0));
    else if (y.status !== 404) return false;
    okundu = true;
    return true;
  };
  const meta = async (yol) => {
    const y = await getir(`${META}/${yol}`, { headers: { "metadata-flavor": "Google" } });
    if (y.status !== 200) throw new Error("kimlik_yok");
    return y.text();
  };
  // the identity is asked from the metadata server once and kept until shortly before it expires: the tab store reads
  // the database on every page request, and two local calls each time would be waste
  let onbellek = null;
  const kimlik = async () => {
    if (onbellek && onbellek.bitis > saat().getTime()) return onbellek.k;
    const g = JSON.parse(await meta("instance/service-accounts/default/token"));
    const proje = await meta("project/project-id");
    const k = { t: g.access_token, kok: `projects/${proje}/databases/(default)/documents` };
    onbellek = { k, bitis: saat().getTime() + Math.max(0, (Number(g.expires_in) || 300) - 60) * 1000 };
    return k;
  };

  return {
    /** How many writes went out today and how many remain. `tazele` reads today's count from the database first. */
    kota() {
      sayacYenile();
      return { gun, yazilan, kalan: Math.max(0, sinir - yazilan), sinir };
    },
    async kotaTazele() {
      sayacYenile();
      try {
        await sayaciOku(await kimlik());
      } catch {
        /* not on Google Cloud: the in-memory count stands */
      }
      return this.kota();
    },

    /**
     * The one place a commit leaves for Firestore (shared with the tab store): `yap(kok)` returns the writes without the
     * day's counter; the counter goes up in the same commit by the number of writes (itself one more). A commit refused
     * by a precondition (`currentDocument`) answers `cakisma` and gives the count back: nothing was written.
     */
    async yazdir(yap) {
      sayacYenile();
      let k;
      try {
        k = await kimlik();
      } catch {
        return { ok: false, kod: "db_yok" }; // not on Google Cloud (a developer's computer): there is no database to reach
      }
      // without today's count nothing is written: an unknown count is not treated as zero
      if (!(await sayaciOku(k))) return { ok: false, kod: "db_hata" };
      const writes = yap(k.kok);
      if (yazilan + writes.length + 1 > sinir) return { ok: false, kod: "gunluk_sinir", kalan: Math.max(0, sinir - yazilan) };
      // the counter goes up in the same commit as the records (itself one write)
      writes.push({ transform: { document: kotaYolu(k), fieldTransforms: [{ fieldPath: "yazilan", increment: { integerValue: String(writes.length + 1) } }] } });
      // counted before the call: a request whose answer is lost may still have been written
      yazilan += writes.length;
      let y;
      try {
        y = await getir(`${TABAN}/${k.kok}:commit`, { method: "POST", headers: { authorization: `Bearer ${k.t}`, "content-type": "application/json" }, body: JSON.stringify({ writes }) });
      } catch {
        return { ok: false, kod: "baglanti_yok" };
      }
      if (y.status !== 200) {
        const g = await y.json().catch(() => null);
        const durumAdi = g?.error?.status;
        // a refused commit wrote nothing and the counter in the database did not move either: the in-memory count is given back
        // for 400, 401, 403, 409 and 429 (never for 503 or a lost answer: those may have been written)
        const onsuz = y.status === 409 || durumAdi === "FAILED_PRECONDITION" || durumAdi === "ABORTED" || durumAdi === "ALREADY_EXISTS";
        if (onsuz || [400, 401, 403, 429].includes(y.status)) yazilan = Math.max(0, yazilan - writes.length);
        if (onsuz) return { ok: false, kod: "cakisma", durum: y.status };
        return { ok: false, kod: y.status === 403 ? "db_yetki_yok" : y.status === 429 ? "db_kota" : "db_hata", durum: y.status };
      }
      const g = await y.json().catch(() => null);
      return { ok: true, yazilan: writes.length - 1, kalan: Math.max(0, sinir - yazilan), sonuclar: Array.isArray(g?.writeResults) ? g.writeResults : [] };
    },

    /**
     * Removes old versioned parts of a table tab (19-S-04), a few hundred at a time. `adlar` are document paths relative to the documents
     * root; ONE name of any other shape refuses the whole call (`silme_yasak`) before anything leaves. Counted against the day's ceiling like a write.
     */
    async parcaSil(adlar) {
      if (!Array.isArray(adlar) || adlar.some((a) => typeof a !== "string" || !SURUMLU_PARCA.test(a))) return { ok: false, kod: "silme_yasak" };
      let silinen = 0;
      for (let i = 0; i < adlar.length; i += 400) {
        const y = await this.yazdir((kk) => adlar.slice(i, i + 400).map((a) => ({ delete: `${kk}/${a}` })));
        if (!y.ok) return { ...y, silinen };
        silinen += Math.min(400, adlar.length - i);
      }
      return { ok: true, silinen };
    },

    /** One GET of a document or a collection of the database (`yol` is relative to the documents root). */
    async belge(yol) {
      let k;
      try {
        k = await kimlik();
      } catch {
        return { ok: false, kod: "db_yok" };
      }
      let y;
      try {
        y = await getir(`${TABAN}/${k.kok}/${yol}`, { headers: { authorization: `Bearer ${k.t}` } });
      } catch {
        return { ok: false, kod: "baglanti_yok" };
      }
      if (y.status === 404) return { ok: true, yok: true };
      if (y.status !== 200) return { ok: false, kod: y.status === 403 ? "db_yetki_yok" : "db_hata", durum: y.status };
      return { ok: true, belge: await y.json() };
    },
  };
}
