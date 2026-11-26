import { describe, expect, it } from "vitest";
import { SEKME, baglam, eklenen, hucreler, sahteDepo, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { belgeAlanDuzenle, belgeGonderildi, belgeKaydet, belgeSil } from "./komut";
import { belgeListesi, driveDosyaAdi, sablonAdiTemizle, sablonListesi } from "./liste";

/** The fixed store of docs/spec/belge.md §3. */
const S: SahteSecenek = {
  belge: [
    { kayit: "BK-0001-k2", dosyaNo: "D-0118", ad: "Cevap v1.docx", tur: "dilekçe", belge: "drv-A1", durum: "Taslak", kim: "SK", neZaman: "20.11.2026 09:00" },
    { kayit: "BK-0002-k2", ad: "İhtarname v1.pdf", tur: "ihtarname", belge: "drv-B2", durum: "Taslak" },
    { kayit: "BK-0003-k2", dosyaNo: "D-0118", ad: "Dava dilekçesi v2.pdf", belge: "drv-C3", durum: "Gönderildi", gonderim: "10.11.2026", kanal: "UYAP" },
  ],
};
const g = (s: SahteSecenek = {}) => baglam({ ...S, ...s });
function plan(r: KomutSonuc) {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
}
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? { kod: r.kod, alanlar: r.alanlar, p: r.p } : { kod: "plan" });

describe("belgeKaydet", () => {
  it("a dosya's document: the Drive id, the name and a Taslak row", () => {
    const d = eklenen(plan(belgeKaydet(g(), { komutId: "k", dosya: "D-0118", ad: "2026-11-23 Kurgu Ltd 2026-41 Cevap v2.docx", tur: "dilekçe", driveId: "drv-D4" })).plan, SEKME.belge);
    expect(d).toEqual({ kayitNo: "BK-0004-k1", degerler: { kayit: "BK-0004-k1", dosyaNo: "D-0118", ad: "2026-11-23 Kurgu Ltd 2026-41 Cevap v2.docx", tur: "dilekçe", belge: "drv-D4", durum: "Taslak", kim: "AY", neZaman: "23.11.2026 10:00" } });
  });
  it("a document with no dosya has neither dosya nor kind", () => {
    const d = eklenen(plan(belgeKaydet(g(), { komutId: "k", ad: "Ön not v1.pdf", driveId: "drv-E5" })).plan, SEKME.belge)?.degerler;
    expect(d?.dosyaNo).toBeUndefined();
    expect(d?.tur).toBeUndefined();
  });
  it.each([
    ["no Drive id", { driveId: "" }, "zorunlu_alan", ["driveId"], undefined],
    ["a blank name", { ad: "  " }, "zorunlu_alan", ["ad"], undefined],
    ["an 11-digit number in the name", { ad: "Vekâlet 12345678901.pdf" }, "tc_kimlik_yasak", ["ad"], undefined],
    ["an unknown dosya", { dosya: "D-0999" }, "kayit_yok", ["dosya"], undefined],
    ["a Drive file already recorded", { driveId: "drv-A1" }, "belge_zaten_kayitli", undefined, { kayitNo: "BK-0001-k2" }],
  ])("%s is refused", (_a, ek, beklenen, alanlar, p) => {
    expect(kod(belgeKaydet(g(), { komutId: "k", ad: "Ön not v1.pdf", driveId: "drv-E5", ...ek }))).toEqual({ kod: beklenen, alanlar, p });
  });
  it("an office with no BELGE KAYITLARI tab says so", () => {
    expect(kod(belgeKaydet(g({ belgeYok: true }), { komutId: "k", ad: "x.pdf", driveId: "d" })).kod).toBe("sekme_yok");
  });
});

