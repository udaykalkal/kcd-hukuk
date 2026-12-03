import { useMemo, useState } from "react";
import { RESMI_TABLOLAR, TARIFE_GUNU_KURALLARI, onaylariOku } from "../../../alan/hukuk/sorgular";
import { onayliBelgeNotlari, onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import type { OnayIstegi, OnayTuru } from "../../../alan/hukuk/onaylar";
import { gunMetni } from "../../../cekirdek/tarih";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { depoKur } from "../../../oturum/komutlar";
import { kisiAdi } from "../../../servis/ofisOnay";
import { ListeKarti, ListeSatiri, Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { YonetimSatiri } from "./YonetimSatiri";
import { topluSonucSatiri } from "./topluSonuc";

interface Satir {
  tur: OnayTuru;
  id: string;
  baslik: string;
  metin: string;
  kaynak: string;
  /** Confirmed inside the file itself (the day), or by a person in the program. */
  onay: { kim: string; zaman: string } | null;
}

/** The tariff-day rows (release 2.20, D-3): the table, the day that decides it and the basis; confirmed in the data (a day) or by a person in the program. */
function tarifeSatirlari(depo: Parameters<typeof onaylariOku>[0]): Satir[] {
  const verilen = onaylariOku(depo, "tarife");
  return TARIFE_GUNU_KURALLARI.map((k): Satir => {
    const kim = verilen[k.tablo];
    return {
      tur: "tarife",
      id: k.tablo,
      baslik: `Tarife günü · ${RESMI_TABLOLAR.find((t) => t.ad === k.tablo)?.baslik ?? k.tablo}`,
      metin: k.gunKurali,
      kaynak: k.kaynak,
      onay: kim ? { kim: kim.kim, zaman: kim.zaman.slice(0, 10) } : k.avukatOnayi ? { kim: "", zaman: k.avukatOnayi } : null,
    };
  });
}

const anahtar = (s: Pick<Satir, "tur" | "id">): string => `${s.tur}|${s.id}`;

/**
 * Ayarlar › Ofis › "Avukat onayları" (20-UB-10, rule 5d): the legal rows the program's checker and drafting rest on that wait for a lawyer's yes. A list with tick boxes and ONE "Onayla"; nothing is ticked by itself.
 * Afterwards each row says who confirmed it and when.
 */
export function AvukatOnaylari() {
  const o = useOturum();
  const komut = useKomut();
  const [acik, setAcik] = useState(false);
  const [secili, setSecili] = useState<ReadonlySet<string>>(new Set());
  const [sonuc, setSonuc] = useState("");
  const [hata, setHata] = useState("");
  const satirlar = useMemo<Satir[]>(() => {
    const d = o.magaza ? depoKur(o.magaza) : null;
    if (!d?.ok) return [];
    // "evet, AY, 03.12.2026": who and when, as the stored yes reads
    const onayi = (metin: string | null): Satir["onay"] => {
      const m = /^evet,\s*(.*?),\s*(\d{2})\.(\d{2})\.(\d{4})\s*$/.exec(metin?.trim() ?? "");
      return m ? { kim: m[1] ?? "", zaman: `${m[4]}-${m[3]}-${m[2]}` } : metin?.trim() ? { kim: "", zaman: /\d{4}-\d{2}-\d{2}/.exec(metin)?.[0] ?? "" } : null;
    };
    return [
      ...onayliKontrolKurallari(d.deger).map((k): Satir => ({ tur: "hukuki", id: k.id, baslik: "Denetim kuralı", metin: k.kural, kaynak: k.kaynak, onay: onayi(k.avukatOnayi) })),
      ...onayliBelgeNotlari(d.deger).map((n): Satir => ({ tur: "hukuki", id: n.id, baslik: `Belge notu · ${n.tur}`, metin: n.not, kaynak: n.kaynak, onay: onayi(n.avukatOnayi) })),
      ...tarifeSatirlari(d.deger),
    ];
  }, [o.magaza]);
  // the confirming of legal rows is an administrator's: nobody else is offered it (2.21)
  const yonetici = useYonetici();
  if (!o.magaza || !yonetici) return null;
  const bekleyen = satirlar.filter((s) => !s.onay);
  const onayli = satirlar.filter((s) => s.onay);
  const degis = (s: Satir) => setSecili((x) => { const y = new Set(x); if (y.has(anahtar(s))) y.delete(anahtar(s)); else y.add(anahtar(s)); return y; });
  async function onayla() {
    setHata("");
    const istekler: OnayIstegi[] = bekleyen.filter((s) => secili.has(anahtar(s))).map((s) => ({ tur: s.tur, id: s.id }));
    const y = await komut.calistir("avukatOnayiTopluYaz", { satirlar: istekler });
    if (!alindi(y)) {
      setHata(kayitSonucu(y)?.cumle ?? "Onaylanamadı.");
      return;
    }
    setSonuc(topluSonucSatiri(y?.etkinlik ?? null));
    setSecili(new Set());
  }
  return (
    <YonetimSatiri baslik="Avukat onayları" ipucu="Programın dayandığı hukuki maddeler, bir avukat onaylayana kadar uyarıyla gösterilir." durum={bekleyen.length > 0 ? `${bekleyen.length} madde avukat onayı bekliyor` : "Hepsi onaylı"} acik={acik} onAc={() => setAcik(true)} ayar={{ ikon: "scale", ton: "purple", alt: "Programın dayandığı hukuki maddeler", rozet: bekleyen.length > 0 ? `${bekleyen.length} bekliyor` : "Hepsi onaylı", rozetTon: bekleyen.length > 0 ? "orange" : "green" }}>
      <Pencere baslik="Avukat onayları" sinif="ok-pencere" altBaslik={`${onayli.length} onaylı · ${bekleyen.length} bekliyor`} boyut="M" onKapat={() => setAcik(false)} disKapatir={false} alt={bekleyen.length > 0 ? <PencereAlt onVazgec={() => setAcik(false)} vazgec="Kapat" eylem={secili.size === 0 ? "Madde seçin" : `${secili.size} maddeyi onayla`} devreDisi={secili.size === 0} calisiyor={komut.calisiyor} onEylem={() => void onayla()} /> : <PencereAlt onVazgec={() => setAcik(false)} vazgec="Kapat" />}>
        {sonuc ? <p className="ok-ileti" role="status">{sonuc}</p> : null}
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
        {bekleyen.length > 0 ? (
          <section aria-label="Onay bekleyenler">
            <div className="ty-ust">
              <h3 className="ty-b">Onay bekleyenler · {bekleyen.length}</h3>
              <button type="button" className="btn link" onClick={() => setSecili(secili.size === bekleyen.length ? new Set() : new Set(bekleyen.map(anahtar)))}>{secili.size === bekleyen.length ? "Seçimi kaldır" : "Hepsini seç"}</button>
            </div>
            <ul className="ok-liste">
              {bekleyen.map((s) => (
                <li key={anahtar(s)}>
                  <label className="ok-tik">
                    <input type="checkbox" checked={secili.has(anahtar(s))} onChange={() => degis(s)} aria-label={`${s.baslik} (${s.id})`} />
                    <span className="ok-metin"><span className="ok-donem">{s.baslik}</span></span>
                  </label>
                  <p className="small ot-metin">{s.metin}</p>
                  <p className="small muted ot-metin">Kaynak: {s.kaynak}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : <p className="ok-bos">Onay bekleyen madde yok.</p>}
        {onayli.length > 0 ? (
          <ListeKarti baslik="Onaylananlar" etiket="Onaylananlar">
            {onayli.map((s) => <ListeSatiri key={anahtar(s)} ton="yaprak" sinif="ls-serit-yok" baslik={s.baslik} alt={`${s.onay?.kim ? `${kisiAdi(o.magaza, s.onay.kim)} · ` : ""}${gunMetni(s.onay?.zaman ?? "")}`} />)}
          </ListeKarti>
        ) : null}
      </Pencere>
    </YonetimSatiri>
  );
}
