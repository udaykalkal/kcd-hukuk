import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { klasorKimligi } from "../google/aktarici";
import type { Oturum } from "../oturum/oturum";

/** The subfolders every dosya folder is opened with (the office's standard). */
export const DOSYA_ALT_KLASORLERI = ["1- Dilekçelerimiz", "2- Duruşma Tutanakları", "3- Mahkeme Kararları", "4- Müzekkere Cevapları"] as const;

/** The longest dosya title that goes into a folder name. */
export const KLASOR_BASLIK_SINIRI = 80;

type KlasorOturumu = Pick<Oturum, "al" | "belgeKokleri" | "belgeKlasorAc" | "komut" | "komutNo">;

/** What the person gets back: the folder, its address, whether it was newly made, and whether the record now holds the link. */
export interface KlasorSonucu {
  id: string;
  adres: string;
  ad: string;
  yeni: boolean;
  /** The link is in the record's Drive cell, or will be: see `bekliyor`. */
  bagli: boolean;
  /** The write waits for the request budget; the waiting list makes it again, so the link follows in a moment. */
  bekliyor: boolean;
}

const trKucuk = (s: string) => s.trim().toLocaleLowerCase("tr");
const bosluk = (s: string) => s.replace(/\s+/g, " ").trim();

/** The title in a dosya folder's name: its subject, else "<mahkeme> <esas>", cut to 80 characters. */
export function klasorBasligi(g: { konu?: string | undefined; mahkeme?: string | undefined; esas?: string | undefined }): string {
  // a folder name cannot hold "/" (Drive would take it; the relay turns it into a space): an esas "2026/77" reads "2026-77"
  const t = (bosluk(g.konu ?? "") || bosluk(`${g.mahkeme ?? ""} ${g.esas ?? ""}`)).replace(/\s*\/\s*/g, "-");
  return t.length > KLASOR_BASLIK_SINIRI ? t.slice(0, KLASOR_BASLIK_SINIRI).trim() : t;
}

/** How long to wait before each further try of a link write the request budget refused (the budget's window is a minute). */
export const BAGLANTI_BEKLEMELERI_MS = [20_000, 30_000, 45_000] as const;

/** Test seam: how the service waits. */
export const zaman = { bekle: (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms)) };

const yazildiMi = (y: { durum: string; kod?: string }): boolean => y.durum === "yazildi" || y.durum === "bekliyor" || (y.durum === "reddedildi" && y.kod === "degisiklik_yok");

/**
 * Writes the folder's link into the record. A write that waits (`bekliyor`) is on the waiting list and is made by
 * itself. A write the request budget REFUSED (the minute's share was used by the record's own save) is not lost
 * either: it is tried again in the background after a wait, up to three times, while the lawyer goes on working. The
 * answer says `bekliyor` in both cases, so the screen says "birazdan yazılacak" and that is true.
 */
async function baglaYaz(oturum: KlasorOturumu, ad: "dosyaAlanDuzenle" | "muvekkilKlasorBagla", girdi: Record<string, unknown>): Promise<{ bagli: boolean; bekliyor: boolean }> {
  const dene = async () => (await oturum.komut(ad, { ...girdi, komutId: oturum.komutNo() } as never)).yanit as { durum: string; kod?: string };
  const y = await dene();
  if (y.durum === "reddedildi" && y.kod === "kota") {
    void (async () => {
      for (const ms of BAGLANTI_BEKLEMELERI_MS) {
        await zaman.bekle(ms);
        const t = await dene();
        if (!(t.durum === "reddedildi" && t.kod === "kota")) return;
      }
    })();
    return { bagli: true, bekliyor: true };
  }
  return { bagli: yazildiMi(y), bekliyor: y.durum === "bekliyor" };
}

/**
 * The root a müvekkil's folder goes under: the office's own "müvekkil kökü" (or a row that names no büro the office has).
 * The working Drive always stays the office's; a büro only separates the work, so another büro's root is never borrowed.
 */
async function muvekkilKoku(oturum: KlasorOturumu): Promise<Sonuc<string>> {
  const k = await oturum.belgeKokleri();
  if (!k.ok) return k;
  const b = oturum.al().magaza?.baglanti;
  const kokler = k.deger.filter((x) => x.yazma && trKucuk(x.rol) === "müvekkil kökü");
  const kok = kokler.find((x) => trKucuk(x.buro) === trKucuk(b?.anaBuro ?? "")) ?? kokler.find((x) => !(b?.burolar ?? []).some((y) => trKucuk(y.kod) === trKucuk(x.buro)));
  return kok ? tamam(kok.id) : red("klasor_koku_yok");
}

/** Opens "<M-no> <ad>" under the office's müvekkil kökü (or finds it) and writes its link into the müvekkil row. */
export async function muvekkilKlasoruAc(oturum: KlasorOturumu, g: { muvekkilNo: string; ad: string }): Promise<Sonuc<KlasorSonucu>> {
  const kok = await muvekkilKoku(oturum);
  if (!kok.ok) return kok;
  const ad = bosluk(`${g.muvekkilNo} ${g.ad}`);
  const s = await oturum.belgeKlasorAc({ ust: kok.deger, ad });
  if (!s.ok) return s;
  const b = await baglaYaz(oturum, "muvekkilKlasorBagla", { kayit: g.muvekkilNo, klasor: s.deger.adres });
  return tamam({ id: s.deger.id, adres: s.deger.adres, ad: s.deger.ad, yeni: s.deger.yeni, ...b });
}

/**
 * Opens "<D-no> · <başlık>" with the standard subfolders inside the müvekkil's folder (made first when the müvekkil has
 * none) and writes its link into the dosya row. `muvekkilKlasoru` is what the müvekkil record holds, when it holds one.
 */
export async function dosyaKlasoruAc(
  oturum: KlasorOturumu,
  g: { dosyaNo: string; baslik: string; muvekkilNo: string; muvekkilAd: string; muvekkilKlasoru?: string },
): Promise<Sonuc<KlasorSonucu>> {
  let ust = klasorKimligi(g.muvekkilKlasoru ?? "");
  if (!ust) {
    const m = await muvekkilKlasoruAc(oturum, { muvekkilNo: g.muvekkilNo, ad: g.muvekkilAd });
    if (!m.ok) return m;
    ust = m.deger.id;
  }
  const baslik = klasorBasligi({ konu: g.baslik });
  const ad = baslik ? `${g.dosyaNo} · ${baslik}` : g.dosyaNo;
  const s = await oturum.belgeKlasorAc({ ust, ad, alt: DOSYA_ALT_KLASORLERI });
  if (!s.ok) return s;
  const b = await baglaYaz(oturum, "dosyaAlanDuzenle", { dosya: g.dosyaNo, alan: "drive", deger: s.deger.adres });
  return tamam({ id: s.deger.id, adres: s.deger.adres, ad: s.deger.ad, yeni: s.deger.yeni, ...b });
}
