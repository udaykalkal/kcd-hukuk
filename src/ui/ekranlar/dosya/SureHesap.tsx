import { useEffect, useId, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import {
  adimMetni,
  etkinTeblig,
  gunEtiketi,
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
import { Anahtar, FormAlani, FormIzgara, TarihAlani } from "../../ds";
import type { KomutGirdi } from "../../../oturum/komutlar";
import { useTebligTuru } from "../ortak/useTebligTuru";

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
 * asks the day and the way take them for the calculation (a period that starts with another event keeps its own day). An answer whose inputs were changed is dropped at once, so the answer and the sentence on screen always belong to the inputs on screen.
 */
export function useSureHesap(simdi: Date, dis?: { baslangic?: string; tebligat?: TebligTuru; ilkBaslangic?: string }) {
  const [kuralId, kuralKoy] = useState("");
  const [baslangicK, baslangicKoy] = useState(dis?.ilkBaslangic ?? "");
  const [ivedi, ivediKoy] = useState(false);
  const [tutuklu, tutukluKoy] = useState(false);
  const [n, nKoy] = useState("");
  const [birim, birimKoy] = useState<Birim>("gun");
  const [sonuc, setSonuc] = useState<SureSonucu | Reddet | null>(null);
  const gun = bugun(simdi);
  const secilen = kuralBul(kuralId);
  const kendi = useTebligTuru(secilen);
  const baslangic = secilen?.baslar === "baska" ? baslangicK : (dis?.baslangic ?? baslangicK);
  const tebligat = etkinTeblig(secilen, dis?.tebligat ?? kendi.tur);
  const eski = <T,>(koy: (v: T) => void) => (v: T) => {
    koy(v);
    setSonuc(null);
  };

  // a form around the calculator that owns the day or the way of service: changing either drops the answer too
  useEffect(() => setSonuc(null), [dis?.baslangic, dis?.tebligat]);

  // 2.15: for a period that starts with service the way of service is the lawyer's to pick; no last day before that
  const tebligEksik = kendi.eksik && !dis?.tebligat;

  function hesapla() {
    if (tebligEksik) {
      setSonuc(null);
      return;
    }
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
    tebligat, tebligSecim: kendi.secim, tebligEksik, setTebligat: eski(kendi.sec),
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
export function SureAlanlari({ h, tebligGizle = false, gunNotu }: { h: SureHesabi; tebligGizle?: boolean; /** Shown under the day field when a date from an answer was not prefilled (2.35 Y6). */ gunNotu?: string }) {
  const k = useId();
  const baska = h.secilen?.baslar === "baska";
  return (
    <FormIzgara etiket="Süre hesabı" sinif="dy-sure-form">
      <FormAlani etiket="Kural" htmlFor={`${k}-kural`}>
        <select id={`${k}-kural`} className="select" value={h.kuralId} onChange={(e) => h.setKuralId(e.target.value)}>
          <option value="">Seçin</option>
          {SURE_KURALLARI.map((k) => (
            <option key={k.id} value={k.id}>{k.ad}</option>
          ))}
        </select>
      </FormAlani>
      {tebligGizle || baska ? null : (
        <FormAlani etiket="Tebliğ türü" htmlFor={`${k}-turu`}>
          <select id={`${k}-turu`} className="select" value={h.tebligSecim} onChange={(e) => e.target.value && h.setTebligat(e.target.value as TebligTuru)}>
            {h.tebligSecim === "" ? <option value="">Seçin</option> : null}
            {TEBLIG.map((t) => (
              <option key={t.id} value={t.id}>{t.ad}</option>
            ))}
          </select>
        </FormAlani>
      )}
      {tebligGizle && !baska ? null : (
        <FormAlani etiket={gunEtiketi(h.secilen, h.tebligat)} htmlFor={`${k}-gun`}>
          <TarihAlani id={`${k}-gun`} deger={h.baslangic} onDegis={h.setBaslangic} />
          {gunNotu && !h.baslangic ? <p className="small muted">{gunNotu}</p> : null}
        </FormAlani>
      )}
      {tebligGizle && baska ? (
        <FormAlani etiketsiz><p className="small muted">Bu süre bu tebliğden hesaplanmaz; başladığı günü yukarıya yazın.</p></FormAlani>
      ) : null}
      {h.secilen?.n === null ? (
        <>
          <FormAlani etiket="Belgede yazan süre" htmlFor={`${k}-n`}>
            <input id={`${k}-n`} className="input" type="number" min={1} value={h.n} onChange={(e) => h.setN(e.target.value)} />
          </FormAlani>
          <FormAlani etiket="Birim" htmlFor={`${k}-birim`}>
            <select id={`${k}-birim`} className="select" value={h.birim} onChange={(e) => h.setBirim(e.target.value as Birim)}>
              {BIRIM.map((b) => (
                <option key={b.id} value={b.id}>{b.ad}</option>
              ))}
            </select>
          </FormAlani>
        </>
      ) : null}
      <FormAlani etiketsiz><Anahtar etiket="Adli tatilde görülen iş" acik={h.ivedi} onDegis={h.setIvedi} /></FormAlani>
      <FormAlani etiketsiz><Anahtar etiket="Tutuklu" acik={h.tutuklu} onDegis={h.setTutuklu} /></FormAlani>
    </FormIzgara>
  );
}

/** The last day the calculator found, with every step of the arithmetic (shown before anything is saved). */
export function SureSonucu({ h }: { h: SureHesabi }) {
  const { sonuc, secilen } = h;
  if (h.tebligEksik) return <p role="status">Tebliğ türünü seçin.</p>;
  if (!sonuc) return null;
  if (!hesapMi(sonuc)) return <p>{hataMetni(sonuc.kod, sonuc.p ?? {})}</p>;
  return (
    <div>
      <FormIzgara etiket="Hesaplanan süre">
        <FormAlani etiket="Güvenli son gün"><span className="num">{gunYaz(sonuc.guvenli)}</span></FormAlani>
        <FormAlani etiket="Kanuni son gün"><span className="num">{gunYaz(sonuc.kanuni)}</span></FormAlani>
        <FormAlani etiket={secilen?.baslar === "baska" ? "Başlangıç" : "Tebliğ"}><span className="num">{gunYaz(sonuc.teblig)}</span></FormAlani>
        <FormAlani etiket="Kural"><span>{secilen ? secilen.ad : ""}</span></FormAlani>
        {sonuc.tartismali ? <FormAlani etiket="Tartışmalı okuma"><span className="num">{gunYaz(sonuc.tartismali.tarih)}</span></FormAlani> : null}
      </FormIzgara>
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
