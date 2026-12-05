import { odagiSinirla } from "../ds/pencereOdagi";
import { Fragment, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ara, eslesenKomutlar, sonuclariCoz, type AraBelge, type AraSonuc } from "../../alan/ara/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { ofisFotografi } from "../../oturum/ortak";
import { izgaraGorunumu } from "../kancalar/izgaraGorunumu";
import { belgeGorunumu, taslakSatirlari } from "../../oturum/belgeVeri";
import { kayitsizMi, taslaklariDinle, taslaklarOku } from "../ekranlar/belge/taslakDurum";
import { useOturum, useSorgu } from "../kancalar";
import { araSonOku, araSonYaz } from "./araSon";
import { Ikon, type IkonAd } from "./Ikon";
import { BasHarfler, Kutucuk, Rozet, tintOf, type TintAilesi } from "../ds";

export interface AraKomut {
  id: string;
  ad: string;
  ikon: IkonAd;
  calistir: () => void;
}

interface Satir {
  id: string;
  grup: string;
  sonuc?: AraSonuc;
  komut?: AraKomut;
}


/**
 * ⌘K: one box over the records (dosya, müvekkil, hearings of the next 30 days and the last 7, documents) and the commands.
 * Keys are caught on the document, so they work wherever the focus is; the caret is put in the box when it opens.
 */
