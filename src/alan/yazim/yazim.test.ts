import { describe, expect, it } from "vitest";
import { cokluAd, eposta, esasNo, isMetni, kayitNo, kisiAdi, konu, listeDegeri, mahkemeAdi, sirketAdi, sorumluKisa, tarafAdi, telefon } from "./index";

type Ornek = [girdi: string, beklenen: string | null];

function tablo(ad: string, f: (g: string) => { deger: string; degisti: boolean; soru?: string; birakildi?: string }, ornekler: Ornek[]) {
  describe(ad, () => {
    it.each(ornekler)("%j", (girdi, beklenen) => {
      const s = f(girdi);
      if (beklenen === null) {
        expect(s.soru, "no rule asks a question any more").toBeUndefined();
        expect(s.birakildi, "kept as typed, with its kind").toBeTruthy();
        expect(s.deger).toBe(girdi);
        expect(s.degisti).toBe(false);
        return;
      }
      expect(s.soru).toBeUndefined();
      expect(s.deger).toBe(beklenen);
      expect(s.degisti).toBe(girdi !== beklenen);
      // a second run changes nothing
      const yine = f(s.deger);
      expect(yine.deger).toBe(s.deger);
      expect(yine.degisti).toBe(false);
    });
  });
}

tablo("kisiAdi", kisiAdi, [
  ["NUMAN ÖZBEY", "Numan Özbey"],
  ["numan  özbey", "Numan Özbey"],
  ["  Numan Özbey ", "Numan Özbey"],
  ["İBRAHİM IŞIK", "İbrahim Işık"],
  ["IĞDIR ÇELİK", "Iğdır Çelik"],
  ["ŞİŞLİ ÜNAL", "Şişli Ünal"],
  ["ayşe yılmaz", "Ayşe Yılmaz"],
  ["Ayşe Yılmaz", "Ayşe Yılmaz"],
  ["MEHMET ALİ KAYA", "Mehmet Ali Kaya"],
  ["ahmet'in", "Ahmet'in"],
  ["A. YILMAZ", "A. Yılmaz"],
  ["TAŞ KASAP", "Taş Kasap"],
  ["SERHAT ATEŞCİDİR", "Serhat Ateşcidir"],
  ["ORHAN CERTEL", "Orhan Certel"],
  ["KAMİL DÖN", "Kamil Dön"],
  ["Gökçe Coşkuner Bayram", "Gökçe Coşkuner Bayram"],
  ["", ""],
  ["1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL 3- KAMİL DÖN", "Serhat Ateşcidir; Orhan Certel; Kamil Dön"],
  ["1) Ali Veli 2) Ayşe Fatma", "Ali Veli; Ayşe Fatma"],
  ["NURAN GÜRSES-MURAT DEMİREL", "Nuran Gürses-Murat Demirel"],
  ["CAFER SERVİ-USA", "Cafer Servi-Usa"],
  ["Ayşe Kaya - Mehmet Kaya", "Ayşe Kaya; Mehmet Kaya"],
  ["Ali Veli ve Ayşe Veli", null],
  ["ALİ VELİ VE AYŞE VELİ", null],
  ["Ali Veli / Ayşe Veli", "Ali Veli; Ayşe Veli"],
  ["Ali Veli & Ayşe Veli", null],
  ["Ali Veli; Ayşe Veli", "Ali Veli; Ayşe Veli"],
  ["APS", "APS"],
  ["ALİ", "ALİ"],
  ["ADF KAYA", "ADF Kaya"],
  ["CNC USTA", "CNC Usta"],
  ["EDA NUR ŞEN", "Eda Nur Şen"],
  ["WILLIAM TAYLOR", "William Taylor"],
  ["WILLIAM SMITH", "William Smith"],
  ["MICHAEL KING", "Michael King"],
  ["ELIF KING", "Elif King"],
  ["IŞIK ISITMA", "Işık Isıtma"],
  ["ILGAZ", "Ilgaz"],
  ["ILGAZ SMITH", "Ilgaz Smith"],
]);

