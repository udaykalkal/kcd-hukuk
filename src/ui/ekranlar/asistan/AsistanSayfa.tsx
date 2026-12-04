import { useRef, useState, useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { Ayirici, useBolme } from "../../ds";
import { useOturum } from "../../kancalar";
import { BelgePencere } from "../belge/BelgePencere";
import { taslakMetinden, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { AsistanKonusma } from "./AsistanKonusma";
import type { AcikTaslak } from "./konusmaTipleri";

/** the document pane: 35–70 % of the page, 50 % by default (a double click on the divider returns to it) */
const BELGE_AYARI = { varsayilan: 50, min: 35, max: 70 } as const;

/**
 * The Asistan page: the conversation is the page. The document window is not part of it until the lawyer presses
 * "Belge olarak aç" on an answer; then the page splits, and closing the window returns to the single column (the draft
 * stays in the draft store).
 */
export function Asistan({ simdi }: { simdi: Date }) {
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const oturum = useOturum();
  // the draft opened on request; only this page's own state, so a reload or a return starts without the pane
  const [sonId,setSonId]=useState<string|null>(null);
  const [acikId, setAcikId] = useState<string | null>(null);
  // the open paper's handle: the conversation reads it, and its answers can be applied to it
  const [taslakKol, setTaslakKol] = useState<AcikTaslak | null>(null);
  const belgeBolme = useBolme("asistan-belge", BELGE_AYARI);
  const kap = useRef<HTMLDivElement>(null);
  const belge = acikId ? taslaklar.find((t) => t.id === acikId) : undefined;

  return (
    <div ref={kap} className={belge ? "as3-sayfa bolunmus" : "as3-sayfa"}>
      <div className="as3-konusma">
        {!belge && sonId && taslaklar.some(x=>x.id===sonId) && <button type="button" className="btn sm" onClick={()=>setAcikId(sonId)}>Düzenleyiciye dön · {taslaklar.find(x=>x.id===sonId)?.ad}</button>}
        <AsistanKonusma
          simdi={simdi}
          {...(taslakKol ? { taslak: taslakKol } : {})}
          onTaslakAc={setAcikId}
          onBelgeAc={(baslik,metin)=>{const t=taslakMetinden(baslik,metin,simdi.toISOString(),oturum.profil?.kisa??"oturum");setAcikId(t.id);return t.id;}}
        />
      </div>
      {belge ? (
        <>
          <Ayirici bolme={belgeBolme} etiket="Belge genişliği" yon="sag" birimPx={() => (kap.current?.getBoundingClientRect().width ?? 100) / 100} />
          <aside className="as3-belge" aria-label="Belge penceresi" style={{ width: `${belgeBolme.durum.deger}%` }}>
            <div className="as3-belge-ust">
              <button type="button" className="btn ghost sm" onClick={() => { setSonId(acikId); setAcikId(null); }}>Sohbete dön</button>
            </div>
            <div className="as3-belge-ic">
              <BelgePencere taslak={belge} mode="dock" simdi={bugun(simdi)} kim={oturum.profil?.kisa ?? "oturum"} onKol={setTaslakKol} />
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
