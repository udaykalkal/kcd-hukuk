import { baslikNorm } from "../cekirdek/metin";

/** One field and the headings that mean it. The office's column order is not used. */
export interface AlanBaslik {
  alan: string;
  basliklar: readonly string[];
  /** Copied from a contract row. Absent when no row states it, or the rows disagree. */
  tur?: string;
  yazar?: "ofis" | "program" | "ikisi";
  gizlilik?: "-" | "gelirPara" | "kimlik" | "ad" | "iletisim" | "serbest";
  takma?: readonly string[];
}

export interface SutunEslesme {
  alan: string;
  sutun: number;
  baslik: string;
}

export type BaslikSonuc =
  | { ok: true; eslesen: SutunEslesme[]; bilinmeyen: number[] }
  | { ok: false; neden: "yinelenen"; baslik: string };

/** Map a heading row to fields. A repeated heading makes the whole row unusable. */
export function baslikEsle(satir: readonly string[], alanlar: readonly AlanBaslik[]): BaslikSonuc {
  const aranan = new Map<string, string>();
  for (const alan of alanlar) {
    for (const baslik of [...alan.basliklar, ...(alan.takma ?? [])]) aranan.set(baslikNorm(baslik), alan.alan);
  }
  const eslesen: SutunEslesme[] = [];
  const bilinmeyen: number[] = [];
  const gorulen = new Map<string, number>();
  const alanSutun = new Map<string, number>();
  for (let i = 0; i < satir.length; i++) {
    const ham = satir[i] ?? "";
    const anahtar = baslikNorm(ham);
    if (!anahtar) continue;
    const once = gorulen.get(anahtar);
    if (once !== undefined) return { ok: false, neden: "yinelenen", baslik: ham };
    gorulen.set(anahtar, i);
    const alan = aranan.get(anahtar);
    if (!alan) {
      bilinmeyen.push(i);
      continue;
    }
    if (alanSutun.has(alan)) return { ok: false, neden: "yinelenen", baslik: ham };
    alanSutun.set(alan, i);
    eslesen.push({ alan, sutun: i, baslik: ham });
  }
  return { ok: true, eslesen, bilinmeyen };
}

export interface GevsekEsleme {
  /** The first column of each field wins. */
  eslesen: SutunEslesme[];
  bilinmeyen: number[];
  /** Headings that appear twice, or two columns that mean the same field. Non-empty makes the tab read-only. */
  yinelenen: string[];
}

/** Like `baslikEsle`, but a repeated heading does not stop the read: the tab can still be shown, read-only. */
export function baslikEsleGevsek(satir: readonly string[], alanlar: readonly AlanBaslik[]): GevsekEsleme {
  const aranan = new Map<string, string>();
  for (const alan of alanlar) {
    for (const baslik of [...alan.basliklar, ...(alan.takma ?? [])]) aranan.set(baslikNorm(baslik), alan.alan);
  }
  const eslesen: SutunEslesme[] = [];
  const bilinmeyen: number[] = [];
  const yinelenen: string[] = [];
  const gorulen = new Set<string>();
  const alanSutun = new Set<string>();
  satir.forEach((ham, i) => {
    const anahtar = baslikNorm(ham ?? "");
    if (!anahtar) return;
    if (gorulen.has(anahtar)) {
      yinelenen.push(ham);
      return;
    }
    gorulen.add(anahtar);
    const alan = aranan.get(anahtar);
    if (!alan) {
      bilinmeyen.push(i);
      return;
    }
    if (alanSutun.has(alan)) {
      yinelenen.push(ham);
      return;
    }
    alanSutun.add(alan);
    eslesen.push({ alan, sutun: i, baslik: ham });
  });
  return { eslesen, bilinmeyen, yinelenen };
}
