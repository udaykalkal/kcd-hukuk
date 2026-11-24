import { useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { useOturum } from "../../kancalar";
import type { Giris } from "../ayarlar/tercih";
import { BelgePencere } from "../belge/BelgePencere";
import { sohbetDinle, sohbetOku } from "../belge/sohbetDurum";
import { taslakMetinden, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { AsistanKonusma } from "./AsistanKonusma";

export function Asistan({ giris, simdi }: { giris: Giris; simdi: Date }) {
  const mesaj = useSyncExternalStore(sohbetDinle, sohbetOku, sohbetOku);
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const belge = taslaklar[0];
  const oturum = useOturum();
  const deneme = giris === "deneme";

  return (
    <div className="split as-split">
      <aside className="as-list" aria-label="Sohbetler">
        <div className="as-list-h"><b>Sohbetler</b></div>
        <p className="small faint" style={{ padding: "8px 12px" }}>{mesaj.length ? "Bu oturum" : "Henüz sohbet yok."} Sohbet yalnız bellekte durur. Sayfa yenilenince, çıkışta, kişi değişince ve 30 günden sonra silinir.</p>
      </aside>
      {belge ? (
        <aside className="as-list as-belge" aria-label="Belge penceresi">
          <BelgePencere taslak={belge} mode="dock" deneme={deneme} simdi={bugun(simdi)} kim="oturum" />
        </aside>
      ) : null}
      <AsistanKonusma
        giris={giris}
        simdi={simdi}
        onBelgeAc={(baslik, metin) => void taslakMetinden(baslik, metin, new Date().toISOString(), oturum.profil?.kisa ?? "oturum")}
      />
    </div>
  );
}
