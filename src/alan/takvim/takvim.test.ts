import { describe, expect, it } from "vitest";
import { rehberKur } from "../kisi/rehber";
import type { BugunVeri } from "../bugun/sorgular";
import { cakismaMetinleri, cakismalar, sehir } from "./cakisma";
import { ayEkle, ayIzgarasi, ayKaydir, haftaIzgarasi, haftaMetni, haftaNo, ayMetni } from "./izgara";
import { sonucsuzDurusmalar } from "./sonucsuz";
import { takvimOgeleri, type TakvimOgesi } from "./ogeler";

const BOS: BugunVeri = { kim: "AY", ad: "Ayşe", dosyalar: [], durusmalar: [], sureler: [], gorevler: [], muvekkiller: [], etkinlikler: [], sonGiden: {}, bildirimGerekmiyor: {}, bekleyenler: [], sorunlar: [], pasifler: [] };
const D1 = { kayitNo: "D-0123", tur: "dava", sorumlu: "AY", durum: "Derdest", muvekkilNo: "M-1", mahkeme: "", konu: "", esas: "2026/10 E.", buro: "Konya" };
const D2 = { ...D1, kayitNo: "D-0124", sorumlu: "SK", buro: "Ankara" };
const veri = (p: Partial<BugunVeri> = {}): BugunVeri => ({ ...BOS, dosyalar: [D1, D2], muvekkiller: [{ kayitNo: "M-1", ad: "Mavi Gıda", aktif: true, farkli: [] }], ...p });
const an = (iso: string) => new Date(new Date(`${iso}:00Z`).getTime() - 3 * 3_600_000);
const durusma = (no: string, tarih: string, saat: string, p: object = {}) => ({ kayitNo: no, dosya: "D-0123", tarih, saat, mahkeme: "Konya 2. Asliye Ticaret Mahkemesi", sonuclu: false, ...p });
const sure = (no: string, sonGun: string, p: object = {}) => ({ kayitNo: no, baslik: "İstinaf", dosya: "D-0123", sonGun, guvenli: "", durum: "Onaylandı", sorumlu: "AY", sureKaynagi: "", kim: "", neZaman: "", ...p });
const gorev = (no: string, son: string, p: object = {}) => ({ kayitNo: no, is: "Dilekçe", son, saat: "", dosya: "D-0123", durum: "Açık", sorumlu: "AY", tur: "", ...p });
const S = { bas: "2026-11-23", son: "2026-11-29", simdi: an("2026-11-25T12:00") };

describe("haftaIzgarasi", () => {
  it("starts on Monday whatever day of the week is given", () => {
    for (const g of ["2026-11-23", "2026-11-26", "2026-11-29"]) expect(haftaIzgarasi(g)).toEqual(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]);
  });
  it("crosses the end of a year", () => {
    expect(haftaIzgarasi("2026-12-31")[0]).toBe("2026-12-28");
    expect(haftaIzgarasi("2026-12-31")[6]).toBe("2027-01-03");
  });
});

describe("ayIzgarasi", () => {
  it("November 2026 starts on a Sunday: the first row begins with Monday 26 October", () => {
    const g = ayIzgarasi("2026-11-15");
    expect(g).toHaveLength(42);
    expect(g[0]).toEqual({ gun: "2026-10-26", buAy: false });
    expect(g[6]).toEqual({ gun: "2026-11-01", buAy: true });
    expect(g[41]).toEqual({ gun: "2026-12-06", buAy: false });
    expect(g.filter((x) => x.buAy)).toHaveLength(30);
  });
  it("a month starting on Monday has no days of the month before", () => {
    const g = ayIzgarasi("2026-06-10");
    expect(g[0]).toEqual({ gun: "2026-06-01", buAy: true });
    expect(g.filter((x) => x.buAy)).toHaveLength(30);
  });
  it("months move over a year", () => {
    expect(ayEkle("2026-12-15", 1)).toBe("2027-01-01");
    expect(ayEkle("2026-01-15", -1)).toBe("2025-12-01");
  });
  it("moving by a month keeps the day of the month, or the last day of a shorter month", () => {
    expect(ayKaydir("2026-11-25", 1)).toBe("2026-12-25");
    expect(ayKaydir("2026-01-31", 1)).toBe("2026-02-28");
    expect(ayKaydir("2026-03-31", -1)).toBe("2026-02-28");
    expect(ayKaydir("2026-12-10", 1)).toBe("2027-01-10");
  });
});

