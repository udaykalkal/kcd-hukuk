import { takvimHucresiOku, takvimIsteniyor } from "../../cekirdek/takvimHucresi";
import { RENK, davetliler, isaretSatiri, zamanAraligi, type IstenenSonuc } from "../takvimOrtak";
import { durumKat, katla } from "./kural";
import type { GorevKaydi } from "./tipler";

/** What the wanted-event functions need to know about the record's dosya, resolved by the caller. */
export interface KayitAyari {
  /** The calendar chosen by the dosya's büro and the kind, `null` when none is bound or writable. */
  takvim: string | null;
  buroAdi: string;
  /** Empty when the record has no dosya. */
  dosyaNo: string;
  dosyaAdi: string;
  muvekkil: string;
  ekipEposta: Readonly<Record<string, string>>;
  /** The dosya is an arabuluculuk dosya: its toplantı takes the arabuluculuk colour, as the app draws it (U9). */
  arabuluculuk?: boolean;
}

/** A görev row is a toplantı when its TÜR says so. */
export const toplantiMi = (g: Pick<GorevKaydi, "tur">): boolean => katla(g.tur ?? "") === katla("Toplantı");

export const gorevTakvimTuru = (g: Pick<GorevKaydi, "tur">): "toplanti" | "gorev" => (toplantiMi(g) ? "toplanti" : "gorev");

function aciklama(ayar: KayitAyari, isaret: string, ek?: string): string {
  return [ayar.buroAdi, ayar.dosyaNo ? `${ayar.dosyaNo} · ${ayar.dosyaAdi}` : "", ek ?? "", isaret].filter(Boolean).join("\n");
}

function kur(tur: "gorev" | "toplanti", g: GorevKaydi, ayar: KayitAyari, hucre: ReturnType<typeof takvimHucresiOku>, tamam: boolean): IstenenSonuc {
  const gun = g.son ?? "";
  const z = zamanAraligi(gun, g.saat ?? "");
  const isaret = isaretSatiri(g.kayitNo, tur);
  const kime = ayar.muvekkil || ayar.dosyaNo;
  const onek = tur === "toplanti" ? "Toplantı" : "Görev";
  const baslik = `${tamam ? "✓ " : ""}${onek} · ${g.is}${kime ? ` · ${kime}` : ""}`;
  return {
    takvim: ayar.takvim as string,
    baslik,
    yer: "",
    baslangic: z.baslangic,
    bitis: z.bitis,
    tumGun: z.tumGun,
    saatDilimi: "Europe/Istanbul",
    aciklama: aciklama(ayar, isaret),
    katilimcilar: davetliler([g.sorumlu, ...hucre.kisiler], ayar.ekipEposta),
    renk: tur === "toplanti" ? (ayar.arabuluculuk ? RENK.arabuluculuk : RENK.toplanti) : RENK.gorev,
    isaret,
    ...(tamam ? { yalnizVarsa: true as const } : {}),
  };
}

/**
 * What the Calendar should show for one görev. `yok`: the record is gone, cancelled, switched off or has no day (an event
 * of ours is cancelled, never one without our marker); a finished görev keeps its event with "✓ " before the title.
 */
export function istenenGorev(g: GorevKaydi | undefined, ayar: KayitAyari): IstenenSonuc {
  if (!g || toplantiMi(g)) return "yok";
  return istenenKayit(g, ayar, "");
}

/** The same for a toplantı (a görev row whose TÜR is Toplantı): a day and an hour, one hour long; a past one is left alone. */
export function istenenToplanti(g: GorevKaydi | undefined, ayar: KayitAyari, bugun: string): IstenenSonuc {
  if (!g || !toplantiMi(g)) return "yok";
  return istenenKayit(g, ayar, bugun);
}

/** The görev or toplantı row, whichever it is. */
export function istenenKayit(g: GorevKaydi, ayar: KayitAyari, bugun: string): IstenenSonuc {
  const tur = gorevTakvimTuru(g);
  const kat = durumKat(g.durum);
  if (kat === "iptal") return "yok";
  const hucre = takvimHucresiOku(g.takvimKimligi ?? "");
  if (!takvimIsteniyor(hucre, false)) return "yok";
  if (!g.son) return "yok";
  // a toplantı that is over, or finished, stays as it is; only a görev gets its "✓"
  if (tur === "toplanti" && (kat === "tamam" || (bugun && g.son < bugun))) return "dokunma";
  if (!ayar.takvim) return "takvim_yok";
  return kur(tur, g, ayar, hucre, kat === "tamam");
}
