import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { buroluVeri } from "../../alan/buro/sorgular";
import { rehberKur } from "../../alan/kisi/sorgu";
import { gelenKutusu, ikiHafta } from "../../alan/bugun/sorgular";
import { kayitAnahtari } from "../../cekirdek/kayit";
import { bugun as bugunIso } from "../../cekirdek/tarih";
import { bugunVeriKur } from "../../oturum/bugunVeri";
import { ofisFotografi } from "../../oturum/ortak";
import { temizBaslangic } from "../../oturum/temizBaslangic";
import { resmiTabloGorunumu } from "../../servis/resmiGirdi";
import { useAnahtarMetni } from "../ekranlar/bugun/AnahtarUyarisi";
import { useVekaletUyarilari } from "../ekranlar/bugun/VekaletUyarisi";
import { kapatilanOku, satirKimligi } from "../ekranlar/bugun/kapatilan";
import { bekleyenSayilari, kararListesi } from "../ekranlar/hukuk/kararListesi";
import { useOranOzeti } from "../ekranlar/hukuk/oranOzeti";
import { izgaraGorunumu } from "../kancalar/izgaraGorunumu";
import { useBuro, useOturum, useSorgu, useYonetici } from "../kancalar";
import { oranOnerisiDinle, oranOnerisiOku, oranTamiDinle, oranTamiOku } from "./oranKontrol";

/** The page's "Benim / Herkes" choice changed, or a line was closed with Tamam (Bugün writes it and tells the side menu). */
export const BUGUN_FILTRE_OLAYI = "kcd:bugunFiltre";

function filtreOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

/** What waits, kind by kind. The side menu's number and the heading of "Dikkat bekleyenler" are both this sum: one number, one meaning. */
export interface DikkatGirdisi {
  /** Hearings whose result is still to be entered. */
  sonuc: number;
  /** Overdue deadlines and tasks. */
  geciken: number;
  /** Overdue work of passed hearings, one line to review. */
  gozden: number;
  /** Official rate proposals waiting for the administrator's decision (the count of proposals; one line). */
  oran: number;
  /** For a member: the tables whose proposals wait (one line). */
  oranUye: number;
  /** Powers of attorney ending. */
  vekalet: number;
  /** Data findings (administrator). */
  veri: number;
  /** A refused key (administrator). */
  anahtar: boolean;
}

/** The one place that adds up the attention list: every kind is a line, the three that have many lines count every line. */
export function dikkatToplami(g: DikkatGirdisi): number {
  return g.sonuc + g.geciken + (g.gozden > 0 ? 1 : 0) + (g.oran > 0 ? 1 : 0) + (g.oranUye > 0 ? 1 : 0) + g.vekalet + (g.veri > 0 ? 1 : 0) + (g.anahtar ? 1 : 0);
}

/**
 * The small count beside "Bugün" in the side menu: what waits for THIS person's decision, the very sum the heading of the page's
 * "Dikkat bekleyenler" shows (`dikkatToplami`), read with the page's own "Benim / Herkes" choice, the chosen büro and the lines
 * closed with Tamam. 0 draws nothing.
 */
export function useDikkatSayisi(simdi: Date): number {
  const o = useOturum();
  const yonetici = useYonetici();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const baslangic = useSorgu(temizBaslangic);
  const buro = useBuro();
  const [degisiklik, yenile] = useState(0);
  useEffect(() => {
    const f = () => yenile((n) => n + 1);
    window.addEventListener(BUGUN_FILTRE_OLAYI, f);
    return () => window.removeEventListener(BUGUN_FILTRE_OLAYI, f);
  }, []);
  const gunIso = bugunIso(simdi);
  const vekaletSayisi = useVekaletUyarilari(gunIso).length;
  const anahtarVar = useAnahtarMetni(yonetici && o.magaza !== null) !== "";
  const oranSade = useSyncExternalStore(oranOnerisiDinle, oranOnerisiOku, oranOnerisiOku);
  const oranTam = useSyncExternalStore(oranTamiDinle, oranTamiOku, oranTamiOku);
  const oranGorunum = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const oranSayisi = useMemo(() => (oranTam && oranGorunum ? bekleyenSayilari(kararListesi(oranTam, oranGorunum)).oneri : oranSade), [oranTam, oranGorunum, oranSade]);
  const oranOzeti = useOranOzeti();
  const filtre = filtreOku();
  return useMemo(() => {
    if (!o.magaza || !o.profil) return 0;
    try {
      const v = bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler });
      const emekli = new Set(okuma?.emekli ?? []);
      const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
      const tum = { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((d) => canli(d.kayitNo)) };
      const veri = buroluVeri(tum, buro.disi).icinde;
      const kapatilan = kapatilanOku(o.profil.kisa);
      const rehber = rehberKur(o.magaza.baglanti?.ekip ?? []);
      const p = { simdi, filtre, rehber, baslangic };
      const h = ikiHafta(veri, p);
      return dikkatToplami({
        sonuc: gelenKutusu(veri, p).filter((x) => x.tur === "sonuc" && !kapatilan.has(satirKimligi(x))).length,
        geciken: h.geciken.length,
        gozden: h.gozdenGecir.length,
        oran: yonetici ? oranSayisi : 0,
        oranUye: yonetici ? 0 : (oranOzeti?.tablolar ?? []).filter((t) => t.bekleyen > 0).length,
        vekalet: vekaletSayisi,
        veri: yonetici ? h.veriBulgu : 0,
        anahtar: anahtarVar,
      });
    } catch {
      return 0;
    }
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, okuma, baslangic, simdi, filtre, yonetici, oranSayisi, oranOzeti, vekaletSayisi, anahtarVar, buro.disi, degisiklik]);
}
