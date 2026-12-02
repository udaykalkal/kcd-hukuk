import { selam } from "../../../cekirdek/selam";
import { AnahtarUyarisi } from "./AnahtarUyarisi";
import { gazeteGrupla } from "./gazeteGruplari";
import { MakineKarti } from "./MakineKarti";
import { OranBildirimi } from "./OranBildirimi";
import { OranOzetiSatiri } from "../hukuk/oranOzeti";
import { VekaletUyarisi } from "./VekaletUyarisi";
import { useEffect, useMemo, useState } from "react";
import { rehberKur } from "../../../alan/kisi/sorgu";
import { ayAdi, bugunKartlari, bugunuBol, gelenKutusu, gunAdi, gunNo, gunOzeti, haftaGunu, ikiHafta, type Satir } from "../../../alan/bugun/sorgular";
import { gundemSirala } from "../../../alan/hukuk/sorgular";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { bugunVeriKur } from "../../../oturum/bugunVeri";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { sahteGazeteAcik, sahteGazeteGetir } from "../../../oturum/sahteGazete";
import { gazeteGetir, maddeBaglantisi, type GazeteMadde } from "../../../servis/gazete";
import { temizBaslangic } from "../../../oturum/temizBaslangic";
import { Ikon } from "../../app/Ikon";
import { useOturum, useSorgu, useYonetici } from "../../kancalar";
import { KayitEylemleri, type EylemSonucu, type EylemTuru } from "../ortak/KayitEylemleri";
import { KisiAvatar } from "../../app/KisiAvatar";
import { Kapsul, ListeKarti, ListeSatiri, RakamKarti, RakamKutusu } from "../../ds";

const SAYFA_ESIK = 50;
const GUNDEM_SINIR = 12;

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

