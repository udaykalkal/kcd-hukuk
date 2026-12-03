import { describe, expect, it } from "vitest";

describe("UYAP evrakı süre kuralı (2.22 büro)", () => {
  it("R-41: a bilirkişi report from a ceza court is not given the HMK m. 281 rule", async () => {
    const { kuralSec } = await import("./sorguOneri");
    expect(kuralSec("bilirkisi", "İstanbul 3. Ağır Ceza Mahkemesi")).not.toBe("hmk_bilirkisi");
    expect(kuralSec("bilirkisi", "İstanbul 3. Ağır Ceza Mahkemesi")).toBeNull();
  });

  it("R-41: tensip and cevap are checked for the court type the same way; a civil court keeps the HMK rules", async () => {
    const { kuralSec } = await import("./sorguOneri");
    expect(kuralSec("tensip", "İstanbul 2. Asliye Ceza Mahkemesi")).toBeNull();
    expect(kuralSec("cevap", "İstanbul 4. Vergi Mahkemesi")).toBeNull();
    expect(kuralSec("tensip", "İstanbul 5. Asliye Hukuk Mahkemesi")).toBe("hmk_cevap");
    expect(kuralSec("cevap", "")).toBe("hmk_replik");
    expect(kuralSec("bilirkisi", "Ankara 3. Asliye Ticaret Mahkemesi")).toBe("hmk_bilirkisi");
  });

  it("R-16: a paper with no bytes has the Drive box off, with the reason; with bytes it stays ticked", async () => {
    const { oneriler, varsayilanSecim } = await import("./sorguOneri");
    const g = { tur: "bilirkisi" as const, mahkeme: "x Asliye Hukuk", tarih: "2026-12-01", durusmaTarihi: "", durusmaSaati: "", dosya: { drive: "klasor9", sorumlu: "AY" } as never, durusmalar: [], bugun: "2026-12-03" };
    const var_ = oneriler(g);
    const yok = oneriler({ ...g, baytVar: false });
    expect(var_.belge.mumkun).toBe(true);
    expect(yok.belge.mumkun).toBe(false);
    expect(yok.belge.neden).toContain("25 MB");
    expect(varsayilanSecim(yok).belge).toBe(false);
  });
});
