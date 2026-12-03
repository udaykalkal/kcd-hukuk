import { liraMetni, type Kurus } from "../../cekirdek/para";
import type { HesapGirdisi } from "./hesapYurut";
import type { Alan } from "./isCezaKit";
import type { HesapReddi, HesapSonucu } from "./sonuc";
import type { HesapTanimi } from "./sorguKatalog";

/**
 * The three packages of release 2.20 (task 20-K-08): a whole claim in one ledger. PURE COMPOSITION: every line is the result of
 * the calculator the lawyer already has, run on the package's own inputs through the same `hesapSonucu` (so each line equals
 * the standalone result to the kuruş); the package adds nothing but the total of the claims and the way the parts feed each
 * other. A part that cannot be worked out refuses ONLY itself and says why; the others stay.
 *
 * "İcra kapak" and "takip çıkışı" have no engine of their own in the program: the icra package IS that cover (the icra dosya
 * hesabı with its tahsilat set-off and tahsil harcı, the icra vekâlet ücreti, optionally a court harç).
 * Each package has its own office-approval id (its catalogue id) and shows "Ofis onayı bekliyor" until approved.
 */
export const PAKET_IDLERI = ["iscilik-paketi", "icra-paketi", "kira-paketi"] as const;
export type PaketId = (typeof PAKET_IDLERI)[number];
export const paketMi = (id: string): id is PaketId => (PAKET_IDLERI as readonly string[]).includes(id);

/** One line of a package: the part that was run, and what it said. */
export interface PaketParcasi {
  /** The calculator's own id. */
  id: string;
  ad: string;
  durum: "ok" | "red" | "atlandi";
  sonuc?: HesapSonucu;
  /** Why the part refused or was left out. */
  neden?: string;
  bekle?: boolean;
  /** What this part adds to the package's claim total (kuruş), when it is a claim. */
  talep?: Kurus;
}

/** A calculator run on typed fields: the package asks it through here. */
export type ParcaYurut = (id: string, girdi: HesapGirdisi) => HesapSonucu | HesapReddi;

type Alanlar = Record<string, string>;

const dolu = (v: string | undefined): v is string => v !== undefined && v.trim() !== "";
/** Only the fields that hold something: a part's own default then applies to the rest. */
function sec(g: Alanlar, eslem: readonly (string | readonly [string, string])[]): Alanlar {
  const c: Alanlar = {};
  for (const e of eslem) {
    const [k, h] = typeof e === "string" ? [e, e] : e;
    const v = g[k];
    if (dolu(v)) c[h] = v.trim();
  }
  return c;
}
const evet = (g: Alanlar, ad: string): boolean => g[ad] === "evet";
const tl = (k: Kurus): string => `${liraMetni(k)} TL`;

// ---------------------------------------------------------------- the fields of the three forms

/** A field of a part, as the catalogue holds it, under the package's own name (a table-fed field is the part's to read). */
function alanAl(temel: readonly HesapTanimi[], parca: string, ad: string, yeni = ad, ek: Partial<Alan> = {}): Alan {
  const a = temel.find((h) => h.id === parca)?.alanlar.find((x) => x.ad === ad);
  if (!a) throw new Error(`The package needs ${parca}.${ad}`);
  const { tablo: _t, gorunur: _g, ...oz } = a;
  return { ...oz, ad: yeni, ...ek };
}

const ISTE = (ad: string, etiket: string, varsayilan: "evet" | "hayir"): Alan => ({ ad, etiket, tur: "evet", varsayilan });
const acik = (ad: string) => (g: Readonly<Record<string, string | undefined>>): boolean => g[ad] === "evet";

