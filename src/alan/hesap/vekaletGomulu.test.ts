import { describe, expect, it } from "vitest";
import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import { giydirilmis } from "./is/giydirilmis";
import { herHesap } from "./herHesap";
import type { TabloOkuma } from "./ortak";
import { sahteTabloDeposu } from "./sahteTablolar";
import { hesapSonucu, type HesapSonucu } from "./sonuc";
import { hesapKatalogu } from "./sorguKatalog";
import { tabloOkumaci, type HesapOkumaci } from "./tabloOkumaci";
import { okumaGunlu, vekaletTarifeGunu } from "./vekaletGunu";
import { giydirilmisAlanlari, giydirilmisEkle } from "./giydirilmisEkle";

const GUN = "2026-11-23";
const okuma = (): HesapOkumaci => tabloOkumaci(sahteTabloDeposu(), GUN);
/** icra-dosya with the lawyer's own figures; `vekalet` left out unless given. */
const dosya = (ek: Record<string, string> = {}) => ({ alanlar: { ana: "100.000,00", tur: "yasal", takip: "2026-01-10", hesap: "2026-03-20", evre: "once", ...ek }, listeler: {} });
const sonuc = (id: string, g: { alanlar: Record<string, string>; listeler?: Record<string, string[][]> }, o: TabloOkuma = okuma(), gun = GUN): HesapSonucu => {
  const r = hesapSonucu(id, g, o as HesapOkumaci, gun);
  if (!r.ok) throw new Error(`${id}: ${r.metin}`);
  return r;
};
const tutar = (s: string): Kurus => {
  const k = kurusOku(s.replace(/\s*TL$/, ""));
  if (!k.ok) throw new Error(s);
  return k.deger;
};

describe("20-K-07 (a) the icra vekâlet ücreti inside the icra dosya hesabı (D-4)", () => {
  it("with the field empty the result carries an OFFER and no figure for the fee; nothing is added by itself", () => {
    const bos = sonuc("icra-dosya", dosya());
    expect(bos.oneriler).toEqual([expect.objectContaining({ alan: "vekaletTarife", deger: "1", etiket: "Tarifeye göre hesapla" })]);
    expect(bos.adimlar.map((a) => a.ne).join("\n")).not.toContain("İcra vekâlet ücreti");
    // the figure is what it was without any fee (the same calculation with the fee field left empty and the switch off)
    expect(bos.buyuk).toBe(sonuc("icra-dosya", dosya({ vekaletTarife: "hayir" })).buyuk);
  });

  it("accepted, it prints its own line and the figure equals the standalone calculator's to the kuruş", () => {
    const kabul = sonuc("icra-dosya", dosya({ vekaletTarife: "1", tamam: "2026-03-01" }));
    const satir = kabul.adimlar.find((a) => a.ne.startsWith("İcra vekâlet ücreti (tarifeye göre hesaplandı)"));
    expect(satir).toBeDefined();
    expect(kabul.oneriler).toBeUndefined();
    // the takip miktarı is the asıl alacak plus the interest before the takip (here none: faiz starts at the takip)
    const tek = sonuc("icra-vekalet", { alanlar: { takip: "100.000,00", tamam: "2026-03-01" }, listeler: {} });
    expect(satir?.tutar).toBe(tutar(tek.buyuk));
    // and the total is exactly what typing that figure would give
    const yazilan = sonuc("icra-dosya", dosya({ vekalet: tek.buyuk.replace(" TL", "") }));
    expect(kabul.buyuk).toBe(yazilan.buyuk);
    expect(kabul.dayanak.join("\n")).toContain("Tarife günü: 01.03.2026");
  });

  it("a typed figure always wins", () => {
    const yazili = sonuc("icra-dosya", dosya({ vekalet: "5.000,00", vekaletTarife: "1" }));
    expect(yazili.adimlar.map((a) => a.ne).join("\n")).not.toContain("tarifeye göre hesaplandı");
    expect(yazili.buyuk).toBe(sonuc("icra-dosya", dosya({ vekalet: "5.000,00" })).buyuk);
    expect(yazili.oneriler).toBeUndefined();
  });

  it("three quarters when the debt is paid within the süre, as the standalone calculator", () => {
    const kabul = sonuc("icra-dosya", dosya({ vekaletTarife: "1", odendiSure: "1" }));
    const tek = sonuc("icra-vekalet", { alanlar: { takip: "100.000,00", odendi: "1" }, listeler: {} });
    expect(kabul.adimlar.find((a) => a.ne.startsWith("İcra vekâlet ücreti (tarifeye"))?.tutar).toBe(tutar(tek.buyuk));
  });

  it("refuses for the same reason the fee calculator would when its table is missing, and says so", () => {
    const eksik: HesapOkumaci = { ...okuma(), deger: () => undefined, oku: () => null };
    const r = hesapSonucu("icra-vekalet", { alanlar: { takip: "100.000,00" }, listeler: {} }, eksik, GUN);
    expect(r).toMatchObject({ ok: false, eksikTablo: true });
    const d = hesapSonucu("icra-dosya", dosya({ vekaletTarife: "1" }), eksik, GUN);
    expect(d.ok).toBe(false);
  });
});

