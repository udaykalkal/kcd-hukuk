import { describe, expect, it } from "vitest";
import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN } from "../../sema/listeler";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import type { AlanBaslik } from "../../sema/baslik";
import { hesapBaglami } from "../dosya/sorguHesapBaglami";
import type { OfisFotografi } from "../dosya/sorgular";
import { tabloDegeriAyrinti } from "../hukuk/tablolar";
import { sahteTabloDeposu } from "./sahteTablolar";
import { hesapKatalogu } from "./sorguKatalog";

/**
 * Denetim (03.12.2026), slice `hesap`: guarantees the report lists (§5.3 and the table reader). These PASS on `main`: they are
 * kept as guards, not as failing tests.
 */
function izgara(alanlar: readonly AlanBaslik[], satirlar: Record<string, string>[]): string[][] {
  const adlar = alanlar.map((a) => a.alan);
  return [alanlar.map((a) => a.basliklar[0] ?? a.alan), ...satirlar.map((s) => adlar.map((a) => s[a] ?? ""))];
}

describe("§5.3 never offer: the icra file's own VEKÂLET ÜCRETİ cell and a client's advance are never an input", () => {
  const foto = (): OfisFotografi => ({
    davalar: izgara(DAVA_ALAN, [{ kayit: "D-0001", merci: "İstanbul 23. İş Mahkemesi", esas: "2025/10", acilis: "2025-05-06", davaDegeri: "80.000,00", davaTuru: "Hukuk davası", sifat: "Davacı" }]),
    icra: izgara(ICRA_ALAN, [{ kayit: "İ-0007", merci: "Ankara 12. İcra Dairesi", esas: "2026/450", acilis: "2026-03-02", alacak: "125.000,00 TL", vekalet: "9.123,45" }]),
    sorusturma: [],
    arabuluculuk: izgara(ARABULUCULUK_ALAN, [{ kayit: "A-0001", merci: "Büro", esas: "2026/5", konu: "Kira uyuşmazlığı", asama: "Anlaşma sağlandı" }]),
    muvekkiller: [],
    durusmalar: [],
    emekli: new Set(),
    masrafYillari: [2026],
    bitenDurusmalar: [],
    masraf: izgara(MASRAF_DEFTER_ALAN, [
      { kayit: "X-3", tarih: "2026-03-10", dosyaNo: "İ-0007", nevi: "Avans", aciklama: "Müvekkilden avans (tebligat)", gelir: "7.777,77" },
      { kayit: "X-1", tarih: "2026-03-05", dosyaNo: "İ-0007", nevi: "Masraf", aciklama: "Tebligat PTT", gider: "75,50" },
    ]),
    tebligatlar: [],
  });

  it("no calculator is offered the VEKÂLET ÜCRETİ cell (9.123,45) or the advance (7.777,77), for any of the 77 entries", () => {
    const sorunlar: string[] = [];
    for (const h of hesapKatalogu()) {
      for (const dosya of ["İ-0007", "D-0001"]) {
        const b = hesapBaglami(foto(), dosya, h.id);
        for (const o of b.oneriler) {
          const metin = `${o.deger} ${(o.satirlar ?? []).map((s) => `${s.aciklama} ${s.tutar ?? ""}`).join(" ")}`;
          if (/9\.123,45|912345|7\.777,77|777777/.test(metin)) sorunlar.push(`${h.id}/${dosya}.${o.alan}`);
        }
      }
    }
    expect(sorunlar).toEqual([]);
  });

  it("an unknown court fills no court field", () => {
    const f = foto();
    f.davalar = izgara(DAVA_ALAN, [{ kayit: "D-0001", merci: "Adliye", esas: "2025/10", acilis: "2025-05-06", davaDegeri: "80.000,00" }]);
    for (const id of ["harc", "vekalet", "karsi-vekalet"]) {
      const b = hesapBaglami(f, "D-0001", id);
      expect(b.oneriler.filter((o) => o.alan === "mahkeme" || o.alan === "yer"), id).toEqual([]);
    }
  });
});

describe("§5.3 table reader: two rows holding one day answer a clash, and nothing is read after the last period", () => {
  it("two overlapping periods answer `cakisma`; a day after the last period is `sonrasi`, never the previous row reused as current", () => {
    const depo = sahteTabloDeposu({ "kidem-tavani": [{ a: "2026-01-01 – 2026-06-30", b: 100 }, { a: "2026-03-01 – 2026-12-31", b: 200 }] });
    expect(tabloDegeriAyrinti(depo, "kidem-tavani", "2026-04-01", "Kıdem tazminatı tavanı").durum).toBe("cakisma");
    const son = tabloDegeriAyrinti(sahteTabloDeposu(), "kidem-tavani", "2031-01-01", "Kıdem tazminatı tavanı");
    expect(son.durum === "var" ? son.deger.sonrasi : "yok").toBe(true);
  });
});