function iscilikAlanlari(t: readonly HesapTanimi[]): Alan[] {
  const mesai = acik("mesaiIste");
  const tatil = acik("tatilIste");
  const ubgt = acik("ubgtIste");
  return [
    alanAl(t, "giydirilmis", "ciplak"),
    alanAl(t, "giydirilmis", "yol"),
    alanAl(t, "giydirilmis", "yemek"),
    alanAl(t, "giydirilmis", "prim"),
    alanAl(t, "giydirilmis", "yillik"),
    alanAl(t, "giydirilmis", "diger"),
    alanAl(t, "kidem", "giris"),
    alanAl(t, "kidem", "cikis"),
    ISTE("kidemIste", "Kıdem tazminatı hesaplansın", "evet"),
    ISTE("ihbarIste", "İhbar tazminatı hesaplansın", "evet"),
    alanAl(t, "ihbar", "sozlesmeHafta", "sozlesmeHafta", { gorunur: acik("ihbarIste") }),
    alanAl(t, "ihbar", "gv", "gv", { gorunur: acik("ihbarIste") }),
    ISTE("izinIste", "Yıllık izin ücreti hesaplansın", "hayir"),
    alanAl(t, "yillikizin", "kullanilan", "kullanilan", { gorunur: acik("izinIste") }),
    alanAl(t, "yillikizin", "yerAlti", "yerAlti", { gorunur: acik("izinIste") }),
    alanAl(t, "yillikizin", "dogum", "dogum", { gorunur: acik("izinIste") }),
    ISTE("mesaiIste", "Fazla mesai hesaplansın", "hayir"),
    { ad: "mesaiUcreti", etiket: "Fazla mesai ve tatil ücretinde esas alınan ücret", tur: "secim", varsayilan: "ciplak", secenekler: [{ deger: "ciplak", etiket: "Çıplak brüt ücret" }, { deger: "giydirilmis", etiket: "Giydirilmiş brüt ücret" }], not: "Yıllık izin ücreti her zaman çıplak ücretle hesaplanır", gorunur: (g) => g.mesaiIste === "evet" || g.tatilIste === "evet" || g.ubgtIste === "evet" },
    alanAl(t, "fazlamesai", "haftalikSaat", "haftalikSaat", { gorunur: mesai }),
    alanAl(t, "fazlamesai", "hafta", "hafta", { gorunur: mesai }),
    alanAl(t, "fazlamesai", "aylikSaat", "aylikSaat", { gorunur: mesai }),
    alanAl(t, "fazlamesai", "zam", "mesaiZam", { gorunur: mesai }),
    alanAl(t, "fazlamesai", "indirim", "indirim", { gorunur: mesai }),
    ISTE("tatilIste", "Hafta tatili ücreti hesaplansın", "hayir"),
    alanAl(t, "haftatatili", "gun", "tatilGun", { gorunur: tatil }),
    alanAl(t, "haftatatili", "zam", "tatilZam", { gorunur: tatil }),
    ISTE("ubgtIste", "Genel tatil (UBGT) ücreti hesaplansın", "hayir"),
    alanAl(t, "ubgt", "gun", "ubgtGun", { gorunur: ubgt }),
    alanAl(t, "ubgt", "ucretTuru", "ubgtTuru", { gorunur: ubgt }),
    ISTE("harcIste", "Dava harcı hesaplansın", "evet"),
    { ad: "harcTuru", etiket: "Harç", tur: "secim", varsayilan: "pesin", secenekler: [{ deger: "basvurma", etiket: "Başvurma harcı" }, { deger: "pesin", etiket: "Peşin harç" }, { deger: "karar", etiket: "Karar ve ilam harcı" }], gorunur: acik("harcIste") },
    ISTE("giderIste", "Gider avansı hesaplansın", "evet"),
    alanAl(t, "gider", "taraf", "taraf", { varsayilan: "2", gorunur: acik("giderIste") }),
    alanAl(t, "gider", "bilirkisi", "bilirkisi", { gorunur: acik("giderIste") }),
    alanAl(t, "gider", "kesif", "kesif", { gorunur: acik("giderIste") }),
    alanAl(t, "gider", "tanik", "tanik", { gorunur: acik("giderIste") }),
    alanAl(t, "gider", "diger", "giderDiger", { gorunur: acik("giderIste") }),
    ISTE("vekaletIste", "Vekâlet ücreti hesaplansın (tam kabul varsayımıyla)", "evet"),
  ];
}

