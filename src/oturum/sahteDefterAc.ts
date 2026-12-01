import type { Deger } from "../cekirdek/kayit";
import { bugun } from "../cekirdek/tarih";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { SahteSheets } from "../google/sheets.sahte";

/**
 * For tests and the made-up office only: what the relay's route `masraf-defteri-ac` does (hizmet/aktarici/tabloDeposu.mjs,
 * `masrafDefteriAc`), on the fake sheets. One empty workbook with the newest ledger's tabs and heading rows, registered as
 * TABLOLAR and SEKMELER rows of its own year; the year must be the clock's year or next to it; asked again it answers the same ledger.
 */
export function masrafDefteriAcSahte(sheets: SahteSheets, baglanti: string, simdi: () => Date): (yil: number) => Promise<Sonuc<{ id: string; ad: string; acildi: boolean }>> {
  let sayac = 0;
  return async (yil) => {
    const buYil = Number(bugun(simdi()).slice(0, 4));
    if (!Number.isInteger(yil) || Math.abs(yil - buYil) > 1) return red("masraf_yili_gecersiz", { yil: String(yil) });
    const rol = `masraf:${yil}`;
    const t = sheets.hucreler(baglanti, "TABLOLAR"); // katman: baslik-degil
    const var_ = t.find((r, i) => i > 0 && r[0] === rol);
    if (var_) return tamam({ id: String(var_[1]), ad: String(var_[2]), acildi: false });
    const kaynak = t
      .map((r, i) => ({ r, i, y: /^masraf:(\d{4})$/.exec(String(r[0]))?.[1] }))
      .filter((x) => x.i > 0 && x.y)
      .sort((a, b) => Number(b.y) - Number(a.y))[0];
    if (!kaynak) return red("masraf_defteri_acilamadi");
    const kaynakId = String(kaynak.r[1]);
    const bilgi = await sheets.bilgi(kaynakId);
    if (!bilgi.ok) return bilgi;
    const sekmeSatirlari = sheets.hucreler(baglanti, "SEKMELER").filter((r, i) => i > 0 && r[0] === String(kaynak.r[0])); // katman: baslik-degil
    const id = `masraf-${yil}-${String(++sayac).padStart(12, "0")}`;
    const ad = `${yil}-MASRAF DEFTERİ`;
    const sekmeler: Record<string, Deger[][]> = {};
    const idler: Record<string, number> = {};
    for (const s of bilgi.deger.sekmeler) {
      const k = sekmeSatirlari.find((r) => String(r[1]) === String(s.sekmeId));
      const bas = Math.max(1, Number(k?.[6] ?? 2) - 1);
      sekmeler[s.ad] = sheets.hucreler(kaynakId, s.ad).slice(0, bas);
      idler[s.ad] = s.sekmeId;
    }
    sheets.dosyaKur(id, ad, sekmeler, { sekmeIdleri: idler });
    const yaz = (sekme: string, satir: Deger[]): void => {
      const n = sheets.hucreler(baglanti, sekme).length + 1;
      satir.forEach((h, j) => sheets.elleYaz(baglanti, sekme, n, j + 1, h));
    };
    yaz("TABLOLAR", [rol, id, ad, String(yil), String(kaynak.r[4] ?? "tr_TR")]); // katman: baslik-degil
    for (const r of sekmeSatirlari) yaz("SEKMELER", [rol, ...r.slice(1)]); // katman: baslik-degil
    return tamam({ id, ad, acildi: true });
  };
}
