import { buroSahte } from "./sahteBuro";
import { depoSahte, type SahteDepo } from "../google/depo.sahte";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { takvimSahte, type SahteTakvim } from "../google/takvim.sahte";
import { klasorKimligi, type BelgeKaynagi, type BelgeKlasorIstegi, type BelgeKlasorSonucu } from "../google/aktarici";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { ClaudeHost } from "../google/claude";
import type { DrivePlug } from "../google/drive";
import { oturumKur, type AnahtarKasasi, type Oturum, type OturumKaynagi } from "./oturum";
import { sahteOfisKur } from "./sahteOfis";
import { DENEME_KISISI } from "./denemeKisisi";
import { anahtarKasasiSahte, type AnahtarKasasiSecenegi } from "./sahteAnahtarKasasi";

export interface SahteOturum {
  oturum: Oturum;
  sheets: SahteSheets;
  depo: SahteDepo;
  takvim: SahteTakvim;
  /** Weather for tests: `yazHatasi` makes every write fail with "no network". */
  hava: { yazHatasi: boolean; /** After the next write, this many reads are answered and every later one is refused (the request budget ran out): null = off. */ yazdiktanSonraOku: number | null };
  /** Every call that reached the Sheets plug since the last `sifirla`, by plug method (a call is one request to Google). */
  istek: { sayi(): number; yazma(): number; okuma(): number; sifirla(): void; /** One line per request since the last `sifirla`. */ iz(): string[] };
  /** Moves the session's clock on, so the request budget of a minute refills. */
  ileri(ms: number): void;
}

/**
 * A session over the made-up office and fake plugs: for component tests and the fake build of the browser
 * journeys. `kaynakYok` is a page nobody can serve Sheets to; `haric` leaves files out of the office.
 */
export function sahteOturum(secenek: { kaynakYok?: boolean; haric?: readonly string[]; kimlik?: string; model?: ClaudeHost; anahtarKasasi?: AnahtarKasasi; anahtarlar?: AnahtarKasasiSecenegi; belgeler?: BelgeKaynagi; drive?: DrivePlug; yedek?: OturumKaynagi["yedek"]; taslak?: OturumKaynagi["taslak"]; hizliBekle?: boolean; denemeKisisi?: boolean } = {}): SahteOturum {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets, secenek.haric ?? []);
  const depo = depoSahte();
  const takvim = takvimSahte();
  let n = 0;
  const hava: SahteOturum["hava"] = { yazHatasi: false, yazdiktanSonraOku: null };
  let yazdi = false;
  let sonraOkunan = 0;
  const kota = () => hava.yazdiktanSonraOku !== null && yazdi && sonraOkunan++ >= hava.yazdiktanSonraOku;
  let ek = 0;
  let yazmaSayisi = 0;
  let okumaSayisi = 0;
  let iz: string[] = [];
  const yazIzle = <T,>(f: () => Promise<T>): Promise<T> => ((yazdi = true), sonraOkunan = 0, f());
  const plug0: SheetsPlug = {
    ...sheets,
    yaz: async (d, a, v) => (hava.yazHatasi ? { ok: false, kod: "baglanti_yok" } : yazIzle(() => sheets.yaz(d, a, v))),
    yazCok: async (d, l, b) => (hava.yazHatasi ? { ok: false, kod: "baglanti_yok" } : yazIzle(() => sheets.yazCok(d, l, b))),
    oku: async (d, a) => (kota() ? { ok: false, kod: "kota" } : sheets.oku(d, a)),
    okuCok: async (d, a) => (kota() ? { ok: false, kod: "kota" } : sheets.okuCok(d, a)),
    bilgi: async (d) => (kota() ? { ok: false, kod: "kota" } : sheets.bilgi(d)),
  };
  const say = <F extends (...a: never[]) => unknown>(f: F, tur: "y" | "o"): F => ((...a: never[]) => { if (tur === "y") yazmaSayisi++; else okumaSayisi++; iz.push(`${tur === "y" ? "yaz" : "oku"} ${String(a[0]).slice(0, 8)} ${JSON.stringify(a[1] ?? "").slice(0, 70)}`); return (f as (...x: never[]) => unknown).apply(plug0, a); }) as F;
  const plug: SheetsPlug = { ...plug0, oku: say(plug0.oku, "o"), okuCok: say(plug0.okuCok, "o"), bilgi: say(plug0.bilgi, "o"), yapi: say(plug0.yapi, "o"), yaz: say(plug0.yaz, "y"), yazCok: say(plug0.yazCok, "y"), duzenle: say(plug0.duzenle, "y") };
  const oturum = oturumKur({ ...(secenek.anahtarlar?.yonetici ? { buro: buroSahte(sheets) } : {}), depo, sheets: async () => (secenek.kaynakYok ? null : plug), simdi: () => new Date(new Date("2026-11-23T07:00:00Z").getTime() + ek), uuid: () => `u${++n}`, cihaz: "test", takvim: async () => (secenek.kaynakYok ? null : takvim), ...(secenek.hizliBekle ? { bekle: async (ms: number) => void (ek += ms) } : {}), ...(secenek.kimlik ? { kimlik: async () => secenek.kimlik ?? null, otomatikBaglan: true } : {}), ...(secenek.model ? { model: () => secenek.model ?? null } : {}), ...(secenek.anahtarKasasi ? { anahtarKasasi: secenek.anahtarKasasi } : secenek.anahtarlar ? { anahtarKasasi: anahtarKasasiSahte(secenek.anahtarlar) } : {}), ...(secenek.belgeler ? { belgeler: secenek.belgeler } : {}), ...(secenek.drive ? { drive: async () => secenek.drive ?? null } : {}), ...(secenek.yedek ? { yedek: secenek.yedek } : {}), ...(secenek.taslak ? { taslak: secenek.taslak } : {}), ...(secenek.denemeKisisi ? { denemeKisisi: DENEME_KISISI } : {}) });
  return { oturum, sheets, depo, takvim, hava, istek: { sayi: () => yazmaSayisi + okumaSayisi, yazma: () => yazmaSayisi, okuma: () => okumaSayisi, sifirla: () => { yazmaSayisi = 0; okumaSayisi = 0; iz = []; yazdi = false; }, iz: () => iz }, ileri: (ms) => void (ek += ms) };
}

