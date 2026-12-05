import { describe, expect, it } from "vitest";
import { ISLER } from "./hazirla";
import { gorevAdi, yonerge } from "./yonerge";

const HIC = { belgeVar: false, sablonVar: false, dosyaVar: false };

describe("yönerge: what every model is told", () => {
  // 16-K1-04 (G6, F11): replaces "always carries the general rules and the own-judgement fallback", which demanded the six-point
  // self-check block and the "Kontrol edilecekler" tail on every job; the block is gone, the fallback line lives where a thread exists.
  it("always carries the general rules; the self-check block is gone", () => {
    for (const is of [...ISLER, "bilinmeyen-is"]) {
      const y = yonerge(is, undefined, HIC);
      expect(y).toContain("Uydurma.");
      expect(y).toContain("Türkçe yaz.");
      expect(y).toContain("[NUMARA-n]");
      expect(y).not.toContain("yeniden oku ve tek tek denetle");
      expect(y).not.toContain("en yüksek özeni göster");
    }
  });

  it("the own-judgement fallback and the one-question rule belong to jobs with a thread, never to a one-shot or machine-read answer", () => {
    const ask = "tek, kısa ve net bir soru sor";
    expect(yonerge("cevap", undefined, HIC)).toContain("hiçbir görev tanımı isteğe tam uymuyorsa");
    expect(yonerge("cevap", undefined, HIC)).toContain(ask);
    expect(yonerge("cevap", undefined, { ...HIC, tekAtim: true })).not.toContain(ask);
    expect(yonerge("cevap", undefined, { ...HIC, tekAtim: true })).not.toContain("hiçbir görev tanımı isteğe tam uymuyorsa");
    expect(yonerge("cevap", undefined, { ...HIC, kip: "yapili" })).not.toContain(ask);
    expect(yonerge("emsal", undefined, HIC)).not.toContain(ask);
  });

  it("with documents: facts only from them, with a source and an exact quote; without: says it is general knowledge", () => {
    const belgeli = yonerge("cevap", undefined, { ...HIC, belgeVar: true });
    expect(belgeli).toContain("yalnız sana verilen belgelerden");
    expect(belgeli).toContain("alıntıyla, aynen göster");
    expect(belgeli).not.toContain("Sana belge verilmedi");
    const belgesiz = yonerge("cevap", undefined, HIC);
    expect(belgesiz).toContain("Sana belge verilmedi");
    expect(belgesiz).not.toContain("alıntıyla, aynen göster");
  });

  it("writing with a template: keep its structure, fill from the dosya, leave unknowns visible", () => {
    const y = yonerge("yaz", undefined, { belgeVar: true, sablonVar: true, dosyaVar: true });
    expect(y).toContain("Şablonun düzenine sadık kal");
    expect(y).toContain("başka bir dosyaya ait ad, tarih, numara ve tutarı yeni metne taşıma");
    expect(y).toContain("Tamamlanacaklar");
    expect(y).toContain("Dosya bilgileri");
    expect(yonerge("yaz", undefined, HIC)).not.toContain("Şablonun düzenine sadık kal");
    expect(yonerge("yaz", undefined, HIC)).toContain("alışılmış düzeni kullan");
  });

  it("each job has its own directions, and each report kind its own outline", () => {
    expect(yonerge("duzenle", undefined, HIC)).toContain("Yalnız istenen yeri değiştir");
    expect(yonerge("eposta", undefined, HIC)).toContain("Sonuç vaat etme");
    expect(yonerge("eksik", undefined, HIC)).toContain("Eksik belgeler");
    expect(yonerge("takvim", undefined, HIC)).toContain("Süreyi sen hesaplama");
    expect(yonerge("rapor", "Kronoloji", HIC)).toContain("tarih sırasıyla");
    expect(yonerge("rapor", "Durum", HIC)).toContain("Bugünkü aşama");
    expect(yonerge("rapor", "Durum", HIC)).not.toContain("tarih sırasıyla");
  });

  it("never names the program and never uses a request heading in capitals", () => {
    for (const is of ISLER) {
      const y = yonerge(is, "Durum", { belgeVar: true, sablonVar: true, dosyaVar: true });
      for (const yasak of ["KCD", "KURALLAR", "DOSYA BİLGİLERİ", "OKUNACAK BELGELER", "SORU", "ŞABLON\n", "Claude", "aktarıcı", "GÖREV", "OFİS TALİMATI", "AÇIK BELGE", "KAPSAM UYARISI", "ÖNCEKİ KONUŞMA", "DÜZENLENECEK SEÇİM", "HATIRLATMA"]) expect(y).not.toContain(yasak);
    }
  });

  it("never names the program or a request heading in any job x mode x context", () => {
    const yasak = ["KCD", "KURALLAR", "DOSYA BİLGİLERİ", "OKUNACAK BELGELER", "SORU", "ŞABLON", "Claude", "aktarıcı", "GÖREV", "OFİS TALİMATI", "AÇIK BELGE", "KAPSAM UYARISI", "ÖNCEKİ KONUŞMA", "DÜZENLENECEK SEÇİM", "HATIRLATMA"];
    for (const is of [...ISLER, "ozet", "gozden"]) for (const kip of ["duz", "belge", "yapili"] as const) {
      const y = yonerge(is, "İnceleme", { belgeVar: true, acikBelgeVar: true, sablonVar: true, sablonKilidi: "Şablon üslubu: klasik", dosyaVar: true, kip, belgeNotlari: ["Kefalet: ... (doğrulanacak)"] });
      for (const k of yasak) expect(y, `${is}/${kip}/${k}`).not.toContain(k);
    }
  });

  it("names the job in plain words", () => {
    expect(gorevAdi("yaz")).toBe("Belge taslağı yaz");
    expect(gorevAdi("rapor", "Kronoloji")).toBe("Rapor yaz · Kronoloji");
    expect(gorevAdi("baska")).toBe("baska");
    expect(gorevAdi("ozet")).toBe("Dosya ve belgeleri özetle");
    expect(gorevAdi("gozden")).toBe("Taslağı gözden geçir");
  });
});

