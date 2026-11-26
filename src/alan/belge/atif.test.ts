import { describe, expect, it } from "vitest";
import { atifListeMetni, atifMetni, kaynakcayaEkle, KAYNAKCA_BASLIGI } from "./atif";
import type { Paragraf } from "./kagit";

describe("citation of a decision", () => {
  it("Yargıtay: short chamber name, date, esas and karar", () => {
    expect(atifMetni({ mahkeme: "Yargıtay 9. Hukuk Dairesi", esas: "2023/1234", karar: "2024/567", tarih: "2024-03-12" })).toBe("(Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567)");
    expect(atifMetni({ mahkeme: "Yargıtay Hukuk Genel Kurulu", esas: "2020/1", karar: "2021/2", tarih: "2021-01-05" })).toBe("(Yargıtay HGK, 05.01.2021, E. 2020/1, K. 2021/2)");
    expect(atifMetni({ mahkeme: "3. Hukuk Dairesi", kaynak: "Yargıtay", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12" })).toBe("(Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5)");
  });

  it("Danıştay keeps its chamber as written", () => {
    expect(atifMetni({ mahkeme: "Danıştay 4. Daire", esas: "2022/10", karar: "2023/20", tarih: "2023-06-01" })).toBe("(Danıştay 4. Daire, 01.06.2023, E. 2022/10, K. 2023/20)");
  });

  it("BAM and BİM are short", () => {
    expect(atifMetni({ mahkeme: "İstanbul Bölge Adliye Mahkemesi 12. Hukuk Dairesi", esas: "2022/5", karar: "2023/6", tarih: "2023-02-02" })).toBe("(İstanbul BAM 12. HD, 02.02.2023, E. 2022/5, K. 2023/6)");
    expect(atifMetni({ mahkeme: "Ankara Bölge İdare Mahkemesi 2. İdari Dava Dairesi", esas: "2022/5", karar: "2023/6", tarih: "2023-02-02" })).toBe("(Ankara BİM 2. İdari Dava Dairesi, 02.02.2023, E. 2022/5, K. 2023/6)");
  });

  it("AYM individual applications are written with the application number", () => {
    expect(atifMetni({ mahkeme: "Anayasa Mahkemesi", esas: "2019/12345", karar: "", tarih: "2024-03-12" })).toBe("(AYM, B. No: 2019/12345, 12.03.2024)");
    expect(atifMetni({ mahkeme: "", kaynak: "aym_bireysel", esas: "2019/12345", karar: "", tarih: "2024-03-12" })).toBe("(AYM, B. No: 2019/12345, 12.03.2024)");
  });

  it("a missing part is left out", () => {
    expect(atifMetni({ mahkeme: "Yargıtay 2. Hukuk Dairesi", esas: "", karar: "2024/9", tarih: "" })).toBe("(Yargıtay 2. HD, K. 2024/9)");
    expect(atifListeMetni({ mahkeme: "Yargıtay 2. Hukuk Dairesi", esas: "1/1", karar: "2/2", tarih: "2024-01-01" })).toBe("Yargıtay 2. HD, 01.01.2024, E. 1/1, K. 2/2");
  });
});

describe("the list at the end of the draft", () => {
  const sayac = () => {
    let n = 0;
    return () => `k${++n}`;
  };
  const govde: Paragraf = { id: "a", rol: "govde", metin: "Metin" };
  const a = { mahkeme: "Yargıtay 9. Hukuk Dairesi", esas: "2023/1234", karar: "2024/567", tarih: "2024-03-12" };
  const b = { mahkeme: "Yargıtay 3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12" };

  it("makes the heading and the first item when there is none", () => {
    const s = kaynakcayaEkle([govde], a, sayac());
    expect(s.map((p) => p.metin)).toEqual(["Metin", KAYNAKCA_BASLIGI, "Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567"]);
    expect(s[1]?.rol).toBe("bolum");
    expect(s[2]?.liste).toBe("numara");
  });

  it("adds the next one under the same heading and never twice", () => {
    const id = sayac();
    const bir = kaynakcayaEkle([govde], a, id);
    const iki = kaynakcayaEkle(bir, b, id);
    expect(iki.map((p) => p.metin)).toEqual(["Metin", KAYNAKCA_BASLIGI, "Yargıtay 9. HD, 12.03.2024, E. 2023/1234, K. 2024/567", "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5"]);
    expect(kaynakcayaEkle(iki, a, id)).toBe(iki);
  });
});

describe("a decision with missing parts", () => {
  it("is cited from what it has and never throws (null from the data file)", () => {
    const bos = { mahkeme: null, esas: null, karar: null, tarih: null, kaynak: "yargitay" } as unknown as Parameters<typeof atifMetni>[0];
    expect(() => atifMetni(bos)).not.toThrow();
    expect(atifMetni(bos)).toBe("(yargitay)");
  });
});