describe("range texts", () => {
  it("a week inside a month, across two months and across two years", () => {
    expect(haftaMetni("2026-11-25")).toBe("23–29 Kasım 2026");
    expect(haftaMetni("2026-11-30")).toBe("30 Kasım – 6 Aralık 2026");
    expect(haftaMetni("2026-12-30")).toBe("28 Aralık 2026 – 3 Ocak 2027");
    expect(ayMetni("2026-11-01")).toBe("Kasım 2026");
  });
});

describe("takvimOgeleri", () => {
  it("brings the four kinds with their day, hour, title and who", () => {
    const v = veri({
      durusmalar: [durusma("E-1", "2026-11-26", "14:00")],
      sureler: [sure("S-1", "2026-11-27")],
      gorevler: [gorev("G-1", "2026-11-24"), gorev("G-2", "2026-11-25", { tur: "Toplantı", is: "Müvekkille görüşme", saat: "10:00" })],
    });
    const o = takvimOgeleri(v, S);
    expect(o.map((x) => [x.tur, x.gun, x.saat])).toEqual([["gorev", "2026-11-24", undefined], ["toplanti", "2026-11-25", "10:00"], ["durusma", "2026-11-26", "14:00"], ["sure", "2026-11-27", undefined]]);
    expect(o[2]).toMatchObject({ baslik: "Konya 2. Asliye Ticaret Mahkemesi", altBaslik: "2026/10 E. · Mavi Gıda · D-0123", dosyaNo: "D-0123", kisiler: ["AY"], durum: "acik", id: "durusma:E-1" });
  });
  it("leaves out what is outside the range, cancelled süreler and the kinds not asked for", () => {
    const v = veri({ durusmalar: [durusma("E-1", "2026-11-30", "10:00"), durusma("E-2", "2026-11-23", "10:00")], sureler: [sure("S-1", "2026-11-24", { durum: "İptal edildi" })], gorevler: [gorev("G-1", "2026-11-24")] });
    expect(takvimOgeleri(v, S).map((x) => x.id)).toEqual(["durusma:E-2", "gorev:G-1"]);
    expect(takvimOgeleri(v, { ...S, turler: ["gorev"] }).map((x) => x.id)).toEqual(["gorev:G-1"]);
  });
  it("timeless items come after the timed ones of the same day", () => {
    const v = veri({ gorevler: [gorev("G-1", "2026-11-26")], durusmalar: [durusma("E-1", "2026-11-26", "")], sureler: [sure("S-1", "2026-11-26")] });
    expect(takvimOgeleri(v, S).map((x) => x.id)).toEqual(["durusma:E-1", "sure:S-1", "gorev:G-1"]);
    expect(takvimOgeleri(v, S)[0]?.saat).toBeUndefined();
  });
  it("states: a hearing without a result that has passed, a süre or görev overdue, a finished one", () => {
    const v = veri({
      durusmalar: [durusma("E-1", "2026-11-24", "10:00"), durusma("E-2", "2026-11-24", "10:00", { sonuclu: true }), durusma("E-3", "2026-11-25", "11:00"), durusma("E-4", "2026-11-25", "13:00")],
      sureler: [sure("S-1", "2026-11-24"), sure("S-2", "2026-11-24", { durum: "Tamamlandı" })],
      gorevler: [gorev("G-1", "2026-11-23"), gorev("G-2", "2026-11-26")],
    });
    const d = Object.fromEntries(takvimOgeleri(v, S).map((x) => [x.kayitNo, x.durum]));
    expect(d).toMatchObject({ "E-1": "gecmis_sonucsuz", "E-2": "yapildi", "E-3": "gecmis_sonucsuz", "E-4": "acik", "S-1": "gecikmis", "S-2": "yapildi", "G-1": "gecikmis", "G-2": "acik" });
  });
  it("a süre sits on its safe date, with the last day in the second line", () => {
    const o = takvimOgeleri(veri({ sureler: [sure("S-1", "2026-11-27", { guvenli: "2026-11-25" })] }), S);
    expect(o[0]).toMatchObject({ gun: "2026-11-25" });
    expect(o[0]?.altBaslik).toContain("Son gün 27.11");
  });
  it("Benim keeps mine and what nobody is in charge of; the dosya's person counts for a hearing; Katılan too", () => {
    const v = veri({
      dosyalar: [D1, D2, { ...D1, kayitNo: "D-0200", sorumlu: "" }],
      durusmalar: [durusma("E-1", "2026-11-24", "10:00"), durusma("E-2", "2026-11-24", "11:00", { dosya: "D-0124" }), durusma("E-3", "2026-11-24", "12:00", { dosya: "D-0124", katilan: "AY" }), durusma("E-4", "2026-11-24", "13:00", { dosya: "D-0200" })],
    });
    expect(takvimOgeleri(v, { ...S, kisi: "AY" }).map((x) => x.kayitNo)).toEqual(["E-1", "E-3", "E-4"]);
    expect(takvimOgeleri(v, S)).toHaveLength(4);
  });
  it("the büro filter keeps the dosyas of that büro", () => {
    const v = veri({ durusmalar: [durusma("E-1", "2026-11-24", "10:00"), durusma("E-2", "2026-11-24", "11:00", { dosya: "D-0124" })] });
    expect(takvimOgeleri(v, { ...S, buro: "Ankara" }).map((x) => x.kayitNo)).toEqual(["E-2"]);
  });
});