tablo("sirketAdi", sirketAdi, [
  ["MARBEL MERMER LTD ŞTİ", "Marbel Mermer Ltd. Şti."],
  ["Marbel Mermer Limited Şirketi", "Marbel Mermer Ltd. Şti."],
  ["marbel mermer ltd. şti.", "Marbel Mermer Ltd. Şti."],
  ["Marbel Mermer Ltd.Şti.", "Marbel Mermer Ltd. Şti."],
  ["KAÇMAZ GRUP", "Kaçmaz Grup"],
  ["ÖZ-AY İNŞAAT A.Ş", "Öz-Ay İnşaat A.Ş."],
  ["ÖZAY İNŞAAT AŞ", "Özay İnşaat A.Ş."],
  ["Özay İnşaat Anonim Şirketi", "Özay İnşaat A.Ş."],
  ["ARSAN SANAYİ VE TİCARET LİMİTED ŞİRKETİ", "Arsan San. ve Tic. Ltd. Şti."],
  ["Arsan San. VE Tic. Ltd. Şti.", "Arsan San. ve Tic. Ltd. Şti."],
  ["Arsan Sanayi ve Ticaret A.Ş.", "Arsan San. ve Tic. A.Ş."],
  ["YILDIZ GIDA SAN. TİC. LTD. ŞTİ.", "Yıldız Gıda San. Tic. Ltd. Şti."],
  ["DEMİR İÇİN YAPI LTD ŞTİ", "Demir için Yapı Ltd. Şti."],
  ["Kuzey ile Güney Turizm A.Ş.", "Kuzey ile Güney Turizm A.Ş."],
  ["Abc Gıda A.Ş.", "Abc Gıda A.Ş."],
  ["Kılıç KMB Ltd. Şti.", "Kılıç KMB Ltd. Şti."],
  ["IŞIK HOLDING A.Ş.", "Işık Holding A.Ş."],
  ["Işık Holding A.Ş.", "Işık Holding A.Ş."],
  ["", ""],
  ["ADF MÜHENDİSLİK", "ADF Mühendislik"],
  ["BORSAN CNC SANAYİ", "Borsan CNC Sanayi"],
  ["BORSAN CNC SANAYİ VE TİCARET", "Borsan CNC Sanayi ve Ticaret"],
  ["BORSAN SANAYİ VE TİCARET ANONİM ŞİRKETİ", "Borsan San. ve Tic. A.Ş."],
  ["Borsan Sanayi", "Borsan Sanayi"],
  ["Ankara Ticaret Odası", "Ankara Ticaret Odası"],
  ["KMB İNŞAAT", "KMB İnşaat"],
  ["APS GRUP", "APS Grup"],
  ["ALİ GIDA", "Ali Gıda"],
  ["CHINAWAY", "Chinaway"],
  ["CHINAWAY GLOBAL LTD ŞTİ", "Chinaway Global Ltd. Şti."],
  ["SKYWAY TECH İNŞAAT", "Skyway Tech İnşaat"],
  ["ELITE İNŞAAT", "Elite İnşaat"],
  ["INTERNATIONAL TRADING LTD", "International Trading Ltd."],
  ["WILLIAM SMITH LTD ŞTİ", "William Smith Ltd. Şti."],
  ["IŞIK ISITMA LTD ŞTİ", "Işık Isıtma Ltd. Şti."],
  ["ILGAZ LTD ŞTİ", "Ilgaz Ltd. Şti."],
  ["Ali Gıda A.Ş. / Veli Gıda A.Ş.", "Ali Gıda A.Ş.; Veli Gıda A.Ş."],
  ["1- Ali Gıda A.Ş. 2- Veli Gıda A.Ş.", "Ali Gıda A.Ş.; Veli Gıda A.Ş."],
]);

