import { describe, expect, it } from "vitest";
import { dosyaAc, type DosyaAcGirdi } from "./komut";
import { SABIT, SEKME, baglam, eklenen, hucreler } from "./sahteDepo";

/** The usual input; a key given as `undefined` is left out. */
const G = (p: { [K in keyof DosyaAcGirdi]?: DosyaAcGirdi[K] | undefined }): DosyaAcGirdi => {
  const t: Record<string, unknown> = { komutId: "k1", tur: "dava", m: "M-0007", mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77", karsi: "Mavi A.Ş.", ...p };
  for (const k of Object.keys(t)) if (t[k] === undefined) delete t[k];
  return t as unknown as DosyaAcGirdi;
};

function plan(r: ReturnType<typeof dosyaAc>) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const red = (r: ReturnType<typeof dosyaAc>) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });

describe("dosyaAc: plan", () => {
  it("opens a dava with the next D- number, the müvekkil's labels and the counts", () => {
    const r = plan(dosyaAc(baglam(), G({})));
    expect(eklenen(r.plan, SEKME.dava)).toEqual({
      kayitNo: "D-0121",
      degerler: { kayit: "D-0121", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "23.11.2026", merci: "İstanbul 5. Asliye Ticaret", esas: "2026/77", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", karsi: "Mavi A.Ş.", catisma: "temiz · AY · 23.11.2026", kaynak: "uygulama" },
    });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "3"], toplam: ["3", "4"] });
    expect(r.plan.kirli).toEqual([{ dosya: "fDosya", sekmeId: SEKME.dava, kayitNo: "D-0121" }]);
    expect(r.etkinlik).toBe("Dosya açıldı · D-0121");
  });

  it("stamps the new row and the müvekkil row", () => {
    const r = plan(dosyaAc(baglam(), G({})));
    const ekle = r.plan.adimlar.find((a) => a.tur === "ekle");
    expect(ekle && ekle.tur === "ekle" && typeof ekle.degerler.guncelleme).toBe("string");
    const yaz = r.plan.adimlar.find((a) => a.tur === "yaz");
    expect(yaz && yaz.tur === "yaz" && yaz.hucreler.some((h) => h.alan === "guncelleme")).toBe(true);
  });

  it("opens an icra with the daire, the money as the lawyer reads it", () => {
    const r = plan(dosyaAc(baglam(), G({ tur: "icra", mahkeme: "İst. 4. İcra", esas: undefined, karsi: undefined, alacak: 1250050 })));
    const e = eklenen(r.plan, SEKME.icra);
    expect(e?.kayitNo).toBe("D-0121");
    expect(e?.degerler).toMatchObject({ merci: "İstanbul 4. İcra", alacak: "12.500,50", durum: "Derdest" });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0007")).toEqual({ derdest: ["2", "3"], toplam: ["3", "4"] });
  });

  it("opens a soruşturma at the first stage, with the client's capacity", () => {
    const r = plan(dosyaAc(baglam(), G({ tur: "sorusturma", m: "M-0009", mahkeme: "İst. C. Başsavcılığı", esas: undefined, karsi: undefined, sifat: "Müşteki" })));
    expect(eklenen(r.plan, SEKME.sorusturma)?.degerler).toMatchObject({ sifat: "Müşteki", asama: "Şikayet / ihbar", muvekkilNo: "M-0009" });
    expect(hucreler(r.plan, SEKME.muvekkil, "M-0009")).toEqual({ derdest: ["0", "1"], toplam: ["0", "1"] });
  });

  it("takes the number from the retired list and the floor too", () => {
    const r = plan(dosyaAc(baglam({ emekliDosya: ["D-0125"], tavan: { D: 130, M: 0 } }), G({})));
    expect(r.plan.adimlar.find((a) => a.tur === "ekle")).toMatchObject({ kayitNo: "D-0131" });
  });

  it("does not look for a duplicate when the esas is empty", () => {
    const r = dosyaAc(baglam(), G({ mahkeme: "İst. 3. Asliye Hukuk", esas: undefined }));
    expect(r.durum).toBe("plan");
  });
});

