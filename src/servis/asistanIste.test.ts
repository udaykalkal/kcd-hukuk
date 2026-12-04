import { describe, expect, it } from "vitest";
import type { BelgeKaynagi } from "../google/aktarici";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import { kesikBelgeler, type OkumaBellegi, asistanIste, BELGE_AZAMI } from "./asistanIste";

const BUGUN = "2026-11-23";
const METIN: Record<string, string> = {
  b1: "Bilirkişi raporuna göre davacının alacağı hesaplanmıştır.",
  b2: "Tanık beyanı: davacı fazla mesai yapmıştır.",
  s1: "SAYIN MAHKEMEYE\nDAVACI: [ad]\nAÇIKLAMALAR\n1. [açıklama]\nSONUÇ VE İSTEM",
};

function kaynak(okunamayan: string[] = []): BelgeKaynagi & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [] }),
    liste: async () => ({ ok: false, kod: "klasor_yok" }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => {
      okunan.push(id);
      return okunamayan.includes(id) ? { ok: false, kod: "belge_metinsiz" } : { ok: true, deger: { id, ad: id, metin: METIN[id] ?? "", kisaltildi: id === "b2" } };
    },
  };
}

async function kur(k: BelgeKaynagi) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string) => (istemler.push(istem), { text: "Taslak metin", model: "sahte" }) }, belgeler: k });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, istemler };
}