tablo("tarafAdi", tarafAdi, [
  ["MARBEL MERMER", "Marbel Mermer"],
  ["TAŞ KASAP", "Taş Kasap"],
  ["KAÇMAZ GRUP", "Kaçmaz Grup"],
  ["NUMAN ÖZBEY", "Numan Özbey"],
  ["MARBEL MERMER LİMİTED ŞİRKETİ", "Marbel Mermer Ltd. Şti."],
  ["İSTANBUL BÜYÜKŞEHİR BELEDİYESİ", "İstanbul Büyükşehir Belediyesi"],
  ["TÜRKİYE İŞ BANKASI A.Ş.", "Türkiye İş Bankası A.Ş."],
  ["ANKARA ÜNİVERSİTESİ", "Ankara Üniversitesi"],
  ["EĞİTİM-SEN SENDİKASI", "Eğitim-Sen Sendikası"],
  ["Kızılay Derneği", "Kızılay Derneği"],
  ["TÜRK HAVA KURUMU VAKFI", "Türk Hava Kurumu Vakfı"],
  ["Gebze Kooperatifi", "Gebze Kooperatifi"],
  ["1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL 3- KAMİL DÖN", "Serhat Ateşcidir; Orhan Certel; Kamil Dön"],
  ["NURAN GÜRSES-MURAT DEMİREL", "Nuran Gürses-Murat Demirel"],
  ["CAFER SERVİ-USA", "Cafer Servi-Usa"],
  ["Ali Veli ve Ayşe Veli", null],
]);

tablo("mahkemeAdi", mahkemeAdi, [
  ["İSTANBUL ANADOLU 21. SULH HUKUK MAHKEMESİ", "İstanbul Anadolu 21. Sulh Hukuk Mahkemesi"],
  ["Büyükçekmece 8. Asliye Hukuk Mahkemesi", "Büyükçekmece 8. Asliye Hukuk Mahkemesi"],
  ["İSTANBUL 23. İŞ MAHKEMESİ", "İstanbul 23. İş Mahkemesi"],
  ["istanbul 23 iş mah.", "İstanbul 23. İş Mahkemesi"],
  ["ISTANBUL 23 IS MAHKEMESI", "İstanbul 23. İş Mahkemesi"],
  ["İst. 13. İş Mah.", "İstanbul 13. İş Mahkemesi"],
  ["İstanbul 13 İş Mhk.", "İstanbul 13. İş Mahkemesi"],
  ["2. İş Mahkemesi", "2. İş Mahkemesi"],
  ["2 İŞ MAHKEMESİ", "2. İş Mahkemesi"],
  ["2.İş Mahkemesi", "2. İş Mahkemesi"],
  ["Bakırköy 15. İş Mah.", "Bakırköy 15. İş Mahkemesi"],
  ["BAM 12. Hukuk Dairesi", "BAM 12. Hukuk Dairesi"],
  ["bam 12. hukuk dairesi", "BAM 12. Hukuk Dairesi"],
  ["İstanbul BAM 12. Hukuk Dairesi", "İstanbul BAM 12. Hukuk Dairesi"],
  ["Yargıtay 9. Hukuk Dairesi", "Yargıtay 9. Hukuk Dairesi"],
  ["YARGITAY 9. HUKUK DAİRESİ", "Yargıtay 9. Hukuk Dairesi"],
  ["Yargıtay 21. Hukuk Dai.", "Yargıtay 21. Hukuk Dairesi"],
  ["Kadıköy 3. Asl. Tic. Mah.", "Kadıköy 3. Asliye Ticaret Mahkemesi"],
  ["ŞİŞLİ 1. ASL. HUK. MAH.", "Şişli 1. Asliye Hukuk Mahkemesi"],
  ["Ankara 5. İcra Dairesi", "Ankara 5. İcra Dairesi"],
  ["ANKARA 5. İCRA DAİRESİ", "Ankara 5. İcra Dairesi"],
  ["Ankara 3. İcra Hukuk Mahkemesi", "Ankara 3. İcra Hukuk Mahkemesi"],
  ["Ankara Cumhuriyet Başsavcılığı", "Ankara Cumhuriyet Başsavcılığı"],
  ["ANKARA CUMHURİYET BAŞSAVCILIĞI", "Ankara Cumhuriyet Başsavcılığı"],
  ["İstanbul 5. Ağır Ceza Mahkemesi", "İstanbul 5. Ağır Ceza Mahkemesi"],
  ["istanbul 5 agir ceza mahkemesi", "İstanbul 5. Ağır Ceza Mahkemesi"],
  ["İzmir 2. Tüketici Mahkemesi", "İzmir 2. Tüketici Mahkemesi"],
  ["IZMIR 2 TUKETICI MAHKEMESI", "İzmir 2. Tüketici Mahkemesi"],
  ["Iğdır Asliye Hukuk Mahkemesi", "Iğdır Asliye Hukuk Mahkemesi"],
  ["IĞDIR ASLİYE HUKUK MAHKEMESİ", "Iğdır Asliye Hukuk Mahkemesi"],
  ["ISPARTA 1. SULH CEZA HAKİMLİĞİ", "Isparta 1. Sulh Ceza Hakimliği"],
  ["Çankaya 4. Aile Mahkemesi", "Çankaya 4. Aile Mahkemesi"],
  ["İstanbul Anadolu 4. İdare Mahkemesi", "İstanbul Anadolu 4. İdare Mahkemesi"],
  ["İstanbul 1. SHM", "İstanbul 1. SHM"],
  ["Bölge Adliye Mahkemesi XII. Hukuk Dairesi", "Bölge Adliye Mahkemesi XII. Hukuk Dairesi"],
  ["Danıştay 6. Daire", "Danıştay 6. Daire"],
  ["Gebze 2. Asliye Ceza Mahkemesi", "Gebze 2. Asliye Ceza Mahkemesi"],
  ["", ""],
]);

