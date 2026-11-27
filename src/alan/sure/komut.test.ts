import { describe, expect, it } from "vitest";
import type { Deger } from "../../cekirdek/kayit";
import { kuralBul } from "../../cekirdek/sure";
import type { SureDeposu, SureSatiri } from "./depo";
import { sureliIsMetni } from "./is";
import { sureBelirle, sureIptal, sureKuraliOnayla, sureTamamla, tebligatKaydet } from "./komut";
import { planMi, type SurePlan } from "./plan";
import type { Reddet } from "../../cekirdek/sure";

const SIMDI = new Date("2026-11-20T07:00:00.000Z");
const KIM = "Ahmet";
const DAMGA = "2026-11-20T10:00:00+03:00";

function satir(p: Partial<SureSatiri> = {}): SureSatiri {
  return {
    kayitNo: "E-0700-k1",
    dosya: "D-0118",
    baslik: "İstinaf",
    baslangic: "2026-11-02",
    sonGun: "2026-11-16",
    guvenli: "2026-11-16",
    dayanak: "HMK m. 345 (tebliğden 2 hafta); adli tatil HMK m. 104",
    durum: "Onaylandı",
    sorumlu: "Ahmet",
    onaylayan: "Ahmet",
    onayTarihi: "2026-11-02",
    kaynak: "",
    kural: "hmk_istinaf",
    karsi: "",
    sureKaynagi: "uygulama",
    kim: "Ahmet",
    neZaman: "",
    neden: "",
    uyap: "",
    tamamlayan: "",
    tamamlanma: "",
    tebligat: "fiziki",
    ivedi: false,
    tutuklu: false,
    n: null,
    birim: null,
    ...p,
  };
}

function f(p: { sureli?: string; durum?: string; sureler?: SureSatiri[] } = {}): SureDeposu {
  return {
    cihaz: "a7k",
    yer: {
      kayitlarDosya: "uygulama",
      sureler: 10,
      tebligat: 11,
      listeDosya: "dosya",
      davalar: 1,
      icra: 2,
      baglantiDosya: "baglanti",
      ayarlar: 3,
    },
    dosyalar: [
      {
        kayitNo: "D-0118",
        tur: "dava",
        muvekkil: "Ayşe Yılmaz",
        ad: "2026/41",
        sureliIs: p.sureli ?? "",
        davaTuru: "",
        konu: "",
        sifat: "",
      },
    ],
    sureler: p.sureler ?? [satir(p.durum ? { durum: p.durum } : {})],
    tebligatlar: [],
    ekip: [
      { ad: "Ahmet", rol: "avukat" },
      { ad: "Selin", rol: "stajyer" },
    ],
    ayarlar: [],
    numaralar: [],
    tavanE: 0,
    tavanT: 0,
    buro: "KCD",
    takvimId: "takvim-1",
  };
}

function plan(s: SurePlan | Reddet): SurePlan {
  if (!planMi(s)) throw new Error(s.kod);
  return s;
}

function hucre(s: SurePlan, no: string, alan: string): { once: Deger; sonra: Deger } {
  for (const a of s.adimlar) {
    if (a.tur === "yaz" && a.ref.kayitNo === no) {
      const h = a.hucreler.find((x) => x.alan === alan);
      if (h) return { once: h.once, sonra: h.sonra };
    }
  }
  throw new Error(`${no} ${alan}`);
}

function ekle(s: SurePlan, tur: string): Record<string, Deger> {
  const a = s.adimlar.find((x) => x.tur === "ekle" && x.sekme.tur === tur);
  if (!a || a.tur !== "ekle") throw new Error(tur);
  return a.degerler;
}

const B1 = {
  dosya: "D-0118",
  kaynak: "uygulama",
  kuralId: "hmk_istinaf",
  baslangic: "2026-11-02",
  tebligat: "fiziki" as const,
  sonGun: "2026-11-16",
  baslik: "İstinaf",
};