const oge = (id: string, p: Partial<Omit<TakvimOgesi, "saat">> & { saat?: string | undefined }): TakvimOgesi => ({ id, tur: "durusma", kayitNo: id, gun: "2026-11-26", saat: "10:00", sureDk: 60, baslik: id, altBaslik: "", dosyaNo: "", buro: "", yer: "Konya 2. Asliye Hukuk", kisiler: ["AY"], durum: "acik", ...p } as TakvimOgesi);

describe("cakismalar", () => {
  it("two hearings of one person that overlap", () => {
    const c = cakismalar([oge("a", {}), oge("b", { saat: "10:30" })]);
    expect(c).toEqual([{ tur: "ayni_saat", gun: "2026-11-26", a: "a", b: "b", kisiler: ["AY"] }]);
  });
  it("back to back is not an overlap; the hour after is free", () => {
    expect(cakismalar([oge("a", {}), oge("b", { saat: "11:00" })])).toEqual([]);
  });
  it("a toplantı is 60 minutes and clashes with a hearing", () => {
    const c = cakismalar([oge("a", {}), oge("t", { tur: "toplanti", saat: "10:59", yer: "" })]);
    expect(c.map((x) => x.tur)).toEqual(["ayni_saat"]);
  });
  it("two people with their own items do not clash; one in common does", () => {
    expect(cakismalar([oge("a", {}), oge("b", { kisiler: ["SK"] })])).toEqual([]);
    expect(cakismalar([oge("a", { kisiler: ["AY", "SK"] }), oge("b", { kisiler: ["sk"] })])[0]?.kisiler).toEqual(["SK"]);
  });
  it("timeless items, süreler and görevler never clash", () => {
    expect(cakismalar([oge("a", { saat: undefined }), oge("b", { saat: undefined })])).toEqual([]);
    expect(cakismalar([oge("a", {}), oge("s", { tur: "sure", saat: undefined, sureDk: 0 }), oge("g", { tur: "gorev", sureDk: 0 })])).toEqual([]);
  });
  it("a süre whose last day is a Saturday is not a clash with a hearing that day", () => {
    expect(cakismalar([oge("a", { gun: "2026-11-28" }), oge("s", { gun: "2026-11-28", tur: "sure", saat: undefined, sureDk: 0 })])).toEqual([]);
  });
  it("two cities less than three hours apart on one day clash; three hours or the same city do not", () => {
    const ank = { yer: "Ankara 5. İş Mahkemesi" };
    expect(cakismalar([oge("a", {}), oge("b", { saat: "12:30", ...ank })]).map((x) => x.tur)).toEqual(["uzak_sehir"]);
    expect(cakismalar([oge("a", {}), oge("b", { saat: "13:00", ...ank })])).toEqual([]);
    expect(cakismalar([oge("a", {}), oge("b", { saat: "12:30", yer: "Konya 4. İş Mahkemesi" })])).toEqual([]);
    expect(cakismalar([oge("a", {}), oge("b", { saat: "12:30", ...ank, gun: "2026-11-27" })])).toEqual([]);
  });
  it("a court name with no city word is not judged", () => {
    expect(sehir("2. Asliye Ticaret Mahkemesi")).toBe("");
    expect(cakismalar([oge("a", { yer: "2. Asliye" }), oge("b", { saat: "12:30", yer: "Ankara 5. İş" })])).toEqual([]);
  });
  it("one sentence per entry names the other", () => {
    const o = [oge("a", { baslik: "Konya 2. ATM" }), oge("b", { saat: "10:30", baslik: "Konya 1. İş" })];
    const m = cakismaMetinleri(cakismalar(o), o);
    expect(m.get("a")).toEqual(["Aynı saatte: 10:30 Konya 1. İş (AY)"]);
    expect(m.get("b")).toEqual(["Aynı saatte: 10:00 Konya 2. ATM (AY)"]);
  });
});

