import { useState } from "react";
import type { MaliSatir } from "../../../alan/mali/tip";
import { Dugme, Kutucuk, Pencere } from "../../ds";
import { gunMetni, paraMetni } from "./maliDurum";
import type { OzetUyarilari } from "./MaliOzetUst";

/** The most records the window lists (the newest first); the link lines under it reach the rest. */
const EN_FAZLA = 100;

/**
 * Mali › Özet, option A (2.22): the records not tied to a file are ONE line above the chart,
 * "N kayıt dosyaya bağlanmamış · Gözden geçir ›". It opens a window with the records (each with "Dosyaya bağla") and the link
 * lines of the notices. With no such record nothing is drawn.
 */
export function BagsizSerit({ kayitlar, uyarilar, onBagla }: { kayitlar: readonly MaliSatir[]; uyarilar: OzetUyarilari; onBagla: (tur: "tahsilat" | "masraf") => void }) {
  const [acik, setAcik] = useState(false);
  if (kayitlar.length === 0) return null;
  const uyariVar = uyarilar.gelirEs + uyarilar.masrafEs + uyarilar.tarihsiz + uyarilar.makbuz + uyarilar.sayilmayan > 0;
  const kapat = () => setAcik(false);
  const ac = (baslik: Parameters<OzetUyarilari["ac"]>[0], secim: Parameters<OzetUyarilari["ac"]>[1]) => () => { kapat(); uyarilar.ac(baslik, secim)(); };
  return (
    <>
      <button type="button" className="mali-b-serit" aria-label={`${kayitlar.length.toLocaleString("tr-TR")} kayıt dosyaya bağlanmamış · Gözden geçir ›`} onClick={() => setAcik(true)}>
        <span className="mali-b-serit-metin">{kayitlar.length.toLocaleString("tr-TR")} kayıt dosyaya bağlanmamış</span>
        <span className="mali-b-serit-ac">Gözden geçir ›</span>
      </button>
      {acik ? (
        <Pencere baslik="Dosyaya bağlanmamış kayıtlar" altBaslik={`${kayitlar.length.toLocaleString("tr-TR")} kayıt`} boyut="M" onKapat={kapat}>
          <div className="mali-b-pencere">
          <ul className="mali-b-liste">
            {kayitlar.slice(0, EN_FAZLA).map((s) => (
              <li key={s.id} className="mali-b-satir mali-b-es">
                <Kutucuk ikon={s.tur === "Masraf" ? "masraf" : "coins"} ton={s.tur === "Masraf" ? "orange" : "green"} />
                <span className="mali-b-metin">
                  <span className="mali-b-baslik">{s.aciklama || (s.tur === "Masraf" ? "Masraf" : "Tahsilat")}</span>
                  <span className="mali-b-meta num">{[gunMetni(s.tarih, s.ay), paraMetni({ [s.kod]: s.tutar })].filter(Boolean).join(" · ")}</span>
                </span>
                <Dugme tur="acik" kucuk onClick={() => onBagla(s.tur === "Masraf" ? "masraf" : "tahsilat")}>Dosyaya bağla</Dugme>
              </li>
            ))}
          </ul>
          {kayitlar.length > EN_FAZLA ? <p className="small muted">En yeni {EN_FAZLA} kayıt gösteriliyor; ötekilere aşağıdaki bağlantılardan ulaşılır.</p> : null}
          {uyariVar ? (
            <ul className="mali-b-uyari" aria-label="Dikkat">
              {uyarilar.gelirEs > 0 ? <li><a className="btn link" href={uyarilar.gelirAdres}>Gelirde {uyarilar.gelirEs} eşleşmemiş · tüm yıllar</a></li> : null}
              {uyarilar.masrafEs > 0 ? <li><a className="btn link" href={uyarilar.masrafAdres}>Masrafta {uyarilar.masrafEs} eşleşmemiş · tüm yıllar</a></li> : null}
              {uyarilar.tarihsiz > 0 ? <li><button type="button" className="btn link" title="Yalnız “Tümü” döneminde sayılırlar." onClick={ac("Tarihi okunamayan kayıtlar", { hedef: "tarihsiz" })}>{uyarilar.tarihsiz} kayıtta tarih okunamadı</button></li> : null}
              {uyarilar.makbuz > 0 ? <li><button type="button" className="btn link" onClick={ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })}>Makbuz takibi · {uyarilar.makbuz} tahsilat</button></li> : null}
              {uyarilar.sayilmayan > 0 ? <li><button type="button" className="btn link" title="Silinmiş, iptal ya da iade edilmiş kayıtlar hiçbir rakamda sayılmaz." onClick={ac("Sayılmayan kayıtlar", { hedef: "sayilmayan" })}>{uyarilar.sayilmayan} kayıt sayılmıyor</button></li> : null}
            </ul>
          ) : null}
          </div>
        </Pencere>
      ) : null}
    </>
  );
}