describe("one Asistan request, from the lawyer's picks to the answer", () => {
  it("a dilekçe with a template: the dosya's fields, the ticked documents and the template all reach the model through the gate", async () => {
    const k = kaynak();
    const { oturum, istemler } = await kur(k);
    const s = await asistanIste(oturum, { is: "yaz", soru: "Cevap dilekçesi yaz.", dosya: "D-0001", belgeler: [{ id: "b1", ad: "Bilirkişi raporu.pdf" }, { id: "b2", ad: "Tanık beyanı.udf" }], sablon: { id: "s1", ad: "Cevap dilekçesi şablonu" } }, BUGUN);
    expect(s).toMatchObject({ durum: "yanit", metin: "Taslak metin", model: "sahte", okunan: [{ id: "b1", kisaltildi: false }, { id: "b2", kisaltildi: true }] });
    expect(k.okunan.sort()).toEqual(["b1", "b2", "s1"]);
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Belge taslağı yaz");
    expect(istem).toContain("Şablonun düzenine sadık kal");
    expect(istem).toContain("Bilirkişi raporuna göre");
    expect(istem).toContain("Tanık beyanı: davacı fazla mesai");
    expect(istem).toContain("SONUÇ VE İSTEM");
    expect(istem).toContain("D-0001");
    // 16-K1-04: the drafting mode words it "yalnız verilen belgelerden, açık belgeden ve dosya bilgilerinden" (replaces "yalnız sana verilen belgelerden")
    expect(istem).toContain("yalnız verilen belgelerden, açık belgeden ve dosya bilgilerinden al");
    if (s.durum === "yanit") expect(s.kapsam).toContain("Okunan: 2 belge");
  });

  it("a ticked document or the template that cannot be read stops the job: nothing is sent", async () => {
    const { oturum, istemler } = await kur(kaynak(["b2"]));
    const s = await asistanIste(oturum, { is: "yaz", soru: "Yaz.", belgeler: [{ id: "b1", ad: "A" }, { id: "b2", ad: "Taranmış.pdf" }] }, BUGUN);
    expect(s).toEqual({ durum: "okunamadi", okunamayan: [{ id: "b2", ad: "Taranmış.pdf", kod: "belge_metinsiz" }], kalanVar: true });
    expect(istemler).toHaveLength(0);
    const t = await kur(kaynak(["s1"]));
    expect((await asistanIste(t.oturum, { is: "yaz", soru: "Yaz.", belgeler: [], sablon: { id: "s1", ad: "Şablon" } }, BUGUN)).durum).toBe("okunamadi");
    expect(t.istemler).toHaveLength(0);
  });

  it("2.24: the lawyer may go on without the unreadable one: the rest is read, and the model and the answer are told what was left out", async () => {
    const { oturum, istemler } = await kur(kaynak(["b2"]));
    const s = await asistanIste(oturum, { is: "cevap", soru: "Belgeleri özetle.", belgeler: [{ id: "b1", ad: "Bilirkişi raporu.pdf" }, { id: "b2", ad: "Taranmış.pdf" }], disarida: ["b2"] }, BUGUN);
    expect(s).toMatchObject({ durum: "yanit", okunan: [{ id: "b1" }], okunamayan: ["Taranmış.pdf"] });
    expect(istemler).toHaveLength(1);
    expect(istemler[0]).toContain("Bilirkişi raporuna göre");
    expect(istemler[0]).toContain("1 belge okunamadı");
  });

  it("2.24: nothing to go on with: every document unreadable, an unreadable template, or a comparison", async () => {
    const secim = { is: "cevap" as const, soru: "Özetle.", belgeler: [{ id: "b1", ad: "A" }, { id: "b2", ad: "B" }] };
    const hepsi = await kur(kaynak(["b1", "b2"]));
    const h = await asistanIste(hepsi.oturum, { ...secim, disarida: ["b1", "b2"] }, BUGUN);
    const sablonlu = await kur(kaynak(["s1"]));
    const s = await asistanIste(sablonlu.oturum, { is: "yaz", soru: "Yaz.", belgeler: [{ id: "b1", ad: "A" }], sablon: { id: "s1", ad: "Şablon" }, disarida: ["s1"] }, BUGUN);
    const iki = await kur(kaynak(["b2"]));
    const k = await asistanIste(iki.oturum, { is: "rapor", rapor: "Karşılaştır", soru: "Karşılaştır.", belgeler: secim.belgeler, disarida: ["b2"] }, BUGUN);
    for (const x of [h, s, k]) {
      expect(x).toMatchObject({ durum: "okunamadi" });
      expect(x).not.toHaveProperty("kalanVar");
    }
    expect([...hepsi.istemler, ...sablonlu.istemler, ...iki.istemler]).toHaveLength(0);
  });

  it("a plain question needs no document; an empty one or too many documents is refused before anything is read", async () => {
    const k = kaynak();
    const { oturum, istemler } = await kur(k);
    expect((await asistanIste(oturum, { is: "cevap", soru: "Zamanaşımı kaç yıl?", belgeler: [] }, BUGUN)).durum).toBe("yanit");
    expect(istemler[0]).toContain("Sana belge verilmedi");
    expect(await asistanIste(oturum, { is: "cevap", soru: "  ", belgeler: [] }, BUGUN)).toEqual({ durum: "red", kod: "soru_bos" });
    const cok = Array.from({ length: BELGE_AZAMI + 1 }, (_, i) => ({ id: `x${i}`, ad: `x${i}` }));
    expect(await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: cok }, BUGUN)).toEqual({ durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } });
    expect(k.okunan).toEqual([]);
  });

  // 16-K1-12: replaces "refuses incomplete comparison sources before sending anything" (a shortened source no longer blocks a review job)
  it("a shortened source no longer blocks a comparison: it is sent with a notice, and the answer says what was cut", async () => {
    const { oturum, istemler } = await kur(kaynak());
    const r = await asistanIste(oturum, { is: "rapor", rapor: "Karşılaştır", soru: "İki sürümü incele", belgeler: [{ id: "b1", ad: "Eski" }, { id: "b2", ad: "Yeni" }] }, BUGUN);
    expect(r.durum).toBe("yanit");
    expect(istemler).toHaveLength(1);
    if (r.durum === "yanit") expect(r.kapsam).toContain("Kısaltıldı: Yeni");
  });
  it("no model on the host is said plainly", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", belgeler: kaynak() });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    expect(await asistanIste(t.oturum, { is: "cevap", soru: "Soru", belgeler: [] }, BUGUN)).toEqual({ durum: "red", kod: "anahtar_yok" });
  });

  it("extra sources (a decision) go to the model after the documents, are cut to the document limit, and are counted in the scope line", async () => {
    const { oturum, istemler } = await kur(kaynak());
    const uzun = `Karar başı. ${"x".repeat(200_050)}`;
    const s = await asistanIste(oturum, { is: "cevap", soru: "Emsal göster.", belgeler: [{ id: "b1", ad: "Rapor.pdf" }, { id: "b2", ad: "Tanık.udf" }], ekKaynaklar: [{ ad: "Yargıtay 3. HD · 2025/10 E., 2026/5 K.", metin: "Kira bedelinin tespiti davasında kiracının itirazı yerindedir." }, { ad: "Uzun karar", metin: uzun }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Yargıtay 3. HD · 2025/10 E., 2026/5 K.");
    expect(istem).toContain("kiracının itirazı yerindedir");
    expect(istem.indexOf("Bilirkişi raporuna göre")).toBeLessThan(istem.indexOf("kiracının itirazı yerindedir"));
    expect(istem).not.toContain("x".repeat(200_001));
    if (s.durum === "yanit") {
      expect(s.kapsam).toContain("Okunan: 2 belge, 2 karar");
      // a document the reading already cut is named too (publish 1.1: the line is truthful)
      expect(s.kapsam).toContain("Kısaltıldı: Tanık.udf, Uzun karar");
    }
  });

  it("extra sources count toward the document limit and a decision alone is enough to send", async () => {
    const { oturum, istemler } = await kur(kaynak());
    const cok = Array.from({ length: BELGE_AZAMI }, (_, i) => ({ id: `x${i}`, ad: `x${i}` }));
    expect(await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: cok, ekKaynaklar: [{ ad: "K", metin: "m" }] }, BUGUN)).toEqual({ durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } });
    const s = await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: [], ekKaynaklar: [{ ad: "K", metin: "Karar metni burada." }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    expect(istemler[0]).toContain("Karar metni burada.");
    if (s.durum === "yanit") expect(s.kapsam).toContain("Okunan: 0 belge, 1 karar (siz seçtiniz)");
  });
});

