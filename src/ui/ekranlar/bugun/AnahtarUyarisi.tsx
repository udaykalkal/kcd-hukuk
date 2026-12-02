import { useEffect, useState } from "react";
import { roller as rolleriOku } from "../../../oturum/asistanModeller";
import type { AnahtarOzeti } from "../../../oturum/oturum";
import { useOturum } from "../../kancalar";
import { reddedilenRoller } from "../ayarlar/anahtarSaglik";
import { grupAdresi } from "../ayarlar/gruplar";

/**
 * The administrator's one line on Bugün when an office role cannot answer because its key was refused. It reads the key list
 * once when the page opens and draws nothing when all is well, when the relay says nothing, or for a lawyer.
 */
export function AnahtarUyarisi() {
  const o = useOturum();
  const [ofis, setOfis] = useState<AnahtarOzeti[]>([]);
  useEffect(() => {
    let iptal = false;
    void o.islem.anahtarDurumu().then((s) => {
      if (!iptal && s.ok) setOfis(s.deger.ofisListe);
    });
    return () => {
      iptal = true;
    };
    // read once when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const adlar = reddedilenRoller(rolleriOku(o.magaza), ofis).map((r) => r.ad);
  if (adlar.length === 0) return null;
  const metin = adlar.length === 1 ? `“${adlar[0]}” rolünün anahtarı kabul edilmiyor.` : `${adlar.map((a) => `“${a}”`).join(", ")} rollerinin anahtarı kabul edilmiyor.`;
  return (
    <p role="status" className="bg-anahtar-uyari">
      {metin} <a className="link" href={grupAdresi("asistan")}>Ayarlar › Asistan</a>
    </p>
  );
}
