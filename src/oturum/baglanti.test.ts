import { describe, expect, it } from "vitest";
import { baglantiCoz, rolAnahtari, type Sekmeler } from "./baglanti";
import sahte from "./sahteBaglanti.json";

const TAM = sahte as unknown as Sekmeler;
const kopya = (): Record<string, string[][]> => JSON.parse(JSON.stringify(sahte)) as Record<string, string[][]>;

function coz(s: Record<string, string[][]>, kurulum = "") {
  return baglantiCoz(s as unknown as Sekmeler, kurulum);
}

describe("baglantiCoz: the clean 2.0 file", () => {
  const r = baglantiCoz(TAM);
  it("binds with no errors and no inbox items", () => {
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.sorunlar).toEqual([]);
  });

  it("finds the main büro and the six files", () => {
    if (!r.ok) throw new Error("beklenmedik");
    expect(r.deger.anaBuro).toBe("KCD");
    expect(Object.keys(r.deger.tablolar).sort()).toEqual(["dosya", "durusma", "gelir", "masraf:2026", "muvekkil", "uygulama"]);
    expect(r.deger.tablolar["masraf:2026"]).toMatchObject({ id: "masraf2026DefteriId0001", yil: 2026 });
  });

  it("binds every tab by its numeric sheet id with its heading row and first data row", () => {
    if (!r.ok) throw new Error("beklenmedik");
    const u = r.deger.sekmeler.uygulama ?? [];
    expect(u.find((x) => x.ad === "NOTLAR")).toMatchObject({ sheetId: 2029499713, baslikSatiri: 2, veriBaslangici: 3, tur: "NOTLAR" });
    expect(u.find((x) => x.ad === "BELGE KAYITLARI")?.tur).toBe("BELGE_KAYITLARI");
    expect(r.deger.sekmeler.dosya?.find((x) => x.ad === "İCRA")?.tur).toBe("ICRA");
    expect((r.deger.sekmeler.durusma ?? []).filter((x) => x.tur === "BITEN").map((x) => x.ad)).toEqual(["BİTEN 2024", "BİTEN 2025", "BİTEN 2026"]);
    expect(r.deger.sekmeler["masraf:2026"]?.find((x) => x.tur === "MUVEKKIL_EKSTRESI")).toMatchObject({ baslikSatiri: 4, veriBaslangici: 5 });
  });

  it("marks another büro's folders and every calendar it may not write as read-only", () => {
    if (!r.ok) throw new Error("beklenmedik");
    expect(r.deger.saltOkunur.sort()).toEqual(["ayh@group.calendar.example.test", "klasorMuvekkilAyh0001"]);
    expect(r.deger.klasorler.find((k) => k.id === "klasorUygulama000001")?.yazma).toBe(true);
    expect(r.deger.takvimler.KCD).toEqual({ durusma: "kcd.durusma@example.test", gorev: "kcdgorev@group.calendar.example.test" });
  });

  it("reads the number floors, the team and the office address", () => {
    if (!r.ok) throw new Error("beklenmedik");
    expect(r.deger.numaralar).toEqual({ D: 1139, M: 288, T: 390, X: 744 });
    expect(r.deger.ekip.map((e) => [e.kisa, e.aktif, e.pin])).toEqual([["AY", true, null], ["SK", true, "t0$h0"]]);
    expect(r.deger.eposta).toEqual({ "ofis gmail adresi": "ofis@example.test" });
  });
});

describe("baglantiCoz: which calendars may be written", () => {
  const yazma = (deger: string) => {
    const a = kopya();
    a["TAKVİMLER"] = (a["TAKVİMLER"] ?? []).map((r) => (r[0] === "AYH" ? [r[0] ?? "", r[1] ?? "", r[2] ?? "", deger] : r));
    return coz(a);
  };
  it("a second büro's calendar with YAZMA = VAR is writable; YOK or empty stays read-only", () => {
    const var_ = yazma("VAR");
    expect(var_.ok && var_.deger.saltOkunur).not.toContain("ayh@group.calendar.example.test");
    for (const d of ["YOK", ""]) {
      const r = yazma(d);
      expect(r.ok && r.deger.saltOkunur).toContain("ayh@group.calendar.example.test");
    }
  });
});

