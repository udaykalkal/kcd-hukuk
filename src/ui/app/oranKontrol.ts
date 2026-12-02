import { useEffect } from "react";
import { useOturum } from "../kancalar";
import { bugun } from "../../cekirdek/tarih";
import { sahteOranAcik, sahteOranGetir } from "../../oturum/sahteOran";
import type { OranGetir } from "../../servis/resmiOran";

/**
 * 20-DS-02: the daily check of the official rates (contract C-oran, `POST /aktarici/oran/otomatik-kontrol`). The first session
 * of an Istanbul day asks the relay to look at its fixed official sources once; the relay itself does nothing when a check ran
 * in the last six hours, so two sessions make one check. The call never blocks the page: it runs in the background, a failed
 * call is silent and is tried again when the page is looked at, a good answer is not asked for again the same day.
 */
const YOL = "/aktarici/oran/otomatik-kontrol";
const BAK_MS = 10 * 60_000;

/** The number of proposals waiting for a decision, as the last good answer said (0 until one came). */
let bekleyen = 0;
const dinleyenler = new Set<() => void>();
export const oranOnerisiOku = (): number => bekleyen;
export function oranOnerisiYaz(n: number): void {
  if (n === bekleyen) return;
  bekleyen = n;
  dinleyenler.forEach((f) => f());
}
export function oranOnerisiDinle(f: () => void): () => void {
  dinleyenler.add(f);
  return () => void dinleyenler.delete(f);
}

/** The relay at the page's own host; the made-up office's answer in the fake build with `?sahte=oran` or `vitrin`. */
export const ORAN_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

/**
 * What waits for a decision, counted as the Resmî tablolar screen counts it: the proposals and the candidates read from a source's
 * text; the rows that only fill past periods are listed apart there and are not counted (the relay's own `bekleyen` adds them).
 * Without the lists the answer's number is taken; undefined when it says neither.
 */
export function bekleyenOku(govde: unknown): number | undefined {
  const g = govde as { bekleyen?: unknown; oneriler?: unknown; adaylar?: unknown } | null;
  if (Array.isArray(g?.oneriler)) return g.oneriler.length + (Array.isArray(g.adaylar) ? g.adaylar.length : 0);
  if (typeof g?.bekleyen === "number" && Number.isFinite(g.bekleyen) && g.bekleyen >= 0) return Math.floor(g.bekleyen);
  return undefined;
}

/**
 * Only a host that has the relay is asked (the same sign as the daily backup: `yedekKapisi()`); a plain page or the fake build
 * would answer 404, and a failed request is a console error.
 */
export function useGunlukOranKontrol(saat: () => Date, getir: OranGetir): void {
  const o = useOturum();
  useEffect(() => {
    if (!o.islem.yedekKapisi()) return;
    let canli = true;
    let bakilan = "";
    const bak = async () => {
      const gun = bugun(saat());
      if (bakilan === gun) return;
      bakilan = gun;
      try {
        const y = await getir(YOL, { method: "POST", headers: {} }); // katman: baslik-degil
        const n = y.status === 200 ? bekleyenOku(await y.json()) : undefined;
        if (!canli) return;
        if (n === undefined) bakilan = "";
        else oranOnerisiYaz(n);
      } catch {
        bakilan = ""; // no connection: tried again when the page is looked at
      }
    };
    const gorunur = () => {
      if (document.visibilityState === "visible") void bak();
    };
    void bak();
    const t = setInterval(gorunur, BAK_MS);
    document.addEventListener("visibilitychange", gorunur);
    return () => {
      canli = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", gorunur);
      oranOnerisiYaz(0);
    };
    // one watch for as long as the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
