import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { IctihatPlug, KaynakDurumu } from "../../../servis/ictihat";

const gb = (mb: number): string => (mb >= 1000 ? `${(mb / 1000).toFixed(1).replace(".", ",")} GB` : `${mb} MB`);

/** Which sources the office's case-law search holds: download and remove. Opened from Ayarlar › Asistan ve İçtihat, never from the İçtihat page. */
export function KaynakYonetimi({ plug, kaynaklar, yenile, ofis = false }: { plug: IctihatPlug; kaynaklar: KaynakDurumu[]; yenile: () => void; ofis?: boolean }) {
  const [not, setNot] = useState("");
  const islem = async (is: () => ReturnType<IctihatPlug["indir"]>) => {
    const r = await is();
    setNot(r.ok ? "" : hataMetni(r.kod, r.p ?? {}));
    yenile();
  };
  return (
    <section aria-label="Kaynaklar" className="ic-kaynaklar">
      <p className="small muted">{ofis ? "Kararlar ofisin arama makinesinde durur. Hangi kaynakların yükleneceğini yönetici seçer." : "Hangi kararların bu cihazda aranabileceğini siz seçersiniz. Her kaynak ayrı iner; diskte, indirilen boyutun birkaç katı yer tutar."}</p>
      {kaynaklar.map((k) => {
        const calisiyor = k.is.durum === "iniyor" || k.is.durum === "indeksleniyor";
        return (
          <div key={k.kaynak} className="ic-kaynak" role="group" aria-label={k.ad}>
            <strong>{k.ad}</strong>
            <span className="small muted">{k.karar.toLocaleString("tr-TR")} karar · {k.yil}</span>
            {k.hazir ? (
              <span className="small">Hazır · {(k.indirilen_karar ?? 0).toLocaleString("tr-TR")} karar</span>
            ) : calisiyor ? (
              <span className="small" role="status">{k.is.durum === "iniyor" ? "İniyor" : "Dizine alınıyor"} · dosya {k.is.dosya ?? 0}/{k.is.toplam ?? "?"}</span>
            ) : k.is.durum === "hata" ? (
              <span className="small" role="alert">Olmadı: {k.is.hata}</span>
            ) : (
              <span className="small muted">İndirilmedi</span>
            )}
            <span className="small muted">{k.hazir ? (k.disk_mb ? `diskte ${gb(k.disk_mb)}` : "") : `indirme ${gb(k.indirme_mb)}`}</span>
            <span className="ic-kaynak-d">
              {k.hazir ? (
                <button type="button" className="btn ghost sm" onClick={() => void islem(() => plug.kaldir(k.kaynak))}>Kaldır</button>
              ) : !calisiyor ? (
                <button type="button" className="btn sm" onClick={() => void islem(() => plug.indir(k.kaynak))}>{k.is.durum === "hata" ? "Yeniden dene" : "İndir"}</button>
              ) : null}
            </span>
          </div>
        );
      })}
      {not ? <p className="small" role="alert">{not}</p> : null}
    </section>
  );
}
