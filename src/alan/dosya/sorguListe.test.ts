import { describe, expect, it } from "vitest";
import { BOS_SUZGEC, basHarf, durumTonu, eslesir, mahkemeKisa, satirlariHazirla, sayim, secenekSayimi, sirala, siradakiOge, sorumluKisaYap, sonrakiBilgi, suz, bakiyeMetni, muvekkilAdi, muvekkilAltMetni, tuzelMi, type Satir } from "./sorguListe";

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
    const H = satirlariHazirla(S, []);
    expect(sayilar(secenekSayimi(H, f, "durum", BUGUN, ""))).toEqual({ Derdest: 1, "Karara çıktı": 0, İstinaf: 1, Kapandı: 0 });
    expect(sayilar(secenekSayimi(H, f, "sorumlu", BUGUN, ""))).toEqual({ "Ayşe Örnek": 1, "Selim Kaya": 1 });
    expect(sayilar(secenekSayimi(H, { ...BOS_SUZGEC, sorgu: "bakırköy" }, "durum", BUGUN, ""))).toEqual({ Derdest: 1, "Karara çıktı": 0, İstinaf: 1, Kapandı: 0 });
  });
});

describe("one line per lawyer", () => {
  const ekip = [{ kisa: "AD", ad: "Asena Doğan Kalkal" }, { kisa: "MÖ", ad: "Mehmet Özkan" }, { kisa: "SK", ad: "Selim Kaya" }];
  it("every spelling the person directory can place becomes the short name; capitals and initials are not separate people", () => {
    const satirlar: Satir[] = [{ sorumlu: "Asena Doğan Kalkal" }, { sorumlu: "AD" }, { sorumlu: "SELİM KAYA" }, { sorumlu: "MEHMET ÖZKAN" }, { sorumlu: "M.Ö." }, { sorumlu: "Bilinmez Kişi" }, { kayit: "x" }];
    const h = satirlariHazirla(satirlar, ekip);
    expect(h.map((s) => s.sorumluGrup)).toEqual(["AD", "AD", "SK", "MÖ", "MÖ", "Diğer", undefined]);
    expect(h.map((s) => s.sorumlu)).toEqual(["AD", "AD", "SK", "MÖ", "MÖ", "Bilinmez Kişi", undefined]);
  });
  it("the Müvekkil page's call gives the same short names", () => {
    expect(sorumluKisaYap([{ sorumlu: "Asena Doğan Kalkal" }, { sorumlu: "Bilinmez Kişi" }], ekip).map((s) => s.sorumlu)).toEqual(["AD", "Bilinmez Kişi"]);
  });
  it("with no team list the values stay as they are", () => {
    expect(satirlariHazirla([{ sorumlu: "Bilinmez Kişi" }], [])[0]?.sorumluGrup).toBe("Bilinmez Kişi");
  });
});

describe("the next thing on a row", () => {
  const Z = "2026-11-24T15:00";
  it("a hearing reads kind, day, month and hour in the kind's tone", () => {
    expect(siradakiOge({ sonraki: "30.11.2026 11:00" }, "Duruşma", Z)).toMatchObject({ ana: "Duruşma 30 Kas 11:00", ton: "deniz", gun: 6, bekliyor: false });
  });
  it("a hearing whose hour has passed, or an earlier day, is 'Sonuç bekleniyor'", () => {
    expect(siradakiOge({ sonraki: "24.11.2026 10:35" }, "Duruşma", Z)).toMatchObject({ ana: "Sonuç bekleniyor", alt: "bugün 10:35", ton: "kum", bekliyor: true });
    expect(siradakiOge({ sonraki: "10.11.2026 09:00" }, "Duruşma", Z)).toMatchObject({ ana: "Sonuç bekleniyor", alt: "10 Kas", bekliyor: true });
  });
  it("a süre with a date reads 'Süre 9 Ara' and wins when it is nearer than the hearing", () => {
    expect(siradakiOge({ sureli: "09.12.2026 istinaf süresi" }, "Duruşma", Z)).toMatchObject({ ana: "Süre 9 Ara", ton: "kiremit", gun: 15 });
    expect(siradakiOge({ sonraki: "30.11.2026 11:00", sureli: "27.11.2026" }, "Duruşma", Z).ana).toBe("Süre 27 Kas");
    expect(siradakiOge({ sonraki: "30.11.2026 11:00", sureli: "09.12.2026" }, "Duruşma", Z).ana).toBe("Duruşma 30 Kas 11:00");
  });
  it("a süre without a date still shows, a row with nothing shows nothing", () => {
    expect(siradakiOge({ sureli: "Cevap süresi" }, "Duruşma", Z)).toMatchObject({ ana: "Süre · Cevap süresi", gun: null });
    expect(siradakiOge({}, "Duruşma", Z)).toMatchObject({ ana: "", gun: null });
  });
});

