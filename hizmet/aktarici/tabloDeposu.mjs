// The tab store (docs/VERITABANI.md §8.6, stage 3a): the office's Google Sheets tables kept in the database AS THEY ARE
// (a tab = its rows of cells), answering the seven calls of the page's Sheets plug through the relay. The program does
// not change; only the plug behind it does.
//
// Layout (all under `ortam/<ortam>/`):
//   tablo/<dosya>~<sekmeId>~<parca>   one part of a tab: up to 250 rows as a JSON text (Firestore has no arrays of arrays)
//   tabloDosya/<dosya>                the workbook: name, locale, metadata and its tabs (sizes, part count, dressing)
//   tabloDurum/surum                  { n }: goes up with every write; a reader checks it before answering
//   gecmis/<auto id>                  one line per write
//
// SAFETY: nothing here deletes. A copy-in over an existing tab overwrites its documents; parts beyond the new size are
// overwritten with an empty marker `{ bos: true }`. `deleteDimension`, `deleteSheet` and every other request that would
// remove rows, columns or tabs is refused with `silme_yasak`. The program archives (SİLİNENLER) and never removes.
//
// The history line carries NO cell values for now (who, when, which tab and range, how many cells). The design's
// before/after comes with stage 3b.

import { createHash, randomUUID } from "node:crypto";
import { ORTAMLAR, alanlarYaz, degerOku } from "./veritabani.mjs";
import { yedekYaz } from "./yedek.mjs";

export const PARCA_SATIR = 250;
/** A part's JSON text may not pass this many bytes: Firestore's document limit is 1 MiB. */
export const PARCA_BAYT = 900_000;
/** Documents per commit while copying a workbook in (Firestore takes 500; the door adds its counter). */
const KOPYA_PARTI = 300;
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
/** The fields the page's own `bilgi` asks for (src/google/sheets.rest.ts): the copy-in asks the same. */
export const BILGI_ALANLARI = "properties.title,properties.locale,properties.timeZone,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))";
/** The fields the page's own `yapi` asks for. */
export const YAPI_ALANLARI = "developerMetadata,sheets(properties,protectedRanges,developerMetadata,data(rowData(values(dataValidation,userEnteredFormat.numberFormat))))";
const DOSYA_KIMLIK = /^[A-Za-z0-9_-]{1,100}$/;
const ARALIK_AZAMI = 200;

/** The request kinds the program sends (src/veri/duzenIstek.ts, izgara.ts). Anything else is refused as unknown. */
export const ISTEK_TURLERI = ["appendDimension", "addSheet", "updateCells", "repeatCell", "setDataValidation", "addProtectedRange", "updateSheetProperties", "createDeveloperMetadata", "updateDeveloperMetadata"];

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

function dikdortgen(v) {
  if (!Array.isArray(v)) return [];
  return v.map((satir) => (Array.isArray(satir) ? satir.map((h) => (h === undefined || h === null ? "" : h)) : []));
}

