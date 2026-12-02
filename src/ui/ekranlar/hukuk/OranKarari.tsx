import { useCallback, useEffect, useMemo, useState } from "react";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { sahteOranAcik, sahteOranGetir } from "../../../oturum/sahteOran";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { Pencere, PencereAlt, Segment, useToast } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { oneriIslendi, oneriRedGeriAl, oneriReddet } from "./oranIstemci";
import { useOranTam } from "./oranDurumu";
import { kararGrupla, kararListesi, satirDogrula, sonucSatiri, topluDogrula, type KararSatiri } from "./kararListesi";

const SAYFA_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

type Toplu = { baslik: string; satirlar: KararSatiri[]; secili: ReadonlySet<string> };

/** "Yeni: %48,25" when nothing was there before, otherwise "%37,00 → %48,25". */
export const degisimMetni = (s: Pick<KararSatiri, "eski" | "yeni">): string => (s.eski === "Kayıt yok" ? `Yeni: ${s.yeni}` : `${s.eski} → ${s.yeni}`);

function Kaynak({ s }: { s: Pick<KararSatiri, "kaynakAdi" | "kaynakAdres"> }) {
  return s.kaynakAdres ? <a href={s.kaynakAdres} target="_blank" rel="noopener noreferrer">{s.kaynakAdi}</a> : <span>{s.kaynakAdi}</span>;
}

function Hesaplar({ s }: { s: KararSatiri }) {
  if (s.hesaplar.length === 0) return null;
  return (
    <details className="ok-hesap">
      <summary>{s.hesaplar.length} hesabı etkiler</summary>
      <p className="small muted">{s.hesaplar.join(", ")}</p>
    </details>
  );
}

/**
 * The decision sheet for the rate proposals (20-UB-04, 20-UB-10): one list of what waits, decided singly (Onayla, Düzelt, Reddet)
 * or in bulk (Hepsini incele: the full list with its sources, all ticked, one confirmation, one result line). Nothing is
 * approved by itself; an approval is a command of the person who presses it. Opened from the shell's calm line and from Resmî
 * tablolar. `tablo` narrows it to one table, `yalnizGecmis` to the rows that only fill past periods.
 */
export function OranKarari({ acik, kapat, tablo, yalnizGecmis = false, getir = SAYFA_GETIR }: { acik: boolean; kapat: () => void; tablo?: string | undefined; yalnizGecmis?: boolean | undefined; getir?: OranGetir }) {
  if (!acik) return null;
  return <KararPenceresi kapat={kapat} tablo={tablo} yalnizGecmis={yalnizGecmis} getir={getir} />;
}

