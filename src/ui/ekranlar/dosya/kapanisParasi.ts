import { kurusMetni } from "../mali/maliDurum";

/** Only what the closing checklist reads of a client's money (oturum/maliVeri.ts). */
export interface KapanisVerisi {
  anlasmalar: readonly { dosya: string; taksitler: readonly { durum: string }[] }[];
  masraf: { bakiye: number } | null;
  /** False when the agreements or instalments tab could not be read; absent means read. */
  anlasmaOkundu?: boolean;
  taksitOkundu?: boolean;
}

/** The money a lawyer should look at before closing a file (publish 1.22). Closing removes none of it. */
export function kapanisParasi(mali: KapanisVerisi | null, dosya: string): string[] {
  // R-40: a table that could not be read is never reported as "nothing owed"
  if (!mali) return ["mali kayıtlar okunamadı; kapatmadan önce Mali'ye bakın"];
  const taksit = mali.anlasmalar.filter((a) => a.dosya === "" || a.dosya === dosya).flatMap((a) => a.taksitler).filter((t) => t.durum !== "Ödendi").length;
  const bakiye = mali.masraf?.bakiye ?? 0;
  const okunamadi = [mali.anlasmaOkundu === false || mali.taksitOkundu === false ? "ücret anlaşmaları" : "", mali.masraf === null ? "masraf hesabı" : ""].filter(Boolean);
  if (okunamadi.length) return [`${okunamadi.join(" ve ")} okunamadı; kapatmadan önce Mali'ye bakın`, ...[taksit ? `${taksit} ödenmemiş ücret taksiti` : "", bakiye < 0 ? `müvekkilin masraf hesabında ${kurusMetni(-bakiye)} açık` : ""].filter(Boolean)];
  return [taksit ? `${taksit} ödenmemiş ücret taksiti` : "", bakiye < 0 ? `müvekkilin masraf hesabında ${kurusMetni(-bakiye)} açık` : ""].filter(Boolean);
}
