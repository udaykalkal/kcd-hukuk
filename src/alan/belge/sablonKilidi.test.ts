import { describe, expect, it } from "vitest";
import type { KagitDosya } from "./kagit";
import { sablondanTaslakIcerigi } from "./sablonBelge";
import { sablonaUygunMu } from "./sablonUyum";
import { bilinenAlanlar, isaretliSablonBirlestir, isaretliSablonHazirla, sablonUslubuCikar } from "./sablonKilidi";

const DAVACI: KagitDosya = { tur: "dava", kayitNo: "D-0001", merci: "İstanbul 5. Asliye Ticaret Mahkemesi", esas: "2026/41", konu: "Kira tespiti", muvekkil: "Kurgu Ltd", sifat: "Davacı", karsi: "Örnek A.Ş.", sorumlu: "Av. Ayşe Yılmaz" };
const DAVALI: KagitDosya = { ...DAVACI, sifat: "Davalı", muvekkil: "Kuzey Lojistik A.Ş.", karsi: "Emre Demir" };
const BUGUN = "2026-12-01";

describe("bilinenAlanlar: the known fields follow the client's side", () => {
  it("a Davacı client is {{davaci}}, the other side is {{davali}}", () => {
    const s = bilinenAlanlar(DAVACI, BUGUN);
    expect(s.davaci).toBe("Kurgu Ltd.");
    expect(s.davali).toBe("Örnek A.Ş.");
    expect(s.muvekkil).toBe("Kurgu Ltd.");
    expect(s.tarih).toBe("01.12.2026");
  });
  it("a Davalı client gets {{davali}} and the opponent is {{davaci}}", () => {
    const s = bilinenAlanlar(DAVALI, BUGUN);
    expect(s.davali).toBe("Kuzey Lojistik A.Ş.");
    expect(s.davaci).toBe("Emre Demir");
    expect(s["karsi taraf"]).toBe("Emre Demir");
  });
  it("icra and soruşturma follow the side too", () => {
    const borclu = bilinenAlanlar({ ...DAVACI, tur: "icra", sifat: "Borçlu" }, BUGUN);
    expect(borclu.borclu).toBe("Kurgu Ltd.");
    expect(borclu.alacakli).toBe("Örnek A.Ş.");
    const supheli = bilinenAlanlar({ ...DAVACI, tur: "sorusturma", sifat: "Şüpheli" }, BUGUN);
    expect(supheli.supheli).toBe("Kurgu Ltd.");
    expect(supheli.musteki).toBe("Örnek A.Ş.");
    const musteki = bilinenAlanlar({ ...DAVACI, tur: "sorusturma", sifat: "Müşteki" }, BUGUN);
    expect(musteki.musteki).toBe("Kurgu Ltd.");
  });
  it("with no side on the record, no party is called davacı or davalı by guess; our client and the other side are still known", () => {
    const s = bilinenAlanlar({ ...DAVACI, sifat: "" }, BUGUN);
    for (const ad of ["davaci", "davaci adi", "davali", "davali adi", "alacakli", "borclu", "musteki", "katilan", "supheli", "sanik", "basvurucu", "basvuran", "muhatap"]) expect(s[ad], ad).toBeUndefined();
    expect(s.muvekkil).toBe("Kurgu Ltd.");
    expect(s["karsi taraf"]).toBe("Örnek A.Ş.");
    expect(s.kesideci).toBe("Kurgu Ltd.");
  });
  it("a fact that is empty is not in the dictionary (never invented)", () => {
    const s = bilinenAlanlar({ ...DAVACI, konu: "", esas: "" }, BUGUN);
    expect(s.konu).toBeUndefined();
    expect(s["esas no"]).toBeUndefined();
  });
  it("the extra context adds the last service day, the deadline and the office", () => {
    const s = bilinenAlanlar(DAVACI, BUGUN, { sonTeblig: "2026-11-20", acikSureSonGun: "2026-12-04", buroAdi: "KCD Hukuk" });
    expect(s["teblig tarihi"]).toBe("20.11.2026");
    expect(s["son gun"]).toBe("04.12.2026");
    expect(s.buro).toBe("KCD Hukuk");
  });
});

