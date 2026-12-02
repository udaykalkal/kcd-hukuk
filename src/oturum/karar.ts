import type { HataKodu } from "../cekirdek/hata";
import type { SheetsPlug } from "../google/sheets";
import { baglantiyiYenile, dosyaOku, type Magaza } from "./baglan";
import { komutKos, type KomutYaniti, type KosuBaglami } from "./komutKos";

/**
 * The commands that record a DECISION other people also make (docs/MIMARI.md §4): a tie from the Eşleşmemiş list, and the settings
 * lists of rejected ties and dismissed pairs. They are planned on the sheet as it is now, not on the screen that was open:
 * what another person decided a minute ago is then recognised instead of being answered as a conflict.
 */
const KARAR_KOMUTLARI: ReadonlySet<string> = new Set(["kayitMuvekkileBagla", "ayarYaz"]);
/** The settings that only grow: a pair already there is the wanted state, not a refusal. */
const EKLEMELI: ReadonlySet<string> = new Set(["birlesmeyenCiftler", "eslesmeReddedilen", "sablonGizli", "ofisOnay", "ofisOnayGecmis", "hukukiSatirOnayi", "tarifeGunuOnayi"]);

/** The one file that holds what a decision depends on: the rows being tied, or the settings. Only that is read again (every read costs requests). */
function okunacaklar(m: Magaza, ad: string, girdi: unknown): string[] {
  if (ad === "ayarYaz") return ["baglanti"];
  const tur = (girdi as { tur?: string } | null)?.tur;
  if (tur === "masraf") return Object.keys(m.dosyalar).filter((r) => r.startsWith("masraf:"));
  if (tur === "dosya") return ["dosya"];
  return ["gelir"];
}

/** Reads the files again, all or nothing; the store the screens show is replaced by the fresh one. */
async function tazele(b: KosuBaglami, roller: readonly string[]): Promise<HataKodu | null> {
  const m = b.magaza();
  const sheets = await b.sheets();
  const bag = m?.baglanti;
  if (!m || !bag || !sheets) return null; // the command itself answers a missing connection
  const okuma = b.onbellekli(sheets as SheetsPlug);
  const dosyalar = { ...m.dosyalar };
  let yeni: Magaza = m;
  for (const rol of roller) {
    if (rol === "baglanti") {
      if (!m.baglantiDosyasi) continue;
      const n = await baglantiyiYenile(yeni, okuma, m.baglantiDosyasi.id);
      if (!n) return "baglanti_yok";
      yeni = n;
      continue;
    }
    if (!bag.tablolar[rol]) continue;
    const r = await dosyaOku(okuma, bag, rol);
    if (r.dosya.hata) return r.dosya.hata;
    dosyalar[rol] = r.dosya;
  }
  b.magazaYaz({ ...yeni, dosyalar });
  return null;
}

/** A wanted state that already holds is a quiet success: the screen closes its row, a notice says why when there is one. */
function tamam(y: KomutYaniti, girdi: unknown, uyari?: { kod: HataKodu; p?: Record<string, string> }): KomutYaniti {
  const komutId = (girdi as { komutId?: string } | null)?.komutId ?? "";
  return { yanit: { durum: "yazildi", komutId }, uyarilar: uyari ? [uyari] : y.uyarilar, etkinlik: null, geriAlinabilir: false };
}

/**
 * Runs a command by name. A decision command (see `KARAR_KOMUTLARI`) first reads what it depends on again. A conflict the executor
 * still finds (someone wrote in the moment between that read and the write) is answered by one more round on the fresh sheet, and only
 * that second attempt is put on the waiting list. "Already tied to the same müvekkil" and "pair already in the list" are done, not errors.
 */
export async function kararKos(b: KosuBaglami, ad: string, girdi: unknown): Promise<KomutYaniti> {
  if (!KARAR_KOMUTLARI.has(ad)) return komutKos(b, ad, girdi);
  let y: KomutYaniti | null = null;
  for (let deneme = 1; deneme <= 2; deneme++) {
    const m = b.magaza();
    if (m && b.kim()) {
      const hata = await tazele(b, okunacaklar(m, ad, girdi));
      if (hata) return { yanit: { durum: "reddedildi", kod: hata }, uyarilar: [], etkinlik: null, geriAlinabilir: false };
    }
    const son = deneme === 2;
    // The first round does not record a conflict (it is tried again on the fresh sheet). A save that is only waiting for
    // the request budget or the network ("bekliyor", "kismen") is not a conflict: it is run once more as a recording
    // attempt, exactly as komutKos does, so the part not yet written goes to the waiting list instead of being lost, and
    // it is not tried again here (a fresh read would be refused for the same reason).
    const ilkTur: KosuBaglami["calistir"] = async (plan, kaydet, taze) => {
      const r = await b.calistir(plan, false, taze);
      return kaydet && (r.durum === "bekliyor" || r.durum === "kismen") ? b.calistir(plan, true, taze) : r;
    };
    y = await komutKos(son ? b : { ...b, calistir: ilkTur }, ad, girdi);
    if (!son && y.yanit.durum === "cakisma") continue;
    break;
  }
  if (!y) return { yanit: { durum: "reddedildi", kod: "bagli_degil" }, uyarilar: [], etkinlik: null, geriAlinabilir: false };
  const yanit = y.yanit;
  if (yanit.durum === "reddedildi" && yanit.kod === "az_once_baglanmis") return tamam(y, girdi, { kod: "az_once_baglanmis", ...(yanit.p ? { p: yanit.p } : {}) });
  if (yanit.durum === "reddedildi" && yanit.kod === "degisiklik_yok" && ad === "ayarYaz" && EKLEMELI.has(String((girdi as { anahtar?: string } | null)?.anahtar ?? ""))) return tamam(y, girdi);
  return y;
}