describe("filters of court, kind, stage and next date", () => {
  const Z = "2026-11-24T15:00";
  const R: Satir[] = [
    { kayit: "D-1", merci: "İSTANBUL 23. İŞ MAHKEMESİ", davaTuru: "İşçilik", asama: "Tahkikat", sonraki: "30.11.2026 11:00" },
    { kayit: "D-2", merci: "Ankara 3. Asliye Hukuk", davaTuru: "Alacak", asama: "Karar", sonraki: "28.12.2026" },
    { kayit: "D-3", merci: "İstanbul 23. İş Mahkemesi", davaTuru: "İşçilik", asama: "Tahkikat", sonraki: "" },
  ];
  const h = satirlariHazirla(R, []);
  const n = (f: Partial<typeof BOS_SUZGEC>) => suz(h, { ...BOS_SUZGEC, ...f }, Z, "").map((s) => s.kayit);
  it("court names are the shown form, so two spellings are one court", () => {
    expect(n({ mahkemeler: ["İstanbul 23. İş Mahkemesi"] })).toEqual(["D-1", "D-3"]);
  });
  it("kind and stage", () => {
    expect(n({ turler: ["Alacak"] })).toEqual(["D-2"]);
    expect(n({ asamalar: ["Tahkikat"] })).toEqual(["D-1", "D-3"]);
  });
  it("next date: none, this week, this month", () => {
    expect(n({ sonrakiler: ["Yok"] })).toEqual(["D-3"]);
    expect(n({ sonrakiler: ["Bu hafta"] })).toEqual(["D-1"]);
    expect(n({ sonrakiler: ["Bu ay"] })).toEqual(["D-1"]);
    expect(n({ sonrakiler: ["Bu hafta", "Yok"] })).toEqual(["D-1", "D-3"]);
  });
  it("the counts of the court choices follow the other groups", () => {
    expect(secenekSayimi(h, { ...BOS_SUZGEC, asamalar: ["Karar"] }, "mahkeme", Z, "")).toEqual([{ deger: "İstanbul 23. İş Mahkemesi", adet: 0 }, { deger: "Ankara 3. Asliye Hukuk", adet: 1 }]);
  });
});

describe("words of a row", () => {
  it("the court without 'Mahkemesi'", () => {
    expect(mahkemeKisa("İSTANBUL 23. İŞ MAHKEMESİ")).toBe("İstanbul 23. İş");
    expect(mahkemeKisa("Ankara 3. Asliye Hukuk Mahkemesi")).toBe("Ankara 3. Asliye Hukuk");
    expect(mahkemeKisa("İstanbul Anadolu Cumhuriyet Başsavcılığı")).toBe("İstanbul Anadolu Cumhuriyet Başsavcılığı");
  });
});

