import { describe, expect, it } from "vitest";
import { toplantiEkle } from "./gorev";
import { kayitNo } from "./kural";
import { toplantiTarihleri } from "./sorgular";
import { SIMDI, depo, gDepo, plan, red, adimEkle } from "./sabit.test";

describe("toplantiEkle", () => {
  it("arabuluculuk dosyasına toplantı ve türetilmiş metni yazar", () => {
    const p = plan(
      toplantiEkle(
        gDepo(),
        { komutId: "k", baslik: "1. oturum", tarih: "2026-12-03", saat: "14:00", dosya: "D-0132", katilanlar: ["AY"] },
        SIMDI,
        "AY",
      ),
    );
    const d = adimEkle(p).degerler;
    expect(adimEkle(p).kayitNo).toBe("G-0013-k7");
    expect(d).toMatchObject({
      DURUM: "Açık",
      TÜR: "Toplantı",
      GÖREV: "1. oturum",
      "SON TARİH": "2026-12-03",
      SAAT: "14:00",
      "DOSYA NO": "D-0132",
      "MÜVEKKİL NO": "M-0007",
      SORUMLU: "AY",
      KAYNAK: "uygulama",
    });
    expect(JSON.stringify(d)).not.toContain("KATILAN");
    const yaz = p.adimlar.find((a) => a.tur === "yaz");
    expect(yaz).toMatchObject({
      tur: "yaz",
      ref: { dosya: "dosya", kayitNo: "D-0132" },
      hucreler: [{ alan: "TOPLANTI TARİHLERİ", once: null, sonra: "sonraki 03.12.2026 14:00" }],
    });
    expect(p.kirli.map((k) => k.kayitNo)).toEqual(["G-0013-k7"]);
  });

  it("dosyasız ofis toplantısını kirli bırakır", () => {
    const p = plan(toplantiEkle(gDepo(), { komutId: "k", baslik: "Ofis toplantısı", tarih: "2026-11-25", saat: "09:00" }, SIMDI, "AY"));
    expect(adimEkle(p).degerler["DOSYA NO"]).toBeNull();
    expect(adimEkle(p).degerler.TÜR).toBe("Toplantı");
    expect(p.adimlar).toHaveLength(1);
    expect(p.kirli).toHaveLength(1);
  });

  it("saati zorunlu tutar", () => {
    red(toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "2026-11-25" }, SIMDI, "AY"), "zorunlu_alan", "saat");
  });

  it("yazılı tarihi reddeder", () => {
    red(toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "03.12.2026", saat: "14:00" }, SIMDI, "AY"), "gecersiz_tarih", "tarih");
  });

  it("eksik saati reddeder", () => {
    red(toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "2026-12-03", saat: "14" }, SIMDI, "AY"), "gecersiz_saat", "saat");
  });

  it("olmayan dosyayı reddeder", () => {
    red(toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "2026-12-03", saat: "14:00", dosya: "D-0999" }, SIMDI, "AY"), "kayit_yok", "dosya");
  });

  it("ekip dışı katılımcıyı reddeder", () => {
    red(
      toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "2026-12-03", saat: "14:00", katilanlar: ["ZZ"] }, SIMDI, "AY"),
      "gecersiz_secim",
      "katilanlar",
    );
  });

  it("nottaki kimliği reddeder", () => {
    red(
      toplantiEkle(depo(), { komutId: "k", baslik: "X", tarih: "2026-12-03", saat: "14:00", not: "… 12345678901" }, SIMDI, "AY"),
      "tc_kimlik_yasak",
      "not",
    );
  });

  it("gelen takvim kimliğini kaynak olarak yazar, ikinci etkinlik açmaz", () => {
    const p = plan(
      toplantiEkle(
        gDepo(),
        { komutId: "k", baslik: "Müvekkil görüşmesi", tarih: "2026-11-23", saat: "16:00", dosya: "D-0118", takvimKimligi: "ev-77" },
        SIMDI,
        "AY",
      ),
    );
    expect(adimEkle(p).degerler.KAYNAK).toBe("Google Takvim");
    expect(adimEkle(p).degerler.AYRINTI).toBe('{"takvimKimligi":"ev-77"}');
    expect(p.adimlar.some((a) => a.tur === "yaz")).toBe(false);
    expect(p.kirli).toHaveLength(1);
  });
});

describe("toplantiTarihleri", () => {
  it("sıradaki günü ve yapılmış sayısını birleştirir", () => {
    const temel = depo();
    const ozet = toplantiTarihleri(
      depo({
        gorevler: [
          ...temel.gorevler,
          { kayitNo: kayitNo("G-0080-k7"), is: "eski", durum: "Açık", tur: "Toplantı", dosyaNo: "D-0132", son: "2026-11-10", saat: "09:00", sorumlu: "AY" },
          { kayitNo: kayitNo("G-0081-k7"), is: "yeni", durum: "Açık", tur: "Toplantı", dosyaNo: "D-0132", son: "2026-12-03", saat: "14:00", sorumlu: "AY" },
          { kayitNo: kayitNo("G-0082-k7"), is: "yok", durum: "İptal", tur: "Toplantı", dosyaNo: "D-0132", son: "2026-11-01", sorumlu: "AY" },
        ],
      }),
      "D-0132",
      SIMDI,
    );
    expect(ozet.metin).toBe("sonraki 03.12.2026 14:00 · 1 toplantı yapıldı");
    expect(ozet.yapilan).toBe(1);
    expect(ozet.sonraki).toEqual({ tarih: "2026-12-03", saat: "14:00" });
  });
});
