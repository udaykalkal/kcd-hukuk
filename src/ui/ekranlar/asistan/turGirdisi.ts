import type { TurGirdisi, TurIs, TurYeri } from "../../../alan/asistan/sorgular";

/** What the screen knows about the open document; `gorunur` and `sunuldu` are filled by the document window (lane B) when it builds its handle. */
export interface TurBelgesi {
  gorunur?: boolean;
  sunuldu?: boolean;
  secilen: string;
}

/** The facts of the screen, as `turKur` wants them. Pure: the screen collects, `turKur` decides. */
export function turGirdisi(p: {
  yer: TurYeri;
  dosya: { klasor: "dolu" | "bos" | "bagli_degil"; sayi: number } | null;
  baglam: TurBelgesi | undefined;
  is: TurIs;
  rapor: "Durum" | "İnceleme" | "Kronoloji";
  secilen: number;
  ek: readonly { metin: string }[];
  kararlar: readonly { metin: string }[];
  kesik: readonly string[];
  sablon: "duz" | "korunan" | null;
  yazi: string;
}): TurGirdisi {
  return {
    yer: p.yer,
    dosya: p.dosya ? { tur: "dosya", klasor: p.dosya.klasor, klasorBelgeSayisi: p.dosya.sayi } : null,
    belge: p.baglam ? { gorunur: p.baglam.gorunur ?? true, sunuldu: p.baglam.sunuldu ?? false, korunan: false, sablonlu: false } : null,
    secimVar: Boolean(p.baglam?.secilen),
    is: p.is,
    ...(p.is === "rapor" ? { raporTuru: p.rapor } : {}),
    kaynak: {
      secilen: p.secilen,
      ek: p.ek.length,
      kararlar: p.kararlar.length,
      kaynakKarakter: p.ek.reduce((t, e) => t + e.metin.length, 0) + p.kararlar.reduce((t, k) => t + k.metin.length, 0),
      kesikAdlar: p.kesik,
    },
    sablon: p.sablon,
    sabitEfor: "",
    yazi: p.yazi,
  };
}
