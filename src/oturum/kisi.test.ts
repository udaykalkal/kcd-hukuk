import { describe, expect, it } from "vitest";
import { sheetsSahte } from "../google/sheets.sahte";
import { HESAP_DOSYASI } from "../sema/hesap";
import type { EkipUyesi } from "./baglanti";
import { anahtarlarOku, hesapDosyasiOku, hesaplarOku, kisiKimlikten, kisiSec, modelAnahtari } from "./kisi";

const HESAPLAR = [{ eposta: "ayse@example.test", ad: "Ayşe Örnek", sifre: "gizli1" }, { eposta: "selim@example.test", ad: "Selim Kaya", sifre: "gizli2" }, { eposta: "pasif@example.test", ad: "Pasif", sifre: "gizli3" }, { eposta: "ekipsiz@example.test", ad: "Ekipsiz", sifre: "gizli4" }];
const UYE = (kisa: string, eposta: string, aktif = true): EkipUyesi => ({ kisa, gelir: "", ad: kisa, rol: "Avukat", buro: "KCD", eposta, aktif, pin: null, foto: "" });
const EKIP = [UYE("AY", "Ayse@Example.test"), UYE("SK", "selim@example.test"), UYE("PA", "pasif@example.test", false)];

describe("kisiSec", () => {
  it("selects the person by e-mail and password, ignoring e-mail case", () => {
    expect(kisiSec(HESAPLAR, EKIP, { eposta: " AYSE@example.test ", sifre: "gizli1" })).toEqual({ ok: true, deger: { eposta: "Ayse@Example.test", kisa: "AY" } });
  });

  it("refuses a malformed e-mail and a short password before comparing", () => {
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "ayse", sifre: "gizli1" })).toEqual({ ok: false, kod: "kimlik_bicimi" });
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "ayse@example.test", sifre: "abc" })).toEqual({ ok: false, kod: "sifre_kisa" });
  });

  it("gives one answer for a wrong password and an unknown account", () => {
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "ayse@example.test", sifre: "yanlis1" })).toEqual({ ok: false, kod: "sifre_yanlis" });
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "kimse@example.test", sifre: "gizli1" })).toEqual({ ok: false, kod: "sifre_yanlis" });
  });

  it("compares the password exactly, case included", () => {
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "ayse@example.test", sifre: "GIZLI1" })).toEqual({ ok: false, kod: "sifre_yanlis" });
  });

  it("refuses an account with no active team row", () => {
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "pasif@example.test", sifre: "gizli3" })).toEqual({ ok: false, kod: "kayit_yok" });
    expect(kisiSec(HESAPLAR, EKIP, { eposta: "ekipsiz@example.test", sifre: "gizli4" })).toEqual({ ok: false, kod: "kayit_yok" });
  });

  it("never matches a team row that has no e-mail", () => {
    expect(kisiSec([{ eposta: "x@example.test", ad: "", sifre: "gizli1" }], [UYE("ZZ", "")], { eposta: "x@example.test", sifre: "gizli1" })).toEqual({ ok: false, kod: "kayit_yok" });
  });
});

describe("kisiKimlikten", () => {
  it("the host has already proved the e-mail: the active team row of that e-mail is the person, no password", () => {
    expect(kisiKimlikten(EKIP, " ayse@example.TEST ")).toEqual({ ok: true, deger: { eposta: "Ayse@Example.test", kisa: "AY" } });
  });

  it("refuses an e-mail with no active team row, and never matches an empty e-mail", () => {
    expect(kisiKimlikten(EKIP, "pasif@example.test")).toEqual({ ok: false, kod: "kayit_yok" });
    expect(kisiKimlikten(EKIP, "kimse@example.test")).toEqual({ ok: false, kod: "kayit_yok" });
    expect(kisiKimlikten([UYE("ZZ", "")], "")).toEqual({ ok: false, kod: "kayit_yok" });
  });
});

describe("KCD HESAPLAR", () => {
  it("reads accounts and keys by heading, skipping blank rows", () => {
    const h = hesaplarOku([["ŞİFRE", "E-POSTA", "AD"], ["p1", "a@b.test", "A"], ["", "", ""], ["p2", "", "yalnız şifre"]]);
    expect(h).toEqual([{ eposta: "a@b.test", ad: "A", sifre: "p1" }]);
    const k = anahtarlarOku([["E-POSTA", "SAĞLAYICI", "HAT", "ANAHTAR"], ["a@b.test", "anthropic", "ofis", "sk-1"], ["a@b.test", "anthropic", "deneme", "sk-2"], ["a@b.test", "x", "ofis", ""]]);
    expect(k.map((x) => x.anahtar)).toEqual(["sk-1", "sk-2"]);
  });

  it("reads both tabs in one request", async () => {
    const f = sheetsSahte();
    f.dosyaKur(HESAP_DOSYASI, "KCD HESAPLAR", { HESAPLAR: [["E-POSTA", "AD", "ŞİFRE"], ["a@b.test", "A", "p1"]], ANAHTARLAR: [["E-POSTA", "SAĞLAYICI", "HAT", "ANAHTAR"], ["a@b.test", "anthropic", "ofis", "sk-1"]] });
    const s = await hesapDosyasiOku(f);
    expect(s).toEqual({ ok: true, deger: { hesaplar: [{ eposta: "a@b.test", ad: "A", sifre: "p1" }], anahtarlar: [{ eposta: "a@b.test", saglayici: "anthropic", hat: "ofis", anahtar: "sk-1" }] } });
  });

  it("answers the plug's reason when the workbook cannot be read", async () => {
    const f = sheetsSahte();
    expect(await hesapDosyasiOku(f)).toEqual({ ok: false, kod: "baglanti_yok" });
  });
});

describe("modelAnahtari", () => {
  const K = anahtarlarOku([["E-POSTA", "SAĞLAYICI", "HAT", "ANAHTAR"], ["a@b.test", "anthropic", "ofis", "sk-ofis"], ["A@B.test", "anthropic", "deneme", "sk-deneme"], ["c@d.test", "anthropic", "ofis", "sk-baska"]]);
  it("takes this person's key on the office line by default", () => {
    expect(modelAnahtari(K, "a@b.test")).toEqual({ ok: true, deger: "sk-ofis" });
  });
  it("takes the named line", () => {
    expect(modelAnahtari(K, "a@b.test", { hat: "deneme" })).toEqual({ ok: true, deger: "sk-deneme" });
  });
  it("never returns another person's key", () => {
    expect(modelAnahtari(K, "x@y.test")).toEqual({ ok: false, kod: "anahtar_yok" });
  });
  it("narrows by provider name", () => {
    expect(modelAnahtari(K, "a@b.test", { saglayici: "baska" })).toEqual({ ok: false, kod: "anahtar_yok" });
  });
});