/** Turns the service's description of a spreadsheet (the `yapi` fields) into the stored dressing of each tab. Pure. */
export function yapiCoz(g) {
  const dizi = (x) => (Array.isArray(x) ? x : []);
  const sayi = (x, yedek = 0) => (typeof x === "number" ? x : yedek);
  const metaToplu = (x) => {
    const o = {};
    for (const m of dizi(x)) if (typeof m?.metadataKey === "string") o[m.metadataKey] = typeof m.metadataValue === "string" ? m.metadataValue : "";
    return o;
  };
  const sekmeler = {};
  for (const sh of dizi(g?.sheets)) {
    const ozellik = sh.properties ?? {};
    const hucreler = dizi(dizi(dizi(sh.data)[0]?.rowData)[0]?.values);
    const y = bosYapi();
    y.donuk = sayi(ozellik.gridProperties?.frozenRowCount);
    hucreler.forEach((h, i) => {
      const v = h?.dataValidation;
      if (v) y.dogrulama[i] = { liste: [], sert: v.strict === true, tur: v.condition?.type === "ONE_OF_LIST" ? "liste" : "diger" };
      const f = h?.userEnteredFormat?.numberFormat;
      if (f && typeof f.pattern === "string") y.bicim[i] = f.pattern;
    });
    y.korumalar = dizi(sh.protectedRanges).map((r) => ({
      aciklama: typeof r.description === "string" ? r.description : "",
      yalnizUyari: r.warningOnly === true,
      baslangicSutun: sayi(r.range?.startColumnIndex),
      bitisSutun: sayi(r.range?.endColumnIndex, sayi(r.range?.startColumnIndex) + 1),
    }));
    y.meta = metaToplu(sh.developerMetadata);
    sekmeler[sayi(ozellik.sheetId)] = y;
  }
  return { meta: metaToplu(g?.developerMetadata), sekmeler };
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

/**
 * `kapi` is the database door (`veritabaniKapisi`): the identity, the daily ceiling and the commit are its. `getir`
 * stands for Google (the copy-in), `jeton()` gives the office's Google access token or null.
 */
export function tabloDeposu({ kapi, getir = fetch, jeton = async () => null, tablolar = () => undefined, canliAcik = () => false, saat = () => new Date() }) {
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
  const denetle = (ortam, dosya) => {
    if (!ORTAMLAR.includes(ortam)) throw at("ortam_yok");
    if (ortam === "canli" && !canliAcik()) throw at("canli_kapali");
    if (typeof dosya !== "string" || !DOSYA_KIMLIK.test(dosya)) throw at("dosya_bozuk");
    const izinli = tablolar();
    if (Array.isArray(izinli) && !izinli.includes(dosya)) throw at("tablo_izinli_degil");
  };
  const dbHata = (s) => at(s.kod, s.durum ? { durum: s.durum } : {});

  async function surumOku(ortam) {
    const s = await kapi.belge(`ortam/${ortam}/tabloDurum/surum`);
    if (!s.ok) throw dbHata(s);
    if (s.yok) return { n: 0, zaman: null };
    return { n: Number(degerOku(s.belge.fields?.n) ?? 0), zaman: s.belge.updateTime ?? null };
  }

  async function koleksiyon(ortam, ad) {
    const cikti = [];
    let sayfa = "";
    do {
      const s = await kapi.belge(`ortam/${ortam}/${ad}?pageSize=300${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
      if (!s.ok) throw dbHata(s);
      if (s.yok) break;
      for (const b of s.belge.documents ?? []) cikti.push({ id: b.name.slice(b.name.lastIndexOf("/") + 1), alan: degerOku({ mapValue: { fields: b.fields ?? {} } }) });
      sayfa = s.belge.nextPageToken ?? "";
    } while (sayfa);
    return cikti;
  }

  /** The simplest correct reload: everything of the environment (about forty documents). */
  async function tamYukle(ortam, surum) {
    const [parcaBelgeleri, dosyaBelgeleri] = [await koleksiyon(ortam, "tablo"), await koleksiyon(ortam, "tabloDosya")];
    const parcalar = new Map();
    for (const b of parcaBelgeleri) {
      if (b.alan.bos === true) continue;
      const [dosya, sekmeId, parca] = b.id.split("~");
      const anahtar = `${dosya}~${sekmeId}`;
      if (!parcalar.has(anahtar)) parcalar.set(anahtar, new Map());
      parcalar.get(anahtar).set(Number(parca), JSON.parse(b.alan.satirlar));
    }
    const dosyalar = new Map();
    for (const b of dosyaBelgeleri) {
      const sekmeler = [...(b.alan.sekmeler ?? [])]
        .sort((x, y) => x.sira - y.sira)
        .map((s) => {
          const hucre = [];
          const eldeki = parcalar.get(`${b.id}~${s.sekmeId}`) ?? new Map();
          for (let p = 0; p < s.parcaSayisi; p++) {
            const satirlar = eldeki.get(p);
            // a missing part is never served as empty rows: a half tab would look like lost records
            if (!satirlar) throw at("tablo_bozuk", { sekme: s.ad });
            hucre.push(...satirlar);
          }
          return { sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satir: s.satirSayisi, sutun: s.sutunSayisi, hucre, yapi: { ...bosYapi(), ...JSON.parse(s.yapi ?? "{}") } };
        });
      const d = { ad: b.alan.ad ?? "", locale: b.alan.locale ?? "tr_TR", saatDilimi: b.alan.saatDilimi ?? "Europe/Istanbul", meta: JSON.parse(b.alan.meta ?? "{}"), sekmeler };
      d.damga = JSON.stringify(dosyaAlanlari(d));
      dosyalar.set(b.id, d);
    }
    return { surum: surum.n, zaman: surum.zaman, dosyalar };
  }

  /** One read of the counter; the memory is kept when it still holds, reloaded whole when it moved. */
  async function yukle(ortam) {
    const s = await surumOku(ortam);
    const c = onbellek.get(ortam);
    if (c && c.surum === s.n && c.zaman === s.zaman) return c;
    const yeni = await tamYukle(ortam, s);
    onbellek.set(ortam, yeni);
    return yeni;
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
      denetle(ortam, dosya);
      if (!Array.isArray(araliklar) || araliklar.length > ARALIK_AZAMI || araliklar.some((a) => typeof a !== "string")) throw at("istek_bozuk");
      const c = await yukle(ortam);
      if (bilinenSurum !== undefined && bilinenSurum === c.surum) return { ok: true, degismedi: true, surum: c.surum };
      const d = dosyaAl(c, dosya);
      return { ok: true, surum: c.surum, degerler: araliklar.map((a) => aralikOkut(d, a)) };
    });
  }

  async function bilgi(ortam, dosya) {
    return sar(async () => {
      denetle(ortam, dosya);
      const d = dosyaAl(await yukle(ortam), dosya);
      return { ok: true, bilgi: { ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satir, sutun: s.sutun })) } };
    });
  }

  async function yapi(ortam, dosya) {
    return sar(async () => {
      denetle(ortam, dosya);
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
      for (const f of dosyalar) denetle(ortam, f);
      const c = await yukle(ortam);
      if (bilinenSurum !== undefined && bilinenSurum === c.surum) return { ok: true, degismedi: true, surum: c.surum };
      const cikti = {};
      const yok = [];
      for (const f of dosyalar) {
        const d = c.dosyalar.get(f);
        if (!d) yok.push(f);
        else cikti[f] = { ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, sekmeler: d.sekmeler.map((s) => ({ sekmeId: s.sekmeId, ad: s.ad, satir: s.satir, sutun: s.sutun, degerler: kes(s.hucre) })) };
      }
      return { ok: true, surum: c.surum, dosyalar: cikti, yok };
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
      case "updateCells": {
        const bas = g.start;
        const hedef = sek(bas?.sheetId);
        if (!bas || !hedef) throw red();
        const satirlar = Array.isArray(g.rows) ? g.rows : [];
        for (let r = 0; r < satirlar.length; r++) {
          const hucreler = satirlar[r]?.values ?? [];
          for (let c = 0; c < hucreler.length; c++) {
            const v = hucreler[c]?.userEnteredValue;
            const deger = v?.stringValue ?? v?.numberValue ?? v?.formulaValue;
            if (deger === undefined) continue;
            const satir = (bas.rowIndex ?? 0) + r;
            const sutun = (bas.columnIndex ?? 0) + c;
            if (satir >= hedef.satir || sutun >= hedef.sutun) throw red();
            const sat = satirAl(hedef, satir);
            while (sat.length <= sutun) sat.push("");
            sat[sutun] = deger;
            d.hucreSayisi++;
          }
        }
        d.sekmeIdleri.add(hedef.sekmeId);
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
  function degistir(ortam, dosya, kim, islem, ozet, uygula) {
    return sar(() =>
      kilitli(ortam, async () => {
        for (let deneme = 0; deneme < 2; deneme++) {
          const c = await yukle(ortam);
          const d = dosyaAl(c, dosya);
          const t = taslakAl(d);
          uygula(t);
          const damga = JSON.stringify(dosyaAlanlari(t));
          const dosyaDegisti = damga !== d.damga;
          let surumSirasi = -1;
          const y = await kapi.yazdir((kok) => {
            const w = [];
            for (const s of t.sekmeler) {
              const parcaSayisi = Math.ceil(s.hucre.length / PARCA_SATIR);
              for (const p of [...s.kirli].sort((x, z) => x - z)) if (p < parcaSayisi) w.push({ update: { name: `${kok}/ortam/${ortam}/tablo/${dosya}~${s.sekmeId}~${p}`, fields: alanlarYaz(parcaYaz(t, s, p)) } });
            }
            if (dosyaDegisti) w.push({ update: { name: `${kok}/ortam/${ortam}/tabloDosya/${dosya}`, fields: alanlarYaz(dosyaAlanlari(t)) } });
            w.push({ update: { name: `${kok}/ortam/${ortam}/gecmis/${randomUUID()}`, fields: alanlarYaz({ zaman: saat().toISOString(), kim: String(kim ?? ""), dosya, sekmeId: [...t.sekmeIdleri].join(","), islem, ...ozet, hucreSayisi: t.hucreSayisi }) } });
            surumSirasi = w.length;
            const belge = `${kok}/ortam/${ortam}/tabloDurum/surum`;
            w.push(c.zaman ? { transform: { document: belge, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] }, currentDocument: { updateTime: c.zaman } } : { update: { name: belge, fields: { n: { integerValue: "1" } } }, currentDocument: { exists: false } });
            return w;
          });
          if (y.ok) {
            const bitti = { ad: t.ad, locale: t.locale, saatDilimi: t.saatDilimi, meta: t.meta, damga, sekmeler: t.sekmeler.map(({ klon, kirli, ...s }) => s) };
            c.dosyalar.set(dosya, bitti);
            c.surum += 1;
            c.zaman = y.sonuclar[surumSirasi]?.updateTime ?? "?"; // unknown: the next read reloads
            return { ok: true, surum: c.surum };
          }
          if (y.kod !== "cakisma") return y;
          onbellek.set(ortam, null); // somebody else wrote: our memory is stale, start again from the database
        }
        throw at("yeniden_dene");
      }),
    );
  }

  /**
   * `beklenen` is what the page's guard read right before this write. It is looked at again inside the write's turn (and
   * again when another running copy got in between): if somebody saved there in the meantime, nothing is written (`cakisma`).
   */
  const yazDeger = (ortam, dosya, kim, yazimlar, islem, beklenen) => {
    if (!Array.isArray(yazimlar) || yazimlar.length === 0 || yazimlar.length > ARALIK_AZAMI) return Promise.resolve({ ok: false, kod: "istek_bozuk" });
    return sar(async () => {
      denetle(ortam, dosya);
      if (yazimlar.some((y) => !y || typeof y.aralik !== "string") || !beklenenUygun(beklenen)) throw at("istek_bozuk");
      return degistir(ortam, dosya, kim, islem, { aralik: yazimlar.map((y) => y.aralik).join(" | ").slice(0, 500) }, (t) => {
        if (beklenen && beklenenOzeti(beklenen.r.map((r) => aralikOkut(t, r))) !== beklenen.h) throw at("cakisma");
        // every range is checked before the first cell changes: all or nothing
        const hazir = yazimlar.map((y) => [yazDenetle(t, y.aralik, y.degerler), y.degerler]);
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
      denetle(ortam, dosya);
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
      denetle(ortam, dosya);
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

  // ---------- the copy-in ----------

  async function google(adres, t) {
    let y;
    try {
      y = await getir(adres, { headers: { authorization: `Bearer ${t}` } });
    } catch {
      throw at("baglanti_yok");
    }
    if (y.status === 200) return y.json();
    throw at(y.status === 401 ? "giris_yok" : y.status === 429 ? "kota" : y.status === 403 || y.status === 404 ? "kopya_okunamadi" : "baglanti_yok");
  }

  /**
   * Copies one workbook from Google Sheets into the database: the tab list, then every tab's cells in one batched read
   * with the very options the page's own reads use (none: the formatted text as the lawyer sees it), then the dressing.
   * An existing tab of that workbook is replaced whole.
   */
  function kopyala(ortam, dosya, kim) {
    return sar(async () => {
      denetle(ortam, dosya);
      const t = await jeton();
      if (!t) throw at("giris_yok");
      return kilitli(ortam, async () => {
        const kok = `${SHEETS}/${encodeURIComponent(dosya)}`;
        const b = await google(`${kok}?fields=${encodeURIComponent(BILGI_ALANLARI)}`, t);
        if (!Array.isArray(b?.sheets)) throw at("baglanti_yok");
        const sekmeler = b.sheets.map((x, sira) => ({ sekmeId: x.properties?.sheetId ?? 0, ad: x.properties?.title ?? "", sira, satir: x.properties?.gridProperties?.rowCount ?? 0, sutun: x.properties?.gridProperties?.columnCount ?? 0 }));
        if (sekmeler.length === 0) throw at("kopya_okunamadi");
        const araliklar = sekmeler.map((s) => `'${s.ad.replace(/'/g, "''")}'`);
        const v = await google(`${kok}/values:batchGet?${araliklar.map((a) => `ranges=${encodeURIComponent(a)}`).join("&")}`, t);
        if (!Array.isArray(v?.valueRanges) || v.valueRanges.length !== sekmeler.length) throw at("baglanti_yok");
        const yapiAraliklari = sekmeler.map((s) => `'${s.ad.replace(/'/g, "''")}'!A2:BZ2`);
        const g = await google(`${kok}?includeGridData=true&fields=${encodeURIComponent(YAPI_ALANLARI)}&${yapiAraliklari.map((a) => `ranges=${encodeURIComponent(a)}`).join("&")}`, t);
        const giyim = yapiCoz(g);
        const yeni = { ad: b.properties?.title ?? "", locale: b.properties?.locale ?? "tr_TR", saatDilimi: b.properties?.timeZone ?? "Europe/Istanbul", meta: giyim.meta, sekmeler: [] };
        sekmeler.forEach((s, i) => yeni.sekmeler.push({ ...s, hucre: dikdortgen(v.valueRanges[i].values), yapi: giyim.sekmeler[s.sekmeId] ?? bosYapi() }));

        const c = await yukle(ortam);
        const eski = c.dosyalar.get(dosya);
        const belgeler = [];
        const yeniParca = new Map();
        for (const s of yeni.sekmeler) {
          const n = Math.ceil(s.hucre.length / PARCA_SATIR);
          yeniParca.set(s.sekmeId, n);
          for (let p = 0; p < n; p++) belgeler.push([`${dosya}~${s.sekmeId}~${p}`, parcaYaz(yeni, s, p)]);
        }
        // parts that are no longer needed (a smaller tab, a tab gone from the workbook) are marked empty, never removed
        for (const s of eski?.sekmeler ?? []) for (let p = yeniParca.get(s.sekmeId) ?? 0; p < Math.ceil(s.hucre.length / PARCA_SATIR); p++) belgeler.push([`${dosya}~${s.sekmeId}~${p}`, { bos: true }]);

        for (let bas = 0; bas < belgeler.length; bas += KOPYA_PARTI) {
          const dilim = belgeler.slice(bas, bas + KOPYA_PARTI);
          const y = await kapi.yazdir((kk) => dilim.map(([ad, alan]) => ({ update: { name: `${kk}/ortam/${ortam}/tablo/${ad}`, fields: alanlarYaz(alan) } })));
          if (!y.ok) throw at(y.kod, y.kalan !== undefined ? { kalan: y.kalan } : {});
        }
        // last: the workbook document, the history line and the counter, so a reader never sees the new list with old parts
        const son = await kapi.yazdir((kk) => [
          { update: { name: `${kk}/ortam/${ortam}/tabloDosya/${dosya}`, fields: alanlarYaz(dosyaAlanlari(yeni)) } },
          { update: { name: `${kk}/ortam/${ortam}/gecmis/${randomUUID()}`, fields: alanlarYaz({ zaman: saat().toISOString(), kim: String(kim ?? ""), dosya, sekmeId: yeni.sekmeler.map((s) => s.sekmeId).join(","), islem: "kopyala", hucreSayisi: yeni.sekmeler.reduce((n, s) => n + s.hucre.reduce((m, r) => m + r.length, 0), 0) }) } },
          { transform: { document: `${kk}/ortam/${ortam}/tabloDurum/surum`, fieldTransforms: [{ fieldPath: "n", increment: { integerValue: "1" } }] } },
        ]);
        if (!son.ok) throw at(son.kod, son.kalan !== undefined ? { kalan: son.kalan } : {});
        onbellek.set(ortam, null);
        return { ok: true, ad: yeni.ad, tablolar: yeni.sekmeler.map((s) => ({ ad: s.ad, sekmeId: s.sekmeId, satirSayisi: s.satir, sutunSayisi: s.sutun, doluSatir: kes(s.hucre).length, ozet: ozetle(s.hucre) })) };
      });
    });
  }

  /** Tonight's backup workbook from what the database holds, into the given Drive folder (`yedek.mjs`). Reads the database, writes only Google. */
  function yedekle(ortam, klasorId) {
    return sar(async () => {
      if (!ORTAMLAR.includes(ortam)) throw at("ortam_yok");
      if (ortam === "canli" && !canliAcik()) throw at("canli_kapali");
      try {
        const c = await yukle(ortam);
        return await yedekYaz({ getir, jeton, klasorId, dosyalar: c.dosyalar, zaman: saat() });
      } catch (e) {
        if (e && e.yedek) throw Object.assign(e, { tablo: e.yedek });
        throw e;
      }
    });
  }

  return {
    yedekle,
    oku: (ortam, dosya, aralik) => okuCok(ortam, dosya, [aralik]),
    okuCok,
    yaz: (ortam, dosya, kim, aralik, degerler) => yazDeger(ortam, dosya, kim, [{ aralik, degerler }], "yaz"),
    yazCok: (ortam, dosya, kim, yazimlar, beklenen) => yazDeger(ortam, dosya, kim, yazimlar, "yazCok", beklenen),
    numaraAl,
    bilgi,
    yapi,
    duzenle,
    ofis,
    kopyala,
  };
}

