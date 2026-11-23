import { hataMetni } from "../../cekirdek/hata";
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

const deger = (v: unknown): string => (v === "" || v === null || v === undefined ? "boş" : `"${String(v)}"`);

/**
 * What a command's answer says on screen, in plain Turkish (docs/MIMARI.md §3): the one place that turns `Yanit` into
 * words. A conflict names the cells, not the plan; a refusal names the fields; a wait says it is on the list.
 */
export function yanitGorunumu(b: Bildirim): YanitGorunumu {
  const { yanit, uyarilar, etkinlik } = b.yaniti;
  const bos = { geriAl: false, bekleyenId: null };
  if (yanit.durum === "yazildi") {
    return {
      tur: "tamam",
      baslik: b.geri ? "Geri alındı" : "Kaydedildi",
      satirlar: [...(b.geri || !etkinlik ? [] : [etkinlik]), ...uyarilar.map((u) => hataMetni(u.kod, u.p))],
      geriAl: !b.geri && b.yaniti.geriAlinabilir,
      bekleyenId: null,
    };
  }
  if (yanit.durum === "reddedildi") {
    return { tur: "hata", baslik: hataMetni(yanit.kod, yanit.p), satirlar: yanit.alanlar?.length ? [`Alan: ${yanit.alanlar.join(", ")}`] : [], ...bos };
  }
  if (!("cakismalar" in yanit)) {
    const bekliyor = yanit.durum === "bekliyor";
    return { tur: bekliyor ? "bekliyor" : "kismen", baslik: bekliyor ? "Yazılamadı, listeye alındı" : "Kısmen yazıldı", satirlar: [hataMetni(yanit.kod), "Yazılmayı bekleyenler listesinden yeniden denenir."], ...bos };
  }
  const satirlar = yanit.cakismalar.slice(0, AZAMI_SATIR).map((c) => `${c.ref.kayitNo} · ${c.alan}: tabloda ${deger(c.tablodaki)}, sizin ${deger(c.benimki)}`);
  if (yanit.cakismalar.length > AZAMI_SATIR) satirlar.push(`… ve ${yanit.cakismalar.length - AZAMI_SATIR} hücre daha`);
  return { tur: "cakisma", baslik: "Tablodaki değer siz okuduktan sonra değişmiş", satirlar, geriAl: false, bekleyenId: yanit.komutId };
}
