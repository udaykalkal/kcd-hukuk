import { useEffect, useId, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import {
  adimMetni,
  gunYaz,
  hesapMi,
  kuralBul,
  SURE_KURALLARI,
  sureHesapla,
  TATIL_VERISI,
  type Birim,
  type Reddet,
  type SureSonucu,
  type TebligTuru,
} from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import type { KomutGirdi } from "../../../oturum/komutlar";

export const TEBLIG: { id: TebligTuru; ad: string }[] = [
  { id: "fiziki", ad: "Fiziki" },
  { id: "uets", ad: "Uets" },
  { id: "tefhim", ad: "Tefhim (duruşmada)" },
  { id: "muhtar", ad: "Muhtara / kapıya yapıştırma" },
];

const BIRIM: { id: Birim; ad: string }[] = [
  { id: "gun", ad: "gün" },
  { id: "hafta", ad: "hafta" },
  { id: "ay", ad: "ay" },
  { id: "yil", ad: "yıl" },
  { id: "isgunu", ad: "iş günü" },
];

/** What `sureBelirle` takes from a screen (the command id is added by the one way a screen writes). */
export type SureGirdisi = Omit<KomutGirdi<"sureBelirle">, "komutId">;

/**
 * The state of the süre calculator: rule, how it was served, the day, the two switches, and the answer with its
 * arithmetic. One calculator for the dosya page, the Yeni window and the tebligat form. `dis` lets a form that already
 * asks the day and the way take them for the calculation. An answer whose inputs were changed is dropped at once, so the answer and the sentence on screen always belong to the inputs on screen.
 */
export function useSureHesap(simdi: Date, dis?: { baslangic?: string; tebligat?: TebligTuru }) {
  const [kuralId, kuralKoy] = useState("");
  const [tebligatK, tebligatKoy] = useState<TebligTuru>("fiziki");
  const [baslangicK, baslangicKoy] = useState("");
  const [ivedi, ivediKoy] = useState(false);
  const [tutuklu, tutukluKoy] = useState(false);
  const [n, nKoy] = useState("");
  const [birim, birimKoy] = useState<Birim>("gun");
  const [sonuc, setSonuc] = useState<SureSonucu | Reddet | null>(null);
  const gun = bugun(simdi);
  const secilen = kuralBul(kuralId);
  const baslangic = dis?.baslangic ?? baslangicK;
  const tebligat = dis?.tebligat ?? tebligatK;
  const eski = <T,>(koy: (v: T) => void) => (v: T) => {
    koy(v);
    setSonuc(null);
  };

  // a form around the calculator that owns the day or the way of service: changing either drops the answer too
  useEffect(() => setSonuc(null), [dis?.baslangic, dis?.tebligat]);

  function hesapla() {
    const istek = { kuralId, baslangic, tebligat, bugun: gun, ivedi, tutuklu };
    const sayi = Number(n);
    if (secilen?.n === null && Number.isInteger(sayi) && sayi > 0) {
      setSonuc(sureHesapla({ ...istek, n: sayi, birim }, SURE_KURALLARI, TATIL_VERISI));
      return;
    }
    setSonuc(sureHesapla(istek, SURE_KURALLARI, TATIL_VERISI));
  }

  /** The command input for the answer on screen; null until a rule was calculated. */
  function girdi(dosya: string): SureGirdisi | null {
    if (!sonuc || !hesapMi(sonuc) || !secilen) return null;
    const sayi = Number(n);
    return {
      kaynak: "uygulama",
      dosya,
      kuralId,
      baslik: secilen.ad,
      baslangic,
      sonGun: sonuc.kanuni,
      guvenli: sonuc.guvenli,
      tebligat,
      ivedi,
      tutuklu,
      ...(secilen.n === null && Number.isInteger(sayi) && sayi > 0 ? { n: sayi, birim } : {}),
    };
  }

  /** After a save that is followed by another: the rule, the number and the answer go, the day stays. */
  function sifirla() {
    kuralKoy("");
    nKoy("");
    ivediKoy(false);
    tutukluKoy(false);
    setSonuc(null);
  }

  return {
    sifirla,
    kuralId, setKuralId: eski(kuralKoy),
    tebligat, setTebligat: eski(tebligatKoy),
    baslangic, setBaslangic: eski(baslangicKoy),
    ivedi, setIvedi: eski(ivediKoy),
    tutuklu, setTutuklu: eski(tutukluKoy),
    n, setN: eski(nKoy),
    birim, setBirim: eski(birimKoy),
    sonuc, secilen, hesapla, girdi,
  };
}

export type SureHesabi = ReturnType<typeof useSureHesap>;

/** The inputs of the calculator. `tebligGizle`: the form around it already asks the day and the way of service. */
export function SureAlanlari({ h, tebligGizle = false }: { h: SureHesabi; tebligGizle?: boolean }) {
  const k = useId();
  return (
    <div className="pencere-2 dy-sure-form">
      <div className="dy-alan">
        <label htmlFor={`${k}-kural`}>Kural</label>
        <select id={`${k}-kural`} className="select" value={h.kuralId} onChange={(e) => h.setKuralId(e.target.value)}>
          <option value="">Seçin</option>
          {SURE_KURALLARI.map((k) => (
            <option key={k.id} value={k.id}>{k.ad}</option>
          ))}
        </select>
      </div>
      {tebligGizle ? null : (
        <>
          <div className="dy-alan">
            <label htmlFor={`${k}-turu`}>Tebliğ türü</label>
            <select id={`${k}-turu`} className="select" value={h.tebligat} onChange={(e) => h.setTebligat(e.target.value as TebligTuru)}>
              {TEBLIG.map((t) => (
                <option key={t.id} value={t.id}>{t.ad}</option>
              ))}
            </select>
          </div>
          <div className="dy-alan">
            <label htmlFor={`${k}-gun`}>Tebliğ günü</label>
            <input id={`${k}-gun`} className="input" type="date" value={h.baslangic} onChange={(e) => h.setBaslangic(e.target.value)} />
          </div>
        </>
      )}
      {h.secilen?.n === null ? (
        <>
          <div className="dy-alan">
            <label htmlFor={`${k}-n`}>Belgede yazan süre</label>
            <input id={`${k}-n`} className="input" type="number" min={1} value={h.n} onChange={(e) => h.setN(e.target.value)} />
          </div>
          <div className="dy-alan">
            <label htmlFor={`${k}-birim`}>Birim</label>
            <select id={`${k}-birim`} className="select" value={h.birim} onChange={(e) => h.setBirim(e.target.value as Birim)}>
              {BIRIM.map((b) => (
                <option key={b.id} value={b.id}>{b.ad}</option>
              ))}
            </select>
          </div>
        </>
      ) : null}
      <div className="dy-secenekler">
        <label className="dy-onay" htmlFor={`${k}-ivedi`}>
          <input id={`${k}-ivedi`} type="checkbox" checked={h.ivedi} onChange={(e) => h.setIvedi(e.target.checked)} /> Adli tatilde görülen iş
        </label>
        <label className="dy-onay" htmlFor={`${k}-tutuklu`}>
          <input id={`${k}-tutuklu`} type="checkbox" checked={h.tutuklu} onChange={(e) => h.setTutuklu(e.target.checked)} /> Tutuklu
        </label>
      </div>
    </div>
  );
}

/** The last day the calculator found, with every step of the arithmetic (shown before anything is saved). */
export function SureSonucu({ h }: { h: SureHesabi }) {
  const { sonuc, secilen } = h;
  if (!sonuc) return null;
  if (!hesapMi(sonuc)) return <p>{hataMetni(sonuc.kod, sonuc.p ?? {})}</p>;
  return (
    <div>
      <dl className="kv">
        <dt>Güvenli son gün</dt>
        <dd className="num">{gunYaz(sonuc.guvenli)}</dd>
        <dt>Kanuni son gün</dt>
        <dd className="num">{gunYaz(sonuc.kanuni)}</dd>
        <dt>Tebliğ</dt>
        <dd className="num">{gunYaz(sonuc.teblig)}</dd>
        <dt>Kural</dt>
        <dd>{secilen ? secilen.ad : ""}</dd>
        {sonuc.tartismali ? (
          <>
            <dt>Tartışmalı okuma</dt>
            <dd className="num">{gunYaz(sonuc.tartismali.tarih)}</dd>
          </>
        ) : null}
      </dl>
      <ul>
        {sonuc.adimlar.map((adim, i) => (
          <li key={`${adim.kod}-${i}`}>{adimMetni(adim)}</li>
        ))}
      </ul>
      {sonuc.uyarilar.map((u, i) => (
        <p key={`${u.kod}-${i}`}>{hataMetni(u.kod, u.p ?? {})}</p>
      ))}
    </div>
  );
}