// ── 16-K1-12: the request service ────────────────────────────────────────────────────────────────────────────────────────

const para = (n: number, ek = ""): string => `${"Usul işlemleri tutanağa geçirildi ve taraflara bildirildi. ".repeat(Math.ceil(n / 55)).slice(0, n)}${ek}`;

function kaynakMetin(metinler: Record<string, string>, kisaltilan: string[] = []): BelgeKaynagi {
  return {
    kokler: async () => ({ ok: true, deger: [] }),
    liste: async () => ({ ok: false, kod: "klasor_yok" }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: metinler[id] ?? "", kisaltildi: kisaltilan.includes(id) } }),
  };
}

async function kurSecenekli(k: BelgeKaynagi) {
  const istemler: string[] = [];
  const secenekler: Record<string, unknown>[] = [];
  // the job name is the fourth argument of the host call (C-3.7); it is kept beside the options here
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string, se: unknown, _sinyal?: AbortSignal, is?: string) => (istemler.push(istem), secenekler.push({ ...(se as Record<string, unknown>), ...(is ? { is } : {}) }), { text: "Yanıt metni", model: "sahte" }) }, belgeler: k });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, istemler, secenekler };
}

describe("a long file is not lost (E06, E12, G4, G5)", () => {
  it("E06: a search word in the middle of a 300,000-character file reaches the model (arastir)", async () => {
    const orta = `${para(150_000)}\n\nARANAN-SOZCUK geçen tek paragraf burada.\n\n${para(149_000)}`;
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ buyuk: orta }));
    const s = await asistanIste(oturum, { is: "arastir", soru: "ARANAN-SOZCUK nerede geçiyor?", belgeler: [{ id: "buyuk", ad: "Gerekçeli karar.pdf" }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    expect(istemler[0]).toContain("ARANAN-SOZCUK geçen tek paragraf burada.");
    expect(istemler[0]).toContain("Gerekçeli karar.pdf");
  });

  it("every date of a long file reaches the model (takvim)", async () => {
    const tarihler = Array.from({ length: 30 }, (_, i) => `${String(i + 1).padStart(2, "0")}.${String((i % 12) + 1).padStart(2, "0")}.2025`);
    const parcalar = tarihler.flatMap((t) => [para(9_000), `Duruşma ${t} tarihinde yapılmıştır.`]);
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ buyuk: parcalar.join("\n\n") }));
    const s = await asistanIste(oturum, { is: "takvim", soru: "Tarihleri çıkar", belgeler: [{ id: "buyuk", ad: "Tutanaklar.pdf" }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    for (const t of tarihler) expect(istemler[0], t).toContain(t);
  });

  it("a shortened document no longer blocks eksik, rapor or arastir: it goes with a notice in the request and in the answer's line", async () => {
    for (const is of ["eksik", "rapor", "arastir"] as const) {
      const { oturum, istemler } = await kurSecenekli(kaynakMetin({ b: para(1_000) }, ["b"]));
      const s = await asistanIste(oturum, { is, soru: "Dosyayı incele", belgeler: [{ id: "b", ad: "Okunan.pdf" }] }, BUGUN);
      expect(s.durum, is).toBe("yanit");
      expect(istemler, is).toHaveLength(1);
      if (s.durum === "yanit") expect(s.kapsam, is).toContain("Kısaltıldı: Okunan.pdf");
    }
  });

  it("three long documents are all read, and the answer's line names exactly what was shortened (built from what was sent)", async () => {
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ a: para(150_000), b: para(150_000), c: para(150_000), kucuk: para(500) }));
    const s = await asistanIste(oturum, { is: "cevap", soru: "Özetle", belgeler: [{ id: "a", ad: "A.pdf" }, { id: "b", ad: "B.pdf" }, { id: "c", ad: "C.pdf" }, { id: "kucuk", ad: "Küçük.pdf" }] }, BUGUN);
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(s.okunan.map((o) => [o.ad, o.kisaltildi])).toEqual([["A.pdf", true], ["B.pdf", true], ["C.pdf", true], ["Küçük.pdf", false]]);
    expect(s.sigmayan).toEqual([]);
    expect(s.kapsam).toContain("Kısaltıldı: A.pdf, B.pdf, C.pdf");
    for (const ad of ["A.pdf", "B.pdf", "C.pdf", "Küçük.pdf"]) expect(istemler[0]).toContain(ad);
  });

  it("E12: a one-word change deep in two long versions reaches the model through the program's own clause comparison", async () => {
    const madde = (n: number, ek = "") => `${n}. ${para(470)}${ek}`;
    const surum = (kefil: string) => Array.from({ length: 400 }, (_, i) => (i === 389 ? `${i + 1}. Kefil ${kefil} sorumludur.` : madde(i + 1))).join("\n");
    const eski = surum("müteselsilen kefildir");
    const yeni = surum("adi kefildir");
    expect(eski.length).toBeGreaterThan(180_000);
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ eski, yeni }));
    const s = await asistanIste(oturum, { is: "rapor", rapor: "Karşılaştır", soru: "İki sürüm arasındaki farkları bul", belgeler: [{ id: "eski", ad: "Sözleşme_v1.docx" }, { id: "yeni", ad: "Sözleşme_v2.docx" }] }, BUGUN);
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(istemler[0]).toContain("Program karşılaştırması");
    expect(istemler[0]).toContain("390. Kefil müteselsilen kefildir sorumludur.");
    expect(istemler[0]).toContain("390. Kefil adi kefildir sorumludur.");
    // the program's own attachment is not one of the lawyer's documents
    expect(s.okunan.map((o) => o.ad)).toEqual(["Sözleşme_v1.docx", "Sözleşme_v2.docx"]);
  });

  it("only the identical clauses are left out of the attached comparison", async () => {
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ a: "1. Aynı madde.\n2. Eski süre 30 gün.\n3. Çıkan madde.", b: "1. Aynı madde.\n2. Yeni süre 7 gün.\n4. Eklenen madde." }));
    await asistanIste(oturum, { is: "rapor", rapor: "Karşılaştır", soru: "Karşılaştır", belgeler: [{ id: "a", ad: "A" }, { id: "b", ad: "B" }] }, BUGUN);
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Değişti");
    expect(istem).toContain("Eski süre 30 gün.");
    expect(istem).toContain("Yeni süre 7 gün.");
    expect(istem).toContain("Çıkarıldı");
    expect(istem).toContain("Eklendi");
  });
});

