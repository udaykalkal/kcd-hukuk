import { TUR } from "../sema/tur";
import type { Magaza } from "./baglan";

export type DenetimTuru = "Tümü" | "Değişiklik" | "Silme" | "Dışa aktarma" | "Uyarıya rağmen" | "Sistem";

export interface DenetimSatiri {
  zaman: string;
  kim: string;
  tur: Exclude<DenetimTuru, "Tümü">;
  kayit: string;
  ne: string;
}

const sirala = (z: string): string => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}:\d{2})/.exec(z);
  return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}` : "";
};

function turu(kim: string, ne: string): DenetimSatiri["tur"] {
  const k = ne.toLocaleLowerCase("tr");
  if (kim === "") return "Sistem";
  if (/silindi|sildi|kaldırıldı|^\w*(sil|iptal|temizle)\b/i.test(k)) return "Silme";
  if (/dışa aktar|indirildi|pdf|word|udf|^disaaktar/i.test(k)) return "Dışa aktarma";
  if (/uyarıya rağmen|yine de/.test(k)) return "Uyarıya rağmen";
  return "Değişiklik";
}

/**
 * Who changed what, from the activity tab (ETKİNLİK): newest first. A line never carries an amount (the runner keeps
 * them out), so nothing is filtered out here. An unread tab gives no rows.
 */
export function denetimKaydi(m: Magaza, suz: { tur?: DenetimTuru; kim?: string } = {}): DenetimSatiri[] {
  const t = m.dosyalar.uygulama?.tablolar.find((x) => x.sekme.tur === TUR.etkinlik && x.okuma && x.hata === null);
  const satirlar = (t?.okuma?.kayitlar ?? []).map((k): DenetimSatiri => {
    const kim = (k.alanlar.kim?.ham ?? "").trim();
    const ne = (k.alanlar.olay?.ham ?? "").trim();
    return { zaman: (k.alanlar.tarihSaat?.ham ?? "").trim(), kim, tur: turu(kim, ne), kayit: (k.alanlar.kayit?.ham ?? "").trim(), ne };
  });
  return satirlar
    .filter((s) => (!suz.tur || suz.tur === "Tümü" || s.tur === suz.tur) && (!suz.kim || s.kim === suz.kim))
    .sort((a, b) => sirala(b.zaman).localeCompare(sirala(a.zaman)));
}
