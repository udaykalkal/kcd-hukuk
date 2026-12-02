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
/** The sentence about refused keys, or "" when all is well (the administrator's Bugün list shows it as one line). */
export function useAnahtarMetni(etkin = true): string {
  const o = useOturum();
  const [ofis, setOfis] = useState<AnahtarOzeti[]>([]);
  useEffect(() => {
    if (!etkin) return undefined;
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
  if (adlar.length === 0) return "";
  return adlar.length === 1 ? `“${adlar[0]}” rolünün anahtarı kabul edilmiyor.` : `${adlar.map((a) => `“${a}”`).join(", ")} rollerinin anahtarı kabul edilmiyor.`;
}

export function AnahtarUyarisi() {
  const metin = useAnahtarMetni();
  if (metin === "") return null;
  return (
    <p role="status" className="bg-anahtar-uyari">
      {metin} <a className="link" href={grupAdresi("asistan")}>Ayarlar › Asistan</a>
    </p>
  );
}
