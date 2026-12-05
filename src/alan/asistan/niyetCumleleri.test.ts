import { describe, expect, it } from "vitest";
import { istekAnla, soruyaDonus, type IstekOrtami } from "./istekAnla";

/**
 * 2.32: what one sentence of a lawyer means: a question, a new paper, a change of the open paper, or a record to enter.
 * Made-up sentences only. "sor" = the sentence goes to the model as a question.
 */
const ISLER = ["ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "dilekce", "eposta", "rapor"] as const;
const SAYFA: IstekOrtami = { dosya: false, belgeSayisi: 0, taslak: false, konusma: false, isler: ISLER, bugun: "2026-12-05" };
const DOSYA: IstekOrtami = { ...SAYFA, dosya: true, isler: [...ISLER, "emsal"] };
const KAGIT: IstekOrtami = { ...DOSYA, taslak: true, isler: [...DOSYA.isler, "duzenle"] };
const SECILI: IstekOrtami = { ...KAGIT, secim: true };
const SOZDEN_SONRA: IstekOrtami = { ...KAGIT, konusma: true, sozSonrasi: true };
const KAGITTAN_SONRA: IstekOrtami = { ...KAGIT, konusma: true };
const SUNULU: IstekOrtami = { ...DOSYA, taslak: true };

const isi = (y: string, o: IstekOrtami) => istekAnla(y, o)?.is ?? "sor";
const hepsi = (liste: readonly string[], beklenen: string, o: IstekOrtami) => { for (const y of liste) expect(isi(y, o), y).toBe(beklenen); };

describe("a question stays a question", () => {
  it("asking whether to write is not asking to write", () => {
    for (const o of [SAYFA, DOSYA, KAGIT]) {
      hepsi(["dilekçe yazalım mı?", "ihtarname çekelim mi sence?", "cevap dilekçesi hazırlayalım mı yoksa bekleyelim mi", "dilekçeyi kısaltalım mı?", "faiz talebi de ekleyelim mi?"], "sor", o);
    }
  });
  it("questions about the open paper", () => {
    hepsi(["bu dilekçe yeterli mi", "faiz talebi de eklenebilir mi", "karşı tarafın dilekçesine ne diyebiliriz", "sonuç ve isteme ne eklenmeli?", "dilekçeyi nasıl kısaltırım", "faiz talebi ekleyebilir miyiz?"], "sor", KAGIT);
    hepsi(["belgeyi değiştirme, ne eksik söyle", "taslağı bozma sadece hukuki riski anlat", "dilekçeye bir şey ekleme, yalnız açıkla"], "sor", KAGIT);
    hepsi(["dilekçeye bir şey ekleme, yalnız açıkla"], "sor", SECILI);
  });
  it("after an answer in words, “daha kısa yaz” means that answer, unless the paper is named", () => {
    hepsi(["daha kısa yaz", "kısalt", "daha sade anlat", "bu cevabı kısalt", "yanıtını kısalt"], "sor", SOZDEN_SONRA);
    hepsi(["dilekçeyi kısalt", "faiz talebi ekle", "belgeyi daha resmi yap"], "duzenle", SOZDEN_SONRA);
    hepsi(["daha kısa yaz", "kısalt"], "duzenle", KAGITTAN_SONRA);
  });
  it("reading something out of a paper, or filing it away, is not an edit", () => {
    hepsi(["sözleşmeyi incele ve riskli maddeleri çıkar"], "gozden", KAGIT);
    hepsi(["dilekçedeki olayların kronolojisini çıkar"], "rapor", KAGIT);
    hepsi(["belgedeki isimleri çıkar", "bu belgeyi dosyaya ekle", "bu dilekçeyi sil", "belgenin tamamını sil", "dilekçede faiz talebi var mı", "bu paragrafı bana açıkla"], "sor", KAGIT);
    hepsi(["dilekçeden faiz talebini çıkar", "dilekçedeki faiz talebini sil"], "duzenle", KAGIT);
  });
  it("a filed paper is not edited", () => {
    hepsi(["3. paragrafı kısalt", "daha sert yaz", "faiz talebi ekle"], "sor", SUNULU);
  });
});

describe("a change asked of the open paper is an edit", () => {
  it("rewording the whole paper", () => {
    hepsi(["kısalt", "daha sert yaz", "güçlendir", "daha akıcı hale getir", "tüm belgeyi sadeleştir", "dilekçenin dilini daha resmi yap", "imza bloğunu düzelt", "başlığı değiştir", "yazım hatalarını düzelt", "KISALT SUNU COK UZUN OLMUS", "daha iyi yap", "dilekçeyi tekrar yaz"], "duzenle", KAGIT);
  });
  it("adding and removing, where a part of the paper is meant", () => {
    hepsi(["faiz talebi ekle", "vekalet ücreti talebi de ekle", "dilekçeye ihtiyati tedbir talebi ekle", "bu dilekçeye masraf talebi ekle", "dilekçeye cevap süresini uzatma talebi ekle", "Drive'dan aldığım dilekçedeki faiz talebini kaldır", "bunu da ekle", "ikincisini çıkar", "bu cümleyi sil"], "duzenle", KAGIT);
    hepsi(["bunu belgeye koy", "az önceki cevabı dilekçeye ekle"], "duzenle", SOZDEN_SONRA);
  });
  it("adding something short means the paper; fetching or attaching does not", () => {
    hepsi(["faiz ekle", "tanık listesi ekle", "yargılama giderlerini ekle", "görev ve yetki itirazı ekle", "ödeme için 7 günlük süre ekle", "ödeme süresi ekle"], "duzenle", KAGIT);
    hepsi(["emsal karar ekle", "belge ekle", "ek ekle", "kaynak ekle", "daha kısa olsun mu"], "sor", KAGIT);
    hepsi(["cevap süresini takvime ekle", "21.12.2026 süre ekle", "süreyi kaydet"], "kayit", KAGIT);
  });
  it("with words selected", () => {
    hepsi(["faiz talebi ekle", "bunu da ekle", "ikincisini çıkar", "bu cümleyi sil", "güçlendir", "daha akıcı hale getir", "sil"], "duzenle", SECILI);
    hepsi(["süreleri çıkar", "tarihleri çıkar", "bu ne demek", "özet çıkar"], "sor", SECILI);
  });
});

describe("a new paper", () => {
  it("is asked in more words, with typing mistakes too", () => {
    for (const o of [SAYFA, DOSYA]) hepsi(["dilekç yaz", "vekaletname örneği lazım", "tehiri icra talebi yaz", "satış talebi hazırla", "haciz talebi yaz", "kvkk aydınlatma metni hazırla", "hukuki mütalaa yaz", "feragatname yaz", "azilname hazırla"], "dilekce", o);
  });
  it("ordinary requests that mention UYAP, a term or a cancellation are still a paper", () => {
    hepsi(["beyan dilekçesi yaz, süresinde mahkemeye sun", "Davadan vazgeçtim, feragat dilekçesi yaz", "UYAP'tan indirdiğim karara karşı istinaf dilekçesi hazırla"], "dilekce", DOSYA);
    hepsi([`UYAP üzerinden gelen yazı aşağıdadır. ${"Tarafınıza tebliğ olunur ve gereği rica olunur. ".repeat(12)} Buna karşı beyan dilekçesi hazırla`], "dilekce", DOSYA);
  });
  it("beside an open paper another one is asked for in words that say another", () => {
    hepsi(["bir tane de tahliye taahhütnamesi hazırla", "ayrı bir ihtarname hazırla", "başka bir dilekçe yaz", "yeni bir dilekçe yaz"], "dilekce", KAGIT);
    hepsi(["dilekçe yaz", "müvekkile ihtarname yaz"], "sor", KAGIT);
  });
});

describe("reading jobs and precedent", () => {
  it("what names the file is read from the file, a paper open or not", () => {
    hepsi(["dosyayı özetle"], "ozetle", KAGIT);
    hepsi(["dosyadaki süreleri çıkar"], "takvim", KAGIT);
    hepsi(["dosyadaki eksikleri bul"], "eksik", KAGIT);
    hepsi(["belgelerde tebligat tarihini ara"], "arastir", KAGIT);
    hepsi(["süreleri çıkar", "özetle"], "sor", KAGIT);
  });
  it("putting every date in the calendar starts with reading them", () => {
    hepsi(["belgelerdeki süreleri takvime ekle", "dosyadaki tarihleri takvime işle"], "takvim", DOSYA);
    hepsi(["bu pdf'te ne yazıyor özetle"], "ozetle", { ...SAYFA, belgeSayisi: 2 });
  });
  it("the courts a lawyer names", () => {
    hepsi(["boşanmada nafaka emsal bulur musun", "AYM kararı bul ifade özgürlüğü", "Hukuk Genel Kurulu kararı bul", "İBK kararı ara kira", "Anayasa Mahkemesi kararı ara"], "emsal", DOSYA);
  });
});

describe("a record to enter opens its form, with what the sentence says", () => {
  const kayit = (y: string, o: IstekOrtami = DOSYA) => { const a = istekAnla(y, o); return a?.is === "kayit" ? a.kayit : null; };

  it("the kind of record", () => {
    const beklenen: readonly [string, string][] = [
      ["cevap süresini takvime ekle", "Süre"], ["istinaf süresini 2 hafta olarak kaydet", "Süre"], ["süre ekle", "Süre"],
      ["15 Aralık 2026 duruşma ekle", "Duruşma"], ["duruşmayı takvime ekle", "Duruşma"], ["yarına görev ekle: müvekkili ara", "Görev"],
      ["2500 TL harç masrafı ekle", "Masraf"], ["duruşma masrafı ekler misin", "Masraf"], ["dosyaya not ekle: karşı taraf sulh istiyor", "Not"],
      ["duruşma notu ekle", "Not"], ["not al: tanık Ayşe aranacak", "Not"], ["yeni müvekkil oluştur: Kurgu İnşaat A.Ş.", "Müvekkil"],
      ["haftaya perşembe saat 10:00 toplantı ekle", "Toplantı"], ["tahsilat kaydet", "Tahsilat"], ["yeni dosya aç", "Dosya"],
    ];
    for (const [y, k] of beklenen) expect(kayit(y)?.kalem, y).toBe(k);
    expect(kayit("görev ekle", SAYFA)?.kalem).toBe("Görev");
    expect(kayit("yarın görev ekle", KAGIT)?.kalem).toBe("Görev");
  });

  it("fills in only what the sentence says", () => {
    expect(kayit("yarına görev ekle: müvekkili ara")).toEqual({ kalem: "Görev", metin: "müvekkili ara", tarih: "2026-12-06" });
    expect(kayit("15 Aralık 2026 duruşma ekle")).toEqual({ kalem: "Duruşma", tarih: "2026-12-15" });
    expect(kayit("3 Ocak duruşma ekle saat 9.30 kaydet")).toEqual({ kalem: "Duruşma", tarih: "2027-01-03", saat: "09:30" });
    expect(kayit("haftaya perşembe saat 10:00 toplantı ekle")).toEqual({ kalem: "Toplantı", tarih: "2026-12-10", saat: "10:00" });
    expect(kayit("18.12.2026 saat 14'te toplantı ekle")).toEqual({ kalem: "Toplantı", tarih: "2026-12-18", saat: "14:00" });
    expect(kayit("2.500,50 TL harç masrafı ekle")).toEqual({ kalem: "Masraf", tutar: "2.500,50", aciklama: "harç masrafı" });
    expect(kayit("dosyaya not ekle: karşı taraf sulh istiyor.\nHaftaya aranacak.")).toEqual({ kalem: "Not", metin: "karşı taraf sulh istiyor.\nHaftaya aranacak." });
    expect(kayit("cevap süresini takvime ekle")).toEqual({ kalem: "Süre" });
    expect(kayit("21.12.2026 cevap süresini takvime ekle")).toEqual({ kalem: "Süre", tarih: "2026-12-21" });
  });

  it("words of a petition are not records", () => {
    for (const y of ["yargılama giderlerini ekle", "görev ve yetki itirazı ekle", "ödeme için 7 günlük süre ekle", "ek süre ekle", "zamanaşımı savunması olarak not ekle"]) expect(kayit(y), y).toBeNull();
  });

  it("never from a question, a refusal, a paper or a pasted text", () => {
    for (const y of ["duruşma nasıl eklenir", "görev ekleyelim mi?", "not ekleme", "bu dilekçeye masraf talebi ekle", "dilekçeye cevap süresini uzatma talebi ekle", "sözleşmeye gecikme cezası maddesi ekle", "masraf ekleyebilir miyiz", "cevap süresi ne zaman bitiyor", "duruşma zaptını ekle", "müvekkil bilgilerini ekle", "toplantı tutanağı ekle", `${"Taraflar toplantı yapmıştır. ".repeat(10)} toplantı ekle`]) {
      expect(kayit(y, DOSYA), y).toBeNull();
      expect(kayit(y, KAGIT), y).toBeNull();
    }
  });
});

describe("“no, I only asked”", () => {
  it("is heard", () => {
    for (const y of [
      "hayır, onu demedim, sadece soruyorum",
      "hayır sadece soru sordum",
      "yok, sadece anlat",
      "onu demedim",
      "onu demek istemedim",
      "hayır, onu demek istemedim",
      "yanlış anladın, sadece soruyorum",
      "yok, yanlış anladınız",
      "dilekçe istemiyorum, sadece soruyorum",
      "belge yazma, sadece açıkla",
      // 2.34 heard these: a sentence that opens with the take-back and goes on talking
      "sadece soruyorum, kira artışı nasıl olur",
      "hayır, sadece soruyorum: dilekçe nasıl yazılır?",
      "hayır sadece soruyorum teşekkürler",
      "sadece anlat bana",
      "onu demedim, ne zaman biter",
    ]) expect(soruyaDonus(y), y).toBe(true);
    for (const y of [
      "cevap dilekçesi yaz",
      "hayır işleri vakfı için dilekçe yaz",
      "faiz de iste",
      "onu demedim, ihtarname yaz",
      "yanlış anlaşılmayı gideren bir yazı yaz",
      "dilekçede bunu istemiyorum, o paragrafı sil",
      "müvekkil onu demek istemedim diyor, cevap yaz",
      "yanlış anladın, ihtarname yaz",
      "hayır onu demedim yanlış anladın sadece soruyorum bir de şunu ekle",
    ]) expect(soruyaDonus(y), y).toBe(false);
  });
});
