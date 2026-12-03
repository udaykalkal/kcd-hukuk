// The page's database plug proven the other way round: the session runs on `sheetsDb`, whose relay is the relay's OWN store
// code (`tabloDeposu.mjs`) over a fake Firestore, so the real range and write code is exercised from the page side.
// This file lives here and not under src/ because the layer checker keeps src/ from importing the relay.
// Run by vitest (`npm run kontrol`): vitest.config.ts includes `hizmet/aktarici/*.test.ts`.
import { describe, expect, it } from "vitest";
import { sutunAd } from "../../src/google/a1";
import type { Getir } from "../../src/google/oauth";
import { sheetsSahte, type SahteSheets } from "../../src/google/sheets.sahte";
import { DOSYA, TABLO, sozlesme, yapiJson } from "../../src/google/sheets.sozlesme";
import { sheetsDb, type SheetsDb } from "../../src/google/sheetsDb";
import { kur, fark, type Izgara } from "../../src/oturum/sahteKur";
import ofisVeri from "../../src/oturum/sahteOfis.json";
import { sablonEslemeYaz } from "../../src/oturum/sablonEsleme";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../src/oturum/sahteOfis";
// @ts-expect-error plain JavaScript module of the one-time import
import { sheetsKitabiOku } from "../../araclar/sheetsKopyasi.mjs";
// @ts-expect-error plain JavaScript modules of the relay
import { firestoreSahte } from "./firestoreSahte.mjs";
// @ts-expect-error plain JavaScript modules of the relay
import { tabloDeposu, tabloIstegi } from "./tabloDeposu.mjs";
// @ts-expect-error plain JavaScript modules of the relay
import { veritabaniKapisi } from "./veritabani.mjs";

type Deger = string | number | boolean | null;

const kes = (satirlar: Deger[][]): Deger[][] => {
  const s = satirlar.map((r) => {
    const k = [...r];
    while (k.length && (k[k.length - 1] === "" || k[k.length - 1] === null)) k.pop();
    return k;
  });
  while (s.length && s[s.length - 1]?.length === 0) s.pop();
  return s;
};

/** Google as the one-time import sees it, made from the fake Sheets the session tests already use. */
function googleKaynak(f: SahteSheets) {
  return async (adres: string): Promise<{ status: number; json: () => Promise<unknown> }> => {
    const u = new URL(adres);
    const dosya = decodeURIComponent(u.pathname.split("/")[3] ?? "").replace(/:batchUpdate$/, "");
    const cevap = (govde: unknown) => ({ status: 200, json: async () => govde });
    if (u.pathname.endsWith("/values:batchGet")) {
      const sekmeAdlari = u.searchParams.getAll("ranges").map((r) => r.slice(1, -1).replace(/''/g, "'"));
      return cevap({ valueRanges: sekmeAdlari.map((a) => ({ range: a, values: kes(f.hucreler(dosya, a) as Deger[][]) })) });
    }
    if (u.searchParams.get("includeGridData")) return cevap(yapiJson(f.yapiOku(dosya)));
    const b = await f.bilgi(dosya);
    if (!b.ok) return { status: 404, json: async () => ({}) };
    return cevap({ properties: { title: b.deger.ad, locale: b.deger.locale, timeZone: b.deger.saatDilimi }, sheets: b.deger.sekmeler.map((x) => ({ properties: { sheetId: x.sekmeId, title: x.ad, gridProperties: { rowCount: x.satir, columnCount: x.sutun } } })) });
  };
}

/** One workbook of the fake sheets written whole into the store, as the one-time import does. */
async function tohumla(depo: { dosyaYaz: (...a: unknown[]) => Promise<{ ok: boolean; kod?: string }> }, f: SahteSheets, dosya: string): Promise<void> {
  const o = (await sheetsKitabiOku({ getir: googleKaynak(f), jeton: "j", dosya })) as { ok: boolean; kod?: string; kitap?: unknown };
  const y = o.ok ? await depo.dosyaYaz("canli", dosya, "yonetici", o.kitap) : o;
  if (!y.ok) throw new Error(`tohum ${dosya}: ${y.kod}`);
}

