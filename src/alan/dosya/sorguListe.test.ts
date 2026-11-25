import { describe, expect, it } from "vitest";
import { BOS_SUZGEC, basHarf, durumTonu, eslesir, sayim, secenekSayimi, sirala, sonrakiBilgi, sorumluKisaYap, suz, type Satir } from "./sorguListe";

const BUGUN = "2026-11-24";
const S: Satir[] = [
  { kayit: "D-0001", muvekkil: "Örnek Tekstil A.Ş.", karsi: "M. Yılmaz", merci: "İstanbul 13. İş Mahkemesi", esas: "2026/93", durum: "Derdest", sorumlu: "Ayşe Örnek", sonraki: "25.11.2026 10:30", sureli: "", buro: "KCD", konu: "İşçilik alacağı" },
  { kayit: "D-0002", muvekkil: "Ayşe Yıldız", karsi: "K. Yıldız", merci: "Bakırköy 13. Aile Mahkemesi", esas: "2024/88", durum: "Derdest", sorumlu: "Selim Kaya", sonraki: "27.11.2026", sureli: "Cevap süresi", buro: "KCD", konu: "Boşanma" },
  { kayit: "D-0003", muvekkil: "Gamma Lojistik Ltd.", karsi: "Beta İnşaat", merci: "İstanbul 8. Asliye Ticaret", esas: "2024/117", durum: "Karara çıktı", sorumlu: "Ayşe Örnek", sonraki: "", sureli: "", buro: "AYH", konu: "Alacak" },
  { kayit: "D-0004", muvekkil: "Ali Demir", karsi: "S. Demir", merci: "Bakırköy 21. İş Mahkemesi", esas: "2025/270", durum: "İstinaf", sorumlu: "Selim Kaya", sonraki: "12.12.2026", sureli: "", buro: "KCD", konu: "İşe iade" },
  { kayit: "D-0005", muvekkil: "Zeynep Ak", karsi: "", merci: "İstanbul 7. Sulh Hukuk", esas: "2023/412", durum: "Kapandı", sorumlu: "Ayşe Örnek", sonraki: "10.11.2026", sureli: "", buro: "KCD", konu: "Kira tespiti" },
];
const nolar = (l: Satir[]) => l.map((s) => s.kayit);

describe("the tones of a status", () => {
  it("open, on appeal, decided, closed each have their own", () => {
    expect(durumTonu("Derdest")).toBe("gok");
    expect(durumTonu("İstinaf")).toBe("kum");
    expect(durumTonu("Yargıtay")).toBe("kum");
    expect(durumTonu("Karara çıktı")).toBe("yaprak");
    expect(durumTonu("Kapandı")).toBe("tas");
    expect(durumTonu("")).toBe("tas");
    expect(durumTonu(undefined)).toBe("tas");
  });
});

describe("the next hearing against today", () => {
  it("says today and tomorrow in words, and how many days otherwise", () => {
    expect(sonrakiBilgi("24.11.2026 09:15", BUGUN)).toMatchObject({ ton: "acil", ana: "Bugün 09:15", gun: 0 });
    expect(sonrakiBilgi("25.11.2026 10:30", BUGUN)).toMatchObject({ ton: "acil", ana: "Yarın 10:30", gun: 1 });
    expect(sonrakiBilgi("27.11.2026", BUGUN)).toMatchObject({ ton: "yakin", ana: "27.11.2026", alt: "3 gün", iso: "2026-11-27" });
    expect(sonrakiBilgi("12.12.2026", BUGUN)).toMatchObject({ ton: "normal", alt: "18 gün" });
    expect(sonrakiBilgi("10.11.2026", BUGUN)).toMatchObject({ ton: "gecmis", alt: "14 gün önce" });
  });

  it("with the time of day, an hour that has passed by an hour waits for its result instead of reading 'Bugün'", () => {
    expect(sonrakiBilgi("24.11.2026 10:35", "2026-11-24T15:00")).toMatchObject({ ton: "bekliyor", ana: "Sonuç bekleniyor · bugün 10:35", gun: 0 });
    expect(sonrakiBilgi("24.11.2026 16:00", "2026-11-24T15:00")).toMatchObject({ ton: "acil", ana: "Bugün 16:00" });
    expect(sonrakiBilgi("24.11.2026 10:35", "2026-11-24")).toMatchObject({ ton: "acil", ana: "Bugün 10:35" });
    expect(sonrakiBilgi("25.11.2026 10:35", "2026-11-24T15:00")).toMatchObject({ ton: "acil", ana: "Yarın 10:35" });
  });

  it("an empty cell is 'none'; words that are not a date are shown as they are", () => {
    expect(sonrakiBilgi("", BUGUN)).toMatchObject({ ton: "yok", gun: null });
    expect(sonrakiBilgi("Karar bekleniyor", BUGUN)).toMatchObject({ ton: "normal", ana: "Karar bekleniyor", gun: null });
    expect(sonrakiBilgi("31.02.2026", BUGUN).gun).toBeNull();
  });
});

