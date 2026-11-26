import { useEffect, useState } from "react";
import { ASISTAN_MODELLERI_AYARI, asistanSecenekleri, type AsistanModelKimligi } from "../../../oturum/asistanModeller";
import type { ModelGrubu } from "../../../oturum/oturum";
import { ListeKarti, ListeSatiri } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { modelAdi, ModelPenceresi } from "./ModelPenceresi";

const AYIRAC = "|";
const ALANLAR: readonly { id: AsistanModelKimligi; ad: string }[] = [
  { id: "hizli", ad: "Hızlı" },
  { id: "ayrintili", ad: "Ayrıntılı" },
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
  const [acik, setAcik] = useState<AsistanModelKimligi | null>(null);
  if (ofis.length === 0) return null;

  async function sec(id: AsistanModelKimligi, v: string): Promise<void> {
    if (komut.calisiyor) return;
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

  const secili = (id: AsistanModelKimligi) => {
    const v = taslak[id];
    const i = v.indexOf(AYIRAC);
    return i > 0 ? { anahtar: v.slice(0, i), model: v.slice(i + 1) } : { anahtar: "", model: "" };
  };
  const alan = ALANLAR.find((a) => a.id === acik);
  return (
    <>
      <ListeKarti baslik="Ofisin modelleri" etiket="Ofisin modelleri" yalnizYonetici>
        {ALANLAR.map((a) => (
          <ListeSatiri key={a.id} sinif="ay-model" ton="accent" baslik={a.ad} alt={secili(a.id).model ? modelAdi(undefined, secili(a.id).model) : "Seçilmedi"} sag={<span className="ay-yon" aria-hidden="true">›</span>} onClick={() => setAcik(a.id)} />
        ))}
      </ListeKarti>
      <p className="small muted ay-not">Avukatlar Asistan’da yalnız “Hızlı” ve “Ayrıntılı” adlarını görür.</p>
      {alan ? (
        <ModelPenceresi
          baslik={`${alan.ad} için model`}
          gruplar={ofis}
          secili={secili(alan.id)}
          onSec={(anahtar, model) => void sec(alan.id, `${anahtar}${AYIRAC}${model}`)}
          bos={secili(alan.id).model ? () => void sec(alan.id, "") : undefined}
          onKapat={() => setAcik(null)}
        />
      ) : null}
    </>
  );
}
