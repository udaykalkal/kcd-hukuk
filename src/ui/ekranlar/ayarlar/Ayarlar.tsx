import { useEffect, useRef, useState } from "react";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { AracDepoBaglami, SayfaBasligi, Sekmeler, type AracDepo } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { AYAR_GRUPLARI, grupAdresi, grupOku } from "./gruplar";
import { GrupGovdesi } from "./GrupSayfalari";
import type { AyarSayfa, Tercih } from "./tercih";

/**
 * Ayarlar: a page title, the four pages as underlined tabs (Ben, Ofis, Asistan ve İçtihat, Veri ve bakım) and the chosen page.
 * The page is kept in the address (`#ayarlar?g=veri`), so a reload and Back return to it; an old address is read as the page that
 * holds its cards now. A tool's last run lives in `aracDepo` for as long as the page is open.
 */
export function Ayarlar({
  tercih,
  onTercih,
  aracDepo,
}: {
  tercih: Tercih;
  onTercih: (sonraki: Tercih) => void;
  aracDepo?: AracDepo;
}) {
  const [istenen, setIstenen] = useState<AyarSayfa>(() => grupOku(location.hash) ?? tercih.sayfa);
  const kendiDepo = useRef<AracDepo>(new Map());

  // Back and Forward, or an address typed in, change the group
  useEffect(() => {
    const dinle = () => {
      const g = grupOku(location.hash);
      if (g) setIstenen(g);
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  const secili = istenen;
  const grup = AYAR_GRUPLARI.find((g) => g.id === secili);

  // an address with no page, or an old one, is written out so a reload comes back here
  useEffect(() => {
    if (location.hash !== grupAdresi(secili) && location.hash.startsWith("#ayarlar")) history.replaceState(history.state, "", grupAdresi(secili));
  }, [secili]);

  function sec(g: AyarSayfa) {
    setIstenen(g);
    if (g !== tercih.sayfa) onTercih({ ...tercih, sayfa: g });
    location.hash = grupAdresi(g);
  }

  const o = useOturum();
  const yonetici = useYonetici();
  const ekipAd = o.magaza ? buroEkipGorunumu(o.magaza).ekip.find((e) => e.kisa === o.profil?.kisa)?.ad : "";
  const kim = [ekipAd || o.profil?.kisa || "", yonetici ? "Yönetici" : ""].filter(Boolean).join(" · ");
  // the four pages are the page's own underlined tabs (old addresses `#ayarlar?g=…` keep redirecting through `grupOku`)
  return (
    <AracDepoBaglami.Provider value={aracDepo ?? kendiDepo.current}>
      <div className="page ayar">
        <SayfaBasligi baslik="Ayarlar" {...(kim ? { ustSatir: kim } : {})} />
        <Sekmeler etiket="Ayarlar sayfaları" sekmeler={AYAR_GRUPLARI.map((g) => ({ id: g.id, ad: g.ad }))} secili={secili} onSec={(id) => sec(id as AyarSayfa)} />
        <div className="set-body" role="tabpanel" aria-label={grup?.ad}>
          <GrupGovdesi grup={secili} tercih={tercih} onTercih={onTercih} />
        </div>
      </div>
    </AracDepoBaglami.Provider>
  );
}
