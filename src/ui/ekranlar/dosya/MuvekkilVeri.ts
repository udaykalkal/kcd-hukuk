import { dosyaGrubu, durusmaDosya, durusmaSatirlari, durusmaSonra, kapandiMi, muvekkilinDosyalari, type DosyaGrubu, type DosyaTur, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { muvekkilGorevleri, muvekkilNotlari, sureNolulari, type MuvekkilGorev, type MuvekkilNot } from "../../../alan/kayit/sorgular";
import { sureGorunum } from "../../../servis/sureGorunum";
import { KAPALI_DURUM } from "./IsBlok";
import { siradakiler, type SiraSatiri } from "./siradaki";
import { sureTablosu } from "./SureBlok";

/** One dosya of the client, as the Dosyalar list reads it. */
export interface MuvekkilDosyasi {
  tur: DosyaTur;
  satir: Record<string, string>;
  /** Kapandı: no hearing or süre of it is listed. */
  kapali: boolean;
  /** Süren (still being fought), Kanun yolunda (İstinaf, Yargıtay) or Kapanan (Karara çıktı, Kapandı). */
  grup: DosyaGrubu;
}

/** A hearing or a süre of one of the client's dosyalar, with that dosya's number. */
export interface TakvimSatiri extends SiraSatiri {
  dosya: string;
}

/** Everything the Müvekkil page shows from the sheets' read: pure, so each tab and card can be tested on its own. */
export interface MuvekkilOzeti {
  dosyalar: MuvekkilDosyasi[];
  /** Dosyalar per group; "süren" never counts a dosya that is in the appeal courts or past its verdict. */
  surenDosya: number;
  kanunYolunda: number;
  kapanan: number;
  /** Görev and toplantı rows of the client and of its dosyalar. */
  gorevler: MuvekkilGorev[];
  acikGorev: number;
  notlar: MuvekkilNot[];
  /** Coming hearings and open süreler of the client's dosyalar that are not Kapandı, nearest first. */
  takvim: TakvimSatiri[];
  yaklasanDurusma: number;
  acikSure: number;
}

const gorevAcikMi = (g: MuvekkilGorev): boolean => !KAPALI_DURUM.test(g.durum.trim().toLocaleLowerCase("tr"));

/** `zaman` is the day with the time of day ("2026-11-25T15:00"), so a passed hearing waits for its result; default: the day only. */
export function muvekkilOzeti(okuma: OfisIzgara | null, no: string, gunIso: string, zaman: string = gunIso): MuvekkilOzeti {
  const dosyalar = muvekkilinDosyalari(okuma, no).map((d) => ({ ...d, kapali: kapandiMi(d.satir.durum ?? ""), grup: dosyaGrubu(d.satir.durum ?? "") }));
  const nolar = dosyalar.map((d) => d.satir.kayit ?? "").filter(Boolean);
  const gorevler = muvekkilGorevleri(okuma?.gorevler, no, nolar, okuma?.emekli);
  const notlar = muvekkilNotlari(okuma?.notlar, [no, ...nolar], okuma?.emekli);
  const sureler = sureTablosu(okuma);
  const durusmalar = durusmaSatirlari(okuma?.durusmalar, okuma?.emekli);
  const takvim = dosyalar
    .filter((d) => !d.kapali)
    .flatMap((d) => {
      const kayit = d.satir.kayit ?? "";
      const acik = sureNolulari(sureGorunum(sureler, kayit, gunIso, d.satir.sureli ?? "", null, d.tur).acik, sureler, kayit);
      return siradakiler(durusmaSonra(durusmaDosya(durusmalar, kayit), gunIso), d.satir.sonraki ?? "", acik, zaman).map((s) => ({ ...s, dosya: kayit }));
    })
    .sort((a, b) => Number(b.bekliyor ?? false) - Number(a.bekliyor ?? false) || a.gun - b.gun);
  const say = (g: DosyaGrubu): number => dosyalar.filter((d) => d.grup === g).length;
  return {
    dosyalar,
    surenDosya: say("suren"),
    kanunYolunda: say("kanunYolu"),
    kapanan: say("kapanan"),
    gorevler,
    acikGorev: gorevler.filter((g) => g.tur !== "Toplantı" && gorevAcikMi(g)).length,
    notlar,
    takvim,
    yaklasanDurusma: takvim.filter((s) => s.tur !== "sure").length,
    acikSure: takvim.filter((s) => s.tur === "sure").length,
  };
}

export { gorevAcikMi };
