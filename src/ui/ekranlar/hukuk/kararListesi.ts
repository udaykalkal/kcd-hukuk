import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { gunleriYaz, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { ayniDeger, oneriDogrula, oneriSatirlari, oneriTopluDogrula, satirAyniDonemMi, type OneriSatiri, type OranGetir } from "../../../servis/resmiOran";
import { birlesikGetir, gunYazisi, oranTamOku, type OranTam } from "./oranIstemci";

/** One proposal as a person decides on it: what, for which period, from what to what, from whom, and which calculators it moves. */
export interface KararSatiri extends OneriSatiri {
  tur: "oneri" | "gecmis" | "aday";
  tablo: string;
  tabloBaslik: string;
  /** "01.01.2027", "01.07.2026 – 31.12.2026", "2027 · 1. dilim üst sınırı" */
  donem: string;
  /** "Kayıt yok" or the figure now ("%10,75", "26.005,50 TL"). */
  eski: string;
  /** The new figure in the same way. */
  yeni: string;
  kaynakAdi: string;
  /** The page of the source when the relay gave one (https only). */
  kaynakAdres?: string;
  /** The exact words the figure was read from, when there are any. */
  alinti?: string;
  hesaplar: string[];
}

/** The name of a source in a lawyer's words (never the raw string the relay keeps). */
export function kaynakAdi(ham: string, tablo = ""): string {
  const k = ham.trim();
  if (/^metinden/i.test(k)) return "Kaynak metni";
  if (/^belge-kidem|kidem/i.test(k)) return "Çalışma Bakanlığı kıdem tavanı listesi";
  if (/^belge-arabuluculuk/.test(k)) return "Arabuluculuk Asgari Ücret Tarifesi (Resmî Gazete)";
  if (/^belge-bilirkisi/.test(k)) return "Bilirkişilik Asgari Ücret Tarifesi (Resmî Gazete)";
  if (/^belge-tanik/.test(k)) return "Tanıklık Ücret Tarifesi (Resmî Gazete)";
  if (/^gib-tarife|^GİB/i.test(k)) return "Gelir İdaresi tarifesi (GİB)";
  if (/3095/.test(k)) return "3095 sayılı Kanun";
  if (/^TCMB|tcmb/i.test(k)) return "TCMB"; // katman: baslik-degil
  if (/^TÜİK|tuik/i.test(k)) return "TÜİK"; // katman: baslik-degil
  if (/csgb|çalışma|asgari/i.test(k) || tablo === "asgari-ucret") return "Çalışma Bakanlığı";
  return "Resmî kaynak";
}

const gunler = gunleriYaz;

/** "10,75 %" → "%10,75"; "26.005,50 TL" stays; an index stays. */
function degerGoster(s: string): string {
  const t = gunler(s.trim());
  const y = /^(.+?)\s*%$/.exec(t);
  return y ? `%${y[1]}` : t;
}

const hesapAdlari = (tablo: string): string[] => hesapKatalogu().filter((h) => !h.paket && h.tablolar.includes(tablo)).map((h) => h.ad);

export function kararSatiri(s: OneriSatiri, tur: KararSatiri["tur"], gorunum: readonly TabloGorunumu[], ek: { kaynakAdres?: string; alinti?: string; kaynakHam?: string }): KararSatiri {
  const tablo = s.girdi.tablo;
  const baslik = gorunum.find((t) => t.tanim.ad === tablo)?.tanim.baslik ?? tablo;
  const [eskiHam, yeniHam] = s.fark.split(" → ");
  const eski = (eskiHam ?? "").trim();
  return {
    ...s,
    tur,
    tablo,
    tabloBaslik: baslik,
    donem: gunler(s.girdi.a.replace(/^(\d{2}\.\d{2}\.\d{4})$/, "$1")),
    eski: /Kayıt yok/.test(eski) ? "Kayıt yok" : degerGoster(/^[\d.,]+$/.test(eski) && /%\s*$/.test(yeniHam ?? "") ? `${eski} %` : eski),
    yeni: degerGoster(yeniHam ?? ""),
    kaynakAdi: kaynakAdi(ek.kaynakHam ?? s.girdi.kaynak, tablo),
    ...(ek.kaynakAdres ? { kaynakAdres: ek.kaynakAdres } : {}),
    ...(ek.alinti ? { alinti: ek.alinti } : {}),
    hesaplar: hesapAdlari(tablo),
  };
}

const guvenliAdres = (a: string | undefined): string | undefined => {
  if (!a || !/^https:\/\//.test(a)) return undefined;
  try {
    return new URL(a).hostname.endsWith(".gov.tr") ? a : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Everything that waits for a yes, as one list: the proposals of the period in force and later, the rows that only fill past
 * periods, and the rows read out of a source's text. Rejected ones (office-wide) are not in it.
 */
export function kararListesi(tam: OranTam, gorunum: readonly TabloGorunumu[]): KararSatiri[] {
  // set aside by a person ("Yanlış"): gone from every list
  const red = new Set(tam.reddedilenler.map((r) => r.anahtar));
  const karar = new Set(tam.islenenler.map((r) => r.anahtar));
  const ana = oneriSatirlari(tam.durum.oneriler, gorunum, red).map((s) => kararSatiri(s, "oneri", gorunum, {}));
  const gecmis = tam.gecmisDonemler.flatMap((d) => oneriSatirlari(d.satirlar, gorunum, red).map((s) => kararSatiri(s, "gecmis", gorunum, {})));
  const adaylar: KararSatiri[] = [];
  for (const x of tam.adaylar) {
    if (red.has(x.anahtar)) continue;
    const t = gorunum.find((g) => g.tanim.ad === x.tablo);
    if (!t || t.bozuk || !Number.isFinite(x.satir.b)) continue;
    const b = x.satir.b.toFixed(2).replace(".", ",");
    const var_ = t.satirlar.find((r) => r.a === x.satir.a);
    if (var_ && ayniDeger(var_.b, b)) continue;
    const oneri: OneriSatiri = {
      anahtar: x.anahtar,
      satirAnahtari: x.satir.a,
      baslik: `${t.tanim.baslik} · ${gunler(x.satir.a)}`,
      alt: x.kaynak,
      fark: `${var_?.b ?? "Kayıt yok"} → ${b}${/asgari|kidem|bilirkisi/.test(x.tablo) ? " TL" : ""}`,
      komut: var_ ? "resmiTabloSatirDuzelt" : "resmiTabloSatirEkle",
      girdi: { tablo: x.tablo, a: x.satir.a, b, kaynak: `Metinden: “${x.kaynakMetni}”`, ...(var_ ? { eskiA: var_.a, beklenenB: var_.b } : {}) },
    };
    adaylar.push(kararSatiri(oneri, "aday", gorunum, { kaynakHam: x.kaynak, ...(guvenliAdres(x.kaynakAdresi) ? { kaynakAdres: guvenliAdres(x.kaynakAdresi) as string } : {}), alinti: x.kaynakMetni }));
  }
  // decided by a person (saved, corrected and saved, written by hand): gone while the table holds a row for that period. If the save was
  // taken back ("Geri al" of the notice that every save shows) the row is gone and the proposal waits again.
  const satirVar = (s: KararSatiri): boolean => (gorunum.find((g) => g.tanim.ad === s.tablo)?.satirlar ?? []).some((r) => satirAyniDonemMi(s.tablo, r.a, s.satirAnahtari));
  return [...ana, ...gecmis, ...adaylar].filter((s) => !(karar.has(s.anahtar) && satirVar(s)));
}

/**
 * The ONE number of what waits: the proposals of the period in force and later and the rows read from a source's text (never the
 * past periods, which are listed apart), and how many tables they belong to. The shell's line, the card and the sheet's header say
 * `oneri`; the row capsule "Öneri bekliyor" is per table (`tablolar`).
 */
export function bekleyenSayilari(liste: readonly KararSatiri[]): { oneri: number; tablo: number; tablolar: ReadonlyMap<string, number> } {
  const tablolar = new Map<string, number>();
  for (const s of liste) if (s.tur !== "gecmis") tablolar.set(s.tablo, (tablolar.get(s.tablo) ?? 0) + 1);
  return { oneri: [...tablolar.values()].reduce((n, x) => n + x, 0), tablo: tablolar.size, tablolar };
}

/** The keys of every proposal (any figure) for the row of `tablo` that a person has just written under the key `a`. */
export function donemOnerileri(liste: readonly KararSatiri[], tablo: string, a: string): string[] {
  return liste.filter((s) => s.tablo === tablo && satirAyniDonemMi(tablo, s.satirAnahtari, a)).map((s) => s.anahtar);
}

/** "64948,77 TL" → "64.948,77 TL": thousands read at a glance; the figure that is written is never this text. */
const binlik = (d: string): string => d.replace(/^(\d{4,})(,\d+)?(?=\s|$)/, (_, t: string, k = "") => t.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + k);

/**
 * One proposal as ONE sentence a lawyer reads without knowing the system (2.20.1):
 * `<Tablo>: <gg.aa.yyyy> tarihinden itibaren <yeni> (şimdi <eski>)`; with no current value the bracket is left out. A row named by a period
 * ("01.01.2027 – 30.06.2027") or a year ("2027 · 1. dilim oranı") says `<Tablo>: <dönem> için …`. The new figure is its own part, so the
 * sheet can make it the field a lawyer taps to correct it. Never an ISO day, never a raw source string.
 */
export function kararCumlesi(s: Pick<KararSatiri, "tabloBaslik" | "donem" | "eski" | "yeni">, adli = true): { bas: string; yeni: string; son: string; duz: string } {
  const donem = s.donem.replace(/ \| /g, " · ");
  const gunMu = /^\d{2}\.\d{2}\.\d{4}$/.test(donem);
  // never a suffix glued to a date ("2026'den" is wrong, 2026 takes -dan): "tarihinden itibaren". Under a table heading the name is left out.
  const bas = `${adli ? `${s.tabloBaslik}: ` : ""}${gunMu ? `${donem} tarihinden itibaren ` : `${donem} için `}`;
  const yeni = binlik(s.yeni);
  const son = s.eski === "Kayıt yok" ? "" : ` (şimdi ${binlik(s.eski)})`;
  return { bas, yeni, son, duz: `${bas}${yeni}${son}` };
}

export interface KararGrubu {
  anahtar: string;
  baslik: string;
  satirlar: KararSatiri[];
}

/** By table ("Ticari avans faizi") or by source ("TCMB"), in the order of the first row of each. */
export function kararGrupla(satirlar: readonly KararSatiri[], nasil: "tablo" | "kaynak"): KararGrubu[] {
  const m = new Map<string, KararGrubu>();
  for (const s of satirlar) {
    const anahtar = nasil === "tablo" ? s.tablo : s.kaynakAdi;
    const g = m.get(anahtar) ?? { anahtar, baslik: nasil === "tablo" ? s.tabloBaslik : s.kaynakAdi, satirlar: [] };
    g.satirlar.push(s);
    m.set(anahtar, g);
  }
  return [...m.values()];
}

const DEGISTI = "Öneri değişti veya kaynağı doğrulanamadı. Güncel kaydı inceleyin.";

/** One proposal against the relay's current status: "" when it still stands, otherwise why not. */
export async function satirDogrula(getir: OranGetir, s: KararSatiri): Promise<{ uyari: string; tam: OranTam | null }> {
  if (s.tur === "aday") {
    const tam = await oranTamOku(getir, true);
    if (!tam) return { uyari: "Güncellemeleri yeniden kontrol edin.", tam };
    return { uyari: tam.adaylar.some((a) => a.anahtar === s.anahtar) && !tam.reddedilenler.some((r) => r.anahtar === s.anahtar) ? "" : DEGISTI, tam };
  }
  const k = await oneriDogrula(birlesikGetir(getir), s);
  return { uyari: k.uyari, tam: null };
}

/** Many proposals against ONE read of the relay: the ones that still stand and the ones that wait with the reason. */
export async function topluDogrula(getir: OranGetir, satirlar: readonly KararSatiri[]): Promise<{ gecerli: KararSatiri[]; bekleyen: { satir: KararSatiri; neden: string }[] }> {
  const adaylar = satirlar.filter((s) => s.tur === "aday");
  const digerleri = satirlar.filter((s) => s.tur !== "aday");
  const gecerli: KararSatiri[] = [];
  const bekleyen: { satir: KararSatiri; neden: string }[] = [];
  if (digerleri.length > 0) {
    const k = await oneriTopluDogrula(birlesikGetir(getir), digerleri);
    for (const s of digerleri) {
      const b = k.bekleyen.find((x) => x.satir.anahtar === s.anahtar);
      if (b) bekleyen.push({ satir: s, neden: b.neden });
      else gecerli.push(s);
    }
  }
  if (adaylar.length > 0) {
    const tam = await oranTamOku(getir, true);
    for (const s of adaylar) {
      const var_ = tam?.adaylar.some((a) => a.anahtar === s.anahtar) && !tam.reddedilenler.some((r) => r.anahtar === s.anahtar);
      if (var_) gecerli.push(s);
      else bekleyen.push({ satir: s, neden: DEGISTI });
    }
  }
  return { gecerli, bekleyen };
}

/**
 * The plain line after a bulk approval: "9 onaylandı · 1 bekliyor: <neden>". `etkinlik` is the command's own summary
 * ("Resmî tablo önerileri · 9 onaylandı · 1 bekliyor (neden)"); `onceden` are the ones that waited before the command ran.
 */
export function sonucSatiri(etkinlik: string | null, gonderilen: number, onceden: readonly { neden: string; satir: KararSatiri }[]): string {
  const ok = /(\d+) onaylandı/.exec(etkinlik ?? "");
  const yazilan = ok ? Number(ok[1]) : 0;
  const kom = /(\d+) bekliyor \((.*)\)/.exec(etkinlik ?? "");
  const bekleyen = onceden.length + (kom ? Number(kom[1]) : 0);
  const neden = onceden[0] ? `${onceden[0].satir.tabloBaslik}: ${onceden[0].neden}` : (kom?.[2] ?? "");
  void gonderilen;
  const bas = `${yazilan} onaylandı`;
  return bekleyen > 0 ? `${bas} · ${bekleyen} bekliyor${neden ? `: ${neden}` : ""}` : bas;
}

export { gunYazisi };
