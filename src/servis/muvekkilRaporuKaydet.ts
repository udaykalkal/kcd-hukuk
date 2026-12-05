import { driveDosyaAdi } from "../alan/belge/liste";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { alindi } from "../oturum/kayitSonucu";
import type { PdfSatiri } from "../google/aktarici";
import type { Oturum } from "../oturum/oturum";
import { pdfSatirlari } from "./disaAktar";
import { topluRaporKagidi, topluRaporSayfalari, type TopluRapor } from "./muvekkilRaporu";
import { xlsxYap } from "./xlsx";

/** The note kind that marks "a report went into the client's folder" in the client's records. */
export const RAPOR_NOT_TURU = "rapor";
/** The folder of the reports inside the client's own Drive folder. */
export const RAPOR_KLASORU = "Raporlar";

export const RAPOR_MIME = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } as const;

export const raporPdfSatirlari = (r: TopluRapor): PdfSatiri[] => pdfSatirlari(topluRaporKagidi(r), { tamAd: "Kolan Coşkuner Doğan", antet: "Hukuk · Law" });
export const raporExcel = (r: TopluRapor): Uint8Array => xlsxYap(topluRaporSayfalari(r));
export const raporAdi = (r: TopluRapor, gun: string, surum: number, uzanti: "pdf" | "xlsx"): string => driveDosyaAdi({ tarih: gun, muvekkil: r.muvekkil, baslik: "Durum raporu", surum, uzanti });

/**
 * "Drive'a kaydet" of a client report: the PDF and the workbook are both made first, then put into "Raporlar" inside the
 * client's folder as new files, and only then the client's records get the note. Nothing in Drive is replaced or removed.
 */
export async function raporuDriveKaydet(g: { oturum: Pick<Oturum, "belgePdf" | "belgeKlasorAc" | "drive" | "komut" | "komutNo">; rapor: TopluRapor; muvekkilNo: string; ust: string; gun: string; surum: number }): Promise<Sonuc<{ adlar: string[]; adres: string; notYazildi: boolean }>> {
  const pdf = await g.oturum.belgePdf(raporPdfSatirlari(g.rapor));
  if (!pdf.ok) return pdf;
  const drive = await g.oturum.drive();
  if (!drive) return red("bagli_degil");
  const klasor = await g.oturum.belgeKlasorAc({ ust: g.ust, ad: RAPOR_KLASORU });
  if (!klasor.ok) return klasor;
  const adlar: string[] = [];
  for (const [uzanti, bayt] of [["pdf", pdf.deger], ["xlsx", raporExcel(g.rapor)]] as const) {
    const y = await drive.yukle({ ad: raporAdi(g.rapor, g.gun, g.surum, uzanti), ust: klasor.deger.id, bayt, mime: RAPOR_MIME[uzanti] });
    // a file that already arrived stays (nothing in Drive is removed): the answer names it
    if (!y.ok) return adlar.length ? red(y.kod, { ...y.p, konan: adlar.join(", ") }) : y;
    adlar.push(y.deger.ad);
  }
  const not = await g.oturum.komut("notEkle", { komutId: g.oturum.komutNo(), m: g.muvekkilNo, tur: RAPOR_NOT_TURU, metin: `Müvekkil durum raporu Drive’a kaydedildi (${RAPOR_KLASORU}): ${g.rapor.dosyalar.map((d) => d.kayit).join(", ")}.` });
  return tamam({ adlar, adres: klasor.deger.adres, notYazildi: alindi(not) });
}
