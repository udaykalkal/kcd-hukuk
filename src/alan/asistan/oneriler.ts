import type { TurIs } from "./turKur";

/** One of the suggestions of an empty conversation: the label of the chip, the job it sets and the sentence it puts to work. */
export interface Oneri {
  etiket: string;
  is: TurIs;
  soru: string;
}

export interface OneriBaglami {
  /** A file is open (false: the general chat). */
  dosyaVar: boolean;
  /** Days until the next hearing (0 = today); null when there is none. */
  durusmaGunSonra: number | null;
  /** The name of the nearest open deadline ("Cevap"), or null. */
  acikSure: string | null;
}

const GENEL: Oneri[] = [
  { etiket: "Zamanaşımı süresi", is: "sor", soru: "Kira alacaklarında zamanaşımı süresi kaç yıldır?" },
  { etiket: "Tebliğ ve süre", is: "sor", soru: "Elektronik tebligatta sürenin başlangıcı nasıl hesaplanır?" },
  { etiket: "Dava şartı", is: "sor", soru: "İşçilik alacağı davasından önce arabuluculuk zorunlu mudur?" },
];

/** The three suggestions of an empty conversation: a hearing within three days, an open deadline, else the plain first steps. */
export function oneriler(b: OneriBaglami): Oneri[] {
  if (!b.dosyaVar) return GENEL.map((o) => ({ ...o }));
  const durusma = b.durusmaGunSonra !== null && b.durusmaGunSonra >= 0 && b.durusmaGunSonra <= 3;
  const birinci: Oneri = durusma
    ? { etiket: "Duruşma hazırlığı özeti", is: "ozetle", soru: "Yaklaşan duruşma için dosyanın durumunu, tarafların iddialarını ve duruşmada dikkat edilecek noktaları özetle." }
    : { etiket: "Dosyayı özetle", is: "ozetle", soru: "Okunan belgeleri ve bu dosyanın bugünkü durumunu özetle." };
  const sure = b.acikSure?.trim();
  const ikinci: Oneri = sure
    ? { etiket: `${sure} dilekçesi`, is: "dilekce", soru: `${sure} için dilekçe taslağı yaz.` }
    : { etiket: "Eksikleri bul", is: "eksik", soru: "Bu dosyada eksik görünen belgeleri, belirsiz bilgileri ve çelişkileri listele." };
  const ucuncu: Oneri = { etiket: "Tarih ve süreleri çıkar", is: "takvim", soru: "Okunan belgelerdeki tüm tarihleri ve süre ifadelerini çıkar." };
  return [birinci, ikinci, ucuncu];
}
