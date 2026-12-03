import { useCallback, useEffect, useRef, useState } from "react";
import { turKur } from "../../../alan/asistan/sorgular";
import { type HataKodu } from "../../../cekirdek/hata";
import { Pencere } from "../../ds";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { KagitYazdir } from "../ortak/KagitYazdir";
import type { RaporBolumu } from "./raporTaslagi";
import { raporSorusu, raporYanitiCoz } from "./raporYazim";
import { YanitSatiri } from "../asistan/YanitKartlari";
import { BekleyenYanit } from "../asistan/YanitKartlari";
import { goruntuAdi } from "./goruntuAdi";
/** The office's name on the letterhead and under the signature. */
const BURO_ADI = "Kolan Coşkuner Doğan Hukuk";
/** The foot of the letterhead (owner, 28.11.2026). */
const ALT_BILGI = ["Vişnezade Mah. Süleyman Seba Cad. Abacı Latif Sok. No: 20/4, 34357 Beşiktaş / İstanbul", "+90 212 269 24 71 · info@kolancoskuner.av.tr", "www.kolancoskuner.av.tr"];

/**
 * The next date of the report as the "Sıradaki önemli tarih" box says it: only the date (with the hour of a hearing) and the step it is for.
 * Reads the first line of the "Önümüzdeki Aşamalar ve Tarihler" text ("Duruşma: 12.12.2026 saat 10:00." or "Beyan süresi: son gün 14.12.2026.");
 * a line written by hand in another shape is shown whole, with no step.
 */
function sonrakiTarih(satir: string): { tarih: string; adim: string } | null {
  if (!satir) return null;
  const m = /^(.*?):\s*(son gün\s+)?(\d{2}\.\d{2}\.\d{4})(?:\s+saat\s+(\d{1,2}:\d{2}))?\.?$/i.exec(satir);
  if (!m) return { tarih: satir, adim: "" };
  return { tarih: `${m[3]}${m[4] ? ` saat ${m[4]}` : ""}`, adim: `${m[1]}${m[2] ? " · son gün" : ""}` };
}

export interface Antet {
  /** The office's name, then its representative and contact lines, as the office profile holds them. */
  satirlar: readonly string[];
  logo: string;
}

/**
 * "Müvekkil raporu": the case report a client receives, on the office's letterhead. Every part is shown before printing,
 * can be rewritten and switched off; nothing is saved or sent from here.
 */
