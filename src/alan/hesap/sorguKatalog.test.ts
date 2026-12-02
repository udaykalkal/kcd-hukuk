import { describe, expect, it } from "vitest";
import { herHesap, HESAP_SAYISI } from "./herHesap";
import { hesapKatalogu, hesapTanimi } from "./sorguKatalog";

/** `2.20-ENVANTER.md` §A, table by table: the tables each of the 74 calculators reads (empty: none). */
const BEKLENEN_TABLOLAR: Record<string, string[]> = {
  "faiz-kismi": ["yasal-faiz", "ticari-avans", "ttk-1530"],
  harc: ["harclar"],
  gider: ["gider-avansi"],
  vekalet: ["aaut-maktu", "aaut-dilim"],
  "karsi-vekalet": ["aaut-maktu", "aaut-dilim"],
  "arabuluculuk-dilimli": ["arabuluculuk-dilim"],
  tanik: ["tanik-ucreti"],
  damga: ["damga-vergisi"],
  "kamu-gecikme": ["gecikme-zammi-donem"],
  "icra-dosya": ["yasal-faiz", "ticari-avans", "ttk-1530", "icra-harclari"],
  "icra-vekalet": ["aaut-maktu", "aaut-dilim"],
  "tahsil-harci": ["icra-harclari"],
  "nafaka-kira": ["yasal-faiz", "ticari-avans", "ttk-1530"],
  ihale: ["damga-vergisi"],
  "sira-cetveli": [],
  bilirkisi: ["bilirkisi"],
  asgari: ["asgari-ucret", "kidem-tavani"],
  kidem: ["kidem-tavani", "sgk-parametreleri"],
  ihbar: ["sgk-parametreleri"],
  fazlamesai: [],
  haftatatili: [],
  ubgt: [],
  yillikizin: [],
  giydirilmis: [],
  bruttennete: ["gelir-vergisi", "sgk-parametreleri", "asgari-ucret"],
  nettenbrute: ["gelir-vergisi", "sgk-parametreleri", "asgari-ucret"],
  iseiade: ["sgk-parametreleri"],
  kotuniyet: ["sgk-parametreleri"],
  ayrimcilik: ["sgk-parametreleri"],
  sendikal: ["sgk-parametreleri"],
  destek: [],
  surekliisgoremezlik: [],
  sgkrucu: [],
  cezabelirleme: [],
  adliparacezasi: [],
  erteleme: [],
  davazamanasimi: [],
  cezazamanasimi: [],
  infaztarihleri: [],
  mahsup: [],
  tekerrur: [],
  onodeme: [],
  nafaka: ["tufe-yillik", "ufe-yillik"],
  katilma: [],
  degerartispayi: [],
  miras: [],
  saklipay: [],
  veraset: ["veraset-tarifesi"],
  kiraartisi: ["tufe-ortalama"],
  kiratespiti: ["tufe-ortalama"],
  kirafarki: ["yasal-faiz", "ticari-avans"],
  ecrimisil: [],
  tahliye: [],
  tapuharci: ["tapu-harci"],
  degerartiskazanci: ["deger-artis-istisna", "gelir-vergisi-ucret-disi"],
  kamulastirma: ["yasal-faiz", "kamu-mevduat-faizi"],
  degerkaybi: [],
  mahrumiyet: [],
  kusur: [],
  sigortalimiti: ["trafik-sigorta-limitleri"],
  paydevri: ["deger-artis-istisna", "gelir-vergisi-ucret-disi"],
  nisap: [],
  cagri: [],
  yedekakce: [],
  sermayegider: ["sermaye-giderleri"],
  ceksenet: ["yasal-faiz", "ticari-avans"],
  konkordato: [],
  markapatent: ["sinai-mulkiyet-ucretleri"],
  vergigecikme: ["gecikme-zammi"],
  vergicezasi: [],
  idaridava: [],
  kdv: ["kdv-oranlari"],
  serbestmeslek: ["stopaj-oranlari", "kdv-oranlari"],
  gelirvergisi: ["gelir-vergisi", "gelir-vergisi-ucret-disi"],
};

const EKRAN: Record<string, "MOD" | "GEN" | "HES"> = { bilirkisi: "HES", asgari: "HES" };

describe("20-K-01: one catalogue of 74 calculators", () => {
  it("holds exactly 74 distinct ids and they are the ids of the inventory", () => {
    const liste = hesapKatalogu().filter((h) => !h.paket);
    expect(liste).toHaveLength(HESAP_SAYISI);
    expect(new Set(liste.map((h) => h.id)).size).toBe(74);
    expect([...liste.map((h) => h.id)].sort()).toEqual(Object.keys(BEKLENEN_TABLOLAR).sort());
    expect(liste.filter((h) => h.ekran === "MOD")).toHaveLength(15);
    expect(liste.filter((h) => h.ekran === "HES")).toHaveLength(2);
    expect(liste.filter((h) => h.ekran === "GEN")).toHaveLength(57);
  });

  it("every one of the 74 has a screen, a name, a group, fields, and the tables of the inventory", () => {
    const sonuc = herHesap((h) => {
      expect(h.ad.trim(), "name").not.toBe("");
      expect(h.grup.trim(), "group").not.toBe("");
      expect(h.ekran, "screen").toBe(EKRAN[h.id] ?? (["faiz-kismi", "harc", "gider", "vekalet", "karsi-vekalet", "arabuluculuk-dilimli", "tanik", "damga", "kamu-gecikme", "icra-dosya", "icra-vekalet", "tahsil-harci", "nafaka-kira", "ihale", "sira-cetveli"].includes(h.id) ? "MOD" : "GEN"));
      expect(h.alanlar.length, "fields").toBeGreaterThan(0);
      expect(new Set(h.alanlar.map((a) => a.ad)).size, "field names are unique").toBe(h.alanlar.length);
      expect([...h.tablolar].sort(), "tables").toEqual([...(BEKLENEN_TABLOLAR[h.id] ?? ["?"])].sort());
      return h.id;
    });
    expect(sonuc).toHaveLength(74);
  });

  it("herHesap names every failing id at once, never a subset", () => {
    let hata = "";
    try {
      herHesap((h) => {
        if (h.id.startsWith("k")) throw new Error("boom");
        return 1;
      });
    } catch (e) {
      hata = (e as Error).message;
    }
    for (const id of ["kidem", "kotuniyet", "katilma", "kiraartisi", "kdv", "kamulastirma", "konkordato", "kusur"]) expect(hata).toContain(`${id}: boom`);
  });

  it("looks a calculator up by id", () => {
    expect(hesapTanimi("kidem")?.ekran).toBe("GEN");
    expect(hesapTanimi("yok-boyle-bir-hesap")).toBeUndefined();
  });
});
