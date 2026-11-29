import { useState } from "react";
import type { YayinFarki } from "../../../servis/resmiOran";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { HESAP_GRUPLARI } from "./katalog";

export function YayinIncelemesi({
  yayin: y,
  baslik,
  onTablo,
  incele,
}: {
  yayin: YayinFarki;
  baslik?: string | undefined;
  onTablo?: ((id: string) => void) | undefined;
  incele: () => Promise<void>;
}) {
  const [bekliyor, setBekliyor] = useState(false);
  const gazete = y.tablo.startsWith("rg-");
  const once = (y.kabul ?? "").split("\n").filter(Boolean),
    sonra = (y.pasaj ?? "").split("\n").filter(Boolean);
  return (
    <details className="card">
      <summary>
        {gazete ? "Resmî Gazete · " + y.tablo.slice(3) : (baslik ?? y.tablo)} ·{" "}
        {y.hata ? "Kaynak okunamadı" : "Yayın incelemesi"}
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
            {gazete ? (
              <details>
                <summary>İlgili olabilecek hesaplar</summary>
                {y.gruplar?.length ? (
                  HESAP_GRUPLARI.filter((g) => y.gruplar!.includes(g.ad)).map((g) => (
                    <p key={g.ad}>
                      <strong>{g.ad}</strong> ·{" "}
                      {[...g.var, ...HESAP_MODULLERI.filter((m) => m.grup === g.ad)].map((h) => h.ad).join(", ")}
                    </p>
                  ))
                ) : (
                  <p>Başlıktan hesap belirlenemedi. Yayın tüm hesaplar için genel incelemede.</p>
                )}
              </details>
            ) : null}
            <div className="btn-row">
              {!gazete && onTablo ? (
                <button className="btn" type="button" onClick={() => onTablo(y.tablo)}>
                  Tabloyu aç
                </button>
              ) : null}
              <button
                className="btn"
                type="button"
                disabled={bekliyor}
                onClick={async () => {
                  setBekliyor(true);
                  try {
                    await incele();
                  } finally {
                    setBekliyor(false);
                  }
                }}
              >
                Yayını inceledim
              </button>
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
