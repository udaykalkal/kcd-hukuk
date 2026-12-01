import { describe, expect, it } from "vitest";
import { etkinlikSatiri } from "./etkinlik";
import { kayitNo } from "./kural";
import { denetimKaydi, dosyaGecmisi } from "./sorgular";
import { depo } from "./sabit.test";
import type { Plan } from "./tipler";

function yazPlan(alan: string, once: string | number | null, sonra: string | number | null, ust: Partial<Plan> = {}): Plan {
  return {
    komutId: "k",
    ad: "dosyaAlanDuzenle",
    kim: "AY",
    at: "2026-11-23 10:00",
    kirli: [],
    ...ust,
    adimlar: ust.adimlar ?? [
      {
        tur: "yaz",
        ref: { dosya: "dosya", sekmeId: 1, kayitNo: kayitNo("D-0118") },
        hucreler: [{ alan, once, sonra }],
      },
    ],
  };
}

function olay(p: Plan): { no: string; metin: string; kim: string; cihaz: string; zaman: string; kayit: string } {
  const a = [...p.adimlar].reverse().find((x) => x.tur === "ekle" && x.sekme.ad === "ETKİNLİK");
  if (!a || a.tur !== "ekle") throw new Error("satır yok");
  return {
    no: a.kayitNo,
    metin: String(a.degerler.OLAY),
    kim: String(a.degerler.KİM),
    cihaz: String(a.degerler.CİHAZ),
    zaman: String(a.degerler["TARİH-SAAT"]),
    kayit: String(a.degerler.KAYIT),
  };
}

describe("etkinlikSatiri", () => {
  const depoH = () => depo({ ayrilmis: ["H-0100-k7"] });

  it("metin değişimini kim ve zamanla yazar", () => {
    const satir = olay(etkinlikSatiri(yazPlan("KARŞI TARAF", "Deneme Ltd", "Deneme Ltd. Şti."), depoH()));
    expect(satir.no).toBe("H-0101-k7");
    expect(satir.zaman).toBe("2026-11-23 10:00");
    expect(satir.kim).toBe("AY");
    expect(satir.cihaz).toBe("k7");
    expect(satir.kayit).toBe("D-0118");
    expect(satir.metin).toBe("Dosya alanı değişti — karşı taraf: “Deneme Ltd” → “Deneme Ltd. Şti.” · D-0118");
  });

  it("para alanının tutarını yazmaz", () => {
    const satir = olay(
      etkinlikSatiri(yazPlan("DAVA DEĞERİ", 0, 15000000), depo({ ayrilmis: ["H-0100-k7"], paraAlanlar: ["DAVA DEĞERİ"] })),
    );
    expect(satir.metin).toBe("Dosya alanı değişti — dava değeri · D-0118");
    expect(satir.metin).not.toContain("15000000");
  });

  it("pin değerini yazmaz", () => {
    const p: Plan = {
      komutId: "k",
      ad: "pinBelirle",
      kim: "AY",
      at: "2026-11-23 10:00",
      kirli: [],
      adimlar: [
        {
          tur: "yaz",
          ref: { dosya: "bag", sekmeId: 1, kayitNo: kayitNo("AY") },
          hucreler: [{ alan: "PIN", once: null, sonra: "t1$h1" }],
        },
      ],
    };
    const satir = olay(etkinlikSatiri(p, depoH()));
    expect(satir.metin).toBe("PIN değişti · AY");
    expect(satir.metin).not.toContain("t1$h1");
  });

  it("ayrıntıyı 60 karakterde keser", () => {
    const konu = "k".repeat(201);
    const detay = `konu: “eski” → “${konu}”`.slice(0, 60) + "…";
    const satir = olay(etkinlikSatiri(yazPlan("KONU", "eski", konu), depoH()));
    expect(satir.metin).toBe(`Dosya alanı değişti — ${detay} · D-0118`);
    expect(satir.metin).not.toContain(konu);
  });

  it("geri almayı kendi satırı olarak yazar", () => {
    const p = yazPlan("KARŞI TARAF", "Deneme Ltd", "Deneme Ltd. Şti.", { ad: "geriAl", geriKomut: "dosyaAlanDuzenle" });
    expect(olay(etkinlikSatiri(p, depoH())).metin).toBe("Geri alındı — Dosya alanı değişti · D-0118");
  });

  it("ikinci satır ve hata planı eklemez", () => {
    const bir = etkinlikSatiri(yazPlan("KONU", "a", "b"), depoH());
    expect(etkinlikSatiri(bir, depoH()).adimlar.filter((a) => a.tur === "ekle" && a.sekme.ad === "ETKİNLİK")).toHaveLength(1);
    const hata: Plan = {
      komutId: "k",
      ad: "hataKaydet",
      kim: "AY",
      at: "2026-11-23 10:00",
      kirli: [],
      adimlar: [{ tur: "ekle", sekme: { dosya: "uygulama", sekmeId: 9, ad: "HATALAR" }, kayitNo: kayitNo("HT-0004-k7"), degerler: {} }],
    };
    expect(etkinlikSatiri(hata, depoH()).adimlar).toHaveLength(1);
  });

  it("belge metnini ve mükerrer onayını adlandırır", () => {
    const p = yazPlan("METİN", "", "uzun belge metni", { onay: "mukerrer" });
    const satir = olay(etkinlikSatiri(p, depo({ ayrilmis: ["H-0100-k7"], belgeAlanlar: ["METİN"] })));
    expect(satir.metin).not.toContain("uzun belge");
    expect(satir.metin).toContain("mükerrer olduğu onaylandı");
    expect(satir.metin).toContain("metin");
  });
});

