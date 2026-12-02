import { describe, expect, it } from "vitest";
import { HESAP_BAGLAMI } from "./hesapBaglamVeri";
import { alanKurali, baglamEksikleri, harcMahkemesi, hesapBaglami, vekaletMahkemesi } from "./sorguHesapBaglami";
import type { OfisFotografi } from "./sorgular";
import { herHesap } from "../hesap/herHesap";
import { hesapKatalogu } from "../hesap/sorguKatalog";
import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN } from "../../sema/listeler";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { TEBLIGAT_ALAN } from "../../sema/kayitlar";
import type { AlanBaslik } from "../../sema/baslik";

/** A grid as the sheet holds it: the headings, then rows written by field. */
function izgara(alanlar: readonly AlanBaslik[], satirlar: Record<string, string>[]): string[][] {
  const adlar = alanlar.map((a) => a.alan);
  return [alanlar.map((a) => a.basliklar[0] ?? a.alan), ...satirlar.map((s) => adlar.map((a) => s[a] ?? ""))];
}

const ICRA = { kayit: "İ-0007", merci: "Ankara 12. İcra Dairesi", esas: "2026/450", acilis: "2026-03-02", alacak: "125.000,00 TL", kesinlesen: "", vekalet: "9.000,00" };
const DAVA = { kayit: "D-0001", merci: "İstanbul 23. İş Mahkemesi", esas: "2025/10", acilis: "2025-05-06", davaDegeri: "80.000,00", davaTuru: "Hukuk davası", sifat: "Davacı" };
const KIRA = { kayit: "D-0002", merci: "Ankara 3. Sulh Hukuk Mahkemesi", esas: "2025/11", acilis: "2025-06-01", davaTuru: "Kira / tahliye", sifat: "Davalı" };
const ARB = { kayit: "A-0001", merci: "Büro", esas: "2026/5", konu: "Kira uyuşmazlığı", asama: "Anlaşma sağlandı" };

function foto(ek: Partial<OfisFotografi> = {}): OfisFotografi {
  return {
    davalar: izgara(DAVA_ALAN, [DAVA, KIRA]),
    icra: izgara(ICRA_ALAN, [ICRA]),
    sorusturma: [],
    arabuluculuk: izgara(ARABULUCULUK_ALAN, [ARB]),
    muvekkiller: [],
    durusmalar: [],
    emekli: new Set(),
    masrafYillari: [2026],
    bitenDurusmalar: [],
    masraf: izgara(MASRAF_DEFTER_ALAN, [
      { kayit: "X-1", tarih: "2026-03-05", dosyaNo: "İ-0007", nevi: "Masraf", aciklama: "Tebligat PTT", gider: "75,50" },
      { kayit: "X-2", tarih: "2026-03-09", dosyaNo: "İ-0007", nevi: "Harç", aciklama: "Peşin harç", gider: "1.200,00" },
      { kayit: "X-3", tarih: "2026-03-10", dosyaNo: "İ-0007", nevi: "Avans", aciklama: "Müvekkilden avans (tebligat)", gelir: "5.000,00" },
      { kayit: "X-4", tarih: "2026-03-11", dosyaNo: "İ-0007", nevi: "Masraf", aciklama: "Bilirkişi ücreti", gider: "3.000,00" },
      { kayit: "X-5", tarih: "2026-03-12", dosyaNo: "İ-0007", nevi: "Masraf", aciklama: "Posta iptal", gider: "10,00", durum: "İptal" },
      { kayit: "X-6", tarih: "2026-03-12", dosyaNo: "D-0001", nevi: "Masraf", aciklama: "Keşif", gider: "2.000,00" },
      { kayit: "X-7", tarih: "2026-03-13", dosyaNo: "D-0001", nevi: "Masraf", aciklama: "Tanık yol gideri", gider: "400,00" },
    ]),
    tebligatlar: izgara(TEBLIGAT_ALAN, [
      { kayit: "T-1", dosyaNo: "D-0001", teblig: "2026-04-01", konu: "İhbarname", durum: "Onaylandı" },
      { kayit: "T-2", dosyaNo: "D-0001", teblig: "2026-04-09", konu: "Yoksayılan", durum: "Yoksayıldı" },
      { kayit: "T-3", dosyaNo: "D-0002", teblig: "2026-04-02", konu: "Başka dosya", durum: "Onaylandı" },
    ]),
    ...ek,
  };
}

