import { useEffect, useState } from "react";
import { oranDurumuOku, oneriSatirlari, yoksayilanlariOku, type OranDurumu } from "../../../servis/resmiOran";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { useOturum } from "../../kancalar";
export function OranBildirimi() {
  const o = useOturum();
  const [durum, setDurum] = useState<OranDurumu | null>(null);
  useEffect(() => {
    let acik = true;
    const bak = async () => {
      const d = await oranDurumuOku(fetch);
      if (acik) setDurum(d);
    };
    void bak();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void bak();
    }, 60000);
    return () => {
      acik = false;
      window.clearInterval(timer);
    };
  }, []);
  if (!o.magaza || !durum) return null;
  const yayinSayisi = (durum.yayinlar ?? []).filter(y => !y.hata && y.pasaj !== y.kabul).length;
  const sayi = yayinSayisi + oneriSatirlari(durum.oneriler, resmiTabloGorunumu(o.magaza) ?? [], yoksayilanlariOku()).length;
  const okunamayan=(durum.yayinlar??[]).filter(y=>y.hata).length + Number(Boolean(durum.asgariHata)) + (durum.eksikKaynaklar?.length || Number(Boolean(durum.hata)));
  return sayi || okunamayan ? (
    <p role="status">
      <a className="btn" href="#hukuk?s=resmi">
        {[sayi ? sayi+" resmî inceleme" : "", okunamayan ? okunamayan+" kaynak okunamadı" : ""].filter(Boolean).join(" · ")} · İncele
      </a>
    </p>
  ) : null;
}