describe("the new fields reach the gate and the relay (C-3.7, C-3.8)", () => {
  it("kip, tekAtim, secim, belgeNotlari, sablonKilidi and butce are passed through", async () => {
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ s1: "ASLİYE HUKUK MAHKEMESİ'NE\nMADDE 1 – Bedel: {{bedel}}\nArz ve istirham ederiz." }));
    const s = await asistanIste(oturum, {
      is: "yaz",
      soru: "Kefalet metni yaz",
      belgeler: [],
      sablon: { id: "s1", ad: "Kira" },
      kip: "yapili",
      tekAtim: true,
      secim: "[SEÇİLİ METİN]\nSeçili paragraf burada.",
      belgeNotlari: ["Kefalet: TBK m. 583 el yazısı (doğrulanacak)"],
    }, BUGUN);
    expect(s.durum).toBe("yanit");
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Seçili paragraf burada.");
    expect(istem).toContain("DÜZENLENECEK SEÇİM");
    expect(istem).toContain("TBK m. 583 el yazısı");
    expect(istem).toContain("Şablon üslup kilidi");
    expect(istem).toContain("istirham");
    expect(istem).toContain("Yanıtı yalnız istenen veri biçiminde başlat ve bitir");
  });

  it("the job name goes to the relay and no effort is sent when the lawyer chose none", async () => {
    const { oturum, secenekler } = await kurSecenekli(kaynakMetin({}));
    await asistanIste(oturum, { is: "eksik", soru: "Eksikleri bul", belgeler: [] }, BUGUN);
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", is: "eksik" });
    await oturum.modelSecimiYaz({ model: "m1", efor: "low" });
    await asistanIste(oturum, { is: "gozden", soru: "Gözden geçir", belgeler: [], acikBelge: { ad: "Taslak", metin: "[1] Birinci" } }, BUGUN);
    expect(secenekler.at(-1)).toMatchObject({ is: "gozden", model: "m1", effort: "low" });
  });

  it("the budget comes from the model's profile, not from a constant", async () => {
    const { oturum, istemler } = await kurSecenekli(kaynakMetin({ a: para(10_000) }));
    await asistanIste(oturum, { is: "cevap", soru: "Özetle", belgeler: [{ id: "a", ad: "A.pdf" }], butce: { toplam: 3_000, her: 3_000 } }, BUGUN);
    expect(istemler[0]).toContain("Orta bölümü kısaltılan belgeler: A.pdf");
  });
});

