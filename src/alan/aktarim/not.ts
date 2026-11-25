import type { OkunanKayit } from "../../veri/oku";

/** The kinds of row a remark is built for. */
export type NotTuru = "tahsilat" | "masraf" | "anlasma" | "dosya" | "durusma" | "diger";

/** The kind a collection's rows are remarked as. */
export const NOT_TURU: Readonly<Record<string, NotTuru>> = { tahsilatlar: "tahsilat", masraflar: "masraf", anlasmalar: "anlasma", dosyalar: "dosya", durusmalar: "durusma" };

const ham = (k: Pick<OkunanKayit, "alanlar">, ...alanlar: string[]): string => {
  for (const a of alanlar) {
    const h = (k.alanlar[a]?.ham ?? "").trim();
    if (h !== "") return h;
  }
  return "";
};

const TL = (h: string, birim: string): string => (h === "" ? "" : `${h} ${birim === "" ? "TL" : birim}`);

/**
 * "Tabloda yazan": ONE plain-text remark from the cells of the row's own that say whose it is, in a fixed order, empty ones skipped,
 * each as "Başlık: değer" joined with " · ", ending with where the row is ("Kaynak: <tab> satır <n>"). The values are the sheet's own
 * words (what was typed, before any rule): the remark is evidence for the person who ties the row. One function for the import and for
 * the program's list.
 */
export function eslesmeNotu(tur: NotTuru, k: Pick<OkunanKayit, "alanlar" | "satir">, sekme: string): string {
  const p: [string, string][] = [];
  const koy = (b: string, d: string) => void (d !== "" && p.push([b, d]));
  const birim = ham(k, "paraBirimi");
  if (tur === "tahsilat") {
    koy("Müvekkil", ham(k, "muvekkil"));
    koy("Dosya", ham(k, "dosyaNo"));
    koy("Açıklama", ham(k, "aciklama"));
    koy("Tarih", ham(k, "tarih"));
    koy("Ay", ham(k, "ay"));
    const doviz = ham(k, "doviz");
    koy("Tutar", [TL(ham(k, "net"), ""), doviz === "" ? "" : `${doviz} ${birim}`.trim()].filter(Boolean).join(" / "));
    koy("e-SMM", ham(k, "esmm"));
    koy("Ödeme şekli", ham(k, "odeme"));
    koy("Sorumlu", ham(k, "sorumlu"));
    koy("Ay tablosu", ham(k, "ayHucre"));
  } else if (tur === "masraf") {
    koy("Müvekkil", ham(k, "muvekkil"));
    koy("Dosya", ham(k, "dosyaNo"));
    koy("Açıklama", ham(k, "aciklama"));
    koy("Nevi", ham(k, "nevi"));
    koy("Tarih", ham(k, "tarih"));
    const gider = ham(k, "gider");
    const gelir = ham(k, "gelir");
    koy("Tutar", [gider === "" ? "" : `${TL(gider, "")} (gider)`, gelir === "" ? "" : `${TL(gelir, "")} (avans)`].filter(Boolean).join(" / "));
    koy("Ödeyen", ham(k, "odeyen"));
    koy("Avukata ödendi", ham(k, "avukata"));
    koy("Tahsil edilecek", ham(k, "tahsil"));
    koy("Sorumlu", ham(k, "sorumlu"));
  } else if (tur === "anlasma") {
    koy("Müvekkil", ham(k, "muvekkil"));
    koy("Dosya", ham(k, "dosyaNo"));
    koy("Açıklama", ham(k, "aciklama"));
    koy("Tür", ham(k, "tur"));
    koy("Tarih", ham(k, "sozlesmeTarihi"));
    koy("Tutar", TL(ham(k, "tutar"), birim));
    koy("Tahsil eden", ham(k, "sorumlu"));
  } else if (tur === "dosya") {
    koy("Müvekkil", ham(k, "muvekkil"));
    koy("Karşı taraf", ham(k, "karsi"));
    koy("Mahkeme", ham(k, "merci", "mahkeme"));
    koy("Esas", ham(k, "esas"));
    koy("Konu", ham(k, "konu"));
    koy("Sorumlu", ham(k, "sorumlu"));
  } else if (tur === "durusma") {
    koy("Mahkeme", ham(k, "mahkeme", "merci"));
    koy("Esas", ham(k, "esas"));
    koy("Davacı", ham(k, "davaci"));
    koy("Davalı", ham(k, "davali"));
    koy("Tarih ve saat", [ham(k, "tarih"), ham(k, "saat")].filter(Boolean).join(" "));
    koy("Konu", ham(k, "konu"));
    koy("Dosya", ham(k, "dosya", "dosyaNo"));
  } else {
    koy("Metin", ham(k, "ad", "gorev", "konu", "ozet", "kunye", "not", "tur"));
    koy("Dosya", ham(k, "dosya", "dosyaNo"));
    koy("Tarih", ham(k, "tarih", "son"));
    koy("Kim", ham(k, "kim", "sorumlu"));
  }
  koy("Kaynak", `${sekme} satır ${k.satir}`);
  return p.map(([b, d]) => `${b}: ${d}`).join(" · ");
}