describe("sureBelirle", () => {
  it("B1 saves the calculated day and the program's deadline sentence", () => {
    const s = plan(sureBelirle(f(), B1, SIMDI, KIM));
    const row = ekle(s, "sureler");
    expect(row["KAYIT NO"]).toBe("E-0701-a7k");
    expect(row).toMatchObject({
      "DOSYA NO": "D-0118",
      "SÜRE TÜRÜ": "İstinaf",
      "BAŞLANGIÇ": "2026-11-02",
      "SON GÜN": "2026-11-16",
      "GÜVENLİ SON GÜN": "2026-11-16",
      "DURUM": "Onaylandı",
      "SORUMLU": "Ahmet",
      "ONAYLAYAN": "Ahmet",
      "ONAY TARİHİ": "2026-11-20",
      "KURAL": "hmk_istinaf",
      "KARŞI TARAF SÜRESİ": "",
      "SÜRE KAYNAĞI": "uygulama",
      "KİM": "Ahmet",
      "NE ZAMAN": DAMGA,
      "NEDEN": "",
      "KAYNAK": "",
    });
    expect(String(row["DAYANAK"])).toBe(kuralBul("hmk_istinaf")?.dayanak);
    expect(hucre(s, "D-0118", "SÜRELİ İŞ")).toEqual({ once: "", sonra: "16.11.2026 İstinaf" });
    expect(s.kirli.map((k) => k.kayitNo)).toEqual(["E-0701-a7k"]);
  });

  it("B2 refuses a day that is not the calculated one", () => {
    expect(sureBelirle(f(), { ...B1, sonGun: "2026-11-17" }, SIMDI, KIM)).toEqual({
      kod: "sure_tarihi_uyusmuyor",
      p: { hesap: "2026-11-16" },
    });
  });

  it("B3–B5 a hand-set day needs a reason and walks back to a working day", () => {
    expect(sureBelirle(f(), { dosya: "D-0118", kaynak: "elle", sonGun: "2026-11-13", baslik: "İstinaf" }, SIMDI, KIM)).toEqual({
      kod: "elle_neden_bos",
    });
    const b4 = plan(
      sureBelirle(
        f(),
        { dosya: "D-0118", kaynak: "elle", sonGun: "2026-11-13", baslik: "İstinaf", neden: "Müvekkil tebliği 30.10'da aldığını söyledi" },
        SIMDI,
        KIM,
      ),
    );
    expect(ekle(b4, "sureler")).toMatchObject({
      "SON GÜN": "2026-11-13",
      "GÜVENLİ SON GÜN": "2026-11-13",
      "SÜRE KAYNAĞI": "elle",
      "NEDEN": "Müvekkil tebliği 30.10'da aldığını söyledi",
      "KURAL": "",
    });
    const b5 = plan(sureBelirle(f(), { dosya: "D-0118", kaynak: "elle", sonGun: "2026-11-15", neden: "x", baslik: "y" }, SIMDI, KIM));
    expect(ekle(b5, "sureler")).toMatchObject({ "SON GÜN": "2026-11-15", "GÜVENLİ SON GÜN": "2026-11-13" });
  });

  it("B6 a second hand-set keeps the first day in the inverse", () => {
    const depo = f({ sureli: "16.11.2026 İstinaf" });
    const s = plan(sureBelirle(depo, { kayitNo: "E-0700-k1", kaynak: "elle", sonGun: "2026-11-12", neden: "Güvenli olsun" }, SIMDI, KIM));
    expect(hucre(s, "E-0700-k1", "SON GÜN")).toEqual({ once: "2026-11-16", sonra: "2026-11-12" });
    expect(hucre(s, "E-0700-k1", "GÜVENLİ SON GÜN")).toEqual({ once: "2026-11-16", sonra: "2026-11-12" });
    expect(hucre(s, "E-0700-k1", "SÜRE KAYNAĞI")).toEqual({ once: "uygulama", sonra: "elle" });
    expect(hucre(s, "E-0700-k1", "NEDEN")).toEqual({ once: "", sonra: "Güvenli olsun" });
    expect(hucre(s, "D-0118", "SÜRELİ İŞ")).toEqual({ once: "16.11.2026 İstinaf", sonra: "12.11.2026 İstinaf" });
    expect(s.kirli.map((k) => k.kayitNo)).toEqual(["E-0700-k1"]);
    expect(s.adimlar.some((a) => a.tur === "yaz" && a.hucreler.some((h) => h.alan === "KURAL"))).toBe(false);
  });

  it("B7, B8, B11–B13 refuse an unknown rule, an outside source, a closed row, a late safe day, and a blank title", () => {
    expect(sureBelirle(f(), { ...B1, kuralId: "yok_boyle" }, SIMDI, KIM)).toEqual({ kod: "kural_yok" });
    expect(sureBelirle(f(), { ...B1, kaynak: "soorgla" }, SIMDI, KIM)).toEqual({ kod: "sure_kaynagi_gecersiz" });
    expect(sureBelirle(f({ durum: "Yapıldı" }), { kayitNo: "E-0700-k1", kaynak: "elle", sonGun: "2026-11-12", neden: "Güvenli olsun" }, SIMDI, KIM)).toEqual({
      kod: "sure_kapali",
    });
    expect(sureBelirle(f(), { ...B1, guvenli: "2026-11-18" }, SIMDI, KIM)).toEqual({ kod: "guvenli_son_gunden_sonra" });
    const { baslik: _baslik, ...basliksiz } = B1;
    void _baslik;
    expect(sureBelirle(f(), basliksiz, SIMDI, KIM)).toEqual({ kod: "sure_turu_bos" });
    expect(sureBelirle(f(), { ...B1, kayitNo: "E-9999-a7k" }, SIMDI, KIM)).toEqual({ kod: "sure_yok" });
    expect(sureBelirle(f(), { ...B1, dosya: "D-0000" }, SIMDI, KIM)).toEqual({ kod: "dosya_yok" });
  });

  it("B10 the other side's first action day may sit after the kanuni day", () => {
    const s = plan(
      sureBelirle(
        f(),
        { dosya: "D-0118", kaynak: "uygulama", kuralId: "tbk315", baslangic: "2026-11-02", sonGun: "2026-12-02", baslik: "Kira ödeme süresi" },
        SIMDI,
        KIM,
      ),
    );
    expect(ekle(s, "sureler")).toMatchObject({
      "SON GÜN": "2026-12-02",
      "GÜVENLİ SON GÜN": "2026-12-03",
      "KARŞI TARAF SÜRESİ": "Evet",
    });
    expect(s.uyarilar).toEqual(["karsi_taraf_suresi", "onay_bekliyor"]);
  });

  it("does not overwrite SÜRELİ İŞ when the cell holds the office's own sentence", () => {
    const depo = f({ sureli: "Ofis kendi cümlesini bıraktı" });
    const s = plan(sureBelirle(depo, B1, SIMDI, KIM));
    expect(s.adimlar.some((a) => a.tur === "yaz" && a.ref.kayitNo === "D-0118")).toBe(false);
    expect(sureliIsMetni(depo, "D-0118", "2026-11-20")).toBe("16.11.2026 İstinaf");
  });

  it("işe iade davası saved with UETS: the five days are not added and the record says paper service", () => {
    const girdi = { dosya: "D-0118", kaynak: "uygulama", kuralId: "ise_iade_dava", baslangic: "2026-11-02", baslik: "İşe iade davası", tebligat: "uets" as const };
    const s = plan(sureBelirle(f(), { ...girdi, sonGun: "2026-11-16" }, SIMDI, KIM));
    expect(ekle(s, "sureler")).toMatchObject({ "SON GÜN": "2026-11-16", "GÜVENLİ SON GÜN": "2026-11-16" });
    expect(JSON.parse(String(ekle(s, "sureler")["AYRINTI"])).tebligat).toBe("fiziki");
    expect(sureBelirle(f(), { ...girdi, sonGun: "2026-11-23" }, SIMDI, KIM)).toMatchObject({ kod: "sure_tarihi_uyusmuyor", p: { hesap: "2026-11-16" } });
  });

  it("does not reuse a retired record number", () => {
    const depo = f();
    depo.numaralar.push("E-0705-zzz");
    const s = plan(sureBelirle(depo, B1, SIMDI, KIM));
    expect(ekle(s, "sureler")["KAYIT NO"]).toBe("E-0706-a7k");
  });
});

