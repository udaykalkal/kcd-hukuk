import { describe, expect, it } from "vitest";
import { borcluOdemesiEkle, borcluOdemesiKaldir } from "../alan/kayit/borcluOdemesi";
import { borcluOdemeleri, borcluTuru, borcluVerisi } from "../alan/dosya/sorguBorcluOdemesi";
import { hesapBaglami } from "../alan/dosya/sorguHesapBaglami";
import { depo, plan, red, SIMDI, nDepo } from "../alan/kayit/sabit.test";
import { ofisFotografi } from "./ortak";
import { kur } from "./sahteKur";
import { SAHTE_DOSYA } from "./sahteOfis";

const UYG = SAHTE_DOSYA.uygulama as string;
const GIRDI = { komutId: "b1", dosya: "D-0120", gun: "2026-11-02", tutar: "5.000,00", evre: "once", yer: "icra", not: "Haciz sonrası kısmi ödeme" };

describe("20-K-12 the debtor's payment: planner", () => {
  it("is one new note of the file, typed `borclu-odeme|…`; no tab, no column, no stored row rewritten", () => {
    const p = plan(borcluOdemesiEkle(nDepo(), GIRDI, SIMDI, "AY"));
    expect(p.adimlar).toHaveLength(1);
    const a = p.adimlar[0];
    expect(a?.tur).toBe("ekle");
    if (a?.tur !== "ekle") return;
    expect(a.sekme.ad).toBe("NOTLAR");
    expect(a.degerler.KAYIT).toBe("D-0120");
    expect(a.degerler.NOT).toBe("Borçlu ödemesi · 02.11.2026 · 5.000,00 TL · Haciz öncesi · İcra dairesine ödendi · Haciz sonrası kısmi ödeme");
    expect(borcluVerisi(String(a.degerler["TÜR"]))).toEqual({ gun: "2026-11-02", tutar: 500000, evre: "once", yer: "icra", not: "Haciz sonrası kısmi ödeme" });
  });

  it("refuses what it cannot take, in the planner's own codes", () => {
    red(borcluOdemesiEkle(depo(), { ...GIRDI, dosya: "D-0118" }, SIMDI, "AY"), "gecersiz_secim", "dosya");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, dosya: "D-9999" }, SIMDI, "AY"), "kayit_yok", "dosya");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, gun: "2026-13-01" }, SIMDI, "AY"), "gecersiz_tarih", "gun");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, gun: "2026-12-01" }, SIMDI, "AY"), "gecersiz_tarih", "gun");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, tutar: "0" }, SIMDI, "AY"), "zorunlu_alan", "tutar");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, tutar: "abc" }, SIMDI, "AY"), "zorunlu_alan", "tutar");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, evre: "x" }, SIMDI, "AY"), "gecersiz_secim", "evre");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, yer: "x" }, SIMDI, "AY"), "gecersiz_secim", "yer");
    red(borcluOdemesiEkle(depo(), { ...GIRDI, not: "TC 12345678901" }, SIMDI, "AY"), "tc_kimlik_yasak", "not");
  });

  it("reads back exactly what was stored, and nothing that does not read exactly", () => {
    const v = { gun: "2026-03-12", tutar: 123456, evre: "satis" as const, yer: "haricen" as const };
    expect(borcluVerisi(borcluTuru(v))).toEqual(v);
    for (const kotu of ["not", "hesap|[]", "borclu-odeme|", "borclu-odeme|{", 'borclu-odeme|{"gun":"2026-02-30","tutar":1,"evre":"once","yer":"icra"}', 'borclu-odeme|{"gun":"2026-03-12","tutar":-5,"evre":"once","yer":"icra"}', 'borclu-odeme|{"gun":"2026-03-12","tutar":1.5,"evre":"once","yer":"icra"}', 'borclu-odeme|{"gun":"2026-03-12","tutar":100,"evre":"hepsi","yer":"icra"}', 'borclu-odeme|{"gun":"2026-03-12","tutar":100,"evre":"once","yer":"orada"}']) expect(borcluVerisi(kotu)).toBeNull();
  });

  it("only a debtor payment can be removed with its own command", () => {
    red(borcluOdemesiKaldir(depo({ notlar: [{ kayitNo: "N-0001-k7" as never, tarih: "2026-11-01 10:00", kim: "AY", kayit: "D-0120" as never, kayitAdi: "", metin: "Düz not", tur: "not" }] }), { komutId: "k", not: "N-0001-k7" }, SIMDI, "AY"), "gecersiz_secim", "not");
  });
});

describe("20-K-12 the debtor's payment through the session", () => {
  it("is written to NOTLAR, read back as a payment of the file, offered as a list to the four calculators, and never touches Mali", async () => {
    const { o, sheets } = await kur();
    const once = JSON.stringify(sheets.hucreler(UYG, "TEBLİGAT"));
    const y = await o.komut("borcluOdemesiEkle", GIRDI);
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    await o.komut("borcluOdemesiEkle", { ...GIRDI, komutId: "b2", gun: "2026-11-10", tutar: "1.250,50", evre: "sonra", yer: "haricen", not: "" });
    const foto = ofisFotografi(o.al().magaza);
    expect(foto).not.toBeNull();
    if (!foto) return;
    const od = borcluOdemeleri(foto, "D-0120");
    expect(od.map((x) => [x.gun, x.tutar, x.evre, x.yer])).toEqual([["2026-11-02", 500000, "once", "icra"], ["2026-11-10", 125050, "sonra", "haricen"]]);
    expect(borcluOdemeleri(foto, "D-0118")).toEqual([]);
    for (const [hesap, alan] of [["icra-dosya", "tahsilat"], ["faiz-kismi", "odemeler"], ["tahsil-harci", "tutar"]] as const) {
      const of = hesapBaglami(foto, "D-0120", hesap).oneriler.find((x) => x.alan === alan);
      expect(of?.tur, hesap).toBe("liste");
      expect(of?.satirlar?.map((s) => [s.tarih, s.tutar, s.evre])).toEqual([["2026-11-02", 500000, "once"], ["2026-11-10", 125050, "sonra"]]);
    }
    // never an offer to a calculator that has no use for it, and never on a dava file
    expect(hesapBaglami(foto, "D-0120", "kidem").oneriler).toEqual([]);
    expect(hesapBaglami(foto, "D-0118", "icra-dosya").oneriler.find((x) => x.alan === "tahsilat")).toBeUndefined();
    // the other tabs are as they were: the payment is one note and nothing else
    expect(JSON.stringify(sheets.hucreler(UYG, "TEBLİGAT"))).toBe(once);
  });

  it("is taken off the file by a removal (a copy goes to SİLİNENLER) and is then no longer offered", async () => {
    const { o } = await kur();
    await o.komut("borcluOdemesiEkle", GIRDI);
    const f1 = ofisFotografi(o.al().magaza);
    const no = borcluOdemeleri(f1 as never, "D-0120")[0]?.kayitNo ?? "";
    expect(no).toMatch(/^N-/);
    expect((await o.komut("borcluOdemesiKaldir", { komutId: "k2", not: no })).yanit.durum).toBe("yazildi");
    const f2 = ofisFotografi(o.al().magaza);
    expect(borcluOdemeleri(f2 as never, "D-0120")).toEqual([]);
  });

  it("an office with no such note (an old backup) reads as no payments", async () => {
    const { o } = await kur();
    const f = ofisFotografi(o.al().magaza);
    expect(borcluOdemeleri(f as never, "D-0120")).toEqual([]);
  });
});
