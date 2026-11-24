import { describe, expect, it } from "vitest";
import { kayitNo } from "./kural";
import { notDuzenle, notEkle, notKaldir } from "./not";
import { notlar } from "./sorgular";
import { ETIKET, SIMDI, depo, nDepo, plan, red } from "./sabit.test";
import type { Adim } from "./tipler";

function ekleler(p: { adimlar: Adim[] }): Extract<Adim, { tur: "ekle" }>[] {
  return p.adimlar.filter((a): a is Extract<Adim, { tur: "ekle" }> => a.tur === "ekle");
}

describe("notEkle", () => {
  it("dosyaya not ekler", () => {
    const p = plan(notEkle(nDepo(), { komutId: "k", dosya: "D-0118", metin: "Karşı taraf sulh istiyor" }, SIMDI, "AY"));
    const d = ekleler(p)[0]?.degerler;
    expect(ekleler(p)[0]?.kayitNo).toBe("N-0005-k7");
    expect(d).toMatchObject({
      TARİH: "2026-11-23 10:00",
      KİM: "AY",
      KAYIT: "D-0118",
      "KAYIT ADI": ETIKET,
      NOT: "Karşı taraf sulh istiyor",
      TÜR: "not",
    });
    expect(p.kirli).toEqual([]);
    expect(p.adimlar).toHaveLength(1);
  });

  it("müvekkil notuyla geri arama görevini tek planda açar", () => {
    const p = plan(
      notEkle(
        depo({ ayrilmis: ["N-0004-k7", "G-0012-k7"] }),
        { komutId: "k", m: "M-0007", metin: "Aradı, rapor sordu", tur: "Telefon", geriArama: { son: "2026-11-24" } },
        SIMDI,
        "AY",
      ),
    );
    const [not, gorev] = ekleler(p);
    expect(not?.kayitNo).toBe("N-0005-k7");
    expect(not?.degerler.KAYIT).toBe("M-0007");
    expect(not?.degerler.TÜR).toBe("Telefon");
    expect(gorev?.kayitNo).toBe("G-0013-k7");
    expect(gorev?.degerler).toMatchObject({
      GÖREV: "Müvekkili geri ara",
      "DOSYA NO": null,
      "SON TARİH": "2026-11-24",
      TÜR: "Geri dönüş",
      KAYNAK: "Müvekkil aradı",
    });
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0013-k7"]);
    expect(p.adimlar).toHaveLength(2);
  });

  it("iki bağı reddeder", () => {
    red(notEkle(depo(), { komutId: "k", dosya: "D-0118", m: "M-0007", metin: "X" }, SIMDI, "AY"), "tek_baglanti");
  });

  it("bağı olmayanı reddeder", () => {
    red(notEkle(depo(), { komutId: "k", metin: "X" }, SIMDI, "AY"), "tek_baglanti");
  });

  it("olmayan dosyayı reddeder", () => {
    red(notEkle(depo(), { komutId: "k", dosya: "D-0999", metin: "X" }, SIMDI, "AY"), "kayit_yok", "dosya");
  });

  it("boş metni reddeder", () => {
    red(notEkle(depo(), { komutId: "k", dosya: "D-0118", metin: "  " }, SIMDI, "AY"), "zorunlu_alan", "metin");
  });

  it("kimliği reddeder", () => {
    red(notEkle(depo(), { komutId: "k", dosya: "D-0118", metin: "12345678901" }, SIMDI, "AY"), "tc_kimlik_yasak", "metin");
  });

  it("geri arama gününü reddeder", () => {
    red(notEkle(depo(), { komutId: "k", dosya: "D-0118", metin: "X", geriArama: { son: "yarın" } }, SIMDI, "AY"), "gecersiz_tarih", "geriArama.son");
  });

  it("kapanmış dosyaya not yazılmasına izin verir", () => {
    const p = plan(notEkle(nDepo(), { komutId: "k", dosya: "D-0120", metin: "Arşivlendi" }, SIMDI, "AY"));
    expect(ekleler(p)[0]?.degerler.KAYIT).toBe("D-0120");
  });
});