describe("dosyaGecmisi", () => {
  it("aynı günde olayı notun önüne alır", () => {
    const gunler = dosyaGecmisi(
      depo({
        notlar: [
          {
            kayitNo: kayitNo("N-0001-k7"),
            tarih: "2026-11-23 09:00",
            kim: "AY",
            kayit: kayitNo("D-0118"),
            kayitAdi: "x",
            metin: "Karşı taraf sulh istiyor",
            tur: "not",
          },
        ],
        etkinlik: [
          { kayitNo: kayitNo("H-0001-k7"), zaman: "2026-11-23 09:30", kim: "AY", cihaz: "k7", kayit: "D-0118", olay: "Not eklendi · D-0118" },
          { kayitNo: kayitNo("H-0002-k7"), zaman: "2026-11-23 08:00", kim: "AY", cihaz: "k7", kayit: "G-0040-k2", olay: "Görev eklendi · G-0040-k2" },
          { kayitNo: kayitNo("H-0003-k7"), zaman: "2026-11-23 07:00", kim: "AY", cihaz: "k7", kayit: "D-0999", olay: "Başka dosya" },
        ],
        yazismalar: [
          {
            kayitNo: kayitNo("YZ-0003-k7"),
            tarih: "2026-11-22 15:00",
            muvekkilNo: kayitNo("M-0007"),
            dosyaNo: "D-0118",
            kanal: "E-posta",
            konu: "Duruşma sonucu",
            kim: "AY",
            yon: "Giden",
          },
        ],
      }),
      "D-0118",
      "tumu",
    );
    expect(gunler.map((g) => g.gun)).toEqual(["2026-11-23", "2026-11-22"]);
    expect(gunler[0]?.satirlar.map((s) => s.saat)).toEqual(["09:30", "09:00", "08:00"]);
    expect(gunler[0]?.satirlar.map((s) => s.tur)).toEqual(["olay", "not", "olay"]);
    expect(gunler[1]?.satirlar[0]?.tur).toBe("yazisma");
    expect(gunler[1]?.satirlar[0]?.baslik).toBe("Duruşma sonucu");
  });
});

describe("denetimKaydi", () => {
  const satirlar = () =>
    depo({
      etkinlik: [
        { kayitNo: kayitNo("H-0001-k7"), zaman: "2026-11-23 09:00", kim: "AY", cihaz: "k7", kayit: "G-0040-k2", olay: "Görev silindi · G-0040-k2" },
        { kayitNo: kayitNo("H-0002-k7"), zaman: "2026-11-23 09:10", kim: "AY", cihaz: "k7", kayit: "EM-0001-k2", olay: "Emsal çıkarıldı · EM-0001-k2" },
        { kayitNo: kayitNo("H-0003-k7"), zaman: "2026-11-23 09:20", kim: "AY", cihaz: "k7", kayit: "D-0118", olay: "Dosya alanı değişti — karşı taraf · D-0118" },
        { kayitNo: kayitNo("H-0004-k7"), zaman: "2026-11-23 09:30", kim: "AY", cihaz: "k7", kayit: "D-0118", olay: "mükerrer olduğu onaylandı · D-0118" },
        { kayitNo: kayitNo("H-0005-k7"), zaman: "2026-11-23 09:40", kim: "", cihaz: "k7", kayit: "D-0118", olay: "Bağlantı yenilendi" },
      ],
    });

  it("silme satırlarını yeniden eskiye seçer", () => {
    const silme = denetimKaydi(satirlar(), { tur: "silme" });
    expect(silme.map((s) => s.kayit)).toEqual(["EM-0001-k2", "G-0040-k2"]);
    expect(silme.every((s) => s.tur === "silme")).toBe(true);
  });

  it("uyarı, sistem ve aramayı ayırır", () => {
    expect(denetimKaydi(satirlar(), { tur: "uyari" }).map((s) => s.kayit)).toEqual(["D-0118"]);
    expect(denetimKaydi(satirlar(), { tur: "sistem" })[0]?.ne).toBe("Bağlantı yenilendi");
    expect(denetimKaydi(satirlar(), { arama: "emsal" }).map((s) => s.kayit)).toEqual(["EM-0001-k2"]);
  });
});

describe("dosyaGecmisi · a calculation note (19-K-05)", () => {
  it("shows 'Hesap', never the stored period data, as the note's detail", () => {
    const not = (tur: string) => dosyaGecmisi(depo({ notlar: [{ kayitNo: kayitNo("N-0002-k7"), tarih: "2026-11-23 09:00", kim: "AY", kayit: kayitNo("D-0118"), kayitAdi: "x", metin: "Kıdem hesabı", tur }] }), "D-0118", "notlar")[0]!.satirlar[0]!;
    expect(not('hesap|[{"tablo":"kidem-tavani","gun":"2026-03-01","bas":"2026-01-01","bit":"2026-06-30"}]').ayrinti).toBe("Hesap");
    expect(not("not").ayrinti).toBeUndefined();
  });
});