/** A folder made in the fake documents source: where it lies, its name and its id. */
export interface SahteKlasor {
  id: string;
  ust: string;
  ad: string;
}

/**
 * The folder-making half of a fake documents source, kept in memory: a name under the same parent is made once and
 * answers `yeni: false` afterwards, as the relay does. Spread `klasorAc` into a `BelgeKaynagi` fake; `klasorler` is what
 * was made, in order.
 */
export function belgeKlasorDeposuSahte(): { klasorAc(g: BelgeKlasorIstegi): Promise<Sonuc<BelgeKlasorSonucu>>; klasorler: SahteKlasor[]; reddet: { kod: "klasor_izin_yok" | "klasor_salt_okunur" | "baglanti_yok" | null } } {
  const klasorler: SahteKlasor[] = [];
  const reddet: { kod: "klasor_izin_yok" | "klasor_salt_okunur" | "baglanti_yok" | null } = { kod: null };
  const ac = (ust: string, ad: string): { id: string; ad: string; yeni: boolean } => {
    const var_ = klasorler.find((k) => k.ust === ust && k.ad === ad);
    if (var_) return { id: var_.id, ad, yeni: false };
    const k = { id: `sahte-klasor-${String(klasorler.length + 1).padStart(4, "0")}`, ust, ad };
    klasorler.push(k);
    return { id: k.id, ad, yeni: true };
  };
  return {
    klasorler,
    reddet,
    async klasorAc(g) {
      if (reddet.kod) return red(reddet.kod);
      const ust = klasorKimligi(g.ust);
      if (!ust) return red("klasor_yok");
      if (!g.ad.trim()) return red("klasor_adi_bos");
      const o = ac(ust, g.ad.trim());
      return tamam({ ...o, adres: `https://drive.google.com/drive/folders/${o.id}`, alt: (g.alt ?? []).map((a) => ac(o.id, a.trim())) });
    },
  };
}
