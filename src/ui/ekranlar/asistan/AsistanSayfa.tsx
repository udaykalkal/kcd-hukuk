import { useRef, useState, useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { Ayirici, useBolme } from "../../ds";
import { useOturum } from "../../kancalar";
import type { Giris } from "../ayarlar/tercih";
import { BelgePencere } from "../belge/BelgePencere";
import { taslakMetinden, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { AsistanKonusma } from "./AsistanKonusma";

/** the document pane: 35–70 % of the page, 50 % by default (a double click on the divider returns to it) */
const BELGE_AYARI = { varsayilan: 50, min: 35, max: 70 } as const;

/**
 * The Asistan page: the conversation is the page. The document window is not part of it until the lawyer presses
 * "Belge olarak aç" on an answer; then the page splits, and closing the window returns to the single column (the draft
 * stays in the draft store).
 */
export function Asistan({ giris, simdi }: { giris: Giris; simdi: Date }) {
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const oturum = useOturum();
  const deneme = giris === "deneme";
  // the draft opened on request; only this page's own state, so a reload or a return starts without the pane
  const [acikId, setAcikId] = useState<string | null>(null);
  const belgeBolme = useBolme("asistan-belge", BELGE_AYARI);
  const kap = useRef<HTMLDivElement>(null);
  const belge = acikId ? taslaklar.find((t) => t.id === acikId) : undefined;

  return (
    <div ref={kap} className={belge ? "as3-sayfa bolunmus" : "as3-sayfa"}>
      <div className="as3-konusma">
        <AsistanKonusma
          giris={giris}
          simdi={simdi}
          onBelgeAc={(baslik, metin) => setAcikId(taslakMetinden(baslik, metin, new Date().toISOString(), oturum.profil?.kisa ?? "oturum").id)}
        />
      </div>
      {belge ? (
        <>
          <Ayirici bolme={belgeBolme} etiket="Belge genişliği" yon="sag" birimPx={() => (kap.current?.getBoundingClientRect().width ?? 100) / 100} />
          <aside className="as3-belge" aria-label="Belge penceresi" style={{ width: `${belgeBolme.durum.deger}%` }}>
            <div className="as3-belge-ust">
              <button type="button" className="btn ghost sm as3-geri" onClick={() => setAcikId(null)}>‹ Sohbete dön</button>
              <button type="button" className="btn sm as3-kapat" onClick={() => setAcikId(null)}>Belgeyi kapat</button>
            </div>
            <div className="as3-belge-ic">
              <BelgePencere taslak={belge} mode="dock" deneme={deneme} simdi={bugun(simdi)} kim="oturum" />
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
