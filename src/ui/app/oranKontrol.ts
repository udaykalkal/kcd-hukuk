import { useEffect } from "react";
import { useOturum } from "../kancalar";
import { bugun } from "../../cekirdek/tarih";
import { sahteOranAcik, sahteOranGetir } from "../../oturum/sahteOran";
import type { OranGetir } from "../../servis/resmiOran";
import { oranTamCoz, type OranTam } from "../ekranlar/hukuk/oranIstemci";

/**
 * 20-DS-02: the daily check of the official rates (contract C-oran, `POST /aktarici/oran/otomatik-kontrol`). The first session
 * of an Istanbul day asks the relay to look at its fixed official sources once; the relay itself does nothing when a check ran
 * in the last six hours, so two sessions make one check. The call never blocks the page: it runs in the background, a failed
 * call is silent and is tried again when the page is looked at, a good answer is not asked for again the same day.
 */
const YOL = "/aktarici/oran/otomatik-kontrol";
const BAK_MS = 10 * 60_000;

/**
 * The number of proposals waiting for a decision as the relay's bare answer said (0 until one came). An administrator's answer is
 * the whole status: the page keeps that (below) and counts what waits itself, with the same list the screen shows. This number
 * is only the fallback for an answer that carries nothing but a count.
 */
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

/**
 * 2.20.1: the relay's whole status, the ONE copy the page keeps. The shell's line, the card, the row capsules and the decision sheet
 * all read it; whoever learns something newer (a check, a decision, a rejection and its undo) writes it here, so a decided proposal
 * leaves all four places at once, without a reload.
 */
let tamSon: OranTam | null = null;
const tamDinleyenler = new Set<() => void>();
export const oranTamiOku = (): OranTam | null => tamSon;
export function oranTamiYaz(t: OranTam | null): void {
  if (t === tamSon) return;
  tamSon = t;
  tamDinleyenler.forEach((f) => f());
}
export function oranTamiDinle(f: () => void): () => void {
  tamDinleyenler.add(f);
  return () => void tamDinleyenler.delete(f);
}

/** The relay at the page's own host; the made-up office's answer in the fake build with `?sahte=oran` or `vitrin`. */
export const ORAN_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

/**
 * The bare number of an answer (a member's answer, or an old one): the relay counts what waits, without the past periods and
 * without what was rejected or decided. An administrator's answer carries the whole status as well; the page counts from that
 * (`oranTamiYaz`) with the screen's own list, because only the page knows which proposals the tables already hold. Undefined when
 * the answer says no number.
 */
export function bekleyenOku(govde: unknown): number | undefined {
  const g = govde as { bekleyen?: unknown } | null;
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
        const govde: unknown = y.status === 200 ? await y.json() : undefined;
        const n = bekleyenOku(govde);
        if (!canli) return;
        if (n === undefined) bakilan = "";
        else oranOnerisiYaz(n);
        const tam = oranTamCoz(govde);
        if (tam) oranTamiYaz(tam);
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
      oranTamiYaz(null);
    };
    // one watch for as long as the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
