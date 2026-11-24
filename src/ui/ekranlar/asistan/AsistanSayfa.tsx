import { useRef, useState, useSyncExternalStore, type PointerEvent as IsaretOlayi } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { useOturum } from "../../kancalar";
import type { Giris } from "../ayarlar/tercih";
import { BelgePencere } from "../belge/BelgePencere";
import { taslakMetinden, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { AsistanKonusma } from "./AsistanKonusma";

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
  const [genislik, setGenislik] = useState<number | null>(null);
  const kap = useRef<HTMLDivElement>(null);
  const belge = acikId ? taslaklar.find((t) => t.id === acikId) : undefined;

  function surukle(e: IsaretOlayi<HTMLElement>) {
    const alan = kap.current?.getBoundingClientRect();
    if (!alan) return;
    const tut = e.currentTarget;
    tut.setPointerCapture(e.pointerId);
    tut.classList.add("drag");
    const git = (o: PointerEvent) => setGenislik(Math.max(320, Math.min(alan.width - 380, alan.right - o.clientX)));
    const birak = () => {
      tut.classList.remove("drag");
      tut.removeEventListener("pointermove", git);
      tut.removeEventListener("pointerup", birak);
      tut.removeEventListener("pointercancel", birak);
    };
    tut.addEventListener("pointermove", git);
    tut.addEventListener("pointerup", birak);
    tut.addEventListener("pointercancel", birak);
  }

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
          <button type="button" className="splitter" aria-label="Belge genişliğini ayarla" onPointerDown={surukle} />
          <aside className="as3-belge" aria-label="Belge penceresi" style={genislik ? { width: genislik } : undefined}>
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
