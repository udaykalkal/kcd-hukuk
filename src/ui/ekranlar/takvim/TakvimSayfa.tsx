import { useState } from "react";
import { durusmaGun, durusmaSonra, type ListeDurumu } from "../../../alan/dosya/sorgular";
import { bugun, hafta } from "../../../cekirdek/tarih";
import { bosMetin } from "../../app/bosMetin";
import { Ikon } from "../../app/Ikon";

const TAKVIM_TUR = ["Duruşma", "Süre", "Görev", "Toplantı", "Arabuluculuk"] as const;

export function TakvimSayfa({ simdi, durusmalar, durum }: { simdi: Date; durusmalar: Record<string, string>[]; durum: ListeDurumu }) {
  const [gorunum, setGorunum] = useState<"hafta" | "ay" | "liste">("hafta");
  const [kaydir, setKaydir] = useState(0);
  const [turAcik, setTurAcik] = useState<Record<(typeof TAKVIM_TUR)[number], boolean>>({
    Duruşma: true,
    Süre: true,
    Görev: true,
    Toplantı: true,
    Arabuluculuk: true,
  });
  const odak = new Date(simdi.getTime() + kaydir * 7 * 86_400_000);
  const gunler = hafta(odak);
  const durusmaGor = turAcik.Duruşma ? durusmalar : [];
  return (
    <div className="page tk">
      <div className="tk-head">
        <div className="seg" role="group" aria-label="Görünüm">
          {([["hafta", "Hafta"], ["ay", "Ay"], ["liste", "Liste"]] as const).map(([id, ad]) => (
            <button key={id} type="button" aria-pressed={gorunum === id} onClick={() => setGorunum(id)}>{ad}</button>
          ))}
        </div>
        <div className="tk-nav">
          <button type="button" className="btn" onClick={() => setKaydir((n) => n - 1)} aria-label="Önceki hafta">Önceki</button>
          <button type="button" className="btn" disabled={kaydir === 0} title={kaydir === 0 ? "Bu hafta açık." : "Bugünün haftasına dön"} onClick={() => setKaydir(0)}>Bugün</button>
          <button type="button" className="btn" onClick={() => setKaydir((n) => n + 1)} aria-label="Sonraki hafta">Sonraki</button>
          <span className="tk-range num">{gunler[0]?.sayi} – {gunler[6]?.sayi}</span>
        </div>
        <span className="grow" />
        <button type="button" className="chip lg" disabled>{durusmalar.length ? "Duruşma listesinden" : bosMetin(durum, "Takvim bağlı değil")}</button>
        <button type="button" className="btn primary" disabled title="Yazma kapalı. Kayıt no tablodan gelir, bu ekran numara vermez."><Ikon ad="plus" />Yeni kayıt</button>
      </div>
      <div className="tk-kinds">
        {TAKVIM_TUR.map((ad) => (
          <button key={ad} type="button" className="chip lg toggle" aria-pressed={turAcik[ad]} onClick={() => setTurAcik((s) => ({ ...s, [ad]: !s[ad] }))}><span className="dot" />{ad}</button>
        ))}
      </div>
      {gorunum === "hafta" ? (
        <div className="week-box">
          <div className="week">
            {gunler.map((g) => (
              <div key={g.iso}>
                <div className={g.bugunMu ? "wk-h today" : g.haftaSonu ? "wk-h weekend" : "wk-h"}>
                  <span>{g.kisa}</span>
                  <span className="dnum num">{g.sayi}</span>
                </div>
                <div className={g.bugunMu ? "day today" : g.haftaSonu ? "day weekend" : "day"}>
                  {durusmaGun(durusmaGor, g.iso).map((d) => (
                    <a key={d.kayit || `${d.saat}-${d.esas}`} className="ev" href={d.dosya ? `#dosyalar?k=${encodeURIComponent(d.dosya)}` : "#takvim"} title={d.mahkeme}>
                      <b>{d.saat || "Duruşma"}</b>
                      <span>{d.mahkeme}</span>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        gorunum === "liste" ? (
          <ul className="rows">
            {durusmaSonra(durusmaGor, bugun(simdi)).map((d) => (
              <li key={d.kayit || `${d.tarih}-${d.saat}`} className="row">
                <span className="when num">{d.tarih} {d.saat}</span>
                <span className="main">
                  {d.dosya ? <a className="t" href={`#dosyalar?k=${encodeURIComponent(d.dosya)}`}>{d.mahkeme || d.dosya}</a> : <span className="t">{d.mahkeme}</span>}
                  <span className="s num">{d.esas} · {d.dosya}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <h3>Ay görünümü henüz yok</h3>
            <p>Hafta ve liste aynı duruşma listesini kullanır. Önceki ve sonraki hafta açıktır.</p>
          </div>
        )
      )}
    </div>
  );
}
