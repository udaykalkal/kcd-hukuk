import { describe, expect, it } from "vitest";
import type { Kayit } from "../alan/aktarim";
import { dbKapisiSahte } from "../google/aktariciDb.sahte";
import type { VeritabaniKapisi } from "../google/aktariciDb";
import { kur } from "../oturum/sahteKur";
import { aktarimiYaz, aktarimOnizle, aktarimRaporuMetni, aktarimSayilari, YENIDEN_DENEME_BEKLEMELERI, type AktarimIlerlemesi } from "./aktarim";

const kayitlar = (n: number, onek = "D"): Kayit[] => Array.from({ length: n }, (_, i) => ({ id: `${onek}-${String(i + 1).padStart(4, "0")}`, durum: "Derdest" }));
const bekleme = () => {
  const beklenen: number[] = [];
  return { beklenen, bekle: async (ms: number) => void beklenen.push(ms) };
};

describe("aktarimOnizle", () => {
  it("converts what the session holds and writes nothing", async () => {
    const { o, sheets } = await kur();
    const m = o.al().magaza;
    const s = aktarimOnizle(m, "2026-11-25");
    expect(s?.rapor.sayilar.muvekkiller).toBeGreaterThan(0);
    expect(s?.koleksiyonlar.kisiler?.some((k) => k.id === "AY")).toBe(true);
    expect(sheets).toBeDefined();
  });
  it("is empty without bound tables", () => {
    expect(aktarimOnizle(null, "2026-11-25")).toBeNull();
  });
  it("the report text holds the totals, the report and the short lists", async () => {
    const { o } = await kur();
    const s = aktarimOnizle(o.al().magaza, "2026-11-25");
    if (!s) throw new Error("no preview");
    const j = JSON.parse(aktarimRaporuMetni(s, "2026-11-25")) as Record<string, unknown>;
    expect(Object.keys(j)).toEqual(["devirGunu", "sayilar", "rapor", "kisaListeler"]);
    expect(j.devirGunu).toBe("2026-11-25");
  });
  it("counts the records to write", () => {
    expect(aktarimSayilari({ dosyalar: kayitlar(3), muvekkiller: kayitlar(2, "M") })).toEqual({ koleksiyonlar: { dosyalar: 3, muvekkiller: 2 }, toplam: 5 });
  });
});

