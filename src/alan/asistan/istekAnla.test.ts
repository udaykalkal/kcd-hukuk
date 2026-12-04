import { describe, expect, it } from "vitest";
import { istekAnla, type IstekOrtami, emsalKonusu } from "./istekAnla";

const ISLER = ["ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "dilekce", "eposta", "rapor"] as const;
const SAYFA: IstekOrtami = { dosya: false, belgeSayisi: 0, taslak: false, konusma: false, isler: ISLER };
const DOSYA: IstekOrtami = { ...SAYFA, dosya: true, isler: [...ISLER, "emsal"] };
const isi = (y: string, o: IstekOrtami = SAYFA) => istekAnla(y, o)?.is ?? null;
const hepsi = (liste: string[], beklenen: string | null, o: IstekOrtami = SAYFA) => { for (const y of liste) expect(isi(y, o), y).toBe(beklenen); };

describe("the program itself reads what is asked, the same with every model", () => {
  it("a paper asked in many ways", () => {
    hepsi([
      "cevap dilekçesi yaz", "Dilekçe yaz", "ihtarname hazırla", "kira sözleşmesi hazırlar mısın", "bir protokol oluştur", "rapor yaz",
      "karşı tarafa ihtarname yazalım", "bana bir ihtarname lazım", "kiracıya ihtar çekelim", "yaz bana bir tahliye taahhütnamesi",
      "suç duyurusu dilekçesi hazırlayabilir misin", "istinaf dilekçesi yazarmısın", "kira sözleşmesi yapalım", "ibraname istiyorum",
      "haklı nedenle fesih ihtarnamesi hazırla", "müvekkilim adına cevap dilekçesi yaz", "sözleşmeden doğan alacak için dava dilekçesi hazırla",
      "arabuluculuk anlaşma belgesi hazırla", "dilekçe taslağı çıkar", "vekaletnameye ihtiyacım var",
    ], "dilekce");
  });

  it("typing mistakes are forgiven", () => {
    hepsi(["cevap dıleçesı yaz", "ihtarnme hazırla", "kira sozlesmsi hazirla", "dilekce yazarmisin"], "dilekce");
  });

  it("a question about a paper stays a question", () => {
    hepsi([
      "", "dilekçe nasıl yazılır?", "dilekçeyi yazan kim", "ihtarname nedir", "bu soruya cevap yaz", "sözleşmedeki süre kaç gün",
      "ihtarname çekmemiz gerekiyor mu?", "kira sözleşmesini feshetmek istiyorum, ne yapmalıyım?", "dilekçedeki tarihi yaz",
      "sözleşmeye göre bu madde geçerli mi", "savunma hakkı nedir", "dilekçe yazma, sadece anlat", "Zamanaşımı kaç yıldır?",
    ], null);
  });

  it("writings for the client and reports keep their own job", () => {
    hepsi(["müvekkile e-posta yaz", "müvekkile duruşma ertelendi diye yaz", "müvekkili bilgilendirelim", "müvekkile gönderilecek bir bilgilendirme yazısı hazırla"], "eposta");
    expect(istekAnla("müvekkile durum raporu yaz", SAYFA)).toEqual({ is: "rapor", rapor: "Durum" });
    expect(istekAnla("inceleme raporu hazırla", SAYFA)).toEqual({ is: "rapor", rapor: "İnceleme" });
    expect(istekAnla("olayların kronolojisini çıkar", SAYFA)).toEqual({ is: "rapor", rapor: "Kronoloji" });
  });

  it("reading jobs are recognised where there is something to read", () => {
    hepsi(["özetle", "dosyayı özetler misin", "bu belgelerin özetini çıkar", "kısaca özet geç"], "ozetle", DOSYA);
    hepsi(["süreleri çıkar", "dosyadaki tarihleri listele", "belgelerde hangi süreler var"], "takvim", DOSYA);
    hepsi(["eksik belge var mı", "eksikleri bul", "dosyada ne eksik"], "eksik", DOSYA);
    hepsi(["bu iki sözleşmeyi karşılaştır", "aradaki farkları bul"], "karsilastir", DOSYA);
    hepsi(["belgelerde kefalet konusunu ara", "klasörde ibraname ara"], "arastir", DOSYA);
    hepsi(["emsal karar bul", "kira tespiti için yargıtay kararı ara", "içtihat araştır"], "emsal", DOSYA);
    hepsi(["Belgedeki süreleri çıkar"], "takvim", { ...SAYFA, belgeSayisi: 1 });
    hepsi(["bu belgeyi özetle"], "ozetle", { ...SAYFA, belgeSayisi: 1 });
  });

  it("with nothing to read, or about the conversation itself, it stays a question", () => {
    hepsi(["özetle", "süreleri çıkar", "KVKK'yı özetler misin", "emsal karar bul"], null);
    hepsi(["konuşmayı özetle", "yukarıdaki cevabı özetle", "TBK 344'ü özetle ve örnek ver lütfen"], null, DOSYA);
  });

  it("reviewing needs a paper that is open or attached", () => {
    hepsi(["taslağı gözden geçir", "dilekçeyi kontrol et"], "gozden", { ...SAYFA, taslak: true });
    hepsi(["dilekçeyi kontrol et"], null);
  });

  it("an open draft or a revision asks for no new paper", () => {
    expect(isi("dilekçe yaz", { ...SAYFA, taslak: true })).toBeNull();
    expect(isi("dilekçeyi daha kısa yaz", { ...SAYFA, konusma: true })).toBeNull();
    expect(isi("yeni bir dilekçe yaz", { ...SAYFA, konusma: true })).toBe("dilekce");
  });

  it("only offers a job that exists here, and reads only the start and end of a pasted text", () => {
    expect(isi("emsal karar bul", { ...DOSYA, isler: ISLER })).toBeNull();
    const yapistirilan = `Aşağıdaki yazıyı inceler misin.\n${"Taraflar sözleşme hazırlayalım demiştir. ".repeat(20)}\nSence haklılar mı`;
    expect(isi(yapistirilan)).toBeNull();
    expect(isi(`${"Kiracı üç aydır kira ödemiyor ve uyarılara cevap vermiyor. ".repeat(12)}\nBuna göre ihtarname hazırla`)).toBe("dilekce");
  });
});

describe("2.24: the topic inside a precedent request", () => {
  it("what is more than the command is the topic, whole as typed", () => {
    for (const y of ["ihtiyaç nedeniyle tahliye için emsal karar bul", "araç değer kaybı", "Yargıtay'da fazla mesai ispatı emsal ara"]) expect(emsalKonusu(y)).toBe(y);
  });
  it("the command alone has no topic", () => {
    for (const y of ["", "/emsal", "emsal karar bul", "Emsal ara", "bu dosya için emsal kararlar bulur musun", "içtihat araştır", "lütfen Yargıtay kararı getirin"]) expect(emsalKonusu(y)).toBe("");
  });
});

describe("2.24: several paragraphs or a section asked of the open paper, with nothing selected", () => {
  const KAGITTA: IstekOrtami = { ...DOSYA, taslak: true, isler: [...DOSYA.isler, "duzenle"] };
  it("is an edit", () => {
    hepsi(["2. ve 3. paragrafı birleştir", "2-4. paragrafları sadeleştir", "1., 2. ve 3. paragrafları kısalt", "son iki paragrafı sil", "sonuç ve isteme faiz talebimizi de ekle", "deliller bölümüne tanık listesi ekle", "netice ve talep kısmını düzelt", "3. paragrafı ikiye böl"], "duzenle", KAGITTA);
  });
  it("another job with the same words stays that job, and a question stays a question", () => {
    expect(isi("delilleri çıkar", KAGITTA)).not.toBe("duzenle");
    expect(isi("sonuç ve isteme ne eklenmeli?", KAGITTA)).not.toBe("duzenle");
  });
});