describe("notlar", () => {
  it("bağlı notları yeniden eskiye dizer", () => {
    const liste = notlar(
      depo({
        notlar: [
          { kayitNo: kayitNo("N-0001-k7"), tarih: "2026-11-22 09:00", kim: "AY", kayit: kayitNo("D-0118"), kayitAdi: ETIKET, metin: "Eski", tur: "not" },
          { kayitNo: kayitNo("N-0002-k7"), tarih: "2026-11-23 11:00", kim: "AY", kayit: kayitNo("D-0118"), kayitAdi: ETIKET, metin: "Yeni", tur: "not" },
          { kayitNo: kayitNo("N-0003-k7"), tarih: "2026-11-23 12:00", kim: "AY", kayit: kayitNo("M-0007"), kayitAdi: "Kurgu Ltd", metin: "Başka", tur: "Telefon" },
        ],
      }),
      { dosya: "D-0118" },
    );
    expect(liste.map((n) => n.kayitNo)).toEqual(["N-0002-k7", "N-0001-k7"]);
  });
});

const NOTLU = (ust: Partial<Parameters<typeof depo>[0]> = {}) =>
  depo({ notlar: [{ kayitNo: kayitNo("N-0001-k2"), tarih: "2026-11-20 09:00", kim: "AY", kayit: kayitNo("D-0118"), kayitAdi: ETIKET, metin: "İlk söz", tur: "not" }], ...ust });

describe("notDuzenle", () => {
  it("yalnız notun sözlerini değiştirir", () => {
    const p = plan(notDuzenle(NOTLU(), { komutId: "k", not: "N-0001-k2", metin: "  Yeni söz " }, SIMDI, "AY"));
    expect(p.ad).toBe("notDuzenle");
    expect(p.adimlar).toHaveLength(1);
    expect(p.adimlar[0]).toMatchObject({ tur: "yaz", ref: { kayitNo: "N-0001-k2", sekmeId: 12 }, hucreler: [{ alan: "NOT", once: "İlk söz", sonra: "Yeni söz" }] });
  });

  it("boş metni, aynı metni, 11 haneli kimliği ve olmayan notu reddeder", () => {
    red(notDuzenle(NOTLU(), { komutId: "k", not: "N-0001-k2", metin: "  " }, SIMDI, "AY"), "zorunlu_alan", "metin");
    red(notDuzenle(NOTLU(), { komutId: "k", not: "N-0001-k2", metin: "İlk söz" }, SIMDI, "AY"), "degisiklik_yok");
    red(notDuzenle(NOTLU(), { komutId: "k", not: "N-0001-k2", metin: "TC 12345678901" }, SIMDI, "AY"), "tc_kimlik_yasak", "metin");
    red(notDuzenle(NOTLU(), { komutId: "k", not: "N-0999-k2", metin: "x" }, SIMDI, "AY"), "kayit_yok");
  });

  it("kaldırılmış notu düzenlemez", () => {
    red(notDuzenle(NOTLU({ emekli: ["N-0001-k2"] }), { komutId: "k", not: "N-0001-k2", metin: "x" }, SIMDI, "AY"), "kayit_yok");
  });
});

describe("notKaldir", () => {
  it("notu silinenlere kopyalar; satır silinmez; neden yoksa 'Kaldırıldı' yazılır", () => {
    const p = plan(notKaldir(NOTLU(), { komutId: "k", not: "N-0001-k2", neden: "Yanlış dosya" }, SIMDI, "AY"));
    expect(p.adimlar).toEqual([{ tur: "sil", ref: { dosya: "uygulama", sekmeId: 12, kayitNo: "N-0001-k2" }, mod: "silinenler", neden: "Yanlış dosya" }]);
    expect(plan(notKaldir(NOTLU(), { komutId: "k", not: "N-0001-k2" }, SIMDI, "AY")).adimlar[0]).toMatchObject({ neden: "Kaldırıldı" });
  });

  it("olmayan ve zaten kaldırılmış notu reddeder", () => {
    red(notKaldir(NOTLU(), { komutId: "k", not: "N-0999-k2" }, SIMDI, "AY"), "kayit_yok");
    red(notKaldir(NOTLU({ emekli: ["N-0001-k2"] }), { komutId: "k", not: "N-0001-k2" }, SIMDI, "AY"), "kayit_yok");
  });
});