export function AraPenceresi({ simdi, komutlar, onKapat }: { simdi: Date; komutlar: readonly AraKomut[]; onKapat: () => void }) {
  const [sorgu, setSorgu] = useState("");
  const [aktif, setAktif] = useState(0);
  const girisRef = useRef<HTMLInputElement>(null);
  const listeRef = useRef<HTMLDivElement>(null);
  const kimlik = useId();
  const o = useOturum();
  const izgara = izgaraGorunumu(useSorgu(ofisFotografi));
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const bellek = useMemo(() => taslaklar.filter(kayitsizMi).map((t) => ({ id: t.id, ad: t.ad, dosyaNo: t.dosyaNo, tur: t.sablon })), [taslaklar]);
  const belgeler: readonly AraBelge[] = useMemo(() => (o.magaza && o.profil ? belgeGorunumu(o.magaza, bellek, o.profil.kisa)?.satirlar : null) ?? taslakSatirlari(bellek, o.profil?.kisa ?? "oturum"), [o.magaza, o.profil, bellek]);
  const iso = bugun(simdi);
  const girdi = useMemo(() => ({ izgara, belgeler, bugun: iso }), [izgara, belgeler, iso]);
  const [son] = useState(araSonOku);

  const satirlar = useMemo<Satir[]>(() => {
    const cikti: Satir[] = [];
    const q = sorgu.trim();
    if (q) for (const g of ara(girdi, q)) for (const s of g.sonuclar) cikti.push({ id: s.id, grup: g.ad, sonuc: s });
    else for (const s of sonuclariCoz(girdi, son)) cikti.push({ id: s.id, grup: "Son açılanlar", sonuc: s });
    for (const k of eslesenKomutlar(komutlar, q)) cikti.push({ id: `komut:${k.id}`, grup: "Komutlar", komut: k });
    return cikti;
  }, [girdi, sorgu, son, komutlar]);
  const sonucVar = satirlar.some((s) => s.sonuc);

  // the caret lands in the box as soon as the window opens, also inside a host frame that is slow to give focus
  useEffect(() => {
    const odakla = () => girisRef.current?.focus();
    odakla();
    const a = requestAnimationFrame(odakla);
    const b = setTimeout(odakla, 60);
    return () => {
      cancelAnimationFrame(a);
      clearTimeout(b);
    };
  }, []);

  useEffect(() => setAktif(0), [sorgu]);
  useEffect(() => {
    listeRef.current?.querySelector(`[id="${kimlik}-${aktif}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [aktif, kimlik]);

  function ac(s: Satir | undefined) {
    if (!s) return;
    onKapat();
    if (s.komut) {
      s.komut.calistir();
      return;
    }
    if (s.sonuc) {
      araSonYaz(s.sonuc.id);
      location.hash = s.sonuc.adres;
    }
  }

  // Escape, the arrows and Enter work wherever the focus is; a key typed with the focus elsewhere goes into the box
  const son_ = useRef({ satirlar, aktif });
  son_.current = { satirlar, aktif };
  const acRef = useRef(ac);
  acRef.current = ac;
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      const { satirlar: l, aktif: a } = son_.current;
      const dur = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === "Escape") {
        dur();
        onKapat();
      } else if (e.key === "ArrowDown") {
        dur();
        setAktif(l.length ? (a + 1) % l.length : 0);
      } else if (e.key === "ArrowUp") {
        dur();
        setAktif(l.length ? (a - 1 + l.length) % l.length : 0);
      } else if (e.key === "Enter") {
        dur();
        acRef.current(l[a]);
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.target !== girisRef.current) {
        dur();
        setSorgu((s) => s + e.key);
        girisRef.current?.focus();
      }
    };
    document.addEventListener("keydown", tus, true);
    return () => document.removeEventListener("keydown", tus, true);
  }, [onKapat]);

  let onceki = "";
  return (
    <div className="scrim ara-scrim" onClick={onKapat}>
      <div className="cmd ara-cmd" role="dialog" aria-modal="true" onKeyDown={e => odagiSinirla(e.nativeEvent, e.currentTarget)} aria-label="Ara veya komut" onClick={(e) => e.stopPropagation()}>
        <div className="ara-giris">
          <Ikon ad="search" />
          <input
            ref={girisRef}
            autoFocus
            role="combobox"
            aria-label="Dosya, müvekkil, duruşma, belge veya komut ara"
            aria-expanded="true"
            aria-controls={`${kimlik}-liste`}
            aria-autocomplete="list"
            aria-activedescendant={satirlar.length ? `${kimlik}-${aktif}` : undefined}
            placeholder="Dosya, müvekkil veya komut ara"
            autoComplete="off"
            spellCheck={false}
            value={sorgu}
            onChange={(e) => setSorgu(e.target.value)}
          />
          <kbd className="ara-esc" aria-hidden="true">esc</kbd>
        </div>
        <div className="ara-liste" id={`${kimlik}-liste`} role="listbox" aria-label="Sonuçlar" ref={listeRef}>
          {sorgu.trim() && !sonucVar ? <div className="ara-yok" role="status">“{sorgu.trim()}” için kayıt bulunamadı.</div> : null}
          {satirlar.map((s, i) => {
            const yeniGrup = s.grup !== onceki;
            onceki = s.grup;
            return (
              <Fragment key={s.id}>
                {yeniGrup ? <div className="ara-grup" role="presentation">{s.grup}</div> : null}
                <div id={`${kimlik}-${i}`} className="ara-satir" role="option" aria-selected={i === aktif} onMouseMove={() => i !== aktif && setAktif(i)} onClick={() => ac(s)}>
                  {s.sonuc ? <SonucGorunumu s={s.sonuc} /> : s.komut ? (
                    <>
                      <Kutucuk ikon={s.komut.ikon} ton="grey" />
                      <span className="ara-orta"><span className="ara-baslik">{s.komut.ad}</span></span>
                    </>
                  ) : null}
                </div>
              </Fragment>
            );
          })}
        </div>
        <div className="ara-alt-cubuk" aria-hidden="true">
          <span><kbd>↑↓</kbd>gez</span>
          <span><kbd>↵</kbd>aç</span>
          <span><kbd>esc</kbd>kapat</span>
        </div>
      </div>
    </div>
  );
}

const TUR_IKONU: Record<string, { ikon: IkonAd; ton: TintAilesi }> = {
  Dava: { ikon: "scale", ton: "blue" },
  İcra: { ikon: "icra", ton: "orange" },
  Soruşturma: { ikon: "sorusturma", ton: "green" },
  Arabuluculuk: { ikon: "arabuluculuk", ton: "pink" },
  Duruşma: { ikon: "durusma", ton: "teal" },
  Belge: { ikon: "file", ton: "purple" },
};

/** One result in the agreed look (`ara.png`): a tinted tile (the kind's icon, or the client's initials in the client's own tint), title and one grey line, the number, and the kind as a soft pill. */
function SonucGorunumu({ s }: { s: AraSonuc }) {
  const k = TUR_IKONU[s.chip];
  return (
    <>
      {s.tur === "muvekkil" ? <BasHarfler ad={s.baslik} ton={tintOf(s.id)} /> : <Kutucuk ikon={k?.ikon ?? "file"} ton={k?.ton ?? "grey"} />}
      <span className="ara-orta">
        <span className="ara-baslik">{s.baslik}</span>
        {s.alt ? <span className="ara-alt">{s.alt}</span> : null}
      </span>
      {s.sag ? <span className="ara-sag">{s.sag}</span> : null}
      <Rozet ton={k?.ton ?? "teal"}>{s.chip}</Rozet>
    </>
  );
}