// 16-K1-04: three modes, 02-ASISTAN.md section 6
describe("yönerge: the three modes", () => {
  const K = (kip: "duz" | "belge" | "yapili", ek: object = {}) => ({ ...HIC, kip, ...ek });
  const KONTROL = "tek başına “---” yaz";

  it("duz: prose as short as the question deserves, with the source and an exact quote when documents were read", () => {
    const y = yonerge("cevap", undefined, K("duz", { belgeVar: true }));
    expect(y).toContain("yanıtın uzunluğunu sorunun ağırlığına uydur");
    expect(y).toContain("belge adını köşeli ayraçla yaz");
    expect(y).toContain("alıntıyla, aynen göster");
    expect(y).not.toContain("kaynak etiketleri koyma");
    expect(y).not.toContain(KONTROL);
  });

  it("belge: clean text for a paper, no source tags, no internal record code, the checks after a line holding only ---", () => {
    const y = yonerge("yaz", undefined, K("belge", { belgeVar: true, dosyaVar: true }));
    expect(y).toContain("doğrudan kâğıda aktarılacak temiz düz metin");
    expect(y).toContain("kaynak etiketleri koyma");
    expect(y).not.toContain("belge adını köşeli ayraçla yaz");
    expect(y).toContain("büro içi kayıt numarasından");
    expect(y).toContain(KONTROL);
    // a template has its own rule: no checks section is opened outside it
    expect(yonerge("yaz", undefined, K("belge", { sablonVar: true }))).not.toContain(KONTROL);
  });

  it("yapili: only the asked format; no checks tail, no deadline rule, no fallback line, no prose style", () => {
    for (const is of ["emsal", "takvim", "gozden", "cevap", "yaz"]) {
      const y = yonerge(is, undefined, K("yapili", { belgeVar: true }));
      expect(y, is).toContain("yalnız istenen veri biçiminde ver");
      expect(y, is).not.toContain(KONTROL);
      expect(y, is).not.toContain("Usul ve hak düşürücü sürelerde son günü");
      expect(y, is).not.toContain("hiçbir görev tanımı isteğe tam uymuyorsa");
      expect(y, is).not.toContain("yanıtın uzunluğunu sorunun ağırlığına uydur");
      expect(y, is).not.toContain("Kontrol edilecekler");
    }
  });

  it("the default mode of each job: papers are belge, the precedent steps, dates and the review are yapili, the rest duz", () => {
    for (const is of ["yaz", "eposta", "duzenle"]) expect(yonerge(is, undefined, HIC), is).toContain("temiz düz metin");
    for (const is of ["emsal", "takvim", "gozden"]) expect(yonerge(is, undefined, HIC), is).toContain("yalnız istenen veri biçiminde ver");
    for (const is of ["cevap", "ozet", "eksik", "arastir", "rapor"]) expect(yonerge(is, undefined, HIC), is).toContain("yanıtın uzunluğunu sorunun ağırlığına uydur");
  });

  it("no 'general knowledge' line when any source exists: ticked documents, an open draft, or a file", () => {
    const belgesiz = yonerge("cevap", undefined, HIC);
    expect(belgesiz).toContain("Sana belge verilmedi");
    expect(yonerge("cevap", undefined, { ...HIC, acikBelgeVar: true })).not.toContain("Sana belge verilmedi");
    expect(yonerge("cevap", undefined, { ...HIC, belgeVar: true })).not.toContain("Sana belge verilmedi");
    expect(yonerge("cevap", undefined, { ...HIC, dosyaVar: true })).not.toContain("Sana belge verilmedi");
  });

  it("the deadline rule: never compute a last day, name the period and send the lawyer to the calculator", () => {
    for (const kip of ["duz", "belge"] as const) {
      const y = yonerge("cevap", undefined, K(kip));
      expect(y).toContain("son günü takvim hesabı yaparak kendin belirleme");
      expect(y).toContain("süre hesaplayıcısının kullanılmasını hatırlat");
    }
  });

  it("the mask rules: labels kept letter for letter, the suffix after the closing bracket, never guess a hidden value", () => {
    const y = yonerge("cevap", undefined, K("duz"));
    expect(y).toContain("[TARAF-n]'in");
    expect(y).toContain("kapama ayracından sonra");
    expect(y).toContain("[TUTAR-n]");
    expect(y).toContain("gerçek değeri tahmin etme");
  });

  it("client-facing papers (e-mail, status report) never name an internal record code; others may not need the line", () => {
    expect(yonerge("eposta", undefined, HIC)).toContain("büro içi kayıt numarasından");
    expect(yonerge("rapor", "Durum", HIC)).toContain("büro içi kayıt numarasından");
    expect(yonerge("rapor", "İnceleme", HIC)).not.toContain("büro içi kayıt numarasından");
    expect(yonerge("cevap", undefined, HIC)).not.toContain("büro içi kayıt numarasından");
  });

  it("a template: its own fingerprint is printed after its rules", () => {
    const y = yonerge("yaz", undefined, K("belge", { sablonVar: true, sablonKilidi: "Şablon üslubu: işbu, mezkûr" }));
    expect(y.indexOf("Şablonun düzenine sadık kal")).toBeLessThan(y.indexOf("Şablon üslubu: işbu, mezkûr"));
    expect(yonerge("yaz", undefined, K("belge", { sablonKilidi: "Şablon üslubu: işbu" }))).not.toContain("işbu");
  });
});

