import type { OranDurumu, OranGetir, OranOnerisi, YayinFarki } from "../../../servis/resmiOran";

/**
 * The page's whole reading of the relay's rate status (C-oran as built by lane S). The core reader (`servis/resmiOran.ts`) keeps
 * only the older fields; this one also keeps what 2.20 added: the gazette items that concern the office, the past periods, the
 * office-wide rejections and the rows read out of a source's text. Nothing here writes a table.
 */
export interface GazeteOgesi {
  aile: string;
  baslik: string;
  /** ISO day. */
  gun: string;
  adres: string;
  tablolar: string[];
  neAnlama: string;
}
export interface GecmisDonem {
  tablo: string;
  adet: number;
  satirlar: OranOnerisi[];
}
export interface Reddedilen {
  anahtar: string;
  tablo: string;
  a: string;
  b: number;
  alan?: string;
  bitis?: string;
  kaynak: string;
  kim: string;
  tarih: string;
  neden: string;
}
/** A proposal a person decided (approved, corrected and saved, or the row written by hand): done for the whole office. */
export interface Islenen {
  anahtar: string;
  tablo: string;
  a: string;
  b: number;
  kim: string;
  tarih: string;
}
export interface OtomatikAday {
  anahtar: string;
  kaynak: string;
  tablo: string;
  satir: { a: string; b: number };
  kaynakMetni: string;
  kaynakAdresi: string;
}
export interface OranTam {
  durum: OranDurumu;
  gazeteOgeleri: GazeteOgesi[];
  gecmisDonemler: GecmisDonem[];
  reddedilenler: Reddedilen[];
  islenenler: Islenen[];
  adaylar: OtomatikAday[];
  adresiEksik: { tablo: string; ad: string; sonYil: number }[];
}

const KOK = "/aktarici/oran";
const liste = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
const yazi = (x: unknown): string => (typeof x === "string" ? x : "");

/** The status as the page keeps it; null when the answer is not a status. */
export function oranTamCoz(ham: unknown): OranTam | null {
  if (!ham || typeof ham !== "object") return null;
  const g = ham as Record<string, unknown>;
  if (typeof g.acik !== "boolean") return null;
  const durum: OranDurumu = {
    acik: g.acik,
    son4: yazi(g.son4),
    sonKontrol: typeof g.sonKontrol === "string" ? g.sonKontrol : null,
    hata: typeof g.hata === "string" ? g.hata : null,
    oneriler: liste<OranOnerisi>(g.oneriler),
    eksikKaynaklar: liste<string>(g.eksikKaynaklar),
    asgariHata: typeof g.asgariHata === "string" ? g.asgariHata : null,
    yayinlar: liste<YayinFarki>(g.yayinlar),
    ...(typeof g.anahtarli === "boolean" ? { anahtarli: g.anahtarli } : {}),
    ...(Array.isArray(g.okunan) ? { okunan: liste<string>(g.okunan) } : {}),
  };
  return {
    durum,
    gazeteOgeleri: liste<GazeteOgesi>(g.gazeteOgeleri).filter((o) => o && typeof o.gun === "string" && typeof o.baslik === "string"),
    gecmisDonemler: liste<GecmisDonem>(g.gecmisDonemler).filter((d) => d && typeof d.tablo === "string" && Array.isArray(d.satirlar)),
    reddedilenler: liste<Reddedilen>(g.reddedilenler).filter((r) => r && typeof r.anahtar === "string"),
    islenenler: liste<Islenen>(g.islenenler).filter((r) => r && typeof r.anahtar === "string"),
    adaylar: liste<OtomatikAday>(g.adaylar).filter((a) => a && typeof a.anahtar === "string" && a.satir && typeof a.satir.a === "string"),
    adresiEksik: liste<{ tablo: string; ad: string; sonYil: number }>(g.adresiEksik),
  };
}

async function iste(getir: OranGetir, yol: string, yontem: "GET" | "POST", govde?: unknown): Promise<OranTam | null> { // katman: baslik-degil
  try {
    const y = await getir(`${KOK}/${yol}`, { method: yontem, headers: govde === undefined ? {} : { "content-type": "application/json" }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }) }); // katman: baslik-degil
    if (y.status !== 200) return null;
    return oranTamCoz(await y.json());
  } catch {
    return null;
  }
}

/** The administrator's whole status; null when the relay does not answer (a member, no relay, a refusal). */
export const oranTamOku = (getir: OranGetir, kesin = false): Promise<OranTam | null> => iste(getir, kesin ? "durum?kesin=1" : "durum", "GET");

/** An office-wide rejection (administrator): every administrator sees it gone; the answer is the new status. */
export const oneriReddet = (getir: OranGetir, anahtar: string, neden = ""): Promise<OranTam | null> => iste(getir, "reddet", "POST", { anahtar, ...(neden.trim() ? { neden: neden.trim() } : {}) }); // katman: baslik-degil

/**
 * Tells the relay that a person decided these proposals (they were approved, corrected and saved, or the row was written by hand):
 * every administrator sees them gone and the next check does not bring them back. The answer is the new status; null when the
 * relay does not answer (the figure in the table still hides a proposal that holds the same figure).
 */
export const oneriIslendi = (getir: OranGetir, anahtarlar: readonly string[]): Promise<OranTam | null> => (anahtarlar.length === 0 ? Promise.resolve(null) : iste(getir, "islendi", "POST", { anahtarlar })); // katman: baslik-degil

/** Takes a rejection back. */
export const oneriRedGeriAl = (getir: OranGetir, anahtar: string): Promise<OranTam | null> => iste(getir, "red-geri-al", "POST", { anahtar }); // katman: baslik-degil

/**
 * Wraps the page's way of asking so that, in an answer of `durum`, the rows of the past periods count among the proposals: the
 * core check of a proposal (`oneriDogrula`) looks for the proposal in `oneriler`, where the relay no longer lists the past ones.
 */
export function birlesikGetir(getir: OranGetir): OranGetir {
  return async (url, init) => {
    const y = await getir(url, init);
    if (y.status !== 200 || !/\/oran\/durum/.test(url)) return y;
    const ham = (await y.json()) as Record<string, unknown> | null;
    if (!ham || typeof ham !== "object") return { status: 200, json: async () => ham };
    const gecmis = liste<GecmisDonem>(ham.gecmisDonemler).flatMap((d) => liste<OranOnerisi>(d.satirlar));
    return { status: 200, json: async () => ({ ...ham, oneriler: [...liste<OranOnerisi>(ham.oneriler), ...gecmis] }) };
  };
}

/** The window of the lists: today and the thirteen days before it (two weeks), nothing older and nothing from the future. */
export function ikiHaftaIcindeMi(gunIso: string, bugunIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gunIso) || !/^\d{4}-\d{2}-\d{2}$/.test(bugunIso)) return false;
  const fark = Math.round((Date.parse(`${bugunIso}T00:00:00Z`) - Date.parse(`${gunIso}T00:00:00Z`)) / 86400000);
  return fark >= 0 && fark <= 13;
}

/** "2026-11-28" → "28.11.2026". */
export const gunYazisi = (iso: string): string => (/^(\d{4})-(\d{2})-(\d{2})/.test(iso) ? iso.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, "$3.$2.$1") : iso);