describe("baglantiCoz: refusals carry every error", () => {
  it("refuses a newer layout and a missing one", () => {
    const a = kopya();
    a["SÜRÜM"] = [["SEMA"], ["2"]];
    expect(coz(a)).toEqual({ ok: false, hatalar: [{ kod: "baglanti_sema" }] });
    const b = kopya();
    delete b["SÜRÜM"];
    expect(coz(b)).toMatchObject({ ok: false, hatalar: [{ kod: "baglanti_sema" }] });
  });

  it("refuses when there is no büro", () => {
    const a = kopya();
    a["BÜROLAR"] = [["KOD", "AD", "RENK", "ANA BÜRO"]];
    expect(coz(a)).toEqual({ ok: false, hatalar: [{ kod: "baglanti_buro_yok" }] });
  });

  it("takes the first büro as main when none says Evet", () => {
    const a = kopya();
    a["BÜROLAR"] = [["KOD", "AD", "RENK", "ANA BÜRO"], ["KCD", "", "", ""], ["AYH", "", "", "Hayır"]];
    const r = coz(a);
    expect(r.ok && r.deger.anaBuro).toBe("KCD");
  });

  it("refuses an unknown role, a bad file id and a wrong locale, all at once", () => {
    const a = kopya();
    a["TABLOLAR"] = [["ROL", "DOSYA ID", "AD", "YIL", "LOCALE"], ["dosya", "kisa", "", "", "tr_TR"], ["duruşma", "durusmaListesiId000001", "", "", "en_US"], ["muvekkil", "muvekkilListesiId00001", "", "", "tr_TR"], ["gelir", "gelirTablosuId00000001", "", "", "tr_TR"], ["masraf:2026", "masraf2026DefteriId0001", "", "", "tr_TR"], ["uygulama kayıtları", "uygulamaKayitlariId0001", "", "", "tr_TR"], ["bilinmeyen", "bilinmeyenId000000001", "", "", "tr_TR"]];
    const r = coz(a);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.hatalar.map((h) => h.kod).sort()).toEqual(["baglanti_dosya_id", "baglanti_locale", "baglanti_rol_taninmiyor"]);
  });

  it("refuses a missing required role and a missing masraf file", () => {
    const a = kopya();
    a["TABLOLAR"] = (a["TABLOLAR"] ?? []).filter((r) => r[0] !== "gelir" && r[0] !== "masraf:2026");
    const r = coz(a);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.hatalar).toEqual([{ kod: "baglanti_rol_yok", p: { rol: "gelir" } }, { kod: "baglanti_rol_yok", p: { rol: "masraf" } }]);
  });

  it("refuses a second dosya row", () => {
    const a = kopya();
    a["TABLOLAR"]?.push(["dosya", "ikinciDosyaListesi000001", "", "", "tr_TR"]);
    const r = coz(a);
    expect(r.ok === false && r.hatalar.map((h) => h.kod)).toEqual(["baglanti_cift_rol"]);
  });

  it("refuses a repeated team short name or büro code", () => {
    const a = kopya();
    a["EKİP"]?.push(["ay", "", "Başka", "", "KCD", "", "", ""]);
    expect(coz(a)).toEqual({ ok: false, hatalar: [{ kod: "baglanti_cift_anahtar", p: { ad: "ay" } }] });
    const b = kopya();
    b["BÜROLAR"]?.push(["kcd", "", "", ""]);
    expect(coz(b)).toEqual({ ok: false, hatalar: [{ kod: "baglanti_cift_anahtar", p: { ad: "kcd" } }] });
  });
});