// ---------- HTTP answers (the relay only does the plumbing) ----------

const DURUM = {
  giris_yok: 401,
  yonetici_degil: 403,
  silme_yasak: 403,
  tablo_izinli_degil: 403,
  kopya_okunamadi: 403,
  yedek_yazilamadi: 403,
  yedek_klasoru_yok: 404,
  yedek_bos: 409,
  yedek_cok_buyuk: 413,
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
};

/**
 * One request of the page → { durum, govde }. `alt` is the path after `/aktarici/db/tablo/`. Who may do what: any signed-in
 * team member reads and writes (the same as the Sheets path today); only a yönetici copies a workbook in.
 */
export async function tabloIstegi(deposu, { alt, yontem, kisi, yonetici, sorgu = new URLSearchParams(), govde = {}, baglantiDenetle = null }) {
  if (!kisi) return { durum: 401, govde: { kod: "giris_yok" } };
  const bicim = (s) => {
    const { ok, ...gerisi } = s;
    return { durum: ok ? 200 : (DURUM[s.kod] ?? 400), govde: gerisi };
  };
  const g = govde && typeof govde === "object" && !Array.isArray(govde) ? govde : {};
  const ortam = yontem === "GET" ? (sorgu.get("ortam") ?? "deneme") : (g.ortam ?? "deneme");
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
      return bicim(await deposu.yazCok(ortam, dosya, kisi, g.yazimlar, g.beklenen));
    }
    case "numara":
      // members take numbers (a new record needs one); the relay has already checked that the file is the connection file
      return bicim(await deposu.numaraAl(ortam, dosya, kisi, String(g.onek ?? "").trim().toUpperCase(), g.adet ?? 1, Number.isInteger(g.en) && g.en > 0 ? g.en : 0));
    case "duzenle": {
      const d = baglantiDenetle ? await baglantiDenetle({ tur: "duzenle", ortam, dosya, yazimlar: [], yonetici }) : { ok: true };
      if (!d.ok) return { durum: d.durum ?? 403, govde: { kod: d.kod } };
      return bicim(await deposu.duzenle(ortam, dosya, kisi, g.istekler));
    }
    case "kopyala":
      if (!yonetici) return { durum: 403, govde: { kod: "yonetici_degil" } };
      return bicim(await deposu.kopyala(ortam, dosya, kisi));
    case "yedek":
      if (!yonetici) return { durum: 403, govde: { kod: "yonetici_degil" } };
      return bicim(await deposu.yedekle(ortam, g.klasor));
    default:
      return { durum: 404, govde: { kod: "adres_yok" } };
  }
}