describe("20-K-02 the table of what the file knows", () => {
  it("has an entry for every one of the 74 calculators and the 3 packages, and for no other", () => {
    const idler = herHesap((h) => h.id).map((x) => x.sonuc);
    expect(Object.keys(HESAP_BAGLAMI).sort()).toEqual([...idler, "iscilik-paketi", "icra-paketi", "kira-paketi"].sort());
  });

  it("gives every field of the three packages a rule too, and offers the icra package the facts of the icra file", () => {
    for (const h of hesapKatalogu().filter((x) => x.paket)) {
      const veri = HESAP_BAGLAMI[h.id];
      expect(veri, h.id).toBeDefined();
      for (const ad of Object.keys(veri?.alanlar ?? {})) expect(h.alanlar.some((a) => a.ad === ad), `${h.id}.${ad}`).toBe(true);
      for (const a of h.alanlar) expect(alanKurali(h.id, a.ad), `${h.id}.${a.ad}`).not.toBeNull();
    }
    const b = hesapBaglami(foto(), "İ-0007", "icra-paketi");
    expect(b.oneriler.map((o) => o.alan)).toEqual(expect.arrayContaining(["ana", "takip", "masraf", "takipMiktari"]));
    expect(b.oneriler.map((o) => o.alan)).not.toContain("vekalet");
  });

  it("gives every field of every calculator a rule, and every entry names a real field", () => {
    herHesap((h) => {
      const veri = HESAP_BAGLAMI[h.id];
      if (!veri) throw new Error("no entry");
      const adlar = new Set(h.alanlar.map((a) => a.ad));
      for (const ad of Object.keys(veri.alanlar)) if (!adlar.has(ad)) throw new Error(`unknown field ${ad}`);
      if (!veri.varsayilan.startsWith("yok:")) throw new Error("the reason of the default must say why nothing can be offered");
      for (const a of h.alanlar) {
        const k = alanKurali(h.id, a.ad);
        if (!k) throw new Error(`no rule for ${a.ad}`);
        if ((k.tur === "yok" || k.tur === "secim") && k.neden.trim() === "") throw new Error(`no reason for ${a.ad}`);
      }
    });
  });

  it("writes the reason where a field is fed by an official table", () => {
    const k = alanKurali("kidem", "tavan");
    expect(k).toMatchObject({ tur: "yok" });
  });

  it("never maps the dates that are a decision, the office's own fee or any ledger of the office's income", () => {
    for (const [id, ad] of [["icra-dosya", "hesap"], ["icra-dosya", "faizBas"], ["faiz-kismi", "bitis"], ["kamu-gecikme", "odeme"], ["davazamanasimi", "kontrol"], ["cezazamanasimi", "kontrol"], ["nafaka-kira", "hesap"]] as const) {
      expect(alanKurali(id, ad)?.tur).toBe("secim");
    }
    expect(alanKurali("icra-dosya", "vekalet")?.tur).toBe("yok");
    const f = foto();
    const b = hesapBaglami(f, "İ-0007", "icra-dosya");
    expect(b.oneriler.map((o) => o.alan)).not.toContain("vekalet");
    expect(JSON.stringify(b)).not.toContain("9.000,00");
  });
});

