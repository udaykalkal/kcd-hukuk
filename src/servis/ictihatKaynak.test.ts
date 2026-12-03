import { describe, expect, it } from "vitest";
import { basarisizNotu, ictihatAktarici } from "./ictihat";

const cevap = (status: number, govde: unknown) => ({ status, json: async () => govde });
const KARAR = { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "x", esas: "1", karar: "2", tarih: "t", parca: "p", uzunluk: 1 };

describe("içtihat araması: yanıt vermeyen kaynak (R-9, sayfa yarısı)", () => {
  it("R-9: the failed sources of a search come with its results", async () => {
    const p = ictihatAktarici(async () => cevap(200, { sonuclar: [KARAR], basarisiz: ["aym_norm"] }));
    const r = await p.ara({ q: "kira" });
    expect(r.ok && r.deger.length).toBe(1);
    expect(r.ok && r.deger.basarisiz).toEqual(["aym_norm"]);
    expect(r.ok && basarisizNotu(r.deger, new Map([["aym_norm", "Anayasa Mahkemesi"]]))).toBe("Bu kaynak yanıt vermedi: Anayasa Mahkemesi. Sonuçlar eksik olabilir.");
  });

  it("R-9: when the field is missing (an older machine) or empty, the answer is exactly as before", async () => {
    for (const govde of [{ sonuclar: [KARAR] }, { sonuclar: [KARAR], basarisiz: [] }, { sonuclar: [KARAR], basarisiz: "yok" }]) {
      const r = await ictihatAktarici(async () => cevap(200, govde)).ara({ q: "kira" });
      expect(r.ok && r.deger.basarisiz).toBeUndefined();
      expect(r.ok && basarisizNotu(r.deger)).toBe("");
      expect(r.ok && r.deger).toHaveLength(1);
    }
  });

  it("R-9: 503 with ictihat_kaynak_yok is its own refusal; other 503s keep their meaning", async () => {
    const hepsi = ictihatAktarici(async () => cevap(503, { kod: "ictihat_kaynak_yok" }));
    expect(await hepsi.ara({ q: "kira" })).toEqual({ ok: false, kod: "ictihat_kaynak_yok" });
    const ayarsiz = ictihatAktarici(async () => cevap(503, { kod: "baska" }));
    expect(await ayarsiz.ara({ q: "kira" })).toEqual({ ok: false, kod: "ictihat_ayarsiz" });
  });

  it("R-9: several failed sources are named in one sentence", () => {
    const l = Object.assign([], { basarisiz: ["yargitay", "danistay"] });
    expect(basarisizNotu(l)).toBe("Bu kaynaklar yanıt vermedi: yargitay, danistay. Sonuçlar eksik olabilir.");
  });
});
