import { useEffect, useRef, useState } from "react";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { SABLON_TURLERI } from "../../../alan/belge/sorgular";
import type { BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { sablonKlasoruBak, turOzeti, type SablonKlasorBilgisi } from "../../../servis/sablonKlasoru";
import { Ikon } from "../../app/Ikon";
import { Pencere } from "../../ds";
import { useOturum } from "../../kancalar";

interface Konum {
  id: string;
  ad: string;
}

const kucuk = (s: string) => s.toLocaleLowerCase("tr");

/**
 * The folder chooser for the office's template folder: it starts at the Drive roots the program knows, lists only the folders
 * of the place it is in, and lets the yönetici go in, go back up by the path, or pick. The pick is shown (name, how many
 * templates) BEFORE anything is written; "Bu klasörü kullan" then maps it. Pasting a link is the small way round.
 */
export function SablonKlasoruPenceresi({ baslangic, onKapat, onKaydedildi }: { baslangic?: string; onKapat: () => void; onKaydedildi?: () => void }) {
  const { islem } = useOturum();
  const [yol, setYol] = useState<Konum[]>([]);
  const [kokler, setKokler] = useState<BelgeKoku[]>([]);
  const [klasorler, setKlasorler] = useState<BelgeOgesi[]>([]);
  const [durum, setDurum] = useState<"yukleniyor" | "hazir" | "hata">("yukleniyor");
  const [hata, setHata] = useState("");
  const [sec, setSec] = useState<Konum | null>(null);
  const [sorgu, setSorgu] = useState("");
  const [onay, setOnay] = useState<{ durum: "bakiliyor" } | { durum: "hata"; ileti: string } | { durum: "hazir"; bilgi: SablonKlasorBilgisi } | null>(null);
  const [yaziliyor, setYaziliyor] = useState(false);
  const [yazHata, setYazHata] = useState("");
  const [yapistir, setYapistir] = useState("");
  const sira = useRef(0);
  const istenen = useRef<Konum[]>([]);

  const hataYaz = (kod: HataKodu, p?: Record<string, string>) => `Klasör listesi okunamadı: ${hataMetni(kod, p)}`;

  /** Shows a place: the roots (empty path) or the folders inside the last place of the path. */
  async function git(yeniYol: Konum[]) {
    const bu = ++sira.current;
    istenen.current = yeniYol;
    setDurum("yukleniyor");
    setHata("");
    setSorgu("");
    if (yeniYol.length === 0) {
      const s = await islem.belgeKokleri();
      if (bu !== sira.current) return;
      if (!s.ok) {
        setHata(hataYaz(s.kod, s.p));
        setDurum("hata");
        return;
      }
      setKokler(s.deger);
      setYol([]);
      setKlasorler([]);
      setDurum("hazir");
      return;
    }
    const son = yeniYol[yeniYol.length - 1] as Konum;
    const s = await islem.belgeListesi(son.id);
    if (bu !== sira.current) return;
    if (!s.ok) {
      setHata(hataYaz(s.kod, s.p));
      setDurum("hata");
      return;
    }
    setYol([...yeniYol.slice(0, -1), { id: son.id, ad: s.deger.klasor.ad || son.ad }]);
    setKlasorler(s.deger.ogeler.filter((o) => o.tur === "klasor"));
    setDurum("hazir");
  }

  // the first view: the roots, or (changing the mapping) the place above the mapped folder with that folder marked
  useEffect(() => {
    let iptal = false;
    void (async () => {
      if (!baslangic) return git([]);
      const zincir: Konum[] = [];
      let su: string | null = baslangic;
      for (let n = 0; n < 8 && su; n++) {
        const s = await islem.belgeListesi(su);
        if (iptal) return;
        if (!s.ok) {
          setHata(hataYaz(s.kod, s.p));
          setDurum("hata");
          return;
        }
        zincir.unshift({ id: su, ad: s.deger.klasor.ad });
        su = s.deger.klasor.ust;
      }
      if (zincir.length > 1) {
        setSec(zincir[zincir.length - 1] as Konum);
        return git(zincir.slice(0, -1));
      }
      return git(zincir);
    })();
    return () => {
      iptal = true;
    };
    // the first view is made once, when the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function incele(k: Konum) {
    setOnay({ durum: "bakiliyor" });
    setYazHata("");
    const s = await sablonKlasoruBak(islem, k.id);
    setOnay(s.ok ? { durum: "hazir", bilgi: { ...s.deger, ad: s.deger.ad || k.ad } } : { durum: "hata", ileti: hataMetni(s.kod, s.p) });
  }

  async function kullan(b: SablonKlasorBilgisi) {
    setYaziliyor(true);
    setYazHata("");
    const y = await islem.sablonKlasoruYaz({ id: b.id, ad: b.ad });
    setYaziliyor(false);
    if (!y.ok) {
      setYazHata(hataMetni(y.kod, y.p));
      return;
    }
    onKaydedildi?.();
    onKapat();
  }

  const bulundugumuz = yol[yol.length - 1];
  const hedef: Konum | null = sec ?? bulundugumuz ?? null;
  const q = kucuk(sorgu.trim());
  const gorunenKokler = kokler.filter((k) => !q || kucuk(k.ad).includes(q));
  const gorunenKlasorler = klasorler.filter((k) => !q || kucuk(k.ad).includes(q));

  if (onay) {
    return (
      <Pencere baslik="Şablon klasörü" altBaslik="Seçilen klasör" onKapat={onKapat} boyut="M">
        <div className="sk-onay">
          {onay.durum === "bakiliyor" ? <p role="status" className="bs-bos">Klasör okunuyor…</p> : null}
          {onay.durum === "hata" ? <p role="alert" className="bs-hata">{onay.ileti}</p> : null}
          {onay.durum === "hazir" ? (
            <div className="sk-kart">
              <div className="sk-kart-ad"><Ikon ad="folder" /><b>{onay.bilgi.ad}</b></div>
              <p>
                {onay.bilgi.sayi} şablon dosyası
                {onay.bilgi.sayi > 0 ? <span className="muted"> ({turOzeti(onay.bilgi.turler)})</span> : null}
              </p>
              {onay.bilgi.dosyaSayisi > onay.bilgi.sayi ? <p className="small muted">{onay.bilgi.dosyaSayisi - onay.bilgi.sayi} dosya şablon olarak kullanılamaz ({Object.values(SABLON_TURLERI).join(", ")} dosyaları kullanılır).</p> : null}
              {onay.bilgi.sayi === 0 ? <p className="small muted">Klasörde şablon yok; sonradan Word, UDF ya da metin dosyası bırakabilirsiniz.</p> : null}
              <p className="small muted">Ofisteki herkes için geçerli olur. Sonra değiştirebilirsiniz; Drive’daki dosyalara dokunulmaz.</p>
            </div>
          ) : null}
          {yazHata ? <p role="alert" className="bs-hata">{yazHata}</p> : null}
          <div className="bs-alt">
            <span className="bs-bosluk" />
            <button type="button" className="btn" disabled={yaziliyor} onClick={() => setOnay(null)}>Geri</button>
            {onay.durum === "hazir" ? <button type="button" className="btn primary" disabled={yaziliyor} onClick={() => void kullan(onay.bilgi)}>{yaziliyor ? "Kaydediliyor…" : "Bu klasörü kullan"}</button> : null}
          </div>
        </div>
      </Pencere>
    );
  }

  return (
    <Pencere baslik="Şablon klasörünü seç" onKapat={onKapat} boyut="L">
      <div className="bs-govde">
        <nav className="sk-yol" aria-label="Klasör yolu">
          <button type="button" className={`btn ghost sm sk-yol-ad${yol.length === 0 ? " on" : ""}`} aria-current={yol.length === 0 ? "location" : undefined} onClick={() => void git([])}>Klasörler</button>
          {yol.map((k, i) => (
            <span key={k.id} className="sk-yol-oge">
              <Ikon ad="chevR" sm />
              <button type="button" className={`btn ghost sm sk-yol-ad${i === yol.length - 1 ? " on" : ""}`} aria-current={i === yol.length - 1 ? "location" : undefined} onClick={() => void git(yol.slice(0, i + 1))}>{k.ad}</button>
            </span>
          ))}
        </nav>
        <div className="bs-araclar">
          <input type="search" className="input" aria-label="Bu klasörde ara" placeholder="Bu düzeydeki klasörlerde ara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
        </div>
        <div className="bs-liste">
          {durum === "yukleniyor" ? <p role="status" className="bs-bos">Okunuyor…</p> : null}
          {durum === "hata" ? (
            <div>
              <p role="alert" className="bs-hata">{hata}</p>
              <p className="bs-bos"><button type="button" className="btn sm" onClick={() => void git(istenen.current)}>Yeniden dene</button></p>
            </div>
          ) : null}
          {durum === "hazir" && yol.length === 0 ? (
            gorunenKokler.length === 0 ? (
              <p className="bs-bos">{kokler.length === 0 ? "Bağlı klasör yok." : "Bu aramada klasör yok."}</p>
            ) : (
              <ul className="bs-ogeler">
                {gorunenKokler.map((k) => (
                  <li key={k.id} className="bs-satir">
                    <div className="sk-satir">
                      <input type="radio" name="sk-sec" aria-label={`Seç: ${k.ad}`} checked={sec?.id === k.id} onChange={() => setSec({ id: k.id, ad: k.ad })} />
                      <button type="button" className="bs-klasor" onClick={() => { setSec(null); void git([{ id: k.id, ad: k.ad }]); }}>
                        <Ikon ad="folder" sm />
                        <span className="bs-ad">{k.ad}</span>
                        {k.buro && k.buro !== k.ad ? <span className="bs-rozet">{k.buro}</span> : null}
                        {!k.yazma ? <span className="bs-not">salt okunur</span> : null}
                        <Ikon ad="chevR" sm />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}
          {durum === "hazir" && yol.length > 0 ? (
            gorunenKlasorler.length === 0 ? (
              <p className="bs-bos">{klasorler.length === 0 ? "Bu klasörde alt klasör yok." : "Bu aramada klasör yok."}</p>
            ) : (
              <ul className="bs-ogeler">
                {gorunenKlasorler.map((k) => (
                  <li key={k.id} className="bs-satir">
                    <div className="sk-satir">
                      <input type="radio" name="sk-sec" aria-label={`Seç: ${k.ad}`} checked={sec?.id === k.id} onChange={() => setSec({ id: k.id, ad: k.ad })} />
                      <button type="button" className="bs-klasor" onClick={() => { setSec(null); void git([...yol, { id: k.id, ad: k.ad }]); }}>
                        <Ikon ad="folder" sm />
                        <span className="bs-ad">{k.ad}</span>
                        <Ikon ad="chevR" sm />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
        <details className="sk-yapistir">
          <summary>Bağlantı yapıştırarak seç</summary>
          <form
            className="bs-ara"
            onSubmit={(e) => {
              e.preventDefault();
              if (yapistir.trim()) void incele({ id: yapistir.trim(), ad: "" });
            }}
          >
            <input className="input" aria-label="Drive klasör bağlantısı" placeholder="https://drive.google.com/drive/folders/…" value={yapistir} onChange={(e) => setYapistir(e.target.value)} />
            <button type="submit" className="btn sm" disabled={yapistir.trim() === ""}>Bul</button>
          </form>
        </details>
        <div className="bs-alt">
          <span className="bs-say">{hedef ? `Seçilecek: ${hedef.ad}` : "Klasör seçilmedi"}</span>
          <span className="bs-bosluk" />
          <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
          <button type="button" className="btn primary" disabled={!hedef || durum === "yukleniyor"} onClick={() => hedef && void incele(hedef)}>Bu klasörü seç</button>
        </div>
      </div>
    </Pencere>
  );
}
