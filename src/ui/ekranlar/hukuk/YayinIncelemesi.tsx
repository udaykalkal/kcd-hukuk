import { useState } from "react";
import type { IncelemeEylemi, YayinFarki } from "../../../servis/resmiOran";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { HESAP_GRUPLARI } from "./katalog";
import { MetindenAdaylar } from "./MetindenAdaylar";

export function YayinIncelemesi({
  yayin: y,
  baslik,
  onTablo,
  incele,
  adaylar,
}: {
  yayin: YayinFarki;
  baslik?: string | undefined;
  onTablo?: ((id: string) => void) | undefined;
  incele: (eylem?:IncelemeEylemi,not?:string) => Promise<void>;
  /** Given by a place where the yönetici may ask the relay to read candidate rows out of a source document's text. */
  adaylar?: { getir: OranGetir; gorunum: readonly TabloGorunumu[] } | undefined;
}) {
  const [bekliyor, setBekliyor] = useState(false);
  const [not,setNot] = useState("");
  const [takip,setTakip] = useState(false);
  async function kaydet(eylem:IncelemeEylemi) {
    setBekliyor(true);
    try { await incele(eylem,not.trim()); } finally { setBekliyor(false); }
  }
  const gazete = y.tablo.startsWith("rg-");
  const belge = y.tablo.startsWith("kanun-") || y.tablo.startsWith("belge-") || y.tablo.startsWith("gib-tarife-");
  const once = (y.kabul ?? "").split("\n").filter(Boolean),
    sonra = (y.pasaj ?? "").split("\n").filter(Boolean);
  return (
    <details className="card">
      <summary>
        {gazete ? "Resmî Gazete · " + y.tablo.slice(3) : (baslik ?? y.ad ?? y.tablo)} ·{" "}
        {y.hata ? "Kaynak okunamadı" : y.acikIs ? "Hesap kuralı incelemede" : belge && !y.kabul ? "İlk kaynak kaydı" : "Yayın incelemesi"}
      </summary>
      <div className="card-b">
        <a href={y.adres} target="_blank" rel="noreferrer">
          Resmî yayını aç
        </a>
        {y.hata ? (
          <p role="status">Fihrist veya kaynak doğrulanamadı. Sonraki kontrolde yeniden denenir.</p>
        ) : (
          <>
            {gazete ? (
              <p className="small">
                Başlığa göre olası kapsam. Yürürlük tarihini, mükerrer sayıları ve değişen hükmü asıl metinde inceleyin.
              </p>
            ) : null}
            {once
              .filter((l) => !sonra.includes(l))
              .map((l) => (
                <p key={l}>
                  <del>{l}</del>
                </p>
              ))}
            {sonra.map((l) => (
              <p key={l}>{once.includes(l) ? l : <ins>{l}</ins>}</p>
            ))}
            {belge ? <p className="small">{y.kabul ? "Yayımlanan PDF değişti. Hangi hükmün ve yürürlük tarihinin hesabı etkilediğini metinde kontrol edin." : "Karşılaştırma için ilk kaynak sürümü. Sonraki kontroller bu sürümdeki değişiklikleri gösterir."}</p> : null}
            {gazete || belge ? (
              <details>
                <summary>İlgili olabilecek hesaplar</summary>
                {y.gruplar?.length ? (
                  HESAP_GRUPLARI.filter((g) => y.gruplar!.includes(g.ad)).map((g) => (
                    <p key={g.ad}>
                      <strong>{g.ad}</strong> ·{" "}
                      {[...g.var, ...HESAP_MODULLERI.filter((m) => m.grup === g.ad)].map((h) => h.ad).concat(g.ad === "Usul ve genel" ? ["Süre hesabı"] : []).join(", ")}
                    </p>
                  ))
                ) : (
                  <p>Başlıktan hesap belirlenemedi. Yayın tüm hesaplar için genel incelemede.</p>
                )}
              </details>
            ) : null}
            {belge && adaylar ? <MetindenAdaylar yayin={y} getir={adaylar.getir} gorunum={adaylar.gorunum} /> : null}
            <div className="btn-row">
              {!gazete && !belge && onTablo ? (
                <button className="btn" type="button" onClick={() => onTablo(y.tablo)}>
                  Tabloyu aç
                </button>
              ) : null}
              {y.acikIs ? <p className="small" role="status">Bekleyen yöntem değişikliği · {y.acikIs.not}</p> :
                <button className="btn" type="button" disabled={bekliyor} onClick={() => void kaydet("incele")}>Yayını inceledim</button>}
              {y.acikIs || takip ? <>
                <label className="field">{y.acikIs ? "Uygulanan kural ve doğrulama kaydı" : "Etkilenen hesap, hüküm ve yürürlük tarihi"}
                  <input className="input" maxLength={500} value={not} onChange={e => setNot(e.target.value)} /></label>
                <button type="button" className="btn" disabled={bekliyor || !not.trim()} onClick={() => void kaydet(y.acikIs ? "coz" : "kural")}>
                  {y.acikIs ? "Çözümü kaydet" : "İncelemeye al"}
                </button>
              </> : <button type="button" className="btn ghost" onClick={() => setTakip(true)}>Hesap yöntemi değişti</button>}
            </div>
            <p className="small muted">
              İnceleme kaydı tutulur. Değişen tutarı resmî tablosunda ayrıca onaylayın. Hesap yöntemi değiştiyse yeni
              kuralı doğrulatın.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
