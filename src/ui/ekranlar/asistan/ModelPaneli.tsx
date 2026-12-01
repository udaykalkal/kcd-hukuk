import { useState } from "react";
import { asistanSecenekleri, varsayilanModel, type AsistanModelKimligi } from "../../../oturum/asistanModeller";
import { useOturum } from "../../kancalar";
import { ModelSecici } from "../ayarlar/ModelSecici";

/** The role chosen last, so that two roles which name the same model still show which one the lawyer pressed (F15). */
let sonRol: AsistanModelKimligi | null = null;

/**
 * What `/model` opens. When the office named its two models the lawyer sees two plain words, "Hızlı" and "Ayrıntılı", each its own
 * choice even when both name one model; no model name, no maker. Without office names the usual picker is shown.
 */
export function ModelPaneli() {
  const oturum = useOturum();
  const roller = asistanSecenekleri(oturum.magaza);
  const [, yenile] = useState(0);
  if (roller.length === 0) return <ModelSecici dar />;
  const simdiki = varsayilanModel(oturum.modelSecimi, oturum.magaza);
  const ayni = roller.filter((r) => r.anahtar === simdiki.anahtar && r.model === simdiki.model);
  const secili = ayni.find((r) => r.id === sonRol)?.id ?? ayni[0]?.id ?? null;
  return (
    <div className="bst-model">
      <span className="bst-model-ad">Model</span>
      <div className="seg" role="group" aria-label="Model">
        {roller.map((r) => (
          <button key={r.id} type="button" aria-pressed={secili === r.id} onClick={() => { sonRol = r.id; oturum.islem.modelGecici({ model: r.model, anahtar: r.anahtar }); yenile((n) => n + 1); }}>{r.ad}</button>
        ))}
      </div>
    </div>
  );
}
