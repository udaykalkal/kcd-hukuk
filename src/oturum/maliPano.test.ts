import { describe, expect, it } from "vitest";
import { sorumluyaGore } from "../alan/mali/sorgular";
import { maliGirdisi } from "./maliPano";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";

const GELIR = SAHTE_DOSYA.gelir ?? "";

describe("Mali reads a lawyer under one name (U4)", () => {
  it("'AY', 'Ayşe Örnek' and 'ayse ornek' in the SORUMLU cell are one row of Sorumluya göre; an unknown name stays as typed", async () => {
    const t = sahteOturum();
    [["AY", "1.000,00"], ["Ayşe Örnek", "2.000,00"], ["ayse ornek", "4.000,00"], ["SK", "8.000,00"], ["Zeynep Arslan", "16.000,00"]].forEach(([sor, net], i) => {
      const s = i + 2;
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 1, `T-000${i + 1}`);
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 2, "10.03.2026");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 4, "Kurgu Ltd");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 5, "M-0001");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 8, net ?? "");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 17, sor ?? "");
      t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", s, 19, "Geçerli");
    });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    const m = t.oturum.al().magaza;
    if (!m) throw new Error("no store");
    const g = maliGirdisi(m);
    expect(g.tahsilatlar.map((x) => x.sorumlu)).toEqual(["Ayşe Örnek", "Ayşe Örnek", "Ayşe Örnek", "Selim Kaya", "Zeynep Arslan"]);
    const r = sorumluyaGore(g, { simdi: "2026-11-25" });
    expect(r.satirlar.map((x) => [x.ad, x.tahsilat.TRY])).toEqual([["Ayşe Örnek", 700000], ["Selim Kaya", 800000], ["Zeynep Arslan", 1600000]]);
    expect(r.toplam.tahsilat.TRY).toBe(3100000);
  });
});
