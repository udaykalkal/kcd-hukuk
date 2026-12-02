import { SayfaBasligi, Sekmeler } from "../../ds";
import { hesapKatalogu } from "../../../alan/hesap/sorguKatalog";
import { KuralIncelemeleri } from "./KuralIncelemeleri";
import { useEffect, useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import type { ResmiGirdi } from "../../../servis/hesapla";
import { Emsal } from "./Emsal";
import { Ictihat } from "./Ictihat";
import { Gundem } from "./Gundem";
import { HesaplaKart } from "./Hesapla";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { useOturum } from "../../kancalar";
import { ResmiTablolar } from "./ResmiTablolar";
import { ResmiTablolarKayitli } from "./ResmiTablolarKayitli";
import { SureSayfa } from "./SureSayfa";
import { Uyap } from "./Uyap";
import { HUKUK_SEKMELERI, sekmeOku, sekmeYaz } from "../../app/sekmeAdresi";

/** The tab of the papers brought in from UYAP (a name, not a column heading). */
const UYAP = "UYAP"; // katman: baslik-degil
const HUKUK = ["Süre hesabı", UYAP, "Hesapla", "İçtihat", "Emsal", "Resmî tablolar", "Gündem"] as const;

/** The tabs of the place, in the order shown; the address table (`sekmeAdresi.ts`) gives each its address. */
const ADRES_ADI = Object.fromEntries(HUKUK_SEKMELERI.sekmeler.map((x) => [x.ad, x.id])) as Record<(typeof HUKUK)[number], string>;
const adrestekiSekme = (hash: string): (typeof HUKUK)[number] | null => {
  const id = sekmeOku(hash, HUKUK_SEKMELERI);
  return HUKUK.find((ad) => ADRES_ADI[ad] === id) ?? null;
};

export function HukukSayfa({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const [sekme, setSekmeIc] = useState<(typeof HUKUK)[number]>(() => adrestekiSekme(location.hash) ?? "Süre hesabı");
  // a tab chosen on the page is written into the address, so it can be bookmarked and sent
  const setSekme = (ad: (typeof HUKUK)[number]) => {
    setSekmeIc(ad);
    sekmeYaz(HUKUK_SEKMELERI, ADRES_ADI[ad]);
  };
  useEffect(() => {
    const dinle = () => {
      if (!location.hash.startsWith("#hukuk")) return;
      setSekmeIc(adrestekiSekme(location.hash) ?? "Süre hesabı");
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);
  const o = useOturum();
  const [yerel, setTablo] = useState<ResmiGirdi>({});
  // connected: the tables are the office's, kept in the connection file; not connected: the typed values stay on this page
  const gorunum = o.magaza !== null && o.profil !== null ? resmiTabloGorunumu(o.magaza) : null;
  const kayitli = gorunum !== null;
  const katalog = hesapKatalogu();
  const [hesapAcik, setHesapAcik] = useState(false);
  const baslikGoster = !(sekme === "Hesapla" && hesapAcik);
  return (
    <KuralIncelemeleri><div className="page hukuk">
      {baslikGoster ? <>
      <SayfaBasligi ustSatir={`${katalog.filter((h) => !h.paket).length} hesap · ${katalog.filter((h) => h.paket).length} paket`} baslik="Hukuk" />
      <Sekmeler etiket="Hukuk sekmeleri" sekmeler={HUKUK.map((ad) => ({ id: ad, ad, ...(ad === "Resmî tablolar" && gorunum ? { sayi: gorunum.length } : {}) }))} secili={sekme} onSec={(id) => setSekme(id as (typeof HUKUK)[number])} />
      </> : null}
      {/* kept mounted so what was typed in a calculator survives a look at Resmî tablolar */}
      <div hidden={sekme !== "Hesapla"}><HesaplaKart gorunum={gorunum} simdi={simdi} onTablolar={() => setSekme("Resmî tablolar")} onAcik={setHesapAcik} /></div>
      {sekme === "Süre hesabı" ? <SureSayfa simdi={simdi} /> : sekme === UYAP ? <Uyap okuma={okuma} simdi={simdi} /> : sekme === "Hesapla" ? null : sekme === "Emsal" ? <Emsal okuma={okuma} simdi={simdi} /> : sekme === "Resmî tablolar" ? (kayitli ? <ResmiTablolarKayitli simdi={simdi} /> : <ResmiTablolar tablo={yerel} onTablo={setTablo} />) : sekme === "Gündem" ? <Gundem okuma={okuma} simdi={simdi} /> : <Ictihat />}
    </div></KuralIncelemeleri>
  );
}