describe("aktarimiYaz", () => {
  it("sends in batches of 400, one collection after another, and reports progress", async () => {
    const kapi = dbKapisiSahte();
    const gelen: AktarimIlerlemesi[] = [];
    const r = await aktarimiYaz({ dosyalar: kayitlar(1000), muvekkiller: kayitlar(30, "M") }, kapi, { ilerleme: (p) => gelen.push(p) });
    expect(r).toMatchObject({ durum: "bitti", yazilan: 1030 });
    expect(kapi.istekler).toEqual([
      { koleksiyon: "dosyalar", sayi: 400 },
      { koleksiyon: "dosyalar", sayi: 400 },
      { koleksiyon: "dosyalar", sayi: 200 },
      { koleksiyon: "muvekkiller", sayi: 30 },
    ]);
    expect(gelen.map((p) => `${p.koleksiyon} ${p.yazilan} / ${p.toplam}`)).toEqual(["dosyalar 400 / 1000", "dosyalar 800 / 1000", "dosyalar 1000 / 1000", "muvekkiller 30 / 30"]);
    expect(gelen[3]).toMatchObject({ genelYazilan: 1030, genelToplam: 1030 });
    expect(kapi.kayitlar.dosyalar?.size).toBe(1000);
  });
  it("is strictly one request at a time", async () => {
    const kapi = dbKapisiSahte();
    let acik = 0;
    let en = 0;
    const sarmal: VeritabaniKapisi = {
      durum: (o) => kapi.durum(o),
      aktar: async (g) => {
        en = Math.max(en, ++acik);
        await Promise.resolve();
        const r = await kapi.aktar(g);
        acik--;
        return r;
      },
    };
    await aktarimiYaz({ dosyalar: kayitlar(900) }, sarmal);
    expect(en).toBe(1);
  });
  it("writes nothing for an empty collection list", async () => {
    const kapi = dbKapisiSahte();
    expect(await aktarimiYaz({}, kapi)).toMatchObject({ durum: "bitti", yazilan: 0 });
    expect(kapi.istekler).toEqual([]);
  });
  it("refuses to start when the records exceed the day's allowance, and says so", async () => {
    const kapi = dbKapisiSahte({ sinir: 100 });
    const r = await aktarimiYaz({ dosyalar: kayitlar(150) }, kapi);
    expect(r.durum).toBe("sigmiyor");
    expect(r.mesaj).toMatch(/150/);
    expect(r.mesaj).toMatch(/100/);
    expect(kapi.istekler).toEqual([]);
  });
  it("starts when they just fit", async () => {
    const kapi = dbKapisiSahte({ sinir: 150 });
    expect((await aktarimiYaz({ dosyalar: kayitlar(150) }, kapi)).durum).toBe("bitti");
  });
  it("stops on the day's limit, says how far it got and where to resume tomorrow", async () => {
    const kapi = dbKapisiSahte({ sinir: 500 });
    const r = await aktarimiYaz({ dosyalar: kayitlar(900), muvekkiller: kayitlar(10, "M") }, kapi, { kismen: true });
    expect(r).toMatchObject({ durum: "gunluk_sinir", yazilan: 400, konum: { koleksiyon: "dosyalar", sira: 400 }, kalan: 100 });
    expect(r.mesaj).toMatch(/dosyalar kayıtlarında 400 \/ 900/);
    expect(r.mesaj).toMatch(/Yarın/);
  });
  it("resumes from the position it stopped at, tomorrow, and finishes", async () => {
    const hepsi = { dosyalar: kayitlar(900), muvekkiller: kayitlar(10, "M") };
    const bugun = dbKapisiSahte({ sinir: 500 });
    const ilk = await aktarimiYaz(hepsi, bugun, { kismen: true });
    const yarin = dbKapisiSahte();
    const ikinci = await aktarimiYaz(hepsi, yarin, ilk.konum ? { basla: ilk.konum } : {});
    expect(ikinci).toMatchObject({ durum: "bitti", yazilan: 510 });
    expect(yarin.istekler).toEqual([
      { koleksiyon: "dosyalar", sayi: 400 },
      { koleksiyon: "dosyalar", sayi: 100 },
      { koleksiyon: "muvekkiller", sayi: 10 },
    ]);
    expect((bugun.kayitlar.dosyalar?.size ?? 0) + (yarin.kayitlar.dosyalar?.size ?? 0)).toBe(900);
  });
  it("the limit that comes mid-run (another person used the allowance) stops it cleanly too", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_gunluk_sinir", 1, { kalan: "0" });
    const r = await aktarimiYaz({ dosyalar: kayitlar(10) }, kapi);
    expect(r).toMatchObject({ durum: "gunluk_sinir", yazilan: 0, konum: { koleksiyon: "dosyalar", sira: 0 } });
  });
  it("the progress of a resumed run counts only what it writes", async () => {
    const kapi = dbKapisiSahte();
    const gelen: AktarimIlerlemesi[] = [];
    await aktarimiYaz({ dosyalar: kayitlar(1000) }, kapi, { basla: { koleksiyon: "dosyalar", sira: 400 }, ilerleme: (p) => gelen.push(p) });
    expect(gelen.map((p) => [p.yazilan, p.genelYazilan, p.genelToplam])).toEqual([[800, 400, 600], [1000, 600, 600]]);
  });
  it("a resume point of a collection that is not there is refused", async () => {
    expect((await aktarimiYaz({ dosyalar: kayitlar(2) }, dbKapisiSahte(), { basla: { koleksiyon: "yok", sira: 0 } })).durum).toBe("hata");
  });
  it("writing the same records twice leaves one copy of each", async () => {
    const kapi = dbKapisiSahte();
    await aktarimiYaz({ dosyalar: kayitlar(10) }, kapi);
    await aktarimiYaz({ dosyalar: kayitlar(10) }, kapi);
    expect(kapi.kayitlar.dosyalar?.size).toBe(10);
  });
});