/** The relay between the page and the database: the page's `Getir` is answered by the store's own request handler. */
function aktarici() {
  const fs = firestoreSahte();
  const an = () => new Date("2026-11-25T10:00:00Z");
  const depoKur = () => tabloDeposu({ kapi: veritabaniKapisi({ getir: fs.getir, saat: an }), saat: an, canliAcik: () => true });
  const depo = depoKur();
  let hata: "kota" | "ag" | null = null;
  let istek = 0;
  let yazimOncesi: (() => Promise<void>) | null = null;
  const getirKur = (d: typeof depo): Getir => async (adres, init) => {
    istek++;
    if (yazimOncesi && adres.endsWith("/tablo/yaz")) {
      const is = yazimOncesi;
      yazimOncesi = null;
      await is(); // somebody else saves after this page's guard read, before its write arrives
    }
    if (hata === "ag") {
      hata = null;
      throw new Error("ag");
    }
    const u = new URL(adres, "http://roleyi");
    const s = await tabloIstegi(d, { alt: u.pathname.replace("/aktarici/db/tablo/", ""), yontem: init.method.toUpperCase(), kisi: "ayse@example.test", yonetici: true, sorgu: u.searchParams, govde: init.body ? JSON.parse(init.body) : {} });
    if (hata === "kota") {
      hata = null;
      return { status: 429, json: async () => ({ kod: "db_kota" }) };
    }
    return { status: s.durum, json: async () => JSON.parse(JSON.stringify(s.govde)) };
  };
  // `baskaGetir()`: another running copy of the relay (its own memory and its own lock) over the same database
  return { getir: getirKur(depo), baskaGetir: () => getirKur(depoKur()), depo, firestore: fs, istekSayisi: () => istek, hataVer: (k: "kota" | "ag") => (hata = k), yazmadanOnce: (is: () => Promise<void>) => void (yazimOncesi = is) };
}

sozlesme(
  "sheetsDb over the relay's own store",
  () => {
    const f = sheetsSahte();
    const r = aktarici();
    const db = sheetsDb(r.getir);
    let hazirlik: Promise<unknown> = Promise.resolve();
    const bekle = <T,>(is: () => Promise<T>) => hazirlik.then(is);
    const plug = {
      oku: (d: string, a: string) => bekle(() => db.oku(d, a)),
      okuCok: (d: string, a: readonly string[]) => bekle(() => db.okuCok(d, a)),
      yaz: (d: string, a: string, v: Deger[][]) => bekle(() => db.yaz(d, a, v)),
      yazCok: (d: string, y: readonly { aralik: string; degerler: Deger[][] }[]) => bekle(() => db.yazCok(d, y)),
      bilgi: (d: string) => bekle(() => db.bilgi(d)),
      duzenle: (d: string, i: readonly object[]) => bekle(() => db.duzenle(d, i)),
      yapi: (d: string) => bekle(() => db.yapi(d)),
    };
    return {
      plug,
      hazir: () => {
        f.dosyaKur(DOSYA, "Deneme", TABLO);
        hazirlik = tohumla(r.depo, f, DOSYA);
      },
      hataVer: (k) => r.hataVer(k === "kota" ? "kota" : "ag"),
    };
  },
  "db_kota",
);

/** Another device's ordinary save: it reads the cell and sends its fingerprint with the write (R-21: nobody writes over a filled cell without one). */
async function fingerli(db: SheetsDb, dosya: string, aralik: string, degerler: Deger[][]) {
  const o = await db.oku(dosya, aralik);
  if (!o.ok) return o;
  return db.yazCok(dosya, [{ aralik, degerler }], { araliklar: [aralik], deger: [o.deger] });
}