tablo("esasNo", esasNo, [
  ["2025 / 385 E.", "2025/385"],
  ["2025/385", "2025/385"],
  ["2025/385 E", "2025/385"],
  ["E. 2025/385", "2025/385"],
  ["2025/385 Esas", "2025/385"],
  ["Esas No: 2025/385", "2025/385"],
  ["K. 2026/12", "2026/12"],
  ["2026/12 Karar", "2026/12"],
  ["2025-385", "2025/385"],
  ["2025 /385", "2025/385"],
  ["2025/ 385 E.", "2025/385"],
  ["2025/0385", "2025/0385"],
  ["", ""],
  ["2025/385 E. 2026/12 K.", null],
  ["2023/23587 Sor No", "2023/23587"],
  ["385", null],
  ["25/385", null],
  ["2025/385 İstanbul 3. İş", null],
]);

tablo("konu", konu, [
  ["ALACAK (İŞÇİ İLE İŞVEREN İLİŞKİSİNDEN KAYNAKLANAN)", "Alacak (işçi ile işveren ilişkisinden kaynaklanan)"],
  ["Alacak (İşçi İle İşveren İlişkisinden Kaynaklanan)", "Alacak (işçi ile işveren ilişkisinden kaynaklanan)"],
  ["Alacak (işçi ile işveren ilişkisinden kaynaklanan)", "Alacak (işçi ile işveren ilişkisinden kaynaklanan)"],
  ["alacak davası.", "Alacak davası"],
  ["Tazminat davası.", "Tazminat davası"],
  ["BOŞANMA", "Boşanma"],
  ["TAPU İPTAL VE TESCİL", "Tapu iptal ve tescil"],
  ["İSTANBUL'DA KİRA TESPİTİ", "İstanbul'da kira tespiti"],
  ["SGK ALACAĞI", "SGK alacağı"],
  ["Kira tespiti  davası", "Kira tespiti davası"],
  ["Menfi tespit", "Menfi tespit"],
  ["Ortaklığın giderilmesi (izale-i şuyu)", "Ortaklığın giderilmesi (izale-i şuyu)"],
  ["tazminat", "Tazminat"],
  ["Tapu Kaydında Düzeltim (Kayıt Düzeltim İstemli)", "Tapu kaydında düzeltim (kayıt düzeltim istemli)"],
  ["Tazminat (Maddi-Manevi Tazminat)", "Tazminat (maddi-manevi tazminat)"],
  ["Nüfus (Diğer Kayıtların Düzeltilmesi İstemli)", "Nüfus (diğer kayıtların düzeltilmesi istemli)"],
  ["Tapu İptal Ve Tescil", "Tapu iptal ve tescil"],
  ["İstanbul Boşanma Davası", "İstanbul boşanma davası"],
  ["Sivas Hafik Şahin Köyü", "Sivas Hafik Şahin Köyü"],
  ["Kira alacağı Davası (Maddi)", "Kira alacağı Davası (Maddi)"],
  ["Tazminat (Maddi Ve Manevi)", "Tazminat (maddi ve manevi)"],
  ["", ""],
]);

