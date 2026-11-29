import { KuralIncelemeleri } from "./KuralIncelemeleri";
import { useEffect, useState } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { KAYIT_IKONU } from "../../ikonHaritasi";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import type { ResmiGirdi } from "../../../servis/hesapla";
import { Emsal } from "./Emsal";
import { Ictihat } from "./Ictihat";
import { Gundem } from "./Gundem";
import { HesaplaKart } from "./Hesapla";
import { resmiGirdiKur, resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { useOturum } from "../../kancalar";
import { ResmiTablolar } from "./ResmiTablolar";
import { ResmiTablolarKayitli } from "./ResmiTablolarKayitli";
import { SureSayfa } from "./SureSayfa";
import { Uyap } from "./Uyap";

/** The tab of the papers brought in from UYAP (a name, not a column heading). */
const UYAP = "UYAP"; // katman: baslik-degil
const HUKUK = ["Süre hesabı", UYAP, "Hesapla", "İçtihat", "Emsal", "Resmî tablolar", "Gündem"] as const;

const HUKUK_IKONU: Record<(typeof HUKUK)[number], IkonAd> = { "Süre hesabı": KAYIT_IKONU.sure, [UYAP]: KAYIT_IKONU.tebligat, Hesapla: "hesap", İçtihat: "ictihat", Emsal: KAYIT_IKONU.mahkeme, "Resmî tablolar": "table", Gündem: "gundem" };

/** The tab an address names, `#hukuk?s=resmi` (the link to Resmî tablolar in Ayarlar › Ofis); null when it names none. */
function adrestekiSekme(hash: string): (typeof HUKUK)[number] | null {
  const s = new URLSearchParams(hash.split("?")[1] ?? "").get("s");
  return s === "resmi" ? "Resmî tablolar" : s === "hesap" ? "Hesapla" : null;
}

export function HukukSayfa({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const [sekme, setSekme] = useState<(typeof HUKUK)[number]>(() => adrestekiSekme(location.hash) ?? "Süre hesabı");
  useEffect(() => {
    const dinle = () => {
      const s = adrestekiSekme(location.hash);
      if (s) setSekme(s);
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);
  const o = useOturum();
  const [yerel, setTablo] = useState<ResmiGirdi>({});
  // connected: the tables are the office's, kept in the connection file; not connected: the typed values stay on this page
  const gorunum = o.magaza !== null && o.profil !== null ? resmiTabloGorunumu(o.magaza) : null;
  const kayitli = gorunum !== null;
  const tablo = kayitli && o.magaza ? resmiGirdiKur(o.magaza) : yerel;
  return (
    <KuralIncelemeleri><div className="page hukuk">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {HUKUK.map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}><Ikon ad={HUKUK_IKONU[ad]} />{ad}</button>
          ))}
        </div>
      </div>
      {/* kept mounted so what was typed in a calculator survives a look at Resmî tablolar */}
      <div hidden={sekme !== "Hesapla"}><HesaplaKart tablo={tablo} gorunum={gorunum} simdi={simdi} onTablolar={() => setSekme("Resmî tablolar")} /></div>
      {sekme === "Süre hesabı" ? <SureSayfa simdi={simdi} /> : sekme === UYAP ? <Uyap okuma={okuma} simdi={simdi} /> : sekme === "Hesapla" ? null : sekme === "Emsal" ? <Emsal okuma={okuma} simdi={simdi} /> : sekme === "Resmî tablolar" ? (kayitli ? <ResmiTablolarKayitli simdi={simdi} /> : <ResmiTablolar tablo={yerel} onTablo={setTablo} />) : sekme === "Gündem" ? <Gundem okuma={okuma} simdi={simdi} /> : <Ictihat />}
    </div></KuralIncelemeleri>
  );
}
