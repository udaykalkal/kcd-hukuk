import { belgeKontrolu, surumleriSuz, type KontrolDosyasi, type KontrolTuru } from "../../../alan/belge/sorgular";
import type { KontrolKurali } from "../../../alan/hukuk/kontrolKurallari";
import { bulguSatiri } from "./bulguMetni";

/** The kinds of finding that make a rewritten version unfit to show: a fact, a decision number, an admit / deny flip, the client's side turned round. */
export const SURUM_REDDEDEN: readonly KontrolTuru[] = ["olgu", "atif", "tutum", "sifat_ters"];

export interface KontrolluSurum {
  metin: string;
  /** Calm notes for the lawyer (a statute citation to verify); never a reason to refuse. */
  sakin: string[];
}

/**
 * The versions of a rewrite that pass the program's own check, and the ones that do not (with what they invented). A version is
 * refused only for a finding of kind `olgu`, `atif`, `tutum` or `sifat_ters` (a hint is never one); the names that are in no source
 * are still refused by the engine's own name check. A statute citation (`mevzuat`) keeps the version and travels with it as a calm
 * note: the rewrite is the lawyer's to read, the citation is the lawyer's to verify.
 */
export function surumleriKontrolEt(surumler: readonly string[], kaynaklar: readonly string[], dosya?: KontrolDosyasi, kurallar?: readonly KontrolKurali[]): { kalan: KontrolluSurum[]; reddedilen: { metin: string; uydurma: string[] }[] } {
  const kalan: KontrolluSurum[] = [];
  const reddedilen: { metin: string; uydurma: string[] }[] = [];
  for (const metin of surumler) {
    const r = belgeKontrolu(metin, {
      kaynaklar: kaynaklar.length ? kaynaklar.map((m, i) => ({ ad: `kaynak ${i + 1}`, metin: m })) : [{ ad: "", metin: "" }],
      verilenKararlar: kaynaklar,
      ...(dosya ? { dosya } : {}),
      ...(kurallar ? { kurallar } : {}),
    });
    const sert = r.bulgular.filter((b) => SURUM_REDDEDEN.includes(b.tur) && b.seviye !== "bilgi");
    // the engine's own guard also names invented persons and figures in its own form
    const isim = surumleriSuz([metin], kaynaklar).reddedilen[0]?.uydurma ?? [];
    if (sert.length || isim.length) {
      reddedilen.push({ metin, uydurma: isim.length ? isim : sert.map((b) => b.metin) });
      continue;
    }
    const sakin = [...new Set(r.bulgular.filter((b) => b.tur === "mevzuat").map((b) => bulguSatiri(b)))];
    kalan.push({ metin, sakin });
  }
  return { kalan, reddedilen };
}
