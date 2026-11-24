import { describe, expect, it } from "vitest";
import type { SheetsPlug } from "../google/sheets";
import { A, baglam, kur, plan, sayac, yaz } from "./yurutucu.yardim";
import { yurut } from "./yurutucu";

describe("one write request per file (found on the live copies, 24.11.2026)", () => {
  it("cells of one row that are not neighbours go out in ONE request, not one per range", async () => {
    const f = kur();
    const s = sayac(f);
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["muvekkil", "Ada", "Ada Yeni"], ["davaDegeri", "1.000,00", "1.500,00"], ["esas", "2026/1", "2026/9"])]), sheets: s.plug, baglam });
    expect(y.durum).toBe("yazildi");
    expect(s.yazlar).toHaveLength(3);
    expect(s.istekler).toHaveLength(1);
    expect(f.hucreler(A, "DAVALAR")[1]).toEqual(["D-0001", "Ada Yeni", "Derdest", "1.500,00", "", "2026/9"]);
  });

  it("a refused request leaves the row exactly as it was: never half a row", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const plug: SheetsPlug = { ...f, yazCok: async () => ({ ok: false, kod: "baglanti_yok" }) };
    const y = await yurut({ plan: plan([yaz(A, "D-0001", ["muvekkil", "Ada", "Ada Yeni"], ["esas", "2026/1", "2026/9"])]), sheets: plug, baglam });
    expect(y).toMatchObject({ durum: "bekliyor", kod: "baglanti_yok" });
    expect(JSON.stringify(f.hucreler(A, "DAVALAR"))).toBe(once);
  });

  it("the fake applies a batch all or nothing: one bad range writes none of them", async () => {
    const f = kur();
    const once = JSON.stringify(f.hucreler(A, "DAVALAR"));
    const s = await f.yazCok(A, [{ aralik: "'DAVALAR'!B2", degerler: [["x"]] }, { aralik: "'YOK'!A1", degerler: [["y"]] }]);
    expect(s.ok).toBe(false);
    expect(JSON.stringify(f.hucreler(A, "DAVALAR"))).toBe(once);
  });
});
