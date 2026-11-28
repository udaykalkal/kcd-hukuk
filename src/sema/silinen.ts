import type { AlanBaslik } from "./baslik";

/** The title of every file's removal log. */
export const SILINEN_SEKME_AD = "SİLİNENLER";
/** The reason of the log line that brings a removed record back. */
export const GERI_GETIRILDI = "Geri getirildi";

/** One archive layout, shared by every SİLİNENLER tab that still has these seven headings. */
export const SILINEN_ALAN: readonly AlanBaslik[] = [
  { alan: "tarih", basliklar: ["SİLİNME TARİHİ"], tur: "tarih", yazar: "program", gizlilik: "-" },
  { alan: "silen", basliklar: ["SİLEN"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "neden", basliklar: ["NEDEN"], tur: "metin", yazar: "program", gizlilik: "serbest" },
  { alan: "kaynakSekme", basliklar: ["KAYNAK SEKME"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "kaynakSatir", basliklar: ["KAYNAK SATIR"], tur: "sayi", yazar: "program", gizlilik: "-" },
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-" },
  { alan: "ozet", basliklar: ["ÖZET"], tur: "metin", yazar: "program", gizlilik: "serbest" },
];

/** The Gelir file's SİLİNENLER: the same seven headings, but ÖZET holds NET, so it never leaves (gelir.md, privacy override). */
export const SILINEN_GELIR_ALAN: readonly AlanBaslik[] = SILINEN_ALAN.map((a) =>
  a.alan === "ozet" ? { ...a, gizlilik: "gelirPara" as const } : a,
);
