import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { belgeIstegi, type BelgeIs, type BelgeIstegiSonuc } from "../../../servis/belgeIstegi";

const IS: BelgeIs[] = ["cevap", "rapor", "yaz"];
const AD: Record<BelgeIs, string> = { cevap: "Sor", rapor: "Rapor", yaz: "Yaz" };

export function AgentKutu({
  deneme,
  simdi,
  kim,
  dosya,
  acik,
  onHazir,
}: {
  deneme: boolean;
  simdi: string;
  kim: string;
  dosya?: { kayitNo?: string; muvekkil?: string; tur?: string; karsi?: string; mahkeme?: string; esas?: string; konu?: string };
  acik?: { ad: string; metin: string };
  onHazir?: (is: BelgeIs, soru: string) => void;
}) {
  const [yazi, setYazi] = useState("");
  const [onay, setOnay] = useState(false);
  const [bekleyen, setBekleyen] = useState<BelgeIs | null>(null);
  const [sonuc, setSonuc] = useState<BelgeIstegiSonuc | null>(null);

  function calistir(is: BelgeIs, devam = onay) {
    const cevap = belgeIstegi({
      is,
      soru: yazi,
      belgeler: [],
      onay: devam,
      deneme,
      simdi,
      kim,
      ...(dosya ? { dosya } : {}),
      ...(acik ? { acikBelge: acik } : {}),
    });
    if (cevap.durum === "sor") {
      setBekleyen(is);
      setSonuc(cevap);
      return;
    }
    setBekleyen(null);
    setSonuc(cevap);
    if (cevap.durum === "hazir") onHazir?.(is, yazi);
  }

  return (
    <div className="composer">
      <label className="sr-only" htmlFor="belge-sor">Dosya sorusu</label>
      <textarea id="belge-sor" className="textarea" rows={2} value={yazi} placeholder="Sorunuzu yazın" onChange={(e) => setYazi(e.target.value)} />
      <p className="small muted">İşaretlenen belge yok. İşaretlenmeyen belge gitmez. Hazırlanan istek ağ çağrısı yapmaz.</p>
      {sonuc?.durum === "sor" && bekleyen ? (
        <div className="dw-ask">
          <p>{sonuc.cumle}</p>
          <div className="btn-row">
            <button type="button" className="btn sm" onClick={() => { setOnay(true); calistir(bekleyen, true); }}>Dosya bilgileriyle devam</button>
            <button type="button" className="btn ghost sm" onClick={() => { setBekleyen(null); setSonuc(null); }}>Vazgeç</button>
          </div>
        </div>
      ) : null}
      {sonuc?.durum === "hazir" ? (
        <div>
          <p>Hazırlandı. Ağ çağrısı yok.</p>
          <p className="small">{sonuc.iz}</p>
          <p className="small">{sonuc.kapsam}</p>
          {sonuc.alintilar.map((a) => <p key={a.metin} className="small">{a.sonuc === "dogrulandi" ? "doğrulandı" : "doğrulanamadı"}</p>)}
        </div>
      ) : null}
      {sonuc?.durum === "red" ? <p className="err">{hataMetni(sonuc.kod, sonuc.p ?? {})}</p> : null}
      <div className="composer-b">
        <span className="small faint">Okunacak belgeler · 0</span>
        <span className="grow" />
        {IS.map((is) => (
          <button key={is} type="button" className="btn sm" onClick={() => calistir(is)}>{AD[is]}</button>
        ))}
      </div>
    </div>
  );
}