// 16-K1-04: D5, D8 and the new jobs
describe("yönerge: kind-specific notes come from outside (D5)", () => {
  const SABIT = ["TBK m. 583", "TBK m. 420", "HMK m. 74", "müteselsil", "Avukatlık Meslek Kuralları", "özel yetki", "ibraname"];

  it("the general drafting block no longer carries the legal know-how of one kind of paper", () => {
    for (const kip of ["belge", "duz"] as const) {
      const y = yonerge("yaz", undefined, { ...HIC, kip });
      for (const k of ["TBK m. 583", "TBK m. 420", "HMK m. 74", "müteselsil ibaresinin", "fazlaya ilişkin hakların saklı"]) expect(y, k).not.toContain(k);
    }
    expect(SABIT.length).toBeGreaterThan(0);
  });

  it("the notes the caller passes are printed after the job block, in the order given, marked as the caller marked them", () => {
    const y = yonerge("yaz", undefined, { ...HIC, belgeNotlari: ["Kefalet: azami tutar el yazısıyla (doğrulanacak)", "Sulh teklifi: gizlilik kaydı (doğrulanacak)"] });
    const i = y.indexOf("Görevin doğrudan kullanılabilecek");
    const a = y.indexOf("Kefalet: azami tutar el yazısıyla (doğrulanacak)");
    const b = y.indexOf("Sulh teklifi: gizlilik kaydı (doğrulanacak)");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(a).toBeGreaterThan(i);
    expect(b).toBeGreaterThan(a);
  });

  it("no notes, no lines: an empty list adds nothing", () => {
    expect(yonerge("yaz", undefined, { ...HIC, belgeNotlari: [] })).toBe(yonerge("yaz", undefined, HIC));
  });
});

