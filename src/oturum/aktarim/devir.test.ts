import { beforeAll, describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { SONUC_GIRILMEMIS, kisaListeKur } from "../../alan/aktarim/devir";
import { bul, kos, ofis, tablo } from "./sahteOfis.test";
import type { AktarimSonucu } from "../../alan/aktarim/tip";

let s: AktarimSonucu;
beforeAll(() => {
  s = kos(ofis());
});

describe("devir günü: duruşmalar", () => {
  it("a hearing before T is history; from T on it is work", () => {
    expect(bul(s, "durusmalar", "E-0001")?.devir).toBe("devirOncesi");
    expect(bul(s, "durusmalar", "E-0003")?.devir).toBe("etkin");
  });
  it("a hearing on T itself is work", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-0001", "TARİH": "25.11.2026" }])]);
    expect(bul(r, "durusmalar", "E-0001")?.devir).toBe("etkin");
    expect(bul(r, "durusmalar", "E-0001")?.sonuc).toBeUndefined();
  });
  it("a hearing before T without a result gets the placeholder", () => {
    expect(bul(s, "durusmalar", "E-0001")?.sonuc).toBe(SONUC_GIRILMEMIS);
    expect(bul(s, "durusmalar", "E-0004")?.sonuc).toBe("devir öncesi, girilmemiş");
  });
  it("a hearing before T with a result keeps it", () => {
    expect(bul(s, "durusmalar", "E-0002")?.sonuc).toBe("Ertelendi");
    expect(bul(s, "durusmalar", "E-0006")?.sonuc).toBe("Karar");
  });
  it("a hearing from T on has no result and no placeholder", () => {
    expect(bul(s, "durusmalar", "E-0003")?.sonuc).toBeUndefined();
  });
  it("a hearing with a result kind but no text is not given the placeholder", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-0001", "TARİH": "01.10.2026", "SONUÇ TÜRÜ": "karar" }])]);
    expect(bul(r, "durusmalar", "E-0001")?.sonuc).toBeUndefined();
    expect(bul(r, "durusmalar", "E-0001")?.sonucTur).toBe("Karar");
  });
  it("a hearing with no day is kept as work and asked about", () => {
    const r = kos([tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-0001", "SAAT": "10:00" }])]);
    expect(bul(r, "durusmalar", "E-0001")?.devir).toBe("etkin");
    expect(r.rapor.koleksiyonlar.durusmalar?.sorular[0]?.soru).toMatch(/Tarihi olmayan duruşma/);
  });
});

describe("devir günü: görevler", () => {
  it("an open görev whose day has passed is archived as history", () => {
    expect(bul(s, "gorevler", "G-0002")?.devir).toBe("devirOncesi");
    expect(bul(s, "gorevler", "G-0002")?.durum).toBe("Açık");
  });
  it("a done görev stays done", () => {
    expect(bul(s, "gorevler", "G-0003")?.durum).toBe("Tamamlandı");
    expect(bul(s, "gorevler", "G-0003")?.devir).toBe("devirOncesi");
  });
  it("a görev due from T on is work", () => {
    expect(bul(s, "gorevler", "G-0004")?.devir).toBe("etkin");
    expect(bul(s, "gorevler", "G-0005")?.devir).toBe("etkin");
  });
  it("a görev with no day is work while it is open", () => {
    const r = kos([tablo("uygulama", "GÖREVLER", TUR.gorev, [{ "KCD NO": "G-0001", "GÖREV": "x" }])]);
    expect(bul(r, "gorevler", "G-0001")?.devir).toBe("etkin");
  });
  it("a toplantı is a görev with its kind", () => {
    expect(bul(s, "gorevler", "G-0005")?.tur).toBe("Toplantı");
    expect(bul(s, "gorevler", "G-0001")?.tur).toBe("Görev");
  });
  it("another kind word of a görev is kept as its sub-kind", () => {
    const r = kos([tablo("uygulama", "GÖREVLER", TUR.gorev, [{ "KCD NO": "G-0001", "GÖREV": "x", "TÜR": "geri dönüş" }, { "KCD NO": "G-0002", "GÖREV": "y", "TÜR": "DİLEKÇE" }])]);
    expect(bul(r, "gorevler", "G-0001")).toMatchObject({ tur: "Görev", altTur: "Geri dönüş" });
    expect(bul(r, "gorevler", "G-0002")).toMatchObject({ altTur: "Dilekçe" });
  });
});

describe("devir günü: süreler", () => {
  it("an open süre whose last day has passed is history", () => {
    expect(bul(s, "sureler", "E-0010")?.devir).toBe("devirOncesi");
    expect(bul(s, "sureler", "E-0011")?.devir).toBe("devirOncesi");
  });
  it("a süre with its last day from T on is work", () => {
    expect(bul(s, "sureler", "E-0013")?.devir).toBe("etkin");
  });
  it("a closed süre keeps its status", () => {
    expect(bul(s, "sureler", "E-0012")?.durum).toBe("Yapıldı");
  });
  it("a different T moves the line", () => {
    const r = kos(ofis(), { devirGunu: "2026-11-01" });
    expect(bul(r, "sureler", "E-0010")?.devir).toBe("etkin");
    expect(bul(r, "sureler", "E-0011")?.devir).toBe("devirOncesi");
  });
});

describe("short lists (§8.1 safeguard)", () => {
  it("lists an open süre whose last day fell in the 30 days before T", () => {
    expect(s.kisaListeler.sureler.map((x) => x.id)).toEqual(["E-0010"]);
    expect(s.kisaListeler.sureler[0]).toMatchObject({ gun: "2026-11-15", ozet: "İstinaf", dosya: "D-0002", sorumlu: "AY" });
  });
  it("does not list a süre 55 days back, a closed one, or a future one", () => {
    const ids = s.kisaListeler.sureler.map((x) => x.id);
    expect(ids).not.toContain("E-0011");
    expect(ids).not.toContain("E-0012");
    expect(ids).not.toContain("E-0013");
  });
  it("lists an open görev of the 14 days before T, not an old one, not a done one, not a future one", () => {
    expect(s.kisaListeler.gorevler.map((x) => x.id)).toEqual(["G-0001"]);
    expect(s.kisaListeler.gorevler[0]).toMatchObject({ ozet: "Dilekçe hazırla", sorumlu: "GCB" });
  });
  it("lists a hearing of the 14 days before T without a result", () => {
    expect(s.kisaListeler.durusmalar.map((x) => x.id)).toEqual(["E-0001"]);
    expect(s.kisaListeler.durusmalar[0]?.ozet).toBe("İstanbul 3. Asliye Hukuk Mahkemesi 2023/1581");
  });
  it("the edges are exact: T-14 is in, T-15 is out, T itself is out", () => {
    const r = kos([
      tablo("uygulama", "GÖREVLER", TUR.gorev, [
        { "KCD NO": "G-0001", DURUM: "Açık", "SON TARİH": "11.11.2026", "GÖREV": "içeride" },
        { "KCD NO": "G-0002", DURUM: "Açık", "SON TARİH": "10.11.2026", "GÖREV": "dışarıda" },
        { "KCD NO": "G-0003", DURUM: "Açık", "SON TARİH": "25.11.2026", "GÖREV": "bugün" },
      ]),
    ]);
    expect(r.kisaListeler.gorevler.map((x) => x.id)).toEqual(["G-0001"]);
  });
  it("an unreadable status counts as open so nothing live is hidden", () => {
    const r = kos([tablo("uygulama", "SÜRELER", TUR.sure, [{ "KCD NO": "E-0001", "SON GÜN": "20.11.2026", DURUM: "belirsiz" }])]);
    expect(r.kisaListeler.sureler.map((x) => x.id)).toEqual(["E-0001"]);
  });
  it("is sorted by day, then number, and works on plain records", () => {
    const l = kisaListeKur({ gorevler: [{ id: "G-0002", durum: "Açık", son: "2026-11-20", gorev: "b" }, { id: "G-0001", durum: "Açık", son: "2026-11-20", gorev: "a" }, { id: "G-0003", durum: "Açık", son: "2026-11-18", gorev: "c" }] }, "2026-11-25");
    expect(l.gorevler.map((x) => x.id)).toEqual(["G-0003", "G-0001", "G-0002"]);
  });
});