describe("baglantiCoz: findings that do not stop binding", () => {
  it("skips a tab with a blank or non-numeric sheet id and reports it", () => {
    const a = kopya();
    a["SEKMELER"]?.push(["dosya", "", "YENİ", "YENİ", "", "1", "2"]);
    const r = coz(a);
    expect(r.ok && r.sorunlar).toEqual([{ tur: "sekme_no", ad: "YENİ", rol: "dosya" }]);
    expect(r.ok && r.deger.sekmeler.dosya?.some((x) => x.ad === "YENİ")).toBe(false);
  });

  it("defaults the heading row to 1 and the data row to the next", () => {
    const a = kopya();
    a["SEKMELER"]?.push(["dosya", "999", "ÖZEL", "ÖZEL", "", "", ""]);
    const r = coz(a);
    expect(r.ok && r.deger.sekmeler.dosya?.find((x) => x.ad === "ÖZEL")).toMatchObject({ baslikSatiri: 1, veriBaslangici: 2 });
  });

  it("reports unknown settings and addresses, and a broken JSON setting, never silently", () => {
    const a = kopya();
    a["AYARLAR"]?.push(["garipAyar", "x"], ["otomatikKilit", "15"], ["driveYerleri", "{bozuk"]);
    a["E-POSTA"]?.push(["başka anahtar", "x"]);
    const r = coz(a);
    expect(r.ok && r.sorunlar).toEqual([{ tur: "taninmayan_ayar", anahtar: "garipAyar" }, { tur: "taninmayan_ayar", anahtar: "otomatikKilit" }, { tur: "ayar_json_degil", anahtar: "driveYerleri" }, { tur: "taninmayan_ayar", anahtar: "başka anahtar" }]);
  });

  it("every key the program writes into AYARLAR is a known setting", () => {
    const a = kopya();
    a["AYARLAR"]?.push(["birlesmeyenCiftler", '["M-0081|M-0249"]'], ["eslesmeReddedilen", '["aps|M-0081"]']);
    const r = coz(a);
    expect(r.ok && r.sorunlar).toEqual([]);
  });

  it("skips a team row without a short name and a number floor that is not a number", () => {
    const a = kopya();
    a["EKİP"]?.push(["", "", "Adı var kısa adı yok", "", "", "", "", ""]);
    a["NUMARALAR"]?.push(["E", "yüz"], ["G", "-3"]);
    const r = coz(a);
    expect(r.ok && r.sorunlar).toEqual([{ tur: "numara_gecersiz", tur_: "E" }, { tur: "numara_gecersiz", tur_: "G" }, { tur: "kisa_ad_yok", satir: 4 }]);
  });

  it("reads a passive member and a malformed PIN as no PIN", () => {
    const a = kopya();
    a["EKİP"]?.push(["ZZ", "", "Pasif Kişi", "Stajyer", "KCD", "", "Hayır", "bozuk-pin"]);
    const r = coz(a);
    expect(r.ok && r.deger.ekip.find((e) => e.kisa === "ZZ")).toMatchObject({ aktif: false, pin: null });
  });

  it("keeps a photo given by reference `foto:<id>` and drops a plain address (17-K-06)", () => {
    const a = kopya();
    const ekip = a["EKİP"] ?? [];
    if (ekip[1]) ekip[1][8] = "foto:abcd1234";
    if (ekip[2]) ekip[2][8] = "https://example.test/x.jpg";
    const r = coz(a);
    expect(r.ok && r.deger.ekip.map((e) => [e.kisa, e.foto])).toEqual([["AY", "foto:abcd1234"], ["SK", ""]]);
  });

  it("warns when another copy of the program holds the claim", () => {
    const a = kopya();
    a["ETKİN"]?.push(["K-baska", "2.0", "x", "AY", "y"]);
    expect(coz(a, "K-benim").ok && (coz(a, "K-benim") as { sorunlar: unknown[] }).sorunlar).toEqual([{ tur: "etkin_baska_kopya" }]);
    expect(coz(a, "K-baska").ok && (coz(a, "K-baska") as { sorunlar: unknown[] }).sorunlar).toEqual([]);
  });

  it("reports a repeated heading in a connection tab but still binds", () => {
    const a = kopya();
    a["NUMARALAR"] = [["TÜR", "TAVAN", "TAVAN"], ["D", "5", "6"]];
    const r = coz(a);
    expect(r.ok && r.sorunlar).toEqual([{ tur: "baslik_yinelenen", sekme: "NUMARALAR", basliklar: ["TAVAN"] }]);
    expect(r.ok && r.deger.numaralar.D).toBe(5);
  });

  it("finds tabs whatever their spelling of the title", () => {
    const a = kopya();
    a["SURUM"] = a["SÜRÜM"] ?? [];
    delete a["SÜRÜM"];
    expect(coz(a).ok).toBe(true);
  });
});

describe("rolAnahtari", () => {
  it("folds role words", () => {
    expect(rolAnahtari("Duruşma")).toBe("durusma");
    expect(rolAnahtari("uygulama kayıtları")).toBe("uygulama");
    expect(rolAnahtari("masraf:2026")).toBe("masraf:2026");
    expect(rolAnahtari("masraf")).toBeNull();
    expect(rolAnahtari("")).toBeNull();
  });
});

describe("baglantiCoz: a second büro's folders, and a büro that is switched off", () => {
  const AYH_KLASOR = "klasorMuvekkilAyh0001";
  const buroluDosya = (sutunlar: Record<string, Record<string, string>>, klasorYazma = "VAR") => {
    const a = kopya();
    const [baslik = [], ...satirlar] = a["BÜROLAR"] ?? [];
    const adlar = Object.keys(sutunlar);
    a["BÜROLAR"] = [[...baslik, ...adlar], ...satirlar.map((r) => [...r, ...adlar.map((ad) => sutunlar[ad]?.[r[0] ?? ""] ?? "")])];
    a["KLASÖRLER"] = (a["KLASÖRLER"] ?? []).map((r) => (r[2] === AYH_KLASOR ? [...r.slice(0, 4), klasorYazma] : r));
    return coz(a);
  };
  const yazilir = (r: ReturnType<typeof coz>) => (r.ok ? r.deger.klasorler.find((k) => k.id === AYH_KLASOR)?.yazma : "red");

  it("stays read-only unless the büro itself allows writing AND the folder row says VAR", () => {
    expect(yazilir(buroluDosya({}))).toBe(false);
    expect(yazilir(buroluDosya({ "KLASÖR YAZMA": { AYH: "YOK" } }))).toBe(false);
    expect(yazilir(buroluDosya({ "KLASÖR YAZMA": { AYH: "VAR" } }))).toBe(true);
    expect(yazilir(buroluDosya({ "KLASÖR YAZMA": { AYH: "VAR" } }, "YOK"))).toBe(false);
    expect(yazilir(buroluDosya({ "KLASÖR YAZMA": { AYH: "VAR" } }, ""))).toBe(false);
  });
  it("a büro is switched off by its KAPALI cell; the main büro never is", () => {
    const r = buroluDosya({ KAPALI: { KCD: "Evet", AYH: "Evet" } });
    expect(r.ok && r.deger.burolar.map((b) => [b.kod, b.kapali])).toEqual([["KCD", false], ["AYH", true]]);
    const eski = coz(kopya());
    expect(eski.ok && eski.deger.burolar.every((b) => !b.kapali)).toBe(true);
  });
});
