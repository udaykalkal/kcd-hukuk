import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { klasorKimligi } from "../google/aktarici";
import type { Oturum } from "../oturum/oturum";

/** The subfolders every dosya folder is opened with (the office's standard). */
export const DOSYA_ALT_KLASORLERI = ["1- Dilekçelerimiz", "2- Duruşma Tutanakları", "3- Mahkeme Kararları", "4- Müzekkere Cevapları"] as const;

/** The longest dosya title that goes into a folder name. */
export const KLASOR_BASLIK_SINIRI = 80;

type KlasorOturumu = Pick<Oturum, "belgeKokleri" | "belgeKlasorAc" | "komut" | "komutNo">;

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

async function baglaYaz(oturum: KlasorOturumu, ad: "dosyaAlanDuzenle" | "muvekkilKlasorBagla", girdi: Record<string, unknown>): Promise<{ bagli: boolean; bekliyor: boolean }> {
  const y = await oturum.komut(ad, { ...girdi, komutId: oturum.komutNo() } as never);
  const bekliyor = y.yanit.durum === "bekliyor";
  return { bagli: y.yanit.durum === "yazildi" || bekliyor || (y.yanit.durum === "reddedildi" && y.yanit.kod === "degisiklik_yok"), bekliyor };
}

/** The root a müvekkil's folder goes under: the büro's own "müvekkil kökü", else the first writable one. */
async function muvekkilKoku(oturum: KlasorOturumu, buro: string): Promise<Sonuc<string>> {
  const k = await oturum.belgeKokleri();
  if (!k.ok) return k;
  const kokler = k.deger.filter((x) => x.yazma && trKucuk(x.rol) === "müvekkil kökü");
  const kok = kokler.find((x) => trKucuk(x.buro) === trKucuk(buro)) ?? kokler[0];
  return kok ? tamam(kok.id) : red("klasor_koku_yok");
}

/** Opens "<M-no> <ad>" under the büro's müvekkil kökü (or finds it) and writes its link into the müvekkil row. */
export async function muvekkilKlasoruAc(oturum: KlasorOturumu, g: { muvekkilNo: string; ad: string; buro: string }): Promise<Sonuc<KlasorSonucu>> {
  const kok = await muvekkilKoku(oturum, g.buro);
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
  g: { dosyaNo: string; baslik: string; muvekkilNo: string; muvekkilAd: string; buro: string; muvekkilKlasoru?: string },
): Promise<Sonuc<KlasorSonucu>> {
  let ust = klasorKimligi(g.muvekkilKlasoru ?? "");
  if (!ust) {
    const m = await muvekkilKlasoruAc(oturum, { muvekkilNo: g.muvekkilNo, ad: g.muvekkilAd, buro: g.buro });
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
