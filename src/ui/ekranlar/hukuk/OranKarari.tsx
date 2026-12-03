import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { sahteOranAcik, sahteOranGetir } from "../../../oturum/sahteOran";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { Pencere, PencereAlt, TopluListe } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { oneriIslendi, oneriRedGeriAl, oneriReddet } from "./oranIstemci";
import { useOranTam } from "./oranDurumu";
import { KararSatiriGorunumu } from "./KararSatiriGorunumu";
import { bekleyenSayilari, kararCumlesi, kararGrupla, kararListesi, satirDogrula, sonucSatiri, topluDogrula, type KararSatiri } from "./kararListesi";

const SAYFA_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

/** How long the calm line at the foot of the sheet stays. */
const SON_MS = 6000;

type Toplu = { satirlar: KararSatiri[] };
type Son = { metin: string; geriAl?: string };

/**
 * The decision sheet for the rate proposals (2.20.1): what waits, one sentence per proposal, two buttons on every line (Kaydet,
 * Yanlış), the figure itself is the field that corrects it. "Hepsini kaydet (N)" lists what it will write and asks once. Past periods
 * are one closed line at the bottom and never in N. Nothing is saved by itself; a save is the command of the person who presses it.
 * Opened from the shell's calm line and from Resmî tablolar. `tablo` narrows it to one table.
 */
export function OranKarari({ acik, kapat, tablo, getir = SAYFA_GETIR }: { acik: boolean; kapat: () => void; tablo?: string | undefined; getir?: OranGetir }) {
  if (!acik) return null;
  return <KararPenceresi kapat={kapat} tablo={tablo} getir={getir} />;
}

