import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sayimlar } from "./hesapSayimlari";

describe("the count of release 2.20 (read by araclar/hesapSayim.mjs)", () => {
  it("counts every feature, the catalogue fully", () => {
    const s = sayimlar();
    expect(s.map((x) => x.ozellik)).toEqual(["katalog", "baglam", "tek-okuma", "sonuc", "kayit-donemi", "cetvel", "dosya-yolculugu", "gecici-deger", "paket", "tablo"]);
    expect(s[0]).toMatchObject({ ozellik: "katalog", n: 74, toplam: 74, eksik: [], yapildi: true });
    const cikti = process.env.HESAP_SAYIM_CIKTI;
    if (cikti) writeFileSync(cikti, JSON.stringify(s));
  });
});
