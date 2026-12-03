import { gunEkle, kuralBul } from "../../cekirdek/sure";
import { gunMetni, tarihOku } from "../../cekirdek/tarih";
import { driveDosyaAdi } from "../belge/liste";
import { arabuluculukSatirlari, davaSatirlari, durusmaSatirlari, icraSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../dosya/sorgular";
import { EVRAK_TURU_ADI, type EslesenDosya, type EvrakTuru } from "./sorgular";

/**
 * What the program proposes for a recognised UYAP paper. Each proposal is one
 * tick box with a one-line reason; nothing here writes. The screen sends the ticked ones as one command.
 */

/** The deadline rule a kind of paper starts, as the office's rules have them; null when the paper starts none. */
export function kuralSec(tur: EvrakTuru, mahkeme: string): string | null {
  const m = mahkeme.toLocaleLowerCase("tr-TR");
  // R-41: tensip, cevap and bilirkişi are HMK steps; a ceza, idare or vergi court gets none of them (no rule is proposed or ticked)
  if (tur === "tensip" || tur === "cevap" || tur === "bilirkisi") {
    if (/ceza|idare|vergi/u.test(m)) return null;
    return tur === "tensip" ? "hmk_cevap" : tur === "cevap" ? "hmk_replik" : "hmk_bilirkisi";
  }
  if (tur !== "gerekceli") return null;
  // a regional court's or a chamber's decision goes to temyiz, a first-instance court's to istinaf
  const ust = /bölge|daire(?!si\s*başkanlığı)/u.test(m) && !/icra dairesi/u.test(m);
  const yol = ust ? "temyiz" : "istinaf";
  if (/ceza/u.test(m)) return `cmk_${yol}`;
  if (/idare|vergi/u.test(m)) return `iyuk_${yol}`;
  if (/icra/u.test(m)) return `iik_${yol}`;
  return `hmk_${yol}`;
}

export interface ListedekiDurusma {
  kayit: string;
  /** ISO. */
  tarih: string;
  saat: string;
}

export interface OneriGirdisi {
  tur: EvrakTuru;
  mahkeme: string;
  /** ISO dates; empty when not known. */
  tarih: string;
  durusmaTarihi: string;
  durusmaSaati: string;
  dosya: EslesenDosya | null;
  /** The dosya's hearings in the office's list from today on, earliest first. */
  durusmalar: readonly ListedekiDurusma[];
  bugun: string;
  /** False when the paper has no bytes (over 25 MiB): it cannot go to Drive from here. Absent means it has. */
  baytVar?: boolean;
}

export type DurusmaOnerisi =
  /** The paper sets no hearing, or one already past. */
  | { durum: "yok" }
  /** The list has the same day. */
  | { durum: "ayni" }
  | { durum: "yeni"; tarih: string; saat: string; neden: string }
  /** The list has a different hearing ahead: the lawyer chooses which one is right. */
  | { durum: "farkli"; tarih: string; saat: string; liste: ListedekiDurusma; neden: string };

export interface Oneriler {
  belge: { mumkun: boolean; neden: string };
  /** `kapali`: proposed but left off, because it applies only on one side (a tensip's cevap süre). */
  sure: { kuralId: string; ad: string; neden: string; kapali?: boolean } | null;
  durusma: DurusmaOnerisi;
  gorev: { is: string; neden: string };
  not: { metin: string; neden: string };
}

const IS: Readonly<Record<EvrakTuru, string>> = {
  tensip: "Tensip zaptını incele, cevap dilekçesini hazırla",
  bilirkisi: "Bilirkişi raporunu incele, itirazı değerlendir",
  cevap: "Cevap dilekçesini incele, cevaba cevabı hazırla",
  araKarar: "Ara kararı incele, gereğini yap",
  gerekceli: "Gerekçeli kararı incele, kanun yolunu değerlendir",
  tebligat: "Tebligatı incele",
  zabit: "Duruşma zaptını incele, verilen işleri yap",
  odemeEmri: "Ödeme emrini incele, itiraz süresini kontrol et",
  icraEmri: "İcra emrini incele, gereğini yap",
  haciz89: "89/1 haciz ihbarnamesini incele, gereğini yap",
  istinaf: "İstinaf dilekçesini incele, cevabı değerlendir",
  temyiz: "Temyiz dilekçesini incele, cevabı değerlendir",
  muhtira: "Muhtırayı incele, gereğini yap",
  diger: "UYAP'tan gelen evrakı incele",
};

/** "UYAP'ta 12.03.2027, listede 05.03.2027": the two hearing days side by side. */
export const farkMetni = (uyap: string, liste: string): string => `UYAP'ta ${gunMetni(uyap)}, listede ${gunMetni(liste)}`;

function durusmaOnerisi(g: OneriGirdisi): DurusmaOnerisi {
  if (!g.durusmaTarihi || g.durusmaTarihi < g.bugun) return { durum: "yok" };
  const ileri = g.durusmalar.filter((d) => d.tarih >= g.bugun);
  if (ileri.some((d) => d.tarih === g.durusmaTarihi)) return { durum: "ayni" };
  const ilk = ileri[0];
  const saat = g.durusmaSaati;
  if (ilk) return { durum: "farkli", tarih: g.durusmaTarihi, saat, liste: ilk, neden: farkMetni(g.durusmaTarihi, ilk.tarih) };
  return { durum: "yeni", tarih: g.durusmaTarihi, saat, neden: `${gunMetni(g.durusmaTarihi)}${saat ? ` ${saat}` : ""} duruşma listesine ve takvime eklenir.` };
}

/** Why a süre is left off until the lawyer opens it: it may not exist at all (publish 1.30). */
function acikMi(tur: EvrakTuru, kuralId: string, dayanak: string): { neden: string; kapali?: boolean } {
  if (tur === "tensip") return { neden: `${dayanak} · davalı vekiliyseniz açın`, kapali: true };
  if (tur === "cevap") return { neden: `${dayanak} · yalnız karşı tarafın ilk cevap dilekçesiyse açın`, kapali: true };
  if (tur === "gerekceli" && kuralId.endsWith("temyiz")) return { neden: `${dayanak} · üst derece kararı: kanun yolu açıksa açın`, kapali: true };
  return { neden: dayanak };
}

/** The proposals for one paper matched to a dosya. */
export function oneriler(g: OneriGirdisi): Oneriler {
  const ad = EVRAK_TURU_ADI[g.tur];
  const klasor = (g.dosya?.drive ?? "").trim() !== "";
  const kuralId = kuralSec(g.tur, g.mahkeme);
  const kural = kuralId ? kuralBul(kuralId) : undefined;
  const sorumlu = (g.dosya?.sorumlu ?? "").trim();
  const tarih = g.tarih ? ` (${gunMetni(g.tarih)})` : "";
  return {
    belge: { mumkun: klasor && g.baytVar !== false, neden: klasor && g.baytVar === false ? "Dosya 25 MB'tan büyük; Drive'a elle ekleyin." : klasor ? "Dosyanın Drive klasörüne büronun adlandırmasıyla eklenir; var olan dosyalara dokunulmaz." : "Dosyanın Drive klasörü yok; önce dosyaya klasör bağlayın." },
    sure: kural && kuralId ? { kuralId, ad: kural.ad, ...acikMi(g.tur, kuralId, kural.dayanak) } : null,
    durusma: durusmaOnerisi(g),
    gorev: { is: IS[g.tur], neden: sorumlu ? `Dosyanın sorumlusu ${sorumlu} için açılır.` : "Dosyanın sorumlusu yazılı değil; sizin adınıza açılır." },
    not: { metin: `UYAP: ${ad} geldi${tarih}`, neden: "Dosyanın geçmişine tek satır not düşülür." },
  };
}

/** The boxes ticked before the lawyer touches anything: what the paper clearly asks for. */
export function varsayilanSecim(o: Oneriler): { belge: boolean; sure: boolean; durusma: boolean; gorev: boolean; not: boolean } {
  const sure = o.sure !== null && !o.sure.kapali;
  return { belge: o.belge.mumkun, sure, durusma: o.durusma.durum === "yeni" || o.durusma.durum === "farkli", gorev: sure, not: true };
}

/** The day an e-tebligat counts as served: the end of the fifth day after it reached the address. Other ways: the day itself. */
export const tebligSayilir = (kanalUets: boolean, gun: string): string => (kanalUets && gun ? gunEkle(gun, 5) : gun);

/** The name the paper is saved under in Drive: the office's naming (date, client, esas, title), version 1. */
export function evrakDosyaAdi(g: { tarih: string; muvekkil?: string; esas?: string; tur: EvrakTuru; uzanti: string }): string {
  return driveDosyaAdi({ tarih: g.tarih, ...(g.muvekkil ? { muvekkil: g.muvekkil } : {}), ...(g.esas ? { esas: g.esas } : {}), baslik: `UYAP ${EVRAK_TURU_ADI[g.tur]}`, surum: 1, uzanti: g.uzanti });
}

export type EvrakDurumu = "Tanındı" | "Eşleşmedi" | "Onaylandı" | "Bekliyor" | "Okunamadı";

/** The capsule of a paper's row. */
export function evrakDurumu(e: { okunamadi: boolean; dosya: string; onaylandi: boolean; bekliyor?: boolean | undefined }): EvrakDurumu {
  if (e.onaylandi) return "Onaylandı";
  if (e.bekliyor) return "Bekliyor";
  if (e.okunamadi) return "Okunamadı";
  return e.dosya ? "Tanındı" : "Eşleşmedi";
}

/** The office's dosyalar as the matcher sees them (merged and removed ones are already left out of the lists). */
export function uyapDosyalari(okuma: OfisIzgara | null): EslesenDosya[] {
  if (!okuma) return [];
  const e = okuma.emekli;
  const satirlar = [...davaSatirlari(okuma.davalar, e), ...icraSatirlari(okuma.icra, e), ...sorusturmaSatirlari(okuma.sorusturma, e), ...arabuluculukSatirlari(okuma.arabuluculuk, e)];
  return satirlar
    .filter((r) => (r.kayit ?? "") !== "")
    .map((r) => ({ kayit: r.kayit ?? "", merci: r.merci ?? "", esas: r.esas ?? "", durum: r.durum ?? "", muvekkil: r.muvekkil ?? "", sorumlu: r.sorumlu ?? "", drive: r.drive ?? "" }));
}

/** A dosya's hearings in the office's list from today on, earliest first. */
export function dosyaDurusmalari(okuma: OfisIzgara | null, dosya: string, bugun: string): ListedekiDurusma[] {
  if (!okuma || !dosya) return [];
  return durusmaSatirlari(okuma.durusmalar, okuma.emekli)
    .filter((r) => r.dosya === dosya)
    .map((r) => {
      const t = tarihOku(r.tarih ?? "");
      return { kayit: r.kayit ?? "", tarih: t.ok ? t.deger : "", saat: r.saat ?? "" };
    })
    .filter((d) => d.tarih !== "" && d.tarih >= bugun)
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || a.saat.localeCompare(b.saat));
}