tablo("isMetni", isMetni, [
  ["17/11/2026 09:25 duruşması (İstanbul 13. İş Mahkemesi) (Drive incelemesi — kontrol edin)", "17.11.2026 09:25 duruşması (İstanbul 13. İş Mahkemesi)"],
  ["17.11.26 9:25 duruşma", "17.11.2026 09:25 duruşma"],
  ["2026-11-17 toplantı", "17.11.2026 toplantı"],
  ["dilekçe hazırla", "Dilekçe hazırla"],
  ["  Cevap   dilekçesi  ", "Cevap dilekçesi"],
  ["7/1/2027 tarihine kadar cevap", "07.01.2027 tarihine kadar cevap"],
  ["Müvekkille görüş (Agent)", "Müvekkille görüş"],
  ["Müvekkille görüş (Drive incelemesi)", "Müvekkille görüş"],
  ["Bilirkişi raporunu incele", "Bilirkişi raporunu incele"],
  ["2025/385 esas dosyası", "2025/385 esas dosyası"],
  ["İş Mahkemesi'nden belge iste", "İş Mahkemesi'nden belge iste"],
  ["(Önemli) dosya", "(Önemli) dosya"],
  ["99/99/2026 geçersiz tarih", "99/99/2026 geçersiz tarih"],
  ["görüşme  yapıldı.\n  rapor bekleniyor \n\n\n\nyarın ara", "Görüşme yapıldı.\nrapor bekleniyor\n\nyarın ara"],
  ["", ""],
]);

tablo("telefon", telefon, [
  ["0532 123 45 67", "+90 532 123 45 67"],
  ["5321234567", "+90 532 123 45 67"],
  ["+905321234567", "+90 532 123 45 67"],
  ["+90 (532) 123-45-67", "+90 532 123 45 67"],
  ["0090 532 123 45 67", "+90 532 123 45 67"],
  ["905321234567", "+90 532 123 45 67"],
  ["0212 555 11 22", "+90 212 555 11 22"],
  ["+90 532 123 45 67", "+90 532 123 45 67"],
  ["", ""],
  ["532 123", null],
  ["0532 123 45 67 / 0212 555 11 22", "+90 532 123 45 67; +90 212 555 11 22"],
  ["+49 170 1234567", "+49 170 1234567"],
  ["+1 (310) 710-8662", "+1 310 710 8662"],
  ["0532 123 45 67 dahili 12", null],
]);

tablo("eposta", eposta, [
  ["Ali.Veli@Firma.COM", "ali.veli@firma.com"],
  [" ali@firma.com ", "ali@firma.com"],
  ["mailto:ali@firma.com", "ali@firma.com"],
  ["ali@firma.com, veli@firma.com", "ali@firma.com; veli@firma.com"],
  ["ali@firma.com;veli@firma.com", "ali@firma.com; veli@firma.com"],
  ["ALİ@FİRMA.COM", "ali@firma.com"],
  ["", ""],
  ["ali.firma.com", null],
  ["ali@", null],
]);

tablo("kayitNo", kayitNo, [
  ["G-0074-kk", "G-0074"],
  ["D-0347", "D-0347"],
  ["d-0347", "D-0347"],
  ["M-289", "M-0289"],
  ["M0289", "M-0289"],
  ["m 289", "M-0289"],
  ["E-0612-k2", "E-0612"],
  ["", ""],
  ["XYZ", null],
  ["12345", null],
]);

describe("listeDegeri", () => {
  const liste = ["Derdest", "Kapandı", "İstinaf"];
  it.each([
    ["derdest", "Derdest"],
    ["DERDEST", "Derdest"],
    ["Derdest", "Derdest"],
    ["kapandi", "Kapandı"],
    ["KAPANDI", "Kapandı"],
    ["istinaf", "İstinaf"],
    ["ISTINAF", "İstinaf"],
    ["  derdest ", "Derdest"],
  ])("%j", (g, b) => {
    const s = listeDegeri(g, liste);
    expect(s.deger).toBe(b);
    expect(listeDegeri(s.deger, liste).degisti).toBe(false);
  });
  it("a value outside the list is kept as typed and counted, not asked", () => {
    const s = listeDegeri("Bilinmeyen", liste);
    expect(s.soru).toBeUndefined();
    expect(s.birakildi).toBe("listeDisi");
    expect(s.deger).toBe("Bilinmeyen");
  });
});

