import { describe, expect, it } from "vitest";
import { dosyaUyumu, uyumaGoreSirala } from "./dosyaOnerisi";

const ACIKLAMA = "Konya 3. İcra Müdürlüğü 2026/10435 Esas · Tebligat masrafı";

describe("2.22.2: which file a record's words name", () => {
  it("court and esas no together are 'tam'; the esas no alone is 'esas'; nothing else fits", () => {
    expect(dosyaUyumu(ACIKLAMA, { merci: "Konya 3. İcra Müdürlüğü", esas: "2026/10435" })).toBe("tam");
    expect(dosyaUyumu(ACIKLAMA, { merci: "KONYA 3. İCRA MÜDÜRLÜĞÜ", esas: "2026-10435 E." })).toBe("tam");
    expect(dosyaUyumu(ACIKLAMA, { merci: "Ankara 2. İcra Müdürlüğü", esas: "2026/10435" })).toBe("esas");
    expect(dosyaUyumu(ACIKLAMA, { merci: "Konya 3. İcra Müdürlüğü", esas: "2026/1" })).toBe("yok");
    expect(dosyaUyumu("Harç", { merci: "Konya 3. İcra Müdürlüğü", esas: "" })).toBe("yok");
  });

  it("the files that fit come first, the rest keep the office's order", () => {
    const d = [{ k: "D-1", merci: "X", esas: "2020/1" }, { k: "D-2", merci: "Ankara 2. İcra Müdürlüğü", esas: "2026/10435" }, { k: "D-3", merci: "Konya 3. İcra Müdürlüğü", esas: "2026/10435" }, { k: "D-4", merci: "Y", esas: "" }];
    expect(uyumaGoreSirala(ACIKLAMA, d).map((x) => `${x.dosya.k}:${x.uyum}`)).toEqual(["D-3:tam", "D-2:esas", "D-1:yok", "D-4:yok"]);
  });
});
