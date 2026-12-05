import { useEffect, useState } from "react";
import { buroModeli, istekRolu, rolDegeri, rolKimligi, rolSecenekleri, varsayilanModel } from "../../../oturum/asistanModeller";
import type { ModelGrubu } from "../../../oturum/oturum";
import { useOturum } from "../../kancalar";
import { ModelSecici } from "../ayarlar/ModelSecici";

/**
 * What `/model` opens: the office's model and, where the person has a key of their own, that key. No speed or depth to
 * choose (owner, 05.12.2026): every question is thought through. An office with further roles of its own sees them by
 * name; a paid one says "ücretli". No model name, no maker. Without office names the usual picker is shown.
 */
export function ModelPaneli() {
  const oturum = useOturum();
  const buro = buroModeli(oturum.magaza);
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
    // a choice that is not a role (the person's own key) leaves every role unpressed; nothing chosen means the office's own
    const etkin = rolKimligi(secim.model) !== null || secim.model === "" ? istekRolu(secim, oturum.magaza) : null;
    return (
      <div className="bst-model">
        <span className="bst-model-ad">Model</span>
        <div className="seg" role="group" aria-label="Model">
          {rolListesi.map((r) => (
            <button key={r.id} type="button" aria-pressed={etkin === r.id} onClick={() => { oturum.islem.modelGecici({ model: rolDegeri(r.id), anahtar: "" }); yenile((n) => n + 1); }}>
              {rolListesi.length === 1 ? "Büro modeli" : r.ad}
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

  if (!buro) return <ModelSecici dar />;
  const simdiki = varsayilanModel(oturum.modelSecimi, oturum.magaza);
  const secili = simdiki.anahtar === buro.anahtar && simdiki.model === buro.model;
  return (
    <div className="bst-model">
      <span className="bst-model-ad">Model</span>
      <div className="seg" role="group" aria-label="Model">
        <button type="button" aria-pressed={secili} onClick={() => { oturum.islem.modelGecici({ model: buro.model, anahtar: buro.anahtar }); yenile((n) => n + 1); }}>Büro modeli</button>
      </div>
    </div>
  );
}
