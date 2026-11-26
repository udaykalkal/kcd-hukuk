import { useEffect, useRef, useState } from "react";
import { Ikon } from "../../app/Ikon";
import { AracDepoBaglami, type AracDepo } from "../../ds";
import { useDar } from "../../kancalar";
import { AYAR_GRUPLARI, grupAdresi, grupOku } from "./gruplar";
import { GrupGovdesi } from "./GrupSayfalari";
import type { AyarSayfa, Tercih } from "./tercih";

/**
 * Ayarlar: the four pages as one inset-grouped list on the left (macOS System Settings) and, for the chosen one, a short page
 * of at most six cards. On a phone the list is the page and a chosen one opens over it with "‹ Ayarlar" to come back. The
 * page is kept in the address (`#ayarlar?g=veri`), so a reload and Back return to it; a phone's list is `#ayarlar`. A tool's
 * last run lives in `aracDepo` for as long as the page is open.
 */
export function Ayarlar({
  tercih,
  anahtarVar,
  claude = false,
  onTercih,
  onAnahtar,
  aracDepo,
}: {
  tercih: Tercih;
  anahtarVar: boolean;
  claude?: boolean;
  onTercih: (sonraki: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
  aracDepo?: AracDepo;
}) {
  const [istenen, setIstenen] = useState<AyarSayfa>(() => grupOku(location.hash) ?? tercih.sayfa);
  const kendiDepo = useRef<AracDepo>(new Map());
  const dar = useDar();
  // a phone shows the list until a group is chosen; a computer always shows both
  const [listede, setListede] = useState(() => dar && grupOku(location.hash) === null);
  const listeModu = dar && listede;

  // Back and Forward, or an address typed in, change the group
  useEffect(() => {
    const dinle = () => {
      const g = grupOku(location.hash);
      if (g) setIstenen(g);
      setListede(g === null && location.hash.startsWith("#ayarlar"));
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  const secili = istenen;
  const grup = AYAR_GRUPLARI.find((g) => g.id === secili);

  // an address with no page, or an old one, is written out so a reload comes back here
  useEffect(() => {
    if (!listeModu && location.hash !== grupAdresi(secili) && location.hash.startsWith("#ayarlar")) history.replaceState(null, "", grupAdresi(secili));
  }, [secili, listeModu]);

  function sec(g: AyarSayfa) {
    setIstenen(g);
    setListede(false);
    if (g !== tercih.sayfa) onTercih({ ...tercih, sayfa: g });
    location.hash = grupAdresi(g);
  }

  return (
    <AracDepoBaglami.Provider value={aracDepo ?? kendiDepo.current}>
      <div className={listeModu ? "page ayar ayar-listede" : "page ayar"}>
        <nav className="set-nav" aria-label="Ayarlar sayfaları">
          {AYAR_GRUPLARI.map((g) => (
            <button key={g.id} type="button" className="set-item" aria-current={secili === g.id && !listeModu ? "page" : undefined} onClick={() => sec(g.id)}>
              <span className={`set-ik t-${g.ton}`} aria-hidden="true"><Ikon ad={g.ikon} /></span>
              <span className="set-item-ad">{g.ad}<span className="set-item-alt">{g.alt}</span></span>
              <span className="set-ok" aria-hidden="true"><Ikon ad="chevR" /></span>
            </button>
          ))}
        </nav>
        <div className="set-body">
          <button type="button" className="set-geri" onClick={() => { setListede(true); location.hash = "#ayarlar"; }}><Ikon ad="chevL" />Ayarlar</button>
          <h2 className="page-title">{grup?.ad}</h2>
          <GrupGovdesi grup={secili} tercih={tercih} anahtarVar={anahtarVar} claude={claude} onTercih={onTercih} onAnahtar={onAnahtar} />
        </div>
      </div>
    </AracDepoBaglami.Provider>
  );
}
