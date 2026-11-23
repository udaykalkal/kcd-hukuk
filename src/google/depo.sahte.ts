import { red, tamam } from "../cekirdek/yanit";
import type { Depo } from "./depo";

export interface SahteDepo extends Depo {
  /** The next `n` calls fail with `depo_yok`. */
  bozul(n?: number): void;
  anahtarlar(): string[];
}

export function depoSahte(): SahteDepo {
  const m = new Map<string, unknown>();
  let bozuk = 0;
  const hata = () => (bozuk > 0 ? (bozuk--, true) : false);
  return {
    bozul: (n = 1) => void (bozuk = n),
    anahtarlar: () => [...m.keys()].sort(),
    async oku(y) {
      if (hata()) return red("depo_yok");
      return tamam(m.has(y) ? structuredClone(m.get(y)) : null);
    },
    async yaz(y, d) {
      if (hata()) return red("depo_yok");
      m.set(y, structuredClone(d));
      return tamam(undefined);
    },
    async sil(y) {
      if (hata()) return red("depo_yok");
      m.delete(y);
      return tamam(undefined);
    },
    async liste(k, sinir = 500) {
      if (hata()) return red("depo_yok");
      return tamam([...m.entries()].filter(([y]) => y.startsWith(`${k}/`)).slice(0, sinir).map(([yol, deger]) => ({ yol, deger: structuredClone(deger) })));
    },
  };
}
