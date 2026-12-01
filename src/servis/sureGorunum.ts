import type { AlanBaslik } from "../sema/baslik";
import { tabloOku } from "../sema/oku";
import { H } from "../alan/sure/baslik";
import type { DosyaSatiri, SureDeposu, SureSatiri, Yerler } from "../alan/sure/depo";
import { sureliAdim, sureliIsMetni } from "../alan/sure/is";
import { acikSureler, type AcikSure } from "../alan/sure/sorgular";

export interface SureGorunum {
  okundu: boolean;
  salt: boolean;
  acik: AcikSure[];
  /** Sentence `sureliIsMetni` would write. Empty when there is nothing to write. */
  cumle: string;
  /** The cell text, when the engine would leave the office's own sentence. */
  birakilan: string | null;
}

export interface HesapSatiri {
  sonGun: string;
  baslik: string;
}

type DosyaTuru = DosyaSatiri["tur"];

const ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: [H.kayit] },
  { alan: "dosya", basliklar: [H.dosya] },
  { alan: "baslik", basliklar: [H.tur] },
  { alan: "baslangic", basliklar: [H.baslangic] },
  { alan: "sonGun", basliklar: [H.son] },
  { alan: "guvenli", basliklar: [H.guvenli] },
  { alan: "dayanak", basliklar: [H.dayanak] },
  { alan: "durum", basliklar: [H.durum] },
  { alan: "sorumlu", basliklar: [H.sorumlu] },
  { alan: "kural", basliklar: [H.kural] },
  { alan: "karsi", basliklar: [H.karsi] },
  { alan: "sureKaynagi", basliklar: [H.sureKaynagi] },
];

const YER: Yerler = {
  kayitlarDosya: "",
  sureler: 0,
  tebligat: 0,
  listeDosya: "",
  davalar: 0,
  icra: 0,
  baglantiDosya: "",
  ayarlar: 0,
};

function yazilir(tur: DosyaTuru): boolean {
  return tur === "dava" || tur === "icra";
}

function bosSatir(parca: Partial<SureSatiri>): SureSatiri {
  return {
    kayitNo: "",
    dosya: "",
    baslik: "",
    baslangic: "",
    sonGun: "",
    guvenli: "",
    dayanak: "",
    durum: "",
    sorumlu: "",
    onaylayan: "",
    onayTarihi: "",
    kaynak: "",
    kural: "",
    karsi: "",
    sureKaynagi: "",
    kim: "",
    neZaman: "",
    neden: "",
    uyap: "",
    tamamlayan: "",
    tamamlanma: "",
    tebligat: "fiziki",
    ivedi: false,
    tutuklu: false,
    n: null,
    birim: null,
    ...parca,
  };
}

function satir(r: Record<string, string>): SureSatiri {
  return bosSatir({
    kayitNo: r.kayit ?? "",
    dosya: r.dosya ?? "",
    baslik: r.baslik ?? "",
    baslangic: r.baslangic ?? "",
    sonGun: r.sonGun ?? "",
    guvenli: r.guvenli ?? "",
    dayanak: r.dayanak ?? "",
    durum: r.durum ?? "",
    sorumlu: r.sorumlu ?? "",
    kural: r.kural ?? "",
    karsi: r.karsi ?? "",
    sureKaynagi: r.sureKaynagi ?? "",
  });
}

function depoKur(dosyaNo: string, hucre: string, tur: DosyaTuru, sureler: SureSatiri[], geriAlinan: SureSatiri[]): SureDeposu {
  const dosya: DosyaSatiri = {
    kayitNo: dosyaNo,
    tur,
    muvekkil: "",
    ad: "",
    sureliIs: hucre,
    davaTuru: "",
    konu: "",
    sifat: "",
  };
  return {
    cihaz: "",
    yer: YER,
    dosyalar: [dosya],
    sureler,
    geriAlinan,
    tebligatlar: [],
    ekip: [],
    ayarlar: [],
    numaralar: [],
    tavanE: 0,
    tavanT: 0,
    buro: "",
    takvimId: "",
  };
}

function gridOku(grid: string[][] | null | undefined): { okundu: boolean; salt: boolean; satirlar: SureSatiri[] } {
  if (grid == null) return { okundu: false, salt: false, satirlar: [] };
  const ok = tabloOku(grid[0] ?? [], grid.slice(1), ALAN);
  if (!ok.ok) return { okundu: true, salt: true, satirlar: [] };
  return { okundu: true, salt: false, satirlar: ok.deger.satirlar.map(satir) };
}

/**
 * Open rows from a süre grid already in the read cache, plus the sentence the
 * deadline engine would write. `ek` is a calculation that has not been saved.
 * `grid` holds live rows only (`ofisFotografi`); `geriAlinan` are the retired ones. Nothing here is written.
 */
export function sureGorunum(
  grid: string[][] | null | undefined,
  dosyaNo: string,
  bugunGun: string,
  hucre: string,
  ek: HesapSatiri | null,
  tur: DosyaTuru = "dava",
  geriAlinan?: string[][],
): SureGorunum {
  const okunan = gridOku(grid);
  const govde = okunan.satirlar;
  const eski = gridOku(geriAlinan).satirlar;
  const hesap = ek
    ? bosSatir({
        kayitNo: "E-hesap",
        dosya: dosyaNo,
        baslik: ek.baslik,
        sonGun: ek.sonGun,
        guvenli: ek.sonGun,
        durum: "Onaylandı",
      })
    : null;
  const cumle = yazilir(tur) ? sureliIsMetni(depoKur(dosyaNo, hucre, tur, hesap ? [...govde, hesap] : govde, eski), dosyaNo, bugunGun) : "";
  const adim = yazilir(tur) ? sureliAdim(depoKur(dosyaNo, hucre, tur, govde, eski), dosyaNo, cumle) : null;
  const mevcut = hucre.trim();
  const birakilan = mevcut !== "" && mevcut !== cumle && adim === null ? mevcut : null;
  const acik = okunan.okundu && !okunan.salt ? acikSureler(depoKur(dosyaNo, hucre, tur, govde, eski), { dosya: dosyaNo }, bugunGun) : [];
  return { okundu: okunan.okundu, salt: okunan.salt, acik, cumle, birakilan };
}
