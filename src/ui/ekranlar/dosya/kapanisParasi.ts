import { kurusMetni } from "../mali/maliDurum";

/** Only what the closing checklist reads of a client's money (oturum/maliVeri.ts). */
export interface KapanisVerisi {
  anlasmalar: readonly { dosya: string; taksitler: readonly { durum: string }[] }[];
  masraf: { bakiye: number } | null;
}

/** The money a lawyer should look at before closing a file (publish 1.22). Closing removes none of it. */
export function kapanisParasi(mali: KapanisVerisi | null, dosya: string): string[] {
  if (!mali) return [];
  const taksit = mali.anlasmalar.filter((a) => a.dosya === "" || a.dosya === dosya).flatMap((a) => a.taksitler).filter((t) => t.durum !== "Ödendi").length;
  const bakiye = mali.masraf?.bakiye ?? 0;
  return [taksit ? `${taksit} ödenmemiş ücret taksiti` : "", bakiye < 0 ? `müvekkilin masraf hesabında ${kurusMetni(-bakiye)} açık` : ""].filter(Boolean);
}