describe("20-K-07 (a) the tariff of the day the legal help was completed (D-3)", () => {
  /** A reader whose AAÜT maktu of the icra dairesi is one figure before 2027 and another from 01.01.2027. */
  function yillik(): HesapOkumaci {
    const taban = okuma();
    const oku: HesapOkumaci["oku"] = (tablo, gun, alan) => {
      const t = taban.oku(tablo, gun, alan);
      if (t && tablo === "aaut-maktu" && alan === "İcra dairesi" && gun >= "2027-01-01") return { ...t, deger: t.deger * 2 };
      return t;
    };
    return { ...taban, oku, deger: (tablo, ad) => oku(tablo, taban.gun, ad)?.deger };
  }

  it("names the day and the reason, defaults to the calculation day, and reads the tariff of THAT day", () => {
    expect(vekaletTarifeGunu("", GUN)).toMatchObject({ gun: GUN });
    expect(vekaletTarifeGunu("2027-02-01", GUN)).toMatchObject({ gun: "2027-02-01" });
    const bugun = sonuc("icra-vekalet", { alanlar: { takip: "100.000,00" }, listeler: {} }, yillik());
    const sonra = sonuc("icra-vekalet", { alanlar: { takip: "100.000,00", tamam: "2027-02-01" }, listeler: {} }, yillik());
    expect(tutar(sonra.buyuk)).toBe(tutar(bugun.buyuk) * 2);
    expect(bugun.dayanak.join("\n")).toContain("Tarife günü: 23.11.2026 (hesap günü");
    expect(sonra.dayanak.join("\n")).toContain("Tarife günü: 01.02.2027 (hukuki yardımın tamamlandığı gün; Avukatlık K. m.168/son, AAÜT m.21)");
    // the embedded fee follows the same day
    const g = (tamam?: string) => dosya({ vekaletTarife: "1", ...(tamam ? { tamam } : {}) });
    const e1 = sonuc("icra-dosya", g(), yillik());
    const e2 = sonuc("icra-dosya", g("2027-02-01"), yillik());
    const f = (r: HesapSonucu): Kurus => r.adimlar.find((a) => a.ne.startsWith("İcra vekâlet ücreti (tarifeye"))?.tutar ?? (0 as Kurus);
    expect(f(e2)).toBe(f(e1) * 2);
  });

  it("a reader that cannot be asked for a day is left as it is", () => {
    const eski: TabloOkuma = { deger: () => 1, oranlar: () => [], tarih: () => null };
    expect(okumaGunlu(eski, "2027-01-01")).toBe(eski);
  });
});

describe("20-K-07 (b) the giydirilmiş ücret adder", () => {
  it("is offered on every calculator whose field asks an aylık giydirilmiş brüt ücret, listed by a loop over all 74", () => {
    const bulunan = herHesap((h) => h.alanlar.filter((a) => /giydirilmiş/i.test(a.etiket)).map((a) => `${h.id}.${a.ad}`)).flatMap((x) => x.sonuc);
    expect(bulunan.sort()).toEqual(giydirilmisAlanlari().map((x) => `${x.id}.${x.alan}`).sort());
    expect(bulunan).toEqual(expect.arrayContaining(["kidem.aylik", "ihbar.aylik", "iseiade.aylik", "kotuniyet.aylik"]));
    for (const x of giydirilmisAlanlari()) expect(hesapKatalogu().find((h) => h.id === x.id)?.alanlar.find((a) => a.ad === x.alan)?.tur, `${x.id}.${x.alan}`).toBe("para");
  });

  it("adds çıplak, yol, yemek, prim, yıllık and diğer by the one giydirilmiş function and fills the field's own writing", () => {
    const r = giydirilmisEkle({ ciplak: "30.000,00", yol: "1.500,00", yemek: "2.000,00", prim: "3.000,00", yillik: "24.000,00", diger: "500,00" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const dogrudan = giydirilmis({ ciplak: 3_000_000 as Kurus, yol: 150_000 as Kurus, yemek: 200_000 as Kurus, prim: 300_000 as Kurus, yillik: 2_400_000 as Kurus, diger: 50_000 as Kurus });
    expect(dogrudan.ok).toBe(true);
    if (!dogrudan.ok) return;
    expect(r.aylik).toBe(liraMetni(dogrudan.deger.aylik as Kurus));
    expect(r.aylik).toBe("39.000,00");
    // the sum feeds a labour calculator the same as typing it
    const a = sonuc("kidem", { alanlar: { giris: "2020-01-02", cikis: "2026-03-01", aylik: r.aylik, tavan: "50.000,00", damga: "0,759" }, listeler: {} });
    const b = sonuc("kidem", { alanlar: { giris: "2020-01-02", cikis: "2026-03-01", aylik: "39.000,00", tavan: "50.000,00", damga: "0,759" }, listeler: {} });
    expect(a.buyuk).toBe(b.buyuk);
  });

  it("only the çıplak ücret is required, a blank benefit counts as none, a bad figure refuses", () => {
    expect(giydirilmisEkle({ ciplak: "30.000,00" })).toMatchObject({ ok: true, aylik: "30.000,00" });
    expect(giydirilmisEkle({ ciplak: "" })).toMatchObject({ ok: false });
    expect(giydirilmisEkle({ ciplak: "30.000,00", yol: "abc" })).toMatchObject({ ok: false });
    expect(giydirilmisEkle({ ciplak: "0" })).toMatchObject({ ok: false });
  });
});
