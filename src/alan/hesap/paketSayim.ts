import { PAKET_IDLERI } from "./paketler";
import { sahteTabloDeposu } from "./sahteTablolar";
import { hesapSonucu } from "./sonuc";
import { hesapKatalogu } from "./sorguKatalog";
import { tabloOkumaci } from "./tabloOkumaci";

/** One plain, complete input per package for the count script (`araclar/hesapSayim.mjs`): all invented. */
const ORNEK: Record<(typeof PAKET_IDLERI)[number], Record<string, string>> = {
  "iscilik-paketi": { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", ihbarIste: "evet", harcIste: "evet", harcTuru: "pesin", giderIste: "evet", taraf: "2", vekaletIste: "evet" }, // yil-izinli: invented example
  "icra-paketi": { ana: "250.000,00", tur: "yasal", faizBas: "2025-01-10", takip: "2025-03-03", hesap: "2026-03-20", evre: "once" }, // yil-izinli: invented example
  "kira-paketi": { mevcut: "20.000,00", yenileme: "2026-03-20", donemBasi: "2026-03-20", davaTarihi: "2026-04-01", artisSarti: "yok", kesinlesme: "2026-10-01", sonAy: "2026-12-01", faizBitis: "2026-11-23", vadeli: "hayir", faiz: "yasal" }, // yil-izinli: invented example
};

/**
 * The count script's "paket" counter: the packages that are NOT in the catalogue, or whose example input does not give a ledger of
 * two or more parts with no refused part. Empty when all three are in order.
 */
export function paketEksikleri(): string[] {
  const katalog = new Set(hesapKatalogu().filter((h) => h.paket).map((h) => h.id));
  return PAKET_IDLERI.filter((id) => {
    if (!katalog.has(id)) return true;
    const r = hesapSonucu(id, { alanlar: ORNEK[id] }, tabloOkumaci(sahteTabloDeposu(), "2026-11-23"), "2026-11-23"); // yil-izinli: invented example
    return !(r.ok && (r.parcalar?.length ?? 0) > 1 && r.parcalar?.every((p) => p.durum !== "red"));
  });
}
