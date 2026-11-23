import { useSyncExternalStore } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { BelgePencere } from "./BelgePencere";
import { agentDosyasi, kagitDosyasi } from "./kagitDosya";
import { taslakBul, taslaklariDinle, taslaklarOku } from "./taslakDurum";

export function BelgeSayfa({ id, okuma, simdi, deneme }: { id: string; okuma: OfisIzgara | null; simdi: Date; deneme: boolean }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id) ?? taslakBul(id);
  if (!taslak) {
    return (
      <div className="page belge-page">
        <div className="empty">
          <h3>Taslak yok</h3>
          <p>Bu taslak bu oturumda yok. Tabloya yazılmadı.</p>
          <a className="btn" href="#dosyalar">Dosyalara dön</a>
        </div>
      </div>
    );
  }
  const bulunan = dosyaBul(okuma, taslak.dosyaNo);
  const kagit = bulunan ? kagitDosyasi(bulunan.tur, bulunan.satir) : null;
  return (
    <div className="page belge-page">
      <BelgePencere
        taslak={taslak}
        mode="page"
        deneme={deneme}
        simdi={bugun(simdi)}
        kim="oturum"
        {...(kagit ? { dosya: agentDosyasi(kagit) } : { dosya: { kayitNo: taslak.dosyaNo } })}
      />
    </div>
  );
}