/** The made-up office copied into the store, and a session (the one the session tests use) running on `sheetsDb`. */
async function dbOturumu(ortak?: ReturnType<typeof aktarici>) {
  let r!: ReturnType<typeof aktarici>;
  let db!: SheetsDb;
  let hazirlik: Promise<unknown> = Promise.resolve();
  const k = await kur({}, (s) => {
    // a second session shares the first one's store (through its own copy of the relay) and writes nothing in
    r = ortak ?? aktarici();
    db = sheetsDb(ortak ? r.baskaGetir() : r.getir);
    if (!ortak)
      hazirlik = (async () => {
        for (const id of [...Object.keys(ofisVeri), SAHTE_BAGLANTI_DOSYASI]) await tohumla(r.depo, s, id);
      })();
    const bekle = <T,>(is: () => Promise<T>) => hazirlik.then(is);
    return { ...s, oku: (d, a) => bekle(() => db.oku(d, a)), okuCok: (d, a) => bekle(() => db.okuCok(d, a)), yaz: (d, a, v) => bekle(() => db.yaz(d, a, v)), yazCok: (d, y, b) => bekle(() => db.yazCok(d, y, b)), bilgi: (d) => bekle(() => db.bilgi(d)), duzenle: (d, i) => bekle(() => db.duzenle(d, i)), yapi: (d) => bekle(() => db.yapi(d)), ...(db.onYukle ? { onYukle: (d: readonly string[]) => bekle(() => db.onYukle!(d)) } : {}) };
  });
  const tab = async (rol: string, sekme: string): Promise<Deger[][]> => {
    const s = await db.oku(rol, `'${sekme}'`);
    if (!s.ok) throw new Error(s.kod);
    return s.deger as Deger[][];
  };
  const goruntu = async (): Promise<Izgara> => {
    const c: Izgara = {};
    for (const [rol, sekmeler] of [[SAHTE_DOSYA.dosya, ["DAVALAR", "İCRA", "SORUŞTURMA", "ARABULUCULUK", "SİLİNENLER"]], [SAHTE_DOSYA.muvekkil, ["MÜVEKKİLLER", "SİLİNENLER"]], [SAHTE_DOSYA.durusma, ["DURUŞMALAR", "BİTEN 2026"]], [SAHTE_DOSYA.uygulama, ["SÜRELER", "TEBLİGAT"]]] as const) {
      for (const s of sekmeler) c[`${rol}/${s}`] = await tab(rol as string, s);
    }
    return c;
  };
  return { ...k, db, r, tab, goruntu, baska: () => sheetsDb(r.baskaGetir()) };
}

