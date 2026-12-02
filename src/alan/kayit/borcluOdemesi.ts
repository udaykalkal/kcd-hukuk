import { liraMetni } from "../../cekirdek/para";
import { borcluMetni, borcluOdemesiMi, borcluTuru, borcluTutari, BORCLU_YERLERI } from "../dosya/sorguBorcluOdemesi";
import { EVRELER } from "../hesap/icra/dosya";
import { anlik, dosyaBul, isoGun, notBul, tcVar } from "./kural";
import { notEkle, notKaldir } from "./not";
import { reddet } from "./plan";
import type { KayitDeposu, PlanSonuc } from "./tipler";

export interface BorcluOdemesiGirdi {
  komutId: string;
  /** The icra file's kayıt no. */
  dosya: string;
  /** `YYYY-MM-DD`; not later than today. */
  gun: string;
  /** Money as typed ("5.000,00") or whole kuruş. */
  tutar: string | number;
  /** `once`, `sonra` or `satis`: the stage of the tahsil harcı. */
  evre: string;
  /** `icra` (paid to the icra dairesi) or `haricen`. */
  yer: string;
  not?: string;
}

/**
 * "Borçlu ödemesi" on an icra file (D-1): a note of the file with the type `borclu-odeme|<json>` through the normal note command.
 * Never an income of the office; never in Mali. Only an icra file takes it.
 */
export function borcluOdemesiEkle(store: KayitDeposu, g: BorcluOdemesiGirdi, simdi: Date, kim: string): PlanSonuc {
  const dosya = dosyaBul(store, g.dosya);
  if (!dosya) return reddet("kayit_yok", "dosya");
  if (dosya.tur !== "icra") return reddet("gecersiz_secim", "dosya");
  const gun = isoGun(g.gun);
  if (!gun) return reddet("gecersiz_tarih", "gun");
  if (gun > anlik(simdi).gun) return reddet("gecersiz_tarih", "gun");
  const tutar = borcluTutari(g.tutar);
  if (tutar === null) return reddet("zorunlu_alan", "tutar");
  const evre = EVRELER.find((e) => e.id === g.evre)?.id;
  if (!evre) return reddet("gecersiz_secim", "evre");
  const yer = BORCLU_YERLERI.find((y) => y === g.yer);
  if (!yer) return reddet("gecersiz_secim", "yer");
  const not = (g.not ?? "").trim();
  if (not.length > 200) return reddet("gecersiz_secim", "not");
  if (tcVar(not)) return reddet("tc_kimlik_yasak", "not");
  const veri = { gun, tutar, evre, yer, ...(not ? { not } : {}) };
  return notEkle(store, { komutId: g.komutId, dosya: g.dosya, metin: borcluMetni(veri, liraMetni(tutar)), tur: borcluTuru(veri) }, simdi, kim);
}

/** Takes a debtor payment off the file: the note's row is copied to SİLİNENLER, never deleted. Any other note is refused. */
export function borcluOdemesiKaldir(store: KayitDeposu, g: { komutId: string; not: string; neden?: string }, simdi: Date, kim: string): PlanSonuc {
  const n = notBul(store, g.not);
  if (!n) return reddet("kayit_yok", "not");
  if (!borcluOdemesiMi(n.tur)) return reddet("gecersiz_secim", "not");
  return notKaldir(store, { komutId: g.komutId, not: g.not, neden: (g.neden ?? "").trim() || "Borçlu ödemesi kaldırıldı" }, simdi, kim);
}
