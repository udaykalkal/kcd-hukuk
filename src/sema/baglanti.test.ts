import { describe, expect, it } from "vitest";
import { baslikNorm } from "../cekirdek/metin";
import { BAGLANTI_SEKME } from "./baglanti";

describe("bağlantı dosyası columns", () => {
  it("keeps every heading and alias unique after normalisation", () => {
    for (const sutunlar of Object.values(BAGLANTI_SEKME)) {
      const gorulen = new Map<string, string>();
      for (const sutun of sutunlar) {
        for (const ad of [sutun.baslik, ...sutun.takma]) {
          const anahtar = baslikNorm(ad);
          const sahip = gorulen.get(anahtar);
          expect(sahip === undefined || sahip === sutun.alan, ad).toBe(true);
          gorulen.set(anahtar, sutun.alan);
        }
        expect(sutun.tur.length).toBeGreaterThan(0);
        expect(sutun.yazar).toMatch(/^(ofis|program|ikisi)$/);
        expect(sutun.gizlilik).toMatch(/^(gelirPara|kimlik|ad|iletisim|serbest|-)$/);
      }
    }
  });

  it("names the eleven tabs", () => {
    expect(Object.keys(BAGLANTI_SEKME)).toEqual([
      "surum",
      "buro",
      "klasor",
      "tablo",
      "sekme",
      "takvim",
      "numara",
      "ayar",
      "ekip",
      "etkin",
      "eposta",
    ]);
  });
});
