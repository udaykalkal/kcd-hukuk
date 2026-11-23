import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { bekleyenListesi, bekleyenMetni, type BekleyenEylem } from "../../../oturum/bekleyen";
import { useOturum } from "../../kancalar";

const ETIKET: Record<BekleyenEylem, string> = {
  simdiYaz: "Şimdi yaz",
  yenidenDene: "Yeniden dene",
  vazgec: "Vazgeç",
  benimkiniYaz: "Benimkini yaz",
  tablodakiniKoru: "Tablodakini koru",
};

/**
 * The waiting list (K-039…K-043): changes that did not reach the sheet, each with its reason in plain Turkish and the
 * buttons that fit it. Only this person's items on this device can be acted on. Giving up needs a second click.
 */
export function BekleyenPaneli({ simdi }: { simdi: () => number }) {
  const o = useOturum();
  const [onay, setOnay] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const satirlar = bekleyenListesi(o.bekleyen, o.profil?.kisa ?? "", o.cihaz, simdi());
  if (o.bekleyen.length === 0) return null;
  const ilkler = new Map(satirlar.map((s) => [s.id, s]));

  async function yap(e: BekleyenEylem, id: string) {
    setMesaj("");
    if (e === "simdiYaz") await o.islem.bekleyenDene();
    else if (e === "yenidenDene") await o.islem.bekleyenDene(id);
    else if (e === "benimkiniYaz") {
      const y = await o.islem.benimkiniYaz(id);
      if ("kod" in y) setMesaj(hataMetni(y.kod));
    } else if (e === "tablodakiniKoru") {
      const r = await o.islem.tablodakiniKoru(id);
      if (r) setMesaj(hataMetni(r.kod));
    } else if (onay !== id) setOnay(id);
    else {
      setOnay(null);
      const r = await o.islem.bekleyenVazgec([id], true);
      if (r) setMesaj(hataMetni(r.kod));
    }
  }

  return (
    <section className="card" aria-label="Yazılmayı bekleyenler">
      <div className="card-h">
        <h2 className="card-t">Yazılmayı bekleyenler<span className="count">{o.bekleyen.length}</span></h2>
      </div>
      <div className="card-b">
        {!o.bekleyenKalici ? <p role="alert" className="small bad">Bu liste yalnız bu sayfanın belleğinde. Sayfayı kapatmayın.</p> : null}
        <ul className="set-list">
          {satirlar.map((s, i) => (
            <li key={`${s.id}-${i}`} className="set-row">
              <span className="set-n">{s.kayitNo} · {s.alan}{s.yeniDeger ? ` → ${s.yeniDeger}` : ""}</span>
              <span className="set-status">{s.nedenMetni}</span>
              {ilkler.get(s.id) === s || s.eylemler.length === 0
                ? s.eylemler.map((e) => (
                    <button key={e} type="button" className="btn ghost sm" onClick={() => void yap(e, s.id)}>
                      {e === "vazgec" && onay === s.id ? "Emin misiniz? Bir kez daha basın" : ETIKET[e]}
                    </button>
                  ))
                : null}
            </li>
          ))}
        </ul>
        {mesaj ? <p role="alert" className="small bad">{mesaj}</p> : null}
        <button type="button" className="btn ghost sm" onClick={() => void navigator.clipboard?.writeText(bekleyenMetni(o.bekleyen, simdi()))}>Listeyi kopyala</button>
      </div>
    </section>
  );
}

/** The end-of-session dialog (K-040): changes are still waiting when Çıkış, a change of person or a disconnect was asked. */
export function OturumSonuDialog() {
  const o = useOturum();
  const [ikinci, setIkinci] = useState(false);
  const s = o.oturumSonu;
  if (!s) return null;

  async function kapat() {
    if (!ikinci) {
      setIkinci(true);
      return;
    }
    setIkinci(false);
    if (o.oturumSonuIslem === "cikis") await o.islem.cikisYap({ onay: true });
    else if (o.oturumSonuIslem === "profil") await o.islem.profiliDegistir({ onay: true });
    else o.islem.baglantiyiKes({ onay: true });
  }

  return (
    <div className="scrim">
      <div className="cmd" role="dialog" aria-label="Oturum sonu">
        <h3>Tabloya yazılmamış {s.n} değişiklik var</h3>
        <ul>
          {s.satirlar.map((x, i) => (
            <li key={`${x.id}-${i}`}>{x.kayitNo} · {x.alan} — {x.nedenMetni}</li>
          ))}
          {s.formlar.map((f) => (
            <li key={f.ad}>{f.ad}</li>
          ))}
        </ul>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => { setIkinci(false); o.islem.oturumSonuIptal(); }}>Forma dön</button>
          <button type="button" className="btn" onClick={() => void kapat()}>{ikinci ? "Emin misiniz? Kaybolur ve geri getirilemez." : "Vazgeç ve kapat"}</button>
        </div>
      </div>
    </div>
  );
}
