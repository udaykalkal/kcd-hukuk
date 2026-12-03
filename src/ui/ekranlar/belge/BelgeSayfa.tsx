import { useMemo, useSyncExternalStore } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { sahteIctihatKur } from "./sahteIctihat";
import {useOturumOpsiyonel} from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { agentDosyasi, kagitDosyasi } from "./kagitDosya";
import { taslakBul, taslaklariDinle, taslaklarOku } from "./taslakDurum";

export function BelgeSayfa({ id, okuma, simdi }: { id: string; okuma: OfisIzgara | null; simdi: Date }) {
  const o=useOturumOpsiyonel();
  // 2.21-I: useRayInce() here (the integrator adds the call, before any early return: the side menu shrinks to icons while the editor is open)
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  // the fake build looks at the İçtihat tab with a made-up search; the published page never builds it
  const sahteIctihat = useMemo(() => (import.meta.env.MODE === "sahte" ? sahteIctihatKur() : undefined), []);
  const taslak = liste.find((t) => t.id === id) ?? taslakBul(id);
  if (!taslak) {
    return (
      <div className="page belge-page">
        <div className="empty kartta">
          <h3>Taslak yok</h3>
          <p>Bu taslak bu oturumda yok. Kayıtlara yazılmadı.</p>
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
        {...(sahteIctihat ? { ictihat: sahteIctihat } : {})}
        simdi={bugun(simdi)}
        kim={o?.profil?.kisa ?? "oturum"}
        {...(kagit ? { dosya: agentDosyasi(kagit) } : { dosya: { kayitNo: taslak.dosyaNo } })}
        {...(taslak.dosyaNo && bulunan ? { agent: { simdi, dosya: { kayitNo: taslak.dosyaNo, baslik: bulunan.satir["konu"] || taslak.dosyaNo, klasor: bulunan.satir["drive"] ?? "" } } } : {})}
      />
    </div>
  );
}
