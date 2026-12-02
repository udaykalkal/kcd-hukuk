import { useState } from "react";
import { kurusOku, liraMetni } from "../../../cekirdek/para";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { metindenAdaylar, type MetindenAday, type OranGetir, type YayinFarki } from "../../../servis/resmiOran";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { useKomut } from "../../kancalar";
import { useToast } from "../../ds";

type Aday = MetindenAday;

/** The amount as the table writes it ("53919,68" in, "53.919,68 ₺" out). */
function tutarMetni(b: number): string {
  const k = kurusOku(b.toFixed(2).replace(".", ","));
  return k.ok ? `${liraMetni(k.deger)} ₺` : String(b);
}

/**
 * "Metinden tablo adaylarını çıkar" in the publication review: the rows the program can read out of the source's own text, each
 * beside the words it was read from. A row is written only by "Onayla", through the same command the table page uses.
 */
export function MetindenAdaylar({ yayin, getir, gorunum }: { yayin: YayinFarki; getir: OranGetir; gorunum: readonly TabloGorunumu[] }) {
  const komut = useKomut();
  const [bakiyor, setBakiyor] = useState(false);
  const [adaylar, setAdaylar] = useState<Aday[] | null>(null);
  const [ileti, setIleti] = useState("");
  const bildir = useToast();
  const [yoksayilan, setYoksayilan] = useState<ReadonlySet<string>>(new Set());
  const anahtar = (x: Aday): string => `${x.tablo}|${x.satir.a}|${x.satir.b}`;

  async function cikar() {
    setBakiyor(true);
    setIleti("");
    setYoksayilan(new Set());
    const g = await metindenAdaylar(getir, yayin.tablo);
    setAdaylar(g);
    setIleti(g === null ? "Aday çıkarılamadı. Yönetici girişi ve kaynak bağlantısı gerekir." : g.length === 0 ? "Bu yayın için otomatik aday çıkarılamıyor. Değeri yayından okuyup Resmî tablolar sayfasından girin." : "");
    setBakiyor(false);
  }
  async function onayla(x: Aday) {
    const y = await komut.calistir("resmiTabloSatirEkle", { tablo: x.tablo, a: x.satir.a, b: x.satir.b.toFixed(2).replace(".", ","), kaynak: `Metinden: “${x.kaynakMetni}”` });
    if (alindi(y)) { setIleti(""); bildir({ metin: kaydedildi(y) ? "Onaylanan değer kaydedildi." : "Kayıt yazılmayı bekliyor.", tur: kaydedildi(y) ? "tamam" : "bilgi" }); }
    else setIleti("Değer kaydedilemedi. Aynı dönem için bir değer zaten kayıtlı olabilir; Resmî tablolar sayfasına bakın.");
    if (alindi(y)) setYoksayilan((s) => new Set(s).add(anahtar(x)));
  }
  const gorunen = (adaylar ?? []).filter((x) => !yoksayilan.has(anahtar(x)));
  return (
    <div className="mn-kutu">
      <button type="button" className="btn" disabled={bakiyor} onClick={() => void cikar()}>Metinden tablo adaylarını çıkar</button>
      {bakiyor ? <p role="status" className="small">Kaynak metni okunuyor…</p> : null}
      {!bakiyor && ileti ? <p role="status" className="small">{ileti}</p> : null}
      {gorunen.length > 0 ? (
        <ul className="set-list mn-liste" aria-label="Metinden çıkan adaylar">
          {gorunen.map((x) => (
            <li key={anahtar(x)} className="set-row">
              <span className="set-n">{gorunum.find((t) => t.tanim.ad === x.tablo)?.tanim.baslik ?? x.tablo}</span>
              <span className="set-status"><span className="mn-donem">{x.satir.a.replace(/(\d{4})-(\d{2})-(\d{2})/g, "$3.$2.$1")}</span> · <span className="mn-tutar">{tutarMetni(x.satir.b)}</span></span>
              <q className="small mn-alinti">{x.kaynakMetni}</q>
              {/^https:\/\//.test(x.kaynakAdresi) ? <a className="small" href={x.kaynakAdresi} target="_blank" rel="noopener noreferrer">Kaynağı aç</a> : null}
              <button type="button" className="btn sm" disabled={komut.calisiyor} aria-label={`Onayla: ${x.satir.a}`} onClick={() => void onayla(x)}>Onayla</button>
              <button type="button" className="btn ghost sm" aria-label={`Yoksay: ${x.satir.a}`} onClick={() => setYoksayilan((s) => new Set(s).add(anahtar(x)))}>Yoksay</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
