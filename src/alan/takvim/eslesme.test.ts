import { describe, expect, it } from "vitest";
import type { TakvimOlay } from "../../cekirdek/takvim";
import { takvimEslestir, type EslesmeKaydi } from "./eslesme";

let sayac = 0;
const olay = (o: Partial<TakvimOlay>): TakvimOlay => {
  const tumGun = o.tumGun ?? false;
  const baslangic = o.baslangic ?? (tumGun ? "2026-12-01" : "2026-12-01T09:30:00");
  return { id: `h${++sayac}`, takvim: "r1", baslik: "", yer: "", aciklama: "", katilimcilar: [], tekrarli: false, ...o, tumGun, baslangic, bitis: o.bitis ?? (tumGun ? "2026-12-02" : `${baslangic.slice(0, 10)}T10:30:00`) };
};
const kayit = (k: Partial<EslesmeKaydi> = {}): EslesmeKaydi => ({ anahtar: "durusma:E-1", gun: "2026-12-01", saat: "11:00", esaslar: ["2025/123 E."], taraflar: ["Şükrü Işıldak", "Örnek İnşaat Sanayi ve Ticaret Ltd. Şti."], ...k });
const bir = (k: EslesmeKaydi, olaylar: TakvimOlay[], buroSozleri: string[] = []) => takvimEslestir([k], olaylar, buroSozleri)[0]?.bulunan ?? null;

describe("Is the date already in the calendar?", () => {
  it("the same day and the same start time is enough, whatever the text says", () => {
    const o = olay({ baslik: "Mahkeme", baslangic: "2026-12-01T11:00:00" });
    expect(bir(kayit(), [o])).toMatchObject({ neden: "saat", olay: { id: o.id } });
  });

  it("the same time on another day, or the same day at another time with other words, is not it", () => {
    expect(bir(kayit(), [olay({ baslik: "x", baslangic: "2026-12-02T11:00:00" })])).toBeNull();
    expect(bir(kayit(), [olay({ baslik: "Kira davası", baslangic: "2026-12-01T09:30:00" })])).toBeNull();
    expect(bir(kayit(), [olay({ baslik: "2025/123 Işıldak", baslangic: "2026-11-30T11:00:00" })])).toBeNull();
  });

  it("the file's esas number on the same day, in the title, the place or the description, with or without spaces", () => {
    for (const o of [olay({ baslik: "İst. 3. İş 2025/123" }), olay({ yer: "E.2025/123" }), olay({ aciklama: "dosya: 2025 / 123 E." }), olay({ baslik: "2025/0123" })]) expect(bir(kayit(), [o])?.neden).toBe("esas");
  });

  it("a number that only starts the same, another year, or a date is not the esas number", () => {
    for (const baslik of ["2025/1234", "2025/12", "2024/123", "12025/123", "2025/123/4"]) expect(bir(kayit(), [olay({ baslik })]), baslik).toBeNull();
    expect(bir(kayit({ esaslar: [""] , taraflar: [] }), [olay({ baslik: "Duruşma" })])).toBeNull();
  });

  it("a distinctive party word, with Turkish letters folded either way and a suffix after an apostrophe", () => {
    for (const baslik of ["IŞILDAK duruşma", "isildak", "Işıldak'ın dosyası", "ŞÜKRÜ bey", "sukru"]) expect(bir(kayit(), [olay({ baslik })])?.neden, baslik).toBe("taraf");
    // a combining mark typed apart from its letter folds the same way
    expect(bir(kayit({ taraflar: ["Hâlenur Çağ"] }), [olay({ baslik: "HALENUR" })])?.neden).toBe("taraf");
  });

  it("court words, company words, common first names, the office's own words and short pieces never match on their own", () => {
    const k = kayit({ taraflar: ["Mehmet Ak", "Örnek İnşaat Sanayi ve Ticaret Anonim Şirketi", "İstanbul Büyükşehir Belediye Başkanlığı", "Ayşe Demirbaş"], esaslar: [] });
    for (const baslik of ["Asliye Hukuk Mahkemesi duruşma", "İş Mahkemesi", "inşaat sanayi ticaret anonim şirketi", "İstanbul Belediye Başkanlığı", "Mehmet bey", "Ayşe ile görüşme", "Ak", "ve"]) expect(bir(k, [olay({ baslik })]), baslik).toBeNull();
    expect(bir(k, [olay({ baslik: "Demirbaş" })])?.neden).toBe("taraf");
    expect(bir(k, [olay({ baslik: "Örnek Hukuk Bürosu toplantısı" })], ["Örnek Hukuk Bürosu"])).toBeNull();
    // a word is matched whole, not inside another word
    expect(bir(kayit({ taraflar: ["Can Er Tekin"], esaslar: [] }), [olay({ baslik: "Tekinler" })])).toBeNull();
  });

  it("all-day entries count for their day and for every day they span, never by time", () => {
    expect(bir(kayit(), [olay({ tumGun: true, baslik: "Işıldak" })])?.neden).toBe("taraf");
    expect(bir(kayit(), [olay({ tumGun: true, baslik: "izin" })])).toBeNull();
    expect(bir(kayit(), [olay({ tumGun: true, baslik: "Işıldak keşif", baslangic: "2026-11-29", bitis: "2026-12-02" })])?.neden).toBe("taraf");
    // the end day of an all-day entry is not part of it
    expect(bir(kayit(), [olay({ tumGun: true, baslik: "Işıldak", baslangic: "2026-11-30", bitis: "2026-12-01" })])).toBeNull();
    expect(bir(kayit(), [olay({ baslik: "Işıldak", baslangic: "2026-11-30T23:00:00", bitis: "2026-12-01T00:00:00" })])).toBeNull();
  });

  it("an occurrence of a repeating entry counts like any other", () => {
    expect(bir(kayit(), [olay({ tekrarli: true, baslik: "haftalık", baslangic: "2026-12-01T11:00:00" })])?.neden).toBe("saat");
  });

  it("a record with no time (süre, görev, a hearing without an hour) is matched by its words only", () => {
    const k = kayit({ saat: "" });
    expect(bir(k, [olay({ baslik: "Mahkeme", baslangic: "2026-12-01T00:00:00" })])).toBeNull();
    expect(bir(k, [olay({ tumGun: true, baslik: "Mahkeme" })])).toBeNull();
    expect(bir(k, [olay({ baslik: "2025/123 cevap süresi" })])?.neden).toBe("esas");
  });

  it("an entry the program made (it carries the marker) is some record's own and never stands for another one", () => {
    expect(bir(kayit(), [olay({ baslik: "Duruşma · Işıldak", aciklama: "2025/123\nKCD-ID: E-9/m-durusma", baslangic: "2026-12-01T11:00:00" })])).toBeNull();
  });

  it("the stored entry id found in a target calendar settles it, whatever day it is on", () => {
    const o = olay({ baslik: "x", baslangic: "2027-01-05T10:00:00" });
    expect(bir(kayit({ kimlik: o.id }), [o])).toMatchObject({ neden: "kimlik" });
  });

  it("the most telling entry is the one shown: the number before a name, a name before the hour", () => {
    const saat = olay({ baslik: "x", baslangic: "2026-12-01T11:00:00" });
    const ad = olay({ baslik: "Işıldak" });
    const no = olay({ baslik: "2025/123" });
    expect(bir(kayit(), [saat, ad, no])?.olay.id).toBe(no.id);
    expect(bir(kayit(), [saat, ad])?.olay.id).toBe(ad.id);
  });
});
