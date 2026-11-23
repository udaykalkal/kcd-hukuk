import type { AlanBaslik } from "./baslik";

/** One archive layout, shared by every SİLİNENLER tab that still has these seven headings. */
export const SILINEN_ALAN: readonly AlanBaslik[] = [
  { alan: "tarih", basliklar: ["SİLİNME TARİHİ"], tur: "tarih", yazar: "program", gizlilik: "-" },
  { alan: "silen", basliklar: ["SİLEN"], tur: "metin", yazar: "program" },
  { alan: "neden", basliklar: ["NEDEN"], tur: "metin", yazar: "program", gizlilik: "serbest" },
  { alan: "kaynakSekme", basliklar: ["KAYNAK SEKME"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "kaynakSatir", basliklar: ["KAYNAK SATIR"], tur: "sayi", yazar: "program", gizlilik: "-" },
  { alan: "kayit", basliklar: ["KCD NO"], yazar: "program", gizlilik: "-" },
  { alan: "ozet", basliklar: ["ÖZET"], tur: "metin", yazar: "program" },
];
