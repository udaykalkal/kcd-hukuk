// The tab store (docs/VERITABANI.md §8.6, stage 3a): the office tables kept in the database as tabs of rows of cells,
// answering the table calls of the page (`src/google/sheetsDb.ts`) through the relay.
//
// Layout (all under `ortam/<ortam>/`):
//   tablo/<dosya>~<sekmeId>~<parca>   one part of a tab: up to 250 rows as a JSON text (Firestore has no arrays of arrays)
//   tablo/<dosya>~<sekmeId>~v<n>~<parca>   the same part under a second naming that carries a version (17-S-04 read it, 19-S-04 writes it,
//                                     step 2 of 2). A WHOLE-tab write (a restore, a bulk import, the opening of a ledger, and any write
//                                     that does not fit one commit) puts ALL parts of the tab under the next version number (created,
//                                     never overwritten) and moves the pointer `tabloDurum/surum.parcaSurumu` (a JSON text
//                                     {"<dosya>~<sekmeId>": n}) LAST, in the same commit as the counter, so a write that dies before that
//                                     commit leaves the old version whole and readable. An ORDINARY edit that fits one commit stays in place
//                                     (17-S-07): only its changed parts are written, under the names the pointer says (the pointed version,
//                                     or today's names where it names none), and the pointer does not move. After the pointer has moved, the
//                                     versions of that tab other than the new one and the one just replaced are removed (`kapi.parcaSil`:
//                                     versioned parts only, database records, never Drive).
//   tabloDosya/<dosya>                the workbook: name, locale, metadata and its tabs (sizes, part count, dressing)
//   tabloDurum/surum                  { n }: goes up with every write; a reader checks it before answering
//   tabloDurum/bakim                  maintenance: while `acik`, every write of the page is refused (`bakimda`)
//   tabloDurum/yedek                  what is known about the backups (written by yedek.mjs)
//   tabloDurum/acilan                 { json }: the workbooks the relay itself opened (the new year's masraf ledger), the ids the allow-list
//                                     accepts besides the configured ones; written only by `masrafDefteriAc`, in the commit that registers the ledger
//   taslak/<id>                       one draft of a case (2.29): { sahip, dosyaNo, ad, guncel, surum, arsiv, kayit = JSON text };
//                                     never removed; the backup carries it and a restore brings back the missing ones
//   ekipFoto/<id>                     one team photo in its own record, { foto } = the picture as a small data URL (17-S-05 read and backed them up; 19-S-05
//                                     writes them: `fotoYaz` creates a record and reads it back, `fotolariYaz` is the restore). A team row may
//                                     hold the picture itself (as before) or the text `foto:<id>`
//   gecmis/<auto id>                  one line per write
//
// SAFETY: nothing here deletes. A copy-in over an existing tab overwrites its documents; parts beyond the new size are
// overwritten with an empty marker `{ bos: true }`. `deleteDimension`, `deleteSheet` and every other request that would
// remove rows, columns or tabs is refused with `silme_yasak`. The program archives (SİLİNENLER) and never removes.
//
// The history line carries NO cell values for now (who, when, which tab and range, how many cells). The design's
// before/after comes with stage 3b.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { OFIS_ORTAMI, ORTAMLAR, alanlarYaz, degerOku } from "./veritabani.mjs";
import { gizliSekmeMi, istanbulAn } from "./yedek.mjs";
import { FOTO_KIMLIGI, TASLAK_KIMLIGI, fotoCoz, taslakKusuru } from "./koruma.mjs";

export const PARCA_SATIR = 250;
/** A part's JSON text may not pass this many bytes: Firestore's document limit is 1 MiB. */
export const PARCA_BAYT = 900_000;
/** What one commit carries while whole workbooks are written (Firestore: 500 writes, 10 MiB; the door adds its counter). */
export const PARTI_SINIRI = { yazma: 400, bayt: 9_000_000 };
/** Writes a restore needs beside the workbooks themselves: the switch twice, the status record, a reserve. */
const GERI_YUKLEME_PAYI = 20;
const DOSYA_KIMLIK = /^[A-Za-z0-9_-]{1,100}$/;
const ARALIK_AZAMI = 200;

/** The request kinds the program sends (src/veri/duzenIstek.ts, izgara.ts). Anything else is refused as unknown. */
export const ISTEK_TURLERI = ["appendDimension", "addSheet", "repeatCell", "setDataValidation", "addProtectedRange", "updateSheetProperties", "createDeveloperMetadata", "updateDeveloperMetadata"];

/** The same small hash as the page's `src/google/beklenen.ts` (cyrb53): of the cells the page's guard read. */
export function beklenenOzeti(araliklar) {
  const duz = araliklar.map((r) => {
    const satirlar = (Array.isArray(r) ? r : []).map((s) => {
      const h = (Array.isArray(s) ? s : []).map((x) => (x === null || x === undefined ? "" : String(x)));
      while (h.length && h[h.length - 1] === "") h.pop();
      return h;
    });
    while (satirlar.length && satirlar[satirlar.length - 1].length === 0) satirlar.pop();
    return JSON.stringify(satirlar);
  }).join("|");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < duz.length; i++) {
    const c = duz.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const baslikKatla = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toUpperCase().trim();

/** What a write may carry about the cells its guard read: the ranges and their hash. */
const beklenenUygun = (b) => b === undefined || b === null || (typeof b === "object" && Array.isArray(b.r) && b.r.length > 0 && b.r.length <= ARALIK_AZAMI && b.r.every((x) => typeof x === "string") && typeof b.h === "string");

// ---------- A1 ranges (the same grammar as src/google/a1.ts) ----------

function sutunNo(harf) {
  let n = 0;
  for (const c of harf.toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64);
  return n;
}

/** `'Tab'!A1:C3`, `'Tab'!A:C`, `'Tab'!A2:C`, `'Tab'!A1`, and a whole tab `'Tab'`. Null for anything else. */
export function aralikOku(metin) {
  if (typeof metin !== "string") return null;
  let sekme = null;
  let govde = metin;
  const ayrac = metin.lastIndexOf("!");
  if (ayrac >= 0) {
    const ham = metin.slice(0, ayrac);
    sekme = ham.startsWith("'") && ham.endsWith("'") && ham.length >= 2 ? ham.slice(1, -1).replace(/''/g, "'") : ham;
    govde = metin.slice(ayrac + 1);
  } else if (metin.length >= 2 && metin.startsWith("'") && metin.endsWith("'")) {
    return { sekme: metin.slice(1, -1).replace(/''/g, "'"), sutun1: 1, satir1: 1, sutun2: null, satir2: null };
  }
  const m = govde.match(/^([A-Za-z]{1,3})(\d*)(?::([A-Za-z]{1,3})(\d*))?$/);
  if (!m) return null;
  const sutun1 = sutunNo(m[1]);
  const satir1 = m[2] ? Number(m[2]) : 1;
  if (m[3] === undefined) return { sekme, sutun1, satir1, sutun2: sutun1, satir2: m[2] ? satir1 : null };
  return { sekme, sutun1, satir1, sutun2: sutunNo(m[3]), satir2: m[4] ? Number(m[4]) : null };
}

/** What the service returns for a read: trailing empty cells and trailing empty rows dropped. */
export function kes(satirlar) {
  const s = satirlar.map((r) => {
    const k = [...r];
    while (k.length && (k[k.length - 1] === "" || k[k.length - 1] === null)) k.pop();
    return k;
  });
  while (s.length && s[s.length - 1].length === 0) s.pop();
  return s;
}

const bosYapi = () => ({ donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} });


/** Is every cell a write touches inside the ranges its fingerprint was made over? (`null` end = open to the grid's end.) */
function yazimKapsandiMi(okunanAraliklar, aralik, degerler) {
  const a = aralikOku(aralik);
  if (!a || a.sekme === null || !Array.isArray(degerler)) return false;
  const okunan = okunanAraliklar.map(aralikOku);
  if (okunan.some((o) => !o || o.sekme === null)) return false;
  for (let i = 0; i < degerler.length; i++) {
    const satir = degerler[i];
    if (!Array.isArray(satir)) return false;
    for (let j = 0; j < satir.length; j++) {
      if (satir[j] === null) continue; // the service skips null: nothing is written there
      const r = a.satir1 + i;
      const c = a.sutun1 + j;
      if (!okunan.some((o) => o.sekme === a.sekme && r >= o.satir1 && (o.satir2 === null || r <= o.satir2) && c >= o.sutun1 && (o.sutun2 === null || c <= o.sutun2))) return false;
    }
  }
  return true;
}

// ---------- the store ----------

/** An error that carries the answer code out of nested code. */
const at = (kod, ek = {}) => Object.assign(new Error(kod), { tablo: { kod, ...ek } });

const sekmeBul = (d, ad) => d.sekmeler.find((x) => x.ad === ad);
const sekmeNo = (d, id) => d.sekmeler.find((x) => x.sekmeId === id);

/** The workbook's document in the database, as fields. Its text is also the stamp that says whether it changed. */
function dosyaAlanlari(d) {
  return {
    ad: d.ad,
    locale: d.locale,
    saatDilimi: d.saatDilimi,
    meta: JSON.stringify(d.meta),
    sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satirSayisi: s.satir, sutunSayisi: s.sutun, parcaSayisi: Math.ceil(s.hucre.length / PARCA_SATIR), yapi: JSON.stringify(s.yapi) })),
  };
}

function parcaYaz(d, s, p) {
  const metin = JSON.stringify(s.hucre.slice(p * PARCA_SATIR, (p + 1) * PARCA_SATIR));
  if (Buffer.byteLength(metin) > PARCA_BAYT) throw at("parca_buyuk", { sekme: s.ad });
  return { ad: s.ad, sekmeId: s.sekmeId, sira: s.sira, satirSayisi: s.satir, sutunSayisi: s.sutun, parca: p, satirlar: metin };
}

const ozetle = (satirlar) => createHash("sha256").update(JSON.stringify(kes(satirlar))).digest("hex");

