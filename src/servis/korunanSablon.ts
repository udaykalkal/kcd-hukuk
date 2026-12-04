import { asilAlanlar, korunanParca } from "./asilKopya";
import { belgeOzu } from "./belgeOzu";
import { zipYap } from "./disaAktar";
import { EVRAK_AZAMI, zipAdlari, zipGirdisi } from "./uyapOku";
import type { Taslak } from "../alan/belge/kagit";
type Asil = NonNullable<Taslak["asil"]>;

export async function sablonuTani(b: Uint8Array, tur: Asil["tur"], id: string): Promise<Asil> {
  const adlar = zipAdlari(b);
  if (
    b.length > EVRAK_AZAMI ||
    !adlar.includes(tur === "docx" ? "word/document.xml" : "content.xml") ||
    new Set(adlar).size !== adlar.length
  )
    throw new Error("Asıl şablon okunamadı.");
  if (adlar.some((ad) => /^(_xmlsignatures\/|sign\.sgn$)|vbaProject|^word\/comments/i.test(ad)))
    throw new Error("Şablon için imzasız, yorumsuz ve makrosuz bir ana nüsha seçin.");
  const alanlar = await asilAlanlar(b, tur);
  return { id, tur, oz: await belgeOzu(b), alanlar };
}

/**
 * The native master with its fields filled. A Word field may hold several lines (line breaks inside its paragraph); a UYAP field
 * is one paragraph. `taslak`: a copy to look at, open fields allowed and each marked in the text.
 */
export async function sablonuDoldur(b: Uint8Array, asil: Asil, degerler: readonly string[], secenek: { taslak?: boolean } = {}): Promise<Uint8Array> {
  if ((await belgeOzu(b)) !== asil.oz)
    throw new Error("Şablonun aslı değişti. Taslağı başlatırken kullanılan dosyayı seçin.");
  const temiz = degerler.map((v) => v.replace(/\r\n?/g, "\n"));
  if (temiz.length !== asil.alanlar.length || (!secenek.taslak && temiz.some((v) => !v.trim()))) throw new Error("Her alanı doldurun.");
  if (temiz.some((v) => /[\x00-\x08\x0b\x0c\x0e-\x1f]|\{\{|\}\}/.test(v))) throw new Error("Alan değerlerinden {{ }} işaretlerini ve görünmeyen karakterleri kaldırın.");
  if (asil.tur === "udf" && temiz.some((v) => v.trim().includes("\n"))) throw new Error("UYAP şablonunda her alan tek paragraf olmalı.");
  const degisiklik = asil.alanlar.map((a, i) => ({ eski: "{{" + a + "}}", yeni: temiz[i]!.trim() ? (asil.tur === "udf" ? temiz[i]!.trim() : temiz[i]!) : `[DOLDURULACAK: ${a}]` }));
  const { sonuc } = await alanlariDegistir(b, asil.tur, degisiklik);
  if ((await asilAlanlar(sonuc, asil.tur)).length) throw new Error("Şablonda doldurulmamış alan kaldı.");
  return sonuc;
}

async function alanlariDegistir(b: Uint8Array, tur: Asil["tur"], degisiklik: { eski: string; yeni: string }[]) {
  const adet = degisiklik.map(() => 0);
  const parcalar: [string, Uint8Array][] = [];
  let toplam = 0;
  for (const ad of zipAdlari(b)) {
    const veri = await zipGirdisi(b, ad);
    if (!veri || (toplam += veri.length) > 64 * 1024 * 1024) throw new Error("Şablon paketi tam okunamadı.");
    if (!ad.endsWith(".xml")) {
      parcalar.push([ad, veri]);
      continue;
    }
    const xml = new TextDecoder().decode(veri);
    if (/<w:(?:ins|del|moveTo|moveFrom|trackRevisions)\b/.test(xml))
      throw new Error("Şablondaki izlenen değişiklikleri Word’de sonuçlandırın.");
    const yeni = korunanParca(ad, xml, degisiklik, adet, tur === "udf");
    parcalar.push([ad, yeni === xml ? veri : new TextEncoder().encode(yeni)]);
  }
  if (adet.some((n) => !n)) throw new Error("Bütün alanlar asıl belgede bulunamadı.");
  return { sonuc: degisiklik.length ? zipYap(parcalar) : b.slice(), adet };
}

/** Prepare a new, unsigned field master from exact, explicitly chosen phrases in a fixed original. */
export async function sablonAlanlariniIsaretle(
  b: Uint8Array,
  asil: Asil,
  alanlar: readonly { eski: string; ad: string }[],
) {
  if ((await belgeOzu(b)) !== asil.oz || asil.alanlar.length)
    throw new Error("İşaretleme için ilk, alansız ana nüshayı seçin.");
  if (!alanlar.length || alanlar.length > 100 || new Set(alanlar.map((a) => a.ad)).size !== alanlar.length)
    throw new Error("Her değişken için ayrı bir alan adı kullanın.");
  const d = alanlar.map((a) => {
    if (!a.eski.trim() || /[\r\n{}]/.test(a.eski) || !/^[\p{L}\d][\p{L}\d _:-]{0,79}$/u.test(a.ad))
      throw new Error("Tek paragraftan bir metin ve geçerli bir alan adı girin.");
    return { eski: a.eski, yeni: "{{" + a.ad + "}}" };
  });
  for (const [i, a] of d.entries()) {
    if (d.some((x, j) => i !== j && (x.eski.includes(a.eski) || x.yeni.includes(a.eski))))
      throw new Error("Alan metinleri çakışıyor. Daha ayırt edici bir ifade seçin.");
  }
  const { sonuc, adet } = await alanlariDegistir(b, asil.tur, d);
  const gercek = await asilAlanlar(sonuc, asil.tur);
  if (gercek.length !== d.length || alanlar.some((a) => !gercek.includes(a.ad)))
    throw new Error("Alanların tamamı doğrulanamadı.");
  return { sonuc, adet };
}
