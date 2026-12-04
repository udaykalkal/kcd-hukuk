import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { anahtarDeposuKoy, bellekAnahtarDeposu } from "../../../cekirdek/sifreli";
import { ORTAK_ANAHTAR } from "../../../oturum/ortakBilgisayar";
import { SOHBET_ENFAZLA, SOHBET_MESAJ, sohbetAnahtar, sohbetOku as kayitliOku, sohbetSakla } from "../asistan/sohbetKalici";
import { dosyaSohbetiniSec, sohbetOzetleri, sohbetAdlandir, sohbetBurolu, sohbetBuroluIsaretle, dosyaMesajiEkle, dosyaSohbetiOku, mesajEkle, sohbetDeposu, sohbetKisiKoy, sohbetiSil, sohbetOku, sohbetYazmaBekle, sohbetYuklemeBekle, type Mesaj } from "./sohbetDurum";

const GUN = 86_400_000;
const SIMDI = new Date("2026-12-01T10:00:00Z");
const KISI = "ayse@k.com";

function depo(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage;
}
const m = (kim: Mesaj["kim"], metin: string, yas = 0): Mesaj => ({ kim, metin, at: SIMDI.getTime() - yas * GUN });

/** Çıkış and the next sign-in: the memory is emptied (and written first), then the person comes back. */
async function cikisVeDonus(d: Storage, kisi = KISI) {
  sohbetDeposu.temizle();
  await sohbetYazmaBekle();
  sohbetKisiKoy("", SIMDI, d);
  sohbetKisiKoy(kisi, SIMDI, d);
  await sohbetYuklemeBekle();
}

beforeEach(() => {
  anahtarDeposuKoy(bellekAnahtarDeposu());
  sohbetKisiKoy("", SIMDI);
  sohbetDeposu.temizle();
});
afterEach(() => { sohbetDeposu.temizle(); sohbetKisiKoy(""); anahtarDeposuKoy(undefined); });

