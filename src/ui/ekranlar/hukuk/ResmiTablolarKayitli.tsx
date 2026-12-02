import { vergiSatirAdi, resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { bilirkisiDonemi } from "../../../servis/hesapla";
import { useMemo, useState, useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { IkiSatir, Rozet, Tablo, type TabloSutun, type TintAilesi } from "../../ds";
import type { IkonAd } from "../../app/Ikon";
import { useOturum, useYonetici } from "../../kancalar";
import type { OranGetir } from "../../../servis/resmiOran";
import { useOranOzeti } from "./oranOzeti";
import { GuncelOranlar } from "./GuncelOranlar";
import { TabloYanEditor } from "./TabloYanEditor";
import { yenilemeNotu } from "./yenilemeNotu";
import { girilmediOzeti, tabloSatirlari, type TabloSatiri } from "./tabloSatiri";
import { bekleyenSayilari, kararListesi } from "./kararListesi";
import { oranTamiDinle, oranTamiOku } from "../../app/oranKontrol";
import { LISTEDE_GIZLI, TABLO_GRUPLARI, tabloGrubu } from "./tabloGrubu";

const GRUP_IKONU: Record<string, IkonAd> = { "Faiz ve endeksler": "coins", "Ücret tarifeleri": "scale", "Vergi, harç ve SGK": "receipt", "Çalışma": "users", Diğer: "file", Tatiller: "calendar" };
const tlMi = (t: TabloGorunumu, ad: string): boolean => t.tanim.ad==="asgari-ucret" || t.tanim.ad==="kidem-tavani" || (t.tanim.ad==="bilirkisi" && !!bilirkisiDonemi(ad)) || t.tanim.degerler?.find((v) => v.ad === vergiSatirAdi(t.tanim.ad, ad))?.tur === "tl";

/** The line under a table's name: its current value, or that nothing was entered. */
function degerSatiri(s: TabloSatiri, t: TabloGorunumu): string {
  if (!s.var) return "";
  if (s.salt) return s.deger;
  if (t.tanim.tur === "oran") return `${s.tarih.charAt(0).toLocaleUpperCase("tr")}${s.tarih.slice(1)} · ${s.parcalar[0]?.b ?? ""}`;
  const ilk = s.parcalar.slice(0, 2).map((p) => `${p.ad} ${p.b}${tlMi(t, p.ad) ? " TL" : ""}`);
  return s.parcalar.length > 2 ? `${ilk.join(" · ")} · ${s.parcalar.length - 2} değer daha` : ilk.join(" · ");
}

/** The office's own reference values, kept in the connection file with who changed what and when (K-185, Q-26). One row per table, grouped in cards. */
export function ResmiTablolarKayitli({ simdi = new Date(), getir }: { simdi?: Date; getir?: OranGetir }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const ozet = useOranOzeti();
  const g = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const [pencere, setPencere] = useState<string | null>(null);
  const tam = useSyncExternalStore(oranTamiDinle, oranTamiOku, oranTamiOku);
  if (!g) return null;
  const bugunIso = bugun(simdi);
  const satirlar = tabloSatirlari(g, bugunIso).filter((s) => !LISTEDE_GIZLI.has(s.ad));
  // a member sees only the tables' states; the administrator's list comes with the proposals (the same list the card counts)
  const yoneticiBekleyen = yonetici && o.kimlikli && tam ? bekleyenSayilari(kararListesi(tam, g)).tablolar : new Map<string, number>();
  const bekleyenHarita = yonetici && o.kimlikli ? yoneticiBekleyen : new Map((ozet?.tablolar ?? []).filter((t) => t.bekleyen > 0).map((t) => [t.ad, t.bekleyen] as const));
  // 2.20.1: the head line and the "Girilmedi" capsules are one rule (19-F2-05 point 9: with nothing entered the head says so once)
  const girilmedi = girilmediOzeti(satirlar, bekleyenHarita);
  const hicGirilmedi = girilmedi.hic;
  const tablolar = (bekleyen: ReadonlyMap<string, number>) => {
    interface Satir { s: TabloSatiri; t: TabloGorunumu; grup: string; durum: { ton: TintAilesi; ad: string } | null; not: string | null }
    const satirListe: Satir[] = [];
    for (const s of satirlar) {
      const t = g.find((x) => x.tanim.ad === s.ad);
      if (!t) continue;
      const not = s.salt ? null : yenilemeNotu(t, bugunIso);
      const bekliyor = (bekleyen.get(s.ad) ?? 0) > 0;
      const durum: Satir["durum"] = s.salt ? null : bekliyor ? { ton: "orange", ad: "Öneri bekliyor" } : !s.var ? (hicGirilmedi ? null : { ton: "grey", ad: "Girilmedi" }) : not ? { ton: "orange", ad: "Kontrol edilmeli" } : t.elle !== null ? { ton: "green", ad: "Güncel" } : null;
      satirListe.push({ s, t, grup: tabloGrubu(s.ad), durum, not });
    }
    const sutunlar: readonly TabloSutun<Satir>[] = [
      { id: "tablo", baslik: "Tablo", satirBasi: true, hucre: (r) => {
        const satir = <IkiSatir baslik={r.s.baslik} {...(r.not ? { alt: r.not } : {})} ikon={GRUP_IKONU[r.grup] ?? "file"} ton={r.durum?.ton === "orange" ? "orange" : r.durum?.ton === "green" ? "green" : "grey"} />;
        return yonetici && !r.s.salt ? <button type="button" className="hk-hesap-ad" aria-label={r.s.baslik} onClick={() => setPencere(r.s.ad)}>{satir}</button> : satir;
      } },
      { id: "deger", baslik: "Yürürlükteki değer", alta: true, hucre: (r) => degerSatiri(r.s, r.t) || "—" },
      { id: "durum", baslik: "Durum", hucre: (r) => (r.durum ? <Rozet ton={r.durum.ton}>{r.durum.ad}</Rozet> : null) },
    ];
    return (
      <Tablo
        ad="hukuk-resmi-tablolar"
        etiket="Resmî tablolar"
        sutunlar={sutunlar}
        satirlar={satirListe}
        anahtar={(r) => r.s.ad}
        gruplar={TABLO_GRUPLARI.map((x) => ({ id: x, baslik: x }))}
        grup={(r) => r.grup}
        {...(yonetici ? { satirAc: (r: Satir) => setPencere(r.s.ad), satirEylemi: "Tabloyu aç" } : {})}
        sinif="rt-tablo"
      />
    );
  };
  return (
    <div className="rt-sayfa">
      <div className="rt-baslik">
        <h3 className="lk-t">Resmî tablolar</h3>
        {girilmedi.metin ? <Rozet ton="grey">{girilmedi.metin}</Rozet> : null}
      </div>
      {yonetici && o.kimlikli ? <GuncelOranlar gorunum={g} simdi={simdi} {...(getir ? { getir } : {})}>{tablolar}</GuncelOranlar> : tablolar(bekleyenHarita)}
      {pencere ? <TabloYanEditor key={pencere} {...(getir ? { getir } : {})} tablo={pencere} gun={bugunIso} acik onKapat={() => setPencere(null)} onKaydedildi={() => undefined} /> : null}
    </div>
  );
}