describe("belgeGonderildi", () => {
  it("marks the state, the date and the channel", () => {
    expect(hucreler(plan(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0001-k2", kanal: "UYAP" })).plan, SEKME.belge, "BK-0001-k2")).toEqual({ durum: ["Taslak", "Gönderildi"], gonderim: ["", "23.11.2026"], kanal: ["", "UYAP"] });
    expect(hucreler(plan(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0001-k2", tarih: "2026-11-20", kanal: "e-posta" })).plan, SEKME.belge, "BK-0001-k2").gonderim).toEqual(["", "20.11.2026"]);
  });
  it("refusals and the edge of today", () => {
    expect(kod(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-9999", kanal: "x" })).kod).toBe("kayit_yok");
    expect(kod(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0003-k2", kanal: "x" })).kod).toBe("belge_gonderildi_zaten");
    expect(kod(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0001-k2", kanal: " " }))).toEqual({ kod: "zorunlu_alan", alanlar: ["kanal"], p: undefined });
    expect(kod(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0001-k2", kanal: "x", tarih: "2026-11-24" })).kod).toBe("gecersiz_tarih");
    expect(plan(belgeGonderildi(g(), { komutId: "k", kayitNo: "BK-0001-k2", kanal: "x", tarih: "2026-11-23" })).durum).toBe("plan");
  });
});

describe("belgeAlanDuzenle", () => {
  it("a dosya is tied, the name changes, a dosya is cut loose", () => {
    expect(hucreler(plan(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0002-k2", alan: "dosya", deger: "D-0118" })).plan, SEKME.belge, "BK-0002-k2")).toEqual({ dosyaNo: ["", "D-0118"] });
    expect(hucreler(plan(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "ad", deger: "Cevap dilekçesi v1.docx" })).plan, SEKME.belge, "BK-0001-k2")).toEqual({ ad: ["Cevap v1.docx", "Cevap dilekçesi v1.docx"] });
    expect(hucreler(plan(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "dosya", deger: null })).plan, SEKME.belge, "BK-0001-k2")).toEqual({ dosyaNo: ["D-0118", ""] });
  });
  it("refusals, and a sent document may be corrected", () => {
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "belge", deger: "x" })).kod).toBe("gecersiz_secim");
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "ad", deger: " " })).kod).toBe("zorunlu_alan");
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "dosya", deger: "D-0999" })).kod).toBe("kayit_yok");
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "tur", deger: "dilekçe" })).kod).toBe("degisiklik_yok");
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-9999", alan: "ad", deger: "x" })).kod).toBe("kayit_yok");
    expect(kod(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0001-k2", alan: "ad", deger: "12345678901" })).kod).toBe("tc_kimlik_yasak");
    const r = plan(belgeAlanDuzenle(g(), { komutId: "k", kayitNo: "BK-0003-k2", alan: "tur", deger: "ihtarname" }));
    expect(hucreler(r.plan, SEKME.belge, "BK-0003-k2")).toEqual({ tur: ["", "ihtarname"] });
    expect(r.etkinlik).toMatch(/düzeltildi/);
  });
});

describe("belgeSil", () => {
  it("one or two drafts go to the removal log with one line", () => {
    const bir = plan(belgeSil(g(), { komutId: "k", kayitNolar: ["BK-0001-k2"] }));
    expect(bir.plan.adimlar).toHaveLength(1);
    expect(bir.plan.adimlar[0]).toMatchObject({ tur: "sil", mod: "silinenler", neden: "Taslak silindi" });
    const iki = plan(belgeSil(g(), { komutId: "k", kayitNolar: ["BK-0001-k2", "BK-0002-k2"] }));
    expect(iki.plan.adimlar).toHaveLength(2);
    expect(iki.etkinlik).toBe("2 belge kaydı silindi");
  });
  it("refusals: nothing is planned when one row is sent", () => {
    expect(kod(belgeSil(g(), { komutId: "k", kayitNolar: [] }))).toEqual({ kod: "zorunlu_alan", alanlar: ["kayitNolar"], p: undefined });
    expect(kod(belgeSil(g(), { komutId: "k", kayitNolar: ["BK-0001-k2", "BK-0001-k2"] })).kod).toBe("ayni_kayit");
    expect(kod(belgeSil(g(), { komutId: "k", kayitNolar: ["BK-9999"] }))).toMatchObject({ kod: "kayit_yok", p: { kayitNo: "BK-9999" } });
    expect(kod(belgeSil(g(), { komutId: "k", kayitNolar: ["BK-0001-k2", "BK-0003-k2"] }))).toMatchObject({ kod: "gonderilmis_belge_silinmez", p: { kayitNo: "BK-0003-k2" } });
  });
});