describe("the program's own check of the answer (contract note for the screens)", () => {
  it("a date or amount the lawyer typed in the question is not reported as unseen; a figure nobody gave is", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Davalı 15.12.2026 tarihinde 50.000 TL ve 99.999 TL ödemelidir.", model: "sahte" }) }, belgeler: kaynakMetin({}) });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    const s = await asistanIste(t.oturum, { is: "yaz", soru: "15.12.2026 tarihli ve 50.000 TL bedelli ihtarname yaz", belgeler: [] }, BUGUN);
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(s.kontrol).toBeDefined();
    const olgu = (s.kontrol?.bulgular ?? []).filter((b) => b.tur === "olgu").map((b) => b.metin);
    expect(olgu.some((m) => m.includes("99.999"))).toBe(true);
    expect(olgu.some((m) => m.includes("15.12.2026") || m.includes("50.000"))).toBe(false);
  });

  it("the lawyer's checks after a line holding only --- are split off in `kontrol`", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async () => ({ text: "Sayın Muhatap,\nİhtar metni.\n---\nKontrol edilecekler\n- TBK m. 583 el yazısı", model: "sahte" }) }, belgeler: kaynakMetin({}) });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    const s = await asistanIste(t.oturum, { is: "yaz", soru: "İhtar yaz", belgeler: [] }, BUGUN);
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(s.kontrol?.temizMetin).toBe("Sayın Muhatap,\nİhtar metni.");
    expect(s.kontrol?.kontrolNotlari).toEqual(["TBK m. 583 el yazısı"]);
  });
});