describe("sorumluKisa", () => {
  const ekip = ["GCB", "KCD", "AYH"];
  it.each([
    ["Gökçe Coşkuner Bayram", "GCB"],
    ["gcb", "GCB"],
    ["GCB", "GCB"],
    ["G.C.B.", "GCB"],
    ["kcd", "KCD"],
    ["Ayşe Yıldız Hanım", "AYH"],
  ])("%j", (g, b) => {
    const s = sorumluKisa(g, ekip);
    expect(s?.deger).toBe(b);
    expect(sorumluKisa(s?.deger ?? "", ekip)?.degisti).toBe(false);
  });
  it("cannot be placed → null", () => {
    expect(sorumluKisa("Ahmet", ekip)).toBeNull();
    expect(sorumluKisa("Zeynep Kaya", ekip)).toBeNull();
    expect(sorumluKisa("", ekip)).toBeNull();
  });
});

describe("sorumluKisa by the team's full names", () => {
  const ekip = [
    { kisa: "AD", ad: "Asena Doğan Kalkal" },
    { kisa: "ŞK", ad: "Şelen Kolan İmir" },
    { kisa: "GCB", ad: "Gökçe Coşkuner Bayram" },
    { kisa: "AB", ad: "Ahmet Bulut" },
    { kisa: "AK", ad: "Ayşe Kaya" },
  ];
  it.each([
    ["Asena Doğan Kalkal", "AD"],
    ["ASENA  DOĞAN   KALKAL", "AD"],
    ["Şelen Kolan İmir", "ŞK"],
    ["ŞELEN KOLAN İMİR", "ŞK"],
    ["şk", "ŞK"],
    ["gcb", "GCB"],
    ["Gökçe Coşkuner Bayram", "GCB"],
  ])("%j", (g, b) => {
    expect(sorumluKisa(g, ekip)?.deger).toBe(b);
  });
  it("initials only when exactly one member fits", () => {
    expect(sorumluKisa("Ahmet Berk", ekip)?.deger).toBe("AB");
    expect(sorumluKisa("Zeynep Kaya", ekip)).toBeNull();
    expect(sorumluKisa("Ahmet Berk", [...ekip, { kisa: "AB2", ad: "Ahmet Berk" }, { kisa: "AB", ad: "Ahmet Bulut" }])?.deger).toBe("AB2");
  });
});

describe("cokluAd", () => {
  it("numbered list", () => {
    expect(cokluAd("1- SERHAT ATEŞCİDİR 2- ORHAN CERTEL 3- KAMİL DÖN")).toEqual(["Serhat Ateşcidir", "Orhan Certel", "Kamil Dön"]);
  });
  it("hyphen, ve, slash", () => {
    expect(cokluAd("NURAN GÜRSES-MURAT DEMİREL")).toEqual(["Nuran Gürses", "Murat Demirel"]);
    expect(cokluAd("Ali Veli ve Ayşe Veli")).toEqual(["Ali Veli", "Ayşe Veli"]);
    expect(cokluAd("Ali Veli / Ayşe Veli")).toEqual(["Ali Veli", "Ayşe Veli"]);
    expect(cokluAd("CAFER SERVİ-USA")).toEqual(["Cafer Servi", "USA"]);
  });
});

describe("isMetni kaynak", () => {
  it("is cut off into its own field", () => {
    const s = isMetni("17/11/2026 09:25 duruşması (İstanbul 13. İş Mahkemesi) (Drive incelemesi — kontrol edin)");
    expect(s.kaynak).toBe("Drive incelemesi");
    expect(s.deger).toBe("17.11.2026 09:25 duruşması (İstanbul 13. İş Mahkemesi)");
    expect(isMetni(s.deger).kaynak).toBeUndefined();
  });
  it("no note, no kaynak", () => {
    expect(isMetni("Dilekçe hazırla").kaynak).toBeUndefined();
  });
});

describe("Turkish casing", () => {
  it("keeps İ/ı right", () => {
    expect(kisiAdi("IĞDIR").deger).toBe("Iğdır");
    expect(kisiAdi("İZMİR").deger).toBe("İzmir");
    expect(kisiAdi("ışıl ILGAZ").deger).toBe("Işıl Ilgaz");
  });
});