function icraAlanlari(t: readonly HesapTanimi[]): Alan[] {
  return [
    alanAl(t, "icra-dosya", "ana"),
    alanAl(t, "icra-dosya", "tur"),
    alanAl(t, "icra-dosya", "oran"),
    alanAl(t, "icra-dosya", "faizBas"),
    alanAl(t, "icra-dosya", "takip"),
    alanAl(t, "icra-dosya", "hesap"),
    alanAl(t, "icra-dosya", "masraf"),
    alanAl(t, "icra-dosya", "vekalet", "vekalet", { not: "Yazarsanız toplam borca eklenir; boşsa vekâlet ücreti ayrı satırda gösterilir" }),
    ISTE("vekaletTarife", "Tarifeye göre vekâlet ücretini toplam borca ekle", "hayir"),
    alanAl(t, "icra-vekalet", "yardimGunu", "yardimGunu"),
    alanAl(t, "icra-vekalet", "odendi", "odendi"),
    { ad: "takipMiktari", etiket: "Vekâlet ücretinin esası olan takip miktarı", tur: "para", istege: true, not: "Boşsa asıl alacak" },
    alanAl(t, "icra-dosya", "acilis"),
    alanAl(t, "icra-dosya", "evre"),
    alanAl(t, "icra-dosya", "tahsilat"),
    ISTE("harcIste", "Ayrıca mahkeme harcı hesaplansın (itirazın iptali ya da icra hukuk davası için)", "hayir"),
    { ad: "harcTuru", etiket: "Harç", tur: "secim", varsayilan: "pesin", secenekler: [{ deger: "basvurma", etiket: "Başvurma harcı" }, { deger: "pesin", etiket: "Peşin harç" }, { deger: "karar", etiket: "Karar ve ilam harcı" }], gorunur: acik("harcIste") },
    { ad: "harcDeger", etiket: "Dava değeri", tur: "para", istege: true, not: "Boşsa asıl alacak", gorunur: acik("harcIste") },
  ];
}

function kiraAlanlari(t: readonly HesapTanimi[]): Alan[] {
  return [
    alanAl(t, "kiraartisi", "mevcut"),
    alanAl(t, "kiraartisi", "yenileme"),
    alanAl(t, "kiraartisi", "sozlesme"),
    alanAl(t, "kiraartisi", "kiraTuru"),
    alanAl(t, "kirafarki", "donemBasi"),
    alanAl(t, "kirafarki", "davaTarihi"),
    alanAl(t, "kirafarki", "bildirim"),
    alanAl(t, "kirafarki", "artisSarti"),
    alanAl(t, "kirafarki", "yeniKira", "yeniKira", { istege: true, etiket: "Mahkemenin belirlediği aylık kira (varsa)", not: "Boşsa kira artışı hesabının yeni kirası kullanılır" }),
    alanAl(t, "kirafarki", "kesinlesme"),
    alanAl(t, "kirafarki", "sonAy"),
    alanAl(t, "kirafarki", "temerrut"),
    alanAl(t, "kirafarki", "faizBitis"),
    alanAl(t, "kirafarki", "vadeli"),
    alanAl(t, "kirafarki", "faiz"),
  ];
}

const PAKET_NE: Record<PaketId, { ad: string; ne: string; tablolar: readonly string[] }> = {
  "iscilik-paketi": {
    ad: "İşçilik alacakları paketi",
    ne: "Giydirilmiş ücretten kıdem, ihbar, yıllık izin, fazla mesai ve tatil alacakları; toplamları üzerinden harç, gider avansı ve vekâlet ücreti.",
    tablolar: ["kidem-tavani", "sgk-parametreleri", "harclar", "gider-avansi", "aaut-maktu", "aaut-dilim"],
  },
  "icra-paketi": {
    ad: "İcra takibi paketi",
    ne: "İcra kapağı: takip öncesi ve sonrası faizli borç, tahsilat mahsubu, tahsil harcı, icra vekâlet ücreti ve isterseniz mahkeme harcı.",
    tablolar: ["yasal-faiz", "ticari-avans", "ttk-1530", "icra-harclari", "aaut-maktu", "aaut-dilim", "harclar"],
  },
  "kira-paketi": {
    ad: "Kira paketi",
    ne: "TÜFE ortalamasıyla kira artışı, belirlenen kiradan kira farkı ve faizi.",
    tablolar: ["tufe-ortalama", "yasal-faiz", "ticari-avans"],
  },
};

