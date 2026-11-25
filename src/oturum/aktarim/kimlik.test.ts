import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

const DURUSMA = [
  { "KCD NO": "E-D-0321-2026-11-19-1255", "TARİH": "19.11.2026", SAAT: "12:55", "DOSYA KCD NO": "D-0321" },
  { "KCD NO": "E-D-0072-2026-11-23-1155", "TARİH": "23.11.2026", SAAT: "11:55", "DOSYA KCD NO": "D-0072" },
  { "KCD NO": "E-0062-q7w", "TARİH": "30.11.2026", "DOSYA KCD NO": "D-0072" },
  { "KCD NO": "E 12", "TARİH": "01.12.2026" },
];

describe("a number that is there is never a reason to skip a row", () => {
  const s = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, DURUSMA)]);
  it("the old program's hearing numbers are kept exactly as written", () => {
    expect(bul(s, "durusmalar", "E-D-0321-2026-11-19-1255")?.tarih).toBe("2026-11-19");
    expect(bul(s, "durusmalar", "E-D-0072-2026-11-23-1155")?.saat).toBe("11:55");
    expect(s.rapor.atlananlar).toEqual([]);
  });
  it("a simple number with a tag is still written the simple way", () => {
    expect(bul(s, "durusmalar", "E-0062")).toBeDefined();
    expect(bul(s, "durusmalar", "E-0012")).toBeDefined();
  });
  it("a hearing from today on is work", () => {
    expect(bul(s, "durusmalar", "E-D-0321-2026-11-19-1255")?.devir).toBe("devirOncesi");
    expect(bul(s, "durusmalar", "E-0062")?.devir).toBe("etkin");
  });
  it("a character a document id cannot hold becomes a dash and is reported", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E/D 0321 ş", "TARİH": "01.12.2026" }])]);
    expect(bul(r, "durusmalar", "E-D-0321--")).toBeDefined();
    expect(r.rapor.koleksiyonlar.durusmalar?.degisiklikler).toContainEqual({ id: "E-D-0321--", alan: "id", eski: "E/D 0321 ş", yeni: "E-D-0321--", kural: "kimlik" });
    expect(r.rapor.atlananlar).toEqual([]);
  });
  it("two rows with the same old-style number are still reported as duplicates, not lost", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-D-1-2026", "TARİH": "01.12.2026" }, { "KCD NO": "E-D-1-2026", "TARİH": "02.12.2026" }])]);
    expect(r.koleksiyonlar.durusmalar).toHaveLength(1);
    expect(r.rapor.yinelenenler[0]?.id).toBe("E-D-1-2026");
  });
  it("a link to such a number is kept as a link", () => {
    const r = kos([
      tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-D-0321-2026-11-19-1255", "TARİH": "19.11.2026" }, { "KCD NO": "E-0001", "TARİH": "20.11.2026", "ÖNCEKİ DURUŞMA": "E-D-0321-2026-11-19-1255" }]),
    ]);
    expect(bul(r, "durusmalar", "E-0001")?.oncekiDurusma).toBe("E-D-0321-2026-11-19-1255");
    expect(r.rapor.kopukBaglantilar).toEqual([]);
  });
});

describe("a row with no number at all is imported with a number made from its place", () => {
  it("in every collection, never dropped", () => {
    const r = kos([
      tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "", "TARİH": "01.12.2026" }]),
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "", "MÜVEKKİL NO": "M-0001" }]),
      tablo("uygulama", "GÖREVLER", TUR.gorev, [{ "KCD NO": "", "GÖREV": "x" }]),
      tablo("uygulama", "SÜRELER", TUR.sure, [{ "KCD NO": "", "SON GÜN": "01.12.2026" }]),
      tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [{ "KCD NO": "", "NET (TL)": "10" }]),
      tablo("masraf:2026", "MASRAF DEFTERİ", TUR.masraf, [{ "KCD NO": "", GİDER: "10" }]),
    ]);
    expect(r.koleksiyonlar.durusmalar?.[0]?.id).toBe("durusmalar-durusmalar-2");
    expect(r.koleksiyonlar.dosyalar?.[0]?.id).toBe("dosyalar-davalar-2");
    expect(r.koleksiyonlar.gorevler?.[0]?.id).toBe("gorevler-gorevler-2");
    expect(r.koleksiyonlar.sureler?.[0]?.id).toBe("sureler-sureler-2");
    expect(r.koleksiyonlar.tahsilatlar?.[0]?.id).toBe("tahsilatlar-kcd-tahsilatlar-2");
    expect(r.koleksiyonlar.masraflar?.[0]?.id).toBe("masraflar-masraf-defteri-2");
    expect(r.rapor.atlananlar).toEqual([]);
    expect(r.rapor.koleksiyonlar.durusmalar?.degisiklikler).toContainEqual({ id: "durusmalar-durusmalar-2", alan: "id", eski: "", yeni: "durusmalar-durusmalar-2", kural: "numaraUretildi" });
  });
  it("an empty row is not a row", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "", "TARİH": "" }])]);
    expect(r.koleksiyonlar.durusmalar).toBeUndefined();
  });
});
