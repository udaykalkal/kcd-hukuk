// The office database's door (docs/VERITABANI.md §1 rule 8: only the relay reads and writes). Firestore over REST with
// the service's own identity (no key file). This file holds the import side: typed records are written in batches
// into one "ortam" (environment). Until the cut-over only the trial environment may be written.
//
// SAFETY: there is no delete here and none may be added without the owner's word: a second import overwrites a record
// by its id, nothing is removed. A daily ceiling on writes keeps the database inside Google's free allowance
// (owner, 24.11.2026: nothing that can produce a bill is switched on by the program on its own).

const META = "http://metadata.google.internal/computeMetadata/v1";
const TABAN = "https://firestore.googleapis.com/v1";

/** Environments the program knows. `canli` is refused until the configuration opens it at the cut-over. */
export const ORTAMLAR = ["deneme", "canli"];

/** Every collection of docs/VERITABANI.md §2. A name outside this list is refused: a typing slip cannot create a new place. */
export const KOLEKSIYONLAR = [
  "dosyalar", "muvekkiller", "durusmalar", "sureler", "tebligatlar", "gorevler", "notlar", "etkinlikler", "ozetler", "emsaller",
  "belgeKayitlari", "yazismalar", "hatalar", "anlasmalar", "taksitler", "tahsilatlar", "masraflar", "resmiTablolar", "silinenler",
  "burolar", "kisiler", "ayarlar", "sayaclar", "aktarim", "muvekkilOzetleri",
];

/** Google's free allowance is 20,000 writes a day; the program stops well before it. */
export const GUNLUK_YAZMA_SINIRI = 18_000;
/** Firestore takes at most 500 writes in one commit; smaller batches keep one request small. */
export const PARTI = 400;

// A record's id is the office's own number or short name: letters of any alphabet ("ŞK", "ayar.büro"), digits and
// "_ . - @ :". Never a slash (it would name another place), never a leading dot or Firestore's reserved "__x__" form.
const KIMLIK = /^[\p{L}\p{N}][\p{L}\p{N}_.\-@:]{0,199}$/u;
const kimlikUygun = (id) => typeof id === "string" && KIMLIK.test(id) && !/^__.*__$/.test(id);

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

/** What is wrong with an import request, or null. Checked before anything is sent to Google. */
export function aktarimHatasi({ ortam, koleksiyon, kayitlar }, canliAcik = false) {
  if (!ORTAMLAR.includes(ortam)) return "ortam_yok";
  if (ortam === "canli" && !canliAcik) return "canli_kapali";
  if (!KOLEKSIYONLAR.includes(koleksiyon)) return "koleksiyon_yok";
  if (!Array.isArray(kayitlar) || kayitlar.length === 0) return "kayit_yok";
  if (kayitlar.length > PARTI) return "parti_buyuk";
  const gorulen = new Set();
  for (const k of kayitlar) {
    if (!k || typeof k !== "object" || Array.isArray(k)) return "kayit_bozuk";
    if (!kimlikUygun(k.id)) return "kimlik_bozuk";
    if (gorulen.has(k.id)) return "kimlik_cift";
    gorulen.add(k.id);
  }
  return null;
}

/**
 * The door. `getir` is injected for tests; `saat` gives today's date so the daily ceiling can be tested.
 * `canliAcik()` answers whether the real environment may be written (false until the cut-over).
 */
export function veritabaniKapisi({ getir = fetch, saat = () => new Date(), canliAcik = () => false, sinir = GUNLUK_YAZMA_SINIRI } = {}) {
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

    /** Writes one batch of records of one collection into an environment. A record with the same id is replaced whole. */
    async aktar(istek) {
      const hata = aktarimHatasi(istek, canliAcik());
      if (hata) return { ok: false, kod: hata };
      const s = await this.yazdir((kok) => istek.kayitlar.map(({ id, ...alanlar }) => ({ update: { name: `${kok}/ortam/${istek.ortam}/${istek.koleksiyon}/${id}`, fields: alanlarYaz({ ...alanlar, _aktarim: saat().toISOString() }) } })));
      return s.ok ? { ok: true, yazilan: istek.kayitlar.length, kalan: s.kalan } : s;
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
        if (y.status === 409 || durumAdi === "FAILED_PRECONDITION" || durumAdi === "ABORTED" || durumAdi === "ALREADY_EXISTS") {
          yazilan -= writes.length; // a refused precondition wrote nothing, and the counter in the database did not move either
          return { ok: false, kod: "cakisma", durum: y.status };
        }
        return { ok: false, kod: y.status === 403 ? "db_yetki_yok" : y.status === 429 ? "db_kota" : "db_hata", durum: y.status };
      }
      const g = await y.json().catch(() => null);
      return { ok: true, yazilan: writes.length - 1, kalan: Math.max(0, sinir - yazilan), sonuclar: Array.isArray(g?.writeResults) ? g.writeResults : [] };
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

    /** How many records each collection of an environment holds (one cheap counting query per collection). */
    async say(ortam, koleksiyonlar = KOLEKSIYONLAR) {
      if (!ORTAMLAR.includes(ortam)) return { ok: false, kod: "ortam_yok" };
      let k;
      try {
        k = await kimlik();
      } catch {
        return { ok: false, kod: "db_yok" };
      }
      const sayilar = {};
      for (const ad of koleksiyonlar) {
        if (!KOLEKSIYONLAR.includes(ad)) continue;
        let y;
        try {
          y = await getir(`${TABAN}/${k.kok}/ortam/${ortam}:runAggregationQuery`, {
            method: "POST",
            headers: { authorization: `Bearer ${k.t}`, "content-type": "application/json" },
            body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: ad }] }, aggregations: [{ alias: "n", count: {} }] } }),
          });
        } catch {
          return { ok: false, kod: "baglanti_yok" };
        }
        if (y.status !== 200) return { ok: false, kod: y.status === 403 ? "db_yetki_yok" : "db_hata", durum: y.status };
        const g = await y.json();
        sayilar[ad] = Number(g?.[0]?.result?.aggregateFields?.n?.integerValue ?? 0);
      }
      return { ok: true, sayilar };
    },

    /** One record, as the import wrote it; null when there is none. */
    async oku(ortam, koleksiyon, id) {
      if (!ORTAMLAR.includes(ortam) || !KOLEKSIYONLAR.includes(koleksiyon) || !kimlikUygun(String(id))) return { ok: false, kod: "kimlik_bozuk" };
      let k;
      try {
        k = await kimlik();
      } catch {
        return { ok: false, kod: "db_yok" };
      }
      const y = await getir(`${TABAN}/${k.kok}/ortam/${ortam}/${koleksiyon}/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${k.t}` } });
      if (y.status === 404) return { ok: true, kayit: null };
      if (y.status !== 200) return { ok: false, kod: "db_hata", durum: y.status };
      return { ok: true, kayit: { id, ...degerOku({ mapValue: { fields: (await y.json()).fields ?? {} } }) } };
    },
  };
}
