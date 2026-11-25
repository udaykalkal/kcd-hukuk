import { useMemo, useState } from "react";
import { liraMetni } from "../../../cekirdek/para";
import { baglamaSecenekleri, eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { useOturum, useSorgu, useKomut } from "../../kancalar";
import { Pencere, SayfaliListe } from "../../ds";
import { YeniMuvekkilFormu } from "../dosya/YeniFormlar";

type Tur = "tahsilat" | "masraf" | "anlasma" | "dosya";
type Sonuc = NonNullable<ReturnType<typeof eslesmemisListesi>>;
type Grup = NonNullable<Sonuc["turler"][Tur]>["gruplar"][number];

const TUR_ADI: Readonly<Record<Tur, string>> = { tahsilat: "Tahsilatlar", masraf: "Masraflar", anlasma: "Anlaşmalar", dosya: "Dosyalar" };
const TURLER: readonly Tur[] = ["tahsilat", "masraf", "anlasma", "dosya"];

/** "1.250,00 TL · 300,00 USD" from kuruş by currency. */
export const tutarMetni = (t: Record<string, number>): string =>
  Object.entries(t).filter(([, k]) => k !== 0).map(([b, k]) => `${liraMetni(k as never)} ${b === "TRY" ? "TL" : b}`).join(" · ");

/** How many rows are not tied, for the badge of the Mali tab. */
export function useEslesmemisSayisi(): number {
  return useSorgu((m) => eslesmemisListesi(m)?.toplamSatir ?? 0);
}

function BaglaPenceresi({ tur, grup, onKapat }: { tur: Tur; grup: Grup; onKapat: () => void }) {
  const komut = useKomut();
  const secenekler = useSorgu(baglamaSecenekleri);
  const [ara, setAra] = useState("");
  const [muvekkil, setMuvekkil] = useState("");
  const [dosya, setDosya] = useState("");
  const aday = useMemo(() => {
    const a = ara.trim().toLocaleLowerCase("tr");
    return secenekler.filter((s) => a === "" || `${s.ad} ${s.no}`.toLocaleLowerCase("tr").includes(a)).slice(0, 50);
  }, [secenekler, ara]);
  const sec = secenekler.find((s) => s.no === muvekkil);
  const toplam = tutarMetni(grup.toplam);
  return (
    <Pencere baslik="Müvekkile bağla" altBaslik={grup.etiket === "" ? "(adsız)" : grup.etiket} onKapat={onKapat} boyut="dar" disKapatir={false}>
      <p className="small">{grup.satir} satır{toplam !== "" ? ` · ${toplam}` : ""} bu müvekkile bağlanacak.</p>
      <label className="small" htmlFor="eb-ara">Müvekkil ara</label>
      <input id="eb-ara" className="input" value={ara} onChange={(e) => setAra(e.target.value)} />
      <label className="small" htmlFor="eb-muv">Müvekkil</label>
      <select id="eb-muv" className="select" value={muvekkil} onChange={(e) => { setMuvekkil(e.target.value); setDosya(""); }}>
        <option value="">Seçin</option>
        {aday.map((s) => <option key={s.no} value={s.no}>{s.ad} · {s.no}</option>)}
      </select>
      {tur !== "dosya" && sec ? (
        <>
          <label className="small" htmlFor="eb-dosya">Dosya</label>
          <select id="eb-dosya" className="select" value={dosya} onChange={(e) => setDosya(e.target.value)}>
            <option value="">Dosya seçmeden</option>
            {sec.dosyalar.map((d) => <option key={d.no} value={d.no}>{d.ad}</option>)}
          </select>
        </>
      ) : null}
      <div className="form-alt">
        <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
        <button type="button" className="btn primary" disabled={muvekkil === "" || komut.calisiyor} onClick={() => {
          void komut.calistir("kayitMuvekkileBagla", { tur, kayitNolar: grup.satirlar.map((s) => s.kayitNo), muvekkil, ...(dosya !== "" ? { dosya } : {}) }).then((y) => { if (y && y.yanit.durum !== "reddedildi") onKapat(); });
        }}>Bağla</button>
      </div>
    </Pencere>
  );
}

function YeniPenceresi({ tur, grup, onKapat }: { tur: Tur; grup: Grup; onKapat: () => void }) {
  const komut = useKomut();
  return (
    <Pencere baslik="Yeni müvekkil oluştur" altBaslik={`${grup.satir} satır bu müvekkile bağlanacak`} onKapat={onKapat} boyut="dar" disKapatir={false}>
      <YeniMuvekkilFormu adOn={grup.etiket} onKapat={onKapat} onBitti={({ etkinlik }) => {
        const no = etkinlik?.split(" · ")[1]?.trim() ?? "";
        if (no === "") { onKapat(); return; }
        void komut.calistir("kayitMuvekkileBagla", { tur, kayitNolar: grup.satirlar.map((s) => s.kayitNo), muvekkil: no }).finally(onKapat);
      }} />
    </Pencere>
  );
}

function GrupSatiri({ tur, g, yazabilir }: { tur: Tur; g: Grup; yazabilir: boolean }) {
  const komut = useKomut();
  const [acik, setAcik] = useState<"bagla" | "yeni" | null>(null);
  const [satirlar, setSatirlar] = useState(false);
  const toplam = tutarMetni(g.toplam);
  return (
    <li className="ayar-satir">
      <div>
        <strong>{g.etiket === "" ? "(adsız)" : g.etiket}</strong> · {g.satir} satır{toplam !== "" ? ` · ${toplam}` : ""}{g.yillar.length > 0 ? ` · ${g.yillar.join(", ")}` : ""}
        {g.oneri ? <span className="chip" aria-label="Öneri"> Öneri: {g.oneriAdi ?? g.oneri.muvekkil} ({g.oneri.muvekkil}) · {g.oneri.aciklama}</span> : null}
      </div>
      <div className="ayar-eylemler">
        {yazabilir ? (
          <>
            <button type="button" className="btn" onClick={() => setAcik("bagla")}>Müvekkile bağla</button>
            {g.oneri ? <button type="button" className="btn" disabled={komut.calisiyor} onClick={() => void komut.calistir("kayitMuvekkileBagla", { tur, kayitNolar: g.satirlar.map((s) => s.kayitNo), muvekkil: g.oneri?.muvekkil ?? "" })}>Öneriyi kabul et</button> : null}
            <button type="button" className="btn" onClick={() => setAcik("yeni")}>Yeni müvekkil oluştur</button>
          </>
        ) : null}
        <button type="button" className="btn ghost" aria-expanded={satirlar} onClick={() => setSatirlar(!satirlar)}>{satirlar ? "Satırları gizle" : "Satırları göster"}</button>
      </div>
      {satirlar ? (
        <table className="ayar-tablo" aria-label={`${g.etiket} satırları`}>
          <thead><tr><th scope="col">Kayıt</th><th scope="col">Tarih</th><th scope="col">Açıklama</th><th scope="col" className="sag">Tutar</th><th scope="col">Dosya</th></tr></thead>
          <tbody>{g.satirlar.map((s) => <tr key={s.kayitNo}><td>{s.kayitNo}</td><td>{s.tarih ?? ""}</td><td>{s.aciklama ?? ""}</td><td className="sag">{tutarMetni(s.tutar)}</td><td>{s.dosya ?? ""}</td></tr>)}</tbody>
        </table>
      ) : null}
      {acik === "bagla" ? <BaglaPenceresi tur={tur} grup={g} onKapat={() => setAcik(null)} /> : null}
      {acik === "yeni" ? <YeniPenceresi tur={tur} grup={g} onKapat={() => setAcik(null)} /> : null}
    </li>
  );
}

/**
 * The rows that are not tied to a müvekkil, grouped by the name typed in them, per kind: a summary line, then each group with its
 * count, total and years, the program's suggestion when it has exactly one, and the ways to tie it. Only a person who may write
 * sees the actions; a reader sees the list. Rows leave the list the moment they are tied.
 */
export function Eslesmemis({ yazabilir, tur: yalniz }: { yazabilir?: boolean; tur?: Tur }) {
  const o = useOturum();
  const s = useSorgu(eslesmemisListesi);
  const yaz = yazabilir ?? o.profil !== null;
  if (!s) return <p className="small muted">Önce tablolara bağlanın.</p>;
  const turler = TURLER.filter((t) => (yalniz ? t === yalniz : true) && s.turler[t]);
  if (turler.length === 0) return <p role="status" className="small">Eşleşmemiş kayıt yok.</p>;
  return (
    <div className="ayar-sekme-g" aria-label="Eşleşmemiş kayıtlar">
      <p role="status" className="small">{s.toplamSatir} satır müvekkile bağlı değil. Para satırları yalnız kesin olduğunda bağlanır; kalanlar yazıldığı adla durur.</p>
      {turler.map((t) => {
        const v = s.turler[t];
        if (!v) return null;
        const top = tutarMetni(v.toplam);
        return (
          <section key={t} aria-label={`Eşleşmemiş ${TUR_ADI[t]}`}>
            <h4>{TUR_ADI[t]} · {v.satir} satır{top !== "" ? ` · ${top}` : ""}</h4>
            <SayfaliListe etiket={`Eşleşmemiş ${TUR_ADI[t]}`} ogeler={v.gruplar} metin={(g) => g.etiket} satirlar={(sayfa) => (
              <ul className="set-list" aria-label={`Eşleşmemiş ${TUR_ADI[t]} grupları`}>{sayfa.map((g) => <GrupSatiri key={g.etiket} tur={t} g={g} yazabilir={yaz} />)}</ul>
            )} />
          </section>
        );
      })}
    </div>
  );
}
