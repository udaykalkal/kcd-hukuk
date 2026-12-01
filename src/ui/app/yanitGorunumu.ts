import { hataMetni } from "../../cekirdek/hata";
import { bekleyenYaniti, kismenYaniti, reddedildiYaniti, yazildiYaniti } from "../../oturum/kayitSonucu";
import type { Bildirim } from "../kancalar/Bildirim";

export type GorunumTuru = "tamam" | "hata" | "bekliyor" | "cakisma" | "kismen";

export interface YanitGorunumu {
  tur: GorunumTuru;
  baslik: string;
  satirlar: string[];
  /** "Geri al" is offered: the command was written and verified and is not itself an undo. */
  geriAl: boolean;
  /** The waiting-list item the conflict buttons act on (the command id). */
  bekleyenId: string | null;
}

const AZAMI_SATIR = 5;

/** A field's name as the lawyer reads it on the form; an unknown one is shown with a capital. */
const ALAN_ADI: Record<string, string> = { sorumlu: "Sorumlu", son: "Son gün", saat: "Saat", is: "Ne yapılacak", dosya: "Dosya", tur: "Tür", bitis: "Bitiş", not: "Not", neden: "Neden", tarih: "Tarih" };
const alanAdi = (a: string): string => ALAN_ADI[a] ?? a.charAt(0).toLocaleUpperCase("tr") + a.slice(1);

const deger = (v: unknown): string => (v === "" || v === null || v === undefined ? "boş" : `"${String(v)}"`);

/**
 * What a command's answer says on screen, in plain Turkish (docs/MIMARI.md §3): the one place that turns `Yanit` into
 * words. A conflict names the cells, not the plan; a refusal names the fields; a wait says it is on the list and, when the
 * session knows when it will try again (`bekleSn`), that it writes itself in about that many seconds.
 */
export function yanitGorunumu(b: Bildirim, bekleSn?: number | null): YanitGorunumu {
  const { yanit, uyarilar, etkinlik } = b.yaniti;
  const bos = { geriAl: false, bekleyenId: null };
  if (yazildiYaniti(yanit)) {
    return {
      tur: "tamam",
      baslik: b.geri ? "Geri alındı" : "Kaydedildi",
      satirlar: [...(b.geri || !etkinlik ? [] : [etkinlik]), ...uyarilar.map((u) => hataMetni(u.kod, u.p))],
      geriAl: !b.geri && b.yaniti.geriAlinabilir,
      bekleyenId: null,
    };
  }
  if (reddedildiYaniti(yanit)) {
    const ham = hataMetni(yanit.kod, yanit.p);
    const alanlar = yanit.alanlar ?? [];
    if (ham.includes("{alan}") && alanlar.length) return { tur: "hata", baslik: ham.replace("{alan}", alanlar.map(alanAdi).join(", ")), satirlar: [], ...bos };
    return { tur: "hata", baslik: ham, satirlar: alanlar.length ? [`Alan: ${alanlar.join(", ")}`] : [], ...bos };
  }
  if (bekleyenYaniti(yanit)) {
    const bekliyor = !kismenYaniti(yanit);
    return { tur: bekliyor ? "bekliyor" : "kismen", baslik: bekliyor ? "Yazılamadı, listeye alındı" : "Kısmen yazıldı", satirlar: [hataMetni(yanit.kod), bekliyor && bekleSn !== undefined && bekleSn !== null ? (bekleSn > 0 ? `Yaklaşık ${bekleSn} sn sonra kendiliğinden yazılacak.` : "Birazdan kendiliğinden yazılacak.") : "Yazılmayı bekleyenler listesinden yeniden denenir."], ...bos };
  }
  const satirlar = yanit.cakismalar.slice(0, AZAMI_SATIR).map((c) => `${c.ref.kayitNo} · ${c.alan}: kayıtta ${deger(c.tablodaki)}, sizin ${deger(c.benimki)}`);
  if (yanit.cakismalar.length > AZAMI_SATIR) satirlar.push(`… ve ${yanit.cakismalar.length - AZAMI_SATIR} değer daha`);
  return { tur: "cakisma", baslik: "Kayıttaki değer siz okuduktan sonra değişmiş", satirlar, geriAl: false, bekleyenId: yanit.komutId };
}