describe("the session on the database plug (the same behaviours as the session tests on the fake sheets)", () => {
  it("connects: the whole office is read through the relay's store", async () => {
    const { o, r } = await dbOturumu();
    expect(o.al().magaza).not.toBeNull();
    expect(r.firestore.commitler().length).toBeGreaterThan(0); // the seeding only: reading writes nothing
  });

  it("19-S-04: after a restore and a second whole import (the versioned path) the page session reads the same office, saves, and a fresh session sees it", async () => {
    const a = await dbOturumu();
    const once = await a.goruntu();
    // a restore writes every workbook of the store back whole; a second import does the same for one of them
    const anlik = await a.r.depo.anlik("canli");
    expect((await a.r.depo.geriYaz("canli", "yonetici", anlik)).ok).toBe(true);
    expect((await a.r.depo.dosyaYaz("canli", SAHTE_DOSYA.dosya as string, "yonetici", anlik.get(SAHTE_DOSYA.dosya as string))).ok).toBe(true);
    expect(await a.goruntu()).toEqual(once);
    expect((await a.o.komut("dosyaAlanDuzenle", { komutId: "r1", dosya: "D-0118", alan: "karsi", deger: "R Ltd." })).yanit.durum).toBe("yazildi");
    const taze = sheetsDb(a.r.baskaGetir());
    const sutun = ((await a.tab(SAHTE_DOSYA.dosya as string, "DAVALAR"))[0] ?? []).indexOf("KARŞI TARAF");
    const t = await taze.oku(SAHTE_DOSYA.dosya as string, "'DAVALAR'");
    expect(t.ok && (t.deger as Deger[][])[1]?.[sutun]).toBe("R Ltd.");
  });

  it("connecting in database mode is at most 3 relay calls (it was 14)", async () => {
    const { r } = await dbOturumu();
    expect(r.istekSayisi()).toBeGreaterThan(0);
    expect(r.istekSayisi()).toBeLessThanOrEqual(3);
  });

  it("a second session connected earlier sees the first session's save in its own conflict check, never a stale snapshot", async () => {
    const a = await dbOturumu();
    const b = await dbOturumu(a.r); // B connected now; its start-up snapshot is about to go stale
    const dosya = SAHTE_DOSYA.dosya as string;
    const sutun = ((await a.tab(dosya, "DAVALAR"))[0] ?? []).indexOf("KARŞI TARAF");
    expect((await a.o.komut("dosyaAlanDuzenle", { komutId: "a1", dosya: "D-0118", alan: "karsi", deger: "A Ltd." })).yanit.durum).toBe("yazildi");
    const y = await b.o.komut("dosyaAlanDuzenle", { komutId: "b1", dosya: "D-0118", alan: "karsi", deger: "B Ltd." });
    expect(y.yanit.durum).toBe("cakisma");
    expect((await b.tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("A Ltd.");
    // B's own save, made on what B now sees, goes through and both see it
    expect((await b.o.komut("dosyaAlanDuzenle", { komutId: "b2", dosya: "D-0118", alan: "karsi", deger: "B Ltd." })).yanit.durum).toBe("yazildi");
    expect((await b.tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("B Ltd.");
    expect((await a.tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("B Ltd.");
  });

  it("gorevEkle: a görev with its label, number and person, and its activity line", async () => {
    const { o, tab } = await dbOturumu();
    const y = await o.komut("gorevEkle", { komutId: "g1", is: "Bilirkişi raporunu oku", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    const g = await tab(SAHTE_DOSYA.uygulama as string, "GÖREVLER");
    const satir = Object.fromEntries((g[0] ?? []).map((b, i) => [b, g[1]?.[i]]));
    expect(satir).toMatchObject({ GÖREV: "Bilirkişi raporunu oku", "DOSYA NO": "D-0118", DURUM: "Açık", SORUMLU: "AY" });
    expect(String(satir["KCD NO"])).toMatch(/^G-0001-/);
    expect(await tab(SAHTE_DOSYA.uygulama as string, "ETKİNLİK")).toHaveLength(2);
  });

  it("dosyaAlanDuzenle writes one cell; a cell another device changed in between is a conflict, never an overwrite", async () => {
    const { o, tab, baska, goruntu } = await dbOturumu();
    const dosya = SAHTE_DOSYA.dosya as string;
    const davalar = await tab(dosya, "DAVALAR");
    const sutun = (davalar[0] ?? []).indexOf("KARŞI TARAF");
    const y1 = await o.komut("dosyaAlanDuzenle", { komutId: "k1", dosya: "D-0118", alan: "karsi", deger: "Deneme Ltd. Şti." });
    expect(y1.yanit.durum).toBe("yazildi");
    expect((await tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("Deneme Ltd. Şti.");
    // another device writes the same cell; this one has not read it yet
    expect((await fingerli(baska(), dosya, `'DAVALAR'!${sutunAd(sutun + 1)}2`, [["Elle değişti"]])).ok).toBe(true);
    const once = await goruntu();
    const y2 = await o.komut("dosyaAlanDuzenle", { komutId: "k2", dosya: "D-0118", alan: "karsi", deger: "Başka Ltd." });
    expect(y2.yanit.durum).toBe("cakisma");
    expect(fark(once, await goruntu())).toEqual([]);
    expect((await tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("Elle değişti");
  });

  it("a new dosya takes its number and the client's count moves, exactly the cells the fake would have written", async () => {
    const { o, goruntu } = await dbOturumu();
    const once = await goruntu();
    const y = await o.komut("dosyaAc", { komutId: "k1", tur: "dava", m: "M-0007", mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77", karsi: "Mavi A.Ş." });
    expect(y.yanit.durum).toBe("yazildi");
    expect(y.etkinlik).toBe("Dosya açıldı · D-1140");
    expect(fark(once, await goruntu())).toEqual([
      'DAVALAR r4 KCD NO: "" → "D-1140"',
      'DAVALAR r4 BÜRO: "" → "KCD"',
      'DAVALAR r4 DURUM: "" → "Derdest"',
      'DAVALAR r4 SORUMLU AVUKAT: "" → "AY"',
      'DAVALAR r4 DAVA TARİHİ: "" → "23.11.2026"',
      'DAVALAR r4 MAHKEME: "" → "İstanbul 5. Asliye Ticaret"',
      'DAVALAR r4 ESAS NO: "" → "2026/77"',
      'DAVALAR r4 MÜVEKKİL: "" → "Kurgu Ltd"',
      'DAVALAR r4 MÜVEKKİL NO: "" → "M-0007"',
      'DAVALAR r4 KARŞI TARAF: "" → "Mavi A.Ş."',
      'DAVALAR r4 ÇATIŞMA KONTROLÜ: "" → "temiz · AY · 23.11.2026"',
      'DAVALAR r4 KAYNAK: "" → "uygulama"',
      'MÜVEKKİLLER r2 DERDEST DOSYA: "2" → "3"',
      'MÜVEKKİLLER r2 TOPLAM DOSYA: "3" → "4"',
    ].sort());
  });

  it("closing a dosya and taking the closing back: the cells go and come back, the number is retired to SİLİNENLER", async () => {
    const { o, goruntu } = await dbOturumu();
    const once = await goruntu();
    expect((await o.komut("dosyaKapat", { komutId: "k2", dosya: "D-0118", neden: "Sulh" })).yanit.durum).toBe("yazildi");
    expect(fark(once, await goruntu())).toEqual([
      'DAVALAR r2 DURUM: "Derdest" → "Kapandı"',
      'DAVALAR r2 KAPANIŞ TARİHİ: "" → "23.11.2026"',
      'DAVALAR r2 KAPANIŞ NEDENİ: "" → "Sulh"',
      'MÜVEKKİLLER r2 DERDEST DOSYA: "2" → "1"',
    ].sort());
    const y = await o.komut("dosyaAc", { komutId: "k3", tur: "dava", m: "M-0007", mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77", karsi: "Mavi A.Ş." });
    expect(y.yanit.durum).toBe("yazildi");
    expect((await o.geriAl("k3")).durum).toBe("yazildi");
    const silinen = (await goruntu())[`${SAHTE_DOSYA.dosya}/SİLİNENLER`] ?? [];
    expect(silinen.some((r) => r.includes("D-1140"))).toBe(true);
  });

  it("muvekkilSil retires the client into SİLİNENLER with the reason, and the same removal again finds nothing", async () => {
    const { o, tab } = await dbOturumu();
    const y = await o.komut("muvekkilSil", { komutId: "k7", kayitNo: "M-0009", neden: "Yanlış girildi", onayKelimesi: "SİL" });
    expect(y.yanit.durum).toBe("yazildi");
    expect((await tab(SAHTE_DOSYA.muvekkil as string, "SİLİNENLER")).at(-1)).toEqual(expect.arrayContaining(["Yanlış girildi", "M-0009"]));
    expect((await o.komut("muvekkilSil", { komutId: "k8", kayitNo: "M-0009", neden: "x", onayKelimesi: "SİL" })).yanit).toMatchObject({ kod: "kayit_yok" });
  });

  it("a cell somebody saves between the guard read and the write is a conflict, never an overwrite", async () => {
    const { o, r, tab, baska } = await dbOturumu();
    const dosya = SAHTE_DOSYA.dosya as string;
    const sutun = ((await tab(dosya, "DAVALAR"))[0] ?? []).indexOf("KARŞI TARAF");
    r.yazmadanOnce(async () => {
      expect((await fingerli(baska(), dosya, `'DAVALAR'!${sutunAd(sutun + 1)}2`, [["Aradaki kayıt"]])).ok).toBe(true);
    });
    const y = await o.komut("dosyaAlanDuzenle", { komutId: "k1", dosya: "D-0118", alan: "karsi", deger: "Benim Ltd." });
    expect(y.yanit.durum).toBe("cakisma");
    expect((await tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("Aradaki kayıt");
  });

  it("two lawyers adding a görev at the same moment: both stay, in two rows", async () => {
    const a = await dbOturumu();
    const b = await dbOturumu(a.r);
    a.r.yazmadanOnce(async () => {
      expect((await b.o.komut("gorevEkle", { komutId: "b1", is: "İkinci avukatın işi", dosya: "D-0118", son: "2026-11-27" })).yanit.durum).toBe("yazildi");
    });
    const y = await a.o.komut("gorevEkle", { komutId: "a1", is: "Birinci avukatın işi", dosya: "D-0118", son: "2026-11-27" });
    expect(y.yanit.durum).toBe("yazildi");
    const g = await a.tab(SAHTE_DOSYA.uygulama as string, "GÖREVLER");
    const sutun = (ad: string) => (g[0] ?? []).indexOf(ad);
    const satirlar = g.slice(1).filter((x) => x[sutun("GÖREV")]);
    expect(satirlar.map((x) => x[sutun("GÖREV")]).sort()).toEqual(["Birinci avukatın işi", "İkinci avukatın işi"]);
    expect(new Set(satirlar.map((x) => x[sutun("KCD NO")])).size).toBe(2);
  });

  it("a write that meets another writer inside the relay is made again there and the person never sees it", async () => {
    const { o, r, tab } = await dbOturumu();
    const dosya = SAHTE_DOSYA.dosya as string;
    const sutun = ((await tab(dosya, "DAVALAR"))[0] ?? []).indexOf("KARŞI TARAF");
    const baska = sheetsDb(r.baskaGetir());
    // somebody else's write of ANOTHER cell lands between the relay's read of the counter and its commit
    r.firestore.hook.once = async () => {
      await baska.yaz(SAHTE_DOSYA.uygulama as string, "'GÖREVLER'!A9", [["başka"]]);
    };
    const y = await o.komut("dosyaAlanDuzenle", { komutId: "k1", dosya: "D-0118", alan: "karsi", deger: "Deneme Ltd. Şti." });
    expect(y.yanit.durum).toBe("yazildi");
    expect((await tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("Deneme Ltd. Şti.");
    expect((await tab(SAHTE_DOSYA.uygulama as string, "GÖREVLER"))[8]?.[0]).toBe("başka");
  });
});

describe("R-21/R-42: every write the page itself makes still passes the tightened write door", () => {
  it("R-21: the template-folder mapping (append, replace, forget) reads, fingerprints and writes through the store", async () => {
    const { db, tab } = await dbOturumu();
    const bag = SAHTE_BAGLANTI_DOSYASI as string;
    const once = (await tab(bag, "KLASÖRLER")).length;
    expect((await sablonEslemeYaz(db, bag, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" })).ok).toBe(true);
    const sonra = await tab(bag, "KLASÖRLER");
    expect(sonra.length).toBeGreaterThanOrEqual(once);
    expect(sonra.some((r) => r[2] === "klasorSablonlar000001")).toBe(true);
    // the row exists now: choosing another folder writes over filled cells, with a fingerprint
    expect((await sablonEslemeYaz(db, bag, "KCD", { id: "klasorBaska00000002", ad: "Yeni şablonlar" })).ok).toBe(true);
    expect((await tab(bag, "KLASÖRLER")).filter((r) => r[2] === "klasorBaska00000002")).toHaveLength(1);
    expect((await sablonEslemeYaz(db, bag, "KCD", null)).ok).toBe(true);
    expect((await tab(bag, "KLASÖRLER")).some((r) => r[2] === "klasorBaska00000002")).toBe(false);
  });

  it("R-21: the template mapping meets a row somebody else changed after it read: nothing is overwritten (cakisma)", async () => {
    const { db, r, tab } = await dbOturumu();
    const bag = SAHTE_BAGLANTI_DOSYASI as string;
    expect((await sablonEslemeYaz(db, bag, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" })).ok).toBe(true);
    const baska = sheetsDb(r.baskaGetir());
    r.yazmadanOnce(async () => {
      const t = await tab(bag, "KLASÖRLER");
      const i = t.findIndex((x) => x[2] === "klasorSablonlar000001");
      await fingerli(baska, bag, `'KLASÖRLER'!D${i + 1}`, [["Başkasının adı"]]);
    });
    const y = await sablonEslemeYaz(db, bag, "KCD", { id: "klasorBaska00000002", ad: "Yeni" });
    expect(y.ok).toBe(false);
    expect((await tab(bag, "KLASÖRLER")).some((x) => x[3] === "Başkasının adı")).toBe(true);
  });

  it("R-42: a page save of several fields of a file (stamp, status, count) is covered by its own guard ranges", async () => {
    const { o, tab } = await dbOturumu();
    const dosya = SAHTE_DOSYA.dosya as string;
    const y = await o.komut("dosyaAlanDuzenle", { komutId: "k-r42", dosya: "D-0118", alan: "karsi", deger: "Kapı Ltd. Şti." });
    expect(y.yanit.durum).toBe("yazildi");
    const sutun = ((await tab(dosya, "DAVALAR"))[0] ?? []).indexOf("KARŞI TARAF");
    expect((await tab(dosya, "DAVALAR"))[1]?.[sutun]).toBe("Kapı Ltd. Şti.");
  });
});