/** The three catalogue entries (`paket: true`, screen "PAKET"), built on the 74 calculators' own field definitions. */
export function paketTanimlari(temel: readonly HesapTanimi[]): HesapTanimi[] {
  const alanlar: Record<PaketId, Alan[]> = { "iscilik-paketi": iscilikAlanlari(temel), "icra-paketi": icraAlanlari(temel), "kira-paketi": kiraAlanlari(temel) };
  return PAKET_IDLERI.map((id) => ({ id, ad: PAKET_NE[id].ad, ne: PAKET_NE[id].ne, grup: "Paketler", ekran: "PAKET", alanlar: alanlar[id], tablolar: [...PAKET_NE[id].tablolar], paket: true as const })); // katman: baslik-degil
}

// ---------------------------------------------------------------- running a package

const ADLAR: Record<string, string> = {
  giydirilmis: "Giydirilmiş ücret",
  kidem: "Kıdem tazminatı",
  ihbar: "İhbar tazminatı",
  yillikizin: "Yıllık izin ücreti",
  fazlamesai: "Fazla mesai",
  haftatatili: "Hafta tatili ücreti",
  ubgt: "Genel tatil (UBGT) ücreti",
  harc: "Harç",
  gider: "Gider avansı",
  vekalet: "Vekâlet ücreti",
  "icra-dosya": "İcra dosya hesabı",
  "icra-vekalet": "İcra vekâlet ücreti",
  kiraartisi: "Yeni kira", // the part's figure is the new rent (the standalone calculator's headline), not the increase
  kirafarki: "Kira farkı",
};

/** The brüt figure of a claim: the first line of the result whose name says "Brüt" (kıdem, ihbar), else the printed figure. */
function brutTutar(s: HesapSonucu): Kurus | undefined {
  return s.kalemler.find((k) => /^Brüt/.test(k.ad) && k.tutar !== undefined)?.tutar ?? s.buyukTutar;
}

interface Calisma {
  g: Alanlar;
  listeler: Readonly<Record<string, string[][]>>;
  yurut: ParcaYurut;
  parcalar: PaketParcasi[];
}

/** Runs one part and records it. A refusal is that part's alone. */
function calistir(c: Calisma, id: string, girdi: HesapGirdisi, talep?: (s: HesapSonucu) => Kurus | undefined): PaketParcasi {
  const r = c.yurut(id, girdi);
  const ad = ADLAR[id] ?? id;
  const p: PaketParcasi = r.ok
    ? { id, ad, durum: "ok", sonuc: r, ...(talep && talep(r) !== undefined ? { talep: talep(r) as Kurus } : {}) }
    : { id, ad, durum: "red", neden: r.metin || "Bu parça için gerekli bilgiler yazılmadı.", ...(r.bekle ? { bekle: true } : {}) };
  c.parcalar.push(p);
  return p;
}

const atla = (c: Calisma, id: string, neden: string): PaketParcasi => {
  const p: PaketParcasi = { id, ad: ADLAR[id] ?? id, durum: "atlandi", neden };
  c.parcalar.push(p);
  return p;
};

const bagimli = (c: Calisma, id: string, kaynak: PaketParcasi): PaketParcasi => {
  const p: PaketParcasi = { id, ad: ADLAR[id] ?? id, durum: "red", neden: `${kaynak.ad} hesaplanamadığı için bu parça da hesaplanamadı: ${kaynak.neden ?? ""}`.trim(), ...(kaynak.bekle ? { bekle: true } : {}) };
  c.parcalar.push(p);
  return p;
};

