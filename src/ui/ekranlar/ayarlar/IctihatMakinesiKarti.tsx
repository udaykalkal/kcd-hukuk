import { useEffect, useMemo, useState } from "react";
import { ictihatAktarici, OFIS_KAYNAGI, type IctihatPlug } from "../../../servis/ictihat";
import { Kart } from "../../ds";
import { useYonetici } from "../../kancalar";
import { MakineDugmesi, useMakineYoklama } from "../hukuk/MakineDugmesi";

type Arama = { tur: "bilinmiyor" } | { tur: "hazir"; kaynaklar: string[] } | { tur: "ulasilmiyor" };

/**
 * "İçtihat" (Ayarlar › Asistan ve İçtihat): the case-law machine with its real state and, for the yönetici, Aç / Kapat; under
 * it the sources a search would find. A switched-off machine is not asked anything, and nothing here starts it by itself.
 */
export function IctihatMakinesiKarti({ plug: verilen }: { plug?: IctihatPlug }) {
  const plug = useMemo(() => verilen ?? ictihatAktarici((u, i) => fetch(u, i)), [verilen]);
  const yonetici = useYonetici();
  const makine = useMakineYoklama();
  const sorulur = makine === "hazir" || makine === "bilinmiyor";
  const [arama, setArama] = useState<Arama>({ tur: "bilinmiyor" });
  useEffect(() => {
    if (!sorulur) {
      setArama({ tur: "bilinmiyor" });
      return;
    }
    let iptal = false;
    void plug.durum().then((r) => {
      if (iptal) return;
      if (r.ok) setArama({ tur: "hazir", kaynaklar: r.deger.filter((k) => k.hazir && k.kaynak !== OFIS_KAYNAGI).map((k) => k.ad) });
      // "uyuyor" is the machine's own state, shown above; anything else means the search cannot be reached
      else setArama(r.kod === "ictihat_uyuyor" ? { tur: "bilinmiyor" } : { tur: "ulasilmiyor" });
    });
    return () => {
      iptal = true;
    };
  }, [plug, sorulur, makine]);

  return (
    <Kart baslik="İçtihat" aciklama="Emsal kararların arandığı makine ve kaynaklar.">
      <MakineDugmesi yalnizDurum={!yonetici} />
      {arama.tur === "hazir" ? <p className="small">{arama.kaynaklar.length ? arama.kaynaklar.join(", ") : "Henüz aranabilir kaynak yok."}</p> : null}
      {arama.tur === "ulasilmiyor" ? <p className="small bad" role="status">Aramaya ulaşılamıyor.</p> : null}
    </Kart>
  );
}