describe("aktarimiYaz: repeats and stops", () => {
  it("repeats a lost line up to three times with growing waits", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("baglanti_yok", 3);
    const b = bekleme();
    const r = await aktarimiYaz({ dosyalar: kayitlar(5) }, kapi, { bekle: b.bekle });
    expect(r.durum).toBe("bitti");
    expect(b.beklenen).toEqual([...YENIDEN_DENEME_BEKLEMELERI]);
    expect(b.beklenen[0] ?? 0).toBeLessThan(b.beklenen[1] ?? 0);
    expect(b.beklenen[1] ?? 0).toBeLessThan(b.beklenen[2] ?? 0);
  });
  it("repeats the database's own limit the same way", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_kota", 2);
    const b = bekleme();
    expect((await aktarimiYaz({ dosyalar: kayitlar(5) }, kapi, { bekle: b.bekle })).durum).toBe("bitti");
    expect(b.beklenen).toHaveLength(2);
  });
  it("gives up after the third repeat and names the error, with where to retry", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("baglanti_yok", 4);
    const b = bekleme();
    const r = await aktarimiYaz({ dosyalar: kayitlar(5) }, kapi, { bekle: b.bekle });
    expect(r).toMatchObject({ durum: "hata", kod: "baglanti_yok", yazilan: 0, konum: { koleksiyon: "dosyalar", sira: 0 } });
    expect(r.mesaj).toMatch(/dosyalar/);
    expect(r.mesaj).toMatch(/Google'a ulaşılamıyor/);
    expect(b.beklenen).toHaveLength(3);
  });
  it("any other error stops at once, naming the collection, the record number and the reason", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("db_kayit_bozuk");
    const b = bekleme();
    const r = await aktarimiYaz({ dosyalar: kayitlar(5) }, kapi, { bekle: b.bekle });
    expect(r).toMatchObject({ durum: "hata", kod: "db_kayit_bozuk" });
    expect(r.mesaj).toMatch(/dosyalar kayıtlarında durdu \(1\. kayıt\)/);
    expect(r.mesaj).toMatch(/içeriği/);
    expect(b.beklenen).toEqual([]);
    expect(kapi.istekler).toHaveLength(1);
  });
  it("an error in the second batch tells how many were written", async () => {
    const kapi = dbKapisiSahte();
    const sarmal: VeritabaniKapisi = { durum: (o) => kapi.durum(o), aktar: async (g) => (kapi.istekler.length === 1 ? { ok: false, kod: "db_hata" } : kapi.aktar(g)) };
    const r = await aktarimiYaz({ dosyalar: kayitlar(900) }, sarmal);
    expect(r).toMatchObject({ durum: "hata", yazilan: 400, konum: { koleksiyon: "dosyalar", sira: 400 } });
    expect(r.mesaj).toMatch(/401\. kayıt/);
  });
  it("an answer of the allowance check that is an error stops before any write", async () => {
    const kapi = dbKapisiSahte();
    const sarmal: VeritabaniKapisi = { durum: async () => ({ ok: false, kod: "db_yonetici_degil" }), aktar: kapi.aktar };
    const r = await aktarimiYaz({ dosyalar: kayitlar(5) }, sarmal);
    expect(r).toMatchObject({ durum: "hata", kod: "db_yonetici_degil" });
    expect(kapi.istekler).toEqual([]);
  });
  it("a person's stop is a clean stop with the resume point", async () => {
    const kapi = dbKapisiSahte();
    const dur = new AbortController();
    const r = await aktarimiYaz({ dosyalar: kayitlar(1000) }, kapi, { sinyal: dur.signal, ilerleme: () => dur.abort() });
    expect(r).toMatchObject({ durum: "durduruldu", yazilan: 400, konum: { koleksiyon: "dosyalar", sira: 400 } });
    expect(r.mesaj).toMatch(/Durduruldu/);
    expect(kapi.istekler).toHaveLength(1);
  });
  it("a stop before the first request writes nothing", async () => {
    const kapi = dbKapisiSahte();
    const dur = new AbortController();
    dur.abort();
    const r = await aktarimiYaz({ dosyalar: kayitlar(10) }, kapi, { sinyal: dur.signal });
    expect(r).toMatchObject({ durum: "durduruldu", yazilan: 0 });
    expect(kapi.istekler).toEqual([]);
  });
  it("a stop during the wait before a repeat is also clean", async () => {
    const kapi = dbKapisiSahte();
    kapi.hataKoy("baglanti_yok", 1);
    const dur = new AbortController();
    const r = await aktarimiYaz({ dosyalar: kayitlar(10) }, kapi, { sinyal: dur.signal, bekle: async () => dur.abort() });
    expect(r.durum).toBe("durduruldu");
    expect(kapi.istekler).toHaveLength(1);
  });
});