function iscilikCalistir(c: Calisma): { buyuk: Kurus; alt: string } {
  const g = c.g;
  const giy = calistir(c, "giydirilmis", { alanlar: sec(g, ["ciplak", "yol", "yemek", "prim", "yillik", "diger"]) });
  const aylik = giy.sonuc?.buyukTutar;
  const giyMetin = aylik !== undefined ? liraMetni(aylik) : "";
  const ciplak = g.ciplak?.trim() ?? "";
  const mesaiUcreti = g.mesaiUcreti === "giydirilmis" ? giyMetin : ciplak;
  const tarihler = sec(g, ["giris", "cikis"]);

  if (evet(g, "kidemIste")) {
    if (giy.durum === "red") bagimli(c, "kidem", giy);
    else calistir(c, "kidem", { alanlar: { ...tarihler, aylik: giyMetin } }, brutTutar);
  } else atla(c, "kidem", "İstenmedi");
  if (evet(g, "ihbarIste")) {
    if (giy.durum === "red") bagimli(c, "ihbar", giy);
    else calistir(c, "ihbar", { alanlar: { ...tarihler, aylik: giyMetin, ...sec(g, ["sozlesmeHafta", "gv"]) } }, brutTutar);
  } else atla(c, "ihbar", "İstenmedi");
  // the yearly leave is always worked out on the ÇIPLAK wage
  if (evet(g, "izinIste")) calistir(c, "yillikizin", { alanlar: { ...tarihler, aylik: ciplak, ...sec(g, ["kullanilan", "yerAlti", "dogum"]) } }, brutTutar);
  else atla(c, "yillikizin", "İstenmedi");
  if (evet(g, "mesaiIste")) {
    if (mesaiUcreti === "") bagimli(c, "fazlamesai", giy);
    else calistir(c, "fazlamesai", { alanlar: { aylik: mesaiUcreti, ...sec(g, ["haftalikSaat", "hafta", "aylikSaat", ["mesaiZam", "zam"], "indirim"]) } }, brutTutar);
  } else atla(c, "fazlamesai", "İstenmedi");
  if (evet(g, "tatilIste")) {
    if (mesaiUcreti === "") bagimli(c, "haftatatili", giy);
    else calistir(c, "haftatatili", { alanlar: { aylik: mesaiUcreti, ...sec(g, [["tatilGun", "gun"], ["tatilZam", "zam"]]) } }, brutTutar);
  } else atla(c, "haftatatili", "İstenmedi");
  if (evet(g, "ubgtIste")) {
    if (mesaiUcreti === "") bagimli(c, "ubgt", giy);
    else calistir(c, "ubgt", { alanlar: { aylik: mesaiUcreti, ...sec(g, [["ubgtGun", "gun"], ["ubgtTuru", "ucretTuru"]]) } }, brutTutar);
  } else atla(c, "ubgt", "İstenmedi");

  const toplam = c.parcalar.reduce((t, p) => (t + (p.talep ?? 0)) as Kurus, 0 as Kurus);
  const deger = liraMetni(toplam);
  const hazir = toplam > 0;
  // the usul lines work on the sum of the claims
  if (evet(g, "harcIste")) {
    if (!hazir) atla(c, "harc", "Dava değeri için önce en az bir alacak hesaplanmalı.");
    else {
      const tur = g.harcTuru === "basvurma" || g.harcTuru === "karar" ? g.harcTuru : "pesin";
      calistir(c, "harc", { alanlar: tur === "basvurma" ? { tur, mahkeme: "asliye" } : { tur, deger } });
    }
  } else atla(c, "harc", "İstenmedi");
  if (evet(g, "giderIste")) calistir(c, "gider", { alanlar: { taraf: g.taraf?.trim() || "2", ...sec(g, ["bilirkisi", "kesif", "tanik", ["giderDiger", "diger"]]) } });
  else atla(c, "gider", "İstenmedi");
  if (evet(g, "vekaletIste")) {
    if (!hazir) atla(c, "vekalet", "Vekâlet ücretinin esası için önce en az bir alacak hesaplanmalı.");
    else calistir(c, "vekalet", { alanlar: { is: "nispi", yer: "İş mahkemesi", kabul: deger } });
  } else atla(c, "vekalet", "İstenmedi");
  return { buyuk: toplam, alt: "Brüt alacakların toplamı (kıdem ve ihbar için damga vergisi kesilmeden)" };
}

