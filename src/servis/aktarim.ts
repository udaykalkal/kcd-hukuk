import { hataMetni, type HataKodu } from "../cekirdek/hata";
import { aktarimKur } from "../alan/aktarim";
import type { AktarimSonucu, Kayit } from "../alan/aktarim";
import { DB_PARTI, type DbOrtam, type VeritabaniKapisi } from "../google/aktariciDb";
import type { Magaza } from "../oturum/baglan";
import { aktarimGirdisi } from "../oturum/aktarimGirdi";

export type { AktarimSonucu, Kayit } from "../alan/aktarim";
export type { DbDurumu } from "../google/aktariciDb";

/** The environment the transfer writes to: the trial database only, until the owner opens the live one. */
export const AKTARIM_ORTAMI: DbOrtam = "deneme";

/** The conversion over the store the session holds. Reads only; nothing is written anywhere. Null while no tables are bound. */
export function aktarimOnizle(m: Magaza | null, devirGunu: string): AktarimSonucu | null {
  if (!m || m.durum !== "bagli") return null;
  return aktarimKur(aktarimGirdisi(m, devirGunu));
}

/** The whole cleaning report and the short lists as one JSON text, for a file the page builds itself. */
export function aktarimRaporuMetni(s: AktarimSonucu, devirGunu: string): string {
  return JSON.stringify({ devirGunu, sayilar: s.rapor.sayilar, rapor: s.rapor, kisaListeler: s.kisaListeler }, null, 2);
}

/** Records to be written, per collection and in all. */
export function aktarimSayilari(k: Readonly<Record<string, readonly Kayit[]>>): { koleksiyonlar: Record<string, number>; toplam: number } {
  const koleksiyonlar: Record<string, number> = {};
  let toplam = 0;
  for (const [ad, l] of Object.entries(k)) {
    koleksiyonlar[ad] = l.length;
    toplam += l.length;
  }
  return { koleksiyonlar, toplam };
}

/** Where a run stopped: the first record not yet written. A new run resumes from here (`basla`). */
export interface AktarimKonumu {
  koleksiyon: string;
  sira: number;
}

export interface AktarimIlerlemesi {
  koleksiyon: string;
  /** Written in this collection so far (counting the part written by an earlier run), and its size. */
  yazilan: number;
  toplam: number;
  /** This run's own count over all collections. */
  genelYazilan: number;
  genelToplam: number;
}

export type AktarimDurumu = "bitti" | "gunluk_sinir" | "durduruldu" | "hata" | "sigmiyor";

export interface AktarimYazimSonucu {
  durum: AktarimDurumu;
  /** Records written by this run. */
  yazilan: number;
  /** Where to resume from; absent when everything is written. */
  konum?: AktarimKonumu;
  kod?: HataKodu;
  /** What the day's allowance has left, when the relay said so. */
  kalan?: number;
  /** For the lawyer, in Turkish. */
  mesaj: string;
}

export interface AktarimAyari {
  ortam?: DbOrtam;
  ilerleme?: (p: AktarimIlerlemesi) => void;
  sinyal?: AbortSignal;
  basla?: AktarimKonumu;
  /** Waits; injected so tests do not wait. */
  bekle?: (ms: number) => Promise<void>;
  /** Writes what the allowance allows and stops, instead of refusing to start when it is not enough for all. */
  kismen?: boolean;
}

/** Waits before the first, second and third repeat of a request that failed for a lost line or the database's own limit. */
export const YENIDEN_DENEME_BEKLEMELERI: readonly number[] = [1000, 3000, 9000];
const TEKRARLANIR: readonly HataKodu[] = ["baglanti_yok", "db_kota"];

const zamanasimi = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

/**
 * Sends the collections one after another, in batches of 400, one request at a time. Writing an id again replaces it, so a batch
 * that is sent twice does no harm and a run can be resumed from its last position. Stops on the day's limit (saying where to
 * resume), on a person's stop, and on any other error after naming it; a lost line or the database's rate limit is repeated
 * three times with growing waits first.
 */