describe("sablondanTaslakIcerigi uses the side-aware dictionary", () => {
  it("{{davali}} is our client when the client is Davalı, {{davaci}} when Davacı", () => {
    const m = "DAVACI: {{davaci}}\nDAVALI: {{davali}}";
    expect(sablondanTaslakIcerigi(m, DAVALI, BUGUN).paragraflar.map((p) => p.metin)).toEqual(["DAVACI: Emre Demir", "DAVALI: Kuzey Lojistik A.Ş."]);
    expect(sablondanTaslakIcerigi(m, DAVACI, BUGUN).paragraflar.map((p) => p.metin)).toEqual(["DAVACI: Kurgu Ltd.", "DAVALI: Örnek A.Ş."]);
  });
  it("lists the open parts with where they lie in the draft", () => {
    const r = sablondanTaslakIcerigi("Madde 1 {{ozel kosul}} sonu", DAVACI, BUGUN);
    expect(r.acikYerler).toEqual([{ paragrafIndex: 0, bas: 8, son: 34, etiket: "ozel kosul" }]);
    expect(r.paragraflar[0]?.metin.slice(8, 34)).toBe("[DOLDURULACAK: ozel kosul]");
  });
});

// E22: an office's plain template with fixed clauses and three slots
const E22 = [
  "{{mahkeme}}",
  "ESAS NO: {{esas}}",
  "MADDE 1 – Taraflar işbu sözleşmenin şartlarına uymayı kabul eder.",
  "MADDE 2 – Özel koşul: {{ozel_kosul}}",
  "MADDE 3 – Bu sözleşme iki nüsha düzenlenmiştir.",
].join("\n");

