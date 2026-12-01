import { describe, expect, it } from "vitest";
import type { AlanBaslik } from "../../sema/baslik";
import { BELGE_ALAN, GOREV_ALAN, NOT_ALAN, SURE_ALAN, TEBLIGAT_ALAN } from "../../sema/kayitlar";
import { DURUSMA_ALAN } from "../../sema/listeler";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { dosyaGecmisi, sonOlaylar, type OfisFotografi } from "./sorgular";

/** A grid under the real headings of a schema, from rows given by field name. */
function izgara(alanlar: readonly AlanBaslik[], satirlar: Record<string, string>[]): string[][] {
  return [alanlar.map((a) => a.basliklar[0] ?? ""), ...satirlar.map((s) => alanlar.map((a) => s[a.alan] ?? ""))];
}

const F: OfisFotografi = {
  davalar: [], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [],
  durusmalar: izgara(DURUSMA_ALAN, [{ kayit: "H-1", dosya: "D-0001", tarih: "10.12.2026", saat: "10:00", mahkeme: "3. Asliye Hukuk" }, { kayit: "H-9", dosya: "D-0002", tarih: "11.12.2026" }]),
  bitenDurusmalar: izgara(DURUSMA_ALAN, [{ kayit: "H-0", dosya: "D-0001", tarih: "05.10.2026", mahkeme: "3. Asliye Hukuk", sonuc: "Ertelendi" }]),
  emekli: new Set(["G-9"]),
  masrafYillari: [2026],
  sureler: izgara(SURE_ALAN, [
    { kayit: "S-1", dosyaNo: "D-0001", tur: "Cevap", baslangic: "01.11.2026", son: "15.11.2026", durum: "Açık" },
    { kayit: "S-2", dosyaNo: "D-0001", tur: "İstinaf", baslangic: "02.11.2026", son: "20.11.2026", durum: "Tamamlandı", tamamlanma: "18.11.2026" },
    { kayit: "S-4", dosyaNo: "D-0002", tur: "Başka", baslangic: "03.11.2026", son: "20.11.2026", durum: "Açık" },
  ]),
  geriAlinanSureler: izgara(SURE_ALAN, [{ kayit: "S-3", dosyaNo: "D-0001", tur: "İtiraz", baslangic: "03.11.2026", son: "30.11.2026", durum: "Açık", neZaman: "04.11.2026 09:00" }]),
  tebligatlar: izgara(TEBLIGAT_ALAN, [{ kayit: "T-1", dosyaNo: "D-0001", teblig: "30.10.2026", konu: "Dava dilekçesi" }]),
  gorevler: izgara(GOREV_ALAN, [
    { kayit: "G-1", dosyaNo: "D-0001", gorev: "Cevap hazırla", durum: "Açık", olusturma: "02.11.2026", son: "12.11.2026" },
    { kayit: "G-9", dosyaNo: "D-0001", gorev: "Emekli görev", durum: "Açık", olusturma: "02.11.2026" },
  ]),
  notlar: izgara(NOT_ALAN, [{ no: "N-1", kayit: "D-0001", not: "Müvekkille görüşüldü", tarih: "06.11.2026 11:00" }]),
  belgeKayitlari: izgara(BELGE_ALAN, [{ kayit: "B-1", dosyaNo: "D-0001", ad: "Cevap dilekçesi", gonderim: "14.11.2026", durum: "Gönderildi" }]),
  masraf: izgara([...MASRAF_DEFTER_ALAN, { alan: "yil", basliklar: ["YIL"], tur: "metin", yazar: "program", gizlilik: "-" }], [{ kayit: "M-1", dosyaNo: "D-0001", tarih: "08.11.2026", nevi: "Harç", aciklama: "Başvuru harcı", gider: "500", yil: "2026" }]),
};

describe("dosyaGecmisi", () => {
  const l = dosyaGecmisi(F, "D-0001");

  it("lists a hearing (live and finished), deadline (opened, completed, cancelled), service, task, note, document and payment", () => {
    const turler = new Set(l.map((s) => s.tur));
    expect(turler).toEqual(new Set(["durusma", "sure", "teblig", "gorev", "not", "belge", "odeme"]));
    expect(l.filter((s) => s.tur === "durusma").map((s) => s.durum).sort()).toEqual(["Bekliyor", "Bitti"]);
    const sure = l.filter((s) => s.tur === "sure").map((s) => s.baslik);
    expect(sure.some((b) => b.startsWith("Süre açıldı") && b.includes("Cevap"))).toBe(true);
    expect(sure.some((b) => b.startsWith("Süre tamamlandı") && b.includes("İstinaf"))).toBe(true);
    expect(sure.some((b) => b.startsWith("Süre iptal edildi") && b.includes("İtiraz"))).toBe(true);
  });

  it("is newest first", () => {
    const t = l.map((s) => s.tarih);
    expect(t).toEqual([...t].sort().reverse());
    expect(l[0]?.tarih).toBe("2026-12-10");
  });

  it("holds only this file's rows and leaves retired rows out", () => {
    expect(l.some((s) => s.baslik.includes("Başka"))).toBe(false);
    expect(l.some((s) => s.baslik.includes("Emekli görev"))).toBe(false);
    expect(dosyaGecmisi(F, "D-0002").map((s) => s.tur).sort()).toEqual(["durusma", "sure"]);
  });

  it("gives an empty list for an unknown file or no picture", () => {
    expect(dosyaGecmisi(F, "D-9999")).toEqual([]);
    expect(dosyaGecmisi(null, "D-0001")).toEqual([]);
  });

  it("sonOlaylar gives the newest eight", () => {
    const s = sonOlaylar(F, "D-0001");
    expect(s).toHaveLength(8);
    expect(s).toEqual(l.slice(0, 8));
    expect(sonOlaylar(F, "D-0001", 3)).toHaveLength(3);
  });
});

describe("16-K2-02b: a line whose name is missing has no colon and no dangling dot", () => {
  it("an unnamed deadline, completion, cancellation, service and hearing read plainly", () => {
    const f: OfisFotografi = {
      ...F,
      durusmalar: izgara(DURUSMA_ALAN, [{ kayit: "H-7", dosya: "D-0007", tarih: "10.12.2026" }]),
      bitenDurusmalar: [],
      sureler: izgara(SURE_ALAN, [{ kayit: "S-7", dosyaNo: "D-0007", baslangic: "01.11.2026", son: "15.11.2026", durum: "Açık", tamamlanma: "10.11.2026" }]),
      geriAlinanSureler: izgara(SURE_ALAN, [{ kayit: "S-8", dosyaNo: "D-0007", baslangic: "03.11.2026", durum: "Açık", neZaman: "04.11.2026 09:00" }]),
      tebligatlar: izgara(TEBLIGAT_ALAN, [{ kayit: "T-7", dosyaNo: "D-0007", teblig: "30.10.2026" }]),
      gorevler: [], notlar: [], belgeKayitlari: [], masraf: [],
    };
    const basliklar = dosyaGecmisi(f, "D-0007").map((g) => g.baslik);
    expect(basliklar).toEqual(expect.arrayContaining(["Süre açıldı", "Süre tamamlandı", "Süre iptal edildi", "Tebliğ", "Duruşma"]));
    for (const b of basliklar) expect(b).not.toMatch(/:\s*$|:\s·|·\s*$/);
  });
});

