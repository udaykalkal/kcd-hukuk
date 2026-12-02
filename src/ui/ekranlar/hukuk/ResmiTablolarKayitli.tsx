import { vergiSatirAdi, yillikVergiTablosu } from "../../../servis/resmiGirdi";
import { BILIRKISI_MERCILERI, bilirkisiDonemi } from "../../../servis/hesapla";
import { kidemDonemi, ucretDonemi } from "../../../servis/resmiGirdi";
import { useMemo, useState, type FormEvent } from "react";
import { resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { bugun } from "../../../cekirdek/tarih";
import { Ikon } from "../../app/Ikon";
import { Kapsul, ListeKarti, ListeSatiri, Pencere, Tablo, type ListeTon } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { useOranOzeti } from "./oranOzeti";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";
import { GuncelOranlar } from "./GuncelOranlar";
import { yenilemeNotu } from "./yenilemeNotu";
import { tabloSatirlari, type TabloSatiri } from "./tabloSatiri";
import { LISTEDE_GIZLI, TABLO_GRUPLARI, tabloGrubu } from "./tabloGrubu";
import { alindi } from "../../../oturum/kayitSonucu";

type Acik = { tur: "ekle"; ad: string } | { tur: "duzelt"; ad: string; a: string; b: string } | null;
type Satir = TabloGorunumu["satirlar"][number];

function SatirFormu({ tablo, acik, onKapat }: { tablo: TabloGorunumu; acik: NonNullable<Acik>; onKapat: () => void }) {
  const komut = useKomut();
  const duzelt = acik.tur === "duzelt";
  const parametre = tablo.tanim.tur === "parametre";
  const eski = duzelt ? tablo.satirlar.find((s) => s.a === acik.a) : undefined;
  const vergi = yillikVergiTablosu(tablo.tanim.ad);
  const yillik = vergi && (!duzelt || /^\d{4} · /.test(eski?.a ?? ""));
  const [tarifeYili, setTarifeYili] = useState(duzelt ? eski?.a.slice(0,4) ?? "" : "");
  const [a, setA] = useState(duzelt ? vergiSatirAdi(tablo.tanim.ad, eski?.goster ?? "") : parametre ? (tablo.tanim.degerler?.[0]?.ad ?? "") : "");
  const ucret = tablo.tanim.ad === "asgari-ucret" || tablo.tanim.ad === "kidem-tavani";
  const uzmanEski = eski && bilirkisiDonemi(eski.a);
  const [uzman, setUzman] = useState(tablo.tanim.ad === "bilirkisi" && (!duzelt || Boolean(uzmanEski)));
  const [kategori, setKategori] = useState(uzmanEski?.tur ?? BILIRKISI_MERCILERI[0][1]);
  const eskiDonem = uzmanEski || (eski && (tablo.tanim.ad === "kidem-tavani" ? kidemDonemi(eski.a) : ucretDonemi(eski.a)));
  const tarihli = uzman || (ucret && (!duzelt || !!eskiDonem));
  const [bas,setBas]=useState(eskiDonem?.bas ?? "");
  const [son,setSon]=useState(eskiDonem?.son ?? "");
  const [dayanak,setDayanak]=useState(uzmanEski?.kaynak ?? "");
  const uzmanAdi = [kategori, bas+" – "+son, dayanak.trim()].join(" | ");
  const [b, setB] = useState(duzelt ? acik.b : "");
  async function gonder(e: FormEvent) {
    e.preventDefault();
    const deger = {tablo:tablo.tanim.ad,a:yillik?tarifeYili+" · "+a:uzman?uzmanAdi:tarihli?bas+" – "+son:a,b,...((tarihli || yillik)?{kaynak:dayanak.trim()}:{})};
    const y = duzelt ? await komut.calistir("resmiTabloSatirDuzelt", { ...deger, eskiA: acik.a, ...(eski ? {beklenenB:eski.b} : {}) }) : await komut.calistir("resmiTabloSatirEkle", deger);
    if (alindi(y)) onKapat();
  }
  return (
    <Pencere baslik={`${tablo.tanim.baslik} · ${duzelt ? "düzelt" : "satır ekle"}`} onKapat={onKapat} disKapatir={false}>
      <form aria-label={`${tablo.tanim.baslik} · ${duzelt ? "düzelt" : "satır ekle"}`} onSubmit={(e) => void gonder(e)}>
        {tablo.tanim.ad === "bilirkisi" && !duzelt && <label className="field">Ücret türü<select className="select" value={uzman ? "resmi" : "ozel"} onChange={e=>setUzman(e.target.value==="resmi")}><option value="resmi">Yayımlanan resmî tarife</option><option value="ozel">Özel saatlik tahmin</option></select></label>}
        {uzman && <label className="field">Tarife kategorisi<select className="select" value={kategori} disabled={duzelt} onChange={e=>setKategori(e.target.value)}>{[...BILIRKISI_MERCILERI.map(([,ad])=>ad),"Özel hukuk tüzel kişisi"].map(ad=><option key={ad}>{ad}</option>)}</select></label>}
        {tarihli ? <>
          <label className="field">Yürürlük başlangıcı<input className="input" type="date" value={bas} onChange={e=>setBas(e.target.value)} required disabled={duzelt}/></label>
          <label className="field">Yürürlük sonu<input className="input" type="date" min={bas} value={son} onChange={e=>setSon(e.target.value)} required/></label>
          <label className="field">Karar veya yayın dayanağı<input className="input" value={dayanak} onChange={e=>setDayanak(e.target.value)} required/></label>
        </> : parametre ? (
          <>
            {yillik ? <>
              <label className="field">Vergi yılı<input className="input" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required disabled={duzelt} value={tarifeYili} onChange={e => setTarifeYili(e.target.value)} /></label>
              <label className="field">Tarife dayanağı<input className="input" required value={dayanak} onChange={e => setDayanak(e.target.value)} /></label>
            </> : null}
            <label className="small" htmlFor="rt-a">Değer</label>
            <select id="rt-a" className="select" value={a} disabled={duzelt} onChange={(e) => setA(e.target.value)}>
              {(tablo.tanim.degerler ?? []).map((v) => <option key={v.ad} value={v.ad}>{v.ad}</option>)}
            </select>
          </>
        ) : (
          <>
            <label className="small" htmlFor="rt-a">Yürürlük günü</label>
            <input id="rt-a" className="input" placeholder="01.01.2026" value={a} onChange={(e) => setA(e.target.value)} />
          </>
        )}
        <label className="small" htmlFor="rt-b">{(uzman || ucret || (parametre && tablo.tanim.degerler?.find((v) => v.ad === a)?.tur === "tl")) ? "Tutar (TL)" : tablo.tanim.birim === "endeks" ? "Endeks" : "Oran (%)"}</label>
        <input id="rt-b" className="input" inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} />
        {parametre && tablo.tanim.degerler?.find((v) => v.ad === a)?.ipucu ? <p className="small muted">{tablo.tanim.degerler.find((v) => v.ad === a)?.ipucu}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || (yillik && (!/^\d{4}$/.test(tarifeYili) || !dayanak.trim())) || (uzman && !bilirkisiDonemi(uzmanAdi)) || (tarihli && (!ucretDonemi(bas+" – "+son)||!dayanak.trim()))}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

const tlMi = (t: TabloGorunumu, ad: string): boolean => t.tanim.ad==="asgari-ucret" || t.tanim.ad==="kidem-tavani" || (t.tanim.ad==="bilirkisi" && !!bilirkisiDonemi(ad)) || t.tanim.degerler?.find((v) => v.ad === vergiSatirAdi(t.tanim.ad, ad))?.tur === "tl";

/** The line under a table's name: its current value, or that nothing was entered. */
function degerSatiri(s: TabloSatiri, t: TabloGorunumu): string {
  if (!s.var) return "";
  if (s.salt) return s.deger;
  if (t.tanim.tur === "oran") return `${s.tarih.charAt(0).toLocaleUpperCase("tr")}${s.tarih.slice(1)} · ${s.parcalar[0]?.b ?? ""}`;
  const ilk = s.parcalar.slice(0, 2).map((p) => `${p.ad} ${p.b}${tlMi(t, p.ad) ? " TL" : ""}`);
  return s.parcalar.length > 2 ? `${ilk.join(" · ")} · ${s.parcalar.length - 2} değer daha` : ilk.join(" · ");
}

/** One table opened: its rows, "Satır ekle", and the ⋯ menu with "Güncel olarak işaretle" and "Geçmiş". */
function TabloPenceresi({ tablo, satir, onKapat, onEkle, onDuzelt }: { tablo: TabloGorunumu; satir: TabloSatiri; onKapat: () => void; onEkle: () => void; onDuzelt: (a: string, b: string) => void }) {
  const komut = useKomut();
  const [gecmis, setGecmis] = useState(false);
  const parametre = tablo.tanim.tur === "parametre";
  const menu = tablo.satirlar.length > 0 || tablo.gecmis.length > 0;
  return (
    <Pencere baslik={tablo.tanim.baslik} onKapat={onKapat} boyut="M">
      {tablo.satirlar.length === 0 && tablo.gecmis.length === 0 ? null : (
      <div className="rt-ust">
        <button type="button" className="btn primary" onClick={onEkle}>Satır ekle</button>
        {menu ? (
          <AcilirMenu etiket="⋯" ad={`${tablo.tanim.baslik} işlemleri`} sinif="btn ghost sm ke-menu">
            {(kapat) => (
              <>
                {tablo.satirlar.length > 0 ? (
                  <MenuOgesi ikon="check" onClick={() => { kapat(); void komut.calistir("resmiTabloGuncelIsaretle", { tablo: tablo.tanim.ad }); }}>Güncel olarak işaretle</MenuOgesi>
                ) : null}
                {tablo.gecmis.length > 0 ? (
                  <MenuOgesi ikon="hourglass" onClick={() => { kapat(); setGecmis(!gecmis); }}>{gecmis ? "Satırlar" : "Geçmiş"}</MenuOgesi>
                ) : null}
              </>
            )}
          </AcilirMenu>
        ) : null}
      </div>
      )}
      {tablo.bozuk ? <p className="small hk-uyari" role="alert">Kayıtlı değer okunamadı; yeni bir satır eklenirse yerine yazılır.</p> : null}
      {gecmis ? (
        <ListeKarti etiket="Geçmiş">
          {tablo.gecmis.map((h, i) => <ListeSatiri key={i} ton="tas" baslik={h.ne} alt={`${h.z} · ${h.kim}`} />)}
        </ListeKarti>
      ) : tablo.satirlar.length === 0 ? (
        <div className="rt-bos">
          <p className="rt-bos-b">Henüz değer yok</p>
          <p className="small muted">{parametre ? "Tarifenin değerlerini girin; hesaplar bunları kullanır." : "Yürürlük gününü ve oranı girin; hesaplar o günden sonrası için bu oranı kullanır."}</p>
          {tablo.gecmis.length === 0 ? <button type="button" className="btn primary" onClick={onEkle}>Satır ekle</button> : null}
        </div>
      ) : (
        <>
          <Tablo
            ad={`resmi-${tablo.tanim.ad}`}
            etiket={tablo.tanim.baslik}
            sutunlar={[
              { id: "ad", baslik: parametre ? "Ad" : "Yürürlük", hucre: (r: Satir) => r.goster, satirBasi: true },
              {
                id: "deger",
                baslik: "Değer",
                sag: true,
                hucre: (r: Satir) => (
                  <span className="rt-deger">
                    <span className="num">{r.b}</span>
                    {tlMi(tablo, r.a) ? <span className="muted">TL</span> : null}
                    <button type="button" className="btn ghost sm" aria-label={`${r.goster} düzelt`} onClick={() => onDuzelt(r.a, r.b)}>Düzelt</button>
                  </span>
                ),
              },
            ]}
            satirlar={tablo.satirlar}
            anahtar={(r) => r.a}
          />
          {parametre ? <p className="small muted">{satir.tarih}</p> : null}
        </>
      )}
    </Pencere>
  );
}

/** The office's own reference values, kept in the connection file with who changed what and when (K-185, Q-26). One row per table, grouped in cards. */
export function ResmiTablolarKayitli({ simdi = new Date() }: { simdi?: Date }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const ozet = useOranOzeti();
  const g = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<Acik>(null);
  const [pencere, setPencere] = useState<string | null>(null);
  if (!g) return null;
  const secili = acik ? g.find((t) => t.tanim.ad === acik.ad) : undefined;
  const bugunIso = bugun(simdi);
  const satirlar = tabloSatirlari(g, bugunIso).filter((s) => !LISTEDE_GIZLI.has(s.ad));
  // the price indices are a help for the calculators, not a table a calculation waits for
  const eksik = satirlar.filter((s) => !s.var && g.find((t) => t.tanim.ad === s.ad)?.tanim.birim !== "endeks").length;
  // 19-F2-05 (point 9): when nothing is entered yet the head line says so once; a "Girilmedi" capsule on every row would say it again
  const hicGirilmedi = satirlar.filter((s) => !s.salt).every((s) => !s.var);
  const acilan = pencere ? g.find((t) => t.tanim.ad === pencere) : undefined;
  const acilanSatir = pencere ? satirlar.find((s) => s.ad === pencere) : undefined;
  // a member sees only the tables' states; the administrator's list comes with the proposals
  const uyeBekleyen = new Map((ozet?.tablolar ?? []).filter((t) => t.bekleyen > 0).map((t) => [t.ad, t.bekleyen] as const));
  const tablolar = (bekleyen: ReadonlyMap<string, number>) => (
    <>
      {TABLO_GRUPLARI.map((grup) => {
        const grubunkiler = satirlar.filter((s) => tabloGrubu(s.ad) === grup);
        if (grubunkiler.length === 0) return null;
        return (
          <ListeKarti key={grup} baslik={grup} etiket={grup}>
            {grubunkiler.map((s) => {
              const t = g.find((x) => x.tanim.ad === s.ad);
              if (!t) return null;
              if (s.salt) return <ListeSatiri key={s.ad} ton="tas" baslik={s.baslik} alt={degerSatiri(s, t)} />;
              const not = yenilemeNotu(t, bugunIso);
              const guncel = t.elle !== null;
              const bekliyor = (bekleyen.get(s.ad) ?? 0) > 0;
              const ton: ListeTon = !s.var || not ? "kum" : guncel ? "yaprak" : "deniz";
              return (
                <ListeSatiri
                  key={s.ad}
                  sinif="ls-serit-yok"
                  ton={ton}
                  baslik={s.baslik}
                  alt={degerSatiri(s, t) || not ? <>{degerSatiri(s, t)}{not ? <span className="rt-not">{not}</span> : null}</> : undefined}
                  sag={
                    <>
                      {bekliyor ? <Kapsul ton="kiremit">Öneri bekliyor</Kapsul> : !s.var ? (hicGirilmedi ? null : <Kapsul ton="kum">Girilmedi</Kapsul>) : not ? <Kapsul ton="kum">Kontrol edilmeli</Kapsul> : guncel ? <Kapsul ton="yaprak">Güncel</Kapsul> : null}
                      <Ikon ad="chevR" sm />
                    </>
                  }
                  etiket={s.baslik}
                  onClick={() => setPencere(s.ad)}
                />
              );
            })}
          </ListeKarti>
        );
      })}
    </>
  );
  return (
    <div className="rt-sayfa">
      <div className="rt-baslik">
        <h3 className="lk-t">Resmî tablolar</h3>
        {eksik > 0 ? <Kapsul ton="kum">{eksik} tablo girilmedi</Kapsul> : null}
      </div>
      {yonetici && o.kimlikli ? <GuncelOranlar gorunum={g} simdi={simdi}>{tablolar}</GuncelOranlar> : tablolar(uyeBekleyen)}
      {pencere && acilan && acilanSatir && !acik ? (
        <TabloPenceresi
          key={acilan.tanim.ad}
          tablo={acilan}
          satir={acilanSatir}
          onKapat={() => setPencere(null)}
          onEkle={() => setAcik({ tur: "ekle", ad: acilan.tanim.ad })}
          onDuzelt={(a, b) => setAcik({ tur: "duzelt", ad: acilan.tanim.ad, a, b })}
        />
      ) : null}
      {acik && secili ? <SatirFormu tablo={secili} acik={acik} onKapat={() => setAcik(null)} /> : null}
    </div>
  );
}
