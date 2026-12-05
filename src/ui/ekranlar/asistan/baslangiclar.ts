import type { Oneri, TurIs } from "../../../alan/asistan/sorgular";

/** One calm start of an empty conversation: its name, the job it chooses and, in a file, the sentence it puts into the box. */
export interface Baslangic {
  ad: string;
  is: TurIs;
  soru?: string;
}

/** On the Asistan page: the four things a lawyer comes to do. "Emsal bul" is not among them: it starts from a file or a paper. */
const GENEL: readonly Baslangic[] = [
  { ad: "Belge yaz", is: "dilekce" },
  { ad: "Belge özetle", is: "ozetle" },
  { ad: "Tarih ve süreleri çıkar", is: "takvim" },
  { ad: "Müvekkile yazı", is: "eposta" },
];

/** In a file: the file's own suggestions (a near hearing or an open deadline leads), and "Belge yaz" where none of them writes. */
export function baslangicListesi(dosyaninki: readonly Oneri[] | null): Baslangic[] {
  if (!dosyaninki) return [...GENEL];
  const liste: Baslangic[] = dosyaninki.map((o) => ({ ad: o.etiket, is: o.is, soru: o.soru }));
  return liste.some((b) => b.is === "dilekce") ? liste : [...liste, { ad: "Belge yaz", is: "dilekce" }];
}
