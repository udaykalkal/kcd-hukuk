import { useState, type ReactNode } from "react";
import { DegisimDD } from "./DegisimDD";
import { klasorAdresi } from "./DriveListesi";

export interface BilgiAlani {
  etiket: string;
  deger: string;
  /** The field's name in the sheet row when a change by someone else can be marked on it. */
  alan?: string;
  sinif?: string;
  /** Long free text: clamped to four lines with "devamı". */
  uzun?: boolean;
  baglanti?: boolean;
}

const KISALT_HARF = 180;

function UzunMetin({ metin }: { metin: string }) {
  const [acik, setAcik] = useState(false);
  const uzun = metin.length > KISALT_HARF || metin.split("\n").length > 4;
  return (
    <span className="dy-uzun">
      <span className={acik || !uzun ? "dy-uzun-m" : "dy-uzun-m dy-kisa"}>{metin}</span>
      {uzun ? (
        <button type="button" className="dy-devam" aria-expanded={acik} onClick={() => setAcik((v) => !v)}>{acik ? "daha az" : "devamı"}</button>
      ) : null}
    </span>
  );
}

function icerik(a: BilgiAlani): ReactNode {
  if (a.baglanti) return <a href={klasorAdresi(a.deger)} target="_blank" rel="noopener">Drive klasörü ↗</a>;
  if (a.uzun) return <UzunMetin metin={a.deger} />;
  return a.deger;
}

/** The "Bilgiler" panel: only the fields that hold a value; a switch shows the empty ones too. */
export function DosyaBilgiler({ no, bolumler }: { no: string; bolumler: readonly { baslik: string; alanlar: readonly BilgiAlani[] }[] }) {
  const [hepsi, setHepsi] = useState(false);
  const bos = bolumler.flatMap((b) => b.alanlar).filter((a) => a.deger.trim() === "").length;
  return (
    <div className="panel-b insp-b">
      {bolumler.map((b) => {
        const gorunen = b.alanlar.filter((a) => hepsi || a.deger.trim() !== "");
        if (gorunen.length === 0) return null;
        return (
          <section key={b.baslik} className="insp-sec">
            <h3 className="insp-t">{b.baslik}</h3>
            <dl className="kv">
              {gorunen.map((a) => (
                <BilgiSatir key={a.etiket} no={no} a={a} />
              ))}
            </dl>
          </section>
        );
      })}
      {bos > 0 ? (
        <button type="button" className="btn ghost sm dy-hepsi" aria-pressed={hepsi} onClick={() => setHepsi((v) => !v)}>
          {hepsi ? "Boş alanları gizle" : "Tüm alanları göster"}
        </button>
      ) : null}
    </div>
  );
}

function BilgiSatir({ no, a }: { no: string; a: BilgiAlani }) {
  const dolu = a.deger.trim() !== "";
  return (
    <>
      <dt>{a.etiket}</dt>
      {a.alan ? (
        <DegisimDD no={no} alan={a.alan} {...(a.sinif ? { sinif: a.sinif } : {})}>{dolu ? icerik(a) : <span className="muted">—</span>}</DegisimDD>
      ) : (
        <dd {...(a.sinif ? { className: a.sinif } : {})}>{dolu ? icerik(a) : <span className="muted">—</span>}</dd>
      )}
    </>
  );
}
