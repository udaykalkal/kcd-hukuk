import { useState } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gundemIlgili, type GundemDosya } from "../../../alan/hukuk/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { gazeteGetir, type GazeteMadde } from "../../../servis/gazete";

function gunYaz(iso: string): string {
  const [yil, ay, gun] = iso.split("-");
  if (!yil || !ay || !gun) return iso;
  return `${gun}.${ay}.${yil}`;
}

function acikDosyalar(okuma: OfisIzgara | null): GundemDosya[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  const satir = (tur: string, liste: Record<string, string>[]): GundemDosya[] =>
    liste.map((s) => ({ kayitNo: s.kayit ?? "", konu: s.konu ?? s.konuMetni ?? "", tur, durum: s.durum ?? "" }));
  return [
    ...satir("dava", davaSatirlari(okuma.davalar, emekli)),
    ...satir("icra", icraSatirlari(okuma.icra, emekli)),
    ...satir("sorusturma", sorusturmaSatirlari(okuma.sorusturma, emekli)),
    ...satir("arabuluculuk", arabuluculukSatirlari(okuma.arabuluculuk, emekli)),
  ];
}

export function Gundem({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const [faz, setFaz] = useState<"bos" | "okunuyor" | "hazir" | "hata">("bos");
  const [maddeler, setMaddeler] = useState<GazeteMadde[]>([]);
  const [tarih, setTarih] = useState("");
  const [hata, setHata] = useState("");
  const dosyalar = acikDosyalar(okuma);

  async function yenile() {
    setFaz("okunuyor");
    const sonuc = await gazeteGetir(bugun(simdi), import.meta.env.DEV);
    if (!sonuc.ok) {
      setHata(sonuc.metin);
      setFaz("hata");
      return;
    }
    setTarih(sonuc.tarih);
    setMaddeler(sonuc.maddeler);
    setFaz("hazir");
  }

  return (
    <section className="card sh">
      <div className="card-h">
        <h3 className="card-t">Gündem</h3>
        <button type="button" className="btn ghost sm" onClick={() => void yenile()} disabled={faz === "okunuyor"}>Yenile</button>
      </div>
      <div className="card-b">
        <p className="small faint">Kaynak Resmî Gazete. İstenen yalnız günün sayısıdır. Dosya adı ve müvekkil adı gitmez. İlan bölümü listelenmez.</p>
        {faz === "bos" ? <p>Bugünün Resmî Gazete sayısı henüz okunmadı.</p> : null}
        {faz === "okunuyor" ? <p>Resmî Gazete okunuyor.</p> : null}
        {faz === "hata" ? <p className="err" role="status">{hata}</p> : null}
        {faz === "hazir" && maddeler.length === 0 ? <p>{gunYaz(tarih)} sayısında yürütme veya yargı başlığı seçilemedi.</p> : null}
        {faz === "hazir" && maddeler.length > 0 ? (
          <ul>
            {maddeler.map((m) => {
              const ilgili = gundemIlgili({ konular: m.konular }, dosyalar);
              return (
                <li key={m.id}>
                  <span className="small muted">{gunYaz(m.tarih)} · {m.bolum} · {m.tur}</span>
                  <div>{m.baslik}</div>
                  {ilgili.length > 0 ? <span className="small">Konu sözcüğü örtüşen dosya: {ilgili.join(", ")}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
