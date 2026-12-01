import { useState } from "react";
import { kurusOku, liraMetni } from "../../../cekirdek/para";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import type { OranGetir, YayinFarki } from "../../../servis/resmiOran";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { useKomut } from "../../kancalar";

/** One row the relay read out of a source's text, with the words it was read from (contract C-4.6). */
interface Aday {
  tablo: string;
  satir: { a: string; b: number };
  kaynakMetni: string;
  kaynakAdresi: string;
}

/**
 * Asks the relay what rows the text of one source holds. `null`: no usable answer (not a yönetici, no relay, a broken answer);
 * `[]`: the source has no reader or the reader is not sure. Nothing is written here.
 */
async function adaylariIste(getir: OranGetir, tablo: string): Promise<Aday[] | null> {
  try {
    const y = await getir("/aktarici/oran/metinden-adaylar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tablo }) }); // katman: baslik-degil
    if (y.status !== 200) return null;
    const g = (await y.json()) as unknown;
    if (!Array.isArray(g)) return null;
    return g.flatMap((x): Aday[] => {
      const r = x as Partial<Aday> | null;
      const a = r?.satir?.a;
      const b = r?.satir?.b;
      return r && typeof r.tablo === "string" && typeof a === "string" && typeof b === "number" && Number.isFinite(b) && typeof r.kaynakMetni === "string"
        ? [{ tablo: r.tablo, satir: { a, b }, kaynakMetni: r.kaynakMetni, kaynakAdresi: typeof r.kaynakAdresi === "string" ? r.kaynakAdresi : "" }]
        : [];
    });
  } catch {
    return null;
  }
}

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
  const [yoksayilan, setYoksayilan] = useState<ReadonlySet<string>>(new Set());
  const anahtar = (x: Aday): string => `${x.tablo}|${x.satir.a}|${x.satir.b}`;

  async function cikar() {
    setBakiyor(true);
    setIleti("");
    setYoksayilan(new Set());
    const g = await adaylariIste(getir, yayin.tablo);
    setAdaylar(g);
    setIleti(g === null ? "Aday çıkarılamadı. Yönetici girişi ve kaynak bağlantısı gerekir." : g.length === 0 ? "Bu yayın için otomatik aday çıkarılamıyor. Değeri yayından okuyup Resmî tablolar sayfasından girin." : "");
    setBakiyor(false);
  }
  async function onayla(x: Aday) {
    const y = await komut.calistir("resmiTabloSatirEkle", { tablo: x.tablo, a: x.satir.a, b: x.satir.b.toFixed(2).replace(".", ","), kaynak: `Metinden: “${x.kaynakMetni}”` });
    setIleti(alindi(y) ? (kaydedildi(y) ? "Onaylanan değer kaydedildi." : "Kayıt yazılmayı bekliyor.") : "Değer kaydedilemedi. Aynı dönem için bir değer zaten kayıtlı olabilir; Resmî tablolar sayfasına bakın.");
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
