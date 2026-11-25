import { trKarsilastir } from "../../../cekirdek/sirala";
import { useMemo, useState } from "react";
import { baglamaSecenekleri, eslesmemisListesi, reddedilenler, redAnahtari, REDDEDILEN_AYARI } from "../../../oturum/eslesmemisVeri";
import { eslesmemisBagla, eslesmemisGeriAl, eslesmemisOturumu, PARCA } from "../../../servis/eslesmemisKos";
import { Ikon } from "../../app/Ikon";
import { Pencere, Rakam, SayfaliListe } from "../../ds";
import { useKomut, useOturum, useSorgu } from "../../kancalar";
import { YeniMuvekkilFormu } from "../dosya/YeniFormlar";
import { tutarMetni, yilAraligi } from "./eslesmemisMetin";
import { calismaOku, calismaYaz, useEslesmemisCalisma, type EslesmemisCalisma } from "./eslesmemisCalisma";
import { SatirKaynagi } from "./SatirKaynagi";
import { OtomatikListe, type OtoGrupSatiri } from "./OtomatikListe";

export { tutarMetni };

export type Tur = "tahsilat" | "masraf" | "anlasma" | "dosya";
type Sonuc = NonNullable<ReturnType<typeof eslesmemisListesi>>;
type Grup = NonNullable<Sonuc["turler"][Tur]>["gruplar"][number];
type Sira = "toplam" | "satir" | "ad";

const TUR_ADI: Readonly<Record<Tur, string>> = { tahsilat: "Tahsilat", masraf: "Masraf", anlasma: "Anlaşma", dosya: "Dosya" };
const TURLER: readonly Tur[] = ["tahsilat", "masraf", "anlasma", "dosya"];

const toplamla = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => {
  const c = { ...a };
  for (const [k, v] of Object.entries(b)) c[k] = (c[k] ?? 0) + v;
  return c;
};

/** How many rows are not tied, for the badge of the Mali tab. */
export function useEslesmemisSayisi(): number {
  return useSorgu((m) => eslesmemisListesi(m)?.toplamSatir ?? 0);
}

/** How many rows the program tied by itself and a person has not yet looked at (the line "M satır otomatik bağlandı"), of one kind or of all. */
export const useOtomatikSayisi = (tur?: Tur): number => useSorgu((m) => { const l = eslesmemisListesi(m); return tur ? (l?.otomatik[tur]?.satir ?? 0) : (l?.otomatikSatir ?? 0); });

/** What a window is about: the rows of one group (or one row), and what the program suggests for them. */
interface Hedef {
  kip: "bagla" | "yeni";
  tur: Tur;
  etiket: string;
  kayitNolar: string[];
  toplam: Record<string, number>;
  oneri?: { muvekkil: string; aciklama: string };
}

function BaglaPenceresi({ h, onKapat, onBagla }: { h: Hedef; onKapat: () => void; onBagla: (muvekkil: string, dosya: string) => void }) {
  const secenekler = useSorgu(baglamaSecenekleri);
  const [ara, setAra] = useState("");
  const [muvekkil, setMuvekkil] = useState(h.oneri?.muvekkil ?? "");
  const [dosya, setDosya] = useState("");
  const aday = useMemo(() => {
    const a = ara.trim().toLocaleLowerCase("tr");
    const l = secenekler.filter((s) => a === "" || s.no === muvekkil || `${s.ad} ${s.no}`.toLocaleLowerCase("tr").includes(a));
    return l.slice(0, 50).concat(l.slice(50).filter((s) => s.no === muvekkil));
  }, [secenekler, ara, muvekkil]);
  const sec = secenekler.find((s) => s.no === muvekkil);
  const toplam = tutarMetni(h.toplam);
  return (
    <Pencere baslik="Müvekkile bağla" altBaslik={h.etiket === "" ? "(adsız)" : h.etiket} onKapat={onKapat} boyut="dar" disKapatir={false} alt={<><button type="button" className="btn" onClick={onKapat}>Vazgeç</button><button type="button" className="btn primary" disabled={muvekkil === ""} onClick={() => onBagla(muvekkil, dosya)}>Bağla</button></>}>
      <div className="pencere-form">
      <p className="es-ozet-satir" role="status">
        {h.kayitNolar.length} satır{toplam !== "" ? ` · ${toplam}` : ""}{sec ? ` → ${sec.ad} (${sec.no})` : ""}
      </p>
      {h.oneri ? <p className="small muted">Önerinin nedeni: {h.oneri.aciklama}</p> : null}
      <label className="small" htmlFor="eb-ara">Müvekkil ara</label>
      <input id="eb-ara" className="input" value={ara} onChange={(e) => setAra(e.target.value)} />
      <label className="small" htmlFor="eb-muv">Müvekkil</label>
      <select id="eb-muv" className="select" value={muvekkil} onChange={(e) => { setMuvekkil(e.target.value); setDosya(""); }}>
        <option value="">Seçin</option>
        {aday.map((s) => <option key={s.no} value={s.no}>{s.ad} · {s.no}</option>)}
      </select>
      {h.tur !== "dosya" && sec ? (
        <>
          <label className="small" htmlFor="eb-dosya">Dosya</label>
          <select id="eb-dosya" className="select" value={dosya} onChange={(e) => setDosya(e.target.value)}>
            <option value="">Dosya seçmeden</option>
            {sec.dosyalar.map((d) => <option key={d.no} value={d.no}>{d.ad}</option>)}
          </select>
        </>
      ) : null}
      </div>
    </Pencere>
  );
}