describe("the lines of a client row", () => {
  it("running dosyalar, the next day and the balance in words; what is not known is left out", () => {
    expect(muvekkilAdi({ ad: "ÜMİT GÜMÜŞ" })).toBe("Ümit Gümüş");
    expect(muvekkilAltMetni({ suren: "5", sonraki: "03.12.2026", bakiye: "-124000" }, "2026-11-24T10:00")).toBe("5 süren dosya · sıradaki 3 Ara · borcu 1.240 TL");
    expect(muvekkilAltMetni({ suren: "1", bakiye: "50050" }, "2026-11-24")).toBe("1 süren dosya · bakiye 500,50 TL");
    expect(muvekkilAltMetni({ suren: "0" }, "2026-11-24")).toBe("süren dosya yok");
    expect(muvekkilAltMetni({}, "2026-11-24")).toBe("");
  });
  it("money without ,00 and a company is told from a person", () => {
    expect(bakiyeMetni(0)).toBe("bakiye 0 TL");
    expect(bakiyeMetni(-124000)).toBe("borcu 1.240 TL");
    expect(tuzelMi("Tüzel kişi")).toBe(true);
    expect(tuzelMi("Gerçek kişi")).toBe(false);
    expect(tuzelMi(undefined)).toBe(false);
  });
  it("sorting by name is Turkish: ÜMİT GÜMÜŞ comes under Ü, after the U names", () => {
    const ad = (l: Satir[]) => l.map((s) => s.ad);
    expect(ad(sirala([{ ad: "ÜMİT GÜMÜŞ" }, { ad: "Gamze Ak" }, { ad: "Umut Can" }, { ad: "Zeynep Ak" }, { ad: "Ömer Kaya" }, { ad: "Orhan Ak" }], "muvekkil", "2026-11-24"))).toEqual(["Gamze Ak", "Orhan Ak", "Ömer Kaya", "Umut Can", "ÜMİT GÜMÜŞ", "Zeynep Ak"]);
  });
});

describe("sirala by client name", () => {
  it("goes by the displayed name: a numbered, upper-case sheet name does not jump ahead of Abdi", () => {
    const r = (kayit: string, ad: string): Satir => ({ kayit, ad });
    const sirali = sirala([r("M-1", "1- MEHMET KADI 2- ERKAN KADI"), r("M-2", "ABDİ İBRAHİM"), r("M-3", "Çiçek Ltd."), r("M-4", "SERHAT ATEŞCİDİR"), r("M-5", "Ayşe Yıldız")], "muvekkil", "2026-11-25");
    expect(sirali.map((x) => x.kayit)).toEqual(["M-2", "M-5", "M-3", "M-1", "M-4"]);
  });
});

describe("files with no status or no responsible lawyer can be filtered (found on live: 72 such files)", () => {
  const R: Satir[] = [{ kayit: "D-1", durum: "Derdest", sorumlu: "AY", sorumluGrup: "AY" }, { kayit: "D-2", durum: "", sorumlu: "" }, { kayit: "D-3" }];
  it("offers the blank as a choice with its count, only when there is one", () => {
    expect(secenekSayimi(R, BOS_SUZGEC, "durum", "2026-11-28", "")).toEqual([{ deger: "Derdest", adet: 1 }, { deger: "Durumu yok", adet: 2 }]);
    expect(secenekSayimi(R, BOS_SUZGEC, "sorumlu", "2026-11-28", "")).toEqual([{ deger: "AY", adet: 1 }, { deger: "Atanmamış", adet: 2 }]);
    expect(secenekSayimi(R.slice(0, 1), BOS_SUZGEC, "durum", "2026-11-28", "")).toEqual([{ deger: "Derdest", adet: 1 }]);
  });
  it("choosing it lists exactly those files, alone or beside a value", () => {
    const sec = (f: Partial<typeof BOS_SUZGEC>) => suz(R, { ...BOS_SUZGEC, ...f }, "2026-11-28", "").map((r) => r.kayit);
    expect(sec({ durumlar: ["Durumu yok"] })).toEqual(["D-2", "D-3"]);
    expect(sec({ sorumlular: ["Atanmamış"] })).toEqual(["D-2", "D-3"]);
    expect(sec({ durumlar: ["Durumu yok", "Derdest"] })).toEqual(["D-1", "D-2", "D-3"]);
  });
});