describe("sonucsuzDurusmalar", () => {
  const v = veri({
    durusmalar: [
      durusma("E-1", "2026-11-20", "10:00"),
      durusma("E-2", "2026-11-24", "09:00"),
      durusma("E-3", "2026-11-24", "15:00", { sonuclu: true }),
      durusma("E-4", "2026-12-20", "10:00"),
      durusma("E-5", "2024-03-12", "10:00", { mahkeme: "" , dosya: "" }),
      durusma("E-6", "2026-06-01", "10:00", { dosya: "D-0124" }),
    ],
  });
  it("lists past hearings with no result, newest first, with a title made of their fields", () => {
    const r = sonucsuzDurusmalar(v, { simdi: an("2026-11-25T12:00") });
    expect(r.yeni.map((x) => x.kayitNo)).toEqual(["E-2", "E-1", "E-6"]);
    expect(r.yeni[0]).toMatchObject({ baslik: "Konya 2. Asliye Ticaret Mahkemesi", dosyaNo: "D-0123", muvekkil: "Mavi Gıda", sorumlu: "AY", esas: "2026/10 E." });
  });
  it("hearings older than a year are counted apart; with neither court nor dosya the title is the date", () => {
    const r = sonucsuzDurusmalar(v, { simdi: an("2026-11-25T12:00") });
    expect(r.eski.map((x) => [x.kayitNo, x.baslik])).toEqual([["E-5", "Duruşma · 12.03.2024"]]);
  });
  it("Benim keeps the hearings of the person (and of nobody)", () => {
    const r = sonucsuzDurusmalar(v, { simdi: an("2026-11-25T12:00"), kisiler: ["SK"] });
    expect(r.yeni.map((x) => x.kayitNo)).toEqual(["E-6"]);
  });
});

