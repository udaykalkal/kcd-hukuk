import { describe, expect, it } from "vitest";
import { hataMetni } from "../cekirdek/hata";
import { DB_PARTI, dbAktarici } from "./aktariciDb";
import { dbKapisiSahte } from "./aktariciDb.sahte";
import type { Getir } from "./oauth";

const yanit = (status: number, govde: unknown) => ({ status, json: async () => govde });
const kayit = (n: number) => ({ id: `D-${String(n).padStart(4, "0")}`, durum: "Derdest" });

describe("veritabanı kapısı: aktar", () => {
  it("posts the collection and its records to the relay", async () => {
    const gelen: { url: string; init: Parameters<Getir>[1] }[] = [];
    const getir: Getir = async (url, init) => {
      gelen.push({ url, init });
      return yanit(200, { yazilan: 2, kalan: 19998 });
    };
    const s = await dbAktarici(getir).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1), kayit(2)] });
    expect(s).toEqual({ ok: true, deger: { yazilan: 2, kalan: 19998 } });
    expect(gelen[0]?.url).toBe("/aktarici/db/aktar");
    expect(gelen[0]?.init.method).toBe("post");
    expect(JSON.parse(gelen[0]?.init.body ?? "{}")).toEqual({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1), kayit(2)] });
  });
  it("uses the relay's address prefix when there is one", async () => {
    const adresler: string[] = [];
    await dbAktarici(async (u) => (adresler.push(u), yanit(200, { yazilan: 1, kalan: 1 })), "https://x.test").aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] });
    expect(adresler).toEqual(["https://x.test/aktarici/db/aktar"]);
  });
  it("refuses more than 400 records and none, without asking the relay", async () => {
    let cagri = 0;
    const k = dbAktarici(async () => (cagri++, yanit(200, {})));
    expect(await k.aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: Array.from({ length: DB_PARTI + 1 }, (_, i) => kayit(i)) })).toMatchObject({ ok: false, kod: "db_parti_buyuk" });
    expect(await k.aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [] })).toMatchObject({ ok: false, kod: "db_kayit_yok" });
    expect(cagri).toBe(0);
  });
  it.each([
    ["giris_yok", 401, "giris_yok"],
    ["yonetici_degil", 403, "db_yonetici_degil"],
    ["ortam_yok", 400, "db_ortam_yok"],
    ["canli_kapali", 403, "db_canli_kapali"],
    ["koleksiyon_yok", 400, "db_koleksiyon_yok"],
    ["kayit_yok", 400, "db_kayit_yok"],
    ["parti_buyuk", 413, "db_parti_buyuk"],
    ["kayit_bozuk", 422, "db_kayit_bozuk"],
    ["kimlik_bozuk", 422, "db_kimlik_bozuk"],
    ["kimlik_cift", 422, "db_kimlik_cift"],
    ["db_yok", 503, "db_yok"],
    ["db_yetki_yok", 502, "db_yetki_yok"],
    ["db_kota", 429, "db_kota"],
    ["db_hata", 500, "db_hata"],
  ])("the relay's %s becomes its message", async (kod, status, beklenen) => {
    const s = await dbAktarici(async () => yanit(status, { kod })).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] });
    expect(s).toEqual({ ok: false, kod: beklenen });
    expect(hataMetni(beklenen as never).length).toBeGreaterThan(5);
  });
  it("the day's limit carries what is left", async () => {
    const s = await dbAktarici(async () => yanit(429, { kod: "gunluk_sinir", kalan: 120 })).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] });
    expect(s).toEqual({ ok: false, kod: "db_gunluk_sinir", p: { kalan: "120" } });
    expect(hataMetni("db_gunluk_sinir", { kalan: "120" })).toMatch(/120/);
  });
  it("an unknown answer is a database error, a lost line is baglanti_yok", async () => {
    expect(await dbAktarici(async () => yanit(500, { kod: "baska" })).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] })).toMatchObject({ kod: "db_hata" });
    expect(await dbAktarici(async () => yanit(200, { yazilan: "x" })).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] })).toMatchObject({ kod: "db_hata" });
    expect(await dbAktarici(async () => yanit(502, null)).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] })).toMatchObject({ kod: "db_hata" });
    expect(
      await dbAktarici(async () => {
        throw new Error("ağ");
      }).aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1)] }),
    ).toMatchObject({ kod: "baglanti_yok" });
  });
});

describe("veritabanı kapısı: durum", () => {
  it("asks for the environment's counts and the day's allowance", async () => {
    const adresler: string[] = [];
    const s = await dbAktarici(async (u) => (adresler.push(u), yanit(200, { sayilar: { dosyalar: 12, muvekkiller: 3 }, kota: { gun: "2026-11-25", yazilan: 100, kalan: 19900, sinir: 20000 } }))).durum("deneme");
    expect(adresler).toEqual(["/aktarici/db/durum?ortam=deneme"]);
    expect(s).toEqual({ ok: true, deger: { sayilar: { dosyalar: 12, muvekkiller: 3 }, kota: { gun: "2026-11-25", yazilan: 100, kalan: 19900, sinir: 20000 } } });
  });
  it("answers with the relay's reason or a lost line", async () => {
    expect(await dbAktarici(async () => yanit(403, { kod: "yonetici_degil" })).durum("deneme")).toEqual({ ok: false, kod: "db_yonetici_degil" });
    expect(await dbAktarici(async () => yanit(200, { sayilar: {} })).durum("deneme")).toMatchObject({ kod: "db_hata" });
    expect(
      await dbAktarici(async () => {
        throw new Error("ağ");
      }).durum("deneme"),
    ).toMatchObject({ kod: "baglanti_yok" });
  });
});

describe("the fake door", () => {
  it("keeps records by id, counts the allowance and refuses past it", async () => {
    const k = dbKapisiSahte({ sinir: 3 });
    expect(await k.aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(1), kayit(2)] })).toEqual({ ok: true, deger: { yazilan: 2, kalan: 1 } });
    expect(await k.aktar({ ortam: "deneme", koleksiyon: "dosyalar", kayitlar: [kayit(3), kayit(4)] })).toEqual({ ok: false, kod: "db_gunluk_sinir", p: { kalan: "1" } });
    expect(k.kayitlar.dosyalar?.size).toBe(2);
    expect((await k.durum("deneme")).ok).toBe(true);
  });
});
