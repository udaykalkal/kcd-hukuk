import { describe, expect, it } from "vitest";
import { niyetOner, turKur, type TurGirdisi, type TurIs, type TurKarari } from "./turKur";
import { zincirGerekliMi } from "./zincirKurali";

// The matrix of 02-ASISTAN.md section 5, written from the nine rules before the function. The oracle below is the specification
// in code: it never calls turKur. Every cell of the product is compared with it.

const ISLER: TurIs[] = ["sor", "ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "emsal", "dilekce", "eposta", "rapor", "duzenle"];
const KLASORLU = new Set<TurIs>(["ozetle", "eksik", "takvim", "arastir", "dilekce"]);
const ORTA = new Set<TurIs>(["duzenle", "eposta", "takvim", "arastir", "emsal"]);
const KIP: Record<TurIs, "duz" | "belge" | "yapili"> = { sor: "duz", ozetle: "duz", karsilastir: "duz", takvim: "yapili", eksik: "duz", arastir: "duz", gozden: "yapili", emsal: "yapili", dilekce: "belge", eposta: "belge", rapor: "duz", duzenle: "belge" };
const MOTOR: Record<TurIs, string> = { sor: "cevap", ozetle: "ozet", karsilastir: "rapor", takvim: "takvim", eksik: "eksik", arastir: "arastir", gozden: "gozden", emsal: "emsal", dilekce: "yaz", eposta: "eposta", rapor: "rapor", duzenle: "duzenle" };

type Belge = NonNullable<TurGirdisi["belge"]>;
const BELGELER: (Belge | null)[] = [null, { gorunur: false, sunuldu: false, korunan: false, sablonlu: false }, { gorunur: true, sunuldu: false, korunan: false, sablonlu: false }, { gorunur: true, sunuldu: true, korunan: false, sablonlu: false }];
const DOSYALAR: TurGirdisi["dosya"][] = [null, { tur: "dava", klasor: "dolu", klasorBelgeSayisi: 4 }, { tur: "icra", klasor: "bos", klasorBelgeSayisi: 0 }, { tur: "dava", klasor: "bagli_degil", klasorBelgeSayisi: 0 }];
const KAYNAKLAR: TurGirdisi["kaynak"][] = [
  { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] },
  { secilen: 1, ek: 0, kararlar: 0, kaynakKarakter: 5_000, kesikAdlar: [] },
  { secilen: 1, ek: 1, kararlar: 0, kaynakKarakter: 8_000, kesikAdlar: [] },
  { secilen: 2, ek: 0, kararlar: 0, kaynakKarakter: 40_000, kesikAdlar: ["Karar.pdf"] },
  { secilen: 0, ek: 0, kararlar: 1, kaynakKarakter: 3_000, kesikAdlar: [] },
  { secilen: 1, ek: 0, kararlar: 0, kaynakKarakter: 25_000, kesikAdlar: [] },
  { secilen: 5, ek: 0, kararlar: 0, kaynakKarakter: 90_000, kesikAdlar: ["A.pdf", "B.pdf"] },
];

interface Beklenen {
  izinli: boolean;
  eylem?: string | undefined;
  hedef?: string;
  efor?: string;
  kip?: string;
  zincir?: boolean;
  klasordenOner?: boolean;
  uyari?: string | undefined;
  motorIs?: string;
  korunanSablonAc?: boolean;
}

