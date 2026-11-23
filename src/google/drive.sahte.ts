import { red, tamam } from "../cekirdek/yanit";
import { KLASOR_MIME, type DriveOge, type DrivePlug } from "./drive";

interface SahteOge extends DriveOge {
  ust: string;
  bayt: Uint8Array;
  copte: boolean;
}

export interface SahteDrive extends DrivePlug {
  /** Test set-up: a folder with this id. */
  klasorKur(id: string, ust?: string): void;
  /** Test peek: every item not in the trash. */
  ogeler(): DriveOge[];
  /** Test peek: the ids in the trash. */
  copteki(): string[];
  /** The next `n` calls fail with this code. */
  hataVer(kod: "kota" | "baglanti_yok", n?: number): void;
}

/** A Drive that obeys the plug's contract: no overwrite, a trashed folder is gone, only empty things go to the trash. */
export function driveSahte(): SahteDrive {
  const o = new Map<string, SahteOge>();
  let sayac = 0;
  let hata: { kod: "kota" | "baglanti_yok"; n: number } | null = null;
  const sira = () => {
    if (hata && hata.n > 0) {
      hata.n -= 1;
      return hata.kod;
    }
    return null;
  };
  const canli = (id: string): SahteOge | undefined => {
    const x = o.get(id);
    return x && !x.copte ? x : undefined;
  };
  const cocuklar = (id: string) => [...o.values()].filter((x) => x.ust === id && !x.copte);
  const sade = (x: SahteOge): DriveOge => ({ id: x.id, ad: x.ad, mime: x.mime, url: x.url });
  const yeni = (ad: string, ust: string, mime: string, bayt: Uint8Array): SahteOge => {
    const id = `f${++sayac}`;
    const x = { id, ad, mime, url: `https://drive.example.test/${id}`, ust, bayt, copte: false };
    o.set(id, x);
    return x;
  };
  return {
    klasorKur: (id, ust = "") => void o.set(id, { id, ad: id, mime: KLASOR_MIME, url: `https://drive.example.test/${id}`, ust, bayt: new Uint8Array(), copte: false }),
    ogeler: () => [...o.values()].filter((x) => !x.copte).map(sade),
    copteki: () => [...o.values()].filter((x) => x.copte).map((x) => x.id),
    hataVer: (kod, n = 1) => void (hata = { kod, n }),
    async yukle(g) {
      const h = sira();
      if (h) return red(h);
      if (!g.ust.trim()) return red("klasor_yok");
      if (canli(g.ust)?.mime !== KLASOR_MIME) return red("klasor_bulunamadi");
      return tamam(sade(yeni(g.ad, g.ust, g.mime, g.bayt)));
    },
    async oku(id) {
      const h = sira();
      if (h) return red(h);
      const x = canli(id);
      return x ? tamam(x.bayt) : red("klasor_bulunamadi");
    },
    async listele(ust) {
      const h = sira();
      if (h) return red(h);
      if (!ust.trim()) return red("klasor_yok");
      if (canli(ust)?.mime !== KLASOR_MIME) return red("klasor_bulunamadi");
      return tamam(cocuklar(ust).map(sade));
    },
    async kopyala(id, ust, ad) {
      const h = sira();
      if (h) return red(h);
      if (!ust.trim()) return red("klasor_yok");
      if (canli(ust)?.mime !== KLASOR_MIME) return red("klasor_bulunamadi");
      const x = canli(id);
      return x ? tamam(sade(yeni(ad, ust, x.mime, x.bayt))) : red("klasor_bulunamadi");
    },
    async copeAt(id) {
      const h = sira();
      if (h) return red(h);
      const x = canli(id);
      if (!x) return red("klasor_bulunamadi");
      if (x.mime === KLASOR_MIME ? cocuklar(id).length > 0 : x.bayt.length > 0) return red("drive_bos_degil");
      x.copte = true;
      return tamam(undefined);
    },
  };
}
