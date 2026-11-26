import { useEffect, useMemo, useState } from "react";
import { ictihatAktarici, OFIS_KAYNAGI, type IctihatPlug } from "../../../servis/ictihat";
import { Kapsul, Kart } from "../../ds";
import { UYKU_YENIDEN_MS } from "../hukuk/IctihatArama";

type Durum = { tur: "bekliyor" } | { tur: "hazir"; kaynaklar: string[] } | { tur: "uyaniyor" } | { tur: "ulasilmiyor" };

/**
 * The state of the case-law search in a relay session, as the İçtihat screen learns it: "Hazır" with the ready
 * sources, "Uyanıyor" while the server is being started (asked again until it is up), "Ulaşılamıyor" otherwise.
 */
export function IctihatDurumu({ plug: verilen }: { plug?: IctihatPlug }) {
  const plug = useMemo(() => verilen ?? ictihatAktarici((u, i) => fetch(u, i)), [verilen]);
  const [d, setD] = useState<Durum>({ tur: "bekliyor" });
  useEffect(() => {
    let iptal = false;
    let saat: ReturnType<typeof setTimeout> | null = null;
    const sor = async () => {
      const r = await plug.durum();
      if (iptal) return;
      if (r.ok) setD({ tur: "hazir", kaynaklar: r.deger.filter((k) => k.hazir && k.kaynak !== OFIS_KAYNAGI).map((k) => k.ad) });
      else if (r.kod === "ictihat_uyuyor") {
        setD({ tur: "uyaniyor" });
        saat = setTimeout(() => void sor(), UYKU_YENIDEN_MS);
      } else setD({ tur: "ulasilmiyor" });
    };
    void sor();
    return () => {
      iptal = true;
      if (saat !== null) clearTimeout(saat);
    };
  }, [plug]);

  const aciklama = d.tur === "hazir" ? (d.kaynaklar.length ? d.kaynaklar.join(", ") : "Henüz aranabilir kaynak yok.") : "Emsal kararların arandığı kaynaklar.";
  const durum = d.tur === "hazir" ? <Kapsul ton="yaprak">Hazır</Kapsul> : d.tur === "uyaniyor" ? <Kapsul ton="kum">Uyanıyor</Kapsul> : d.tur === "ulasilmiyor" ? <Kapsul ton="kiremit">Ulaşılamıyor</Kapsul> : undefined;
  return <Kart baslik="İçtihat" aciklama={aciklama} {...(d.tur === "hazir" ? { isik: "iyi" as const } : d.tur === "ulasilmiyor" ? { isik: "kotu" as const } : {})} durum={durum} />;
}