describe("drafting in two steps only where it pays (16-K1-13, §9)", () => {
  const PLAN_YANIT = "@@PLAN\n@@BELGE_TURU: Dilekçe\n@@MUHATAP: Mahkeme\n@@TARAF_ROLU: Davacı\n@@BOLUMLER: Açıklamalar\n@@KORUYUCU_KAYITLAR: yok\n@@SEKIL_SARTLARI: yok\n@@OLGU\n@@TARIH: belirsiz\n@@OLGU: Teslim yapıldı\n@@KAYNAK: B1\n@@KARSI_IDDIA: hayır";
  async function kurZincir(sira: string[]) {
    const istemler: string[] = [];
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string) => (istemler.push(istem), { text: sira[istemler.length - 1] ?? "Taslak metin", model: "sahte" }) }, belgeler: kaynakMetin({ b1: "Birinci belge.", b2: "İkinci belge." }) });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    return { oturum: t.oturum, istemler };
  }

  it("two documents and no template: two calls, the step named in the waiting line, the answer is the paper of step 2", async () => {
    const { oturum, istemler } = await kurZincir([PLAN_YANIT, "DİLEKÇE METNİ"]);
    const asamalar: string[] = [];
    const s = await asistanIste(oturum, { is: "yaz", soru: "Dava dilekçesi yaz", belgeler: [{ id: "b1", ad: "A.pdf" }, { id: "b2", ad: "B.pdf" }] }, BUGUN, { asama: (a) => asamalar.push(a) });
    expect(s).toMatchObject({ durum: "yanit", metin: "DİLEKÇE METNİ" });
    expect(istemler).toHaveLength(2);
    expect(istemler[0]).toContain("@@PLAN");
    expect(istemler[1]).toContain("Doğrulanmış Hukuki Plan ve Olgular");
    expect(asamalar).toEqual(["1/2 Olgular çıkarılıyor…", "2/2 Taslak yazılıyor…"]);
  });

  it("one document, a short source, an ordinary paper: one call", async () => {
    const { oturum, istemler } = await kurZincir(["Taslak"]);
    await asistanIste(oturum, { is: "yaz", soru: "Cevap dilekçesi yaz", belgeler: [{ id: "b1", ad: "A.pdf" }] }, BUGUN);
    expect(istemler).toHaveLength(1);
  });

  it("an unusual paper asks for two calls even with no document; a template never does", async () => {
    const a = await kurZincir([PLAN_YANIT, "Mektup"]);
    await asistanIste(a.oturum, { is: "yaz", soru: "Karşı tarafa sulh teklifi mektubu hazırla", belgeler: [] }, BUGUN);
    expect(a.istemler).toHaveLength(2);
    const b = await kurZincir(["Taslak"]);
    await asistanIste(b.oturum, { is: "yaz", soru: "Sulh teklifi yaz", belgeler: [{ id: "b1", ad: "A.pdf" }, { id: "b2", ad: "B.pdf" }], sablon: { id: "b1", ad: "Şablon" } }, BUGUN);
    expect(b.istemler).toHaveLength(1);
  });

  it("what turKur said wins over the program's own guess, and no other job is ever chained", async () => {
    const a = await kurZincir(["Taslak"]);
    await asistanIste(a.oturum, { is: "yaz", soru: "Dilekçe yaz", zincir: false, belgeler: [{ id: "b1", ad: "A.pdf" }, { id: "b2", ad: "B.pdf" }] }, BUGUN);
    expect(a.istemler).toHaveLength(1);
    const b = await kurZincir(["Yanıt"]);
    await asistanIste(b.oturum, { is: "cevap", soru: "Özetle", zincir: true, belgeler: [{ id: "b1", ad: "A.pdf" }, { id: "b2", ad: "B.pdf" }] }, BUGUN);
    expect(b.istemler).toHaveLength(1);
  });
});