function icraCalistir(c: Calisma): { buyuk: Kurus | undefined; alt: string } {
  const g = c.g;
  const dosyaAlanlari: Alanlar = {
    ...sec(g, ["ana", "tur", "oran", "faizBas", "takip", "hesap", "masraf", "vekalet", "yardimGunu", "evre"]),
    ...(evet(g, "vekaletTarife") ? { vekaletTarife: "1" } : {}),
    ...(g.odendi === "evet" ? { odendiSure: "1" } : {}),
    ...(evet(g, "acilis") ? { acilis: "1" } : {}),
  };
  const dosya = calistir(c, "icra-dosya", { alanlar: dosyaAlanlari, listeler: { tahsilat: [...(c.listeler.tahsilat ?? [])] } });
  calistir(c, "icra-vekalet", { alanlar: { takip: g.takipMiktari?.trim() || (g.ana?.trim() ?? ""), ...(g.odendi === "evet" ? { odendi: "1" } : {}), ...sec(g, ["yardimGunu"]) } });
  if (evet(g, "harcIste")) {
    const tur = g.harcTuru === "basvurma" || g.harcTuru === "karar" ? g.harcTuru : "pesin";
    calistir(c, "harc", { alanlar: tur === "basvurma" ? { tur, mahkeme: "asliye" } : { tur, deger: g.harcDeger?.trim() || (g.ana?.trim() ?? "") } });
  } else atla(c, "harc", "İstenmedi");
  return { buyuk: dosya.sonuc?.buyukTutar, alt: dosya.sonuc?.alt ?? "" };
}

function kiraCalistir(c: Calisma): { buyuk: Kurus | undefined; alt: string } {
  const g = c.g;
  const artis = calistir(c, "kiraartisi", { alanlar: sec(g, ["mevcut", "yenileme", "sozlesme", "kiraTuru"]) });
  const yeniKalem = artis.sonuc?.kalemler.find((k) => k.ad === "Yeni kira")?.tutar;
  const yazilan = g.yeniKira?.trim() ?? "";
  let fark: PaketParcasi;
  if (yazilan === "" && artis.durum === "red") fark = bagimli(c, "kirafarki", artis);
  else {
    const yeni = yazilan !== "" ? yazilan : yeniKalem !== undefined ? liraMetni(yeniKalem) : "";
    fark = calistir(c, "kirafarki", { alanlar: { ...sec(g, ["donemBasi", "davaTarihi", "bildirim", "artisSarti", "kesinlesme", "sonAy", "temerrut", "faizBitis", "vadeli", "faiz"]), ...(dolu(g.mevcut) ? { eskiKira: g.mevcut.trim() } : {}), yeniKira: yeni } });
  }
  return { buyuk: fark.sonuc?.buyukTutar, alt: fark.sonuc?.alt ?? "" };
}

/**
 * The part whose figure is the package's headline (R-6). If it cannot be worked out, the package has no headline: it is refused
 * with that part's reason, and the other parts stay visible as lines. The labour package's headline is a sum of claims (null).
 */
export const PAKET_BASLIK_PARCASI: Record<PaketId, string | null> = { "iscilik-paketi": null, "icra-paketi": "icra-dosya", "kira-paketi": "kirafarki" };

