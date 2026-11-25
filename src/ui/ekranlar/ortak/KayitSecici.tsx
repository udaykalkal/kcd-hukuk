import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { baglantiNolari, dosyaBul, dosyaSatirlari, kapandiMi, muvekkilBul, muvekkilSatirlari, muvekkilinDosyalari, pasifMi, type DosyaTur, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { durumTonu, eslesir, sonrakiBilgi } from "../../../alan/dosya/sorguListe";
import { ofisIzgara } from "../../../oturum/ortak";
import { useSorgu } from "../../kancalar";
import { Kapsul } from "../../ds";
import { ListeKarti, ListeSatiri } from "../../ds";

/** What the lawyer chose: one dosya or one müvekkil, by its kayıt no. */
export interface Secim {
  tur: "dosya" | "muvekkil";
  no: string;
}

export interface Aday extends Secim {
  baslik: string;
  alt: string;
}

const TURLER: readonly DosyaTur[] = ["dava", "icra", "sorusturma", "arabuluculuk"];
const SINIR = 8;

const nokta = (...p: (string | undefined)[]): string => p.map((x) => (x ?? "").trim()).filter(Boolean).join(" · ");

/** The kayıt no of the (first) müvekkil of a dosya row. */
export const dosyaninMuvekkili = (satir: Record<string, string> | undefined): string => baglantiNolari(satir?.muvekkilNo)[0] ?? "";

/** The müvekkil's dosyalar that are not closed. */
function acikDosyalar(okuma: OfisIzgara | null, no: string) {
  return muvekkilinDosyalari(okuma, no).filter((d) => !kapandiMi(d.satir.durum ?? ""));
}

/**
 * The dosyalar and müvekkiller that match what was typed (müvekkil name, other side, court, esas, kayıt no, subject;
 * Turkish letters fold), open ones first, at most eight. Nothing is listed until something is typed.
 */
export function adaylar(okuma: OfisIzgara | null, sorgu: string, ne: { dosya: boolean; muvekkil: boolean }, sinir = SINIR): Aday[] {
  if (!okuma || !sorgu.trim()) return [];
  const bulunan: Aday[] = [];
  if (ne.dosya) {
    const satirlar = TURLER.flatMap((t) => dosyaSatirlari(okuma, t)).filter((s) => eslesir(s, sorgu));
    satirlar.sort((a, b) => Number(kapandiMi(a.durum ?? "")) - Number(kapandiMi(b.durum ?? "")));
    for (const s of satirlar) bulunan.push({ tur: "dosya", no: s.kayit ?? "", baslik: s.muvekkil ? (s.karsi ? `${s.muvekkil} – ${s.karsi}` : s.muvekkil) : (s.konu || s.kayit || ""), alt: nokta(s.merci, s.esas, s.kayit) });
  }
  if (ne.muvekkil) {
    for (const s of muvekkilSatirlari(okuma.muvekkiller, okuma.emekli)) {
      if (pasifMi(s.durum ?? "") || !eslesir(s, sorgu)) continue;
      const adet = acikDosyalar(okuma, s.kayit ?? "").length;
      bulunan.push({ tur: "muvekkil", no: s.kayit ?? "", baslik: s.ad ?? s.kayit ?? "", alt: nokta(s.kayit, adet ? `${adet} açık dosya` : "açık dosya yok") });
    }
  }
  return bulunan.filter((b) => b.no).slice(0, sinir);
}

function DosyaKarti({ okuma, no, bugun }: { okuma: OfisIzgara | null; no: string; bugun: string }) {
  const d = dosyaBul(okuma, no);
  if (!d) return <p className="small muted">{no}</p>;
  const s = d.satir;
  const sonraki = sonrakiBilgi(s.sonraki, bugun);
  return (
    <dl className="kv ks-kart-d">
      <dt>Müvekkil</dt>
      <dd>{s.muvekkil || "—"}</dd>
      <dt>Mahkeme</dt>
      <dd>{nokta(s.merci, s.esas) || "—"}</dd>
      <dt>Durum</dt>
      <dd>{s.durum ? <Kapsul ton={durumTonu(s.durum)}>{s.durum}</Kapsul> : "—"}</dd>
      <dt>Sorumlu</dt>
      <dd>{s.sorumlu || "—"}</dd>
      <dt>Sonraki duruşma</dt>
      <dd>{sonraki.ton === "yok" ? "Yok" : nokta(sonraki.ana, sonraki.alt)}</dd>
    </dl>
  );
}

function MuvekkilKarti({ okuma, no }: { okuma: OfisIzgara | null; no: string }) {
  const m = muvekkilBul(okuma, no);
  const acik = acikDosyalar(okuma, no);
  return (
    <div className="ks-kart-d">
      {m ? <p className="small muted">{nokta(m.tur, m.telefon, m.eposta)}</p> : null}
      {acik.length === 0 ? <p className="small">Açık dosyası yok.</p> : (
        <>
          <p className="small muted">Açık dosyalar</p>
          <ListeKarti etiket="Açık dosyalar">
            {acik.slice(0, 5).map((d) => (
              <ListeSatiri key={d.satir.kayit} ton="deniz" baslik={nokta(d.satir.merci, d.satir.esas) || d.satir.konu || "—"} alt={d.satir.kayit} />
            ))}
          </ListeKarti>
          {acik.length > 5 ? <p className="small muted">ve {acik.length - 5} dosya daha</p> : null}
        </>
      )}
    </div>
  );
}

/**
 * "Neyle ilgili?": one text box that finds the dosya or müvekkil by what the lawyer remembers it by; once chosen, the
 * box gives way to a card with the details and a "Değiştir" button.
 */
export function KayitSecici({ dosya, muvekkil, deger, onSec, bugun, etiket = "Neyle ilgili?" }: { dosya: boolean; muvekkil: boolean; deger: Secim | null; onSec: (s: Secim | null) => void; bugun: string; etiket?: string }) {
  const okuma = useSorgu(ofisIzgara);
  const kimlik = useId();
  const [metin, setMetin] = useState("");
  const [acik, setAcik] = useState(false);
  const [sira, setSira] = useState(0);
  const liste = useMemo(() => adaylar(okuma, metin, { dosya, muvekkil }), [okuma, metin, dosya, muvekkil]);
  const gorunur = acik && liste.length > 0;

  function sec(a: Aday | undefined) {
    if (!a) return;
    onSec({ tur: a.tur, no: a.no });
    setMetin("");
    setAcik(false);
    setSira(0);
  }

  function tus(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAcik(true);
      setSira((i) => Math.min(i + 1, liste.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSira((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && gorunur) {
      // Enter chooses; it must not send the form behind the box
      e.preventDefault();
      sec(liste[sira]);
    } else if (e.key === "Escape" && gorunur) {
      // only the list closes; the window stays
      e.stopPropagation();
      setAcik(false);
    }
  }

  if (deger) {
    return (
      <section className="ks-kart" aria-label={etiket}>
        <div className="ks-kart-ust">
          <span className="ks-kart-t">{deger.tur === "dosya" ? "Dosya" : "Müvekkil"} <span className="num">{deger.no}</span></span>
          <button type="button" className="btn ghost sm" onClick={() => onSec(null)}>Değiştir</button>
        </div>
        {deger.tur === "dosya" ? <DosyaKarti okuma={okuma} no={deger.no} bugun={bugun} /> : <MuvekkilKarti okuma={okuma} no={deger.no} />}
      </section>
    );
  }

  const ad = dosya && muvekkil ? "Dosya veya müvekkil" : dosya ? "Dosya" : "Müvekkil";
  return (
    <div className="ks">
      <label className="small" htmlFor={`${kimlik}-ks`}>{etiket}</label>
      <input
        id={`${kimlik}-ks`}
        className="input"
        role="combobox"
        aria-expanded={gorunur}
        aria-controls={`${kimlik}-liste`}
        aria-autocomplete="list"
        aria-activedescendant={gorunur ? `${kimlik}-o${sira}` : undefined}
        autoComplete="off"
        placeholder={`${ad}: ad, mahkeme, esas veya numara yazın`}
        value={metin}
        onChange={(e) => {
          setMetin(e.target.value);
          setAcik(true);
          setSira(0);
        }}
        onKeyDown={tus}
      />
      {gorunur ? (
        <ul id={`${kimlik}-liste`} role="listbox" aria-label={etiket} className="ks-liste">
          {liste.map((a, i) => (
            <li key={`${a.tur}-${a.no}`} id={`${kimlik}-o${i}`} role="option" aria-selected={i === sira} className={i === sira ? "ks-o on" : "ks-o"} onMouseDown={(e) => e.preventDefault()} onClick={() => sec(a)}>
              <span className="ks-o-t">{a.baslik}</span>
              <span className="ks-o-a small muted">{a.alt}</span>
            </li>
          ))}
        </ul>
      ) : metin.trim() && okuma && liste.length === 0 ? <p className="small muted">Eşleşen kayıt yok.</p> : null}
    </div>
  );
}