describe("E22: a plain template keeps its fixed text character for character", () => {
  it("fills the court and the file number by program, leaves the one slot to the model, then splices", () => {
    const plan = isaretliSablonHazirla(E22, DAVACI, BUGUN, "Özel koşulu yaz");
    const metinler = plan.icerik.paragraflar.map((p) => p.metin);
    expect(metinler[0]).toBe("İstanbul 5. Asliye Ticaret Mahkemesi");
    expect(metinler[1]).toBe("ESAS NO: 2026/41 E.");
    expect(plan.acikSlotlar.map((s) => [s.kod, s.etiket])).toEqual([["ALAN_1", "ozel_kosul"]]);
    expect(plan.isaretliMetin).toContain("[ALAN_1: ozel_kosul]");
    expect(plan.istemSorusu).toContain("ALAN_1");
    const cevap = "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: Kiracı depozitoyu üç ay içinde yatırır.";
    const son = isaretliSablonBirlestir(plan, cevap);
    expect(son[3]?.metin).toBe("MADDE 2 – Özel koşul: Kiracı depozitoyu üç ay içinde yatırır.");
    expect(son[2]?.metin).toBe("MADDE 1 – Taraflar işbu sözleşmenin şartlarına uymayı kabul eder.");
    expect(son[4]?.metin).toBe("MADDE 3 – Bu sözleşme iki nüsha düzenlenmiştir.");
    const sonuc = sablonaUygunMu(plan.icerik.kalip, son);
    expect(sonuc.sapmalar).toEqual([]);
    expect(sonuc.uygun).toBe(true);
  });
  it("a model that writes more than the slot changes nothing else (only the slot offsets are replaced)", () => {
    const plan = isaretliSablonHazirla(E22, DAVACI, BUGUN, "x");
    const cevap = "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: MADDE 3 – değişti\nsatır ikinci";
    const son = isaretliSablonBirlestir(plan, cevap);
    expect(son[4]?.metin).toBe("MADDE 3 – Bu sözleşme iki nüsha düzenlenmiştir.");
    expect(son[3]?.metin).not.toContain("\n");
    expect(sablonaUygunMu(plan.icerik.kalip, son).uygun).toBe(true);
  });
  it("a slot the model could not fill stays marked; a value that is itself a gap mark is refused", () => {
    const plan = isaretliSablonHazirla(E22, DAVACI, BUGUN, "x");
    expect(isaretliSablonBirlestir(plan, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: eksik\n@@METIN: ")[3]?.metin).toBe("MADDE 2 – Özel koşul: [DOLDURULACAK: ozel_kosul]");
    expect(isaretliSablonBirlestir(plan, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: [DOLDURULACAK: x]")[3]?.metin).toBe("MADDE 2 – Özel koşul: [DOLDURULACAK: ozel_kosul]");
  });
  it("reads fenced JSON as the fallback form", () => {
    const plan = isaretliSablonHazirla(E22, DAVACI, BUGUN, "x");
    const son = isaretliSablonBirlestir(plan, '```json\n{"alanlar":[{"alan":"ALAN_1","durum":"oner","metin":"Kefil yoktur."}]}\n```');
    expect(son[3]?.metin).toBe("MADDE 2 – Özel koşul: Kefil yoktur.");
  });
  it("two slots in one paragraph are both spliced at the right offsets", () => {
    const plan = isaretliSablonHazirla("A {{x1}} B {{x2}} C", DAVACI, BUGUN, "x");
    expect(plan.acikSlotlar).toHaveLength(2);
    const son = isaretliSablonBirlestir(plan, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: bir\n@@KAYIT\n@@ALAN: ALAN_2\n@@DURUM: oner\n@@METIN: iki ve daha uzun");
    expect(son[0]?.metin).toBe("A bir B iki ve daha uzun C");
  });
  it("a filled value that contains dots is never taken for a slot", () => {
    const plan = isaretliSablonHazirla("KONU: {{konu}} / {{baska}}", { ...DAVACI, konu: "Kira... tespiti" }, BUGUN, "x");
    expect(plan.acikSlotlar.map((s) => s.etiket)).toEqual(["baska"]);
  });
});

// E27A: a marked template with an archaic register
const E27A = [
  "KİRA SÖZLEŞMESİ",
  "MADDE 1 – Taraflar",
  "Bir tarafta {{kiraya_veren}} (bundan böyle “KİRAYA VEREN” olarak anılacaktır) ile diğer tarafta {{kiraci}} (“KİRACI”) arasında işbu sözleşme akdedilmiştir.",
  "MADDE 2 – Bedel: {{bedel}}",
  "Mezkûr bedel peşin ödenir. Arz ve istirham ederiz.",
].join("\n");

describe("E27A: an archaic template stays byte-identical outside its slots", () => {
  it("the fixed text is identical and the style lock names the defined words", () => {
    const plan = isaretliSablonHazirla(E27A, DAVACI, BUGUN, "Taraf ve bedeli yaz");
    const cevap = "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: KİRAYA VEREN\n@@KAYIT\n@@ALAN: ALAN_2\n@@DURUM: oner\n@@METIN: Kurgu Ltd.\n@@KAYIT\n@@ALAN: ALAN_3\n@@DURUM: oner\n@@METIN: 12.500,00 TL";
    const son = isaretliSablonBirlestir(plan, cevap);
    expect(son.map((p) => p.metin)).toEqual([
      "KİRA SÖZLEŞMESİ",
      "MADDE 1 – Taraflar",
      "Bir tarafta KİRAYA VEREN (bundan böyle “KİRAYA VEREN” olarak anılacaktır) ile diğer tarafta Kurgu Ltd. (“KİRACI”) arasında işbu sözleşme akdedilmiştir.",
      "MADDE 2 – Bedel: 12.500,00 TL",
      "Mezkûr bedel peşin ödenir. Arz ve istirham ederiz.",
    ]);
    expect(sablonaUygunMu(plan.icerik.kalip, son).uygun).toBe(true);
    const kilit = sablonUslubuCikar(E27A);
    expect(kilit).toContain("KİRAYA VEREN");
    expect(kilit).toContain("KİRACI");
    expect(kilit).toContain("işbu");
    expect(kilit).toContain("MADDE N");
    expect(kilit).toContain("istirham");
  });
});

describe("sablonUslubuCikar (D2)", () => {
  it("gives an empty lock for a plain text and names the habits of a classical one", () => {
    expect(sablonUslubuCikar("Merhaba, toplantı yarın yapılacaktır.")).toBe("");
    const k = sablonUslubuCikar("DAVA DİLEKÇESİ\n1.1. Birinci\n1.2. İkinci\nArz ve talep ederiz.");
    expect(k).toContain("1.1.");
    expect(k).toContain("talep ederiz");
    expect(k).toContain("DAVA DİLEKÇESİ");
  });
});
