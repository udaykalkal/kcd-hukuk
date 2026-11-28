import { baslikNorm } from "../../cekirdek/metin";
import { tarihOku } from "../../cekirdek/tarih";
import { kapandiMi } from "../../sema/durumlar";
import type { DosyaTur } from "./sorgular";

/**
 * The stage of a dosya as the lawyer reads it. The sheet keeps DURUM (Derdest, Karara çıktı, İstinaf,
 * Yargıtay, Kapandı) and a free "hangi aşamada" text the office writes as it likes ("C3 YAPILACAK"); the stepper shows one
 * of the steps below, mapped from those two (and, for a dava still open, from whether a hearing already took place).
 * Display only: nothing here writes, and the stage is moved by events, never by a click on a step.
 */
export const ASAMA_ADIMLARI: Record<DosyaTur, readonly string[]> = {
  dava: ["Dilekçeler", "Ön inceleme", "Tahkikat", "Karar", "Kanun yolu", "Kesinleşti"],
  icra: ["Takip açıldı", "Tebliğ ve itiraz süresi", "Kesinleşti", "Haciz", "Satış", "Tahsil", "Kapandı"],
  sorusturma: ["Şikâyet", "İfade", "Delil", "KYOK veya İddianame", "İtiraz", "Kapandı"],
  arabuluculuk: ["Başvuru", "Toplantı", "Sonuç", "Son tutanak", "Kapandı"],
};

/** Words of the free text (folded to plain lower-case letters) that name a step; the first one found in the text wins. */
const SOZLER: Record<DosyaTur, readonly (readonly [string, string])[]> = {
  dava: [
    ["kesinles", "Kesinleşti"],
    ["kanun yolu", "Kanun yolu"],
    ["istinaf", "Kanun yolu"],
    ["temyiz", "Kanun yolu"],
    ["yargitay", "Kanun yolu"],
    ["karar", "Karar"],
    ["tahkikat", "Tahkikat"],
    ["yargilama", "Tahkikat"],
    ["on inceleme", "Ön inceleme"],
    ["dilekce", "Dilekçeler"],
    ["hazirlik", "Dilekçeler"],
  ],
  icra: [
    ["tahsil", "Tahsil"],
    ["satis", "Satış"],
    ["haciz", "Haciz"],
    ["kesinles", "Kesinleşti"],
    ["itiraz", "Tebliğ ve itiraz süresi"],
    ["teblig", "Tebliğ ve itiraz süresi"],
    ["takip", "Takip açıldı"],
  ],
  sorusturma: [
    ["kyok", "KYOK veya İddianame"],
    ["iddianame", "KYOK veya İddianame"],
    ["itiraz", "İtiraz"],
    ["delil", "Delil"],
    ["bilirkisi", "Delil"],
    ["ifade", "İfade"],
    ["sikayet", "Şikâyet"],
    ["ihbar", "Şikâyet"],
  ],
  arabuluculuk: [
    ["son tutanak", "Son tutanak"],
    ["sonuc", "Sonuç"],
    ["toplanti", "Toplantı"],
    ["basvuru", "Başvuru"],
  ],
};

/**
 * The step a dosya is at, or "" when nothing says. A closed dosya is at its last step (a lawsuit only when its stage says
 * it is final); a dava follows its DURUM (Karara
 * çıktı → Karar, İstinaf / Yargıtay → Kanun yolu); otherwise the office's own text is read; an open dava with no usable
 * text is at Tahkikat once a hearing has been held and at Dilekçeler before.
 */
export function gercekAsama(tur: DosyaTur, p: { durum: string; asama: string; gecmisDurusma: boolean }): string {
  const bulunan = adlandirilanAsama(tur, p);
  if (bulunan) return bulunan;
  return tur === "dava" && baslikNorm(p.durum) !== "" && !kapandiMi(p.durum) ? (p.gecmisDurusma ? "Tahkikat" : "Dilekçeler") : "";
}

/** The step the sheet itself names ("" when it names none); the Dosyalar list shows this one, and no chip when it is empty. */
export function adlandirilanAsama(tur: DosyaTur, p: { durum: string; asama: string }): string {
  const adimlar = ASAMA_ADIMLARI[tur];
  const son = adimlar[adimlar.length - 1] ?? "";
  // the last step of a lawsuit is a finding ("Kesinleşti"), not "closed": a closed one shows it only when the stage says so
  if (kapandiMi(p.durum)) return tur === "dava" ? (baslikNorm(p.asama).toLowerCase().includes("kesinles") ? son : "") : son;
  const durum = baslikNorm(p.durum).toLowerCase();
  if (tur === "dava") {
    // set by hand on the step bar: a final judgment keeps its status and says so in the stage cell
    if (durum === "karara cikti" && baslikNorm(p.asama).toLowerCase() === "kesinlesti") return "Kesinleşti";
    if (durum === "karara cikti") return "Karar";
    if (durum === "istinaf" || durum === "yargitay") return "Kanun yolu";
  }
  const metin = baslikNorm(p.asama).toLowerCase();
  return (metin === "" ? undefined : SOZLER[tur].find(([soz]) => metin.includes(soz))?.[1]) ?? "";
}

/** True when one of the rows is a hearing whose day is before `gunIso`. */
export function gecmisDurusmaVarMi(durusmalar: readonly Record<string, string>[], gunIso: string): boolean {
  return durusmalar.some((d) => {
    const t = tarihOku(d.tarih ?? "");
    return t.ok && t.deger < gunIso;
  });
}
