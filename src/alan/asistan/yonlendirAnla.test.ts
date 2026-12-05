import { describe, expect, it } from "vitest";
import { hesapTanimi } from "../hesap/sorguKatalog";
import { HESAP_YERLERI, yonlendirAnla } from "./yonlendirAnla";

/**
 * 2.34: a plain question that the program has a safer place for. A decision asked for belongs to İçtihat; a sum or a last
 * day belongs to the calculators. The answer still comes; the place is offered under it. Made-up sentences only.
 */
const nereye = (y: string) => {
  const a = yonlendirAnla(y);
  return a === null ? "yok" : a.tur === "hesap" ? a.id : a.tur;
};

describe("a decision asked for", () => {
  it("offers İçtihat with the topic, not the command words", () => {
    const beklenen: readonly [string, string][] = [
      ["Kira tespit davasında emsal karar bul", "Kira tespit davasında"],
      ["boşanmada nafaka emsal bulur musun", "boşanmada nafaka"],
      ["AYM kararı bul ifade özgürlüğü", "AYM ifade özgürlüğü"],
      ["ecrimisil konusunda Yargıtay kararı var mı", "ecrimisil"],
      ["işe iade için emsal karar var mı?", "işe iade"],
      ["emsal karar bul", ""],
    ];
    for (const [y, konu] of beklenen) expect(yonlendirAnla(y), y).toEqual({ tur: "ictihat", konu });
  });

  it("not for words that only mention a decision or a comparable rent", () => {
    for (const y of ["emsal karar nasıl aranır", "emsal kira bedeli nedir", "bu kararı özetle", "emsal karar ekle", "Yargıtay bu konuda ne düşünür sence"]) expect(nereye(y), y).toBe("yok");
  });
});

describe("a sum asked for", () => {
  it("offers the calculator of that sum", () => {
    const beklenen: readonly [string, string][] = [
      ["kıdem tazminatını hesapla", "kidem"],
      ["kıdem ve ihbar tazminatı hesaplar mısın", "iscilik-paketi"],
      ["işçilik alacaklarını hesapla", "iscilik-paketi"],
      ["ihbar tazminatı ne kadar eder", "ihbar"],
      ["fazla mesai alacağı ne kadar", "fazlamesai"],
      ["yıllık izin ücretini hesapla", "yillikizin"],
      ["icra takibinde tahsil harcı oranı kaçtır?", "tahsil-harci"],
      ["150.000 TL için peşin harç ne kadar", "harc"],
      ["tapu harcını hesapla", "tapuharci"],
      ["icra vekalet ücreti ne kadar", "icra-vekalet"],
      ["karşı vekâlet ücretini hesapla", "karsi-vekalet"],
      ["vekalet ücreti kaç TL olur", "vekalet"],
      ["gider avansı ne kadar", "gider"],
      ["güncel yasal faiz oranı nedir", "faiz-kismi"],
      ["100.000 TL için ticari faiz hesapla", "faiz-kismi"],
      ["kira artışını hesapla", "kiraartisi"],
      ["arabuluculuk ücreti kaç lira", "arabuluculuk-dilimli"],
      ["damga vergisi ne kadar", "damga"],
      ["netten brüte bordro hesapla", "nettenbrute"],
      ["miras payını hesaplar mısın", "miras"],
      ["araç değer kaybını hesapla", "degerkaybi"],
      ["ecrimisil hesapla", "ecrimisil"],
      ["ceza dava zamanaşımını hesapla", "davazamanasimi"],
      ["tahliye süresini hesapla", "tahliye"],
    ];
    for (const [y, id] of beklenen) expect(nereye(y), y).toBe(id);
  });

  it("every calculator it can name is in the catalogue", () => {
    for (const id of HESAP_YERLERI) expect(hesapTanimi(id), id).toBeDefined();
  });
});

describe("a last day asked for", () => {
  it("offers the deadline calculation", () => {
    for (const y of ["15 gün sonra son gün ne olur", "cevap süresi ne zaman bitiyor", "istinaf süresini hesapla", "tebliğ 01.12.2026, son gün hangi gün", "2 hafta sonra hangi güne denk gelir"]) expect(nereye(y), y).toBe("sure");
  });
});

describe("an ordinary question is left alone", () => {
  it("law questions, how-questions and drafting words offer nothing", () => {
    for (const y of [
      "Kira alacaklarında zamanaşımı süresi kaç yıldır?",
      "Elektronik tebligatta süre ne zaman başlar?",
      "İşçilik alacağı davasından önce arabuluculuk zorunlu mu, hangi alacaklar dışarıda kalır?",
      "kıdem tazminatı nasıl hesaplanır",
      "kıdem tazminatı için hangi belgeler gerekir",
      "kıdem tazminatı davası ne kadar sürer",
      "dilekçedeki faiz hesabını kontrol et",
      "bilirkişi hesaplamasında hata var mı",
      "faiz talebimiz ne kadar güçlü",
      "hesapla",
      "bu dosyayı özetle",
      `${"Taraflar arasında sözleşme vardır ve kıdem tazminatı konuşulmuştur. ".repeat(6)}kıdem tazminatını hesapla`,
    ]) expect(nereye(y), y).toBe("yok");
  });
});
