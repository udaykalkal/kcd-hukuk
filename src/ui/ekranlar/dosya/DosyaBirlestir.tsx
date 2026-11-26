import { useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { dosyaBirlestirmeAdaylari, dosyaBul, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { dosyaTasinacakSatir } from "../../../oturum/birlestirVeri";
import { birlestirGeriAl, birlestirKos, birlestirOturumu, type BirlestirKosuSonucu } from "../../../servis/birlestirKos";
import { Pencere } from "../../ds";
import { useOturum } from "../../kancalar";

const gercekBekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));
const adi = (r: Record<string, string>): string => [gorunenTaraf(r.muvekkil ?? ""), gorunenTaraf(r.karsi ?? "")].filter(Boolean).join(" – ") || r.konu || r.kayit || "";

/**
 * "Dosyayı birleştir": two dosyalar of the same kind and the same clients become one. The lawyer picks the other dosya and says which one
 * stays; nothing is written until "Evet, birleştir". The dosya that goes is not deleted: it stays in its sheet as "Birleştirildi" and its page
 * says where it went. One "Geri al" takes the whole run back.
 */
export function DosyaBirlestir({ dosya, okuma, onKapat, bekle = gercekBekle }: { dosya: string; okuma: OfisIzgara | null; onKapat: () => void; bekle?: (ms: number) => Promise<void> }) {
  const o = useOturum();
  const adaylar = dosyaBirlestirmeAdaylari(okuma, dosya);
  const bu = dosyaBul(okuma, dosya)?.satir;
  const [diger, setDiger] = useState("");
  const [buKalsin, setBuKalsin] = useState(true);
  const [sor, setSor] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<[number, number]>([0, 0]);
  const [sonuc, setSonuc] = useState<{ s: BirlestirKosuSonucu; kalan: string; giden: string } | null>(null);
  const [geriMesaj, setGeriMesaj] = useState("");
  const durdur = useRef(false);
  const kalan = buKalsin ? dosya : diger;
  const giden = buKalsin ? diger : dosya;
  const bitti = sonuc?.s.tamam === true;

  async function birlestir(): Promise<void> {
    setSor(false);
    setCalisiyor(true);
    setSonuc(null);
    setGeriMesaj("");
    durdur.current = false;
    try {
      const s = await birlestirKos({ oturum: birlestirOturumu(o.islem), tur: "dosya", kalan, giden, satirSayisi: dosyaTasinacakSatir(o.magaza, giden), durdur: () => durdur.current, ilerleme: (yapilan, toplam) => setIlerleme([yapilan, toplam]), bekle });
      setSonuc({ s, kalan, giden });
    } finally {
      setCalisiyor(false);
    }
  }

  async function geriAl(): Promise<void> {
    if (!sonuc) return;
    setCalisiyor(true);
    try {
      const r = await birlestirGeriAl(birlestirOturumu(o.islem), sonuc.s.komutlar, bekle);
      setGeriMesaj(r.hata ? `${r.geriAlinan} / ${sonuc.s.komutlar.length} parça geri alındı; kalanı alınamadı (${r.hata === "bekliyor" ? "bekleme listesinde" : hataMetni(r.hata)}).` : "Geri alındı: iki dosya da eski haline döndü.");
      if (!r.hata) setSonuc(null);
    } finally {
      setCalisiyor(false);
    }
  }

  function sonucMetni(): string {
    if (!sonuc) return "";
    const { s } = sonuc;
    if (s.tamam) return `Birleştirildi: ${sonuc.giden} → ${sonuc.kalan}. ${sonuc.giden} silinmedi, 'Birleştirildi' olarak kaldı.`;
    if (s.hata) return `Birleştirilemedi: ${hataMetni(s.hata.kod, s.hata.p ?? {})}${s.komutlar.length ? ` (${s.komutlar.length} parça yazıldı; iki dosya da çalışır durumda, geri alabilirsiniz.)` : ""}`;
    if (s.beklemede) return "İstek sınırı nedeniyle bir parça bekleme listesinde; Ayarlar › Veri ve bakım bölümünden izleyebilirsiniz.";
    return `Durduruldu: ${s.komutlar.length} parça yazıldı; iki dosya da çalışır durumda. İsterseniz geri alın.`;
  }

  return (
    <Pencere baslik="Dosyayı birleştir" onKapat={onKapat} boyut="M" disKapatir={false}>
      <div aria-label="Dosyayı birleştir">
        {adaylar.length === 0 ? (
          <p className="small muted">{dosya} ile birleştirilebilecek dosya yok. Aynı türde ve aynı müvekkile ait başka bir dosya olmalı.</p>
        ) : (
          <>
            <p className="small muted">{dosya} hangi dosyayla birleşsin? Yalnızca aynı türde ve aynı müvekkile ait dosyalar listelenir. Dosyalardan hiçbiri silinmez.</p>
            <fieldset className="bk-secim" disabled={calisiyor || bitti}>
              <legend>Diğer dosya</legend>
              {adaylar.map((r) => (
                <label key={r.kayit} className="bk-radyo">
                  <input type="radio" name="db-diger" value={r.kayit} checked={diger === r.kayit} onChange={() => setDiger(r.kayit ?? "")} />
                  <span>{r.kayit} · {adi(r)} <span className="muted">({r.durum ?? ""})</span></span>
                </label>
              ))}
            </fieldset>
            {diger ? (
              <fieldset className="bk-secim" disabled={calisiyor || bitti}>
                <legend>Hangisi kalsın?</legend>
                <label className="bk-radyo"><input type="radio" name="db-kalan" checked={buKalsin} onChange={() => setBuKalsin(true)} /><span>{dosya} · {bu ? adi(bu) : ""}</span></label>
                <label className="bk-radyo"><input type="radio" name="db-kalan" checked={!buKalsin} onChange={() => setBuKalsin(false)} /><span>{diger}</span></label>
              </fieldset>
            ) : null}
            {diger ? <p className="small">{giden}, {kalan} dosyasına katılır: duruşmalar, notlar, tahsilat ve diğer kayıtlar {kalan} altında görünür. {giden} silinmez; 'Birleştirildi' olarak kalır. Drive klasörü taşınmaz; bağlantısı {kalan} dosyasının notuna yazılır.</p> : null}
          </>
        )}
        {calisiyor ? <p role="status" className="small muted">Birleştiriliyor… {ilerleme[0]} / {ilerleme[1]}</p> : null}
        {sonuc ? <p role="status" className="small">{sonucMetni()}</p> : null}
        {geriMesaj ? <p role="status" className="small">{geriMesaj}</p> : null}
        <div className="btn-row">
          {bitti ? (
            <>
              <button type="button" className="btn" disabled={calisiyor} onClick={() => void geriAl()}>Geri al</button>
              <a className="btn primary" href={`#dosyalar?k=${encodeURIComponent(sonuc.kalan)}`} onClick={onKapat}>{sonuc.kalan} dosyasına git</a>
            </>
          ) : sor ? (
            <>
              <button type="button" className="btn primary" disabled={calisiyor} onClick={() => void birlestir()}>Evet, birleştir</button>
              <button type="button" className="btn ghost" disabled={calisiyor} onClick={() => setSor(false)}>Vazgeç</button>
            </>
          ) : (
            <>
              {adaylar.length > 0 ? <button type="button" className="btn primary" disabled={!diger || calisiyor || !o.magaza || !o.profil} onClick={() => setSor(true)}>Birleştir…</button> : null}
              {calisiyor ? <button type="button" className="btn ghost" onClick={() => { durdur.current = true; }}>Durdur</button> : <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>}
            </>
          )}
        </div>
      </div>
    </Pencere>
  );
}
