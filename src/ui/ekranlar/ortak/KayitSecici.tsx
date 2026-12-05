import { enterMi } from "../../ds/klavye";
import { KisiEtiketi } from "../../app/KisiAvatar";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { ara } from "../../../alan/ara/sorgular";
import { baglantiNolari, dosyaBul, kapandiMi, muvekkilBul, muvekkilinDosyalari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { durumTonu, sonrakiBilgi } from "../../../alan/dosya/sorguListe";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf } from "../../../alan/yazim/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { liraMetni } from "../../../cekirdek/para";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useOturum, useSorgu } from "../../kancalar";
import { BasHarfler, Kapsul, Kutucuk, tintOf } from "../../ds";
import { DOSYA_KUTU } from "../../ikonHaritasi";
import { ListeKarti, ListeSatiri } from "../../ds";

/** What the lawyer chose: one dosya or one müvekkil, by its kayıt no. */
export interface Secim {
  tur: "dosya" | "muvekkil";
  no: string;
}

export interface Aday extends Secim {
  baslik: string;
  alt: string;
  /** A dosya carries the tile of its kind; a müvekkil shows the initials of its name (secici.png). */
  tur2?: keyof typeof DOSYA_KUTU;
}

const nokta = (...p: (string | undefined)[]): string => p.map((x) => (x ?? "").trim()).filter(Boolean).join(" · ");

/** The kayıt no of the (first) müvekkil of a dosya row. */
export const dosyaninMuvekkili = (satir: Record<string, string> | undefined): string => baglantiNolari(satir?.muvekkilNo)[0] ?? "";

/** The müvekkil's dosyalar that are not closed. */
function acikDosyalar(okuma: OfisIzgara | null, no: string) {
  return muvekkilinDosyalari(okuma, no).filter((d) => !kapandiMi(d.satir.durum ?? ""));
}

/**
 * The dosyalar and müvekkiller the ⌘K search finds for what was typed (the same ranking: kayıt no, esas, names, court,
 * subject; Turkish letters fold), limited to what the form takes. Nothing is listed until something is typed.
 */
export function adaylar(okuma: OfisIzgara | null, sorgu: string, ne: { dosya: boolean; muvekkil: boolean }, bugun: string): Aday[] {
  if (!okuma || !sorgu.trim()) return [];
  const sonuclar = ara({ izgara: okuma, belgeler: [], bugun }, sorgu)
    .filter((g) => (g.ad === "Dosyalar" && ne.dosya) || (g.ad === "Müvekkiller" && ne.muvekkil))
    .flatMap((g) => g.sonuclar);
  return sonuclar.map((r): Aday => {
    if (r.tur === "dosya") {
      const kind = dosyaBul(okuma, r.sag)?.tur;
      return { tur: "dosya", no: r.sag, baslik: r.baslik, alt: nokta(r.alt, r.sag), ...(kind && kind in DOSYA_KUTU ? { tur2: kind as keyof typeof DOSYA_KUTU } : {}) };
    }
    const adet = acikDosyalar(okuma, r.sag).length;
    return { tur: "muvekkil", no: r.sag, baslik: r.baslik, alt: nokta(r.sag, adet ? `${adet} açık dosya` : "açık dosya yok") };
  }).filter((a) => a.no);
}

function DosyaKarti({ okuma, no, bugun }: { okuma: OfisIzgara | null; no: string; bugun: string }) {
  const d = dosyaBul(okuma, no);
  if (!d) return <p className="small muted">{no}</p>;
  const s = d.satir;
  const sonraki = sonrakiBilgi(s.sonraki, bugun);
  return (
    <dl className="kv ks-kart-d">
      <dt>Müvekkil</dt>
      <dd>{gorunenTaraf(s.muvekkil ?? "") || "—"}</dd>
      <dt>Mahkeme</dt>
      <dd>{nokta(gorunenMahkeme(s.merci ?? ""), gorunenEsas(s.esas ?? "")) || "—"}</dd>
      <dt>Durum</dt>
      <dd>{s.durum ? <Kapsul ton={durumTonu(s.durum)}>{s.durum}</Kapsul> : "—"}</dd>
      <dt>Sorumlu</dt>
      <dd>{s.sorumlu ? <KisiEtiketi kisi={s.sorumlu} boyut="xs" /> : "—"}</dd>
      <dt>Sonraki duruşma</dt>
      <dd>{sonraki.ton === "yok" ? "Yok" : nokta(sonraki.ana, sonraki.alt)}</dd>
    </dl>
  );
}

function MuvekkilKarti({ okuma, no, bugun }: { okuma: OfisIzgara | null; no: string; bugun: string }) {
  const o = useOturum();
  const m = muvekkilBul(okuma, no);
  const acik = acikDosyalar(okuma, no);
  const mali = useMemo(() => (o.magaza ? muvekkilMalisi(o.magaza, no, bugun) : null), [o.magaza, no, bugun]);
  const bakiye = mali?.masraf?.bakiye ?? 0;
  return (
    <div className="ks-kart-d">
      {m ? <p className="small muted">{nokta(m.tur, m.telefon, m.eposta)}</p> : null}
      {mali && (mali.bekleyen > 0 || bakiye !== 0) ? (
        <dl className="kv">
          {mali.bekleyen > 0 ? <><dt>Bekleyen taksit</dt><dd className="num ks-borc">{liraMetni(mali.bekleyen)} TL</dd></> : null}
          {bakiye !== 0 ? <><dt>Masraf bakiyesi</dt><dd className={bakiye < 0 ? "num ks-borc" : "num"}>{liraMetni(bakiye)} TL</dd></> : null}
        </dl>
      ) : null}
      {acik.length === 0 ? <p className="small">Açık dosyası yok.</p> : (
        <>
          <p className="small muted">Açık dosyalar</p>
          <ListeKarti etiket="Açık dosyalar">
            {acik.slice(0, 5).map((d) => (
              <ListeSatiri key={d.satir.kayit} ton="deniz" baslik={nokta(gorunenMahkeme(d.satir.merci ?? ""), gorunenEsas(d.satir.esas ?? "")) || d.satir.konu || "—"} alt={d.satir.kayit} />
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
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const kimlik = useId();
  const [metin, setMetin] = useState("");
  const [acik, setAcik] = useState(false);
  const [sira, setSira] = useState(0);
  const liste = useMemo(() => adaylar(okuma, metin, { dosya, muvekkil }, bugun), [okuma, metin, dosya, muvekkil, bugun]);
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
    } else if (enterMi(e) && gorunur) {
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
        {deger.tur === "dosya" ? <DosyaKarti okuma={okuma} no={deger.no} bugun={bugun} /> : <MuvekkilKarti okuma={okuma} no={deger.no} bugun={bugun} />}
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
              {a.tur === "dosya" ? <Kutucuk ikon={DOSYA_KUTU[a.tur2 ?? "dava"].ikon} ton={DOSYA_KUTU[a.tur2 ?? "dava"].ton} /> : <BasHarfler ad={a.baslik} ton={tintOf(a.no)} />}
              <span className="ks-o-metin"><span className="ks-o-t">{a.baslik}</span><span className="ks-o-a small muted">{a.alt}</span></span>
            </li>
          ))}
        </ul>
      ) : metin.trim() && okuma && liste.length === 0 ? <p className="small muted">Eşleşen kayıt yok.</p> : null}
    </div>
  );
}