function KararPenceresi({ kapat, tablo, getir }: { kapat: () => void; tablo: string | undefined; getir: OranGetir }) {
  const o = useOturum();
  const komut = useKomut();
  const { tam, yukle: oku, yaz: setTam } = useOranTam(getir);
  const [faz, setFaz] = useState<"okunuyor" | "hazir" | "hata">("okunuyor");
  const [toplu, setToplu] = useState<Toplu | null>(null);
  const [ileti, setIleti] = useState("");
  const [son, setSon] = useState<Son | null>(null);
  const [gecmisAcik, setGecmisAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [sonuc, setSonuc] = useState<{ gonderilen: KararSatiri[]; nedenler: ReadonlyMap<string, string>; gorunumOnce: unknown } | null>(null);
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gorunum = useMemo(() => (o.magaza ? (resmiTabloGorunumu(o.magaza) ?? []) : []), [o.magaza]);

  const yukle = useCallback(async () => {
    const t = await oku();
    setFaz(t ? "hazir" : "hata");
  }, [oku]);
  useEffect(() => {
    void yukle();
  }, [yukle]);
  useEffect(() => () => clearTimeout(zamanlayici.current), []);

  const liste = useMemo(() => (tam ? kararListesi(tam, gorunum) : []), [tam, gorunum]);
  const gosterilen = liste.filter((s) => !tablo || s.tablo === tablo);
  const bekleyenler = gosterilen.filter((s) => s.tur !== "gecmis");
  const gecmisler = gosterilen.filter((s) => s.tur === "gecmis");

  /** One calm line at the foot for about six seconds. */
  function sonYaz(x: Son): void {
    clearTimeout(zamanlayici.current);
    setSon(x);
    zamanlayici.current = setTimeout(() => setSon(null), SON_MS);
  }

  async function kaydet(s: KararSatiri, b?: string) {
    setMesgul(true);
    setSon(null);
    try {
      const k = await satirDogrula(getir, s);
      if (k.tam) setTam(k.tam);
      if (k.uyari) {
        setIleti(k.uyari);
        return;
      }
      const girdi = b !== undefined ? { ...s.girdi, b, kaynak: `${s.girdi.kaynak} · elle düzeltildi` } : s.girdi;
      const y = await komut.calistir(s.komut, girdi);
      if (!alindi(y)) {
        setIleti(kayitSonucu(y)?.cumle ?? "Değer kaydedilemedi. Kayıt değişmiş olabilir; yeniden bakın.");
        return;
      }
      setIleti("");
      sonYaz({ metin: "Kaydedildi" });
      // decided: done for the office, whatever figure was saved (a corrected one differs from the proposal and would stay otherwise)
      const t = await oneriIslendi(getir, [s.anahtar]);
      if (t) setTam(t);
      else await yukle();
    } finally {
      setMesgul(false);
    }
  }

  async function yanlis(s: KararSatiri) {
    setMesgul(true);
    try {
      const t = await oneriReddet(getir, s.anahtar, "");
      if (!t) {
        setIleti("Yanlış olarak işaretlenemedi. Yönetici girişi ve bağlantı gerekir.");
        return;
      }
      setTam(t);
      setIleti("");
      sonYaz({ metin: "Yanlış olarak işaretlendi", geriAl: s.anahtar });
    } finally {
      setMesgul(false);
    }
  }

  async function geriAl(anahtar: string) {
    setMesgul(true);
    try {
      const t = await oneriRedGeriAl(getir, anahtar);
      if (t) setTam(t);
      setSon(null);
    } finally {
      setMesgul(false);
    }
  }

  function topluAc(satirlar: KararSatiri[]) {
    setIleti("");
    setSon(null);
    setToplu({ satirlar });
  }

  async function topluKaydet() {
    if (!toplu) return;
    const secilen = toplu.satirlar;
    setMesgul(true);
    try {
      const k = await topluDogrula(getir, secilen);
      const nedenler = new Map(k.bekleyen.map((b) => [b.satir.anahtar, b.neden] as const));
      setToplu(null);
      if (k.gecerli.length === 0) {
        setIleti(sonucSatiri(null, secilen.length, k.bekleyen));
        setSonuc({ gonderilen: secilen, nedenler, gorunumOnce: null });
        await yukle();
        return;
      }
      const y = await komut.calistir("resmiOneriTopluOnayla", { oneriler: k.gecerli.map((s) => ({ komut: s.komut, girdi: s.girdi })), gecerlileriYaz: true });
      if (!alindi(y)) {
        setIleti(kayitSonucu(y)?.cumle ?? "Değerler kaydedilemedi.");
        setSonuc({ gonderilen: secilen, nedenler, gorunumOnce: null });
        return;
      }
      setSonuc({ gonderilen: secilen, nedenler, gorunumOnce: gorunum });
      // every valid one was written unless the command says some waited (then the tables' own figures decide which are gone)
      const t = /\d+ bekliyor \(/.test(y.etkinlik ?? "") ? null : await oneriIslendi(getir, k.gecerli.map((s) => s.anahtar));
      if (t) setTam(t);
      else await yukle();
    } finally {
      setMesgul(false);
    }
  }

  // after a bulk save: what is still in the list was not saved. The tables have changed by then (or nothing was written at all).
  useEffect(() => {
    if (!sonuc || mesgul) return;
    if (sonuc.gorunumOnce !== null && sonuc.gorunumOnce === gorunum) return;
    const kalan = sonuc.gonderilen.filter((g) => sonuc.nedenler.has(g.anahtar) || liste.some((x) => x.anahtar === g.anahtar));
    setSonuc(null);
    if (kalan.length === 0) {
      setIleti("");
      sonYaz({ metin: `${sonuc.gonderilen.length} öneri kaydedildi` });
      return;
    }
    const adlar = kalan.map((s) => `${kararCumlesi(s).bas.replace(/: .*$/, "")} ${s.donem}${sonuc.nedenler.get(s.anahtar) ? ` (${sonuc.nedenler.get(s.anahtar)})` : ""}`).join(", ");
    const yazilan = sonuc.gonderilen.length - kalan.length;
    setIleti(`${yazilan} kaydedildi · ${kalan.length} kaydedilemedi: ${adlar}`);
  }, [sonuc, mesgul, gorunum, liste]);

  const baslik = "Resmî oran önerileri";
  const say = bekleyenSayilari(gosterilen);

  // ------------------------------------------------------------------ bulk: the full list first, then ONE confirmation
  if (toplu) {
    return (
      <Pencere baslik="Hepsini kaydet" ikon="hukuk" sinif="ok-pencere" altBaslik={`${toplu.satirlar.length} öneri kaydedilecek`} boyut="M" onKapat={kapat} disKapatir={false} alt={<PencereAlt onVazgec={() => setToplu(null)} eylem={`${toplu.satirlar.length} öneriyi kaydet`} devreDisi={mesgul} calisiyor={mesgul} onEylem={() => void topluKaydet()} />}>
        <TopluListe etiket="Kaydedilecek öneriler" satirlar={toplu.satirlar.map((s) => { const c = kararCumlesi(s, false); return { id: s.anahtar, ikon: "hukuk" as const, ton: "blue" as const, ad: s.tabloBaslik, alt: c.bas.trim(), deger: <>{c.yeni}{c.son}</> }; })} />
      </Pencere>
    );
  }

  // ------------------------------------------------------------------ the list
  const gruplar = kararGrupla(bekleyenler, "tablo");
  const satir = (s: KararSatiri, adsiz = false) => <KararSatiriGorunumu key={s.anahtar} adsiz={adsiz} s={s} mesgul={mesgul || komut.calisiyor} kaydet={(x, b) => void kaydet(x, b)} yanlis={(x) => void yanlis(x)} />;
  const altSatir = son ? (
    <p className="ok-son" role="status">
      {son.metin}
      {son.geriAl ? <> · <button type="button" className="btn link" disabled={mesgul} onClick={() => void geriAl(son.geriAl as string)}>Geri al</button></> : null}
    </p>
  ) : undefined;
  return (
    <Pencere baslik={baslik} sinif="ok-pencere" {...(say.oneri > 0 ? { altBaslik: `${say.oneri} bekliyor` } : {})} kenar onKapat={kapat} disKapatir {...(altSatir ? { alt: altSatir } : {})}>
      {ileti ? <p className="ok-ileti" role="status">{ileti}</p> : null}
      {faz === "okunuyor" ? <p className="small muted" role="status">Okunuyor…</p> : null}
      {faz === "hata" ? <p className="small muted" role="status">Öneriler şu an okunamadı. Yönetici girişi ve bağlantı gerekir.</p> : null}
      {faz === "hazir" && gosterilen.length === 0 ? <p className="ok-bos">Bekleyen öneri yok.</p> : null}
      {faz === "hazir" && gosterilen.length > 0 && bekleyenler.length === 0 ? <p className="ok-bos">Bekleyen öneri yok.</p> : null}
      {bekleyenler.length > 1 ? (
        <div className="ok-ust">
          <button type="button" className="btn primary" disabled={mesgul} onClick={() => topluAc(bekleyenler)}>Hepsini kaydet ({bekleyenler.length})</button>
        </div>
      ) : null}
      {gruplar.map((g) => (
        <section key={g.anahtar} className="ok-grup" aria-label={g.baslik}>
          {gruplar.length > 1 ? <h3 className="ok-gb">{g.baslik}<span className="muted"> · {g.satirlar.length}</span></h3> : null}
          <ul className="ok-liste">{g.satirlar.map((x) => satir(x, gruplar.length > 1))}</ul>
        </section>
      ))}
      {gecmisler.length > 0 ? (
        <section className="ok-gecmis" aria-label="Geçmiş dönemler">
          <details open={gecmisAcik}>
            <summary onClick={(e) => { e.preventDefault(); setGecmisAcik(!gecmisAcik); }}>Geçmiş dönemler ({gecmisler.length})</summary>
            {gecmisAcik ? (
              <>
                {gecmisler.length > 1 ? <div className="ok-ust"><button type="button" className="btn" disabled={mesgul} onClick={() => topluAc(gecmisler)}>Hepsini kaydet ({gecmisler.length})</button></div> : null}
                {kararGrupla(gecmisler, "tablo").map((g) => (
                  <ul key={g.anahtar} className="ok-liste">{g.satirlar.map((x) => satir(x))}</ul>
                ))}
              </>
            ) : null}
          </details>
        </section>
      ) : null}
    </Pencere>
  );
}