function oracle(g: TurGirdisi): Beklenen {
  const k = g.kaynak;
  const belgeSayisi = k.secilen + k.ek;
  const kaynak = belgeSayisi + k.kararlar;
  const dosyaVar = Boolean(g.dosya);
  const klasordenOner = dosyaVar && g.dosya?.klasor === "dolu" && (g.dosya?.klasorBelgeSayisi ?? 0) > 0 && kaynak === 0 && KLASORLU.has(g.is);
  const etkin = kaynak + (klasordenOner ? (g.dosya?.klasorBelgeSayisi ?? 0) : 0);
  const korunanAc = g.sablon === "korunan" && g.is === "dilekce";
  const yazi = g.yazi.trim();

  if (g.is === "duzenle") {
    if (!g.belge || !g.belge.gorunur || !g.secimVar) return { izinli: false };
    if (g.belge.sunuldu) return { izinli: false };
  }
  if (g.is === "karsilastir" && belgeSayisi !== 2) return { izinli: false, eylem: "ikiBelgeSec" };
  if ((g.is === "ozetle" || g.is === "takvim" || g.is === "arastir") && etkin === 0) return { izinli: false, eylem: dosyaVar ? "belgeSec" : "dosyaSec" };
  if (g.is === "eksik" && !dosyaVar && !g.belge && kaynak === 0) return { izinli: false, eylem: "dosyaSec" };
  if (g.is === "gozden" && !g.belge && kaynak === 0) return { izinli: false, eylem: "belgeSec" };
  if (g.is === "rapor" && !dosyaVar && !g.belge && kaynak === 0) return { izinli: false, eylem: "dosyaSec" };
  if ((g.is === "arastir" || g.is === "dilekce" || g.is === "eposta" || g.is === "sor") && yazi === "" && !korunanAc) return { izinli: false, eylem: "yaziYaz" };

  const hedef = korunanAc ? "belgeKarti" : g.is === "duzenle" ? "secim" : g.is === "dilekce" || g.is === "eposta" || g.is === "rapor" ? "belgeKarti" : "konusma";
  const kisa = g.is === "dilekce" && /(?:kısa|iki cümle|tek cümle)/iu.test(yazi);
  const otomatik = korunanAc || ORTA.has(g.is) || kisa ? "medium" : g.is === "sor" ? (kaynak <= 1 && k.kaynakKarakter < 20_000 ? "medium" : "high") : "high";
  const efor = g.sabitEfor === "low" || g.sabitEfor === "medium" || g.sabitEfor === "high" ? g.sabitEfor : otomatik;
  const uyari = k.kesikAdlar.length ? `Uzun belgenin orta bölümü kısaltılacak: ${k.kesikAdlar.join(", ")}` : g.is === "eksik" && dosyaVar && etkin === 0 && !g.belge ? "Yalnız kayıt bilgilerine bakılacak" : undefined;
  const zincir = !korunanAc && zincirGerekliMi({ is: g.is, sablon: Boolean(g.sablon), belgeSayisi, kaynakKarakter: k.kaynakKarakter, soru: yazi });
  return { izinli: true, hedef, efor, kip: KIP[g.is], zincir, klasordenOner, uyari, motorIs: MOTOR[g.is], korunanSablonAc: korunanAc };
}

function girdi(parca: Partial<TurGirdisi> & Pick<TurGirdisi, "is">): TurGirdisi {
  return { yer: "dosya", dosya: DOSYALAR[1]!, belge: null, secimVar: false, kaynak: KAYNAKLAR[0]!, sablon: null, sabitEfor: "", yazi: "", ...parca };
}

describe("the matrix: every cell is allowed or guided, with its destination, effort, mode and chain", () => {
  it("compares the whole product with the specification", () => {
    const sapmalar: string[] = [];
    let hucre = 0;
    for (const is of ISLER) for (const yer of ["sayfa", "dosya", "belge"] as const) for (const dosya of DOSYALAR) for (const belge of BELGELER) for (const secimVar of [false, true]) for (const kaynak of KAYNAKLAR) for (const sablon of [null, "duz", "korunan"] as const) for (const sabitEfor of ["", "low", "high"]) for (const yazi of ["", "Bir şey yaz", "kısa bir dilekçe"]) {
      const g: TurGirdisi = { yer, dosya, belge, secimVar, is, kaynak, sablon, sabitEfor, yazi };
      if (yer === "sayfa" && dosya) continue;
      hucre++;
      const b = oracle(g);
      const k: TurKarari = turKur(g);
      const hata = (n: string, a: unknown, e: unknown) => sapmalar.push(`${is}/${yer}/${dosya?.klasor ?? "dosyasiz"}/${belge ? `g${+belge.gorunur}s${+belge.sunuldu}` : "belgesiz"}/sec${+secimVar}/k${kaynak.secilen}.${kaynak.ek}.${kaynak.kararlar}/${sablon}/${sabitEfor || "-"}/"${yazi}" ${n}: ${String(a)} <> ${String(e)}`);
      if (k.izinli !== b.izinli) {
        hata("izinli", k.izinli, b.izinli);
        continue;
      }
      if (!k.izinli) {
        if (!k.eksik.trim()) hata("eksik cümlesi", "", "dolu");
        if (b.eylem !== undefined && k.eylem !== b.eylem) hata("eylem", k.eylem, b.eylem);
        continue;
      }
      if (k.hedef !== b.hedef) hata("hedef", k.hedef, b.hedef);
      if (k.efor !== b.efor) hata("efor", k.efor, b.efor);
      if (k.kip !== b.kip) hata("kip", k.kip, b.kip);
      if (k.zincir !== b.zincir) hata("zincir", k.zincir, b.zincir);
      if (k.klasordenOner !== b.klasordenOner) hata("klasordenOner", k.klasordenOner, b.klasordenOner);
      if (k.uyari !== b.uyari) hata("uyari", k.uyari, b.uyari);
      if (k.motorIs !== b.motorIs) hata("motorIs", k.motorIs, b.motorIs);
      if ((k.korunanSablonAc ?? false) !== b.korunanSablonAc) hata("korunanSablonAc", k.korunanSablonAc, b.korunanSablonAc);
      // the question is the typed text or the job's own sentence; a sentence never says "bu dosya" with no file (rule 9)
      if (yazi.trim() && k.soru !== yazi.trim()) hata("soru", k.soru, yazi);
      if (!k.soru.trim() && !b.korunanSablonAc) hata("soru bos", k.soru, "dolu");
      if (!dosya && /bu\s+dosya/iu.test(k.soru)) hata("bu dosya", k.soru, "yok");
    }
    expect(hucre).toBeGreaterThan(40_000);
    expect(sapmalar.slice(0, 8)).toEqual([]);
  });
});