/** `kapi` is the database door (`veritabaniKapisi`): the identity, the daily ceiling and the commit are its. */
export function tabloDeposu({ kapi, tablolar = () => undefined, canliAcik = () => false, saat = () => new Date(), parti = {} }) {
  const sinirlar = { ...PARTI_SINIRI, ...parti };
  /** ortam → { surum, zaman, dosyalar: Map(dosya → workbook) }. The whole environment is kept in memory. */
  const onbellek = new Map();
  const kuyruk = new Map();

  const kilitli = (ortam, is) => {
    const onceki = kuyruk.get(ortam) ?? Promise.resolve();
    const sonraki = onceki.then(is, is);
    kuyruk.set(ortam, sonraki.catch(() => undefined));
    return sonraki;
  };
  const sar = async (is) => {
    try {
      return await is();
    } catch (e) {
      if (e && e.tablo) return { ok: false, ...e.tablo };
      throw e;
    }
  };
  const ortamDenetle = (ortam) => {
    if (!ORTAMLAR.includes(ortam)) throw at("ortam_yok");
    if (ortam === "canli" && !canliAcik()) throw at("canli_kapali");
  };
  /**
   * The configured allow-list (`KCD_TABLOLAR`) plus the workbooks this relay opened itself (`tabloDurum/acilan`, written only by
   * `masrafDefteriAc`). No page request can add to that record, so the list is no weaker than before.
   */
  const denetle = async (ortam, dosya) => {
    ortamDenetle(ortam);
    if (typeof dosya !== "string" || !DOSYA_KIMLIK.test(dosya)) throw at("dosya_bozuk");
    const izinli = tablolar();
    if (Array.isArray(izinli) && !izinli.includes(dosya) && !(await yukle(ortam)).acilan.has(dosya)) throw at("tablo_izinli_degil");
  };
  const dbHata = (s) => at(s.kod, s.durum ? { durum: s.durum } : {});

  async function surumOku(ortam) {
    const s = await kapi.belge(`ortam/${ortam}/tabloDurum/surum`);
    if (!s.ok) throw dbHata(s);
    if (s.yok) return { n: 0, zaman: null, isaret: null };
    return { n: Number(degerOku(s.belge.fields?.n) ?? 0), zaman: s.belge.updateTime ?? null, isaret: degerOku(s.belge.fields?.parcaSurumu) ?? null };
  }

  async function koleksiyon(ortam, ad) {
    const cikti = [];
    let sayfa = "";
    do {
      const s = await kapi.belge(`ortam/${ortam}/${ad}?pageSize=300${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
      if (!s.ok) throw dbHata(s);
      if (s.yok) break;
      for (const b of s.belge.documents ?? []) cikti.push({ id: b.name.slice(b.name.lastIndexOf("/") + 1), zaman: b.updateTime ?? null, alan: degerOku({ mapValue: { fields: b.fields ?? {} } }) });
      sayfa = s.belge.nextPageToken ?? "";
    } while (sayfa);
    return cikti;
  }

  /**
   * The pointer of the versioned part names (17-S-04): which version of a tab is current. Empty when there is none. A pointer
   * that cannot be understood is never guessed at: the whole read is refused, because today's names might be the stale ones.
   */
  function parcaIsareti(metin) {
    if (metin === null || metin === undefined || metin === "") return new Map();
    let v;
    try {
      v = JSON.parse(metin);
    } catch {
      throw at("tablo_bozuk", { neden: "isaret" });
    }
    if (!v || typeof v !== "object" || Array.isArray(v)) throw at("tablo_bozuk", { neden: "isaret" });
    const cikti = new Map();
    for (const [anahtar, n] of Object.entries(v)) {
      if (!/^[A-Za-z0-9_-]{1,100}~\d{1,10}$/.test(anahtar) || !Number.isInteger(n) || n < 1 || n > 999_999_999) throw at("tablo_bozuk", { neden: "isaret" });
      cikti.set(anahtar, n);
    }
    return cikti;
  }

  /**
   * 17-S-07: the name part of the version a tab's pointer names (`~v<n>`), or "" where it names none (today's names). The pointer
   * was read with the counter this write is bound to, so a pointer that moved since is a conflict, never a mix. An ordinary write
   * never creates a version and never moves the pointer.
   */
  const parcaSurumEki = (c, dosya, sekmeId) => {
    const n = c.isaret?.get(`${dosya}~${sekmeId}`);
    return n === undefined ? "" : `~v${n}`;
  };

  /** The simplest correct reload: everything of the environment (about forty documents). */
  async function tamYukle(ortam, surum) {
    const [parcaBelgeleri, dosyaBelgeleri] = [await koleksiyon(ortam, "tablo"), await koleksiyon(ortam, "tabloDosya")];
    const isaret = parcaIsareti(surum.isaret);
    const parcalar = new Map(); // "<dosya>~<sekmeId>" (today's names) or "<dosya>~<sekmeId>~<n>" (versioned) → Map(part → { satirlar, zaman })
    const mevcut = new Map(); // "<dosya>~<sekmeId>" → Map(version → Set(part)): every versioned part there is, pointed or not (for the next number and the clean-up)
    for (const b of parcaBelgeleri) {
      if (b.alan.bos === true) continue;
      const k = b.id.split("~");
      let anahtar;
      let parca;
      if (k.length === 3) {
        anahtar = `${k[0]}~${k[1]}`;
        parca = k[2];
      } else if (k.length === 4 && /^v[1-9]\d{0,8}$/.test(k[2])) {
        anahtar = `${k[0]}~${k[1]}~${k[2].slice(1)}`;
        parca = k[3];
      } else continue; // a name of no known form is not a part of any tab
      if (!parcalar.has(anahtar)) parcalar.set(anahtar, new Map());
      parcalar.get(anahtar).set(Number(parca), { satirlar: JSON.parse(b.alan.satirlar), zaman: Date.parse(b.zaman ?? "") || 0 });
      if (k.length === 4) {
        const tab = `${k[0]}~${k[1]}`;
        if (!mevcut.has(tab)) mevcut.set(tab, new Map());
        const v = Number(k[2].slice(1));
        if (!mevcut.get(tab).has(v)) mevcut.get(tab).set(v, new Set());
        mevcut.get(tab).get(v).add(Number(parca));
      }
    }
    const dosyalar = new Map();
    for (const b of dosyaBelgeleri) {
      const sekmeler = [...(b.alan.sekmeler ?? [])]
        .sort((x, y) => x.sira - y.sira)
        .map((s) => {
          const hucre = [];
          const tab = `${b.id}~${s.sekmeId}`;
          const surumNo = isaret.get(tab);
          // the pointed version, whole or an error; where nothing is pointed, today's names
          const eldeki = parcalar.get(surumNo === undefined ? tab : `${tab}~${surumNo}`) ?? new Map();
          for (let p = 0; p < s.parcaSayisi; p++) {
            const parca = eldeki.get(p);
            // a missing part is never served as empty rows: a half tab would look like lost records
            if (!parca) throw at("tablo_bozuk", { sekme: s.ad });
            hucre.push(...parca.satirlar);
          }
          return { sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satir: s.satirSayisi, sutun: s.sutunSayisi, hucre, yapi: { ...bosYapi(), ...JSON.parse(s.yapi ?? "{}") } };
        });
      const d = { ad: b.alan.ad ?? "", locale: b.alan.locale ?? "tr_TR", saatDilimi: b.alan.saatDilimi ?? "Europe/Istanbul", meta: JSON.parse(b.alan.meta ?? "{}"), sekmeler };
      d.damga = JSON.stringify(dosyaAlanlari(d));
      dosyalar.set(b.id, d);
    }
    return { surum: surum.n, zaman: surum.zaman, dosyalar, bakim: (await bakimBelgesi(ortam)).acik, acilan: await acilanOku(ortam), isaret, mevcut };
  }

  /** The ids of the workbooks this relay opened itself (a set; empty when none). An unreadable record counts as empty. */
  async function acilanOku(ortam) {
    const s = await kapi.belge(`ortam/${ortam}/tabloDurum/acilan`);
    if (!s.ok) throw dbHata(s);
    if (s.yok) return new Set();
    try {
      const v = JSON.parse(degerOku(s.belge.fields?.json) ?? "{}");
      return new Set(v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v) : []);
    } catch {
      return new Set();
    }
  }

  async function bakimBelgesi(ortam) {
    const s = await kapi.belge(`ortam/${ortam}/tabloDurum/bakim`);
    if (!s.ok) throw dbHata(s);
    const a = s.yok ? {} : degerOku({ mapValue: { fields: s.belge.fields ?? {} } });
    return { acik: a.acik === true, neden: a.neden ?? "", kim: a.kim ?? "", zaman: a.zaman ?? null };
  }

  const bakimIsareti = (c) => (c.bakim ? { bakim: true } : {});

  /**
   * One read of the counter; the memory is kept when it still holds, reloaded whole when it moved. A reload reads the
   * collections page by page, so a commit of another writer can land in the middle of it. The counter is therefore read
   * again afterwards: only a load during which it did not move is kept and served (16-S-05); otherwise it is read again,
   * and after three tries the caller is told `yeniden_dene`. A load that failed (a part not yet there) counts the same way.
   */
  async function yukle(ortam) {
    for (let deneme = 0; deneme < 3; deneme++) {
      const s = await surumOku(ortam);
      const c = onbellek.get(ortam);
      if (c && c.surum === s.n && c.zaman === s.zaman) return c;
      let yeni = null;
      let hata = null;
      try {
        yeni = await tamYukle(ortam, s);
      } catch (e) {
        hata = e;
      }
      const son = await surumOku(ortam);
      if (son.n === s.n && son.zaman === s.zaman) {
        if (hata) throw hata;
        onbellek.set(ortam, yeni);
        return yeni;
      }
    }
    throw at("yeniden_dene");
  }

  function dosyaAl(c, dosya) {
    const d = c.dosyalar.get(dosya);
    if (!d) throw at("dosya_yok");
    return d;
  }

  /** Like the sheet: the asked rectangle, a missing cell is empty, trailing empty cells and rows dropped. */
  function aralikOkut(d, aralik) {
    const a = aralikOku(aralik);
    if (!a || a.sekme === null) throw at("aralik_gecersiz", { aralik });
    const s = sekmeBul(d, a.sekme);
    if (!s) throw at("sekme_yok", { sekme: a.sekme });
    const son = a.satir2 ?? Math.max(s.hucre.length, a.satir1);
    let sutun2 = a.sutun2;
    if (sutun2 === null) {
      sutun2 = a.sutun1;
      for (const r of s.hucre) if (r.length > sutun2) sutun2 = r.length;
    }
    const cikti = [];
    for (let r = a.satir1; r <= son; r++) {
      const kaynak = s.hucre[r - 1];
      const satir = [];
      for (let c = a.sutun1; c <= sutun2; c++) satir.push(kaynak?.[c - 1] ?? "");
      cikti.push(satir);
    }
    return kes(cikti);
  }

  // ---------- reads ----------

  async function okuCok(ortam, dosya, araliklar, bilinenSurum) {
    return sar(async () => {
      await denetle(ortam, dosya);
      if (!Array.isArray(araliklar) || araliklar.length > ARALIK_AZAMI || araliklar.some((a) => typeof a !== "string")) throw at("istek_bozuk");
      const c = await yukle(ortam);
      if (bilinenSurum !== undefined && bilinenSurum === c.surum) return { ok: true, degismedi: true, surum: c.surum, ...bakimIsareti(c) };
      const d = dosyaAl(c, dosya);
      return { ok: true, surum: c.surum, degerler: araliklar.map((a) => aralikOkut(d, a)), ...bakimIsareti(c) };
    });
  }

  async function bilgi(ortam, dosya) {
    return sar(async () => {
      await denetle(ortam, dosya);
      const d = dosyaAl(await yukle(ortam), dosya);
      return { ok: true, bilgi: { ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satir, sutun: s.sutun })) } };
    });
  }

  async function yapi(ortam, dosya) {
    return sar(async () => {
      await denetle(ortam, dosya);
      const d = dosyaAl(await yukle(ortam), dosya);
      return {
        ok: true,
        yapi: {
          meta: { ...d.meta },
          sekmeler: d.sekmeler.map((s) => ({
            sekmeId: s.sekmeId,
            ad: s.ad,
            donukSatir: s.yapi.donuk,
            sutunSayisi: s.sutun,
            korumalar: s.yapi.korumalar.map((x) => ({ ...x })),
            dogrulamalar: Object.entries(s.yapi.dogrulama).map(([sutun, v]) => ({ sutun: Number(sutun), liste: v.tur === "liste", sert: v.sert })),
            bicimler: { ...s.yapi.bicim },
            meta: { ...s.yapi.meta },
          })),
        },
      };
    });
  }

  /** The page's start-up read: every tab of the listed workbooks in one answer. */
  async function ofis(ortam, dosyalar, bilinenSurum) {
    return sar(async () => {
      if (!Array.isArray(dosyalar) || dosyalar.length === 0 || dosyalar.length > 20) throw at("istek_bozuk");
      for (const f of dosyalar) await denetle(ortam, f);
      const c = await yukle(ortam);
      if (bilinenSurum !== undefined && bilinenSurum === c.surum) return { ok: true, degismedi: true, surum: c.surum, ...bakimIsareti(c) };
      const cikti = {};
      const yok = [];
      for (const f of dosyalar) {
        const d = c.dosyalar.get(f);
        if (!d) yok.push(f);
        else cikti[f] = { ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satir, sutun: s.sutun, degerler: kes(s.hucre) })) };
      }
      return { ok: true, surum: c.surum, dosyalar: cikti, yok, ...bakimIsareti(c) };
    });
  }

  // ---------- writes ----------

  /** A working copy of a workbook: rows are copied only when touched, every touched part is remembered. */
  const taslakAl = (d) => ({
    ...d,
    meta: { ...d.meta },
    hucreSayisi: 0,
    sekmeIdleri: new Set(),
    sekmeler: d.sekmeler.map((s) => ({ ...s, hucre: s.hucre.slice(), yapi: structuredClone(s.yapi), klon: new Set(), kirli: new Set() })),
  });

  function satirAl(s, i) {
    while (s.hucre.length <= i) {
      s.hucre.push([]);
      s.kirli.add(Math.floor((s.hucre.length - 1) / PARCA_SATIR));
    }
    if (!s.klon.has(i)) {
      s.hucre[i] = [...s.hucre[i]];
      s.klon.add(i);
    }
    s.kirli.add(Math.floor(i / PARCA_SATIR));
    return s.hucre[i];
  }

  /** Is this write possible? Throws the answer code when not; nothing is changed. */
  function yazDenetle(d, aralik, degerler) {
    const a = aralikOku(aralik);
    if (!a || a.sekme === null) throw at("aralik_gecersiz", { aralik });
    const s = sekmeBul(d, a.sekme);
    if (!s) throw at("sekme_yok", { sekme: a.sekme });
    if (!Array.isArray(degerler) || degerler.some((r) => !Array.isArray(r) || r.some((h) => h !== null && !["string", "number", "boolean"].includes(typeof h)))) throw at("istek_bozuk");
    const sonSatir = a.satir1 + degerler.length - 1;
    const sonSutun = a.sutun1 + Math.max(0, ...degerler.map((r) => r.length)) - 1;
    // like Google: a write beyond the grid fails until the grid is extended
    if (sonSatir > s.satir || sonSutun > s.sutun) throw at("aralik_gecersiz", { aralik });
    return { a, s };
  }

  /** Does a write with these values land on a cell that is not empty? */
  function doluHucreVar({ a, s }, degerler) {
    return degerler.some((satir, i) => satir.some((v, j) => v !== null && String(s.hucre[a.satir1 + i - 1]?.[a.sutun1 + j - 1] ?? "") !== ""));
  }

  function yazUygula(d, { a, s }, degerler) {
    d.sekmeIdleri.add(s.sekmeId);
    degerler.forEach((satir, i) =>
      satir.forEach((v, j) => {
        if (v === null) return; // the service skips null
        const r = satirAl(s, a.satir1 + i - 1);
        while (r.length < a.sutun1 + j) r.push("");
        // like the sheet: a leading apostrophe forces text and is not stored
        r[a.sutun1 + j - 1] = typeof v === "string" && v.startsWith("'") ? v.slice(1) : v;
        d.hucreSayisi++;
      }),
    );
  }

  /** One batchUpdate request on the working copy. Throws for a request the service would refuse. */
  function istekUygula(d, i, yeniKimlik) {
    const [tur] = Object.keys(i);
    const g = i[tur];
    const red = () => at("istek_gecersiz", { tur });
    const sek = (id) => sekmeNo(d, id);
    if (!g || typeof g !== "object") throw red();
    switch (tur) {
      case "appendDimension": {
        const hedef = sek(g.sheetId);
        if (!hedef || !Number.isInteger(g.length) || g.length < 1) throw red();
        if (g.dimension === "ROWS") hedef.satir += g.length; // katman: baslik-degil
        else hedef.sutun += g.length;
        return;
      }
      case "addSheet": {
        const o = g.properties ?? {};
        const kimlik = Number.isInteger(o.sheetId) ? o.sheetId : yeniKimlik();
        if (!o.title || typeof o.title !== "string" || sekmeBul(d, o.title) || sek(kimlik)) throw red();
        d.sekmeler.push({ sekmeId: kimlik, ad: o.title, sira: Math.max(-1, ...d.sekmeler.map((x) => x.sira)) + 1, satir: 1000, sutun: 26, hucre: [], yapi: { ...bosYapi(), donuk: o.gridProperties?.frozenRowCount ?? 0 }, klon: new Set(), kirli: new Set() });
        return;
      }
      // Formatting, dropdowns and protections have no meaning in a database tab; they are kept as the last thing asked so
      // that the program's own read-back ("is the step applied?") still answers the way it does with Google.
      case "repeatCell": {
        const a = g.range ?? {};
        const hedef = sek(a.sheetId);
        if (!hedef) throw red();
        const desen = g.cell?.userEnteredFormat?.numberFormat?.pattern;
        if (desen && (a.startRowIndex ?? 0) <= 1) for (let c = a.startColumnIndex ?? 0; c < (a.endColumnIndex ?? (a.startColumnIndex ?? 0) + 1); c++) hedef.yapi.bicim[c] = desen;
        return;
      }
      case "setDataValidation": {
        const a = g.range ?? {};
        const hedef = sek(a.sheetId);
        if (!hedef) throw red();
        const kural = g.rule;
        for (let c = a.startColumnIndex ?? 0; c < (a.endColumnIndex ?? (a.startColumnIndex ?? 0) + 1); c++) {
          if (!kural) hedef.yapi.dogrulama = Object.fromEntries(Object.entries(hedef.yapi.dogrulama).filter(([k]) => Number(k) !== c)); // a validation setting only, never a cell
          else hedef.yapi.dogrulama[c] = { liste: (kural.condition?.values ?? []).map((x) => x.userEnteredValue ?? ""), sert: kural.strict === true, tur: kural.condition?.type === "ONE_OF_LIST" ? "liste" : "diger" }; // katman: baslik-degil
        }
        return;
      }
      case "addProtectedRange": {
        const r = g.protectedRange ?? {};
        const hedef = sek(r.range?.sheetId);
        if (!hedef || !r.range) throw red();
        hedef.yapi.korumalar.push({ aciklama: r.description ?? "", yalnizUyari: r.warningOnly === true, baslangicSutun: r.range.startColumnIndex ?? 0, bitisSutun: r.range.endColumnIndex ?? (r.range.startColumnIndex ?? 0) + 1 });
        return;
      }
      case "updateSheetProperties": {
        const o = g.properties ?? {};
        const hedef = sek(o.sheetId);
        if (!hedef) throw red();
        if (o.gridProperties?.frozenRowCount !== undefined) hedef.yapi.donuk = o.gridProperties.frozenRowCount;
        if (o.title) {
          if (d.sekmeler.some((x) => x !== hedef && x.ad === o.title)) throw red();
          hedef.ad = o.title;
        }
        return;
      }
      case "createDeveloperMetadata": {
        const m = g.developerMetadata ?? {};
        if (!m.metadataKey) throw red();
        const harita = m.location?.spreadsheet ? d.meta : sek(m.location?.sheetId)?.yapi.meta;
        if (!harita || m.metadataKey in harita) throw red();
        harita[m.metadataKey] = m.metadataValue ?? "";
        return;
      }
      case "updateDeveloperMetadata": {
        const f = g.dataFilters?.[0]?.developerMetadataLookup;
        const deger = g.developerMetadata?.metadataValue;
        if (!f?.metadataKey || deger === undefined || !(f.metadataKey in d.meta)) throw red();
        d.meta[f.metadataKey] = deger;
        return;
      }
      default:
        throw at("istek_yok", { tur });
    }
  }

  /**
   * The one way a write goes: reload when the counter moved, work on a copy, ONE commit (the changed parts, the workbook
   * document when its sizes or dressing changed, the history line, the counter with a precondition on the counter). If
   * another writer got in between, the commit is refused whole; this tries once more from a fresh reload, then says
   * `yeniden_dene`.
   */
  const degistir = (ortam, dosya, kim, islem, ozet, uygula) => sar(() => kilitli(ortam, () => degistirIc(ortam, dosya, kim, islem, ozet, uygula)));

  /**
   * `degistir` inside the caller's turn (the lock is held). `ek` = { yazmalar(kok, c), bitti(c) }: further writes of the same
   * commit (built from the freshly loaded state) and what to do to the memory when it went through.
   */
  async function degistirIc(ortam, dosya, kim, islem, ozet, uygula, ek = null) {
    for (let deneme = 0; deneme < 2; deneme++) {
      const c = await yukle(ortam);
      // maintenance: asked from the same loaded state whose counter the commit is bound to, so no write slips past it
      if (c.bakim) throw at("bakimda");
      const d = dosyaAl(c, dosya);
      const t = taslakAl(d);
      uygula(t, c);
      const damga = JSON.stringify(dosyaAlanlari(t));
      const dosyaDegisti = damga !== d.damga;
      // 17-S-07 (kept): an ordinary edit stays IN PLACE: the changed parts under the names the pointer says (the pointed version, or today's
      // names where it names none), the history line, the counter. No new version, the pointer untouched: the same writes as release 2.17.
      const yerinde = (kok) => {
        const w = [];
        for (const s of t.sekmeler) {
          const parcaSayisi = Math.ceil(s.hucre.length / PARCA_SATIR);
          for (const p of [...s.kirli].sort((x, z) => x - z)) if (p < parcaSayisi) w.push({ update: { name: `${kok}/ortam/${ortam}/tablo/${dosya}~${s.sekmeId}${parcaSurumEki(c, dosya, s.sekmeId)}~${p}`, fields: alanlarYaz(parcaYaz(t, s, p)) } });
        }
        if (dosyaDegisti) w.push({ update: { name: `${kok}/ortam/${ortam}/tabloDosya/${dosya}`, fields: alanlarYaz(dosyaAlanlari(t)) } });
        w.push({ update: { name: `${kok}/ortam/${ortam}/gecmis/${randomUUID()}`, fields: alanlarYaz({ zaman: saat().toISOString(), kim: String(kim ?? ""), dosya, sekmeId: [...t.sekmeIdleri].join(","), islem, ...ozet, hucreSayisi: t.hucreSayisi }) } });
        if (ek) w.push(...ek.yazmalar(kok, c));
        return w;
      };
      const ornek = yerinde("x");
      // 19-S-04: only a write that does NOT fit one commit (400 writes or 9 MB, the door's counter included) goes the versioned way
      const siger = ornek.length + 2 < sinirlar.yazma && JSON.stringify(ornek).length + 2000 <= sinirlar.bayt;
      let y;
      let plan = null;
      if (siger) {
        let surumSirasi = -1;
        y = await kapi.yazdir((kok) => {
          const w = yerinde(kok);
          surumSirasi = w.length;
          const belge = `${kok}/ortam/${ortam}/tabloDurum/surum`;
          w.push(c.zaman ? { transform: { document: belge, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: c.zaman } } : { update: { name: belge, fields: { n: { integerValue: "1" } } }, currentDocument: { exists: false } });
          return w;
        });
        if (y.ok) y = { ...y, surumSirasi };
      } else {
        plan = surumPlani(ortam, c, t.sekmeler.filter((s) => s.kirli.size > 0).map((s) => [dosya, s]));
        y = await surumluYaz(ortam, c, plan, (kok) => {
          const w = [];
          if (dosyaDegisti) w.push({ update: { name: `${kok}/ortam/${ortam}/tabloDosya/${dosya}`, fields: alanlarYaz(dosyaAlanlari(t)) } });
          w.push({ update: { name: `${kok}/ortam/${ortam}/gecmis/${randomUUID()}`, fields: alanlarYaz({ zaman: saat().toISOString(), kim: String(kim ?? ""), dosya, sekmeId: [...t.sekmeIdleri].join(","), islem, ...ozet, hucreSayisi: t.hucreSayisi }) } });
          if (ek) w.push(...ek.yazmalar(kok, c));
          return w;
        });
      }
      if (y.ok) {
        const bitti = { ad: t.ad, locale: t.locale, saatDilimi: t.saatDilimi, meta: t.meta, damga, sekmeler: t.sekmeler.map(({ klon, kirli, ...s }) => s) };
        c.dosyalar.set(dosya, bitti);
        ek?.bitti(c);
        c.surum += 1;
        c.zaman = y.sonuclar[y.surumSirasi]?.updateTime ?? "?"; // unknown: the next read reloads
        if (plan) await planiBitir(ortam, c, plan);
        return { ok: true, surum: c.surum };
      }
      if (y.kod !== "cakisma") return y;
      onbellek.set(ortam, null); // somebody else wrote: our memory is stale, start again from the database
    }
    throw at("yeniden_dene");
  }

  // ---------- versioned parts (19-S-04) ----------

  /**
   * The parts of the given tabs ([dosya, sekme] pairs) under each tab's NEXT version number (one past every version there is, pointed or
   * not, so a dead writer's leftovers are never written over), the pointer text with those tabs moved, and the old versions to remove after
   * the pointer has moved: every version of a tab except the new one and the one just replaced.
   */
  function surumPlani(ortam, c, sekmeler) {
    const parcalar = [];
    const yeniIsaret = new Map(c.isaret);
    const silinecek = [];
    const bosYazilar = []; // today's-names parts of a tab that is pointed for the first time: marked empty in the pointer's own commit
    const surumler = new Map(); // tab → { yeni, onceki }
    for (const [dosya, s] of sekmeler) {
      const adet = Math.ceil(s.hucre.length / PARCA_SATIR);
      if (adet === 0) continue; // nothing to put: the tab's parts are not read (its workbook document says no part)
      const tab = `${dosya}~${s.sekmeId}`;
      const var_ = c.mevcut.get(tab) ?? new Map();
      const yeni = Math.max(0, c.isaret.get(tab) ?? 0, ...var_.keys()) + 1;
      if (yeni > 999_999_999) throw at("tablo_bozuk", { neden: "surum_sinir" });
      const onceki = c.isaret.get(tab);
      for (let p = 0; p < adet; p++) parcalar.push([`tablo/${tab}~v${yeni}~${p}`, parcaYaz(null, s, p)]);
      yeniIsaret.set(tab, yeni);
      surumler.set(tab, { yeni, onceki, adet });
      if (onceki === undefined) {
        // the first versioned write of a tab that still has today's names: those parts are about to be stale. In the SAME commit as the
        // pointer each is overwritten with the empty mark `{ bos: true }`: 2.17 and later never read them (the pointer names a version),
        // a reader before 2.17 skips a mark and then misses the part, so it refuses (`tablo_bozuk`) and never serves old rows as current
        const eski = c.dosyalar.get(dosya)?.sekmeler.find((x) => x.sekmeId === s.sekmeId);
        for (let p = 0; p < Math.ceil((eski?.hucre.length ?? 0) / PARCA_SATIR); p++) bosYazilar.push([`tablo/${tab}~${p}`, { bos: true }]);
      }
      for (const [v, parcaKumesi] of var_) if (v !== onceki) for (const p of parcaKumesi) silinecek.push(`ortam/${ortam}/tablo/${tab}~v${v}~${p}`);
    }
    return { parcalar, bosYazilar, yeniIsaret, isaretMetni: parcalar.length ? JSON.stringify(Object.fromEntries(yeniIsaret)) : null, silinecek, surumler };
  }

  /**
   * Writes the plan's parts, then the rest of the write with the pointer and the counter in the LAST commit (a precondition on the
   * counter's stamp). `son(kok)` = the writes that go with the pointer (workbook documents, history, extras). The parts are created
   * (`exists: false`): a number somebody else used is refused, never written over. Small writes are ONE commit; a write over the
   * commit limits sends its parts first, in as many commits as needed. A write that stops before the last commit leaves only unpointed
   * parts, which no reader looks at. Returns the last commit's answer (+ `surumSirasi`), or the first refusal.
   */
  async function surumluYaz(ortam, c, plan, son) {
    const ad = (kok, a) => `${kok}/ortam/${ortam}/${a}`;
    const olustur = (kok, [a, alan]) => ({ update: { name: ad(kok, a), fields: alanlarYaz(alan) }, currentDocument: { exists: false } });
    const sayac = (kok) => {
      const belge = ad(kok, "tabloDurum/surum");
      if (plan.isaretMetni === null) return c.zaman ? { transform: { document: belge, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: c.zaman } } : { update: { name: belge, fields: { n: { integerValue: "1" } } }, currentDocument: { exists: false } };
      // the counter and the pointer in one write; the stamp is the precondition, so n is exactly c.surum + 1 when it goes through
      return c.zaman
        ? { update: { name: belge, fields: alanlarYaz({ n: c.surum + 1, parcaSurumu: plan.isaretMetni }) }, updateMask: { fieldPaths: ["n", "parcaSurumu"] }, currentDocument: { updateTime: c.zaman } }
        : { update: { name: belge, fields: alanlarYaz({ n: 1, parcaSurumu: plan.isaretMetni }) }, currentDocument: { exists: false } };
    };
    const boy = (alan) => Buffer.byteLength(JSON.stringify(alan)) + 400;
    const sonBoy = JSON.stringify(son("x")).length + 2000 + plan.bosYazilar.length * 400;
    const sonAdet = son("x").length + plan.bosYazilar.length + 1;
    // the parts, cut into commits that fit; the last cut travels with the rest when it still fits
    const dilimler = [];
    let dilim = [];
    let bayt = 0;
    for (const w of plan.parcalar) {
      if (dilim.length && (dilim.length + 1 >= sinirlar.yazma || bayt + boy(w[1]) > sinirlar.bayt)) {
        dilimler.push(dilim);
        dilim = [];
        bayt = 0;
      }
      dilim.push(w);
      bayt += boy(w[1]);
    }
    let birlikte = dilim;
    if (!(dilim.length + sonAdet < sinirlar.yazma && bayt + sonBoy <= sinirlar.bayt)) {
      if (dilim.length) dilimler.push(dilim);
      birlikte = [];
    }
    for (const d of dilimler) {
      const y = await kapi.yazdir((kok) => d.map((w) => olustur(kok, w)));
      if (!y.ok) return y;
    }
    let sira = -1;
    const y = await kapi.yazdir((kok) => {
      const w = [...birlikte.map((p) => olustur(kok, p)), ...son(kok), ...plan.bosYazilar.map(([a, alan]) => ({ update: { name: ad(kok, a), fields: alanlarYaz(alan) } }))];
      sira = w.length;
      w.push(sayac(kok));
      return w;
    });
    return y.ok ? { ...y, surumSirasi: sira } : y;
  }

  /**
   * After the pointer has moved: remembers the new state in the loaded copy and removes the old versions of the tabs just written. A removal
   * that fails is not an error (the next write of that tab removes them); only versioned parts can be named (`parcaSil` refuses anything else).
   */
  async function planiBitir(ortam, c, plan) {
    c.isaret = plan.yeniIsaret;
    for (const [tab, { yeni, adet }] of plan.surumler) {
      if (!c.mevcut.has(tab)) c.mevcut.set(tab, new Map());
      c.mevcut.get(tab).set(yeni, new Set(Array.from({ length: adet }, (_, p) => p)));
    }
    if (!plan.silinecek.length) return;
    let silindi = false;
    try {
      silindi = (await kapi.parcaSil(plan.silinecek)).ok === true;
    } catch {
      /* the next write of the tab removes them */
    }
    if (silindi) {
      // what is left of each tab: the new version and the one just replaced
      for (const [tab, { yeni, onceki }] of plan.surumler) c.mevcut.set(tab, new Map([...c.mevcut.get(tab)].filter(([v]) => v === yeni || v === onceki)));
    }
  }

  /**
   * `beklenen` is what the page's guard read right before this write. It is looked at again inside the write's turn (and
   * again when another running copy got in between): if somebody saved there in the meantime, nothing is written (`cakisma`).
   */
  const yazDeger = (ortam, dosya, kim, yazimlar, islem, beklenen) => {
    if (!Array.isArray(yazimlar) || yazimlar.length === 0 || yazimlar.length > ARALIK_AZAMI) return Promise.resolve({ ok: false, kod: "istek_bozuk" });
    return sar(async () => {
      await denetle(ortam, dosya);
      if (yazimlar.some((y) => !y || typeof y.aralik !== "string") || !beklenenUygun(beklenen)) throw at("istek_bozuk");
      // the fingerprint covers what is written: a hash of one cell never licenses a write of another (R-42)
      if (beklenen && !yazimlar.every((y) => yazimKapsandiMi(beklenen.r, y.aralik, y.degerler))) throw at("istek_bozuk");
      return degistir(ortam, dosya, kim, islem, { aralik: yazimlar.map((y) => y.aralik).join(" | ").slice(0, 500) }, (t) => {
        if (beklenen && beklenenOzeti(beklenen.r.map((r) => aralikOkut(t, r))) !== beklenen.h) throw at("cakisma");
        // every range is checked before the first cell changes: all or nothing
        const hazir = yazimlar.map((y) => [yazDenetle(t, y.aralik, y.degerler), y.degerler]);
        // without a fingerprint a cell that already holds something is never overwritten (R-21)
        if (!beklenen && hazir.some(([h, v]) => doluHucreVar(h, v))) throw at("istek_bozuk");
        for (const [h, v] of hazir) yazUygula(t, h, v);
      });
    });
  };

  /**
   * Takes `adet` numbers of a series from the NUMARALAR tab of the connection file: the row of this series (TÜR) holds the
   * highest number issued (TAVAN). The new ceiling is the larger of that and `en` (the highest number the page already
   * sees) plus `adet`; the answer is the new ceiling, so the numbers are `son - adet + 1 … son`. Taken in the same turn as
   * every write, so two devices never get the same number.
   */
  function numaraAl(ortam, dosya, kim, onek, adet, en) {
    return sar(async () => {
      await denetle(ortam, dosya);
      if (typeof onek !== "string" || !/^[A-Z]{1,3}$/.test(onek) || !Number.isInteger(adet) || adet < 1 || adet > 50 || !Number.isInteger(en) || en < 0) throw at("numara_istegi_gecersiz");
      let son = 0;
      const y = await degistir(ortam, dosya, kim, "numara", { onek }, (t) => {
        const s = sekmeBul(t, "NUMARALAR");
        const baslik = s?.hucre[0] ?? [];
        const turKol = baslik.findIndex((h) => baslikKatla(h) === "TUR");
        const tavanKol = baslik.findIndex((h) => baslikKatla(h) === "TAVAN");
        if (!s || turKol < 0 || tavanKol < 0) throw at("numara_sekmesi_yok");
        const var_ = s.hucre.findIndex((r, i) => i > 0 && baslikKatla(r?.[turKol]) === onek);
        const satir = var_ > 0 ? var_ : kes(s.hucre).length;
        son = Math.max(var_ > 0 ? Number(String(s.hucre[var_][tavanKol] ?? "").replace(/\D/g, "")) || 0 : 0, en) + adet;
        if (satir >= s.satir) s.satir = satir + 1;
        const hucreler = satirAl(s, satir);
        while (hucreler.length <= Math.max(turKol, tavanKol)) hucreler.push("");
        if (var_ <= 0) hucreler[turKol] = onek;
        hucreler[tavanKol] = son;
        t.sekmeIdleri.add(s.sekmeId);
        t.hucreSayisi += var_ > 0 ? 1 : 2;
      });
      return y.ok ? { ok: true, son } : y;
    });
  }

  async function duzenle(ortam, dosya, kim, istekler) {
    return sar(async () => {
      await denetle(ortam, dosya);
      if (!Array.isArray(istekler) || istekler.length === 0 || istekler.length > ARALIK_AZAMI || istekler.some((i) => !i || typeof i !== "object" || Object.keys(i).length !== 1)) throw at("istek_bozuk");
      // SAFETY: a request that removes rows, columns, tabs or anything else is refused before it is looked at further
      for (const i of istekler) {
        const [tur] = Object.keys(i);
        if (/delete|remove|trash/i.test(tur)) throw at("silme_yasak", { tur });
      }
      for (const i of istekler) {
        const [tur] = Object.keys(i);
        if (!ISTEK_TURLERI.includes(tur)) throw at("istek_yok", { tur });
      }
      return degistir(ortam, dosya, kim, "duzenle", { istek: istekler.map((i) => Object.keys(i)[0]).join(",") }, (t) => {
        let sonraki = Math.max(0, ...t.sekmeler.map((s) => s.sekmeId)) + 1;
        for (const i of istekler) istekUygula(t, i, () => sonraki++);
      });
    });
  }

  // ---------- a whole workbook (the one-time import, araclar/ice-aktar.mjs; no route of the service reaches it) ----------

  /** A workbook as the store keeps it, or not: checked before anything is written. */
  const kitapUygun = (k) =>
    !!k && typeof k.ad === "string" && Array.isArray(k.sekmeler) && k.sekmeler.length > 0
    && k.sekmeler.every((s) => s && Number.isInteger(s.sekmeId) && typeof s.ad === "string" && s.ad !== "" && Array.isArray(s.hucre) && s.hucre.every(Array.isArray) && s.yapi && typeof s.yapi === "object")
    && new Set(k.sekmeler.map((s) => s.sekmeId)).size === k.sekmeler.length && new Set(k.sekmeler.map((s) => s.ad)).size === k.sekmeler.length;

  /**
   * Writes whole workbooks (Map dosya → workbook), inside the caller's turn. An existing tab is replaced; nothing is
   * removed. New parts go first; the workbook documents, the empty marks of parts no longer used, the history lines and
   * the counter go LAST and together, so a reader never meets a list that asks for parts that are not there. When all
   * of it fits in one commit it is one commit: all or nothing.
   */
  async function kitaplariYaz(ortam, kim, kitaplar, islem) {
    try {
      for (let deneme = 0; deneme < 2; deneme++) {
        const c = await yukle(ortam);
        // 19-S-04: every tab goes out whole under its next version number; nothing of the old versions is touched until the pointer has moved
        const sekmeler = [];
        const son = [];
        for (const [dosya, yeni] of kitaplar) {
          for (const s of yeni.sekmeler) sekmeler.push([dosya, s]);
          son.push([`tabloDosya/${dosya}`, dosyaAlanlari(yeni)]);
          son.push([`gecmis/${randomUUID()}`, { zaman: saat().toISOString(), kim: String(kim ?? ""), dosya, sekmeId: yeni.sekmeler.map((s) => s.sekmeId).join(","), islem, hucreSayisi: yeni.sekmeler.reduce((n, s) => n + s.hucre.reduce((m, r) => m + r.length, 0), 0) }]);
        }
        const plan = surumPlani(ortam, c, sekmeler);
        const y = await surumluYaz(ortam, c, plan, (kok) => son.map(([a, alan]) => ({ update: { name: `${kok}/ortam/${ortam}/${a}`, fields: alanlarYaz(alan) } })));
        if (y.ok) {
          // the memory is dropped below, so only the clean-up is left to do
          await planiBitir(ortam, c, plan);
          return;
        }
        if (y.kod !== "cakisma") throw at(y.kod, y.kalan !== undefined ? { kalan: y.kalan } : {});
        onbellek.set(ortam, null);
      }
      throw at("yeniden_dene");
    } finally {
      onbellek.set(ortam, null); // whatever happened, the next read comes from the database
    }
  }

  const yazilanOzet = (k) => ({ ad: k.ad, tablolar: k.sekmeler.map((s) => ({ ad: s.ad, sekmeId: s.sekmeId, satirSayisi: s.satir, sutunSayisi: s.sutun, doluSatir: kes(s.hucre).length, ozet: ozetle(s.hucre) })) });

  /** The one-time import: writes one workbook whole. */
  function dosyaYaz(ortam, dosya, kim, yeni) {
    return sar(async () => {
      await denetle(ortam, dosya);
      if (!kitapUygun(yeni)) throw at("kitap_bozuk");
      return kilitli(ortam, async () => {
        await kitaplariYaz(ortam, kim, new Map([[dosya, yeni]]), "ice_aktar");
        return { ok: true, ...yazilanOzet(yeni) };
      });
    });
  }

  // ---------- the new year's expense ledger (opened by the relay itself; task 1.19) ----------

  const rolKucuk = (x) => String(x ?? "").trim().toLowerCase();
  /** The id of a ledger this route made: the page recognises it by this shape (src/sema/masraf.ts, PROGRAM_DEFTERI). */
  const defterKimligi = (yil) => `masraf-${yil}-${randomBytes(6).toString("hex")}`;
  const DEFTER_KIMLIK_DESENI = /^masraf-(\d{4})-[0-9a-f]{12}$/;
  const defterAdi = (yil) => `${yil}-MASRAF DEFTERİ`;

  /** Column numbers of the named headings of row 1 of a tab (compared the way the program compares headings); -1 for a missing one. */
  const sutunlar = (s, adlar) => {
    const baslik = s?.hucre[0] ?? [];
    return adlar.map((a) => baslik.findIndex((h) => baslikKatla(h) === a));
  };
  const rolSatirlari = (s, rolSutun, rol) => (s?.hucre ?? []).flatMap((r, i) => (i > 0 && rolKucuk(r?.[rolSutun]) === rol ? [i] : []));

  /**
   * Opens the expense ledger of `yil` for any signed-in member: ONE new workbook with the newest ledger's tabs, headings and
   * dressing and no data rows, registered in the office settings file (TABLOLAR and SEKMELER rows shaped like the older
   * year's) and in the record of ids the allow-list accepts, all in the same commit. The year must be the relay clock's
   * Istanbul year or the one before or after. A ledger that is already registered is answered, not made again.
   *
   * Nothing is ever removed: the workbook is written first and is harmless (not registered, so not reachable) until the
   * registration commit; if that step fails, the next call registers the workbook that is already there instead of making
   * another one. The whole thing runs inside the environment's turn, so two calls end with one ledger.
   */
  function masrafDefteriAc(ortam, kim, yil, baglanti) {
    return sar(async () => {
      ortamDenetle(ortam);
      const buYil = Number(istanbulAn(saat()).gun.slice(0, 4));
      if (!Number.isInteger(yil) || Math.abs(yil - buYil) > 1) throw at("masraf_yili_gecersiz");
      if (typeof baglanti !== "string" || !baglanti) throw at("masraf_defteri_baglanti_yok");
      const rol = `masraf:${yil}`;
      return kilitli(ortam, async () => {
        const c = await yukle(ortam);
        if (c.bakim) throw at("bakimda");
        const ayarlar = dosyaAl(c, baglanti);
        const tablolarSekmesi = sekmeBul(ayarlar, "TABLOLAR");
        const sekmelerSekmesi = sekmeBul(ayarlar, "SEKMELER");
        if (!tablolarSekmesi || !sekmelerSekmesi) throw at("masraf_defteri_baglanti_yok");
        const [tRol, tId, tAd, tYil] = sutunlar(tablolarSekmesi, ["ROL", "DOSYA ID", "AD", "YIL"]);
        const [sRol, sSayfa, sVeri] = sutunlar(sekmelerSekmesi, ["DOSYA ROL", "SHEET ID", "VERI BASLANGICI"]);
        if (tRol < 0 || tId < 0 || sRol < 0 || sSayfa < 0) throw at("masraf_defteri_baglanti_yok");
        const mevcut = (satirlar, d) => ({ id: String(satirlar[d]?.[tId] ?? ""), ad: String(satirlar[d]?.[tAd] ?? defterAdi(yil)) });
        const varsa = rolSatirlari(tablolarSekmesi, tRol, rol);
        if (varsa.length > 0) return { ok: true, ...mevcut(tablolarSekmesi.hucre, varsa[0]), acildi: false };

        // the newest ledger already registered is the pattern
        const kaynakSatiri = tablolarSekmesi.hucre
          .map((r, i) => ({ r, i, y: /^masraf:(\d{4})$/.exec(rolKucuk(r?.[tRol]))?.[1] }))
          .filter((x) => x.i > 0 && x.y && c.dosyalar.has(String(x.r?.[tId] ?? "")))
          .sort((a, b) => Number(b.y) - Number(a.y))[0];
        if (!kaynakSatiri) throw at("masraf_defteri_kaynak_yok");
        const kaynakRol = rolKucuk(kaynakSatiri.r[tRol]);
        const kaynak = c.dosyalar.get(String(kaynakSatiri.r[tId]));
        const sekmeSatirlari = rolSatirlari(sekmelerSekmesi, sRol, kaynakRol);

        // a workbook of an earlier attempt that did not get registered is used again, never a second one
        const ad = defterAdi(yil);
        let id = [...c.dosyalar.entries()].filter(([k, d]) => DEFTER_KIMLIK_DESENI.exec(k)?.[1] === String(yil) && d.ad === ad).map(([k]) => k).sort()[0];
        if (!id) {
          id = defterKimligi(yil);
          const yeni = {
            ad,
            locale: kaynak.locale,
            saatDilimi: kaynak.saatDilimi,
            meta: { ...kaynak.meta },
            sekmeler: kaynak.sekmeler.map((s) => {
              const k = sekmeSatirlari.find((i) => String(sekmelerSekmesi.hucre[i]?.[sSayfa]) === String(s.sekmeId));
              const bas = Math.max(1, (k !== undefined && sVeri >= 0 ? Number(sekmelerSekmesi.hucre[k]?.[sVeri]) : 2) - 1 || 1);
              return { sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satir: Math.max(s.satir, bas + 1), sutun: s.sutun, hucre: s.hucre.slice(0, bas).map((r) => [...r]), yapi: structuredClone(s.yapi) };
            }),
          };
          if (!kitapUygun(yeni)) throw at("kitap_bozuk");
          await kitaplariYaz(ortam, kim, new Map([[id, yeni]]), "masraf_defteri_ac");
        }

        // the commit point: the registration rows and the record of the allow-list, together with the counter
        const sonuc = await (async () => {
          try {
            return await degistirIc(
              ortam,
              baglanti,
              kim,
              "masraf_defteri_kayit",
              { yil: String(yil) },
              (t) => {
                const T = sekmeBul(t, "TABLOLAR");
                const S = sekmeBul(t, "SEKMELER");
                const baskasi = rolSatirlari(T, tRol, rol)[0];
                // another running copy registered it between our look and our commit: that one stands
                if (baskasi !== undefined) throw Object.assign(new Error("var"), { mevcut: mevcut(T.hucre, baskasi) });
                const ekle = (sekme, satir) => {
                  const hedef = kes(sekme.hucre).length;
                  if (hedef >= sekme.satir) sekme.satir = hedef + 1;
                  const h = satirAl(sekme, hedef);
                  satir.forEach((v, j) => {
                    while (h.length <= j) h.push("");
                    h[j] = v;
                  });
                  t.sekmeIdleri.add(sekme.sekmeId);
                  t.hucreSayisi += satir.length;
                };
                const kopyaSatir = (r, degis) => {
                  const k = [...r];
                  for (const [sutun, v] of degis) if (sutun >= 0) k[sutun] = v;
                  return k;
                };
                ekle(T, kopyaSatir(kaynakSatiri.r, [[tRol, rol], [tId, id], [tAd, ad], [tYil, typeof kaynakSatiri.r[tYil] === "number" ? yil : String(yil)]]));
                for (const i of sekmeSatirlari) ekle(S, kopyaSatir(sekmelerSekmesi.hucre[i], [[sRol, rol]]));
              },
              {
                yazmalar: (kok, taze) => [{ update: { name: `${kok}/ortam/${ortam}/tabloDurum/acilan`, fields: alanlarYaz({ json: JSON.stringify(Object.fromEntries([...[...taze.acilan].map((x) => [x, {}]), [id, { yil, kim: String(kim ?? ""), zaman: saat().toISOString() }]])) }) } }],
                bitti: (taze) => taze.acilan.add(id),
              },
            );
          } catch (e) {
            if (e?.mevcut) return { var: e.mevcut };
            throw e;
          }
        })();
        if (sonuc.var) return { ok: true, ...sonuc.var, acildi: false };
        if (!sonuc.ok) return sonuc;
        return { ok: true, id, ad, acildi: true };
      });
    });
  }

  /** The configured allow-list plus the workbooks this relay opened (for the backup service); undefined when every workbook is allowed. */
  async function izinliListe(ortam, liste) {
    if (!Array.isArray(liste)) return undefined;
    return [...liste, ...(await yukle(ortam)).acilan];
  }

  // ---------- for the backup service (yedek.mjs) ----------

  /** A restore: the workbooks of a backup, written whole. Allowed during maintenance; no route of the page reaches it directly. */
  function geriYaz(ortam, kim, kitaplar) {
    return sar(async () => {
      for (const [dosya, k] of kitaplar) {
        await denetle(ortam, dosya);
        if (!kitapUygun(k)) throw at("kitap_bozuk");
      }
      return kilitli(ortam, async () => {
        await kitaplariYaz(ortam, kim, kitaplar, "geri_yukle");
        return { ok: true };
      });
    });
  }

  /** Every workbook of the environment as it stands at one moment. Throws `.tablo` like the inner functions. */
  function anlik(ortam) {
    return kilitli(ortam, async () => {
      ortamDenetle(ortam);
      for (let deneme = 0; deneme < 3; deneme++) {
        const c = await yukle(ortam);
        const s = await surumOku(ortam);
        // unchanged while it was being read: the parts belong together
        if (s.n === c.surum && s.zaman === c.zaman) return new Map(c.dosyalar);
      }
      throw at("yeniden_dene");
    });
  }

  /** Would writing these workbooks still fit under today's write ceiling? Throws `gunluk_sinir` when not. */
  async function yerVarMi(ortam, kitaplar) {
    const c = await yukle(ortam);
    let gereken = GERI_YUKLEME_PAYI;
    for (const [dosya, k] of kitaplar) {
      const eski = (c.dosyalar.get(dosya)?.sekmeler ?? []).reduce((n, s) => n + Math.ceil(s.hucre.length / PARCA_SATIR), 0);
      const yeni = k.sekmeler.reduce((n, s) => n + Math.ceil(s.hucre.length / PARCA_SATIR), 0);
      // the new parts, the removal of the versions this write leaves behind (a removal counts like a write), the documents
      gereken += eski + yeni + 3;
    }
    const { kalan } = await kapi.kotaTazele();
    if (kalan < gereken) throw at("gunluk_sinir", { kalan });
  }

  /** For the data-health card: when something was last written and how many rows each tab holds (headings not counted). */
  async function ozet(ortam) {
    ortamDenetle(ortam);
    const c = await yukle(ortam);
    const s = await surumOku(ortam);
    const tablolarListesi = [...c.dosyalar.values()].flatMap((d) => d.sekmeler.filter((x) => !gizliSekmeMi(x.ad)).map((x) => ({ kitap: d.ad, ad: x.ad, satir: Math.max(0, kes(x.hucre).length - 1) })));
    return { sonYazma: s.zaman, tablolar: tablolarListesi, bakim: await bakimBelgesi(ortam) };
  }

  async function bakimOku(ortam) {
    ortamDenetle(ortam);
    return bakimBelgesi(ortam);
  }

  /** Switches maintenance on or off. The counter goes up in the same commit, so every copy of the service sees it. */
  function bakimAyarla(ortam, kim, acik, neden = "") {
    return sar(async () => {
      ortamDenetle(ortam);
      return kilitli(ortam, async () => {
        for (let deneme = 0; deneme < 3; deneme++) {
          const s = await surumOku(ortam);
          const zaman = saat().toISOString();
          const y = await kapi.yazdir((kk) => {
            const belge = `${kk}/ortam/${ortam}/tabloDurum/surum`;
            return [
              { update: { name: `${kk}/ortam/${ortam}/tabloDurum/bakim`, fields: alanlarYaz({ acik: acik === true, neden: acik ? neden : "", kim: String(kim ?? ""), zaman }) } },
              { update: { name: `${kk}/ortam/${ortam}/gecmis/${randomUUID()}`, fields: alanlarYaz({ zaman, kim: String(kim ?? ""), islem: acik ? "bakim_ac" : "bakim_kapat" }) } },
              s.zaman ? { transform: { document: belge, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: s.zaman } } : { update: { name: belge, fields: { n: { integerValue: "1" } } }, currentDocument: { exists: false } },
            ];
          });
          onbellek.set(ortam, null);
          if (y.ok) return { ok: true };
          if (y.kod !== "cakisma") return y;
        }
        throw at("yeniden_dene");
      });
    });
  }


  /** One team photo by its id (contract C-foto): `{ ok: true, foto }` or `{ ok: false, kod: "foto_yok" }`. An id of the wrong shape never reaches the database; a record that is not a small picture is not served. */
  function fotoOku(ortam, id) {
    return sar(async () => {
      ortamDenetle(ortam);
      if (typeof id !== "string" || !FOTO_KIMLIGI.test(id)) return { ok: false, kod: "foto_yok" };
      const s = await kapi.belge(`ortam/${ortam}/ekipFoto/${id}`);
      if (!s.ok) throw dbHata(s);
      const foto = s.yok ? null : degerOku(s.belge.fields?.foto);
      return fotoCoz(foto) ? { ok: true, foto } : { ok: false, kod: "foto_yok" };
    });
  }

  /**
   * Stores one team photo as its own record (19-S-05): the record is CREATED, never written over; an id that is already there must hold
   * this very picture (the same picture always has the same id, so a repeated move finds it). It is read back and compared before it is
   * reported stored: a record that cannot be read back is `foto_okunamadi`, and nothing refers to it yet.
   */
  function fotoYaz(ortam, id, foto) {
    return sar(async () => {
      ortamDenetle(ortam);
      if (typeof id !== "string" || !FOTO_KIMLIGI.test(id) || !fotoCoz(foto)) throw at("foto_bozuk");
      const y = await kapi.yazdir((kk) => [{ update: { name: `${kk}/ortam/${ortam}/ekipFoto/${id}`, fields: alanlarYaz({ foto }) }, currentDocument: { exists: false } }]);
      if (!y.ok && y.kod !== "cakisma") throw at(y.kod, y.durum ? { durum: y.durum } : {});
      const o = await fotoOku(ortam, id);
      if (!o.ok || o.foto !== foto) throw at(y.ok ? "foto_okunamadi" : "foto_cakisma");
      return { ok: true, id, yeni: y.ok };
    });
  }

  /** Every team photo record of the environment (a Map id → data URL), for a backup. A record that is not a small picture is left out. Throws `.tablo` like `anlik`. */
  async function fotolariOku(ortam) {
    ortamDenetle(ortam);
    const cikti = new Map();
    for (const b of await koleksiyon(ortam, "ekipFoto")) {
      const foto = b.alan.foto;
      if (FOTO_KIMLIGI.test(b.id) && fotoCoz(foto)) cikti.set(b.id, foto);
    }
    return cikti;
  }

  /** A restore writes the photo records of a backup back (new or the same id overwritten, nothing removed), a few at a time. */
  function fotolariYaz(ortam, fotolar) {
    return sar(async () => {
      ortamDenetle(ortam);
      for (const [id, foto] of fotolar) if (!FOTO_KIMLIGI.test(id) || !fotoCoz(foto)) throw at("kitap_bozuk");
      return kilitli(ortam, async () => {
        const liste = [...fotolar];
        for (let i = 0; i < liste.length; i += 50) {
          const y = await kapi.yazdir((kk) => liste.slice(i, i + 50).map(([id, foto]) => ({ update: { name: `${kk}/ortam/${ortam}/ekipFoto/${id}`, fields: alanlarYaz({ foto }) } })));
          if (!y.ok) throw at(y.kod, y.durum ? { durum: y.durum } : {});
        }
        return { ok: true, yazilan: liste.length };
      });
    });
  }

  // ---------- drafts of a case (2.29): one record each, never removed (an unwanted one is marked `arsiv`) ----------

  /** ortam → Map id → what a list shows. Read from the database once, then kept by this relay's own writes (one instance, docs/BAKIM.md). */
  const taslakDizini = new Map();
  const taslakAlanlari = (a) => ({ sahip: String(a.sahip ?? ""), dosyaNo: String(a.dosyaNo ?? ""), ad: String(a.ad ?? ""), guncel: String(a.guncel ?? ""), surum: Number(a.surum) || 0, arsiv: a.arsiv === true, kayit: String(a.kayit ?? "") });
  const taslakOzeti = (id, { kayit: _kayit, ...kalan }) => ({ id, ...kalan });
  const taslakYolu = (ortam, id) => `ortam/${ortam}/taslak/${id}`;
  async function taslakBelgesi(ortam, id) {
    const s = await kapi.belge(taslakYolu(ortam, id));
    if (!s.ok) throw dbHata(s);
    return s.yok ? null : { ...taslakAlanlari(degerOku({ mapValue: { fields: s.belge.fields ?? {} } })), zaman: s.belge.updateTime ?? null };
  }

  /** Every draft record of the environment (a Map id → record), for a backup. A record that is not a draft is left out. Throws `.tablo` like `anlik`. */
  async function taslaklariOku(ortam) {
    ortamDenetle(ortam);
    const cikti = new Map();
    for (const b of await koleksiyon(ortam, "taslak")) {
      const v = taslakAlanlari(b.alan);
      if (TASLAK_KIMLIGI.test(b.id) && taslakKusuru(v) === null) cikti.set(b.id, v);
    }
    return cikti;
  }

  function taslakListe(ortam) {
    return sar(async () => {
      ortamDenetle(ortam);
      return kilitli(ortam, async () => {
        let dizin = taslakDizini.get(ortam);
        if (!dizin) {
          dizin = new Map([...(await taslaklariOku(ortam))].map(([id, v]) => [id, taslakOzeti(id, v)]));
          taslakDizini.set(ortam, dizin);
        }
        return { ok: true, taslaklar: [...dizin.values()] };
      });
    });
  }

  function taslakOku(ortam, id) {
    return sar(async () => {
      ortamDenetle(ortam);
      if (typeof id !== "string" || !TASLAK_KIMLIGI.test(id)) return { ok: false, kod: "taslak_yok" };
      const b = await taslakBelgesi(ortam, id);
      if (!b) return { ok: false, kod: "taslak_yok" };
      const { zaman: _zaman, ...kayit } = b;
      return { ok: true, kayit };
    });
  }

  /**
   * Saves one draft. `taban` is the version the page started from: when the record has moved on, nothing is written and the answer is
   * `cakisma` with where it stands. Only the writer of a draft writes it again. The same content sent again is the same save.
   */
  function taslakYaz(ortam, id, veri, taban) {
    return sar(async () => {
      ortamDenetle(ortam);
      if (typeof id !== "string" || !TASLAK_KIMLIGI.test(id) || !Number.isInteger(taban) || taban < 0) throw at("istek_bozuk");
      const kusur = taslakKusuru(veri);
      if (kusur) throw at(kusur);
      return kilitli(ortam, async () => {
        if ((await bakimBelgesi(ortam)).acik) throw at("bakimda");
        const once = await taslakBelgesi(ortam, id);
        if (once && once.sahip !== veri.sahip) throw at("taslak_baskasinin");
        if (once && once.kayit === veri.kayit && once.arsiv === veri.arsiv) return { ok: true, surum: once.surum, guncel: once.guncel };
        if (once && once.surum !== taban) return { ok: false, kod: "cakisma", surum: once.surum, guncel: once.guncel };
        const yeni = { ...taslakAlanlari(veri), surum: (once ? once.surum : taban) + 1 };
        const y = await kapi.yazdir((kk) => [{ update: { name: `${kk}/${taslakYolu(ortam, id)}`, fields: alanlarYaz(yeni) }, currentDocument: once ? { updateTime: once.zaman } : { exists: false } }]);
        if (!y.ok) throw at(y.kod, y.durum ? { durum: y.durum } : {});
        taslakDizini.get(ortam)?.set(id, taslakOzeti(id, yeni));
        return { ok: true, surum: yeni.surum, guncel: yeni.guncel };
      });
    });
  }

  /** A restore brings back the drafts of a backup that the database no longer has. One that is there is never written over: it is as new or newer. */
  function taslaklariEkle(ortam, taslaklar) {
    return sar(async () => {
      ortamDenetle(ortam);
      for (const [id, v] of taslaklar) if (!TASLAK_KIMLIGI.test(id) || taslakKusuru(v)) throw at("kitap_bozuk");
      return kilitli(ortam, async () => {
        const var_ = await taslaklariOku(ortam);
        const eksik = [...taslaklar].filter(([id]) => !var_.has(id));
        // a few at a time: a commit has a size limit and a draft can be long
        for (let i = 0; i < eksik.length; i += 15) {
          const y = await kapi.yazdir((kk) => eksik.slice(i, i + 15).map(([id, v]) => ({ update: { name: `${kk}/${taslakYolu(ortam, id)}`, fields: alanlarYaz(taslakAlanlari(v)) }, currentDocument: { exists: false } })));
          if (!y.ok) throw at(y.kod, y.durum ? { durum: y.durum } : {});
        }
        // read afresh the next time somebody asks
        taslakDizini.set(ortam, null);
        return { ok: true, yazilan: eksik.length };
      });
    });
  }

  const DURUM_ADI = /^[a-z]{1,20}$/;
  const durumYolu = (ortam, ad) => {
    ortamDenetle(ortam);
    if (!DURUM_ADI.test(ad) || ad === "surum" || ad === "bakim") throw at("istek_bozuk");
    return `ortam/${ortam}/tabloDurum/${ad}`;
  };

  /** One small record kept beside the tables, with the stamp a later write is bound to. */
  function durumOku(ortam, ad) {
    return sar(async () => {
      const s = await kapi.belge(durumYolu(ortam, ad));
      if (!s.ok) throw dbHata(s);
      if (s.yok) return { ok: true, veri: null, zaman: null };
      let veri = null;
      try {
        veri = JSON.parse(degerOku(s.belge.fields?.json) ?? "null");
      } catch {
        /* an unreadable record is treated as empty */
      }
      return { ok: true, veri, zaman: s.belge.updateTime ?? null };
    });
  }

  /** Writes it only if it is still as it was read (`zaman` null: only if it does not exist yet), else `cakisma`. */
  function durumYaz(ortam, ad, veri, zaman) {
    return sar(async () => {
      const yol = durumYolu(ortam, ad);
      const y = await kapi.yazdir((kk) => [{ update: { name: `${kk}/${yol}`, fields: alanlarYaz({ json: JSON.stringify(veri) }) }, currentDocument: zaman ? { updateTime: zaman } : { exists: false } }]);
      return y.ok ? { ok: true } : y;
    });
  }

  return {
    oku: (ortam, dosya, aralik) => okuCok(ortam, dosya, [aralik]),
    okuCok,
    yaz: (ortam, dosya, kim, aralik, degerler, beklenen) => yazDeger(ortam, dosya, kim, [{ aralik, degerler }], "yaz", beklenen),
    yazCok: (ortam, dosya, kim, yazimlar, beklenen) => yazDeger(ortam, dosya, kim, yazimlar, "yazCok", beklenen),
    numaraAl,
    bilgi,
    yapi,
    duzenle,
    ofis,
    dosyaYaz,
    masrafDefteriAc,
    izinliListe,
    geriYaz,
    anlik,
    yerVarMi,
    ozet,
    bakimOku,
    bakimAyarla,
    durumOku,
    durumYaz,
    fotoOku,
    fotoYaz,
    fotolariOku,
    fotolariYaz,
    taslakListe,
    taslakOku,
    taslakYaz,
    taslaklariOku,
    taslaklariEkle,
  };
}

// ---------- HTTP answers (the relay only does the plumbing) ----------

const DURUM = {
  giris_yok: 401,
  yonetici_degil: 403,
  silme_yasak: 403,
  tablo_izinli_degil: 403,
  masraf_yili_gecersiz: 400,
  masraf_defteri_kaynak_yok: 409,
  masraf_defteri_baglanti_yok: 409,
  yedek_yazilamadi: 403,
  yedek_klasoru_yok: 404,
  yedek_klasoru_copte: 409,
  yedek_yok: 404,
  yedek_bos: 409,
  yedek_ortam: 409,
  yedek_cok_buyuk: 413,
  yedek_bozuk: 422,
  yedek_dogrulanamadi: 502,
  yedek_once_alinamadi: 502,
  geri_yukleme_dogrulanamadi: 502,
  geri_yukleme_yarim: 502,
  onay_gerekli: 400,
  bakimda: 423,
  dosya_yok: 404,
  sekme_yok: 404,
  yeniden_dene: 409,
  cakisma: 409,
  numara_istegi_gecersiz: 400,
  numara_sekmesi_yok: 502,
  gunluk_sinir: 429,
  kota: 429,
  db_kota: 429,
  db_yok: 503,
  db_hata: 502,
  db_yetki_yok: 502,
  baglanti_yok: 502,
  tablo_bozuk: 502,
  istek_bozuk: 400,
  taslak_yok: 404,
  taslak_baskasinin: 403,
  taslak_buyuk: 413,
  foto_bozuk: 400,
  foto_okunamadi: 502,
  foto_cakisma: 409,
};

/** The answer status of a refusal code. */
export const yanitDurumu = (kod) => DURUM[kod] ?? 400;

/**
 * One request of the page → { durum, govde }. `alt` is the path after `/aktarici/db/tablo/`. Any signed-in team member
 * reads and writes; the backup routes are the relay's (yönetici only, aktarici.mjs).
 */
export async function tabloIstegi(deposu, { alt, yontem, kisi, yonetici, sorgu = new URLSearchParams(), govde = {}, baglantiDenetle = null, baglanti = null, yazimDonustur = null }) {
  if (!kisi) return { durum: 401, govde: { kod: "giris_yok" } };
  const bicim = (s) => {
    const { ok, ...gerisi } = s;
    return { durum: ok ? 200 : yanitDurumu(s.kod), govde: gerisi };
  };
  const g = govde && typeof govde === "object" && !Array.isArray(govde) ? govde : {};
  const ortam = yontem === "GET" ? (sorgu.get("ortam") ?? OFIS_ORTAMI) : (g.ortam ?? OFIS_ORTAMI);
  const dosya = yontem === "GET" ? (sorgu.get("dosya") ?? "") : g.dosya;
  const surum = Number.isInteger(g.surum) ? g.surum : undefined;
  if (yontem === "GET") {
    if (alt === "bilgi") return bicim(await deposu.bilgi(ortam, dosya));
    if (alt === "yapi") return bicim(await deposu.yapi(ortam, dosya));
    return { durum: 404, govde: { kod: "adres_yok" } };
  }
  if (yontem !== "POST") return { durum: 405, govde: { kod: "yontem_yok" } };
  switch (alt) {
    case "oku":
      return bicim(await deposu.okuCok(ortam, dosya, g.araliklar, surum));
    case "ofis":
      return bicim(await deposu.ofis(ortam, g.dosyalar, surum));
    case "yaz": {
      // the relay's own rule for the connection file's control tabs (audit R-01), asked before anything is stored
      const d = baglantiDenetle && Array.isArray(g.yazimlar) ? await baglantiDenetle({ tur: "yaz", ortam, dosya, yazimlar: g.yazimlar, yonetici }) : { ok: true };
      if (!d.ok) return { durum: d.durum ?? 403, govde: { kod: d.kod } };
      // 19-S-05: what the relay itself changes in an allowed write (a team picture becomes its own record) happens after the rule has judged it
      let yazimlar = g.yazimlar;
      if (yazimDonustur && Array.isArray(yazimlar)) {
        const t = await yazimDonustur({ ortam, dosya, yazimlar });
        if (!t.ok) return { durum: yanitDurumu(t.kod), govde: { kod: t.kod } };
        yazimlar = t.yazimlar;
      }
      return bicim(await deposu.yazCok(ortam, dosya, kisi, yazimlar, g.beklenen));
    }
    case "numara":
      // members take numbers (a new record needs one); the relay has already checked that the file is the connection file
      return bicim(await deposu.numaraAl(ortam, dosya, kisi, String(g.onek ?? "").trim().toUpperCase(), g.adet ?? 1, Number.isInteger(g.en) && g.en > 0 ? g.en : 0));
    case "masraf-defteri-ac":
      // any member; the year is checked against the relay's clock inside, the settings file is the one this relay is set up for
      return bicim(await deposu.masrafDefteriAc(ortam, kisi, g.yil, baglanti));
    case "duzenle": {
      const d = baglantiDenetle ? await baglantiDenetle({ tur: "duzenle", ortam, dosya, yazimlar: [], istekler: g.istekler, yonetici }) : { ok: true };
      if (!d.ok) return { durum: d.durum ?? 403, govde: { kod: d.kod } };
      return bicim(await deposu.duzenle(ortam, dosya, kisi, g.istekler));
    }
    default:
      return { durum: 404, govde: { kod: "adres_yok" } };
  }
}
