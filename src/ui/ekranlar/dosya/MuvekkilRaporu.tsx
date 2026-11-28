import { useCallback, useState } from "react";
import { Pencere } from "../../ds";
import { KagitYazdir } from "../ortak/KagitYazdir";
import type { RaporBolumu } from "./raporTaslagi";

export interface Antet {
  /** The office's name, then its representative and contact lines, as the office profile holds them. */
  satirlar: readonly string[];
  logo: string;
}

/**
 * "Müvekkil raporu": the case report a client receives, on the office's letterhead. Every part is shown before printing,
 * can be rewritten and switched off; nothing is saved or sent from here.
 */
export function MuvekkilRaporu({ antet, konu, bolumler, muvekkil, avukat, bugunMetni, onKapat }: { antet: Antet; konu: readonly [string, string][]; bolumler: readonly RaporBolumu[]; muvekkil: string; avukat: string; bugunMetni: string; onKapat: () => void }) {
  const [liste, setListe] = useState(() => [...bolumler]);
  const [yazdir, setYazdir] = useState(false);
  const bitti = useCallback(() => setYazdir(false), []);
  const degis = (id: string, y: Partial<RaporBolumu>) => setListe((l) => l.map((b) => (b.id === id ? { ...b, ...y } : b)));
  const giden = liste.filter((b) => b.acik && b.metin.trim() !== "");
  return (
    <Pencere baslik="Müvekkil raporu" onKapat={onKapat} boyut="M" disKapatir={false}>
      <form aria-label="Müvekkil raporu" onSubmit={(e) => { e.preventDefault(); setYazdir(true); }}>
        {antet.satirlar.length === 0 ? <p className="small bad">Antet boş: Ayarlar › Ofis’te büro profiline ad ve adres yazın.</p> : null}
        <p className="small muted">Göndermeden önce her bölümü okuyun. Kapalı ya da boş bölüm kâğıda yazılmaz. İç notlar, görevler ve dava özeti rapora girmez.</p>
        {liste.map((b) => (
          <div key={b.id}>
            <label className="small">
              <input type="checkbox" checked={b.acik} onChange={(e) => degis(b.id, { acik: e.target.checked })} /> {b.baslik}
            </label>
            {b.acik ? <textarea className="textarea" aria-label={b.baslik} rows={Math.min(8, Math.max(3, b.metin.split("\n").length + 1))} value={b.metin} onChange={(e) => degis(b.id, { metin: e.target.value })} /> : null}
          </div>
        ))}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={giden.length === 0}>Yazdır / PDF</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
        </div>
      </form>
      {yazdir ? (
        <KagitYazdir onBitti={bitti}>
          <header className="hk-antet">
            {/^data:image\//.test(antet.logo) ? <img src={antet.logo} alt="" /> : null}
            <div>
              {antet.satirlar.map((s, i) => <p key={`${i}-${s}`} className={i === 0 ? "hk-antet-ad" : ""}>{s}</p>)}
            </div>
          </header>
          <p className="hk-antet-tarih">{bugunMetni}</p>
          <p><strong>Sayın {muvekkil},</strong></p>
          <ul className="hk-yazdir-girdi">
            {konu.map(([ad, d]) => <li key={ad}><span>{ad}</span> <strong>{d}</strong></li>)}
          </ul>
          <p>Dosyanızla ilgili güncel bilgileri aşağıda sunarız.</p>
          {giden.map((b, i) => (
            <section key={b.id}>
              <h2>{i + 1}. {b.baslik}</h2>
              <p className="hk-yazdir-metin">{b.metin.trim()}</p>
            </section>
          ))}
          <div className="hk-imza">
            <p>Saygılarımızla,</p>
            {avukat ? <p><strong>{avukat}</strong></p> : null}
          </div>
          <p className="hk-gizlilik">Bu rapor yalnız muhatabı içindir; avukat–müvekkil gizliliği kapsamındadır. Rapor tarihindeki bilgileri yansıtır; sonuç taahhüdü değildir.</p>
        </KagitYazdir>
      ) : null}
    </Pencere>
  );
}
