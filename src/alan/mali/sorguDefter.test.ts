import { describe, expect, it } from "vitest";
import type { Kurus } from "../../cekirdek/para";
import type { DefterSatiri } from "../masraf/defter";
import { defteriSuz } from "./sorguDefter";
import type { MaliGirdi, MaliSecenek, MasrafGirdi } from "./tip";

/** 17-K-04: the "Masraf defteri" list must follow the period and the büro / sorumlu filters the cards of the same screen follow. */
const ms = (o: Partial<MasrafGirdi>): MasrafGirdi => ({ kayitNo: "X-0001", tarih: "2026-03-12", muvekkilNo: "M-0001", muvekkil: "", dosyaNo: "", nevi: "Harç", kategori: "Harç", aciklama: "", gelir: null, gider: 10000, durum: "", tahsil: "", sorumlu: "", ...o });
const g: MaliGirdi = {
  muvekkiller: [
    { no: "M-0001", ad: "Alfa Ltd", buro: ["İstanbul"], sorumlu: "AY" },
    { no: "M-0002", ad: "Beta AŞ", buro: ["Ankara"], sorumlu: "MK" },
  ],
  dosyalar: [],
  tahsilatlar: [],
  anlasmalar: [],
  taksitler: [],
  masraflar: [
    ms({ kayitNo: "X-1" }),
    ms({ kayitNo: "X-2", gider: null, gelir: 50000, nevi: "Avans", tarih: "2026-03-01" }),
    ms({ kayitNo: "X-3", muvekkilNo: "M-0002" }),
    ms({ kayitNo: "X-4", muvekkilNo: "", tarih: "" }),
    ms({ kayitNo: "X-5", durum: "Silindi" }),
    ms({ kayitNo: "X-6", tarih: "2025-03-09" }),
    ms({ kayitNo: "X-7", tarih: "2026-11-03" }),
  ],
};
const defter: DefterSatiri[] = g.masraflar.map((m) => ({ kayitNo: m.kayitNo, tarih: m.tarih, muvekkilNo: m.muvekkilNo, muvekkil: "", dosyaNo: "", nevi: m.nevi, aciklama: "", gelir: m.gelir as Kurus | null, gider: m.gider as Kurus | null, durum: m.durum, silindi: m.durum === "Silindi" }));
const S: MaliSecenek = { simdi: "2026-11-25" };
const no = (l: readonly DefterSatiri[]): string[] => l.map((x) => x.kayitNo);

describe("defteriSuz", () => {
  it("Tümü and no filter: every row stays, the removed and the undated ones too", () => {
    expect(no(defteriSuz(defter, g, S))).toEqual(["X-1", "X-2", "X-3", "X-4", "X-5", "X-6", "X-7"]);
  });
  it("a period keeps its own rows, the removed ones inside it included (listed, not counted), and drops the undated row", () => {
    expect(no(defteriSuz(defter, g, { ...S, bas: "2026-03-01", bit: "2026-03-31" }))).toEqual(["X-1", "X-2", "X-3", "X-5"]);
  });
  it("the büro filter keeps the rows of that büro's clients and drops rows with no client", () => {
    expect(no(defteriSuz(defter, g, { ...S, buro: ["Ankara"] }))).toEqual(["X-3"]);
    expect(no(defteriSuz(defter, g, { ...S, buro: ["İstanbul"] }))).toEqual(["X-1", "X-2", "X-5", "X-6", "X-7"]);
  });
  it("period, büro and sorumlu together", () => {
    expect(no(defteriSuz(defter, g, { ...S, bas: "2026-03-01", bit: "2026-03-31", buro: ["İstanbul"], sorumlu: ["AY"] }))).toEqual(["X-1", "X-2", "X-5"]);
  });
  it("a ledger row the filtered query does not know (not in the list the figures are built from) is left out when a filter is set", () => {
    const yabanci: DefterSatiri = { ...(defter[0] as DefterSatiri), kayitNo: "X-99" };
    expect(no(defteriSuz([...defter, yabanci], g, { ...S, buro: ["İstanbul"] }))).not.toContain("X-99");
    expect(no(defteriSuz([...defter, yabanci], g, S))).toContain("X-99");
  });
});