describe("hearing time (U2)", () => {
  it("a same-day hearing is 'gecmis_sonucsuz' only 60 minutes after its start", () => {
    const v = veri({ durusmalar: [durusma("E-1", "2026-11-25", "10:35"), durusma("E-2", "2026-11-25", "11:30"), durusma("E-3", "2026-11-25", "16:00")] });
    const d = Object.fromEntries(takvimOgeleri(v, { ...S, simdi: an("2026-11-25T12:20") }).map((x) => [x.kayitNo, x.durum]));
    expect(d).toEqual({ "E-1": "gecmis_sonucsuz", "E-2": "acik", "E-3": "acik" });
  });
});

describe("haftaNo", () => {
  it("the ISO week number lawyers use with courts", () => {
    expect(haftaNo("2026-11-23")).toBe(48);
    expect(haftaNo("2026-11-29")).toBe(48);
    expect(haftaNo("2026-11-30")).toBe(49);
    expect(haftaNo("2026-01-01")).toBe(1);
  });
  it("the days around New Year belong to the week of their Thursday", () => {
    expect(haftaNo("2026-12-31")).toBe(53);
    expect(haftaNo("2027-01-01")).toBe(53);
    expect(haftaNo("2027-01-04")).toBe(1);
    expect(haftaNo("2024-12-30")).toBe(1);
  });
});

describe("takvimOgeleri: görünen yazım (U3)", () => {
  it("the title, the esas and the sub-title are in display form while the party fields keep what was typed", () => {
    const v = veri({
      dosyalar: [{ ...D1, esas: "2018/590 ESAS" }],
      muvekkiller: [{ kayitNo: "M-1", ad: "ASENA DOĞAN KALKAL", aktif: true, farkli: [] }],
      durusmalar: [durusma("E1", "2026-11-24", "10:00", { mahkeme: "İSTANBUL 23. İŞ MAHKEMESİ" })],
      sureler: [sure("S1", "2026-11-25")],
      gorevler: [gorev("G1", "2026-11-26")],
    });
    const o = takvimOgeleri(v, S);
    const d = o.find((x) => x.id === "durusma:E1");
    expect(d?.baslik).toBe("İstanbul 23. İş Mahkemesi");
    expect(d?.altBaslik).toBe("2018/590 E. · Asena Doğan Kalkal · D-0123");
    expect(d?.muvekkil).toBe("ASENA DOĞAN KALKAL");
    expect(o.find((x) => x.id === "sure:S1")?.altBaslik).toBe("Asena Doğan Kalkal · D-0123");
    expect(o.find((x) => x.id === "gorev:G1")?.altBaslik).toBe("Asena Doğan Kalkal · D-0123");
    expect(o.find((x) => x.id === "gorev:G1")?.esas).toBe("2018/590 E.");
  });
});

describe("takvimOgeleri: one person whatever the spelling", () => {
  const rehber = rehberKur([{ kisa: "AD", gelir: "Asena", ad: "Asena Doğan Kalkal", eposta: "asena@kcd.example" }, { kisa: "SK", ad: "Selim Kaya" }]);
  const yazimlar = ["AD", "Asena", "Asena Doğan Kalkal", "asena doğan kalkal", "asena@kcd.example", "ADK"];
  const v = veri({ dosyalar: [], gorevler: yazimlar.map((y, i) => gorev(`G-${i}`, "2026-11-25", { dosya: "", sorumlu: y })).concat([gorev("G-sk", "2026-11-25", { dosya: "", sorumlu: "Selim Kaya" })]) });
  it("the filter by the short name finds every spelling, and not the other lawyer", () => {
    const r = takvimOgeleri(v, { ...S, kisi: "Asena Doğan Kalkal", rehber }).map((x) => x.kayitNo);
    expect(r).toEqual(yazimlar.map((_, i) => `G-${i}`));
  });
  it("the filter itself may be written any way", () => {
    expect(takvimOgeleri(v, { ...S, kisi: "AD", rehber })).toHaveLength(6);
  });
  it("the people on the items are the short name: the count by person is one group", () => {
    const kisiler = new Set(takvimOgeleri(v, { ...S, rehber }).flatMap((x) => x.kisiler));
    expect([...kisiler].sort()).toEqual(["AD", "SK"]);
  });
});