describe("sureTamamla ve sureIptal", () => {
  it("C1 records UYAP and clears the program sentence", () => {
    const s = plan(sureTamamla(f({ sureli: "16.11.2026 İstinaf" }), { kayitNo: "E-0700-k1", uyap: true }, SIMDI, KIM));
    expect(hucre(s, "E-0700-k1", "DURUM")).toEqual({ once: "Onaylandı", sonra: "Yapıldı" });
    expect(hucre(s, "E-0700-k1", "TAMAMLAYAN")).toEqual({ once: "", sonra: "Ahmet" });
    expect(hucre(s, "E-0700-k1", "TAMAMLANMA")).toEqual({ once: "", sonra: "2026-11-20" });
    expect(hucre(s, "E-0700-k1", "UYAP'A VERİLDİ")).toEqual({ once: "", sonra: "Ahmet · 20.11.2026" });
    expect(hucre(s, "D-0118", "SÜRELİ İŞ")).toEqual({ once: "16.11.2026 İstinaf", sonra: "" });
    expect(s.kirli).toEqual([]);
  });

  it("C2 a finished süre stays finished", () => {
    expect(sureTamamla(f({ durum: "Yapıldı" }), { kayitNo: "E-0700-k1" }, SIMDI, KIM)).toEqual({ kod: "sure_kapali" });
  });

  it("leaves the office sentence in place when a süre is finished", () => {
    const s = plan(sureTamamla(f({ sureli: "Ofis kendi cümlesini bıraktı" }), { kayitNo: "E-0700-k1" }, SIMDI, KIM));
    expect(s.adimlar.some((a) => a.tur === "yaz" && a.ref.kayitNo === "D-0118")).toBe(false);
  });

  it("X1 cancels with a reason; X2 refuses a blank reason", () => {
    const s = plan(sureIptal(f({ sureli: "16.11.2026 İstinaf" }), { kayitNo: "E-0700-k1", neden: "Karar kesin, kanun yolu yok" }, SIMDI, KIM));
    expect(hucre(s, "E-0700-k1", "DURUM")).toEqual({ once: "Onaylandı", sonra: "İptal" });
    expect(hucre(s, "E-0700-k1", "NEDEN")).toEqual({ once: "", sonra: "İptal: Karar kesin, kanun yolu yok" });
    expect(hucre(s, "D-0118", "SÜRELİ İŞ").sonra).toBe("");
    expect(s.kirli.map((k) => k.kayitNo)).toEqual(["E-0700-k1"]);
    expect(sureIptal(f(), { kayitNo: "E-0700-k1", neden: "" }, SIMDI, KIM)).toEqual({ kod: "iptal_nedeni_bos" });
  });
});