export async function aktarimiYaz(koleksiyonlar: Readonly<Record<string, readonly Kayit[]>>, kapi: VeritabaniKapisi, ayar: AktarimAyari = {}): Promise<AktarimYazimSonucu> {
  const ortam = ayar.ortam ?? AKTARIM_ORTAMI;
  const bekle = ayar.bekle ?? zamanasimi;
  const adlar = Object.keys(koleksiyonlar);
  const basIndis = ayar.basla ? adlar.indexOf(ayar.basla.koleksiyon) : 0;
  if (ayar.basla && basIndis < 0) return { durum: "hata", yazilan: 0, kod: "db_koleksiyon_yok", mesaj: hataMetni("db_koleksiyon_yok") };
  const baslangic = (ad: string, i: number): number => (ayar.basla && i === basIndis ? Math.min(ayar.basla.sira, koleksiyonlar[ad]?.length ?? 0) : 0);

  let genelToplam = 0;
  adlar.forEach((ad, i) => {
    if (i >= basIndis) genelToplam += (koleksiyonlar[ad]?.length ?? 0) - baslangic(ad, i);
  });

  const d = await kapi.durum(ortam);
  if (!d.ok) return { durum: "hata", yazilan: 0, kod: d.kod, mesaj: hataMetni(d.kod, d.p) };
  if (genelToplam > d.deger.kota.kalan && !ayar.kismen) {
    const p = { yazilacak: String(genelToplam), kalan: String(d.deger.kota.kalan) };
    return { durum: "sigmiyor", yazilan: 0, kod: "aktarim_sigmiyor", kalan: d.deger.kota.kalan, mesaj: hataMetni("aktarim_sigmiyor", p) };
  }

  let genelYazilan = 0;
  for (let i = basIndis; i < adlar.length; i++) {
    const ad = adlar[i] ?? "";
    const liste = koleksiyonlar[ad] ?? [];
    for (let sira = baslangic(ad, i); sira < liste.length; ) {
      const konum: AktarimKonumu = { koleksiyon: ad, sira };
      if (ayar.sinyal?.aborted) return { durum: "durduruldu", yazilan: genelYazilan, konum, mesaj: `Durduruldu: ${ad} kayıtlarında ${sira} / ${liste.length}. Kaldığı yerden devam edilebilir.` };
      const parti = liste.slice(sira, sira + DB_PARTI);
      let s = await kapi.aktar({ ortam, koleksiyon: ad, kayitlar: parti });
      for (let deneme = 0; !s.ok && TEKRARLANIR.includes(s.kod) && deneme < YENIDEN_DENEME_BEKLEMELERI.length; deneme++) {
        await bekle(YENIDEN_DENEME_BEKLEMELERI[deneme] ?? 0);
        if (ayar.sinyal?.aborted) return { durum: "durduruldu", yazilan: genelYazilan, konum, mesaj: `Durduruldu: ${ad} kayıtlarında ${sira} / ${liste.length}. Kaldığı yerden devam edilebilir.` };
        s = await kapi.aktar({ ortam, koleksiyon: ad, kayitlar: parti });
      }
      if (!s.ok) {
        if (s.kod === "db_gunluk_sinir") {
          const kalan = Number(s.p?.kalan ?? 0);
          return { durum: "gunluk_sinir", yazilan: genelYazilan, konum, kod: s.kod, kalan, mesaj: `Bugünkü yazma hakkı doldu: ${ad} kayıtlarında ${sira} / ${liste.length} yazıldı (bu seferde toplam ${genelYazilan}). Yarın «Kaldığı yerden devam et» ile sürdürülür.` };
        }
        const neden = hataMetni(s.kod, s.p);
        return { durum: "hata", yazilan: genelYazilan, konum, kod: s.kod, mesaj: hataMetni("aktarim_durdu", { koleksiyon: ad, sira: String(sira + 1), neden }) };
      }
      sira += parti.length;
      genelYazilan += parti.length;
      ayar.ilerleme?.({ koleksiyon: ad, yazilan: sira, toplam: liste.length, genelYazilan, genelToplam });
    }
  }
  return { durum: "bitti", yazilan: genelYazilan, mesaj: `Tüm kayıtlar deneme veritabanına yazıldı: ${genelYazilan}.` };
}
