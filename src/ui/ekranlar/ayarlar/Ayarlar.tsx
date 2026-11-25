import { useEffect, useRef, useState } from "react";
import { Ikon } from "../../app/Ikon";
import { AracDepoBaglami, type AracDepo } from "../../ds";
import { useOturum } from "../../kancalar";
import { AYAR_GRUPLARI, grupAdresi, grupOku } from "./gruplar";
import { GrupGovdesi } from "./GrupSayfalari";
import type { AyarSayfa, Tercih } from "./tercih";

/**
 * Ayarlar: a list of groups on the left (a row of chips that scrolls sideways on a phone) and, for the chosen group, a short
 * page of cards. The group is kept in the address (`#ayarlar?g=veri`), so a reload and Back return to it. The Yönetim group
 * is there only for a yönetici. A tool's last run lives in `aracDepo` for as long as the page is open.
 */
export function Ayarlar({
  tercih,
  anahtarVar,
  claude = false,
  onTercih,
  onAnahtar,
  tablolarOkundu = false,
  aracDepo,
}: {
  tercih: Tercih;
  anahtarVar: boolean;
  claude?: boolean;
  onTercih: (sonraki: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
  tablolarOkundu?: boolean;
  aracDepo?: AracDepo;
}) {
  const o = useOturum();
  // null until the key store has answered: a Yönetim address is not rewritten before we know
  const [yoneticiMi, setYonetici] = useState<boolean | null>(null);
  const yonetici = yoneticiMi === true;
  const [istenen, setIstenen] = useState<AyarSayfa>(() => grupOku(location.hash) ?? tercih.sayfa);
  const kendiDepo = useRef<AracDepo>(new Map());

  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back and Forward, or an address typed in, change the group
  useEffect(() => {
    const dinle = () => {
      const g = grupOku(location.hash);
      if (g) setIstenen(g);
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  const gruplar = AYAR_GRUPLARI.filter((g) => !g.yonetici || yonetici);
  // a group this person may not see (Yönetim for a non-yönetici) opens the first one
  const grup = gruplar.find((g) => g.id === istenen) ?? gruplar[0];
  const secili = grup?.id ?? "ben";

  // an address with no group, or an old one, is written out so a reload comes back here
  const beklenen = yoneticiMi === null && AYAR_GRUPLARI.some((g) => g.id === istenen && g.yonetici);
  useEffect(() => {
    if (!beklenen && location.hash !== grupAdresi(secili) && location.hash.startsWith("#ayarlar")) history.replaceState(null, "", grupAdresi(secili));
  }, [secili, beklenen]);

  function sec(g: AyarSayfa) {
    setIstenen(g);
    if (g !== tercih.sayfa) onTercih({ ...tercih, sayfa: g });
    location.hash = grupAdresi(g);
  }

  return (
    <AracDepoBaglami.Provider value={aracDepo ?? kendiDepo.current}>
      <div className="page ayar">
        <nav className="set-nav" aria-label="Ayarlar sayfaları">
          {gruplar.map((g) => (
            <button key={g.id} type="button" className="set-item" aria-current={secili === g.id ? "page" : undefined} onClick={() => sec(g.id)}>
              <Ikon ad={g.ikon} />
              <span className="set-item-ad">{g.ad}<span className="set-item-alt">{g.alt}</span></span>
            </button>
          ))}
        </nav>
        <div className="set-body">
          <h2 className="page-title">{grup?.ad}</h2>
          <GrupGovdesi grup={secili} tercih={tercih} anahtarVar={anahtarVar} claude={claude} tablolarOkundu={tablolarOkundu} onTercih={onTercih} onAnahtar={onAnahtar} />
        </div>
      </div>
    </AracDepoBaglami.Provider>
  );
}
