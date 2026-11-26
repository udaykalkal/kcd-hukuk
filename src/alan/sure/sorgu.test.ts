import { describe, expect, it } from "vitest";
import { TATIL_VERISI } from "../../cekirdek/sure";
import type { SureDeposu } from "./depo";
import { istenenSure } from "./etkinlik";
import type { SureSatiri } from "./depo";
import { acikSureler, ivediOnerisi, sureKutusu, sureKurallari, sureYenidenKontrol, tatilYiliInbox } from "./sorgular";

function satir(p: Partial<SureSatiri> = {}): SureSatiri {
  return {
    kayitNo: "E-0700-k1",
    dosya: "D-0118",
    baslik: "İstinaf",
    baslangic: "2026-11-02",
    sonGun: "2026-11-16",
    guvenli: "2026-11-16",
    dayanak: "",
    durum: "Onaylandı",
    sorumlu: "Ahmet",
    onaylayan: "",
    onayTarihi: "",
    kaynak: "",
    kural: "hmk_istinaf",
    karsi: "",
    sureKaynagi: "uygulama",
    kim: "",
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

function depo(p: Partial<SureDeposu> = {}): SureDeposu {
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
        sureliIs: "",
        davaTuru: "İş davası",
        konu: "",
        sifat: "davacı işçi",
      },
    ],
    sureler: [satir()],
    tebligatlar: [],
    ekip: [{ ad: "Ahmet", rol: "avukat" }],
    ayarlar: [],
    numaralar: [],
    tavanE: 0,
    tavanT: 0,
    buro: "KCD",
    takvimId: "takvim-1",
    ...p,
  };
}

describe("sorgular", () => {
  it("lists the open süre as past on 20 November and approaching on 13 November", () => {
    const gecmis = acikSureler(depo(), {}, "2026-11-20");
    expect(gecmis).toMatchObject([{ kayitNo: "E-0700-k1", durum: "gecmis", kalanGun: -4 }]);
    expect(acikSureler(depo(), {}, "2026-11-13")).toMatchObject([{ durum: "yaklasan", kalanGun: 3 }]);
  });

  it("never calls the other side's first action day past", () => {
    const d = depo({
      sureler: [satir({ kural: "tbk315", karsi: "Evet", sonGun: "2026-11-10", guvenli: "2026-11-11", sureKaynagi: "elle" })],
    });
    expect(acikSureler(d, {}, "2026-11-20")[0]?.durum).toBe("bugun");
  });

  it("suggests the recess tick for a worker's labour case, nafaka, velayet, and çekişmesiz iş", () => {
    expect(ivediOnerisi(depo(), "D-0118")).toBe(true);
    const isveren = depo();
    isveren.dosyalar[0]!.sifat = "davalı işveren";
    expect(ivediOnerisi(isveren, "D-0118")).toBe(false);
    const nafaka = depo();
    nafaka.dosyalar[0]!.davaTuru = "Nafaka";
    nafaka.dosyalar[0]!.sifat = "";
    expect(ivediOnerisi(nafaka, "D-0118")).toBe(true);
    const velayet = depo();
    velayet.dosyalar[0]!.davaTuru = "";
    velayet.dosyalar[0]!.konu = "Velayet";
    velayet.dosyalar[0]!.sifat = "";
    expect(ivediOnerisi(velayet, "D-0118")).toBe(true);
    const cek = depo();
    cek.dosyalar[0]!.davaTuru = "Çekişmesiz iş";
    cek.dosyalar[0]!.sifat = "";
    expect(ivediOnerisi(cek, "D-0118")).toBe(true);
  });

  it("merges a lawyer's confirmation and does not pick a rule from the stage", () => {
    const d = depo({ ayarlar: [{ anahtar: "sureKuralOnayi.hmk_istinaf", deger: '{"kim":"Ahmet","tarih":"2026-11-20"}' }] });
    const liste = sureKurallari(d);
    expect(liste.find((k) => k.id === "hmk_istinaf")?.avukatOnayi).toBe("evet");
    expect(liste.find((k) => k.id === "hmk_temyiz")?.avukatOnayi).toBe("hayir");
    expect(liste.map((k) => k.id)[0]).toBe("hmk_istinaf");
  });

  it("an office approval of a family (ofisOnay) approves all the rules of that family and no other", () => {
    const d = depo({ ayarlar: [{ anahtar: "ofisOnay", deger: '{"sure:iik":{"kim":"AY","zaman":"2026-11-26T10:00:00Z"}}' }] });
    const liste = sureKurallari(d);
    expect(liste.filter((k) => k.id.startsWith("iik_")).every((k) => k.avukatOnayi === "evet")).toBe(true);
    expect(liste.filter((k) => !k.id.startsWith("iik_")).every((k) => k.avukatOnayi === "hayir")).toBe(true);
  });

  it("reports a holiday change and does not write", () => {
    expect(sureYenidenKontrol(depo(), TATIL_VERISI, "2026-11-20")).toEqual([]);
    const veri = { ...TATIL_VERISI, tatiller: [...TATIL_VERISI.tatiller, "2026-11-16"] };
    expect(sureYenidenKontrol(depo(), veri, "2026-11-20")).toEqual([
      { kayitNo: "E-0700-k1", kayitli: "2026-11-16", yeni: "2026-11-17" },
    ]);
    const elle = depo({ sureler: [satir({ sureKaynagi: "elle" })] });
    expect(sureYenidenKontrol(elle, veri, "2026-11-20")).toEqual([]);
  });

  it("builds the inbox items and the all-day event", () => {
    const d = depo({
      tebligatlar: [
        {
          kayitNo: "T-0001-a7k",
          dosya: "D-0118",
          tebligTarihi: "2026-11-02",
          konu: "Bilirkişi raporu",
          kanal: "",
          belge: "",
          sureKayit: "",
          durum: "Bekliyor",
        },
      ],
    });
    const kod = sureKutusu(d, "2026-11-20").map((k) => k.kod);
    expect(kod).toContain("sure_gecti");
    expect(kod).toContain("tebligat_suresiz");
    expect(kod).toContain("kural_onay_bekliyor");
    expect(tatilYiliInbox("2029-09-30")).toBeNull();
    expect(tatilYiliInbox("2029-10-01")).toBe("2030");
    const kayit = d.sureler[0]!;
    const ayar = { takvim: d.takvimId, buroAdi: "KCD", ekipEposta: {} };
    const acik = { ...kayit, takvim: "ekle" };
    const olay = istenenSure(acik, d, ayar);
    expect(olay).toMatchObject({ tumGun: true, baslangic: "2026-11-16", bitis: "2026-11-17", takvim: "takvim-1", renk: "6" });
    if (olay === "yok" || olay === "dokunma" || olay === "takvim_yok") throw new Error(olay);
    expect(olay.baslik).toBe(`Süre · İstinaf · ${d.dosyalar[0]?.muvekkil}`);
    expect(olay.isaret).toBe("KCD-ID: E-0700-k1/m-sure");
    expect(istenenSure({ ...acik, durum: "Yapıldı" }, d, ayar)).toBe("dokunma");
    expect(istenenSure({ ...acik, durum: "İptal" }, d, ayar)).toBe("yok");
    expect(istenenSure(null, d, ayar)).toBe("yok");
    expect(istenenSure(kayit, d, ayar)).toBe("yok");
    expect(istenenSure(acik, d, { ...ayar, takvim: null })).toBe("takvim_yok");
  });
});