describe("the effort of a call (16-K1-13b)", () => {
  async function kurEfor() {
    const secenekler: Record<string, unknown>[] = [];
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (_i: string, se: unknown) => (secenekler.push(se as Record<string, unknown>), { text: "@@PLAN\n@@BELGE_TURU: Dilekçe\n@@OLGU\n@@OLGU: x\n@@KAYNAK: y", model: "sahte" }) }, belgeler: kaynakMetin({ b1: "Bir.", b2: "İki." }) });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    return { oturum: t.oturum, secenekler };
  }
  const g = { is: "yaz" as const, soru: "Dava dilekçesi yaz", belgeler: [{ id: "b1", ad: "A.pdf" }, { id: "b2", ad: "B.pdf" }] };
  it("a two-step draft carries medium then high when nobody fixed an effort", async () => {
    const { oturum, secenekler } = await kurEfor();
    await asistanIste(oturum, g, BUGUN);
    expect(secenekler.map((s) => s.effort)).toEqual(["medium", "high"]);
  });
  it("the person's own choice wins for both steps", async () => {
    const { oturum, secenekler } = await kurEfor();
    await oturum.modelSecimiYaz({ model: "", efor: "low" });
    await asistanIste(oturum, g, BUGUN);
    expect(secenekler.map((s) => s.effort)).toEqual(["low", "low"]);
  });
  it("an ordinary one-call job still sends no effort of its own", async () => {
    const { oturum, secenekler } = await kurEfor();
    await asistanIste(oturum, { is: "cevap", soru: "Özetle", belgeler: [] }, BUGUN);
    expect(secenekler.map((s) => s.effort)).toEqual([undefined]);
  });
  it("the turn's own effort travels as a hint, never as the call's effort: the office role's default stays above it", async () => {
    const { oturum, secenekler } = await kurEfor();
    await asistanIste(oturum, { is: "cevap", soru: "Özetle", belgeler: [], eforOnerisi: "high" }, BUGUN);
    expect(secenekler.map((s) => [s.effort, s.effortHint])).toEqual([[undefined, "high"]]);
  });
  it("a fixed choice of the person leaves no hint, and neither do the two steps of a draft", async () => {
    const a = await kurEfor();
    await a.oturum.modelSecimiYaz({ model: "", efor: "low" });
    await asistanIste(a.oturum, { is: "cevap", soru: "Özetle", belgeler: [], eforOnerisi: "high" }, BUGUN);
    expect(a.secenekler.map((s) => [s.effort, s.effortHint])).toEqual([["low", undefined]]);
    const b = await kurEfor();
    await asistanIste(b.oturum, { ...g, eforOnerisi: "medium" }, BUGUN);
    expect(b.secenekler.map((s) => [s.effort, s.effortHint])).toEqual([["medium", undefined], ["high", undefined]]);
  });
});

