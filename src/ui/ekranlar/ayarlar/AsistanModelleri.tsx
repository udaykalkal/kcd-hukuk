import { useEffect, useState } from "react";
import { ASISTAN_MODELLERI_AYARI, asistanSecenekleri, type AsistanModelKimligi } from "../../../oturum/asistanModeller";
import type { ModelGrubu } from "../../../oturum/oturum";
import { Kart } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { modelEtiketi } from "./modelEtiket";

const AYIRAC = "|";
const ALANLAR: readonly { id: AsistanModelKimligi; ad: string; yardim: string }[] = [
  { id: "hizli", ad: "Hızlı", yardim: "Kısa sorular ve günlük işler için." },
  { id: "ayrintili", ad: "Ayrıntılı", yardim: "Uzun belge, rapor ve zor sorular için." },
];

/**
 * Where the office names the models a lawyer chooses between on the Asistan page. Only the office's own keys are offered; a lawyer sees
 * "Hızlı" and "Ayrıntılı", never a model id. With none set, the Asistan keeps showing the full model picker.
 */
export function AsistanModelleri({ gruplar }: { gruplar: readonly ModelGrubu[] }) {
  const o = useOturum();
  const komut = useKomut();
  const ofis = gruplar.filter((g) => g.kapsam === "ofis" && g.anahtar !== "");
  const var_ = asistanSecenekleri(o.magaza);
  const deger = (id: AsistanModelKimligi): string => {
    const s = var_.find((x) => x.id === id);
    return s ? `${s.anahtar}${AYIRAC}${s.model}` : "";
  };
  const [taslak, setTaslak] = useState<Record<AsistanModelKimligi, string>>({ hizli: deger("hizli"), ayrintili: deger("ayrintili") });
  useEffect(() => setTaslak({ hizli: deger("hizli"), ayrintili: deger("ayrintili") }), [o.magaza]);
  if (ofis.length === 0) return null;

  async function sec(id: AsistanModelKimligi, v: string): Promise<void> {
    const yeni = { ...taslak, [id]: v };
    setTaslak(yeni);
    const nesne: Record<string, { anahtar: string; model: string }> = {};
    for (const k of ["hizli", "ayrintili"] as const) {
      const x = yeni[k];
      const i = x.indexOf(AYIRAC);
      if (i > 0) nesne[k] = { anahtar: x.slice(0, i), model: x.slice(i + 1) };
    }
    await komut.calistir("ayarYaz", { anahtar: ASISTAN_MODELLERI_AYARI, deger: JSON.stringify(nesne) });
  }

  return (
    <Kart baslik="Asistan modelleri" aciklama="Avukatlar Asistan sayfasında yalnız bu iki adı görür; model kimliği gösterilmez. İkisini de boş bırakırsanız tam model listesi görünür." durum={var_.length ? `${var_.length} model adı tanımlı` : "Tanımlı değil. Avukatlar tam model listesini görür."}>
      <div className="ayar-secimler">
        {ALANLAR.map((a) => (
          <label key={a.id} className="alan">
            <span>{a.ad} <span className="small muted">{a.yardim}</span></span>
            <select className="select" aria-label={`${a.ad} model`} value={taslak[a.id]} disabled={komut.calisiyor} onChange={(e) => void sec(a.id, e.target.value)}>
              <option value="">Seçilmedi</option>
              {ofis.map((g) => (
                <optgroup key={g.anahtar} label={g.ad || g.saglayici}>
                  {g.modeller.map((m) => <option key={m} value={`${g.anahtar}${AYIRAC}${m}`}>{modelEtiketi(m).etiket || m}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        ))}
      </div>
    </Kart>
  );
}