describe("search, filters and order", () => {
  it("one box finds a case by number, client, other side, court, esas or subject, without minding Turkish letters", () => {
    expect(nolar(S.filter((s) => eslesir(s, "d-0003")))).toEqual(["D-0003"]);
    expect(nolar(S.filter((s) => eslesir(s, "ornek")))).toEqual(["D-0001"]);
    expect(nolar(S.filter((s) => eslesir(s, "yilmaz")))).toEqual(["D-0001"]);
    expect(nolar(S.filter((s) => eslesir(s, "aile")))).toEqual(["D-0002"]);
    expect(nolar(S.filter((s) => eslesir(s, "2025/270")))).toEqual(["D-0004"]);
    expect(nolar(S.filter((s) => eslesir(s, "kira")))).toEqual(["D-0005"]);
    expect(eslesir({ ad: "Ali Demir", kayit: "M-0120" }, "m-0120")).toBe(true);
  });

  it("filters by status, lawyer and office together; empty lists mean everything", () => {
    expect(nolar(suz(S, BOS_SUZGEC, BUGUN, ""))).toHaveLength(5);
    expect(nolar(suz(S, { ...BOS_SUZGEC, durumlar: ["Derdest", "İstinaf"] }, BUGUN, ""))).toEqual(["D-0001", "D-0002", "D-0004"]);
    expect(nolar(suz(S, { ...BOS_SUZGEC, durumlar: ["Derdest"], sorumlular: ["Selim Kaya"] }, BUGUN, ""))).toEqual(["D-0002"]);
    expect(nolar(suz(S, { ...BOS_SUZGEC, burolar: ["AYH"] }, BUGUN, ""))).toEqual(["D-0003"]);
  });

  it("the saved views: mine, hearing this week, with a running deadline", () => {
    expect(nolar(suz(S, { ...BOS_SUZGEC, gorunum: "benim" }, BUGUN, "ayşe örnek"))).toEqual(["D-0001", "D-0003", "D-0005"]);
    expect(nolar(suz(S, { ...BOS_SUZGEC, gorunum: "benim" }, BUGUN, ""))).toEqual([]);
    expect(nolar(suz(S, { ...BOS_SUZGEC, gorunum: "hafta" }, BUGUN, ""))).toEqual(["D-0001", "D-0002"]);
    expect(nolar(suz(S, { ...BOS_SUZGEC, gorunum: "sureli" }, BUGUN, ""))).toEqual(["D-0002"]);
  });

  it("by next hearing: the soonest first, then cases without a date, then dates already past", () => {
    expect(nolar(sirala(S, "sonraki", BUGUN))).toEqual(["D-0001", "D-0002", "D-0004", "D-0003", "D-0005"]);
    expect(nolar(sirala(S, "muvekkil", BUGUN))[0]).toBe("D-0004");
    expect(nolar(sirala([...S].reverse(), "kayit", BUGUN))).toEqual(["D-0001", "D-0002", "D-0003", "D-0004", "D-0005"]);
  });

  it("counts the values for the filter boxes, most first", () => {
    expect(sayim(S, "durum")).toEqual([{ deger: "Derdest", adet: 2 }, { deger: "İstinaf", adet: 1 }, { deger: "Kapandı", adet: 1 }, { deger: "Karara çıktı", adet: 1 }]);
    expect(sayim(S, "karsi")).toHaveLength(4);
  });

  it("initials for the lawyer's badge", () => {
    expect(basHarf("Asena Doğan Kalkal")).toBe("AD");
    expect(basHarf("şelen kolan")).toBe("ŞK");
    expect(basHarf("Ayşe")).toBe("AY");
    expect(basHarf("")).toBe("");
  });
});

describe("the counts beside the filter choices", () => {
  const sayilar = (l: { deger: string; adet: number }[]) => Object.fromEntries(l.map((x) => [x.deger, x.adet]));

  it("follow the search, the view and the other groups, ignore their own group, and keep a choice at 0", () => {
    const f = { ...BOS_SUZGEC, durumlar: ["Derdest"], sorumlular: ["Selim Kaya"] };
    expect(sayilar(secenekSayimi(S, f, "durum", BUGUN, ""))).toEqual({ Derdest: 1, "Karara çıktı": 0, İstinaf: 1, Kapandı: 0 });
    expect(sayilar(secenekSayimi(S, f, "sorumlu", BUGUN, ""))).toEqual({ "Ayşe Örnek": 1, "Selim Kaya": 1 });
    expect(sayilar(secenekSayimi(S, { ...BOS_SUZGEC, sorgu: "bakırköy" }, "durum", BUGUN, ""))).toEqual({ Derdest: 1, "Karara çıktı": 0, İstinaf: 1, Kapandı: 0 });
  });
});

describe("one line per lawyer", () => {
  const ekip = [{ kisa: "AD", ad: "Asena Doğan Kalkal" }, { kisa: "SK", ad: "Selim Kaya" }];
  it("writes every spelling the team list can place as the short name and leaves the rest as it is", () => {
    const satirlar: Satir[] = [{ sorumlu: "Asena Doğan Kalkal" }, { sorumlu: "AD" }, { sorumlu: "selim kaya" }, { sorumlu: "Bilinmez Kişi" }, { kayit: "x" }];
    expect(sorumluKisaYap(satirlar, ekip).map((s) => s.sorumlu)).toEqual(["AD", "AD", "SK", "Bilinmez Kişi", undefined]);
  });
});