/** The result of a package: its parts, and the figure that closes the ledger. */
export function paketSonucu(id: PaketId, girdi: HesapGirdisi, yurut: ParcaYurut): HesapSonucu | HesapReddi {
  const c: Calisma = { g: { ...girdi.alanlar }, listeler: girdi.listeler ?? {}, yurut, parcalar: [] };
  const k = id === "iscilik-paketi" ? iscilikCalistir(c) : id === "icra-paketi" ? icraCalistir(c) : kiraCalistir(c);
  const tamamlanan = c.parcalar.filter((p) => p.durum === "ok");
  const baslikId = PAKET_BASLIK_PARCASI[id];
  const baslik = baslikId ? c.parcalar.find((p) => p.id === baslikId) : undefined;
  if (baslikId && baslik?.durum !== "ok") {
    return { ok: false, metin: `${baslik?.ad ?? ADLAR[baslikId] ?? baslikId} hesaplanamadı: ${baslik?.neden ?? "Gerekli bilgiler yazılmadı."}`, ...(baslik?.bekle ? { bekle: true as const } : {}), parcalar: c.parcalar };
  }
  if (tamamlanan.length === 0) {
    const ilk = c.parcalar.find((p) => p.durum === "red");
    return { ok: false, metin: ilk?.neden ?? "Hiçbir parça hesaplanamadı.", ...(c.parcalar.every((p) => p.durum !== "red" || p.bekle) ? { bekle: true as const } : {}) };
  }
  // the labour package is a sum of claims: when no claim part worked, there is no sum to show (never "0,00 TL")
  if (id === "iscilik-paketi" && !c.parcalar.some((p) => p.talep !== undefined)) {
    const nedenler = c.parcalar.filter((p) => p.durum === "red").map((p) => `${p.ad}: ${p.neden ?? ""}`.trim());
    return { ok: false, metin: `Hiçbir alacak hesaplanamadı. ${nedenler.join(" · ")}`.trim() };
  }
  const kalemler = c.parcalar.filter((p) => p.sonuc).map((p) => {
    const s = p.sonuc as HesapSonucu;
    const tutar = p.talep ?? s.buyukTutar;
    return { ad: p.talep !== undefined && /^(Kıdem|İhbar)/.test(p.ad) ? `${p.ad} (brüt)` : p.ad, deger: tutar !== undefined ? tl(tutar) : s.buyuk, ...(tutar !== undefined ? { tutar } : {}) };
  });
  const adimlar = c.parcalar.map((p, i) => ({
    no: i + 1,
    ne: p.sonuc ? `${p.ad}: ${kalemler.find((x) => x.ad.startsWith(p.ad))?.deger ?? p.sonuc.buyuk}` : `${p.ad}: ${p.durum === "atlandi" ? "hesaplanmadı" : "hesaplanamadı"} · ${p.neden ?? ""}`.trim(),
    ...(p.sonuc?.dayanak[0] ? { dayanak: p.sonuc.dayanak[0] } : {}),
    tutarlar: p.sonuc ? (p.talep ?? p.sonuc.buyukTutar) !== undefined ? [(p.talep ?? p.sonuc.buyukTutar) as Kurus] : [] : [],
    ...(p.sonuc && (p.talep ?? p.sonuc.buyukTutar) !== undefined ? { tutar: (p.talep ?? p.sonuc.buyukTutar) as Kurus } : {}),
  }));
  const dayanak = [...new Set(tamamlanan.flatMap((p) => p.sonuc?.dayanak ?? []))];
  const uyarilar = [...new Set(tamamlanan.flatMap((p) => p.sonuc?.uyarilar ?? []))];
  for (const p of c.parcalar) if (p.durum === "red") uyarilar.unshift(`${p.ad} hesaplanamadı: ${p.neden ?? ""}`.trim());
  if (id === "iscilik-paketi" && c.parcalar.some((p) => p.id === "vekalet" && p.durum === "ok")) uyarilar.push("Vekâlet ücreti, taleplerin tamamının kabul edildiği varsayımıyla hesaplandı; kısmi kabulde “Vekâlet ücreti” hesabını kullanın.");
  if (id === "icra-paketi" && !dolu(c.g.vekalet) && !evet(c.g, "vekaletTarife")) uyarilar.push("İcra vekâlet ücreti ayrı satırda gösterildi, toplam borca eklenmedi; eklemek için vekâlet ücretini yazın ya da tarifeye göre eklemeyi seçin.");
  const okumalar = tamamlanan.flatMap((p) => p.sonuc?.okumalar ?? []).filter((o, i, l) => l.findIndex((x) => x.tablo === o.tablo && x.gun === o.gun && x.alan === o.alan && x.bas === o.bas && x.bit === o.bit) === i);
  const sonuc: HesapSonucu = {
    ok: true,
    buyuk: k.buyuk !== undefined ? tl(k.buyuk) : "",
    ...(k.buyuk !== undefined ? { buyukTutar: k.buyuk } : {}),
    ...(k.alt ? { alt: k.alt } : {}),
    kalemler,
    adimlar,
    dayanak,
    uyarilar,
    okumalar,
    geciciDegerler: [...new Set(tamamlanan.flatMap((p) => p.sonuc?.geciciDegerler ?? []))],
    tarifeGunleri: [...new Set(tamamlanan.flatMap((p) => p.sonuc?.tarifeGunleri ?? []))],
    parcalar: c.parcalar,
  };
  return sonuc;
}
