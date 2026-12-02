import { useMemo } from "react";
import { rehberKur } from "../../alan/kisi/sorgu";
import { gelenKutusu } from "../../alan/bugun/sorgular";
import { kayitAnahtari } from "../../cekirdek/kayit";
import { bugunVeriKur } from "../../oturum/bugunVeri";
import { ofisFotografi } from "../../oturum/ortak";
import { temizBaslangic } from "../../oturum/temizBaslangic";
import { izgaraGorunumu } from "../kancalar/izgaraGorunumu";
import { useOturum, useSorgu } from "../kancalar";

function filtreOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

/**
 * The small count beside "Bugün" in the side menu: what waits for THIS person's decision (the "Dikkat bekleyenler" of the
 * page: hearings without a result, deadlines about to end, files with no next job). Never a total of records; 0 draws nothing.
 * Read from the same inbox function the page uses, with the page's own "Benim / Herkes" choice.
 */
export function useDikkatSayisi(simdi: Date): number {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const baslangic = useSorgu(temizBaslangic);
  return useMemo(() => {
    if (!o.magaza || !o.profil) return 0;
    try {
      const v = bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler });
      const emekli = new Set(okuma?.emekli ?? []);
      const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
      const veri = { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((d) => canli(d.kayitNo)) };
      const rehber = rehberKur(o.magaza.baglanti?.ekip ?? []);
      return gelenKutusu(veri, { simdi, filtre: filtreOku(), gorulen: new Set<string>(), rehber, baslangic }).filter((x) => x.sinif === "isim").length;
    } catch {
      return 0;
    }
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, okuma, baslangic, simdi]);
}