describe("yönerge: the jobs ozet and gozden (D8)", () => {
  it("ozet has its own outline and is not the report or the answer block", () => {
    const y = yonerge("ozet", undefined, { ...HIC, belgeVar: true });
    expect(y).toContain("Uyuşmazlığın konusu ve talep");
    expect(y).toContain("Açık süreler ve sıradaki adım");
    expect(y).not.toContain("İlk bir iki cümlede doğrudan sonucu söyle");
  });

  it("gozden has its own block: observations only, the text is never rewritten; it is not the eksik block", () => {
    const y = yonerge("gozden", undefined, { ...HIC, acikBelgeVar: true });
    expect(y).toContain("metni değiştirme, yeniden yazma");
    expect(y).toContain("eksik görünen bölümler");
    expect(y).toContain("birbirini tutmayan ad, tarih ya da tutarlar");
    expect(y).toContain("dayanağı gösterilmemiş iddialar");
    expect(y).toContain("En çok on gözlem");
    expect(y).not.toContain("1. Eksik belgeler");
    expect(yonerge("eksik", undefined, HIC)).not.toContain("metni değiştirme, yeniden yazma");
  });
});

describe("yönerge: the rules never hold a literal placeholder the gate would count or restore", () => {
  it("shows no real label (a number after the dash) and no literal hidden-value marker", () => {
    for (const is of [...ISLER, "ozet", "gozden"]) {
      const y = yonerge(is, "Durum", { belgeVar: true, sablonVar: true, dosyaVar: true });
      expect(y, is).not.toMatch(/\[(IBAN|EPOSTA|KART|TELEFON|TCKN|VKN|PLAKA|TARAF|TUTAR|NUMARA)-\d/);
      expect(y, is).not.toContain("[11 haneli no gizlendi]");
      expect(y, is).not.toContain("[Gelir tutarı gizlendi]");
    }
  });

  // 2.22.2 item 4a: a free conversation (no file, no document, no template) answered "Bu talep hukuki yardım kapsamında değildir" to the weather
  it("a free conversation answers any question like a general assistant and keeps the law-office role for legal ones; a file conversation keeps the office role only", () => {
    const serbest = yonerge("cevap", undefined, HIC);
    expect(serbest).toContain("her konuda yardımcı");
    expect(serbest).toMatch(/hukuki olmayan (bir )?soru/);
    expect(serbest).toMatch(/reddetme|geri çevirme/);
    expect(serbest).toContain("Türk hukukunu esas al"); // the legal role stays
    expect(serbest).not.toMatch(/yalnız(ca)? hukuk/i);
    const dosyali = yonerge("cevap", undefined, { ...HIC, dosyaVar: true });
    expect(dosyali).not.toContain("her konuda yardımcı");
    const yaz = yonerge("yaz", undefined, HIC);
    expect(yaz).not.toContain("her konuda yardımcı");
  });
});
