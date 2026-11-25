/** What a count of records is called on a lawyer's screen: the thing's own noun ("3 tahsilat", "2 masraf"), else "1 kayıt". Never "satır". */
const AD: Readonly<Record<string, string>> = { tahsilat: "tahsilat", masraf: "masraf", anlasma: "anlaşma", dosya: "dosya" };

export function kayitAdedi(n: number, tur?: string): string {
  return `${n.toLocaleString("tr-TR")} ${(tur && AD[tur]) || "kayıt"}`;
}