describe("the nine rules, one by one", () => {
  it("1. what each job needs", () => {
    const iki = { ...KAYNAKLAR[0]!, secilen: 2 };
    expect(turKur(girdi({ is: "karsilastir", kaynak: iki })).izinli).toBe(true);
    expect(turKur(girdi({ is: "karsilastir", kaynak: { ...iki, secilen: 1, ek: 1 } })).izinli).toBe(true);
    expect(turKur(girdi({ is: "karsilastir", kaynak: { ...iki, secilen: 3 } }))).toMatchObject({ izinli: false, eylem: "ikiBelgeSec" });
    expect(turKur(girdi({ is: "karsilastir", kaynak: { ...iki, secilen: 1 } }))).toMatchObject({ izinli: false, eylem: "ikiBelgeSec" });
    for (const is of ["ozetle", "takvim", "arastir"] as const) {
      expect(turKur(girdi({ is, yazi: "x", dosya: DOSYALAR[2]! })), is).toMatchObject({ izinli: false, eylem: "belgeSec" });
      expect(turKur(girdi({ is, yazi: "x", dosya: DOSYALAR[2]!, kaynak: KAYNAKLAR[1]! })).izinli, is).toBe(true);
      expect(turKur(girdi({ is, yazi: "x", dosya: DOSYALAR[2]!, kaynak: { ...KAYNAKLAR[0]!, ek: 1 } })).izinli, is).toBe(true);
    }
    expect(turKur(girdi({ is: "eksik", yer: "sayfa", dosya: null }))).toMatchObject({ izinli: false, eylem: "dosyaSec" });
    expect(turKur(girdi({ is: "gozden", dosya: DOSYALAR[2]! }))).toMatchObject({ izinli: false, eylem: "belgeSec" });
    expect(turKur(girdi({ is: "gozden", dosya: DOSYALAR[2]!, belge: BELGELER[2]! })).izinli).toBe(true);
    for (const is of ["arastir", "dilekce", "eposta", "sor"] as const) expect(turKur(girdi({ is, kaynak: KAYNAKLAR[1]! })), is).toMatchObject({ izinli: false, eylem: "yaziYaz" });
    for (const is of ["ozetle", "karsilastir", "takvim", "eksik", "emsal", "rapor"] as const) expect(turKur(girdi({ is, kaynak: { ...KAYNAKLAR[0]!, secilen: 2 } })).izinli, is).toBe(true);
  });

  it("2. a folder with documents and nothing ticked: five jobs propose from it, sor and eposta never", () => {
    for (const is of ["ozetle", "eksik", "takvim", "arastir", "dilekce"] as const) {
      const k = turKur(girdi({ is, yazi: "Bir şey" }));
      expect(k, is).toMatchObject({ izinli: true, klasordenOner: true });
    }
    for (const is of ["sor", "eposta", "karsilastir", "gozden", "rapor", "emsal"] as const) {
      const k = turKur(girdi({ is, yazi: "Bir şey", kaynak: is === "karsilastir" ? { ...KAYNAKLAR[0]!, secilen: 2 } : KAYNAKLAR[0]!, belge: BELGELER[2]! }));
      expect(k.izinli && k.klasordenOner, is).toBe(false);
    }
    expect(turKur(girdi({ is: "ozetle", kaynak: KAYNAKLAR[1]! })).izinli && (turKur(girdi({ is: "ozetle", kaynak: KAYNAKLAR[1]! })) as { klasordenOner: boolean }).klasordenOner).toBe(false);
    expect((turKur(girdi({ is: "ozetle", dosya: DOSYALAR[2]! })) as { izinli: boolean }).izinli).toBe(false);
  });

  it("3. eksik with a file and no documents is allowed with its notice", () => {
    expect(turKur(girdi({ is: "eksik", dosya: DOSYALAR[2]! }))).toMatchObject({ izinli: true, uyari: "Yalnız kayıt bilgilerine bakılacak" });
    expect(turKur(girdi({ is: "eksik", dosya: DOSYALAR[1]! }))).toMatchObject({ izinli: true, klasordenOner: true });
    expect(turKur(girdi({ is: "eksik", dosya: DOSYALAR[1]! })).izinli && (turKur(girdi({ is: "eksik", dosya: DOSYALAR[1]! })) as { uyari?: string }).uyari).toBeFalsy();
  });

  it("4. shortened documents never block, they carry a notice", () => {
    for (const is of ["rapor", "eksik", "arastir", "ozetle", "karsilastir", "takvim"] as const) {
      const k = turKur(girdi({ is, yazi: "x", kaynak: { secilen: 2, ek: 0, kararlar: 0, kaynakKarakter: 400_000, kesikAdlar: ["A.pdf", "B.pdf"] } }));
      expect(k, is).toMatchObject({ izinli: true, uyari: "Uzun belgenin orta bölümü kısaltılacak: A.pdf, B.pdf" });
    }
  });

  it("5. the destination", () => {
    expect(turKur(girdi({ is: "duzenle", yer: "belge", belge: BELGELER[2]!, secimVar: true }))).toMatchObject({ izinli: true, hedef: "secim" });
    expect(turKur(girdi({ is: "duzenle", yer: "secimBalonu", belge: BELGELER[2]!, secimVar: false }))).toMatchObject({ izinli: true, hedef: "secim" });
    expect(turKur(girdi({ is: "duzenle", yer: "belge", belge: BELGELER[3]!, secimVar: true }))).toMatchObject({ izinli: false });
    expect(turKur(girdi({ is: "duzenle", yer: "belge", belge: BELGELER[1]!, secimVar: true }))).toMatchObject({ izinli: false });
    expect(turKur(girdi({ is: "duzenle", yer: "belge", belge: BELGELER[2]!, secimVar: false }))).toMatchObject({ izinli: false });
    expect(turKur(girdi({ is: "duzenle", yer: "dosya", belge: null, secimVar: true }))).toMatchObject({ izinli: false });
    for (const is of ["dilekce", "eposta", "rapor"] as const) expect(turKur(girdi({ is, yazi: "x", kaynak: KAYNAKLAR[1]! })), is).toMatchObject({ hedef: "belgeKarti" });
    for (const yer of ["ozetKart", "muvekkilRaporu", "korunanSablon"] as const) expect(turKur(girdi({ is: "sor", yer })), yer).toMatchObject({ izinli: true, hedef: "formAlani" });
    for (const is of ["sor", "ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "emsal"] as const) {
      const k = turKur(girdi({ is, yazi: "x", kaynak: { ...KAYNAKLAR[0]!, secilen: 2 }, belge: BELGELER[2]! }));
      expect(k.izinli && k.hedef, is).toBe("konusma");
    }
  });

  it("5b. the caret is offered only when a document is on screen and not filed, and a filed one takes no insertion", () => {
    const k = (belge: Belge | null) => turKur(girdi({ is: "dilekce", yazi: "x", kaynak: KAYNAKLAR[1]!, belge }));
    expect(k(BELGELER[2]!)).toMatchObject({ imlec: true });
    expect(k(BELGELER[3]!)).toMatchObject({ imlec: false });
    expect(k(BELGELER[1]!)).toMatchObject({ imlec: false });
    expect(k(null)).toMatchObject({ imlec: false });
    expect(turKur(girdi({ is: "sor", yazi: "x", belge: BELGELER[2]! }))).toMatchObject({ imlec: false });
  });

  it("6. the effort when nothing is fixed, and a fixed one always wins; never max", () => {
    const e = (o: Partial<TurGirdisi> & Pick<TurGirdisi, "is">) => {
      const k = turKur(girdi({ yazi: "Bir soru", kaynak: KAYNAKLAR[1]!, belge: BELGELER[2]!, secimVar: true, ...o }));
      if (!k.izinli) throw new Error(k.eksik);
      return k.efor;
    };
    for (const is of ["duzenle", "eposta", "takvim", "arastir", "emsal"] as const) expect(e({ is }), is).toBe("medium");
    for (const is of ["dilekce", "rapor", "ozetle", "eksik", "gozden"] as const) expect(e({ is }), is).toBe("high");
    expect(e({ is: "karsilastir", kaynak: { ...KAYNAKLAR[0]!, secilen: 2 } })).toBe("high");
    expect(e({ is: "sor" })).toBe("medium");
    expect(e({ is: "sor", kaynak: KAYNAKLAR[2]! })).toBe("high");
    expect(e({ is: "sor", kaynak: KAYNAKLAR[5]! })).toBe("high");
    expect(e({ is: "sor", kaynak: { ...KAYNAKLAR[0]!, secilen: 1, kaynakKarakter: 19_999 } })).toBe("medium");
    expect(e({ is: "sor", kaynak: { ...KAYNAKLAR[0]!, secilen: 1, kaynakKarakter: 20_000 } })).toBe("high");
    expect(e({ is: "dilekce", yazi: "İki cümlelik kısa bir ihtar yaz" })).toBe("medium");
    expect(e({ is: "dilekce", sabitEfor: "low" })).toBe("low");
    expect(e({ is: "duzenle", sabitEfor: "high" })).toBe("high");
    expect(e({ is: "sor", sabitEfor: "max" })).toBe("medium");
    for (const yer of ["muvekkilRaporu", "korunanSablon"] as const) expect(turKur(girdi({ is: "sor", yer })), yer).toMatchObject({ efor: "medium" });
  });

  it("7. the chain: a petition without a template and two documents, a long source or an unusual paper", () => {
    const z = (o: Partial<TurGirdisi>) => {
      const k = turKur(girdi({ is: "dilekce", yazi: "Cevap dilekçesi yaz", ...o }));
      if (!k.izinli) throw new Error(k.eksik);
      return k.zincir;
    };
    expect(z({ kaynak: { ...KAYNAKLAR[0]!, secilen: 2 } })).toBe(true);
    expect(z({ kaynak: KAYNAKLAR[1]! })).toBe(false);
    expect(z({ kaynak: { ...KAYNAKLAR[0]!, secilen: 1, kaynakKarakter: 30_001 } })).toBe(true);
    expect(z({ yazi: "Sulh teklifi mektubu hazırla" })).toBe(true);
    expect(z({ kaynak: { ...KAYNAKLAR[0]!, secilen: 2 }, sablon: "duz" })).toBe(false);
    const sor = turKur(girdi({ is: "sor", yazi: "Sulh teklifi nedir", kaynak: { ...KAYNAKLAR[0]!, secilen: 2 } }));
    expect(sor.izinli && sor.zincir).toBe(false);
  });

  it("8. a protected template with a petition opens the editor and is still subject to the other rules", () => {
    const k = turKur(girdi({ is: "dilekce", sablon: "korunan", yazi: "" }));
    expect(k).toMatchObject({ izinli: true, korunanSablonAc: true, hedef: "belgeKarti", zincir: false, efor: "medium" });
    expect(turKur(girdi({ is: "dilekce", sablon: "korunan", belge: BELGELER[3]! })).izinli && (turKur(girdi({ is: "dilekce", sablon: "korunan", belge: BELGELER[3]! })) as { imlec: boolean }).imlec).toBe(false);
    expect(turKur(girdi({ is: "dilekce", sablon: "korunan", kaynak: { ...KAYNAKLAR[0]!, secilen: 3 } }))).toMatchObject({ izinli: true, zincir: false });
    expect(turKur(girdi({ is: "dilekce", sablon: "duz", yazi: "" }))).toMatchObject({ izinli: false, eylem: "yaziYaz" });
  });

  it("9. the general chat: a job that needs a file asks for one, and no sentence says bu dosya", () => {
    const sayfa = (is: TurIs, yazi = "") => turKur(girdi({ yer: "sayfa", dosya: null, is, yazi }));
    for (const is of ["eksik", "rapor"] as const) expect(sayfa(is), is).toMatchObject({ izinli: false, eylem: "dosyaSec" });
    for (const is of ["ozetle", "takvim", "arastir"] as const) expect(sayfa(is, "x"), is).toMatchObject({ izinli: false, eylem: "dosyaSec" });
    expect(sayfa("sor", "Zamanaşımı kaç yıldır?")).toMatchObject({ izinli: true, hedef: "konusma", soru: "Zamanaşımı kaç yıldır?" });
    for (const is of ISLER) {
      const k = turKur(girdi({ yer: "sayfa", dosya: null, is, yazi: "", kaynak: { ...KAYNAKLAR[0]!, secilen: 2 }, belge: BELGELER[2]!, secimVar: true }));
      if (k.izinli) expect(k.soru, is).not.toMatch(/bu\s+dosya/iu);
    }
  });
});

describe("the cards and the report: one shot, a form field", () => {
  it("the summary card is the summary job, one shot; the client report is structured and goes outside; protected template fields are structured", () => {
    expect(turKur(girdi({ is: "ozetle", yer: "ozetKart", kaynak: KAYNAKLAR[1]! }))).toMatchObject({ izinli: true, motorIs: "ozet", kip: "duz", hedef: "formAlani", tekAtim: true, disMetin: false });
    expect(turKur(girdi({ is: "sor", yer: "muvekkilRaporu" }))).toMatchObject({ izinli: true, motorIs: "cevap", kip: "yapili", hedef: "formAlani", tekAtim: true, disMetin: true });
    expect(turKur(girdi({ is: "dilekce", yer: "korunanSablon" }))).toMatchObject({ izinli: true, motorIs: "yaz", kip: "yapili", hedef: "formAlani", tekAtim: true });
  });
  it("the selection bubble is one shot too, and several options make it structured", () => {
    const k = (n: number) => turKur(girdi({ is: "duzenle", yer: "secimBalonu", belge: BELGELER[2]!, secenekSayisi: n }));
    expect(k(1)).toMatchObject({ kip: "belge", tekAtim: true });
    expect(k(3)).toMatchObject({ kip: "yapili", tekAtim: true });
  });
  it("the report kinds, the client-facing flag and the default sentences", () => {
    expect(turKur(girdi({ is: "rapor", raporTuru: "Kronoloji" }))).toMatchObject({ rapor: "Kronoloji", disMetin: false });
    expect(turKur(girdi({ is: "rapor" }))).toMatchObject({ rapor: "Durum", disMetin: true });
    expect(turKur(girdi({ is: "karsilastir", kaynak: { ...KAYNAKLAR[0]!, secilen: 2 } }))).toMatchObject({ rapor: "Karşılaştır", motorIs: "rapor" });
    expect(turKur(girdi({ is: "eposta", yazi: "Duruşma tarihini bildir" }))).toMatchObject({ disMetin: true });
    expect(turKur(girdi({ is: "ozetle" }))).toMatchObject({ soru: expect.stringContaining("özetle") });
    expect(turKur(girdi({ is: "ozetle", yazi: "  Kısaca  " }))).toMatchObject({ soru: "Kısaca" });
  });
});

describe("niyetOner: a quiet suggestion, never a change", () => {
  it("names the job the sentence clearly asks for", () => {
    expect(niyetOner("Karşı tarafa gönderilecek ihtarname yaz", 0)).toEqual({ is: "dilekce", etiket: "Dilekçe yaz" });
    expect(niyetOner("Cevap dilekçesi hazırla lütfen", 0)).toMatchObject({ is: "dilekce" });
    expect(niyetOner("Bu iki sözleşmeyi karşılaştır", 2)).toEqual({ is: "karsilastir", etiket: "Karşılaştır" });
    expect(niyetOner("Müvekkile duruşma hakkında e-posta yaz", 0)).toEqual({ is: "eposta", etiket: "Müvekkile yazı" });
    expect(niyetOner("Belgedeki süreleri çıkar", 1)).toEqual({ is: "takvim", etiket: "Tarih ve süreleri çıkar" });
  });
  it("says nothing for a question, a short text, or a comparison without exactly two documents", () => {
    expect(niyetOner("Zamanaşımı kaç yıldır?", 0)).toBeNull();
    expect(niyetOner("Dilekçe yaz", 0)).toBeNull();
    expect(niyetOner("Bu iki sözleşmeyi karşılaştır", 1)).toBeNull();
    expect(niyetOner("Dilekçenin ne olduğunu açıklar mısın", 0)).toBeNull();
    expect(niyetOner("", 0)).toBeNull();
  });
});
