import { vergiSatirAdi, resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { bilirkisiDonemi } from "../../../servis/hesapla";
import { useMemo, useState, useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { Ikon } from "../../app/Ikon";
import { Kapsul, ListeKarti, ListeSatiri, type ListeTon } from "../../ds";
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
  const tablolar = (bekleyen: ReadonlyMap<string, number>) => (
    <>
      {TABLO_GRUPLARI.map((grup) => {
        const grubunkiler = satirlar.filter((s) => tabloGrubu(s.ad) === grup);
        if (grubunkiler.length === 0) return null;
        return (
          <ListeKarti key={grup} baslik={grup} etiket={grup}>
            {grubunkiler.map((s) => {
              const t = g.find((x) => x.tanim.ad === s.ad);
              if (!t) return null;
              if (s.salt) return <ListeSatiri key={s.ad} ton="tas" baslik={s.baslik} alt={degerSatiri(s, t)} />;
              const not = yenilemeNotu(t, bugunIso);
              const guncel = t.elle !== null;
              const bekliyor = (bekleyen.get(s.ad) ?? 0) > 0;
              const ton: ListeTon = !s.var || not ? "kum" : guncel ? "yaprak" : "deniz";
              return (
                <ListeSatiri
                  key={s.ad}
                  sinif="ls-serit-yok"
                  ton={ton}
                  baslik={s.baslik}
                  alt={degerSatiri(s, t) || not ? <>{degerSatiri(s, t)}{not ? <span className="rt-not">{not}</span> : null}</> : undefined}
                  sag={
                    <>
                      {bekliyor ? <Kapsul ton="kiremit">Öneri bekliyor</Kapsul> : !s.var ? (hicGirilmedi ? null : <Kapsul ton="kum">Girilmedi</Kapsul>) : not ? <Kapsul ton="kum">Kontrol edilmeli</Kapsul> : guncel ? <Kapsul ton="yaprak">Güncel</Kapsul> : null}
                      {yonetici ? <Ikon ad="chevR" sm /> : null}
                    </>
                  }
                  etiket={s.baslik}
                  {...(yonetici ? { onClick: () => setPencere(s.ad) } : {})}
                />
              );
            })}
          </ListeKarti>
        );
      })}
    </>
  );
  return (
    <div className="rt-sayfa">
      <div className="rt-baslik">
        <h3 className="lk-t">Resmî tablolar</h3>
        {girilmedi.metin ? <Kapsul ton="kum">{girilmedi.metin}</Kapsul> : null}
      </div>
      {yonetici && o.kimlikli ? <GuncelOranlar gorunum={g} simdi={simdi} {...(getir ? { getir } : {})}>{tablolar}</GuncelOranlar> : tablolar(bekleyenHarita)}
      {pencere ? <TabloYanEditor key={pencere} {...(getir ? { getir } : {})} tablo={pencere} gun={bugunIso} acik onKapat={() => setPencere(null)} onKaydedildi={() => undefined} /> : null}
    </div>
  );
}
