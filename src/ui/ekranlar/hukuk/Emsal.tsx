import { useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { emsalListesi, emsalOku } from "../../../alan/hukuk/sorgular";
import { YINELENEN } from "../../app/bosMetin";

export function Emsal({ okuma }: { okuma: OfisIzgara | null }) {
  const [arama, setArama] = useState("");
  const [yon, setYon] = useState<"" | "Lehe" | "Aleyhe">("");
  const okunan = emsalOku(okuma?.emsaller);
  const satirlar = okunan.durum === "okundu" ? emsalListesi(okunan.satirlar, { arama, ...(yon ? { yon } : {}) }) : [];

  return (
    <section className="card sh">
      <div className="card-h">
        <h3 className="card-t">Emsal</h3>
        <button type="button" className="btn ghost sm" disabled title="Emsal henüz bu ekrandan eklenemez.">Emsal ekle</button>
      </div>
      <div className="card-b">
        {okunan.durum === "okunmadi" ? <p>{okuma ? "Emsaller şu an gösterilemiyor; sayfayı yenileyip yeniden deneyin." : "Önce tablolara bağlanın."}</p> : null}
        {okunan.durum === "salt_okunur" ? <p>{YINELENEN}</p> : null}
        {okunan.durum === "okundu" ? (
          <>
            <div className="sh-form">
              <div className="field">
                <label htmlFor="em-ara">Ara</label>
                <input id="em-ara" className="input" value={arama} onChange={(e) => setArama(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="em-yon">Lehe / aleyhe</label>
                <select id="em-yon" className="select" value={yon} onChange={(e) => setYon(e.target.value === "Lehe" || e.target.value === "Aleyhe" ? e.target.value : "")}>
                  <option value="">Tümü</option>
                  <option value="Lehe">Lehe</option>
                  <option value="Aleyhe">Aleyhe</option>
                </select>
              </div>
            </div>
            {satirlar.length === 0 ? <p>Henüz emsal eklenmedi.</p> : (
              <ul>
                {satirlar.map((s) => (
                  <li key={s.kayitNo}>
                    <strong>{s.kunye || s.kayitNo}</strong>
                    <span className="small muted"> {s.dosya}{s.yon ? ` · ${s.yon}` : ""}</span>
                    {s.not ? <span className="small"> {s.not}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
