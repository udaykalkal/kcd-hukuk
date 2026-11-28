import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import type { BelgeOgesi } from "../../../oturum/oturum";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { Ikon } from "../../app/Ikon";
import { useKomut, useOturum } from "../../kancalar";
import { BekleSatiri } from "../../ds";
import { boyutMetni, klasorKimligi, tarihMetni } from "../belge/BelgeSecici";
import { KararEkle } from "../hukuk/KararEkle";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import { googleAdresi } from "../../../cekirdek/adres";
import { trKarsilastir } from "../../../cekirdek/sirala";
import { alindi } from "../../../oturum/kayitSonucu";

/** The address that opens a Drive folder in the browser: the cell's own link, or one built from a bare id. */
export function klasorAdresi(deger: string): string {
  const t = deger.trim();
  const bu = googleAdresi(t);
  if (bu) return bu;
  // anything else (another site, a script address) is treated as a bare id, never as a link
  return `https://drive.google.com/drive/folders/${encodeURIComponent(klasorKimligi(t))}`;
}

/** The address that opens one Drive file in the browser. */
export const dosyaAdresi = (id: string) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

interface Hata {
  kod: HataKodu;
  p?: Record<string, string>;
}

/**
 * The files of the dosya's Drive folder, listed in place. A folder row opens that folder here; "‹ Üst klasör" goes back
 * (never above the dosya's own folder); a file opens in Drive in a new tab. Reading only.
 */
export function DriveListesi({ klasor, dosya, ictihat }: { klasor: string; dosya?: string; /** The case-law service; the office's own relay when not given. */ ictihat?: IctihatPlug }) {
  const { belgeli, islem, kimlikli } = useOturum();
  const komut = useKomut();
  const plug = useMemo(() => ictihat ?? (kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, kimlikli]);
  const [eklenecek, setEklenecek] = useState<{ id: string; ad: string } | null>(null);
  const [bilgi, setBilgi] = useState("");
  const kok = klasor.trim() ? klasorKimligi(klasor) : "";
  const [yigin, setYigin] = useState<string[]>([]);
  const [ogeler, setOgeler] = useState<BelgeOgesi[] | null>(null);
  const [hata, setHata] = useState<Hata | null>(null);
  const [deneme, setDeneme] = useState(0);
  const [vazgecildi, setVazgecildi] = useState(false);
  const vazgecRef = useRef(false);
  const simdiki = yigin[yigin.length - 1] ?? kok;

  useEffect(() => {
    setYigin([]);
  }, [kok]);

  useEffect(() => {
    if (!belgeli || !simdiki) return;
    let iptal = false;
    setOgeler(null);
    setHata(null);
    setVazgecildi(false);
    vazgecRef.current = false;
    void islem.belgeListesi(simdiki).then((s) => {
      if (iptal || vazgecRef.current) return;
      if (s.ok) setOgeler(s.deger.ogeler);
      else setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
    });
    return () => {
      iptal = true;
    };
  }, [belgeli, simdiki, islem, deneme]);

  const yenidenDene = useCallback(() => setDeneme((n) => n + 1), []);
  // giving up stops this screen from waiting; the answer, when it comes, is dropped
  const vazgec = useCallback(() => {
    vazgecRef.current = true;
    setVazgecildi(true);
  }, []);

  if (!kok) {
    return (
      <p className="muted dy-bel-bos">
        Bu dosyaya Drive klasörü bağlanmamış. {dosya ? <KlasoruSimdiAc dosya={dosya} /> : null}
      </p>
    );
  }
  if (!belgeli) return null;
  const sirali = [...(ogeler ?? [])].sort((a, b) => (a.tur === b.tur ? trKarsilastir(a.ad, b.ad) : a.tur === "klasor" ? -1 : 1));
  return (
    <div className="dy-bel">
      {bilgi ? <p role="status" className="small dy-bel-bos">{bilgi}</p> : null}
      {eklenecek && plug && dosya ? (
        <KararEkle
          plug={plug}
          dosyaNo={dosya}
          baslangicDosya={eklenecek}
          onKapat={() => setEklenecek(null)}
          onEklendi={(k) => setBilgi(`Karar ofis kararlarına eklendi: ${k}.`)}
          emsalaEkle={async (kunye) => alindi(await komut.calistir("emsalEkle", { dosya, kunye, not: eklenecek.ad }))}
        />
      ) : null}
      {hata ? (
        <div className="dy-bel-bos">
          <p role="alert">{hataMetni(hata.kod, hata.p)}</p>
          <button type="button" className="btn sm" onClick={yenidenDene}>Yeniden dene</button>
        </div>
      ) : vazgecildi ? (
        <div className="dy-bel-bos">
          <p role="status">Vazgeçildi.</p>
          <button type="button" className="btn sm" onClick={yenidenDene}>Yeniden dene</button>
        </div>
      ) : ogeler === null ? (
        <BekleSatiri metin="Belgeler okunuyor…" onVazgec={vazgec} sinif="muted dy-bel-bos" />
      ) : (
        <ul className="dy-bel-liste">
          {yigin.length > 0 ? (
            <li className="dy-bel-satir">
              <button type="button" className="dy-bel-ac" onClick={() => setYigin((y) => y.slice(0, -1))}>
                <span className="dy-bel-ad">‹ Üst klasör</span>
              </button>
            </li>
          ) : null}
          {sirali.length === 0 ? <li className="muted dy-bel-bos">Bu klasörde belge yok.</li> : null}
          {sirali.map((o) => (
            <li key={o.id} className="dy-bel-satir">
              {o.tur === "klasor" ? (
                <button type="button" className="dy-bel-ac" onClick={() => setYigin((y) => [...y, o.id])}>
                  <span className="dy-bel-ikon dy-bel-klasor"><Ikon ad="folder" sm /></span>
                  <span className="dy-bel-ad">{o.ad}</span>
                  <span className="dy-bel-not">{tarihMetni(o.degisti)}</span>
                </button>
              ) : (
                <div className="dy-bel-dosya">
                  <a className="dy-bel-ac" href={dosyaAdresi(o.id)} target="_blank" rel="noopener">
                    <span className="dy-bel-ikon"><Ikon ad="file" sm /></span>
                    <span className="dy-bel-ad">{o.ad}</span>
                    <span className="dy-bel-not">{[tarihMetni(o.degisti), boyutMetni(o.boyut)].filter(Boolean).join(" · ")}</span>
                  </a>
                  {plug && dosya ? (
                    <AcilirMenu etiket="Belge işlemleri" ad={`${o.ad} işlemleri`} ikon="more" sinif="btn ghost icon sm">
                      {(kapat) => <MenuOgesi ikon="ictihat" onClick={() => { kapat(); setEklenecek({ id: o.id, ad: o.ad }); }}>İçtihada ekle</MenuOgesi>}
                    </AcilirMenu>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
