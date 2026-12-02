import { useEffect, useState } from "react";
import { asistanSecenekleri, istekRolu, rolDegeri, rolKimligi, rolSecenekleri, varsayilanModel, type AsistanModelKimligi } from "../../../oturum/asistanModeller";
import type { ModelGrubu } from "../../../oturum/oturum";
import { useOturum } from "../../kancalar";
import { ModelSecici } from "../ayarlar/ModelSecici";

/** The role chosen last, so that two roles which name the same model still show which one the lawyer pressed (F15). */
let sonRol: AsistanModelKimligi | null = null;

/**
 * What `/model` opens. With the office's roles setting in force (release 2.19) the lawyer sees the office's roles by their own
 * names, each sent as a role (never a key or a model), a paid one with the quiet word "ücretli"; the lawyer's own key stays one
 * more choice. With the old two names it shows "Hızlı" and "Ayrıntılı" as before, each its own choice even when both name one
 * model; no model name, no maker. Without office names the usual picker is shown.
 */
export function ModelPaneli() {
  const oturum = useOturum();
  const roller = asistanSecenekleri(oturum.magaza);
  const rolListesi = rolSecenekleri(oturum.magaza);
  // the new setting is in force when an empty choice already resolves to a role (the first one)
  const yeni = rolListesi.length > 0 && istekRolu({ model: "" }, oturum.magaza) !== null;
  const [, yenile] = useState(0);
  const [kendi, setKendi] = useState<ModelGrubu | null>(null);
  useEffect(() => {
    if (!yeni) return;
    let iptal = false;
    void oturum.islem.modelSecenekleri().then((s) => {
      if (!iptal) setKendi(s.ok ? (s.deger.gruplar.find((g) => g.kapsam === "kendi" && g.anahtar !== "" && g.varsayilan !== "") ?? null) : null);
    });
    return () => {
      iptal = true;
    };
    // read when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yeni]);

  if (yeni) {
    const secim = oturum.modelSecimi;
    // a choice that is not a role (the person's own key) leaves every role unpressed; nothing chosen means the first role
    const etkin = rolKimligi(secim.model) !== null || secim.model === "" ? istekRolu(secim, oturum.magaza) : null;
    return (
      <div className="bst-model">
        <span className="bst-model-ad">Model</span>
        <div className="seg" role="group" aria-label="Model">
          {rolListesi.map((r) => (
            <button key={r.id} type="button" aria-pressed={etkin === r.id} onClick={() => { oturum.islem.modelGecici({ model: rolDegeri(r.id), anahtar: "" }); yenile((n) => n + 1); }}>
              {r.ad}
              {r.ucretli ? <span className="small muted"> ücretli</span> : null}
            </button>
          ))}
          {kendi ? (
            <button type="button" aria-pressed={etkin === null} onClick={() => { oturum.islem.modelGecici({ model: kendi.varsayilan, anahtar: kendi.anahtar }); yenile((n) => n + 1); }}>Kendi anahtarım</button>
          ) : null}
        </div>
      </div>
    );
  }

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