describe("tebligatKaydet", () => {
  const G1 = {
    dosya: "D-0118",
    tebligTarihi: "2026-11-02",
    konu: "Gerekçeli karar",
    kanal: "UETS",
    evrakKontrol: true,
    sure: { kaynak: "uygulama", kuralId: "hmk_istinaf", sonGun: "2026-11-23", baslik: "İstinaf" },
  };

  it("G1 stores the arrival day and starts the süre from the UETS receipt rule", () => {
    const s = plan(tebligatKaydet(f(), G1, SIMDI, KIM));
    const t = ekle(s, "tebligat");
    const e = ekle(s, "sureler");
    expect(String(t["KAYIT NO"])).toMatch(/^T-\d{4,}-a7k$/);
    expect(t).toMatchObject({
      "DOSYA NO": "D-0118",
      "TEBLİĞ TARİHİ": "2026-11-02",
      "KONU": "Gerekçeli karar",
      "KAYNAK": "UETS",
      "SÜRE KAYIT NO": e["KAYIT NO"],
      "DURUM": "Onaylandı",
      "EVRAKTAN KONTROL": "Ahmet · 20.11.2026 10:00",
    });
    expect(e).toMatchObject({
      "BAŞLANGIÇ": "2026-11-02",
      "SON GÜN": "2026-11-23",
      "GÜVENLİ SON GÜN": "2026-11-20",
      "KAYNAK": t["KAYIT NO"],
      "KURAL": "hmk_istinaf",
    });
    expect(s.kirli.map((k) => k.kayitNo)).toEqual([e["KAYIT NO"]]);
    expect(JSON.stringify(t)).not.toContain("evrakın tam metni");
  });

  it("G2–G5 the tick, the UETS day, a blank subject, and a tebligat with no süre", () => {
    expect(tebligatKaydet(f(), { ...G1, evrakKontrol: false }, SIMDI, KIM)).toEqual({ kod: "evrak_kontrol_yok" });
    expect(tebligatKaydet(f(), { ...G1, sure: { ...G1.sure, sonGun: "2026-11-16" } }, SIMDI, KIM)).toEqual({
      kod: "sure_tarihi_uyusmuyor",
      alanlar: ["sure"],
      p: { hesap: "2026-11-23" },
    });
    const g4 = plan(tebligatKaydet(f(), { dosya: "D-0118", tebligTarihi: "2026-11-02", konu: "Bilirkişi raporu", evrakKontrol: true }, SIMDI, KIM));
    expect(ekle(g4, "tebligat")).toMatchObject({ "DURUM": "Bekliyor", "SÜRE KAYIT NO": "" });
    expect(g4.kirli).toEqual([]);
    expect(g4.adimlar.some((a) => a.tur === "ekle" && a.sekme.tur === "sureler")).toBe(false);
    expect(tebligatKaydet(f(), { dosya: "D-0118", tebligTarihi: "2026-11-02", konu: "", evrakKontrol: true }, SIMDI, KIM)).toEqual({
      kod: "konu_bos",
    });
  });
});

describe("sureKuraliOnayla", () => {
  it("O1 a lawyer confirms a rule; O2 a trainee cannot", () => {
    const s = plan(sureKuraliOnayla(f(), { kuralId: "iik_istinaf" }, SIMDI, KIM));
    expect(ekle(s, "ayarlar")).toEqual({
      "ANAHTAR": "sureKuralOnayi.iik_istinaf",
      "DEĞER": '{"kim":"Ahmet","tarih":"2026-11-20"}',
    });
    expect(s.kirli).toEqual([]);
    expect(sureKuraliOnayla(f(), { kuralId: "iik_istinaf" }, SIMDI, "Selin")).toEqual({ kod: "avukat_degil" });
  });
});
