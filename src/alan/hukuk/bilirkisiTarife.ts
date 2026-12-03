import { kurusOku, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { tlMetni } from "./hesap";
import { ucretDonemi } from "./ucretDonemi";

export const BILIRKISI_KAYNAK = "https://rayp.adalet.gov.tr/resimler/109/dosya/2026-yili-bilirkisilik-asgari-ucret-tarifesi06-01-20268-15-am.pdf"; // yil-izinli: the address of the published 2026 expert tariff (a source, data)
/** The categories of the expert-fee tariff and their 2026 amounts (TL). The amounts are NOT read by any calculation: they are the seed the office approves into Resmî tablolar. */
export const BILIRKISI_MERCILERI = [
  ["icra-dairesi", "İcra ve iflas daireleri ve satış memurlukları", 2200],
  ["sulh-hukuk", "Sulh hukuk ve tüketici mahkemeleri", 2200],
  ["icra-mahkemesi", "İcra hukuk ve icra ceza mahkemeleri", 2200],
  ["asliye-hukuk", "Asliye hukuk mahkemeleri", 3600],
  ["aile", "Aile, iş ve kadastro mahkemeleri", 2800],
  ["ticaret", "Asliye ticaret ve fikri ve sınai haklar mahkemeleri", 4100],
  ["idare", "İdare ve vergi mahkemeleri", 3600],
  ["savcilik", "Cumhuriyet başsavcılığı soruşturmaları", 2200],
  ["sulh-ceza", "Sulh ceza hâkimlikleri", 2200],
  ["asliye-ceza", "Asliye ceza mahkemeleri", 3600],
  ["agir-ceza", "Ağır ceza mahkemeleri", 4100],
  ["bolge", "Bölge adliye ve bölge idare mahkemeleri", 4200],
  ["ilk-derece", "Yargıtay ve Danıştay (ilk derece sıfatıyla)", 5100],
] as const;

export function bilirkisiDonemi(ad: string) {
  const [tur, aralik, kaynak, fazla] = ad.split(" | ");
  const donem = aralik && ucretDonemi(aralik);
  if (!donem || !kaynak?.trim() || fazla !== undefined || donem.bas.slice(0, 4) !== donem.son.slice(0, 4)) return null;
  if (tur !== "Özel hukuk tüzel kişisi" && !BILIRKISI_MERCILERI.some(([, isim]) => isim === tur)) return null;
  return { tur, ...donem, kaynak };
}

/** What the expert-fee table says for one category on one day: no row, two rows, or one row (its figure in kuruş, null if unreadable, and its source). */
export type BilirkisiSatiri = { durum: "yok" } | { durum: "cakisma" } | { durum: "var"; tutar: number | null; kaynak: string };
/** Reads the table for a category (the person's kind of expert) and a day. */
export type BilirkisiOku = (tur: string, gun: string) => BilirkisiSatiri;

/** The reader over the rows of the screen's own view of the table (the old way; the screens still pass these rows). */
export function bilirkisiSatirOkuyucu(rows: readonly { a: string; b: string }[]): BilirkisiOku {
  return (tur, gun) => {
    const eslesen = rows.flatMap((r) => {
      const d = bilirkisiDonemi(r.a);
      return d && d.tur === tur && d.bas <= gun && gun <= d.son ? [{ d, tutar: kurusOku(r.b) }] : [];
    });
    if (eslesen.length > 1) return { durum: "cakisma" };
    const k = eslesen[0];
    return k ? { durum: "var", tutar: k.tutar.ok ? k.tutar.deger : null, kaynak: k.d.kaynak } : { durum: "yok" };
  };
}

export function bilirkisiTarifesi(a: Record<string, string>, rows: readonly { a: string; b: string }[]) {
  return bilirkisiTarifesiOku(a, bilirkisiSatirOkuyucu(rows));
}

/** The expert fee, reading the tariff row through `oku` (the table's one reader). */
export function bilirkisiTarifesiOku(a: Record<string, string>, oku: BilirkisiOku) {
  const red = (metin: string) => ({ ok: false as const, metin, adimlar: [] as string[] });
  const gun = tarihOku(a.tarih ?? "");
  if (!gun.ok) return red("Bilirkişinin görevlendirildiği tarihi girin.");
  const merci = BILIRKISI_MERCILERI.find(([id]) => id === a.merci);
  if (!merci || !["gercek", "tuzel"].includes(a.kisi ?? "")) return red("Görevlendiren merci ve bilirkişi türünü seçin.");
  const tur = a.kisi === "tuzel" ? "Özel hukuk tüzel kişisi" : merci[1];
  const satir = oku(tur, gun.deger);
  if (satir.durum === "cakisma") return red("Bu tarih ve kategori için birden fazla tarife var. Resmî tablolardaki tarih aralıklarını düzeltin.");
  const kayit = satir.durum === "var" ? satir : undefined;
  if (kayit && (kayit.tutar === null || kayit.tutar <= 0)) return red("Kayıtlı tarife tutarını kontrol edin.");
  // R-17 (2.22): no built-in 2026 amounts any more. Without the table's own row for that day and category there is no figure; the
  // amounts of BILIRKISI_MERCILERI are only the seed the office approves into Resmî tablolar (a row, with its period and source).
  if (!kayit) return red(`${gun.deger.slice(0, 4)} tarihli görevlendirme için bilirkişi tarifesi girilmedi · yönetici girer. Resmî tablolar bölümünde yayımlanan tarifenin dönemini, kategorisini ve dayanağını kaydedin.`);
  const taban = kayit.tutar as Kurus;
  const kaynak = kayit.kaynak;
  if (a.rapor === "yeni-soru" && a.odeme !== "yok" && !a.takdir?.trim()) return red("Yeni sorular için ek ücret takdir edilmişse karardaki tutarı girin. Ek ücret verilmemişse 0 yazın.");
  const odemeYok = a.odeme === "yok";
  if (odemeYok && !a.karar?.trim()) return red("Ücret ve gider ödenmemesi için merci kararının tarih veya numarasını girin.");
  const takdir = a.takdir?.trim() ? kurusOku(a.takdir) : { ok: true, deger: odemeYok || a.rapor === "tamamlama" ? 0 as Kurus : taban } as const;
  const gider = a.gider?.trim() ? kurusOku(a.gider) : { ok: true, deger: 0 as Kurus } as const;
  if (!takdir.ok || takdir.deger < 0 || !gider.ok || gider.deger < 0) return red("Ücret ve gider geçerli, negatif olmayan TL tutarları olmalıdır.");
  if (odemeYok && (takdir.deger || gider.deger)) return red("Ödeme yapılmaması kararında ücret ve gider sıfır olmalıdır.");
  if (a.rapor === "tamamlama" && takdir.deger !== 0) return red("Eksiklik, belirsizlik veya cevapsız soru için ek rapora ayrıca ücret verilmez.");
  if (a.takdir?.trim() && !a.karar?.trim()) return red("Takdir edilen ücret için merci kararının tarih veya numarasını girin.");
  if (gider.deger > 0 && !a.belge?.trim()) return red("Belgeli gider için makbuz veya gider belgesinin numarasını girin.");
  const toplam = takdir.deger + gider.deger;
  if (!Number.isSafeInteger(toplam)) return red("Toplam tutar hesap sınırını aşıyor.");
  return { ok: true as const, metin: "", buyuk: tlMetni(toplam as Kurus), alt: "Brüt ücret ve belgeli gider toplamı", adimlar: [
    `Görevlendirme ${gun.deger} · ${merci[1]} · ${tur === merci[1] ? "Gerçek kişi" : tur}.`,
    `Tarife ücreti ${tlMetni(taban)} · ${kaynak}`,
    `Brüt ücret ${tlMetni(takdir.deger)}${odemeYok || a.takdir?.trim() ? " · Merci kararı " + a.karar : ""}. Ücretten yapılacak vergi kesintisi hesaplanmadı.`,
    `Belgeli gider ${tlMetni(gider.deger)}${gider.deger ? " · " + a.belge : ""}. Ayrı sarf kararıyla ödenir; varsa önceki gider avansı ayrıca mahsup edilir.`,
  ] };
}