describe("20-K-02 what each calculator is offered", () => {
  it("places the exact facts of an icra file: takip günü, asıl alacak; the kesinleşen amount for the vekâlet", () => {
    const b = hesapBaglami(foto(), "İ-0007", "icra-dosya");
    expect(b.dosya).toEqual({ no: "İ-0007", ad: "Ankara 12. İcra Dairesi 2026/450 E." });
    expect(b.oneriler.find((o) => o.alan === "takip")).toEqual({ alan: "takip", deger: "2026-03-02", kaynak: "Dosya İ-0007 · Takip tarihi", tur: "kesin" });
    expect(b.oneriler.find((o) => o.alan === "ana")).toMatchObject({ deger: "125.000,00", tur: "kesin" });
    expect(hesapBaglami(foto(), "İ-0007", "icra-vekalet").oneriler[0]).toMatchObject({ alan: "takip", deger: "125.000,00" });
    const kesin = foto({ icra: izgara(ICRA_ALAN, [{ ...ICRA, kesinlesen: "100.000,00" }]) });
    expect(hesapBaglami(kesin, "İ-0007", "icra-vekalet").oneriler[0]).toMatchObject({ deger: "100.000,00", kaynak: "Dosya İ-0007 · Takipte kesinleşen miktar" });
  });

  it("offers the dava değeri to the harç calculator, with the court kind by the word table", () => {
    const b = hesapBaglami(foto(), "D-0001", "harc");
    expect(b.oneriler.find((o) => o.alan === "deger")).toMatchObject({ deger: "80.000,00", tur: "kesin" });
    expect(b.oneriler.find((o) => o.alan === "mahkeme")).toMatchObject({ deger: "asliye", tur: "kural" });
    expect(hesapBaglami(foto(), "D-0002", "harc").oneriler.find((o) => o.alan === "mahkeme")?.deger).toBe("sulh");
  });

  it("knows three court kinds for the harç and ten for the vekâlet; an unknown or doubtful court is nothing", () => {
    expect(harcMahkemesi("Ankara 3. Sulh Hukuk Mahkemesi")).toBe("sulh");
    expect(harcMahkemesi("İstanbul Bölge Adliye Mahkemesi 5. Hukuk Dairesi")).toBe("bam");
    expect(harcMahkemesi("Yargıtay 9. Hukuk Dairesi")).toBe("bam");
    expect(harcMahkemesi("Ankara 3. İdare Mahkemesi")).toBe("asliye");
    expect(harcMahkemesi("Ankara 4. İcra Hukuk Mahkemesi")).toBeNull();
    expect(harcMahkemesi("Bir yer")).toBeNull();
    expect(harcMahkemesi("")).toBeNull();
    const beklenen: [string, string][] = [
      ["Ankara 3. Sulh Hukuk Mahkemesi", "Sulh hukuk mahkemesi"],
      ["Ankara 3. Asliye Hukuk Mahkemesi", "Asliye hukuk mahkemesi"],
      ["Ankara 3. Asliye Ticaret Mahkemesi", "Asliye ticaret mahkemesi"],
      ["İstanbul 23. İş Mahkemesi", "İş mahkemesi"],
      ["İzmir 2. Tüketici Mahkemesi", "Tüketici mahkemesi"],
      ["Bursa 1. Aile Mahkemesi", "Aile mahkemesi"],
      ["Ankara 4. İcra Hukuk Mahkemesi", "İcra mahkemesi"],
      ["Ankara 12. İcra Dairesi", "İcra dairesi"],
      ["Ankara Bölge Adliye Mahkemesi 8. Hukuk Dairesi", "Bölge adliye mahkemesi"],
      ["Yargıtay 3. Hukuk Dairesi", "Yargıtay"],
    ];
    expect(new Set(beklenen.map((b) => b[1])).size).toBe(10);
    for (const [merci, tur] of beklenen) expect(vekaletMahkemesi(merci), merci).toBe(tur);
    expect(vekaletMahkemesi("Adliye")).toBeNull();
    expect(vekaletMahkemesi("Asliye Hukuk Mahkemesi (Aile Mahkemesi sıfatıyla)")).toBeNull();
    const f = foto({ davalar: izgara(DAVA_ALAN, [{ ...DAVA, merci: "Bilinmeyen Yer" }]) });
    expect(hesapBaglami(f, "D-0001", "vekalet").oneriler.find((o) => o.alan === "yer")).toBeUndefined();
    expect(hesapBaglami(foto(), "D-0001", "vekalet").oneriler.find((o) => o.alan === "yer")).toMatchObject({ deger: "İş mahkemesi", tur: "kural" });
    expect(hesapBaglami(foto(), "D-0001", "karsi-vekalet").oneriler.find((o) => o.alan === "yer")?.deger).toBe("İş mahkemesi");
  });

  it("says in a hint which side the kabul and ret amounts belong to for the client", () => {
    const b = hesapBaglami(foto(), "D-0001", "vekalet");
    expect(b.ipuclari.map((i) => i.alan)).toEqual(["kabul", "ret"]);
    expect(b.ipuclari[0]?.metin).toContain("müvekkil lehine");
    const d = hesapBaglami(foto(), "D-0002", "vekalet");
    expect(d.ipuclari[0]?.metin).toContain("karşı taraf lehine");
    expect(b.oneriler.find((o) => o.alan === "kabul")).toBeUndefined();
  });

  it("offers the expense rows of the file as a LIST with their numbers, days and amounts; never summed, never an advance", () => {
    const b = hesapBaglami(foto(), "İ-0007", "icra-dosya");
    const m = b.oneriler.find((o) => o.alan === "masraf");
    expect(m?.tur).toBe("liste");
    expect(m?.deger).toBe("");
    expect(m?.satirlar).toEqual([{ kayitNo: "X-1", tarih: "2026-03-05", aciklama: "Masraf · Tebligat PTT", tutar: 7550 }]);
    const h = hesapBaglami(foto(), "İ-0007", "harc").oneriler.find((o) => o.alan === "yatan");
    expect(h?.satirlar?.map((s) => [s.kayitNo, s.tutar])).toEqual([["X-2", 120000]]);
    const g = hesapBaglami(foto(), "İ-0007", "gider").oneriler;
    expect(g.find((o) => o.alan === "bilirkisi")?.satirlar?.map((s) => s.kayitNo)).toEqual(["X-4"]);
    expect(hesapBaglami(foto(), "D-0001", "gider").oneriler.find((o) => o.alan === "kesif")?.satirlar?.map((s) => s.kayitNo)).toEqual(["X-6"]);
    expect(hesapBaglami(foto(), "D-0001", "tanik").oneriler.find((o) => o.alan === "gider")?.satirlar?.map((s) => s.tutar)).toEqual([40000]);
    // another file's rows and a cancelled row are never offered
    expect(JSON.stringify(hesapBaglami(foto(), "İ-0007", "icra-dosya"))).not.toContain("X-5");
  });

  it("offers a tebligat row of the file to the administrative-court and the tax-penalty calculators", () => {
    for (const id of ["idaridava", "vergicezasi"]) {
      const o = hesapBaglami(foto(), "D-0001", id).oneriler.find((x) => x.alan === "tebligat");
      expect(o?.tur).toBe("liste");
      expect(o?.satirlar).toEqual([{ kayitNo: "T-1", tarih: "2026-04-01", aciklama: "İhbarname", tutar: null }]);
    }
  });

  it("offers the dava tarihi to the rent-difference calculator only when the case is a rent case", () => {
    expect(hesapBaglami(foto(), "D-0002", "kirafarki").oneriler.find((o) => o.alan === "davaTarihi")).toMatchObject({ deger: "2025-06-01", tur: "kural" });
    expect(hesapBaglami(foto(), "D-0001", "kirafarki").oneriler.find((o) => o.alan === "davaTarihi")).toBeUndefined();
  });

  it("maps an arabuluculuk file's dispute kind and result by words, and nothing when the words are not known", () => {
    const b = hesapBaglami(foto(), "A-0001", "arabuluculuk-dilimli");
    expect(b.oneriler.find((o) => o.alan === "uyusmazlik")).toMatchObject({ deger: "kira", tur: "kural" });
    expect(b.oneriler.find((o) => o.alan === "anlasma")).toMatchObject({ deger: "evet" });
    const f = foto({ arabuluculuk: izgara(ARABULUCULUK_ALAN, [{ ...ARB, konu: "Başka", asama: "Sonuçlanmadı" }]) });
    expect(hesapBaglami(f, "A-0001", "arabuluculuk-dilimli").oneriler).toEqual([]);
    const hayir = foto({ arabuluculuk: izgara(ARABULUCULUK_ALAN, [{ ...ARB, asama: "Anlaşma sağlanamadı" }]) });
    expect(hesapBaglami(hayir, "A-0001", "arabuluculuk-dilimli").oneriler.find((o) => o.alan === "anlasma")?.deger).toBe("hayir");
  });

  it("answers an unknown file or an unknown calculator with nothing", () => {
    expect(hesapBaglami(foto(), "D-9999", "harc")).toEqual({ dosya: null, oneriler: [], ipuclari: [] });
    expect(hesapBaglami(null, "D-0001", "harc").dosya).toBeNull();
    expect(hesapBaglami(foto(), "D-0001", "yok-boyle").oneriler).toEqual([]);
  });

  it("offers on every one of the 74 only fields whose rule offers, in values the field accepts", () => {
    const f = foto();
    herHesap((h) => {
      for (const no of ["İ-0007", "D-0001", "D-0002", "A-0001"]) {
        const b = hesapBaglami(f, no, h.id);
        for (const o of b.oneriler) {
          const k = alanKurali(h.id, o.alan);
          if (!k || k.tur === "secim" || k.tur === "yok") throw new Error(`${no}: offered ${o.alan} though its rule is ${k?.tur}`);
          if (k.tur !== o.tur) throw new Error(`${no}: ${o.alan} kind ${o.tur} against rule ${k.tur}`);
          const alan = h.alanlar.find((a) => a.ad === o.alan);
          if (!alan) throw new Error(`unknown field ${o.alan}`);
          if (alan.tur === "secim" && alan.secenekler && !alan.secenekler.some((s) => s.deger === o.deger)) throw new Error(`${no}: ${o.alan} = ${o.deger} is not an option`);
          if (alan.tur === "tarih" && o.tur !== "liste" && !/^\d{4}-\d{2}-\d{2}$/.test(o.deger)) throw new Error(`${no}: ${o.alan} day ${o.deger}`);
        }
      }
    });
  });

  it("counts 74 of 74 for the count script", () => {
    expect(hesapKatalogu().filter((h) => !h.paket).length).toBe(74);
    expect(baglamEksikleri()).toEqual([]);
  });
});