function KararPenceresi({ kapat, tablo, yalnizGecmis, getir }: { kapat: () => void; tablo: string | undefined; yalnizGecmis: boolean; getir: OranGetir }) {
  const o = useOturum();
  const komut = useKomut();
  const bildir = useToast();
  const { tam, yukle: oku, yaz: setTam } = useOranTam(getir);
  const [faz, setFaz] = useState<"okunuyor" | "hazir" | "hata">("okunuyor");
  const [grup, setGrup] = useState<"tablo" | "kaynak">("tablo");
  const [toplu, setToplu] = useState<Toplu | null>(null);
  const [duzelt, setDuzelt] = useState<{ anahtar: string; a: string; b: string } | null>(null);
  const [red, setRed] = useState<{ anahtar: string; neden: string } | null>(null);
  const [ileti, setIleti] = useState("");
  const [geriAl, setGeriAl] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const gorunum = useMemo(() => (o.magaza ? (resmiTabloGorunumu(o.magaza) ?? []) : []), [o.magaza]);

  const yukle = useCallback(async () => {
    const t = await oku();
    setFaz(t ? "hazir" : "hata");
  }, [oku]);
  useEffect(() => {
    void yukle();
  }, [yukle]);

  const liste = useMemo(() => (tam ? kararListesi(tam, gorunum) : []), [tam, gorunum]);
  const gosterilen = liste.filter((s) => (!tablo || s.tablo === tablo) && (!yalnizGecmis || s.tur === "gecmis"));

  async function onayla(s: KararSatiri, degisen?: { a: string; b: string }) {
    setMesgul(true);
    setGeriAl(null);
    try {
      const k = await satirDogrula(getir, s);
      if (k.tam) setTam(k.tam);
      if (k.uyari) {
        setIleti(k.uyari);
        return;
      }
      const girdi = degisen ? { ...s.girdi, ...(s.komut === "resmiTabloSatirEkle" ? { a: degisen.a } : {}), b: degisen.b, kaynak: `${s.girdi.kaynak} · elle düzeltildi` } : s.girdi;
      const y = await komut.calistir(s.komut, girdi);
      if (!alindi(y)) {
        setIleti(kayitSonucu(y)?.cumle ?? "Değer kaydedilemedi. Kayıt değişmiş olabilir; yeniden bakın.");
        return;
      }
      setIleti("");
      setDuzelt(null);
      bildir({ metin: `${s.tabloBaslik}: ${degisimMetni(s)} onaylandı.`, tur: "tamam" });
      // decided: done for the office, whatever figure was saved (a corrected one differs from the proposal and would stay otherwise)
      const t = await oneriIslendi(getir, [s.anahtar]);
      if (t) setTam(t);
      else await yukle();
    } finally {
      setMesgul(false);
    }
  }

  async function reddet(s: KararSatiri) {
    setMesgul(true);
    try {
      const t = await oneriReddet(getir, s.anahtar, red?.neden ?? "");
      if (!t) {
        setIleti("Reddedilemedi. Yönetici girişi ve bağlantı gerekir.");
        return;
      }
      setTam(t);
      setRed(null);
      setIleti("");
      setGeriAl(s.anahtar);
    } finally {
      setMesgul(false);
    }
  }

  async function redGeriAl(anahtar: string) {
    setMesgul(true);
    try {
      const t = await oneriRedGeriAl(getir, anahtar);
      if (t) setTam(t);
      setGeriAl(null);
    } finally {
      setMesgul(false);
    }
  }

  function topluAc(baslik: string, satirlar: KararSatiri[]) {
    setIleti("");
    setGeriAl(null);
    setToplu({ baslik, satirlar, secili: new Set(satirlar.map((s) => s.anahtar)) });
  }

  async function topluOnayla() {
    if (!toplu) return;
    const secilen = toplu.satirlar.filter((s) => toplu.secili.has(s.anahtar));
    setMesgul(true);
    try {
      const k = await topluDogrula(getir, secilen);
      if (k.gecerli.length === 0) {
        setIleti(sonucSatiri(null, secilen.length, k.bekleyen));
        setToplu(null);
        await yukle();
        return;
      }
      const y = await komut.calistir("resmiOneriTopluOnayla", { oneriler: k.gecerli.map((s) => ({ komut: s.komut, girdi: s.girdi })), gecerlileriYaz: true });
      if (!alindi(y)) {
        setIleti(kayitSonucu(y)?.cumle ?? "Değerler kaydedilemedi.");
        return;
      }
      setIleti(sonucSatiri(y.etkinlik, secilen.length, k.bekleyen));
      setToplu(null);
      // every valid one was written unless the command says some waited (then the tables' own figures decide which are gone)
      const t = /\d+ bekliyor \(/.test(y.etkinlik ?? "") ? null : await oneriIslendi(getir, k.gecerli.map((s) => s.anahtar));
      if (t) setTam(t);
      else await yukle();
    } finally {
      setMesgul(false);
    }
  }

  const baslik = tablo ? (gorunum.find((t) => t.tanim.ad === tablo)?.tanim.baslik ?? "Resmî oran önerileri") : "Resmî oran önerileri";

  // ------------------------------------------------------------------ bulk: the full list first, then ONE confirmation
  if (toplu) {
    const secilen = toplu.satirlar.filter((s) => toplu.secili.has(s.anahtar)).length;
    const kaynaklar = kararGrupla(toplu.satirlar, "kaynak");
    const cokTablo = new Set(toplu.satirlar.map((s) => s.tablo)).size > 1;
    const degis = (anahtar: string) => setToplu((t) => { if (!t) return t; const y = new Set(t.secili); if (y.has(anahtar)) y.delete(anahtar); else y.add(anahtar); return { ...t, secili: y }; });
    return (
      <Pencere baslik={toplu.baslik} sinif="ok-pencere" altBaslik={`${toplu.satirlar.length} öneri`} kenar onKapat={kapat} disKapatir={false} alt={<PencereAlt onVazgec={() => setToplu(null)} eylem={secilen === 0 ? "Seçili öneri yok" : `${secilen} öneriyi onayla`} devreDisi={secilen === 0 || mesgul} calisiyor={mesgul} onEylem={() => void topluOnayla()} />}>
        <div className="ok-toplu">
          {kaynaklar.map((k) => (
            <section key={k.anahtar} className="ok-kaynak" aria-label={k.baslik}>
              <h3 className="ok-kb">{k.satirlar[0] ? <Kaynak s={k.satirlar[0]} /> : k.baslik}<span className="muted"> · {k.satirlar.length}</span></h3>
              <ul className="ok-liste">
                {k.satirlar.map((s) => (
                  <li key={s.anahtar}>
                    <label className="ok-tik">
                      <input type="checkbox" checked={toplu.secili.has(s.anahtar)} onChange={() => degis(s.anahtar)} />
                      <span className="ok-metin">
                        <span className="ok-donem">{cokTablo ? `${s.tabloBaslik} · ` : ""}{s.donem}</span>
                        <span className="ok-degisim num">{degisimMetni(s)}</span>
                      </span>
                    </label>
                    {s.alinti ? <q className="small muted ok-alinti">{s.alinti}</q> : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Pencere>
    );
  }

  // ------------------------------------------------------------------ the list
  const gruplar = kararGrupla(gosterilen, grup);
  // one number, one meaning: "bekliyor" is what the shell line and the tables screen count; past periods are counted apart
  const bekleyenler = gosterilen.filter((s) => s.tur !== "gecmis");
  const gecmisler = gosterilen.filter((s) => s.tur === "gecmis");
  // a group's count and its bulk button follow the same rule: the waiting rows; past periods are named apart and are not walked by it
  const gToplu = (l: readonly (typeof gosterilen)[number][]) => (bekleyenler.length > 0 ? l.filter((s) => s.tur !== "gecmis") : [...l]);
  const gSayi = (l: readonly (typeof gosterilen)[number][]): string => {
    const gec = l.filter((s) => s.tur === "gecmis").length;
    return bekleyenler.length > 0 && gec > 0 ? `${l.length - gec} bekliyor · ${gec} geçmiş dönem` : String(l.length);
  };
  const baslikSayi = [bekleyenler.length > 0 ? `${bekleyenler.length} bekliyor` : "", gecmisler.length > 0 ? `${gecmisler.length} geçmiş dönem` : ""].filter(Boolean).join(" · ");
  return (
    <Pencere baslik={baslik} sinif="ok-pencere" {...(baslikSayi ? { altBaslik: baslikSayi } : {})} kenar onKapat={kapat} disKapatir>
      {ileti ? <p className="ok-ileti" role="status">{ileti}</p> : null}
      {geriAl ? <p className="ok-ileti" role="status">Reddedildi. <button type="button" className="btn link" disabled={mesgul} onClick={() => void redGeriAl(geriAl)}>Geri al</button></p> : null}
      {faz === "okunuyor" ? <p className="small muted" role="status">Okunuyor…</p> : null}
      {faz === "hata" ? <p className="small muted" role="status">Öneriler şu an okunamadı. Yönetici girişi ve bağlantı gerekir.</p> : null}
      {faz === "hazir" && gosterilen.length === 0 ? <p className="ok-bos">Bekleyen öneri yok.</p> : null}
      {gosterilen.length > 1 ? (
        <div className="ok-ust">
          {bekleyenler.length > 1 ? <button type="button" className="btn primary" onClick={() => topluAc(baslik, bekleyenler)}>Hepsini incele ({bekleyenler.length})</button> : null}
          {bekleyenler.length === 0 ? <button type="button" className="btn primary" onClick={() => topluAc(baslik, gecmisler)}>Hepsini incele ({gecmisler.length})</button> : null}
          {bekleyenler.length > 0 && gecmisler.length > 0 ? <button type="button" className="btn ghost" onClick={() => topluAc(baslik, gecmisler)}>Geçmiş dönemleri incele ({gecmisler.length})</button> : null}
          {new Set(gosterilen.map((s) => s.tablo)).size > 1 ? <Segment etiket="Grupla" tur="secim" secenekler={[{ id: "tablo", ad: "Tabloya göre" }, { id: "kaynak", ad: "Kaynağa göre" }]} deger={grup} onDegis={(id) => setGrup(id as "tablo" | "kaynak")} /> : null}
        </div>
      ) : null}
      {gruplar.map((g) => (
        <section key={g.anahtar} className="ok-grup" aria-label={g.baslik}>
          {tablo && gruplar.length === 1 ? null : (
            <header className="ok-gb">
              <h3>{g.baslik}<span className="muted"> · {gSayi(g.satirlar)}</span></h3>
              {gToplu(g.satirlar).length > 1 && gosterilen.length > g.satirlar.length ? <button type="button" className="btn ghost sm" aria-label={`${g.baslik}: hepsini incele`} onClick={() => topluAc(g.baslik, gToplu(g.satirlar))}>Hepsini incele</button> : null}
            </header>
          )}
          <ul className="ok-liste">
            {g.satirlar.map((s) => {
              const etiket = `${s.tabloBaslik} ${s.donem}`;
              const d = duzelt?.anahtar === s.anahtar ? duzelt : null;
              const r = red?.anahtar === s.anahtar ? red : null;
              return (
                <li key={s.anahtar} className="ok-satir">
                  <div className="ok-ust1">
                    <span className="ok-donem">{grup === "kaynak" && !tablo ? `${s.tabloBaslik} · ` : ""}{s.donem}{s.tur === "gecmis" ? <span className="muted"> · geçmiş dönem</span> : null}</span>
                    <span className="ok-degisim num">{degisimMetni(s)}</span>
                  </div>
                  <p className="small muted ok-kaynakmetni"><Kaynak s={s} />{s.alinti ? <> · <q>{s.alinti}</q></> : null}</p>
                  <Hesaplar s={s} />
                  {d ? (
                    <form className="ok-duzelt" aria-label={`${etiket} düzelt`} onSubmit={(e) => { e.preventDefault(); void onayla(s, { a: d.a, b: d.b }); }}>
                      {s.komut === "resmiTabloSatirEkle" ? (
                        <label className="field">{s.tur === "oneri" || s.tur === "gecmis" ? "Yürürlük günü" : "Dönem"}<input className="input" value={d.a} onChange={(e) => setDuzelt({ ...d, a: e.target.value })} /></label>
                      ) : null}
                      <label className="field">Değer<input className="input num" inputMode="decimal" value={d.b} onChange={(e) => setDuzelt({ ...d, b: e.target.value })} /></label>
                      <div className="btn-row">
                        <button type="submit" className="btn sm" disabled={mesgul || d.b.trim() === ""}>Kaydet</button>
                        <button type="button" className="btn ghost sm" onClick={() => setDuzelt(null)}>Vazgeç</button>
                      </div>
                    </form>
                  ) : r ? (
                    <form className="ok-duzelt" aria-label={`${etiket} reddet`} onSubmit={(e) => { e.preventDefault(); void reddet(s); }}>
                      <label className="field">Neden (isteğe bağlı)<input className="input" maxLength={500} value={r.neden} onChange={(e) => setRed({ anahtar: s.anahtar, neden: e.target.value })} /></label>
                      <div className="btn-row">
                        <button type="submit" className="btn ghost sm danger" disabled={mesgul}>Reddet</button>
                        <button type="button" className="btn ghost sm" onClick={() => setRed(null)}>Vazgeç</button>
                      </div>
                    </form>
                  ) : (
                    <div className="ok-eylem">
                      <button type="button" className="btn sm" disabled={mesgul || komut.calisiyor} aria-label={`${etiket} onayla`} onClick={() => void onayla(s)}>Onayla</button>
                      <button type="button" className="btn ghost sm" disabled={mesgul} aria-label={`${etiket} düzelt`} onClick={() => setDuzelt({ anahtar: s.anahtar, a: s.girdi.a, b: s.girdi.b })}>Düzelt</button>
                      <button type="button" className="btn ghost sm danger" disabled={mesgul} aria-label={`${etiket} reddet`} onClick={() => setRed({ anahtar: s.anahtar, neden: "" })}>Reddet</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Pencere>
  );
}