function aralik(a: string, b: string): string {
  if (a === b) return `${gunNo(a)} ${ayAdi(a)}`;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${gunNo(a)}–${gunNo(b)} ${ayAdi(a)}`;
  return `${gunNo(a)} ${ayAdi(a)}–${gunNo(b)} ${ayAdi(b)}`;
}

function tercihOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

function kaydir(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

/** The kind a row of the agenda is to the actions: an arabuluculuk row is a meeting when it is a görev row (G-), else a hearing. */
function eylemTuru(x: Satir): EylemTuru {
  if (x.tur === "arabuluculuk") return x.kayitNo.toUpperCase().startsWith("G-") ? "toplanti" : "durusma";
  return x.tur;
}

const TUR_ETIKET: Record<Satir["tur"], string> = { durusma: "Duruşma", sure: "Süre", toplanti: "Toplantı", gorev: "Görev", arabuluculuk: "Arabuluculuk" };
type Gazete =
  | { faz: "okunuyor" }
  | { faz: "hata"; metin: string }
  | { faz: "hazir"; tarih: string; maddeler: GazeteMadde[] };

/**
 * The morning page: what I have today and in the next two weeks (durusma, süre, meeting, görev), what is overdue, and
 * on the right the day's Resmî Gazete titles. It owns no command; a görev is ticked with the görev slice's command.
 */
/** How many overdue rows show before "N daha". */
const GECIKEN_ILK = 3;

export function Bugun({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const yonetici = useYonetici();
  const baslangic = useSorgu(temizBaslangic);
  const [filtre, setFiltre] = useState<"benim" | "herkes">(tercihOku);
  const [gorulen, setGorulen] = useState<ReadonlySet<string>>(new Set());
  const [eskiAcik, setEskiAcik] = useState(false);
  // the overdue list never pushes today off the screen: three rows, the rest on request
  const [gecikenAcik, setGecikenAcik] = useState(false);
  const [gozdenAcik, setGozdenAcik] = useState(false);
  const [eskiSayi, setEskiSayi] = useState(SAYFA_ESIK);
  const [gazete, setGazete] = useState<Gazete>({ faz: "okunuyor" });
  const [gazeteAcik, setGazeteAcik] = useState<ReadonlySet<string>>(new Set());
  // what was finished on this page stays on it, struck through, until the page is left; then it leaves the open lists
  const [yapilan, setYapilan] = useState<Readonly<Record<string, { satir: Satir; bolum: string; gun: string; sira: number }>>>({});
  const veri = useMemo(() => {
    if (!o.magaza || !o.profil) return null;
    const v = bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler });
    // a record moved to the archive stays in its tab: it no longer counts as a live row of the agenda
    const emekli = new Set(okuma?.emekli ?? []);
    const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
    return { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((d) => canli(d.kayitNo)) };
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, okuma]);
  const rehber = useMemo(() => rehberKur(o.magaza?.baglanti?.ekip ?? []), [o.magaza]);
  const p = { simdi, filtre, gorulen, rehber, baslangic };
  const gunIso = bugunIso(simdi);

  useEffect(() => {
    let iptal = false;
    setGazete({ faz: "okunuyor" });
    // The made-up office build has no relay and no network: the service answers with its own refusal instead of a failed request.
    const getir: typeof fetch = import.meta.env.MODE === "sahte" ? (sahteGazeteAcik(location.search) ? sahteGazeteGetir(gunIso) : () => Promise.reject(new Error("no network"))) : fetch;
    void gazeteGetir(gunIso, import.meta.env.DEV, getir).then((s) => {
      if (iptal) return;
      setGazete(s.ok ? { faz: "hazir", tarih: s.tarih, maddeler: s.maddeler } : { faz: "hata", metin: s.metin });
    });
    return () => {
      iptal = true;
    };
  }, [gunIso]);

  const secimDegis = (f: "benim" | "herkes") => {
    setFiltre(f);
    try {
      localStorage.setItem("kcd2:bugunFiltre", f);
    } catch {
      /* the choice then lasts until the page is closed */
    }
  };

  if (!veri) {
    return (
      <div className="page bugun">
        <div className="page-h"><div className="grow"><h2>{selam(simdi)}</h2><p>Büro kayıtlarına bağlanın ve kim olduğunuzu seçin.</p></div></div>
        <RakamKarti etiket="Özet">
          {["Bugün", "Bu hafta", "Süre · 14 gün", "Gecikmiş iş"].map((ad) => (
            <RakamKutusu key={ad} ad={ad} deger="—" />
          ))}
        </RakamKarti>
      </div>
    );
  }

  const h = ikiHafta(veri, p);
  const eskiler = gelenKutusu(veri, p).filter((x) => x.tur === "sonuc");
  // a day whose only row was finished here stays on the page, with that row struck through
  const gunDolu = (g: (typeof h.gunler)[number]): boolean => g.satirlar.length > 0 || Object.values(yapilan).some((y) => y.bolum === g.gun);
  const dolu = h.gunler.filter(gunDolu);
  const bloklar: ({ tur: "gun"; gun: (typeof h.gunler)[number] } | { tur: "bos"; metin: string })[] = [];
  let bosBas = "";
  let bosSon = "";
  const bosKapat = () => {
    if (bosBas !== "") bloklar.push({ tur: "bos", metin: `${aralik(bosBas, bosSon)} · boş` });
    bosBas = "";
  };
  for (const g of h.gunler) {
    if (!gunDolu(g)) {
      if (bosBas === "") bosBas = g.gun;
      bosSon = g.gun;
    } else {
      bosKapat();
      bloklar.push({ tur: "gun", gun: g });
    }
  }
  bosKapat();

  // what the office's practice areas make relevant, by the one function Hukuk › Gündem also uses
  const gundemSirali = gazete.faz === "hazir" ? gundemSirala(gazete.maddeler).filter((x) => x.ilgili).slice(0, GUNDEM_SINIR).map((x) => x.madde) : [];

  const hatirla = (x: Satir, bolum: string, sira: number) => (r: EylemSonucu) =>
    setYapilan((m) => {
      const { [x.kayitNo]: _, ...kalan } = m;
      return r === "tamam" ? { ...kalan, [x.kayitNo]: { satir: x, bolum, gun: gunIso, sira } } : kalan;
    });
  /** The open rows of a part of the page, then the ones finished here that the sheet no longer lists as open. */
  const yapilanlarla = (bolum: string, acik: readonly Satir[]): { satir: Satir; yapildi: boolean }[] => {
    const liste = acik.map((satir) => ({ satir, yapildi: false }));
    // A finished row stays where it was: a row that jumps away under the hand makes the next tick land on another görev.
    for (const y of Object.values(yapilan).filter((y) => y.bolum === bolum && !acik.some((a) => a.kayitNo === y.satir.kayitNo)).sort((a, b) => a.sira - b.sira))
      liste.splice(Math.min(y.sira, liste.length), 0, { satir: y.satir, yapildi: true });
    return liste;
  };

  /** One row of the agenda (ds/Liste): the kind's bar, "10:30 · İst. 3. Asliye" over its second line, the kind as a capsule
   *  ("Sonuç bekleniyor" for a hearing that waits for its result), and the row's actions after it. */
  function satirGor(x: Satir, bolum: string, yapildi = false, sira = 0, bekliyor = false) {
    const ince = bolum === "geciken" || bolum === "gozden";
    const kim = filtre === "herkes" && x.sorumlu ? x.sorumlu : "";
    const alt = yapildi ? `Tamamlandı ${trGun(yapilan[x.kayitNo]?.gun ?? gunIso).slice(0, 5)}` : x.alt;
    return (
      <ListeSatiri
        key={`${x.tur}-${x.kayitNo}`}
        ton={x.tur}
        sinif={yapildi ? "bitti" : undefined}
        baslik={!ince && x.saat ? `${x.saat} · ${x.baslik}` : x.baslik}
        alt={alt}
        sag={<>{kim ? <KisiAvatar kisi={kim} boyut="sm" /> : null}{bekliyor ? <Kapsul ton="kum">Sonuç bekleniyor</Kapsul> : <Kapsul ton={x.tur}>{TUR_ETIKET[x.tur]}</Kapsul>}</>}
        href={x.dosya ? `#dosyalar?k=${encodeURIComponent(x.dosya)}` : undefined}
        eylemler={<KayitEylemleri tur={eylemTuru(x)} kayitNo={x.kayitNo} baslik={x.baslik} {...(x.dosya ? { dosya: x.dosya } : {})} yapildi={yapildi} simdi={simdi} onDegisti={hatirla(x, bolum, sira)} />}
      />
    );
  }

  /** One day's rows in one card. Today puts the hearings that wait for their result first, with that capsule. */
  function gunKarti(g: (typeof h.gunler)[number]) {
    const liste = yapilanlarla(g.gun, g.satirlar);
    const bekNo = g.gun === gunIso ? new Set(bugunuBol(liste.map((y) => y.satir), gunIso, simdi).bekleyen.map((r) => r.kayitNo)) : new Set<string>();
    const sirali = [...liste.filter((y) => bekNo.has(y.satir.kayitNo)), ...liste.filter((y) => !bekNo.has(y.satir.kayitNo))];
    const hsonu = [0, 6].includes(haftaGunu(g.gun));
    const ad = `${g.etiket ? `${g.etiket} · ` : ""}${gunAdi(g.gun)} ${gunNo(g.gun)} ${ayAdi(g.gun)}`;
    return (
      <div key={g.gun} id={`bg-gun-${g.gun}`}>
        <ListeKarti baslik={g.etiket || gunAdi(g.gun)} bilgi={`${g.etiket ? `${gunAdi(g.gun)} ` : ""}${gunNo(g.gun)} ${ayAdi(g.gun)}${hsonu ? " · hafta sonu" : ""}`} etiket={ad}>
          {sirali.map((y, i) => satirGor(y.satir, g.gun, y.yapildi, i, bekNo.has(y.satir.kayitNo)))}
        </ListeKarti>
      </div>
    );
  }

  const kartlar = bugunKartlari(h);
  const gozdenVar = h.gozdenGecir.length > 0 || Object.values(yapilan).some((y) => y.bolum === "gozden");

  return (
    <div className="page bugun">
      <div className="page-h">
        <KisiAvatar kisi={o.profil?.kisa ?? ""} boyut="lg" sinif="bg-selam-av" />
        <div className="grow">
          <h2>{selam(simdi)}, {veri.ad}</h2>
          <p>{gunOzeti(h)}</p>
        </div>
        <div className="seg" role="group" aria-label="Kimin işleri">
          <button type="button" aria-pressed={filtre === "benim"} onClick={() => secimDegis("benim")}>Benim</button>
          <button type="button" aria-pressed={filtre === "herkes"} onClick={() => secimDegis("herkes")}>Herkes</button>
        </div>
      </div>
      <VekaletUyarisi bugun={gunIso} />
      <MakineKarti />
      {yonetici && o.magaza ? <AnahtarUyarisi /> : null}
      {yonetici && o.magaza ? <OranBildirimi /> : null}
      {!yonetici && o.magaza ? <OranOzetiSatiri /> : null}
      {kartlar.length > 0 ? (
        <RakamKarti etiket="Özet">
          {kartlar.map((k) => (
            <RakamKutusu key={k.id} ad={k.ad} deger={k.birim ? <>{k.sayi}<span className="rk-birim"> {k.birim}</span></> : String(k.sayi)} alt={k.alt} ton={k.acil ? "bad" : undefined} baslik={k.alt} onClick={() => { if (k.id === "geciken" && gozdenVar) { setGozdenAcik(true); window.setTimeout(() => kaydir(k.git), 0); } else kaydir(k.git); }} />
          ))}
        </RakamKarti>
      ) : null}
      <div className="bg-cols">
        <div className="bg-sol" id="bg-ajanda">
          {h.geciken.length > 0 || Object.values(yapilan).some((y) => y.bolum === "geciken") ? (
            <div id="bg-geciken">
              <ListeKarti
                baslik="Geciken"
                etiket="Geciken"
                bilgi={
                  h.geciken.length > GECIKEN_ILK ? (
                    <button type="button" className="btn link" aria-expanded={gecikenAcik} onClick={() => setGecikenAcik(!gecikenAcik)}>
                      {gecikenAcik ? "Daha az" : `${h.geciken.length - GECIKEN_ILK} daha`}
                    </button>
                  ) : undefined
                }
              >
                {yapilanlarla("geciken", gecikenAcik ? h.geciken : h.geciken.slice(0, GECIKEN_ILK)).map((y, i) => satirGor(y.satir, "geciken", y.yapildi, i))}
              </ListeKarti>
            </div>
          ) : null}
          {h.eskiDurusma > 0 || (yonetici && h.veriBulgu > 0) ? (
            <div className="bg-serit" role="group" aria-label="Dikkat">
              {h.eskiDurusma > 0 ? <button type="button" className="chip" aria-expanded={eskiAcik} onClick={() => setEskiAcik((a) => !a)}>{h.eskiDurusma} eski duruşmanın sonucu girilmemiş</button> : null}
              {yonetici && h.veriBulgu > 0 ? <a className="chip" href="#ayarlar?g=veri">{h.veriBulgu} veri bulgusu · Ayarlar › Veri ve bakım</a> : null}
            </div>
          ) : null}
          {gozdenAcik && gozdenVar ? (
            <div id="bg-gozden"><ListeKarti baslik="Gözden geçir" bilgi={<><span className="small muted">duruşması geçmiş gecikmiş işler</span> <button type="button" className="btn link" onClick={() => setGozdenAcik(false)}>Gizle</button></>} etiket="Gözden geçir">{yapilanlarla("gozden", h.gozdenGecir).map((y, i) => satirGor(y.satir, "gozden", y.yapildi, i))}</ListeKarti></div>
          ) : null}
          {/* the hearings that still wait for a result sit beside the overdue items, not at the foot of the page */}
          {eskiAcik && eskiler.length > 0 ? (
            <>
            <ListeKarti etiket="Eski duruşmalar">
              {eskiler.slice(0, eskiSayi).map((x) => (
                <ListeSatiri
                  key={x.id}
                  ton="durusma"
                  baslik={x.baslik}
                  alt={x.alt}
                  sag={<Kapsul ton="kum">Sonuç bekleniyor</Kapsul>}
                  eylemler={
                    <>
                      <a className="btn ghost sm" href="#takvim">Sonucu gir</a>
                      <button type="button" className="btn ghost sm" onClick={() => setGorulen((g) => new Set([...g, x.id]))}>Tamam</button>
                    </>
                  }
                />
              ))}
            </ListeKarti>
            {eskiler.length > eskiSayi ? <button type="button" className="btn link" onClick={() => setEskiSayi((n) => n + SAYFA_ESIK)}>Daha fazla</button> : null}
            </>
          ) : null}
          <section className="bg-ajanda" aria-label="Ajanda">
            {dolu.length === 0 ? <p className="bg-bos-tum">Önümüzdeki iki haftada iş yok.</p> : null}
            {dolu.length > 0
              ? bloklar.map((b) =>
                  b.tur === "bos" ? <p key={b.metin} className="bg-bos">{b.metin}</p> : gunKarti(b.gun),
                )
              : null}
          </section>
          {dolu.length > 0 ? (
            <ul className="bg-aciklama bg-aciklama-alt" aria-label="Renklerin anlamı">
              {(["durusma", "arabuluculuk", "toplanti", "sure", "gorev"] as const).filter((t) => dolu.some((g) => g.satirlar.some((x) => x.tur === t))).map((t) => <li key={t} className={`t-${t}`}><span className="bg-nokta" />{TUR_ETIKET[t]}</li>)}
            </ul>
          ) : null}
        </div>
        <aside className="card bg-gundem" aria-label="Hukuki gündem">
          <div className="card-h">
            <h2 className="card-t">Hukuki gündem</h2>
            <span className="grow" />
            <a className="btn ghost sm" href="#hukuk">Tümü</a>
          </div>
          <div className="card-b">
            {gazete.faz === "okunuyor" ? <p className="small muted">Okunuyor…</p> : null}
            {gazete.faz === "hata" ? <p className="small muted" role="status">{gazete.metin}</p> : null}
            {gazete.faz === "hazir" ? <p className="small muted">Resmî Gazete · {trGun(gazete.tarih)}</p> : null}
            {gazete.faz === "hazir" && gundemSirali.length === 0 ? <p className="small muted">Bugün ilgili yayın yok</p> : null}
            {gundemSirali.length > 0 ? (
              <ul className="bg-gl">
                {gazeteGrupla(gundemSirali).map((o) => {
                  const satir = (m: GazeteMadde) => {
                    const adres = maddeBaglantisi(m);
                    const ic = (
                      <>
                        <span className="bg-gtur">{m.bolum === "Yargı" ? "Yargı" : m.tur}</span>
                        <span className="bg-gbas">{m.baslik}</span>
                      </>
                    );
                    return (
                      <li key={m.id}>
                        {adres ? (
                          <a className="bg-gba" href={adres} target="_blank" rel="noopener noreferrer" aria-label={`${m.baslik} (yeni sekmede açılır)`}>
                            <span className="bg-gic">{ic}</span>
                            <span className="bg-dis" aria-hidden="true"><Ikon ad="disBaglanti" sm /></span>
                          </a>
                        ) : ic}
                      </li>
                    );
                  };
                  if (o.tur === "madde") return satir(o.madde);
                  const acik = gazeteAcik.has(o.kimlik);
                  return (
                    <li key={`g-${o.kimlik}`} className="bg-grup">
                      <button type="button" className="btn ghost bg-grup-dugme" aria-expanded={acik} onClick={() => setGazeteAcik((a) => { const y = new Set(a); if (y.has(o.kimlik)) y.delete(o.kimlik); else y.add(o.kimlik); return y; })}>
                        <span className="bg-gic"><span className="bg-gtur">Yargı</span><span className="bg-gbas">{o.ad} · {o.sayi} karar</span></span>
                        <span className={`bg-dis${acik ? " acik" : ""}`} aria-hidden="true"><Ikon ad="chevD" sm /></span>
                      </button>
                      {acik ? <ul className="bg-gl bg-grup-ic">{o.maddeler.map(satir)}</ul> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