// a text template with {{…}} marks: only the marks are filled, every other word stays the template's
describe("a marked text template is filled at its marks only", () => {
  const SABLON = "İHTARNAME\nKeşideci: {{muvekkil}}\nOlay: {{olay anlatımı}}\nBu paragraf aynen kalır.";
  const KAGIT = { dosya: { tur: "dava" as const, kayitNo: "D-0001", merci: "", esas: "", konu: "", muvekkil: "Kurgu Ltd", sifat: "", karsi: "Örnek A.Ş.", sorumlu: "" }, ek: {} };

  async function kurSablon(sablonMetni: string, cevap: string) {
    const istemler: string[] = [];
    const k = kaynak();
    const belgeler: BelgeKaynagi = { ...k, metin: async (id) => (id === "m1" ? { ok: true, deger: { id, ad: id, metin: sablonMetni, kisaltildi: false } } : k.metin(id)) };
    const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string, s?: { akis?: (p: string) => void }) => (istemler.push(istem), s?.akis?.(cevap), { text: cevap, model: "sahte" }) }, belgeler });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    const parcalar: string[] = [];
    const asamalar: string[] = [];
    const sor = () => asistanIste(t.oturum, { is: "yaz", soru: "İhtarname yaz.", belgeler: [], sablon: { id: "m1", ad: "İhtar.txt" }, sablonKagidi: KAGIT }, BUGUN, { parca: (p) => void parcalar.push(p), asama: (a) => void asamalar.push(a) });
    return { sor, istemler, parcalar, asamalar };
  }

  it("the model is asked for the open marks only and its values are put into the template's own words", async () => {
    const s = await kurSablon(SABLON, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: Kira bedeli ödenmemiştir.");
    const y = await s.sor();
    expect(y).toMatchObject({ durum: "yanit", metin: "İHTARNAME\n\nKeşideci: Kurgu Ltd.\n\nOlay: Kira bedeli ödenmemiştir.\n\nBu paragraf aynen kalır." });
    expect(s.istemler).toHaveLength(1);
    expect(s.istemler[0]).toContain("[ALAN_1: olay anlatımı]");
    expect(s.istemler[0]).toContain("- ALAN_1: olay anlatımı");
    // the raw records never run into the conversation
    expect(s.parcalar.join("")).not.toContain("@@");
    expect(s.asamalar).toContain("Şablon alanları dolduruluyor…");
  });

  it("an answer without readable records makes no paper", async () => {
    const s = await kurSablon(SABLON, "Elbette, işte ihtarnameniz: SAYIN MUHATAP…");
    expect(await s.sor()).toEqual({ durum: "red", kod: "sablon_yanit_okunamadi" });
  });

  it("when the model says a mark has no source, it stays open", async () => {
    const s = await kurSablon(SABLON, "@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: eksik\n@@METIN:");
    const y = await s.sor();
    expect(y.durum === "yanit" && y.metin).toContain("Olay: [DOLDURULACAK: olay anlatımı]");
  });

  it("when the record fills every mark, nothing is sent to the model", async () => {
    const s = await kurSablon("Keşideci: {{muvekkil}}\nTarih: {{tarih}}", "kullanılmaz");
    const y = await s.sor();
    expect(y).toMatchObject({ durum: "yanit", metin: "Keşideci: Kurgu Ltd.\n\nTarih: 23.11.2026", model: "", okunan: [] });
    expect(y.durum === "yanit" && y.kapsam).toContain("modele bir şey gönderilmedi");
    expect(s.istemler).toHaveLength(0);
  });
});

describe("2.24: the 'will be cut' note beside the send button", () => {
  it("reads each file once however often the ticks change, and asks again only after a failed read", async () => {
    const k = kaynak(["b2"]);
    const { oturum } = await kur(k);
    const bellek: OkumaBellegi = new Map();
    await kesikBelgeler(oturum, [{ id: "b1", ad: "A" }], bellek);
    await Promise.all([kesikBelgeler(oturum, [{ id: "b1", ad: "A" }, { id: "b2", ad: "B" }], bellek), kesikBelgeler(oturum, [{ id: "b2", ad: "B" }, { id: "b1", ad: "A" }], bellek)]);
    await kesikBelgeler(oturum, [{ id: "b1", ad: "A" }, { id: "b2", ad: "B" }], bellek);
    expect(k.okunan.filter((x) => x === "b1")).toHaveLength(1);
    // the unreadable one is not remembered as read: the second round of ticks shares one try, a later tick tries again
    expect(k.okunan.filter((x) => x === "b2")).toHaveLength(2);
  });

  it("counts what else goes with the request: a long file from the computer leaves less room", async () => {
    const uzun = "a".repeat(190_000);
    const { oturum } = await kur({ ...kaynak(), metin: async (id) => ({ ok: true, deger: { id, ad: id, metin: uzun, kisaltildi: false } }) });
    const tek = [{ id: "b1", ad: "A" }];
    expect(await kesikBelgeler(oturum, tek, new Map())).toEqual([]);
    expect(await kesikBelgeler(oturum, tek, new Map(), [{ ad: "bilgisayardan 1", metin: uzun }, { ad: "bilgisayardan 2", metin: uzun }])).toEqual(["A"]);
  });
});