describe("belgeListesi", () => {
  const d = (s: SahteSecenek = {}) => sahteDepo({ ...S, ...s });
  const T1 = { taslakId: "t1", ad: "Taslak 1", kim: "AY", neZaman: "23.11.2026 10:00" };
  it("an unsaved draft comes first, then the newest; rows with no time keep sheet order", () => {
    expect(belgeListesi(d(), [T1]).satirlar.map((x) => x.kayitNo)).toEqual([null, "BK-0001-k2", "BK-0002-k2", "BK-0003-k2"]);
    expect(belgeListesi(d(), [T1]).satirlar[0]).toMatchObject({ durum: "Kaydedilmedi", taslakVar: true });
  });
  it("filters by dosya, state, and a folded search", () => {
    expect(belgeListesi(d(), [], { dosya: "D-0118" }).satirlar.map((x) => x.kayitNo)).toEqual(["BK-0001-k2", "BK-0003-k2"]);
    expect(belgeListesi(d(), [], { durum: "Gönderildi" }).satirlar.map((x) => x.kayitNo)).toEqual(["BK-0003-k2"]);
    expect(belgeListesi(d(), [], { arama: "İHTARNAME" }).satirlar.map((x) => x.kayitNo)).toEqual(["BK-0002-k2"]);
    expect(belgeListesi(d(), [], { arama: "yok boyle" })).toEqual({ satirlar: [], sayi: 0 });
  });
  it("the dosya label: court and number, Dosyasız, or the bare number when the dosya is gone; a sent row cannot be deleted", () => {
    const l = belgeListesi(d({ belge: [...S.belge!, { kayit: "BK-0004", dosyaNo: "D-0999", ad: "x", durum: "Taslak" }] }), []).satirlar;
    expect(l.find((x) => x.kayitNo === "BK-0001-k2")?.dosyaEtiketi).toBe("İstanbul 3. Asliye Hukuk 2026/41 E.");
    expect(l.find((x) => x.kayitNo === "BK-0001-k2")?.muvekkil).toBe("Kurgu Ltd.");
    expect(l.find((x) => x.kayitNo === "BK-0002-k2")?.dosyaEtiketi).toBe("Dosyasız");
    expect(l.find((x) => x.kayitNo === "BK-0004")?.dosyaEtiketi).toBe("D-0999");
    expect(l.find((x) => x.kayitNo === "BK-0003-k2")?.taslakVar).toBe(false);
  });
});

describe("sablonListesi, driveDosyaAdi, sablonAdiTemizle", () => {
  const sab = [{ id: "s2", ad: "Işık Dilekçe" }, { id: "s1", ad: "Cevap" }];
  it("templates: Turkish order, hidden ones dropped, a folded search", () => {
    expect(sablonListesi(sab, [], "").map((x) => x.ad)).toEqual(["Cevap", "Işık Dilekçe"]);
    expect(sablonListesi(sab, ["s1"], "").map((x) => x.ad)).toEqual(["Işık Dilekçe"]);
    expect(sablonListesi(sab, [], "dilekçe").map((x) => x.ad)).toEqual(["Işık Dilekçe"]);
    expect(sablonListesi(sab, [], "zzz")).toEqual([]);
    expect(sablonListesi([], [], "")).toEqual([]);
  });
  it.each([
    [{ tarih: "2026-11-23", muvekkil: "Kurgu Ltd", esas: "2026/41", baslik: "Cevap dilekçesi", surum: 1, uzanti: "docx" }, "2026-11-23 Kurgu Ltd 2026-41 Cevap dilekçesi v1.docx"],
    [{ tarih: "2026-11-23", baslik: "İhtarname taslağı", surum: 2, uzanti: "pdf" }, "2026-11-23 İhtarname taslağı v2.pdf"],
    [{ tarih: "2026-11-23", baslik: "2026-11-20 Cevap D-0118", surum: 1, uzanti: "udf" }, "2026-11-23 Cevap v1.udf"],
    [{ tarih: "2026-11-23", baslik: 'A/B: "C"', surum: 1, uzanti: "pdf" }, "2026-11-23 A B C v1.pdf"],
    [{ tarih: "2026-11-23", muvekkil: "ÖRNEK YAPI A.Ş.", esas: "—", baslik: "Ek", surum: 3, uzanti: "docx" }, "2026-11-23 Örnek Yapı A.Ş. Ek v3.docx"],
    [{ tarih: "2026-11-23", baslik: `${"Kelime ".repeat(11)}xx`, surum: 1, uzanti: "pdf" }, `2026-11-23 ${"Kelime ".repeat(7).trim()} v1.pdf`],
  ])("driveDosyaAdi %#", (girdi, beklenen) => {
    expect(driveDosyaAdi(girdi)).toBe(beklenen);
  });
  it.each([["Cevap dilekçesi.docx", "Cevap dilekçesi"], ["İhtar.UDF", "İhtar"], ["  ", "Şablon"], ["Rapor.v2.pdf", "Rapor.v2"]])("sablonAdiTemizle %s", (a, b) => {
    expect(sablonAdiTemizle(a)).toBe(b);
  });
});
