import { useState } from "react";
import { SABLONLAR, type KagitDosya, type Sablon } from "../../../alan/belge/sorgular";
import { taslakAc } from "./taslakDurum";

export function YeniBelge({
  dosya,
  zaman,
  kim,
  onKapat,
  onAc,
}: {
  dosya: KagitDosya;
  zaman: string;
  kim: string;
  onKapat: () => void;
  onAc: (id: string) => void;
}) {
  const [sablon, setSablon] = useState<Sablon>("Şablonsuz");
  const [talimat, setTalimat] = useState("");
  const [hata, setHata] = useState("");

  function yaz() {
    if (talimat.trim().length < 3) {
      setHata("Kısa bir talimat yazın.");
      return;
    }
    const taslak = taslakAc(dosya, sablon, talimat, zaman, kim);
    onAc(taslak.id);
  }

  return (
    <div className="sheet open" role="dialog" aria-label="Yeni belge">
      <div className="sheet-h">
        <h2>Yeni belge<span className="sub">Bu dosya. İşaretlenen belge yok.</span></h2>
        <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
      </div>
      <div className="sheet-b">
        <div className="field">
          <span className="label">Dosya</span>
          <p>{dosya.kayitNo}{dosya.konu ? ` · ${dosya.konu}` : ""}</p>
        </div>
        <div>
          <div className="section-t">Tür</div>
          <div className="choices two">
            {SABLONLAR.map((ad) => (
              <button key={ad} type="button" className="choice tpl" aria-pressed={sablon === ad} onClick={() => setSablon(ad)}>
                <span className="grow"><span className="t">{ad}</span><span className="s">{ad === "Şablonsuz" ? "Boş iskelet" : "Ofis iskeleti"}</span></span>
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="yeni-talimat">Kısa talimat</label>
          <textarea id="yeni-talimat" className="textarea" rows={3} value={talimat} onChange={(e) => setTalimat(e.target.value)} />
          <p className="hint">Hiçbir belge işaretli değil. Taslak dosya bilgilerinden kurulur.</p>
          {hata ? <p className="err">{hata}</p> : null}
        </div>
      </div>
      <div className="sheet-f">
        <span className="grow" />
        <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
        <button type="button" className="btn primary" onClick={yaz}>Taslağı aç</button>
      </div>
    </div>
  );
}
