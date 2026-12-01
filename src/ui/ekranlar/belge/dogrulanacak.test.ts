import { beforeEach, describe, expect, it } from "vitest";
import type { KontrolBulgusu, Taslak } from "../../../alan/belge/sorgular";
import { canliBulgular, dogrulanacakKur, dogrulanacakOku, dogrulanacakTemizle } from "./dogrulanacak";

const bulgu = (o: Partial<KontrolBulgusu>): KontrolBulgusu => ({ paragraf: 1, seviye: "uyari", tur: "olgu", metin: "", aciklama: "x", ...o });
const taslak = (paragraflar: string[]): Pick<Taslak, "id" | "paragraflar"> => ({ id: "b1", paragraflar: paragraflar.map((metin, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin })) });

beforeEach(() => dogrulanacakTemizle());

describe("dogrulanacak: the findings of the program's checker, kept beside the draft", () => {
  it("links each finding to the draft paragraph that holds the flagged words, whatever the paragraph count of the checker", () => {
    const t = taslak(["Başlık", "Birinci satır.\nYargıtay 9. HD E. 2021/4567 K. 2022/890 kararı.", "Son paragraf."]);
    const k = dogrulanacakKur(t, { kontrolNotlari: ["Tarihi kontrol edin"], bulgular: [bulgu({ paragraf: 3, seviye: "hata", tur: "atif", metin: "E. 2021/4567 K. 2022/890" })] }, "Birinci satır.\nYargıtay 9. HD E. 2021/4567 K. 2022/890 kararı.");
    expect(k.bulgular[0]?.paragrafId).toBe("p2");
    expect(dogrulanacakOku("b1")?.notlar).toEqual(["Tarihi kontrol edin"]);
  });

  it("a finding whose words are no longer in its paragraph is gone from the live list, a finding without a paragraph stays", () => {
    const t = taslak(["Karar E. 2021/4567 K. 2022/890 dır."]);
    dogrulanacakKur(t, { kontrolNotlari: [], bulgular: [bulgu({ paragraf: 1, seviye: "hata", tur: "atif", metin: "E. 2021/4567 K. 2022/890" }), bulgu({ paragraf: 0, seviye: "uyari", tur: "sifat_ters", metin: "VEKİLİ" })] }, "Karar E. 2021/4567 K. 2022/890 dır.");
    expect(canliBulgular(t, dogrulanacakOku("b1")).map((b) => b.tur)).toEqual(["atif", "sifat_ters"]);
    const duzeltilmis = taslak(["Karar düzeltildi."]);
    expect(canliBulgular(duzeltilmis, dogrulanacakOku("b1")).map((b) => b.tur)).toEqual(["sifat_ters"]);
  });

  it("nothing found and no note stores nothing", () => {
    dogrulanacakKur(taslak(["a"]), { kontrolNotlari: [], bulgular: [] }, "a");
    expect(dogrulanacakOku("b1")).toBeUndefined();
  });
});