describe("dosyaAc: refusals", () => {
  const pasif = baglam({ muvekkil: [SABIT.muvekkil[0] ?? {}, { ...(SABIT.muvekkil[1] ?? {}), durum: "Pasif" }] });
  const tablo: [string, ReturnType<typeof baglam>, Partial<DosyaAcGirdi>, { kod: string; alanlar?: string[]; p?: Record<string, string> }][] = [
    ["tur", baglam(), { tur: "ceza" }, { kod: "gecersiz_secim", alanlar: ["tur"] }],
    ["unknown müvekkil", baglam(), { m: "M-0099" }, { kod: "kayit_yok", alanlar: ["m"] }],
    ["passive müvekkil", pasif, { m: "M-0009" }, { kod: "pasif_kayit", alanlar: ["m"] }],
    ["empty mahkeme", baglam(), { mahkeme: "  " }, { kod: "zorunlu_alan", alanlar: ["mahkeme"] }],
    ["impossible date", baglam(), { acilis: "2026-02-30" }, { kod: "gecersiz_tarih", alanlar: ["acilis"] }],
    ["tomorrow", baglam(), { acilis: "2026-11-24" }, { kod: "gecersiz_tarih", alanlar: ["acilis"] }],
    ["typed date", baglam(), { acilis: "23.11.2026" }, { kod: "gecersiz_tarih", alanlar: ["acilis"] }],
    ["fractional kuruş", baglam(), { tur: "icra", alacak: 1250050.5 }, { kod: "para_ondalik", alanlar: ["alacak"] }],
    ["negative", baglam(), { tur: "icra", alacak: -100 }, { kod: "gecersiz_tutar", alanlar: ["alacak"] }],
    ["dava type on icra", baglam(), { tur: "icra", davaTuru: "Kira" }, { kod: "alan_bu_turde_yok", alanlar: ["davaTuru"] }],
    ["alacak on dava", baglam(), { alacak: 100 }, { kod: "alan_bu_turde_yok", alanlar: ["alacak"] }],
    ["cmk on dava", baglam(), { ek: { cmk: "Evet" } }, { kod: "alan_bu_turde_yok", alanlar: ["cmk"] }],
    ["sıfat outside the list", baglam(), { tur: "sorusturma", sifat: "Davacı" }, { kod: "gecersiz_secim", alanlar: ["sifat"] }],
    ["unknown büro", baglam(), { buro: "XYZ" }, { kod: "gecersiz_secim", alanlar: ["buro"] }],
    ["T.C. number", baglam(), { karsi: "Ali 12345678901" }, { kod: "tc_kimlik_yasak", alanlar: ["karsi"] }],
    ["same court and esas", baglam(), { mahkeme: "ist. 3. asliye hukuk", esas: "2026/41" }, { kod: "mukerrer_onay_gerekli", p: { kayitNo: "D-0118" } }],
    ["our own client as the other side", baglam(), { karsi: "Kurgu Ltd" }, { kod: "catisma_onay_gerekli", p: { eslesme: "M-0007" } }],
  ];
  it.each(tablo)("%s", (_ad, ctx, girdi, beklenen) => {
    const s = red(dosyaAc(ctx, G(girdi)));
    expect(s.kod).toBe(beklenen.kod);
    if (beklenen.alanlar) expect(s.alanlar).toEqual(beklenen.alanlar);
    if (beklenen.p) expect(s.p).toEqual(beklenen.p);
  });

  it("writes nothing for a refusal", () => {
    expect(dosyaAc(baglam(), G({ tur: "ceza" })).durum).toBe("reddedildi");
  });
});

describe("dosyaAc: confirmations", () => {
  it("a confirmed duplicate says which dosya it equals", () => {
    const r = plan(dosyaAc(baglam(), G({ mahkeme: "ist. 3. asliye hukuk", esas: "2026/41", kuskuOnay: true })));
    expect(eklenen(r.plan, SEKME.dava)?.kayitNo).toBe("D-0121");
    expect(r.etkinlik).toContain("mükerrer olduğu onaylandı (D-0118");
  });

  it("a confirmed conflict is recorded in the cell", () => {
    const r = plan(dosyaAc(baglam(), G({ karsi: "Kurgu Ltd", catismaOnay: true })));
    expect(eklenen(r.plan, SEKME.dava)?.degerler.catisma).toBe("uyarı: karşı taraf müvekkil M-0007 · AY · 23.11.2026");
  });
});