describe("18-A-08 conversations kept on the device", () => {
  it("F14: a reload (Çıkış and back) keeps the thread of the page and of a file, in order", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("ben", "Soru", SIMDI.getTime());
    mesajEkle("model", "Yanıt", SIMDI.getTime());
    dosyaMesajiEkle("D-0001", m("ben", "Dosya sorusu"));
    await cikisVeDonus(d);
    // 2.22.1: the page opens on its start screen; its earlier conversation is in the list ("Son konuşmalar") and reopens from there
    expect(sohbetOku()).toEqual([]);
    const eski = sohbetOzetleri().find((o) => o.kayitNo === "");
    expect(eski).toMatchObject({ ilkSoru: "Soru", mesajSayisi: 2 });
    dosyaSohbetiniSec("", eski!.anahtar);
    expect(sohbetOku().map((x) => x.metin)).toEqual(["Soru", "Yanıt"]);
    expect(dosyaSohbetiOku("D-0001").map((x) => x.metin)).toEqual(["Dosya sorusu"]);
  });

  it("what is on the device is encrypted: no word of the thread is readable in storage", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("ben", "Gizli müvekkil sorusu", SIMDI.getTime());
    sohbetDeposu.temizle();
    await sohbetYazmaBekle();
    const ham = d.getItem(sohbetAnahtar(KISI));
    expect(ham).toBeTruthy();
    expect(ham).not.toContain("Gizli");
  });

  it("Çıkış keeps the name a conversation was given and the mark that office material was sent", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("ben", "Soru", SIMDI.getTime());
    const anahtar = sohbetOzetleri()[0]!.anahtar;
    sohbetAdlandir(anahtar, "Kira işi");
    sohbetBuroluIsaretle(anahtar);
    await cikisVeDonus(d);
    expect(sohbetOzetleri()[0]).toMatchObject({ anahtar, ad: "Kira işi" });
    expect(sohbetBurolu(anahtar)).toBe(true);
  });

  it("another person never gets it", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("ben", "Ayşe'nin sorusu", SIMDI.getTime());
    await cikisVeDonus(d, "baska@k.com");
    expect(sohbetOku()).toEqual([]);
  });

  it("a shared computer stores nothing and brings nothing back", async () => {
    const d = depo();
    d.setItem(ORTAK_ANAHTAR, "1");
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("ben", "Soru", SIMDI.getTime());
    await cikisVeDonus(d);
    expect(sohbetOku()).toEqual([]);
    expect(d.getItem(sohbetAnahtar(KISI))).toBeNull();
  });

  it("it is written a moment after a finished turn, without Çıkış (debounced)", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    mesajEkle("model", "Yanıt", SIMDI.getTime());
    expect(d.getItem(sohbetAnahtar(KISI))).toBeNull();
    await new Promise((r) => setTimeout(r, 1300));
    await sohbetYazmaBekle();
    expect(d.getItem(sohbetAnahtar(KISI))).toBeTruthy();
  });

  it("'Yeni sohbet' takes it off the device too", async () => {
    const d = depo();
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    dosyaMesajiEkle("D-0001", m("ben", "Soru"));
    sohbetDeposu.temizle();
    await sohbetYazmaBekle();
    sohbetKisiKoy("", SIMDI, d);
    sohbetKisiKoy(KISI, SIMDI, d);
    await sohbetYuklemeBekle();
    expect(dosyaSohbetiOku("D-0001")).toHaveLength(1);
    sohbetiSil("D-0001");
    await new Promise((r) => setTimeout(r, 1300));
    await sohbetYazmaBekle();
    expect(await kayitliOku(d, KISI, SIMDI)).toEqual([]);
  });

  it("older than 30 days is dropped; at most 20 conversations of 30 messages are kept", async () => {
    const d = depo();
    const mesajlar = Array.from({ length: 40 }, (_, i) => m("ben", `m${i}`, 1));
    const kayitlar = [
      ...Array.from({ length: 25 }, (_, i) => ({ anahtar: `D-${i}`, guncel: SIMDI.getTime() - (i + 1) * 3600_000, mesajlar })),
      { anahtar: "eski", guncel: SIMDI.getTime() - 31 * GUN, mesajlar: [m("ben", "eski", 31)] },
    ];
    expect(await sohbetSakla(d, KISI, kayitlar)).toBe(true);
    const oku = await kayitliOku(d, KISI, SIMDI);
    expect(oku).toHaveLength(SOHBET_ENFAZLA);
    expect(oku.every((k) => k.mesajlar.length === SOHBET_MESAJ)).toBe(true);
    expect(oku.some((k) => k.anahtar === "eski")).toBe(false);
    expect(oku[0]?.mesajlar[0]?.metin).toBe("m10");
  });

  it("a tampered entry is dropped on its own; the good ones stay", async () => {
    const d = depo();
    const iyi = { anahtar: "D-1", guncel: SIMDI.getTime(), mesajlar: [m("ben", "iyi")] };
    const kotu = { anahtar: "D-2", guncel: SIMDI.getTime(), mesajlar: [{ kim: "root", metin: "x", at: 1 }] } as never;
    const kotuEk = { anahtar: "D-3", guncel: SIMDI.getTime(), mesajlar: [{ kim: "model", metin: "x", at: SIMDI.getTime(), ek: { okunan: "yok" } }] } as never;
    await sohbetSakla(d, KISI, [iyi, kotu, kotuEk]);
    expect((await kayitliOku(d, KISI, SIMDI)).map((k) => k.anahtar)).toEqual(["D-1"]);
  });

  it("20-UA-01 the marks of an answer keep their names on the device; the text that was read is never written", async () => {
    const d = depo();
    const ek = { okunan: ["A.pdf"], acilabilir: false, baslik: "s", kaynaklar: [{ etiket: "B1", ad: "A.pdf", metin: "GİZLİ BELGE METNİ" }] };
    await sohbetSakla(d, KISI, [{ anahtar: "D-1", guncel: SIMDI.getTime(), mesajlar: [{ kim: "model", metin: "x [B1]", at: SIMDI.getTime(), ek }] }]);
    expect(Object.values(d as unknown as Record<string, string>).join("")).not.toContain("GİZLİ");
    const oku = await kayitliOku(d, KISI, SIMDI);
    expect(oku[0]?.mesajlar[0]?.ek?.kaynaklar).toEqual([{ etiket: "B1", ad: "A.pdf" }]);
  });

  it("an entry that is not encrypted is not trusted: it is removed", async () => {
    const d = depo();
    d.setItem(sohbetAnahtar(KISI), JSON.stringify({ v: 1, kayitlar: [{ anahtar: "D-1", guncel: SIMDI.getTime(), mesajlar: [m("ben", "düz yazı")] }] }));
    expect(await kayitliOku(d, KISI, SIMDI)).toEqual([]);
    expect(d.getItem(sohbetAnahtar(KISI))).toBeNull();
  });

  it("keeps the mark that office material was sent", async () => {
    const d = depo();
    await sohbetSakla(d, KISI, [{ anahtar: "#1", guncel: SIMDI.getTime(), dosyaBagli: true, mesajlar: [m("ben", "soru")] }]);
    expect((await kayitliOku(d, KISI, SIMDI))[0]?.dosyaBagli).toBe(true);
  });
});