function SatirTablosu({ g, tur, yazabilir, onBagla }: { g: Grup; tur: Tur; yazabilir: boolean; onBagla: (h: Hedef) => void }) {
  return (
    <table className="ayar-tablo es-satirlar" aria-label={`${g.etiket} satırları`}>
      <thead><tr><th scope="col">Tarih</th><th scope="col" className="sag">Tutar</th><th scope="col">Açıklama</th><th scope="col">Dosya</th>{yazabilir ? <th scope="col"><span className="sr-only">Bağla</span></th> : null}</tr></thead>
      <tbody>
        {g.satirlar.map((s) => (
          <tr key={s.kayitNo}>
            <td>{s.tarih ?? ""}</td>
            <td className="sag es-tutar">{tutarMetni(s.tutar)}</td>
            <td>{s.aciklama ?? ""}<SatirKaynagi s={s} tamSatir={false} /></td>
            <td>{s.dosya ?? ""}</td>
            {yazabilir ? <td><button type="button" className="btn ghost sm es-btn" onClick={() => onBagla({ kip: "bagla", tur, etiket: g.etiket, kayitNolar: [s.kayitNo], toplam: s.tutar })}>Bağla</button></td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GrupSatiri({ tur, g, yazabilir, ac }: { tur: Tur; g: Grup; yazabilir: boolean; ac: (h: Hedef) => void }) {
  const [satirlar, setSatirlar] = useState(false);
  const hedef = (kip: Hedef["kip"], oneri?: boolean): Hedef => ({ kip, tur, etiket: g.etiket, kayitNolar: g.satirlar.map((s) => s.kayitNo), toplam: g.toplam, ...(oneri && g.oneri ? { oneri: { muvekkil: g.oneri.muvekkil, aciklama: g.oneri.aciklama } } : {}) });
  return (
    <li className="es-grup">
      <div className="es-ust">
        <strong className="es-ad">{g.etiket === "" ? "(adsız)" : g.etiket}</strong>
        <span className="es-sag"><span className="es-tutar">{tutarMetni(g.toplam)}</span><span className="small muted">{g.satir} satır{g.yillar.length > 0 ? ` · ${yilAraligi(g.yillar)}` : ""}</span></span>
      </div>
      <div className="es-alt">
        {g.oneri ? <span className="chip accent" aria-label="Öneri">Öneri: {g.oneriAdi ?? g.oneri.muvekkil} ({g.oneri.muvekkil}) · {g.oneri.aciklama}</span> : <span className="small muted">Öneri yok</span>}
        <span className="es-eylem">
          {yazabilir ? (
            <>
              <button type="button" className="btn primary es-btn" onClick={() => ac(hedef("bagla"))}>Müvekkile bağla</button>
              {g.oneri ? <button type="button" className="btn es-btn" onClick={() => ac(hedef("bagla", true))}>Öneriyi kabul et</button> : null}
              <button type="button" className="btn es-btn" onClick={() => ac(hedef("yeni"))}>Yeni müvekkil</button>
            </>
          ) : null}
          <button type="button" className="btn ghost es-btn es-ok" aria-expanded={satirlar} aria-label={satirlar ? "Satırları gizle" : "Satırları göster"} title={satirlar ? "Satırları gizle" : "Satırları göster"} onClick={() => setSatirlar(!satirlar)}><Ikon ad={satirlar ? "chevD" : "chevR"} /></button>
        </span>
      </div>
      {g.satirlar[0] && !satirlar ? <SatirKaynagi s={g.satirlar[0]} tamSatir /> : null}
      {satirlar ? <SatirTablosu g={g} tur={tur} yazabilir={yazabilir} onBagla={ac} /> : null}
    </li>
  );
}

const SIRALAR: Readonly<Record<Sira, string>> = { toplam: "Toplam", satir: "Satır sayısı", ad: "Ada göre" };

/**
 * The rows that are not tied to a müvekkil, grouped by the name typed in them, per kind: three cards, one search box, the kinds as
 * chips with counts, a sort, then each group as a two-line row (name, total, rows and years; the suggestion) with its actions. Only a
 * person who may write sees the actions; a reader sees the list. Nothing is tied before "Bağla" is pressed; rows leave the list the moment
 * they are tied. A group of more than twenty rows goes in parts through the one-at-a-time runner, with progress and Durdur.
 */
export function Eslesmemis({ yazabilir, tur: yalniz, ara = "", otomatikAc = false }: { yazabilir?: boolean; tur?: Tur; ara?: string; otomatikAc?: boolean }) {
  const o = useOturum();
  const komut = useKomut();
  const s = useSorgu(eslesmemisListesi);
  const [secili, setSecili] = useState<Tur | null>(yalniz ?? null);
  const [otoMod, setOtoMod] = useState(otomatikAc);
  const [hepsiOnay, setHepsiOnay] = useState(false);
  const [sira, setSira] = useState<Sira>("toplam");
  const [hedef, setHedef] = useState<Hedef | null>(null);
  // the run lives outside this window: closing the window does not stop it (eslesmemisCalisma.ts)
  const { calisan, son, bilgi } = useEslesmemisCalisma();
  const setCalisan = (calisan: EslesmemisCalisma["calisan"]) => calismaYaz({ calisan });
  const setSon = (son: EslesmemisCalisma["son"]) => calismaYaz({ son });
  const setBilgi = (bilgi: string) => calismaYaz({ bilgi });
  const [ayrilan, setAyrilan] = useState<{ ad: string; onceki: string[]; anahtar: string } | null>(null);
  const yaz = yazabilir ?? o.profil !== null;

  const turler = useMemo(() => TURLER.filter((t) => s?.turler[t] && (!yalniz || t === yalniz)), [s, yalniz]);
  const aktif: Tur | null = secili && turler.includes(secili) ? secili : (turler[0] ?? null);
  const ozet = useMemo(() => {
    let toplam: Record<string, number> = {};
    let ad = 0;
    let satir = 0;
    for (const t of turler) {
      const v = s?.turler[t];
      if (!v) continue;
      toplam = toplamla(toplam, v.toplam);
      ad += v.gruplar.length;
      satir += v.satir;
    }
    return { toplam, ad, satir };
  }, [s, turler]);
  const otoTurler = useMemo(() => TURLER.filter((t) => s?.otomatik[t] && (!yalniz || t === yalniz)), [s, yalniz]);
  const otoSatir = useMemo(() => otoTurler.reduce((n, t) => n + (s?.otomatik[t]?.satir ?? 0), 0), [s, otoTurler]);
  const otoGruplar = useMemo<OtoGrupSatiri[]>(() => otoTurler.flatMap((t) => (s?.otomatik[t]?.gruplar ?? []).map((g) => ({ tur: t, g }))), [s, otoTurler]);
  const gruplar = useMemo(() => {
    const l = [...(aktif ? (s?.turler[aktif]?.gruplar ?? []) : [])];
    if (sira === "satir") l.sort((a, b) => b.satir - a.satir || trKarsilastir(a.etiket, b.etiket));
    else if (sira === "ad") l.sort((a, b) => trKarsilastir(a.etiket, b.etiket));
    return l;
  }, [s, aktif, sira]);

  async function bagla(h: Hedef, muvekkil: string, dosya: string): Promise<void> {
    setHedef(null);
    setAyrilan(null);
    setBilgi("");
    setSon(null);
    if (h.kayitNolar.length <= PARCA) {
      await komut.calistir("kayitMuvekkileBagla", { tur: h.tur, kayitNolar: h.kayitNolar, muvekkil, ...(dosya !== "" ? { dosya } : {}) });
      return;
    }
    calismaYaz({ durdurIstendi: false });
    setCalisan({ yapilan: 0, toplam: h.kayitNolar.length });
    const r = await eslesmemisBagla({
      oturum: eslesmemisOturumu(o.islem),
      tur: h.tur,
      kayitNolar: h.kayitNolar,
      muvekkil,
      ...(dosya !== "" ? { dosya } : {}),
      durdur: () => calismaOku().durdurIstendi,
      ilerleme: (yapilan, toplam) => setCalisan({ yapilan, toplam }),
      bekle: (ms) => new Promise((tamam) => setTimeout(tamam, ms)),
    });
    setCalisan(null);
    const kalan = r.toplam - r.yazilan;
    const mesaj = r.durduruldu ? `Durduruldu: ${r.yazilan} / ${r.toplam} satır bağlandı.` : r.beklemede ? `${r.yazilan} / ${r.toplam} satır bağlandı; kalanı bekleme listesinde (istek sınırı).` : r.hatalar.length > 0 ? `${r.yazilan} / ${r.toplam} satır bağlandı; ${kalan} satır bağlanamadı.` : `Kaydedildi: ${r.yazilan} satır bağlandı.`;
    if (r.komutlar.length > 0) setSon({ komutlar: r.komutlar, satir: r.yazilan, mesaj });
    else setBilgi(mesaj);
  }

  /** "Doğru": the müvekkil number is written into the group's rows (the ordinary tie); they leave this list. */
  const dogru = (x: OtoGrupSatiri): void => void bagla({ kip: "bagla", tur: x.tur, etiket: x.g.etiket, kayitNolar: x.g.satirlar.map((r) => r.kayitNo), toplam: x.g.toplam }, x.g.muvekkilNo, "");

  /** "Yanlış — ayır": the pair (typed name, müvekkil) is kept in the office's settings and the program never ties it again. Nothing is deleted. */
  async function yanlis(x: OtoGrupSatiri): Promise<void> {
    setBilgi("");
    setSon(null);
    setAyrilan(null);
    const onceki = o.magaza ? reddedilenler(o.magaza) : [];
    const liste = [...new Set([...onceki, redAnahtari(x.g.etiket, x.g.muvekkilNo)])];
    const y = await komut.calistir("ayarYaz", { anahtar: REDDEDILEN_AYARI, deger: JSON.stringify(liste) });
    const anahtar = redAnahtari(x.g.etiket, x.g.muvekkilNo);
    const son0 = o.islem.al().magaza;
    const yazildi = y !== null && y.yanit.durum !== "reddedildi" && son0 !== null && reddedilenler(son0).includes(anahtar);
    if (yazildi) setAyrilan({ ad: x.g.etiket === "" ? "(adsız)" : x.g.etiket, onceki, anahtar });
    else if (y && y.yanit.durum !== "reddedildi") setBilgi(`“${x.g.etiket}” ayrılması bekleme listesinde; yazılınca Eşleşmemiş listesine dönecek.`);
  }

  /** "Geri al" after "Yanlış — ayır": the pair is taken out of the rejected list again, so the program may tie it by itself. */
  async function ayirmayiGeriAl(): Promise<void> {
    if (!ayrilan) return;
    const y = await komut.calistir("ayarYaz", { anahtar: REDDEDILEN_AYARI, deger: JSON.stringify(ayrilan.onceki), cikar: [ayrilan.anahtar] });
    if (y && y.yanit.durum !== "reddedildi") {
      setAyrilan(null);
      setBilgi(y.yanit.durum === "yazildi" || y.yanit.durum === "kismen" ? "Geri alındı: satırlar yine otomatik bağlananlar arasında." : "Geri alma bekleme listesinde.");
    }
  }

  /** "Hepsini doğrula": every automatic group, one müvekkil and kind at a time through the one-at-a-time runner; one undo takes all back. */
  async function hepsiniDogrula(): Promise<void> {
    setHepsiOnay(false);
    setBilgi("");
    setSon(null);
    const isler = new Map<string, { tur: Tur; muvekkil: string; kayitNolar: string[] }>();
    for (const x of otoGruplar) {
      const k = `${x.tur}|${x.g.muvekkilNo}`;
      const is = isler.get(k) ?? { tur: x.tur, muvekkil: x.g.muvekkilNo, kayitNolar: [] };
      is.kayitNolar.push(...x.g.satirlar.map((r) => r.kayitNo));
      isler.set(k, is);
    }
    const toplam = [...isler.values()].reduce((n, i) => n + i.kayitNolar.length, 0);
    calismaYaz({ durdurIstendi: false });
    setCalisan({ yapilan: 0, toplam });
    const komutlar: string[] = [];
    let yapilan = 0;
    let neden: "durdu" | "bekliyor" | "hata" | null = null;
    for (const is of isler.values()) {
      const r = await eslesmemisBagla({
        oturum: eslesmemisOturumu(o.islem),
        tur: is.tur,
        kayitNolar: is.kayitNolar,
        muvekkil: is.muvekkil,
        durdur: () => calismaOku().durdurIstendi,
        ilerleme: (y) => setCalisan({ yapilan: yapilan + y, toplam }),
        bekle: (ms) => new Promise((tamam) => setTimeout(tamam, ms)),
      });
      komutlar.push(...r.komutlar);
      yapilan += r.yazilan;
      if (r.durduruldu || r.beklemede || r.hatalar.length > 0) {
        neden = r.durduruldu ? "durdu" : r.beklemede ? "bekliyor" : "hata";
        break;
      }
    }
    setCalisan(null);
    const mesaj = neden === "durdu" ? `Durduruldu: ${yapilan} / ${toplam} satır doğrulandı.` : neden === "bekliyor" ? `${yapilan} / ${toplam} satır doğrulandı; kalanı bekleme listesinde (istek sınırı).` : neden === "hata" ? `${yapilan} / ${toplam} satır doğrulandı; kalanı yazılamadı.` : `Kaydedildi: ${yapilan} satır doğrulandı.`;
    if (komutlar.length > 0) setSon({ komutlar, satir: yapilan, mesaj });
    else setBilgi(mesaj);
  }

  async function sonuGeriAl(): Promise<void> {
    if (!son) return;
    const r = await eslesmemisGeriAl(eslesmemisOturumu(o.islem), son.komutlar, (ms) => new Promise((tamam) => setTimeout(tamam, ms)));
    setSon(null);
    setBilgi(r.hata ? `${r.geriAlinan} / ${son.komutlar.length} parça geri alındı; kalanı alınamadı (${r.hata}).` : "Geri alındı.");
  }

  if (!s) return <p className="small muted">Önce tablolara bağlanın.</p>;
  const durumSatiri = calisan ? (
    <p role="status" className="es-durum">Bağlanıyor · {calisan.yapilan} / {calisan.toplam} <button type="button" className="btn sm" onClick={() => calismaYaz({ durdurIstendi: true })}>Durdur</button></p>
  ) : son ? (
    <p role="status" className="es-durum">{son.mesaj} <button type="button" className="btn sm" onClick={() => void sonuGeriAl()}>Son bağlamayı geri al</button></p>
  ) : ayrilan ? (
    <p role="status" className="es-durum">{ayrilan.ad} ayrıldı; artık otomatik bağlanmayacak. <button type="button" className="btn sm" disabled={komut.calisiyor} onClick={() => void ayirmayiGeriAl()}>Geri al</button></p>
  ) : bilgi !== "" ? <p role="status" className="es-durum">{bilgi}</p> : null;
  // after the last row is tied the list is empty, but the notice of what was just done (and its undo) stays
  if (turler.length === 0 && otoSatir === 0) return <div className="es">{durumSatiri}<p role="status" className="small">Eşleşmemiş kayıt yok.</p></div>;
  const otoGoster = otoSatir > 0 && (otoMod || turler.length === 0);
  const rakam = otoGoster ? { satir: otoSatir, toplam: otoTurler.reduce((t, k) => toplamla(t, s.otomatik[k]?.toplam ?? {}), {} as Record<string, number>), ad: otoGruplar.length, adi: "otomatik bağlanan satır", adSayi: "ad" } : { satir: ozet.satir, toplam: ozet.toplam, ad: ozet.ad, adi: "eşleşmemiş satır", adSayi: "ad" };
  const toplamMetni = tutarMetni(rakam.toplam);
  return (
    <div className="es" aria-label="Eşleşmemiş kayıtlar">
      <div className="es-rakamlar">
        <Rakam sayi={rakam.satir} ad={rakam.adi} />
        <Rakam sayi={toplamMetni === "" ? "—" : toplamMetni} ad="toplam tutar" />
        <Rakam sayi={rakam.ad} ad={rakam.adSayi} />
      </div>
      <p className="small muted">Adı tek bir müvekkile uyan para satırlarını program kendisi bağlar (“Otomatik bağlananlar”, gözden geçirmeniz için); kalanlar yazıldığı adla burada durur ve bir kişi bağlar.</p>
      <p className="small muted">Tutarlar bu ekranda kalır, modele gitmez.</p>
      {durumSatiri}
      <div className="es-arac">
        <span className="es-chipler" role="group" aria-label="Tür">
          {turler.map((t) => (
            <button key={t} type="button" className="chip toggle lg" aria-pressed={!otoGoster && t === aktif} onClick={() => { setSecili(t); setOtoMod(false); }}>{TUR_ADI[t]} ({s.turler[t]?.satir ?? 0})</button>
          ))}
          {otoSatir > 0 ? <button type="button" className="chip toggle lg" aria-pressed={otoGoster} onClick={() => setOtoMod(true)}>Otomatik bağlananlar ({otoSatir})</button> : null}
        </span>
        <span className="grow" />
        {otoGoster ? null : (
          <>
            <label className="small" htmlFor="es-sira">Sırala</label>
            <select id="es-sira" className="select" value={sira} onChange={(e) => setSira(e.target.value as Sira)}>
              {(Object.keys(SIRALAR) as Sira[]).map((k) => <option key={k} value={k}>{SIRALAR[k]}</option>)}
            </select>
          </>
        )}
      </div>
      {otoGoster ? <OtomatikListe gruplar={otoGruplar} tekTur={otoTurler.length === 1} yazabilir={yaz} mesgul={calisan !== null || komut.calisiyor} onDogru={dogru} onYanlis={(x) => void yanlis(x)} onHepsi={() => setHepsiOnay(true)} /> : aktif ? (
        <SayfaliListe key={`${aktif}|${sira}`} etiket={`Eşleşmemiş ${TUR_ADI[aktif]}`} baslangic={ara} ogeler={gruplar}
          metin={(g) => `${g.etiket} ${g.satirlar.map((r) => `${r.aciklama ?? ""} ${tutarMetni(r.tutar)} ${r.not ?? ""}`).join(" ")}`}
          satirlar={(sayfa) => <ul className="es-liste" aria-label={`Eşleşmemiş ${TUR_ADI[aktif]} grupları`}>{sayfa.map((g) => <GrupSatiri key={g.etiket} tur={aktif} g={g} yazabilir={yaz} ac={setHedef} />)}</ul>} />
      ) : null}
      {hepsiOnay ? (
        <Pencere baslik="Hepsini doğrula" altBaslik={`${otoSatir} satır · ${otoGruplar.length} grup`} onKapat={() => setHepsiOnay(false)} boyut="dar" disKapatir={false} alt={<><button type="button" className="btn" onClick={() => setHepsiOnay(false)}>Vazgeç</button><button type="button" className="btn primary" onClick={() => void hepsiniDogrula()}>Hepsini doğrula</button></>}>
          <div className="pencere-form">
            <p>Program bu {otoSatir} satırı yazıldığı adla bağladı. Hepsi doğruysa, her satıra bağlandığı müvekkilin numarası tabloya yazılır; bu, tabloda bir değişikliktir.</p>
            <p className="small muted">Parçalar halinde yazılır; “Son bağlamayı geri al” hepsini birden geri alır.</p>
          </div>
        </Pencere>
      ) : null}
      {hedef?.kip === "bagla" ? <BaglaPenceresi key={hedef.kayitNolar.join()} h={hedef} onKapat={() => setHedef(null)} onBagla={(m, d) => void bagla(hedef, m, d)} /> : null}
      {hedef?.kip === "yeni" ? (
        <Pencere baslik="Yeni müvekkil oluştur" altBaslik={`${hedef.kayitNolar.length} satır bu müvekkile bağlanacak`} onKapat={() => setHedef(null)} boyut="dar" disKapatir={false}>
          <YeniMuvekkilFormu adOn={hedef.etiket} onKapat={() => setHedef(null)} onBitti={({ etkinlik }) => {
            const no = etkinlik?.split(" · ")[1]?.trim() ?? "";
            if (no === "") { setHedef(null); return; }
            void bagla(hedef, no, "");
          }} />
        </Pencere>
      ) : null}
    </div>
  );
}