export function MuvekkilRaporu({ antet, konu, bolumler, muvekkil, avukat, bugunMetni, onKapat, yazdirt, yetkili, avukatlar = [], referans = "" }: { /** The office's file number, printed as the report's reference. */ referans?: string; /** The office's lawyers, to pick the signature from. */ avukatlar?: readonly string[]; /** The contact person the client record names, if any. */ yetkili?: string; /** Asks the office's model; absent when none is set up. */ yazdirt?: (soru: string, akis: { parca: (p: string) => void; sinyal: AbortSignal }) => Promise<{ metin: string; /** The office role that answered ("Hızlı"), for the line under the answer. */ rol?: string; /** A later model of the role answered. */ yedek?: boolean; /** Names of what was read, when anything was. */ okunan?: readonly string[] } | { hata: string; kod?: HataKodu; p?: Record<string, string> }>; antet: Antet; konu: readonly [string, string][]; bolumler: readonly RaporBolumu[]; muvekkil: string; avukat: string; bugunMetni: string; onKapat: () => void }) {
  const [ayrinti, setAyrinti] = useState(false);
  const [liste, setListe] = useState(() => [...bolumler]);
  const [yazdir, setYazdir] = useState(false);
  // the name under "Saygılarımızla": the file's lawyer to start with, any other, or whatever is typed (empty leaves it out)
  const [imza, setImza] = useState(avukat);
  // a company is addressed through a person: the contact of the record first, and the line can always be rewritten
  const ad = goruntuAdi(muvekkil);
  const secenekler = [...(yetkili?.trim() ? [`Sayın ${yetkili.trim()},`] : []), `Sayın ${ad},`, "Sayın Yetkili,"];
  const [hitap, setHitap] = useState(secenekler[0] as string);
  const [antetTuru, setAntetTuru] = useState<"buro" | "profil">("buro");
  const [yaziyor, setYaziyor] = useState(false);
  const [onceki, setOnceki] = useState<RaporBolumu[] | null>(null);
  const [not, setNot] = useState("");
  const [hataKodu, setHataKodu] = useState<{ kod: HataKodu; p?: Record<string, string> } | null>(null);
  const [akan, setAkan] = useState("");
  const [gecen, setGecen] = useState(0);
  const [satir, setSatir] = useState<{ rol: string | null; yedek: boolean; okunan: readonly string[]; sn: number } | null>(null);
  const durdurucu = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!yaziyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [yaziyor]);

  async function asistanlaYaz() {
    if (!yazdirt) return;
    // the one function that decides every turn: the client report is answered into the report's own fields, in one shot
    const karar = turKur({ yer: "muvekkilRaporu", dosya: { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 }, belge: null, secimVar: false, is: "sor", kaynak: { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] }, sablon: null, sabitEfor: "", yazi: "" });
    if (!karar.izinli) return setNot(karar.eksik);
    const basladi = Date.now();
    setSatir(null);
    setYaziyor(true);
    setNot("");
    setHataKodu(null);
    setAkan("");
    const kes = new AbortController();
    durdurucu.current = kes;
    const y = await yazdirt(raporSorusu(liste, konu), { parca: (p) => setAkan((a) => a + p), sinyal: kes.signal });
    durdurucu.current = null;
    setAkan("");
    setYaziyor(false);
    if (kes.signal.aborted) return setNot("Durduruldu. Metin değişmedi.");
    if ("hata" in y) {
      if (y.kod) return setHataKodu({ kod: y.kod, ...(y.p ? { p: y.p } : {}) });
      return setNot(y.hata);
    }
    const yeni = raporYanitiCoz(y.metin);
    if (Object.keys(yeni).length === 0) return setNot("Yanıt bölümlere ayrılamadı. Yeniden deneyin.");
    setOnceki(liste);
    setListe(liste.map((b) => (yeni[b.id] ? { ...b, metin: yeni[b.id] as string, acik: true } : b)));
    setSatir({ rol: y.rol ?? null, yedek: y.yedek === true, okunan: y.okunan ?? [], sn: Math.max(0, Math.round((Date.now() - basladi) / 1000)) });
    setNot("Asistan yazdı. Her bölümü okuyup düzeltin; gönderilen metinden siz sorumlusunuz.");
  }
  const bitti = useCallback(() => setYazdir(false), []);
  const degis = (id: string, y: Partial<RaporBolumu>) => setListe((l) => l.map((b) => (b.id === id ? { ...b, ...y } : b)));
  const giden = liste.filter((b) => b.acik && b.metin.trim() !== "");
  const deger = (ad: string) => konu.find((x) => x[0] === ad)?.[1] ?? "";
  const konuSatiri = [konu[0]?.[0] !== "Müvekkil" ? konu[0]?.[1] : "", deger("Dosya no") ? `${deger("Dosya no")} sayılı dosya` : ""].filter(Boolean).join(", ");
  // what the client looks for first: the next date and the step it belongs to, taken from the section the lawyer approved
  const siradakiSatirlar = (giden.find((b) => b.id === "siradaki")?.metin ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
  const siradakiOne = sonrakiTarih(siradakiSatirlar[0] ?? "");
  // section 3 does not repeat the sentence of the box; with nothing else to say it is not printed
  const basilan = giden
    .map((b) => (b.id === "siradaki" && siradakiOne ? { ...b, metin: siradakiSatirlar.slice(1).join("\n") } : b))
    .filter((b) => b.metin.trim() !== "");
  return (
    <Pencere baslik="Müvekkil raporu" onKapat={onKapat} boyut="M" disKapatir={false}>
      <form aria-label="Müvekkil raporu" onSubmit={(e) => { e.preventDefault(); setYazdir(true); }}>
        <label className="small" htmlFor="mr-hitap">Kime (hitap)</label>
        <input id="mr-hitap" className="input" value={hitap} onChange={(e) => setHitap(e.target.value)} />
        <div className="mr-sira" role="group" aria-label="Hitap seçenekleri">
          {/* the greeting is chosen once: one quiet link offers the other form (point 9) */}
          {secenekler.filter((x) => x !== hitap).slice(0, 1).map((x) => <button key={x} type="button" className="btn link" onClick={() => setHitap(x)}>{x.replace(/,$/, "")}</button>)}
        </div>
        <label className="small" htmlFor="mr-antet">Antet</label>
        <select id="mr-antet" className="select" value={antetTuru} onChange={(e) => setAntetTuru(e.target.value as "buro" | "profil")}>
          <option value="buro">{BURO_ADI}</option>
          <option value="profil">Büro profilindeki yazı</option>
        </select>
        {antetTuru === "profil" && antet.satirlar.length === 0 ? <p className="small bad">Antet boş: Ayarlar › Ofis’te büro profiline ad ve adres yazın.</p> : null}
        <p className="small muted">Göndermeden önce her bölümü okuyun. <button type="button" className="btn link" aria-expanded={ayrinti} onClick={() => setAyrinti(!ayrinti)}>Ayrıntı</button>{ayrinti ? " Kapalı ya da boş bölüm kâğıda yazılmaz. İç notlar, görevler ve dava özeti rapora girmez." : null}</p>
        {yazdirt ? (
          <div className="mr-sira">
            <button type="button" className="btn" disabled={yaziyor} onClick={() => void asistanlaYaz()}>Asistanla yaz</button>
            {onceki && !yaziyor ? <button type="button" className="btn ghost" onClick={() => { setListe(onceki); setOnceki(null); setNot(""); setSatir(null); }}>Önceki metne dön</button> : null}
          </div>
        ) : null}
        {yaziyor ? <BekleyenYanit akan={akan} dusunuyor={false} gecen={gecen} onDurdur={() => durdurucu.current?.abort()} /> : null}
        {hataKodu ? <ModelHataKarti kod={hataKodu.kod} p={hataKodu.p} onYeniden={() => void asistanlaYaz()} /> : null}
        {not ? <p className="small" role="status">{not}</p> : null}
        {satir && !yaziyor ? <YanitSatiri okunan={satir.okunan} rol={satir.rol ?? ""} yedek={satir.yedek} sn={satir.sn} bos="Yalnız raporun kendi bilgileri gitti" /> : null}
        {liste.map((b) => (
          <div key={b.id}>
            <label className="small">
              <input type="checkbox" checked={b.acik} onChange={(e) => degis(b.id, { acik: e.target.checked })} /> {b.baslik}
            </label>
            {b.acik ? <textarea className="textarea" aria-label={b.baslik} rows={Math.min(8, Math.max(3, b.metin.split("\n").length + 1))} value={b.metin} onChange={(e) => degis(b.id, { metin: e.target.value })} /> : null}
          </div>
        ))}
        <label className="small" htmlFor="mr-imza">İmza (“Saygılarımızla” altına; boş bırakılabilir)</label>
        <textarea id="mr-imza" className="textarea" rows={2} value={imza} onChange={(e) => setImza(e.target.value)} />
        {avukatlar.length > 0 ? (
          <div className="mr-sira" role="group" aria-label="İmza seçenekleri">
            {avukatlar.map((x) => <button key={x} type="button" className="btn ghost sm" aria-pressed={imza === x} onClick={() => setImza(x)}>{x}</button>)}
          </div>
        ) : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={giden.length === 0}>Yazdır / PDF</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
      {yazdir ? (
        <KagitYazdir onBitti={bitti} sinif="hk-rapor">
          {antetTuru === "buro" ? (
            <header className="hk-antet-buro" aria-label={BURO_ADI}>
              <p className="hk-antet-isim">KOLAN COŞKUNER DOĞAN</p>
              <p className="hk-antet-alani"><span>HUKUK</span><span>LAW</span></p>
            </header>
          ) : (
            <header className="hk-antet">
              {/^data:image\//.test(antet.logo) ? <img src={antet.logo} alt="" /> : null}
              <div>
                {antet.satirlar.map((s, i) => <p key={`${i}-${s}`} className={i === 0 ? "hk-antet-ad" : ""}>{s}</p>)}
              </div>
            </header>
          )}
          <div className="hk-r-icerik">
          <div className="hk-r-ust">
            <p className="hk-r-gizli">Gizli · Avukat–Müvekkil Gizliliğine Tabidir</p>
            <p>İstanbul, {bugunMetni}{referans ? <><br />Referansımız: {referans}</> : null}</p>
          </div>
          <div className="hk-r-alici">
            <p><strong>{ad}</strong></p>
          </div>
          <h1 className="hk-r-baslik">Dosya Durum Raporu</h1>
          {konuSatiri ? <p className="hk-r-konu">Konu: {konuSatiri} hakkında bilgilendirme</p> : null}
          <dl className="hk-r-kunye">
            {konu.map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{k === "Müvekkil" ? goruntuAdi(d) : d}</dd></div>)}
          </dl>
          {hitap.trim() ? <p>{hitap.trim()}</p> : null}
          <p className="hk-r-metin">Büromuz tarafından takip edilen yukarıda bilgileri yazılı dosyanızın bugün itibarıyla ulaştığı aşamayı bilgilerinize sunarız.</p>
          {siradakiOne ? <div className="hk-r-one"><span>Sıradaki önemli tarih</span><strong>{siradakiOne.tarih}</strong>{siradakiOne.adim ? <em>{siradakiOne.adim}</em> : null}</div> : null}
          {basilan.map((b, i) => (
            <section key={b.id} className="hk-r-bolum">
              <h2><span>{i + 1}.</span> {b.baslik}</h2>
              {b.id === "yapilan" || b.id === "siradaki" || b.id === "beklenen" ? (
                <ul className="hk-r-liste">{b.metin.trim().split("\n").filter(Boolean).map((x, n) => <li key={`${n}-${x}`}>{x}</li>)}</ul>
              ) : (
                <p className="hk-r-metin hk-yazdir-metin">{b.metin.trim()}</p>
              )}
            </section>
          ))}
          {/* the closing paragraph, "Saygılarımızla", the signature and the footer note are one block: never split across two pages, never a note alone */}
          <div className="hk-r-son">
            <div className="hk-r-kapanis">
              <p className="hk-r-metin">Gelişmeler oldukça sizi bilgilendirmeye devam edeceğiz. Her türlü sorunuz için bizimle iletişime geçebilirsiniz.</p>
              <div className="hk-imza">
                <p>Saygılarımızla,</p>
                {imza.trim() ? <p className="hk-yazdir-metin"><strong>{imza.trim()}</strong></p> : null}
                {antetTuru === "buro" ? <p>{BURO_ADI}</p> : null}
              </div>
            </div>
          </div>
          </div>
          {/* the page foot: the note about the report (small, grey, centred) above the address line; at the bottom of a one-page report */}
          <div className="hk-r-ayak">
            <p className="hk-gizlilik">Bu rapor yalnız muhatabının bilgisi içindir; yazılı onayımız olmaksızın üçüncü kişilerle paylaşılamaz. Rapor, düzenlendiği tarihteki bilgi ve belgelere dayanır; yargılamanın sonucuna ilişkin bir taahhüt içermez.</p>
            {antetTuru === "buro" ? <footer className="hk-antet-alt">{ALT_BILGI.map((s) => <p key={s}>{s}</p>)}</footer> : null}
          </div>
        </KagitYazdir>
      ) : null}
    </Pencere>
  );
}
